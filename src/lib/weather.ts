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
import { t } from './i18n';

export interface WeatherSourceOption {
  id: WeatherSourceId;
  label: string;
  short: string;
  hint: string;
}

export const WEATHER_SOURCE_OPTIONS: WeatherSourceOption[] = [
  {
    id: 'auto',
    get label() {
      return t('weather.source.auto');
    },
    short: 'AUTO',
    get hint() {
      return t('weather.source.auto.hint');
    },
  },
  {
    id: 'sayintentions',
    label: 'SayIntentions',
    short: 'SI',
    get hint() {
      return t('weather.source.sayintentions.hint');
    },
  },
  {
    id: 'beyondatc',
    label: 'BeyondATC',
    short: 'BATC',
    get hint() {
      return t('weather.source.beyondatc.hint');
    },
  },
  {
    id: 'vatsim',
    label: 'VATSIM',
    short: 'VATSIM',
    get hint() {
      return t('weather.source.vatsim.hint');
    },
  },
  {
    id: 'ivao',
    label: 'IVAO',
    short: 'IVAO',
    get hint() {
      return t('weather.source.ivao.hint');
    },
  },
];

export function weatherSourceLabel(id: string): string {
  return WEATHER_SOURCE_OPTIONS.find((option) => option.id === id)?.label ?? id;
}

export function formatWind(decoded: DecodedMetar | null): string {
  if (!decoded) return '—';
  const { windDir, windSpeed, windGust, variableFrom, variableTo } = decoded;
  if (windSpeed === null) return t('wx.wind.calmLight');
  if (windSpeed === 0) return t('wx.wind.calm');
  const speed = `${windSpeed} kt${windGust ? t('wx.wind.gustSuffix', { gust: windGust }) : ''}`;
  if (windDir !== null) return t('wx.wind.dirAt', { direction: String(windDir).padStart(3, '0'), speed });
  if (variableFrom !== null && variableTo !== null) {
    return t('wx.wind.variable', {
      from: String(variableFrom).padStart(3, '0'),
      to: String(variableTo).padStart(3, '0'),
      speed,
    });
  }
  return t('wx.wind.variableAt', { speed });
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
  if (decoded.clouds.length === 0) return t('wx.cloud.noCloud');
  return decoded.clouds
    .map((cloud) => {
      if (cloud.cover === 'SKC' || cloud.cover === 'CLR' || cloud.cover === 'NSC' || cloud.cover === 'NCD') {
        return t('wx.cloud.clear');
      }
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
  if (!airport.available || !airport.decoded) {
    return t('wx.conditions.unavailable', { icao: airport.icao, source: airport.source });
  }
  const d = airport.decoded;
  const parts = [
    `${airport.icao} ${d.flightCategory}`,
    t('wx.conditions.wind', { wind: formatWind(d) }),
    t('wx.conditions.vis', { vis: formatVisibility(d) }),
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
  if (!airport) return t('wx.atc.noStation');
  const parts: string[] = [];
  if (airport.atis) parts.push(`ATIS ${airport.atis.code ?? '—'}`);
  if (airport.controllers.length > 0) {
    parts.push(t('wx.atc.online', { count: formatNumber(airport.controllers.length) }));
  }
  if (parts.length === 0) return t('wx.atc.none');
  return parts.join(' · ');
}

export function networkAirport(network: NetworkSummary | null | undefined, icao: string): NetworkAirportStatus | undefined {
  return network?.airports?.[icao.toUpperCase()];
}
