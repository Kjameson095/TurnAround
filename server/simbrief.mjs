// SimBrief OFP fetch + normalisation (public endpoint, no API key required).

const SIMBRIEF_URL = 'https://www.simbrief.com/api/xml.fetcher.php';
const cache = new Map();
const CACHE_TTL = 30_000;

function num(value, fallback = null) {
  if (value == null || value === '') return fallback;
  const n = Number(value);
  return Number.isFinite(n) ? n : fallback;
}

function str(value, fallback = '') {
  if (value == null) return fallback;
  if (typeof value === 'object') return fallback;
  return String(value);
}

function secondsFrom(value) {
  if (value == null) return null;
  if (typeof value === 'number') return Number.isFinite(value) ? Math.round(value) : null;
  const text = String(value).trim();
  if (!text) return null;
  if (/^\d+(\.\d+)?$/.test(text)) return Math.round(Number(text));
  const parts = text.split(':').map(Number);
  if (parts.every((n) => Number.isFinite(n))) {
    if (parts.length === 3) return parts[0] * 3600 + parts[1] * 60 + parts[2];
    if (parts.length === 2) return parts[0] * 3600 + parts[1] * 60;
  }
  return null;
}

function isoFrom(value) {
  if (value == null) return null;
  if (typeof value === 'number' && Number.isFinite(value)) return new Date(value * 1000).toISOString();
  const text = String(value).trim();
  if (!text) return null;
  if (/^\d{9,12}$/.test(text)) return new Date(Number(text) * 1000).toISOString();
  const date = new Date(text);
  return Number.isNaN(date.getTime()) ? null : date.toISOString();
}

function airportBlock(block, weatherMetar, weatherTaf, includeRunway = true) {
  if (!block || typeof block !== 'object') return null;
  return {
    icao: str(block.icao_code || block.icao),
    iata: str(block.iata_code || block.iata),
    name: str(block.name),
    runway: includeRunway ? str(block.plan_rwy || block.runway) : '',
    lat: num(block.pos_lat ?? block.lat),
    lon: num(block.pos_long ?? block.lon),
    metar: str(block.metar || weatherMetar) || null,
    taf: str(block.taf || weatherTaf) || null,
  };
}

export function normaliseSimBrief(data, userId) {
  if (!data || typeof data !== 'object') throw new Error('SimBrief returned an empty response.');
  const status = str(data.fetch?.status);
  if (status && !/^success/i.test(status)) {
    throw new Error(status.replace(/^Error:\s*/i, '') || 'SimBrief could not build this flight plan.');
  }
  const general = data.general || {};
  const origin = data.origin || {};
  const destination = data.destination || {};
  const aircraft = data.aircraft || {};
  const times = data.times || {};
  const weights = data.weights || {};
  const fuel = data.fuel || {};
  const weather = data.weather || {};
  const atc = data.atc || {};
  const params = data.params || {};

  let alternate = null;
  const rawAlternate = Array.isArray(data.alternate) ? data.alternate[0] : data.alternate;
  if (rawAlternate && typeof rawAlternate === 'object' && (rawAlternate.icao_code || rawAlternate.icao)) {
    alternate = airportBlock(rawAlternate, weather.altn_metar, weather.altn_taf, false);
  }

  const rawNavlog = Array.isArray(data.navlog)
    ? data.navlog
    : Array.isArray(data.navlog?.fix)
      ? data.navlog.fix
      : [];
  const navlog = rawNavlog.slice(0, 24).map((fix) => ({
    ident: str(fix.ident || fix.name),
    type: str(fix.type),
    stage: str(fix.stage),
    airway: str(fix.via_airway || fix.via_airway || fix.via),
    altitudeFt: num(fix.altitude_feet),
    lat: num(fix.pos_lat),
    lon: num(fix.pos_long),
  }));

  let pdfUrl = null;
  if (data.files?.directory && data.files?.pdf?.link) {
    const link = str(data.files.pdf.link);
    if (link.startsWith('http')) pdfUrl = link;
    else if (link.startsWith('/')) pdfUrl = `https://www.simbrief.com${link}`;
    else pdfUrl = `${str(data.files.directory)}${link}`;
  }

  const enrouteSeconds = secondsFrom(times.est_time_enroute);
  const blockSeconds = secondsFrom(times.est_block);

  return {
    userId: String(userId),
    fetchedAt: new Date().toISOString(),
    generatedAt: isoFrom(params.time_generated),
    airlineIcao: str(general.icao_airline),
    flightNumber: str(general.flight_number) || str(atc.callsign),
    callsign: str(atc.callsign) || `${str(general.icao_airline)}${str(general.flight_number)}`,
    origin: airportBlock(origin, weather.orig_metar, weather.orig_taf) || {
      icao: '', iata: '', name: '', runway: '', lat: null, lon: null, metar: null, taf: null,
    },
    destination: airportBlock(destination, weather.dest_metar, weather.dest_taf) || {
      icao: '', iata: '', name: '', runway: '', lat: null, lon: null, metar: null, taf: null,
    },
    alternate,
    aircraft: {
      icao: str(aircraft.icaocode || aircraft.icao_code),
      name: str(aircraft.name),
      registration: str(aircraft.reg),
    },
    route: str(general.route || atc.route),
    sid: str(general.sid_ident || general.sid),
    star: str(general.star_ident || general.star),
    cruiseAltitudeFt: num(general.initial_altitude || atc.initial_alt),
    costIndex: str(general.costindex),
    distanceNm: num(general.route_distance),
    blockMinutes: blockSeconds != null ? Math.round(blockSeconds / 60) : null,
    enrouteMinutes: enrouteSeconds != null ? Math.round(enrouteSeconds / 60) : null,
    passengers: num(weights.pax_count_actual ?? weights.pax_count),
    cargoKg: num(weights.cargo),
    payloadKg: num(weights.payload),
    fuelKg: num(fuel.plan_ramp),
    units: str(params.units, 'kgs'),
    navlog,
    pdfUrl,
    airac: str(params.airac) || null,
  };
}

