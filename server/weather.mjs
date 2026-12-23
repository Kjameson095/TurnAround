// Weather aggregation for TurnAround. All upstream calls run server-side so browser CORS
// rules never block live weather, and so API keys are not placed in URLs from the client.
import { cleanReportText, extractMetarFromAtis, parseMetar } from './metar.mjs';
import {
  buildIvaoNetwork,
  buildVatsimNetwork,
  fetchAwcMetar,
  fetchAwcTaf,
  fetchIvaoApiWeather,
  fetchVatsimMetar,
  getIvaoData,
  getVatsimData,
} from './networks.mjs';

export const WEATHER_SOURCES = ['auto', 'sayintentions', 'beyondatc', 'vatsim', 'ivao'];

export const SOURCE_LABELS = {
  auto: 'Auto',
  sayintentions: 'SayIntentions',
  beyondatc: 'BeyondATC',
  vatsim: 'VATSIM',
  ivao: 'IVAO',
  awc: 'Aviation Weather Center',
};

const UA = 'TurnAround/1.0 (local MSFS career companion)';
const BATC_PORT = 57698;
const SI_LOCAL_PORT = 43117;

function nowIso() {
  return new Date().toISOString();
}

async function fetchJson(url, options = {}, timeoutMs = 12000) {
  const response = await fetch(url, {
    ...options,
    signal: AbortSignal.timeout(timeoutMs),
    headers: { Accept: 'application/json', 'User-Agent': UA, ...(options.headers || {}) },
  });
  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }
  return { ok: response.ok, status: response.status, data };
}

async function fetchLocalText(url, timeoutMs = 900) {
  try {
    const response = await fetch(url, { signal: AbortSignal.timeout(timeoutMs) });
    if (!response.ok) return null;
    return await response.text();
  } catch {
    return null;
  }
}

async function fetchSayLocalFeed() {
  try {
    const response = await fetch(`http://127.0.0.1:${SI_LOCAL_PORT}/flightJSON`, {
      signal: AbortSignal.timeout(900),
      headers: { Accept: 'application/json' },
    });
    if (!response.ok) return null;
    const data = await response.json();
    const details = data?.flight_details;
    if (!details) return null;
    return {
      apiKey: typeof details.api_key === 'string' ? details.api_key : null,
      callsign: details.callsign || null,
      origin: details.current_flight?.flight_origin || null,
      destination: details.current_flight?.flight_destination || null,
    };
  } catch {
    return null;
  }
}

async function fetchBeyondAtcRaw(icao) {
  const code = icao.toUpperCase();
  const [metarRaw, atisRaw] = await Promise.all([
    fetchLocalText(`http://127.0.0.1:${BATC_PORT}/acars/metar/${code}`),
    fetchLocalText(`http://127.0.0.1:${BATC_PORT}/acars/atis/${code}`),
  ]);
  const metar = cleanReportText(metarRaw);
  let atis = null;
  if (atisRaw) {
    let text = atisRaw.trim();
    if (text.startsWith('"') && text.endsWith('"')) {
      try {
        text = JSON.parse(text);
      } catch {
        text = text.slice(1, -1);
      }
    }
    atis = String(text).replace(/\s+/g, ' ').trim().slice(0, 900) || null;
  }
  return { metar, atis };
}

/** Network ATC snapshot for the selected airports. A network failure never blocks weather. */
export async function getNetworkSnapshot(icaos) {
  const [vatsimResult, ivaoResult] = await Promise.allSettled([getVatsimData(), getIvaoData()]);
  const emptyNetwork = (error) => ({
    connected: false,
    updatedAt: null,
    pilotsOnline: 0,
    totalControllers: 0,
    airports: {},
    error,
  });
  const vatsim =
    vatsimResult.status === 'fulfilled'
      ? buildVatsimNetwork(vatsimResult.value, icaos)
      : emptyNetwork('VATSIM network feed did not respond.');
  const ivao =
    ivaoResult.status === 'fulfilled'
      ? buildIvaoNetwork(ivaoResult.value, icaos)
      : emptyNetwork('IVAO public feed did not respond.');
  return { vatsim, ivao };
}

