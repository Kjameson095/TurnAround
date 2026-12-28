import type { Airport } from '../data/airports';
import { getAirport } from '../data/airports';
import type { RouteDef } from '../types';
import { t } from './i18n';

export type DaylightKind = 'day' | 'night' | 'mixed';

export interface TimetableSlot {
  id: string;
  label: string;
  departureDateLocal: string;
  departureLocal: string;
  arrivalLocal: string;
  arrivalDayOffset: number;
  departureUtc: string;
  arrivalUtc: string;
  daylight: DaylightKind;
}

export interface TimetableSlotWithRoute extends TimetableSlot {
  routeId: string;
  flightNo: string;
  origin: string;
  destination: string;
}

const formatterCache = new Map<string, Intl.DateTimeFormat>();

function formatterFor(timeZone: string): Intl.DateTimeFormat {
  let formatter = formatterCache.get(timeZone);
  if (!formatter) {
    formatter = new Intl.DateTimeFormat('en-GB', {
      timeZone,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23',
    });
    formatterCache.set(timeZone, formatter);
  }
  return formatter;
}

function zonedParts(date: Date, timeZone: string): { year: number; month: number; day: number; hour: number; minute: number; second: number } {
  const parts: Record<string, string> = {};
  for (const part of formatterFor(timeZone).formatToParts(date)) {
    if (part.type !== 'literal') parts[part.type] = part.value;
  }
  return {
    year: Number(parts.year),
    month: Number(parts.month),
    day: Number(parts.day),
    hour: Number(parts.hour) % 24,
    minute: Number(parts.minute),
    second: Number(parts.second),
  };
}

function offsetMinutesAt(date: Date, timeZone: string): number {
  const parts = zonedParts(date, timeZone);
  const asUtc = Date.UTC(parts.year, parts.month - 1, parts.day, parts.hour, parts.minute, parts.second);
  const rounded = Math.floor(date.getTime() / 1000) * 1000;
  return Math.round((asUtc - rounded) / 60000);
}

export function isValidHhmm(value: unknown): value is string {
  return typeof value === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(value);
}

export function isValidLocalDate(value: unknown): value is string {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = Date.parse(`${value}T00:00:00.000Z`);
  return Number.isFinite(parsed) && new Date(parsed).toISOString().slice(0, 10) === value;
}

