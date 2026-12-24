import type { Airline, RouteDef } from '../types';
import { getAirport } from '../data/airports';
import { getAlternateIata } from './aviation';

const SIMBRIEF_DISPATCH_URL = 'https://dispatch.simbrief.com/options/custom';
const MONTHS = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];

// App aircraft codes that differ from SimBrief's supported dispatch type codes.
const SIMBRIEF_AIRCRAFT_TYPES: Record<string, string> = {
  AT72: 'AT76',
  AT7F: 'AT76',
  AT42: 'AT46',
  AT4F: 'AT46',
  E75L: 'E175',
  E19F: 'E190',
  A221: 'BCS1',
  A223: 'BCS3',
  A31F: 'A310',
  A33F: 'A332',
  A34F: 'A343',
  B38F: 'B738',
  B72F: 'B722',
  B73F: 'B737',
  B744F: 'B74F',
  B748F: 'B48F',
  B46F: 'B462',
  M11F: 'MD1F',
  C408: 'C208',
  BE99: 'B190',
  SF3F: 'SF34',
  DC6F: 'DC6',
};

export function simbriefAircraftType(aircraftCode: string): string {
  return SIMBRIEF_AIRCRAFT_TYPES[aircraftCode] ?? aircraftCode;
}

export interface SimBriefDispatchInput {
  pilotId: string;
  airline: Pick<Airline, 'iata' | 'icao'>;
  route: RouteDef;
  departureUtc: Date;
  alternateIata?: string | null;
}

/**
 * Build the public SimBrief dispatch URL with this sector prefilled.
 * SimBrief requires a logged-in browser session and the Generate Flight click.
 */
export function buildSimBriefDispatchUrl({
  pilotId,
  airline,
  route,
  departureUtc,
  alternateIata,
}: SimBriefDispatchInput): string {
  const origin = getAirport(route.origin);
  const destination = getAirport(route.destination);
  const alternate = alternateIata ?? getAlternateIata(route.destination);
  const alternateAirport = alternate ? getAirport(alternate) : null;
  const airlineCode = (airline.icao || airline.iata || 'TAR').trim().toUpperCase();
  const flightNumber =
    route.flightNo.replace(/\D/g, '') || route.callsign.replace(/^\D+/, '').trim();
  const callsign = route.callsign.trim().toUpperCase() || `${airlineCode}${flightNumber}`;
  const date = `${String(departureUtc.getUTCDate()).padStart(2, '0')}${MONTHS[departureUtc.getUTCMonth()]}${String(
    departureUtc.getUTCFullYear() % 100,
  ).padStart(2, '0')}`;

  const params = new URLSearchParams();
  if (airlineCode) params.set('airline', airlineCode);
  if (flightNumber) params.set('fltnum', flightNumber);
  params.set('type', simbriefAircraftType(route.aircraftCode));
  params.set('orig', (origin?.icao || route.origin).toUpperCase());
  params.set('dest', (destination?.icao || route.destination).toUpperCase());
  params.set('date', date);
  params.set('deph', String(departureUtc.getUTCHours()).padStart(2, '0'));
  params.set('depm', String(departureUtc.getUTCMinutes()).padStart(2, '0'));
  params.set('steh', String(Math.floor(route.blockMinutes / 60)));
  params.set('stem', String(route.blockMinutes % 60).padStart(2, '0'));
  if (callsign) params.set('callsign', callsign);
  if (alternate) params.set('altn', (alternateAirport?.icao || alternate).toUpperCase());
  if (route.cruiseAltFt > 0) params.set('fl', String(route.cruiseAltFt));
  if (/^\d{1,7}$/.test(pilotId.trim())) params.set('pid', pilotId.trim());

  return `${SIMBRIEF_DISPATCH_URL}?${params.toString()}`;
}
