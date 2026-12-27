import type {
  DecodedMetar,
  NetworkAirportStatus,
  NetworkSummary,
  RouteDef,
  SimBriefPlan,
  WeatherAirport,
  WeatherSourceId,
} from '../types';
import { getAirport } from '../data/airports';
import { formatNumber } from './locale';

export interface WeatherSourceOption {
  id: WeatherSourceId;
  label: string;
  short: string;
  hint: string;
}

export const WEATHER_SOURCE_OPTIONS: WeatherSourceOption[] = [
  {
    id: 'auto',
    label: 'Auto',
    short: 'AUTO',
    hint: 'Tries BeyondATC, then SayIntentions, VATSIM, IVAO and finally the Aviation Weather Center.',
  },
  {
    id: 'sayintentions',
    label: 'SayIntentions',
    short: 'SI',
    hint: 'Uses your SayIntentions pilot API key and SAPI developer key, or the local SayIntentions flight feed.',
  },
  {
    id: 'beyondatc',
    label: 'BeyondATC',
    short: 'BATC',
    hint: 'Reads METAR and ATIS from the BeyondATC ACARS service running on this PC (port 57698).',
  },
  {
    id: 'vatsim',
    label: 'VATSIM',
    short: 'VATSIM',
    hint: 'Public VATSIM METAR feed, plus live VATSIM ATIS and controller positions.',
  },
  {
    id: 'ivao',
    label: 'IVAO',
    short: 'IVAO',
    hint: 'IVAO public network feed and online ATIS. Add an IVAO API key in Integrations for direct METAR and TAF at any airport.',
  },
];

export function weatherSourceLabel(id: string): string {
  return WEATHER_SOURCE_OPTIONS.find((option) => option.id === id)?.label ?? id;
}

export function formatWind(decoded: DecodedMetar | null): string {
  if (!decoded) return '—';
  const { windDir, windSpeed, windGust, variableFrom, variableTo } = decoded;
  if (windSpeed === null) return 'Calm / light';
  if (windSpeed === 0) return 'Calm';
  const speed = `${windSpeed} kt${windGust ? ` G ${windGust} kt` : ''}`;
  if (windDir !== null) return `${String(windDir).padStart(3, '0')}° at ${speed}`;
  if (variableFrom !== null && variableTo !== null) return `VRB ${String(variableFrom).padStart(3, '0')}°–${String(variableTo).padStart(3, '0')}° at ${speed}`;
  return `Variable at ${speed}`;
}

export function formatVisibility(decoded: DecodedMetar | null): string {
  if (!decoded) return '—';
  if (decoded.cavok) return 'CAVOK · 10 km+';
  if (decoded.visibilityM !== null) {
    if (decoded.visibilityM >= 9999) return '10 km+';
    if (decoded.visibilityM >= 1000) return `${decoded.visibilityM} m`;
    return `${decoded.visibilityM} m`;
  }
  if (decoded.visibilitySm !== null) {
    if (decoded.visibilitySm >= 10) return '10 SM+';
    return `${decoded.visibilitySm} SM`;
  }
  return '—';
}

export function formatClouds(decoded: DecodedMetar | null): string {
  if (!decoded) return '—';
  if (decoded.cavok) return 'CAVOK';
  if (decoded.clouds.length === 0) return 'No cloud detected';
  return decoded.clouds
    .map((cloud) => {
      if (cloud.cover === 'SKC' || cloud.cover === 'CLR' || cloud.cover === 'NSC' || cloud.cover === 'NCD') return 'Clear';
      if (cloud.baseFt === null) return cloud.cover;
      return `${cloud.cover} ${Math.round(cloud.baseFt / 100) * 100} ft`;
    })
    .join(' · ');
}

export function formatTemperature(decoded: DecodedMetar | null): string {
  if (!decoded || decoded.temperatureC === null) return '—';
  const temp = `${Math.round(decoded.temperatureC)}°C`;
  if (decoded.dewpointC === null) return temp;
  return `${temp} / ${Math.round(decoded.dewpointC)}°C`;
}

export function formatAltimeter(decoded: DecodedMetar | null): string | null {
  if (!decoded) return null;
  if (decoded.altimeterHpa !== null) return `Q${decoded.altimeterHpa}`;
  if (decoded.altimeterInHg !== null) return `${decoded.altimeterInHg.toFixed(2)} inHg`;
  return null;
}

export function flightCategoryTone(category: string): 'good' | 'marginal' | 'low' | 'unknown' {
  if (category === 'VFR') return 'good';
  if (category === 'MVFR') return 'marginal';
  if (category === 'IFR' || category === 'LIFR') return 'low';
  return 'unknown';
}

/** A compact text snapshot stored on the active sector and PIREP. */
export function weatherConditions(airport: WeatherAirport): string {
  if (!airport.available || !airport.decoded) return `${airport.icao} weather unavailable (${airport.source})`;
  const d = airport.decoded;
  const parts = [
    `${airport.icao} ${d.flightCategory}`,
    `wind ${formatWind(d)}`,
    `vis ${formatVisibility(d)}`,
    d.temperatureC !== null ? `${Math.round(d.temperatureC)}°C` : null,
    formatAltimeter(d),
  ].filter(Boolean);
  return parts.join(' · ');
}

export function planMatchesRoute(plan: SimBriefPlan | null | undefined, route: RouteDef): boolean {
  if (!plan) return false;
  const originAirport = getAirport(route.origin);
  const destAirport = getAirport(route.destination);
  const origOk =
    plan.origin.iata.toUpperCase() === route.origin || plan.origin.icao.toUpperCase() === (originAirport?.icao ?? '');
  const destOk =
    plan.destination.iata.toUpperCase() === route.destination ||
    plan.destination.icao.toUpperCase() === (destAirport?.icao ?? '');
  return origOk && destOk;
}

export function formatSimBriefWeight(kg: number | null, units: string): string {
  if (kg === null || !Number.isFinite(kg)) return '—';
  if (units.toLowerCase() === 'lbs') return `${formatNumber(Math.round(kg * 2.20462))} lb`;
  return `${formatNumber(Math.round(kg))} kg`;
}

export function atcSummary(airport: NetworkAirportStatus | undefined): string {
  if (!airport) return 'No station data';
  const parts: string[] = [];
  if (airport.atis) parts.push(`ATIS ${airport.atis.code ?? '—'}`);
  if (airport.controllers.length > 0) parts.push(`${airport.controllers.length} online`);
  if (parts.length === 0) return 'No ATC online';
  return parts.join(' · ');
}

export function networkAirport(network: NetworkSummary | null | undefined, icao: string): NetworkAirportStatus | undefined {
  return network?.airports?.[icao.toUpperCase()];
}
