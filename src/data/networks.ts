import type { RouteDef } from '../types';
import { AIRLINES, AIRLINES_BY_ID } from './airlines';
import { AIRPORTS, getAirport } from './airports';
import { AIRCRAFT } from './fleet';
import { REGIONAL_ROUTES } from './networks/regional';
import { EXTRA_REGIONAL_ROUTES } from './networks/regional-extra';
import { LCC_ROUTES } from './networks/lcc';
import { MAJOR_AMERICAS_ROUTES } from './networks/major-americas';
import { MAJOR_EUROPE_ROUTES } from './networks/major-world-a';
import { MAJOR_WORLD_ROUTES } from './networks/major-world-b';
import { CARGO_EXPRESS_ROUTES } from './networks/cargo-express';
import { CARGO_GLOBAL_ROUTES } from './networks/cargo-global';
import { CARGO_FEEDER_ROUTES } from './networks/cargo-feeders';
import { WORLD_ROUTES } from './networks/world';
import { GAPFILL_ROUTES } from './networks/gapfill';
import { REGION_ROUTES } from './networks/regions';

const ROUTE_SOURCES: Record<string, string>[] = [
  REGIONAL_ROUTES,
  EXTRA_REGIONAL_ROUTES,
  LCC_ROUTES,
  MAJOR_AMERICAS_ROUTES,
  MAJOR_EUROPE_ROUTES,
  MAJOR_WORLD_ROUTES,
  CARGO_EXPRESS_ROUTES,
  CARGO_GLOBAL_ROUTES,
  CARGO_FEEDER_ROUTES,
  WORLD_ROUTES,
  GAPFILL_ROUTES,
  REGION_ROUTES,
];

const RAW_ROUTES: Record<string, string> = {};
for (const source of ROUTE_SOURCES) {
  for (const [airlineId, routes] of Object.entries(source)) {
    RAW_ROUTES[airlineId] = RAW_ROUTES[airlineId] ? `${RAW_ROUTES[airlineId]}, ${routes}` : routes;
  }
}

export const ROUTE_ISSUES: string[] = [];

export function haversineNm(
  lat1: number,
  lon1: number,
  lat2: number,
  lon2: number,
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 3440.065; // Earth radius in nautical miles
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * R * Math.asin(Math.min(1, Math.sqrt(a)));
}

export function routeDistanceNm(originIata: string, destIata: string): number {
  const a = getAirport(originIata);
  const b = getAirport(destIata);
  if (!a || !b) return 0;
  return Math.round(haversineNm(a.lat, a.lon, b.lat, b.lon));
}

export function cruiseAltitudeFor(distanceNm: number, rangeNm: number, cruiseKt: number): number {
  if (cruiseKt < 330) {
    if (distanceNm < 150) return 12000;
    if (distanceNm < 300) return 18000;
    return 24000;
  }
  let alt: number;
  if (distanceNm < 250) alt = 20000;
  else if (distanceNm < 450) alt = 28000;
  else if (distanceNm < 800) alt = 33000;
  else if (distanceNm < 1500) alt = 35000;
  else if (distanceNm < 3000) alt = 37000;
  else if (distanceNm < 4500) alt = 39000;
  else alt = 41000;
  const ceiling = rangeNm >= 5500 ? 41000 : 39000;
  return Math.min(alt, ceiling);
}

export function blockMinutesFor(distanceNm: number, cruiseKt: number): number {
  const airborne = (distanceNm / cruiseKt) * 60;
  const total = Math.max(35, airborne + 34);
  return Math.round(total / 5) * 5;
}