export async function fetchSimBriefPlan({ userId, username, fresh = false }) {
  const cleanUserId = String(userId || '').trim();
  const cleanUsername = String(username || '').trim();
  if (!cleanUserId && !cleanUsername) throw new Error('Enter your SimBrief Pilot ID first.');
  if (cleanUserId && !/^\d{1,7}$/.test(cleanUserId)) {
    throw new Error('A SimBrief Pilot ID is a number with 1 to 7 digits.');
  }
  if (!cleanUserId && !/^[A-Za-z0-9_.-]{2,40}$/.test(cleanUsername)) {
    throw new Error('Enter a valid SimBrief username or numeric Pilot ID.');
  }
  const cacheKey = cleanUserId ? `id:${cleanUserId}` : `user:${cleanUsername.toLowerCase()}`;
  const cached = cache.get(cacheKey);
  if (!fresh && cached && cached.expires > Date.now()) return cached.plan;

  const url = new URL(SIMBRIEF_URL);
  if (cleanUserId) url.searchParams.set('userid', cleanUserId);
  else url.searchParams.set('username', cleanUsername);
  url.searchParams.set('json', '1');
  url.searchParams.set('client', 'TurnAround');

  let response;
  try {
    response = await fetch(url, {
      redirect: 'follow',
      signal: AbortSignal.timeout(20_000),
      headers: {
        Accept: 'application/json',
        'User-Agent': 'TurnAround/1.0 (local MSFS career companion)',
      },
    });
  } catch (error) {
    throw new Error('Could not reach SimBrief. Check your internet connection and try again.');
  }

  const text = await response.text();
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    throw new Error('SimBrief returned an unreadable response. Try again in a moment.');
  }
  const status = str(data?.fetch?.status);
  if (!response.ok || (status && !/^success/i.test(status))) {
    const reason = status ? status.replace(/^Error:\s*/i, '') : '';
    if (/unknown user|invalid/i.test(reason)) {
      throw new Error('SimBrief did not find a pilot with that ID. Check your Pilot ID in SimBrief Account Settings.');
    }
    throw new Error(reason ? `SimBrief: ${reason}` : 'SimBrief could not fetch this flight plan.');
  }
  const plan = normaliseSimBrief(data, cleanUserId || cleanUsername);
  cache.set(cacheKey, { expires: Date.now() + CACHE_TTL, plan });
  return plan;
}