function buildWeatherAirport(icao, info, sourceId, fallbackNote = null) {
  const rawMetar = cleanReportText(info?.metar);
  // Some feeds end US METARs with a trailing correction symbol ($). Keep it out of the UI.
  const metar = rawMetar ? rawMetar.replace(/\s*\$\s*$/, '') : null;
  const available = Boolean(metar);
  const taf = cleanReportText(info?.taf);
  const atis = info?.atis ? String(info.atis).replace(/\s+/g, ' ').trim().slice(0, 1500) : null;
  const note = available
    ? fallbackNote || info?.note || null
    : info?.note || fallbackNote || `${SOURCE_LABELS[sourceId] || sourceId} weather is not available for ${icao}.`;
  return {
    icao,
    available,
    sourceId,
    source: SOURCE_LABELS[sourceId] || sourceId,
    metar: available ? metar : null,
    taf,
    atis,
    atisCode: info?.atisCode || null,
    decoded: available ? parseMetar(metar, icao) : null,
    fetchedAt: nowIso(),
    note,
  };
}

// ───────────────────────────── Individual sources ─────────────────────────────

async function fetchVatsimAirport(icao, network) {
  const atisInfo = network?.vatsim?.airports?.[icao]?.atis ?? null;
  const [metarRes, tafRes] = await Promise.allSettled([fetchVatsimMetar(icao), fetchAwcTaf(icao)]);
  const metar = metarRes.status === 'fulfilled' ? metarRes.value : null;
  const taf = tafRes.status === 'fulfilled' ? tafRes.value : null;
  if (!metar) {
    return buildWeatherAirport(icao, {
      metar: null,
      note: `The VATSIM METAR feed did not return a report for ${icao}. Try again, or use Auto to fall back to another source.`,
    }, 'vatsim');
  }
  return buildWeatherAirport(icao, {
    metar,
    taf,
    atis: atisInfo?.text || null,
    atisCode: atisInfo?.code || null,
  }, 'vatsim');
}

async function fetchIvaoAirport(icao, credentials, network) {
  const apiKey = String(credentials?.ivaoApiKey || '').trim();
  const atisInfo = network?.ivao?.airports?.[icao]?.atis ?? null;
  let metar = null;
  let taf = null;
  let note = null;

  if (apiKey) {
    try {
      const api = await fetchIvaoApiWeather(icao, apiKey);
      metar = api.metar;
      taf = api.taf;
    } catch (error) {
      note =
        error?.status === 401 || error?.status === 403
          ? 'IVAO rejected the API key. Check the key saved in Integrations.'
          : 'The IVAO API did not respond.';
    }
  }

  if (!metar && atisInfo?.text) {
    const derived = extractMetarFromAtis(icao, atisInfo.text);
    if (derived) {
      metar = derived;
      note = apiKey
        ? 'Derived from the live IVAO ATIS (the IVAO API did not return a METAR).'
        : 'Derived from the live IVAO ATIS. Add a free IVAO API key in Integrations for direct IVAO METAR and TAF coverage at any airport.';
    }
  }

  if (!metar && !note) {
    if (!network?.ivao?.connected) {
      note = 'The IVAO public feed did not respond. Try again shortly.';
    } else if (!apiKey) {
      note = `No IVAO ATIS is online at ${icao}. Add an IVAO API key in Integrations to fetch IVAO METARs at any airport.`;
    } else {
      note = `IVAO did not return a METAR for ${icao}.`;
    }
  }

  return buildWeatherAirport(icao, {
    metar,
    taf,
    atis: atisInfo?.text || null,
    atisCode: atisInfo?.code || null,
    note,
  }, 'ivao', note);
}

async function fetchBeyondAtcAirport(icao) {
  const [raw, taf] = await Promise.all([fetchBeyondAtcRaw(icao), fetchAwcTaf(icao)]);
  if (!raw.metar) {
    return buildWeatherAirport(icao, {
      metar: null,
      atis: raw.atis,
      taf,
      note: `BeyondATC did not answer on its local weather port for ${icao}. Start BeyondATC with CPDLC/ACARS enabled on this PC, then refresh.`,
    }, 'beyondatc');
  }
  return buildWeatherAirport(icao, {
    metar: raw.metar,
    atis: raw.atis,
    taf,
    note: 'Live from the BeyondATC local ACARS service on this PC.',
  }, 'beyondatc');
}

