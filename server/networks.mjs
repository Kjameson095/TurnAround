// Network feeds (VATSIM, IVAO) and upstream METAR/TAF fetchers.
import { cleanReportText } from './metar.mjs';

const memCache = new Map();

export async function cached(key, ttlMs, loader) {
  const hit = memCache.get(key);
  if (hit && hit.expires > Date.now()) return hit.value;
  const value = await loader();
  memCache.set(key, { expires: Date.now() + ttlMs, value });
  return value;
}

const UA = 'TurnAround/1.0 (local MSFS career companion)';

async function fetchJson(url, options = {}, timeoutMs = 12000) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: 'application/json',
      'User-Agent': UA,
      ...(options.headers || {}),
    },
  });
  if (!response.ok) {
    const error = new Error(`Upstream request failed with HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.json();
}

async function fetchText(url, options = {}, timeoutMs = 10000) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(timeoutMs),
    headers: {
      Accept: 'text/plain, */*',
      'User-Agent': UA,
      ...(options.headers || {}),
    },
  });
  if (!response.ok) {
    const error = new Error(`Upstream request failed with HTTP ${response.status}`);
    error.status = response.status;
    throw error;
  }
  return response.text();
}

// ───────────────────────────── VATSIM ─────────────────────────────

const VATSIM_FACILITY = {
  1: 'Radio',
  2: 'Delivery',
  3: 'Ground',
  4: 'Tower',
  5: 'Approach',
  6: 'Center',
};

export async function getVatsimData() {
  return cached('vatsim:data', 20_000, () =>
    fetchJson('https://data.vatsim.net/v3/vatsim-data.json', {}, 15_000),
  );
}

export function buildVatsimNetwork(data, icaos) {
  const airports = {};
  const controllers = Array.isArray(data?.controllers) ? data.controllers : [];
  const atisList = Array.isArray(data?.atis) ? data.atis : [];
  const pilots = Array.isArray(data?.pilots) ? data.pilots : [];

  for (const rawIcao of icaos) {
    const icao = rawIcao.toUpperCase();
    const controllersAt = controllers
      .filter((c) => typeof c.callsign === 'string' && c.callsign.toUpperCase().startsWith(`${icao}_`) && c.facility >= 2)
      .map((c) => ({
        callsign: c.callsign,
        position: VATSIM_FACILITY[c.facility] ?? 'ATC',
        frequency: c.frequency ? String(c.frequency) : null,
        facility: c.facility ?? null,
      }));
    const atis = atisList.find((a) => typeof a.callsign === 'string' && a.callsign.toUpperCase().startsWith(`${icao}_`));
    const atisText = atis && Array.isArray(atis.text_atis) && atis.text_atis.length
      ? atis.text_atis.join(' ')
      : null;
    const inbound = pilots.filter((p) => p.flight_plan && String(p.flight_plan.arrival || '').toUpperCase() === icao).length;
    const outbound = pilots.filter((p) => p.flight_plan && String(p.flight_plan.departure || '').toUpperCase() === icao).length;
    airports[icao] = {
      controllers: controllersAt,
      atis: atis && atisText
        ? {
            callsign: atis.callsign,
            code: atis.atis_code || null,
            text: atisText,
            frequency: atis.frequency ? String(atis.frequency) : null,
          }
        : null,
      atisCode: atis?.atis_code || null,
      inbound,
      outbound,
    };
  }

  return {
    connected: true,
    updatedAt: data?.general?.update_timestamp || null,
    pilotsOnline: pilots.length,
    totalControllers: controllers.length,
    airports,
  };
}

export async function fetchVatsimMetar(icao) {
  const code = icao.toUpperCase();
  return cached(`vatsim:metar:${code}`, 120_000, async () => {
    const text = await fetchText(`https://metar.vatsim.net/metar.php?id=${encodeURIComponent(code)}`, {}, 10_000);
    return cleanReportText(text);
  });
}

// ───────────────────────────── IVAO ─────────────────────────────

export async function getIvaoData() {
  // IVAO asks clients to download the public whazzup file no more than once every 15 seconds.
  return cached('ivao:data', 18_000, () =>
    fetchJson('https://api.ivao.aero/v2/tracker/whazzup', {}, 15_000),
  );
}