export function hhmmToMinutes(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

export function minutesToHhmm(minutes: number): string {
  const normalized = ((Math.round(minutes) % 1440) + 1440) % 1440;
  return `${String(Math.floor(normalized / 60)).padStart(2, '0')}:${String(normalized % 60).padStart(2, '0')}`;
}

/** Calendar date (YYYY-MM-DD) at an instant in the airport time zone. */
export function localDateAt(date: Date, timeZone: string): string {
  const parts = zonedParts(date, timeZone);
  return `${parts.year}-${String(parts.month).padStart(2, '0')}-${String(parts.day).padStart(2, '0')}`;
}

/** Local clock time (HH:MM) at an instant in the airport time zone. */
export function localTimeAt(date: Date, timeZone: string): string {
  const parts = zonedParts(date, timeZone);
  return `${String(parts.hour).padStart(2, '0')}:${String(parts.minute).padStart(2, '0')}`;
}

/** UTC instant for a local planned departure at an airport. Returns null for invalid input. */
export function plannedDepartureUtcFor(originIata: string, dateLocal: string, timeLocal: string): Date | null {
  if (!isValidLocalDate(dateLocal) || !isValidHhmm(timeLocal)) return null;
  const airport = getAirport(originIata);
  return zonedDateTimeToUtc(dateLocal, timeLocal, airport?.tz || 'UTC');
}

/** Minutes from now until a reserved departure. Negative means it has passed. */
export function reservationMinutesUntil(
  route: Pick<RouteDef, 'origin'>,
  reservation: { plannedDate: string; plannedDepartureLocal: string },
  nowMs = Date.now(),
): number | null {
  const departure = plannedDepartureUtcFor(route.origin, reservation.plannedDate, reservation.plannedDepartureLocal);
  if (!departure) return null;
  return (departure.getTime() - nowMs) / 60000;
}

/** Convert a local wall-clock date and time at a time zone into a UTC instant. */
export function zonedDateTimeToUtc(dateLocal: string, timeLocal: string, timeZone: string): Date {
  const [year, month, day] = dateLocal.split('-').map(Number);
  const [hours, minutes] = timeLocal.split(':').map(Number);
  const wallClock = Date.UTC(year, month - 1, day, hours, minutes, 0, 0);
  let guess = wallClock;
  for (let index = 0; index < 3; index += 1) {
    const offset = offsetMinutesAt(new Date(guess), timeZone);
    const next = wallClock - offset * 60000;
    if (next === guess) break;
    guess = next;
  }
  return new Date(guess);
}

/** Approximate solar elevation in degrees, enough to label day, dusk and night. */
function solarElevation(date: Date, lat: number, lon: number): number {
  const startOfYear = Date.UTC(date.getUTCFullYear(), 0, 1);
  const dayOfYear = Math.floor((date.getTime() - startOfYear) / 86400000) + 1;
  const utcHours = date.getUTCHours() + date.getUTCMinutes() / 60 + date.getUTCSeconds() / 3600;
  const gamma = (2 * Math.PI / 365) * (dayOfYear - 1 + (utcHours - 12) / 24);
  const eqtime =
    229.18 *
    (0.000075 +
      0.001868 * Math.cos(gamma) -
      0.032077 * Math.sin(gamma) -
      0.014615 * Math.cos(2 * gamma) -
      0.040849 * Math.sin(2 * gamma));
  const decl =
    0.006918 -
    0.399912 * Math.cos(gamma) +
    0.070257 * Math.sin(gamma) -
    0.006758 * Math.cos(2 * gamma) +
    0.000907 * Math.sin(2 * gamma) -
    0.002697 * Math.cos(3 * gamma) +
    0.00148 * Math.sin(3 * gamma);
  const solarMinutes = utcHours * 60 + eqtime + 4 * lon;
  const hourAngle = ((solarMinutes / 4 - 180) * Math.PI) / 180;
  const latRad = (lat * Math.PI) / 180;
  const cosZenith =
    Math.sin(latRad) * Math.sin(decl) + Math.cos(latRad) * Math.cos(decl) * Math.cos(hourAngle);
  const zenith = (Math.acos(Math.max(-1, Math.min(1, cosZenith))) * 180) / Math.PI;
  return 90 - zenith;
}

export function isDaylightAt(date: Date, airport: Pick<Airport, 'lat' | 'lon'> | null | undefined): boolean | null {
  if (!airport || !Number.isFinite(airport.lat) || !Number.isFinite(airport.lon)) return null;
  return solarElevation(date, airport.lat, airport.lon) > -0.833;
}

function routeHash(route: RouteDef): number {
  const seed = `${route.id}|${route.airlineId}|${route.flightNo}|${route.origin}|${route.destination}`;
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash;
}

const DAILY_BANKS = [
  { id: 'morning', labelKey: 'liba.timetable.morning', start: 6 * 60, span: 150 },
  { id: 'midday', labelKey: 'liba.timetable.midday', start: 10 * 60 + 45, span: 150 },
  { id: 'afternoon', labelKey: 'liba.timetable.afternoon', start: 14 * 60, span: 195 },
  { id: 'evening', labelKey: 'liba.timetable.evening', start: 18 * 60, span: 210 },
] as const;

/**
 * Daily timetable for a route on a local calendar date at the origin airport.
 * Every route has four daily departures, including an afternoon option.
 */
export function buildTimetable(route: RouteDef, dateLocal: string): TimetableSlot[] {
  const origin = getAirport(route.origin);
  const destination = getAirport(route.destination);
  const originZone = origin?.tz || 'UTC';
  const destinationZone = destination?.tz || 'UTC';
  const hash = routeHash(route);
  return DAILY_BANKS.map((bank, index) => {
    const minutes = bank.start + ((hash >>> (index * 5)) % bank.span);
    const departureLocal = minutesToHhmm(minutes);
    const departureUtc = zonedDateTimeToUtc(dateLocal, departureLocal, originZone);
    const arrivalUtc = new Date(departureUtc.getTime() + route.blockMinutes * 60000);
    const arrivalLocal = localTimeAt(arrivalUtc, destinationZone);
    const arrivalDateLocal = localDateAt(arrivalUtc, destinationZone);
    const arrivalDayOffset = Math.round(
      (Date.parse(`${arrivalDateLocal}T00:00:00.000Z`) - Date.parse(`${dateLocal}T00:00:00.000Z`)) / 86400000,
    );
    const departDay = isDaylightAt(departureUtc, origin);
    const arriveDay = isDaylightAt(arrivalUtc, destination);
    const daylight: DaylightKind =
      departDay === null || arriveDay === null
        ? 'mixed'
        : departDay && arriveDay
          ? 'day'
          : !departDay && !arriveDay
            ? 'night'
            : 'mixed';
    return {
      id: bank.id,
      label: t(bank.labelKey),
      departureDateLocal: dateLocal,
      departureLocal,
      arrivalLocal,
      arrivalDayOffset,
      departureUtc: departureUtc.toISOString(),
      arrivalUtc: arrivalUtc.toISOString(),
      daylight,
    };
  });
}

/** Next daily departure from the timetable, looking at today and tomorrow at the origin. */
export function nextTimetableDeparture(route: RouteDef, now = new Date()): TimetableSlot {
  const origin = getAirport(route.origin);
  const originZone = origin?.tz || 'UTC';
  const today = localDateAt(now, originZone);
  const tomorrow = localDateAt(new Date(now.getTime() + 86400000), originZone);
  const slots = [...buildTimetable(route, today), ...buildTimetable(route, tomorrow)];
  const upcoming = slots
    .filter((slot) => Date.parse(slot.departureUtc) >= now.getTime())
    .sort((a, b) => Date.parse(a.departureUtc) - Date.parse(b.departureUtc));
  return upcoming[0] ?? slots[0];
}

export function daylightLabel(kind: DaylightKind): string {
  if (kind === 'day') return t('liba.timetable.daylight');
  if (kind === 'night') return t('liba.timetable.night');
  return t('liba.timetable.mixed');
}