async function fetchSayIntentionsAll(icaos, credentials) {
  const devKey = String(credentials?.sayIntentionsDevKey || '').trim();
  let apiKey = String(credentials?.sayIntentionsApiKey || '').trim();
  let viaLocalFeed = false;
  const configError = (message) => {
    const airports = {};
    for (const code of icaos) {
      airports[code] = buildWeatherAirport(code, { metar: null, note: message }, 'sayintentions');
    }
    return { airports, error: message };
  };

  if (!devKey) {
    return configError(
      'SayIntentions needs a developer key. Add your SayIntentions pilot API key and SAPI developer key in Integrations.',
    );
  }
  if (!apiKey) {
    const local = await fetchSayLocalFeed();
    if (local?.apiKey) {
      apiKey = local.apiKey;
      viaLocalFeed = true;
    }
  }
  if (!apiKey) {
    return configError(
      'Add your SayIntentions API key in Integrations. TurnAround can also read it from the local SayIntentions client when a flight is running.',
    );
  }

  const url = new URL('https://apipri.sayintentions.ai/sapi/getWX');
  url.searchParams.set('api_key', apiKey);
  url.searchParams.set('icao', icaos.join(','));
  url.searchParams.set('with_comms', '0');
  let response;
  try {
    response = await fetchJson(url, { headers: { 'X-Developer-Key': devKey } }, 14_000);
  } catch {
    return configError('Could not reach the SayIntentions weather API. Check your connection and try again.');
  }
  if (!response.ok) {
    if (response.status === 401 || response.status === 403) {
      return configError('SayIntentions rejected the credentials. Check your pilot API key and developer key in Integrations.');
    }
    const detail = response.data?.error || response.data?.message || `HTTP ${response.status}`;
    return configError(`SayIntentions weather request failed: ${detail}.`);
  }
  const rawAirports = Array.isArray(response.data?.airports) ? response.data.airports : [];
  const byIcao = {};
  for (const airport of rawAirports) {
    const code = String(airport.airport || airport.icao || '').toUpperCase();
    if (code) byIcao[code] = airport;
  }
  const airports = {};
  await Promise.all(
    icaos.map(async (code) => {
      const entry = byIcao[code];
      if (!entry) {
        airports[code] = buildWeatherAirport(code, {
          metar: null,
          note: `SayIntentions did not return weather for ${code}.`,
        }, 'sayintentions');
        return;
      }
      const taf = cleanReportText(entry.taf) || (await fetchAwcTaf(code));
      airports[code] = buildWeatherAirport(code, {
        metar: entry.metar,
        taf,
        atis: entry.atis || entry.atis_cpdlc || null,
        atisCode: null,
      }, 'sayintentions', viaLocalFeed ? 'Using the API key from the local SayIntentions flight feed.' : null);
    }),
  );
  return { airports, viaLocalFeed };
}

async function fetchAwcAirport(icao) {
  const [metar, taf] = await Promise.all([fetchAwcMetar(icao).catch(() => null), fetchAwcTaf(icao)]);
  if (!metar) {
    return buildWeatherAirport(icao, {
      metar: null,
      note: `The Aviation Weather Center did not return a METAR for ${icao}.`,
    }, 'awc');
  }
  return buildWeatherAirport(icao, { metar, taf, note: null }, 'awc');
}

// ───────────────────────────── Main resolver ─────────────────────────────

async function fetchAutoWeather(icaos, credentials, networkPromise) {
  const finished = {};
  const put = (code, airport) => {
    if (airport?.available) finished[code] = airport;
  };

  // 1. BeyondATC local ACARS is the most simulator-specific live source when it is running.
  await Promise.all(
    icaos.map(async (code) => {
      const raw = await fetchBeyondAtcRaw(code);
      if (raw.metar) {
        const taf = await fetchAwcTaf(code);
        put(code, buildWeatherAirport(code, { metar: raw.metar, atis: raw.atis, taf }, 'beyondatc', 'BeyondATC local ACARS'));
      }
    }),
  );

  // 2. SayIntentions when credentials (or the local client feed) are available.
  let remaining = icaos.filter((code) => !finished[code]);
  if (remaining.length && String(credentials?.sayIntentionsDevKey || '').trim()) {
    const result = await fetchSayIntentionsAll(remaining, credentials);
    for (const code of remaining) put(code, result.airports?.[code]);
  }

  // 3. VATSIM METAR feed (public and reliable).
  remaining = icaos.filter((code) => !finished[code]);
  await Promise.all(
    remaining.map(async (code) => {
      try {
        const metar = await fetchVatsimMetar(code);
        if (!metar) return;
        const taf = await fetchAwcTaf(code);
        // ATIS is merged from the network snapshot once both requests settle.
        put(code, buildWeatherAirport(code, { metar, taf, atis: null, atisCode: null }, 'vatsim'));
      } catch {
        // The next fallback handles it.
      }
    }),
  );

  // 4. IVAO (direct API when a key is saved, otherwise live ATIS extraction).
  // This step needs the network feed's ATIS, so await it only when this fallback is reached.
  remaining = icaos.filter((code) => !finished[code]);
  if (remaining.length) {
    const network = await networkPromise;
    await Promise.all(
      remaining.map(async (code) => {
        const airport = await fetchIvaoAirport(code, credentials, network);
        put(code, airport);
      }),
    );
  }

  // 5. Aviation Weather Center as the final safety net.
  remaining = icaos.filter((code) => !finished[code]);
  await Promise.all(
    remaining.map(async (code) => {
      put(code, await fetchAwcAirport(code));
    }),
  );

  return icaos.map((code) => finished[code]);
}