const IVAO_POSITION_LABEL = {
  DEL: 'Delivery',
  GND: 'Ground',
  TWR: 'Tower',
  APP: 'Approach',
  DEP: 'Departure',
  CTR: 'Center',
  FSS: 'Flight Service',
};

export function buildIvaoNetwork(data, icaos) {
  const clients = data?.clients || {};
  const atcs = Array.isArray(clients.atcs) ? clients.atcs : [];
  const pilots = Array.isArray(clients.pilots) ? clients.pilots : [];
  const airports = {};

  for (const rawIcao of icaos) {
    const icao = rawIcao.toUpperCase();
    const atcsAt = atcs.filter((a) => typeof a.callsign === 'string' && a.callsign.toUpperCase().startsWith(`${icao}_`));
    const controllersAt = atcsAt.map((a) => ({
      callsign: a.callsign,
      position: IVAO_POSITION_LABEL[a.atcSession?.position] ?? a.atcSession?.position ?? 'ATC',
      frequency: a.atcSession?.frequency != null ? String(a.atcSession.frequency) : null,
      facility: null,
    }));
    const atisStation = atcsAt.find((a) => a.atis && Array.isArray(a.atis.lines) && a.atis.lines.length);
    const atisText = atisStation ? atisStation.atis.lines.join(' ') : null;
    const inbound = pilots.filter((p) => p.flightPlan && String(p.flightPlan.arrivalId || '').toUpperCase() === icao).length;
    const outbound = pilots.filter((p) => p.flightPlan && String(p.flightPlan.departureId || '').toUpperCase() === icao).length;
    airports[icao] = {
      controllers: controllersAt,
      atis: atisStation && atisText
        ? {
            callsign: atisStation.callsign,
            code: atisStation.atis.revision || null,
            text: atisText,
            frequency: atisStation.atcSession?.frequency != null ? String(atisStation.atcSession.frequency) : null,
          }
        : null,
      atisCode: atisStation?.atis?.revision || null,
      inbound,
      outbound,
    };
  }

  return {
    connected: true,
    updatedAt: data?.updatedAt || null,
    pilotsOnline: pilots.length,
    totalControllers: atcs.length,
    airports,
  };
}

export async function fetchIvaoApiWeather(icao, apiKey) {
  const code = icao.toUpperCase();
  if (!apiKey) return { metar: null, taf: null };
  const headers = { apiKey };
  const [metarResult, tafResult] = await Promise.allSettled([
    fetchJson(`https://api.ivao.aero/v2/airports/${encodeURIComponent(code)}/metar`, { headers }, 10_000),
    fetchJson(`https://api.ivao.aero/v2/airports/${encodeURIComponent(code)}/taf`, { headers }, 10_000),
  ]);
  if (metarResult.status === 'rejected') throw metarResult.reason;
  const metarData = metarResult.value || {};
  const metar = cleanReportText(metarData.metar || metarData.raw || '');
  const taf = tafResult.status === 'fulfilled' ? cleanReportText(tafResult.value?.taf || '') : null;
  return { metar, taf, updatedAt: metarData.updatedAt || null };
}

// ───────────────────────────── Aviation Weather Center (fallback) ─────────────────────────────

export async function fetchAwcMetar(icao) {
  const code = icao.toUpperCase();
  return cached(`awc:metar:${code}`, 180_000, async () => {
    const data = await fetchJson(
      `https://aviationweather.gov/api/data/metar?ids=${encodeURIComponent(code)}&format=json`,
      {},
      10_000,
    );
    if (!Array.isArray(data) || data.length === 0) return null;
    const entry = data.find((item) => String(item.icaoId || '').toUpperCase() === code) ?? data[0];
    return cleanReportText(entry.rawOb || entry.raw_text || '');
  });
}

export async function fetchAwcTaf(icao) {
  const code = icao.toUpperCase();
  return cached(`awc:taf:${code}`, 600_000, async () => {
    const data = await fetchJson(
      `https://aviationweather.gov/api/data/taf?ids=${encodeURIComponent(code)}&format=json`,
      {},
      10_000,
    );
    if (!Array.isArray(data) || data.length === 0) return null;
    const entry = data.find((item) => String(item.icaoId || '').toUpperCase() === code) ?? data[0];
    return cleanReportText(entry.rawTAF || entry.raw_text || '');
  }).catch(() => null);
}