function hashString(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

export function buildRoute(airlineId: string, raw: string, index: number): RouteDef | null {
  const airline = AIRLINES_BY_ID[airlineId];
  if (!airline) {
    ROUTE_ISSUES.push(`${airlineId}: unknown airline`);
    return null;
  }
  const match = raw.trim().match(/^([A-Z]{3})-([A-Z]{3})\s+([A-Z0-9]{3,5})$/);
  if (!match) {
    ROUTE_ISSUES.push(`${airlineId}: bad route "${raw}"`);
    return null;
  }
  const [, origin, destination, aircraftCode] = match;
  if (origin === destination) {
    ROUTE_ISSUES.push(`${airlineId}: ${origin}-${destination} is a circle`);
    return null;
  }
  const originAirport = AIRPORTS[origin];
  const destAirport = AIRPORTS[destination];
  if (!originAirport || !destAirport) {
    ROUTE_ISSUES.push(`${airlineId}: ${origin}-${destination} uses an unknown airport`);
    return null;
  }
  if (!airline.fleet.includes(aircraftCode)) {
    ROUTE_ISSUES.push(`${airlineId}: ${aircraftCode} is not in the fleet (${origin}-${destination})`);
    return null;
  }
  const aircraft = AIRCRAFT[aircraftCode];
  if (!aircraft) {
    ROUTE_ISSUES.push(`${airlineId}: unknown aircraft ${aircraftCode}`);
    return null;
  }
  const distanceNm = routeDistanceNm(origin, destination);
  if (distanceNm > aircraft.rangeNm * 1.02) {
    ROUTE_ISSUES.push(
      `${airlineId}: ${origin}-${destination} is ${distanceNm} nm, beyond ${aircraftCode} range ${aircraft.rangeNm} nm`,
    );
    return null;
  }
  const blockMinutes = blockMinutesFor(distanceNm, aircraft.cruiseKt);
  const cruiseAltFt = cruiseAltitudeFor(distanceNm, aircraft.rangeNm, aircraft.cruiseKt);
  const numberSeed = hashString(`${airlineId}:${origin}:${destination}:${index}`);
  const flightNumber = String(100 + (numberSeed % 8900));
  const flightPrefix = airline.iata || airline.icao || 'TA';
  const callsignPrefix = airline.icao || airline.iata || 'TAR';
  const callsign = `${callsignPrefix}${flightNumber}`;
  return {
    id: `${airlineId}:${origin}-${destination}:${index}`,
    airlineId,
    origin,
    destination,
    aircraftCode,
    flightNo: `${flightPrefix} ${flightNumber}`,
    callsign,
    cargo: aircraft.cargo,
    distanceNm,
    blockMinutes,
    cruiseAltFt,
    xpBase: Math.round(distanceNm * 1.25 + blockMinutes * 1.6 + (aircraft.cargo ? 80 : 50)),
  };
}

function parseRoutes(): Record<string, RouteDef[]> {
  const result: Record<string, RouteDef[]> = {};
  for (const airline of AIRLINES) {
    const raw = RAW_ROUTES[airline.id];
    if (!raw) {
      ROUTE_ISSUES.push(`${airline.id}: no routes defined`);
      result[airline.id] = [];
      continue;
    }
    const seen = new Set<string>();
    const parsed: RouteDef[] = [];
    raw
      .split(/[,\n]/)
      .map((entry) => entry.trim())
      .filter(Boolean)
      .forEach((entry, index) => {
        const route = buildRoute(airline.id, entry, index);
        if (!route) return;
        const key = `${route.origin}-${route.destination}-${route.aircraftCode}`;
        if (seen.has(key)) {
          ROUTE_ISSUES.push(`${airline.id}: duplicate route ${key}`);
          return;
        }
        seen.add(key);
        parsed.push(route);
      });
    result[airline.id] = parsed;
  }
  for (const key of Object.keys(RAW_ROUTES)) {
    if (!AIRLINES_BY_ID[key]) ROUTE_ISSUES.push(`${key}: routes defined for unknown airline`);
  }
  return result;
}

export const AIRLINE_ROUTES: Record<string, RouteDef[]> = parseRoutes();
export const ALL_ROUTES: RouteDef[] = Object.values(AIRLINE_ROUTES).flat();

export function getAirlineRoutes(airlineId: string | null | undefined): RouteDef[] {
  if (!airlineId) return [];
  return AIRLINE_ROUTES[airlineId] ?? [];
}

export function getRoute(routeId: string): RouteDef | null {
  return ALL_ROUTES.find((route) => route.id === routeId) ?? null;
}