function networkFallback(error) {
  return { connected: false, updatedAt: null, pilotsOnline: 0, totalControllers: 0, airports: {}, error };
}

/** Attach online ATIS text from the network snapshot to matching VATSIM/IVAO airport reports. */
function withNetworkAtis(airports, network) {
  return airports.map((airport) => {
    if (airport.atis || (airport.sourceId !== 'vatsim' && airport.sourceId !== 'ivao')) return airport;
    const info =
      airport.sourceId === 'vatsim'
        ? network?.vatsim?.airports?.[airport.icao]?.atis ?? null
        : network?.ivao?.airports?.[airport.icao]?.atis ?? null;
    if (!info?.text) return airport;
    return {
      ...airport,
      atis: String(info.text).replace(/\s+/g, ' ').trim().slice(0, 1500),
      atisCode: info.code ?? airport.atisCode ?? null,
    };
  });
}

export async function resolveWeather({ icaos, source = 'auto', credentials = {} }) {
  const codes = Array.from(new Set((Array.isArray(icaos) ? icaos : String(icaos || '').split(','))))
    .map((c) => String(c || '').trim().toUpperCase())
    .filter((c) => /^[A-Z0-9]{4}$/.test(c))
    .slice(0, 6);
  if (codes.length === 0) throw new Error('Select at least one airport ICAO code.');
  const chosenSource = WEATHER_SOURCES.includes(source) ? source : 'auto';
  const safeCredentials = {
    sayIntentionsApiKey: String(credentials?.sayIntentionsApiKey || '').trim().slice(0, 300),
    sayIntentionsDevKey: String(credentials?.sayIntentionsDevKey || '').trim().slice(0, 300),
    ivaoApiKey: String(credentials?.ivaoApiKey || '').trim().slice(0, 300),
  };

  // Network feeds and weather run together; network ATC data is supplementary and is merged
  // into airport reports once both settle, so weather never waits for the network first.
  const networkPromise = getNetworkSnapshot(codes).catch(() => null);
  let airports = [];

  if (chosenSource === 'auto') {
    airports = await fetchAutoWeather(codes, safeCredentials, networkPromise);
  } else if (chosenSource === 'vatsim') {
    airports = await Promise.all(codes.map((code) => fetchVatsimAirport(code, null)));
  } else if (chosenSource === 'ivao') {
    const network = await networkPromise;
    airports = await Promise.all(codes.map((code) => fetchIvaoAirport(code, safeCredentials, network)));
  } else if (chosenSource === 'beyondatc') {
    airports = await Promise.all(codes.map((code) => fetchBeyondAtcAirport(code)));
  } else if (chosenSource === 'sayintentions') {
    const result = await fetchSayIntentionsAll(codes, safeCredentials);
    airports = codes.map((code) => result.airports[code]);
  }

  const network = (await networkPromise) ?? {
    vatsim: networkFallback('VATSIM network feed did not respond.'),
    ivao: networkFallback('IVAO public feed did not respond.'),
  };
  airports = withNetworkAtis(airports, network);

  airports = airports.map(
    (airport, index) =>
      airport ??
      buildWeatherAirport(codes[index], { metar: null, note: 'Weather source did not return a report.' }, chosenSource),
  );
  const notices = Array.from(new Set(airports.filter((a) => !a.available && a.note).map((a) => a.note)));

  return {
    requestedSource: chosenSource,
    generatedAt: nowIso(),
    airports,
    network,
    notices,
  };
}
