// METAR decoding and ATIS parsing helpers. No dependencies.

const WEATHER_TOKEN =
  /^[+-]?(?:VC)?(?:(?:MI|PR|BC|DR|BL|SH|TS|FZ)?(?:DZ|RA|SN|SG|IC|PL|GR|GS|UP|BR|FG|FU|VA|DU|SA|HZ|PY|PO|SQ|FC|SS|DS|TS))+$/;

const SKY_CLEAR = new Set(['SKC', 'CLR', 'NSC', 'NCD', 'CAVOK']);

export function cleanReportText(input) {
  if (input == null) return null;
  let text = String(input).trim();
  if (!text) return null;
  // Some local endpoints wrap the report in JSON or quotes.
  if (text.startsWith('"') && text.endsWith('"')) {
    try {
      const parsed = JSON.parse(text);
      if (typeof parsed === 'string') text = parsed;
    } catch {
      text = text.slice(1, -1);
    }
  }
  if (text.startsWith('{') || text.startsWith('[')) {
    try {
      const parsed = JSON.parse(text);
      const candidate =
        parsed.metar ?? parsed.METAR ?? parsed.report ?? parsed.text ?? parsed.data ?? null;
      if (typeof candidate === 'string') text = candidate;
    } catch {
      // Keep the original text; it just was not JSON.
    }
  }
  text = text.replace(/^["']|["']$/g, '').replace(/\s+/g, ' ').trim();
  text = text.replace(/\s*=\s*$/, '').trim();
  if (!text) return null;
  if (/not available|unavailable|no metar|error/i.test(text) && text.length < 80) return null;
  return text;
}

function normaliseDate(day, hour, minute, now = new Date()) {
  if (!Number.isFinite(day) || day < 1 || day > 31) return null;
  const year = now.getUTCFullYear();
  const month = now.getUTCMonth();
  let candidate = Date.UTC(year, month, day, hour, minute, 0);
  if (candidate > now.getTime() + 36 * 3600 * 1000) {
    candidate = Date.UTC(year, month - 1, day, hour, minute, 0);
  }
  return new Date(candidate).toISOString();
}

function toCelsius(token) {
  if (!/^(M?\d{2})$/.test(token)) return null;
  const value = Number(token.replace('M', ''));
  return token.startsWith('M') ? -Math.abs(value) : value;
}

function flightCategoryFor(visibilitySm, clouds) {
  let ceiling = null;
  for (const cloud of clouds) {
    if (!['BKN', 'OVC', 'VV'].includes(cloud.cover)) continue;
    if (cloud.baseFt == null) continue;
    if (ceiling == null || cloud.baseFt < ceiling) ceiling = cloud.baseFt;
  }
  if (visibilitySm == null && ceiling == null) return 'UNKNOWN';
  if ((ceiling != null && ceiling < 500) || (visibilitySm != null && visibilitySm < 1)) return 'LIFR';
  if ((ceiling != null && ceiling < 1000) || (visibilitySm != null && visibilitySm < 3)) return 'IFR';
  if ((ceiling != null && ceiling <= 3000) || (visibilitySm != null && visibilitySm <= 5)) return 'MVFR';
  return 'VFR';
}

export function parseMetar(rawInput, fallbackStation = null) {
  const raw = cleanReportText(rawInput) ?? '';
  const result = {
    observedAt: null,
    reportTime: null,
    station: fallbackStation ? String(fallbackStation).toUpperCase() : null,
    windDir: null,
    windSpeed: null,
    windGust: null,
    variableFrom: null,
    variableTo: null,
    visibilitySm: null,
    visibilityM: null,
    clouds: [],
    temperatureC: null,
    dewpointC: null,
    altimeterInHg: null,
    altimeterHpa: null,
    weather: [],
    flightCategory: 'UNKNOWN',
    cavok: false,
  };

  let tokens = raw.split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return result;
  if (/^(METAR|SPECI)$/i.test(tokens[0])) tokens = tokens.slice(1);
  // Only the main observation describes current conditions. Trend groups (TEMPO, BECMG,
  // INTER, FM...) and remarks are forecasts or remarks, so stop before them.
  const trendIndex = tokens.findIndex((t) => /^(RMK|TEMPO|BECMG|INTER|FM\d{6})$/.test(t.toUpperCase()));
  if (trendIndex >= 0) tokens = tokens.slice(0, trendIndex);

  if (tokens[0] && /^[A-Z][A-Z0-9]{3}$/.test(tokens[0]) && !/^(AUTO|COR|METAR|SPECI)$/.test(tokens[0])) {
    result.station = tokens[0];
  }

  let stationSeen = false;
  for (let i = 0; i < tokens.length; i += 1) {
    const token = tokens[i].toUpperCase();
    if (token === 'AUTO' || token === 'COR' || token === 'NOSIG' || token === 'TEMPO' || token === 'BECMG' || token === 'NSW') continue;
    if (token === 'CAVOK') {
      result.cavok = true;
      result.visibilityM = 10000;
      result.visibilitySm = 6.2;
      continue;
    }
    if (SKY_CLEAR.has(token)) continue;

    if (!stationSeen && /^[A-Z][A-Z0-9]{3}$/.test(token) && i === 0) {
      stationSeen = true;
      continue;
    }

    const timeMatch = token.match(/^(\d{2})(\d{2})(\d{2})Z$/);
    if (timeMatch) {
      const [, dd, hh, mm] = timeMatch;
      result.observedAt = normaliseDate(Number(dd), Number(hh), Number(mm));
      result.reportTime = `${dd}${hh}${mm}Z`;
      continue;
    }

    const windMatch = token.match(/^(\d{3}|VRB)(\d{2,3})(?:G(\d{2,3}))?(KT|MPS|KMH)$/);
    if (windMatch) {
      const [, dir, speed, gust, unit] = windMatch;
      const factor = unit === 'MPS' ? 1.94384 : unit === 'KMH' ? 0.539957 : 1;
      result.windDir = dir === 'VRB' ? null : Number(dir);
      result.windSpeed = Math.round(Number(speed) * factor);
      result.windGust = gust ? Math.round(Number(gust) * factor) : null;
      continue;
    }

    const variableWind = token.match(/^(\d{3})V(\d{3})$/);
    if (variableWind) {
      result.variableFrom = Number(variableWind[1]);
      result.variableTo = Number(variableWind[2]);
      continue;
    }

    if (/^R\d{2}[LCR]?\/[MP]?\d{4}/.test(token)) continue; // RVR

    const cloudMatch = token.match(/^(FEW|SCT|BKN|OVC|VV)(\d{3}|\/\/\/)(CB|TCU)?$/);
    if (cloudMatch) {
      const cover = cloudMatch[1];
      const baseFt = cloudMatch[2] === '///' ? null : Number(cloudMatch[2]) * 100;
      result.clouds.push({ cover, baseFt, convective: cloudMatch[3] ?? null });
      continue;
    }

    const tempMatch = token.match(/^(M?\d{2})\/(M?\d{2})$/);
    if (tempMatch) {
      result.temperatureC = toCelsius(tempMatch[1]);
      result.dewpointC = toCelsius(tempMatch[2]);
      continue;
    }

    const altIn = token.match(/^A(\d{4})$/);
    if (altIn) {
      const inHg = Number(altIn[1]) / 100;
      result.altimeterInHg = Number(inHg.toFixed(2));
      result.altimeterHpa = Math.round(inHg * 33.8639);
      continue;
    }
    const altHpa = token.match(/^Q(\d{4})$/);
    if (altHpa) {
      const hpa = Number(altHpa[1]);
      result.altimeterHpa = hpa;
      result.altimeterInHg = Number((hpa / 33.8639).toFixed(2));
      continue;
    }

    const smInteger = token.match(/^(P|M)?(\d{1,2})SM$/);
    if (smInteger) {
      const raw = Number(smInteger[2]);
      const isPlus = token.startsWith('P');
      const value = isPlus ? Math.max(6, raw + 0.2) : raw;
      result.visibilitySm = Number(Math.min(value, 99).toFixed(2));
      result.visibilityM = Math.round((isPlus ? 6.2 : raw) * 1609.34);
      continue;
    }
    const smFraction = token.match(/^(P|M)?(\d+)\/(\d+)SM$/);
    if (smFraction && Number(smFraction[3]) > 0) {
      const value = Number(smFraction[2]) / Number(smFraction[3]);
      result.visibilitySm = Number(value.toFixed(2));
      result.visibilityM = Math.round(value * 1609.34);
      continue;
    }
    // Mixed numbers such as "1 1/2SM" or "2 1/2SM".
    const mixedWhole = token.match(/^(P|M)?(\d{1,2})$/);
    if (mixedWhole && tokens[i + 1]) {
      const frac = tokens[i + 1].toUpperCase().match(/^(\d+)\/(\d+)SM$/);
      if (frac && Number(frac[2]) > 0) {
        const value = Number(mixedWhole[2]) + Number(frac[1]) / Number(frac[2]);
        result.visibilitySm = Number(value.toFixed(2));
        result.visibilityM = Math.round(value * 1609.34);
        i += 1;
        continue;
      }
    }
    const meters = token.match(/^(\d{4})(?:NDV)?$/);
    if (meters) {
      const value = Number(meters[1]);
      if (value >= 0 && value <= 9999) {
        result.visibilityM = value;
        result.visibilitySm = value >= 9999 ? 6.2 : Number((value / 1609.34).toFixed(2));
        continue;
      }
    }

    if (WEATHER_TOKEN.test(token) && token.length >= 2) {
      if (!result.weather.includes(token)) result.weather.push(token);
    }
  }

  result.flightCategory = flightCategoryFor(result.visibilitySm, result.clouds);
  return result;
}

/**
 * IVAO publishes ATIS broadcasts from online stations. Some ATIS broadcasts embed the
 * airport METAR; this pulls the raw report out of the text when no IVAO API key is set.
 */
export function extractMetarFromAtis(icao, atisInput) {
  const code = String(icao || '').toUpperCase();
  const lines = Array.isArray(atisInput)
    ? atisInput
    : String(atisInput || '').split(/\r?\n|\s{2,}/);
  const joined = lines.join(' ');
  const patterns = [
    new RegExp(`\\b${code}\\s+\\d{6}Z\\b`),
    new RegExp(`\\b${code}\\s+\\d{2}/\\d{2}\\b`),
  ];
  for (const pattern of patterns) {
    const match = pattern.exec(joined);
    if (!match) continue;
    let report = joined.slice(match.index);
    report = report
      .split(/\s+(?:ARR\s+RWY|DEP\s+RWY|TL\s+FL|TRL\s+FL|TRL\s+\d|RMK\b|NOTAM\b|CONFIRM\s+ATIS|INFORMATION\s+[A-Z]{5,}|WIND\s+\d{3}|RUNWAY\s+IN\s+USE)/i)[0]
      .replace(/[.]+$/, '')
      .trim();
    if (report.length > 10) return report;
  }
  return null;
}
