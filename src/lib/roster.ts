import type { Airline, Pilot, RosterBidLine, RosterDay, RouteDef } from '../types';
import { AIRCRAFT } from '../data/fleet';
import { getAirport } from '../data/airports';
import { t } from './i18n';

function hashSeed(seed: string): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash;
}

/** Monday 00:00 UTC of the week that holds the given date, as YYYY-MM-DD. */
export function rosterWeekStart(iso: string): string {
  const date = new Date(iso);
  const base = Number.isFinite(date.getTime()) ? date : new Date();
  const day = base.getUTCDay();
  const offset = day === 0 ? -6 : 1 - day;
  const monday = new Date(Date.UTC(base.getUTCFullYear(), base.getUTCMonth(), base.getUTCDate() + offset));
  return monday.toISOString().slice(0, 10);
}

export function rosterWeekDates(weekStart: string): string[] {
  const start = Date.parse(`${weekStart}T00:00:00.000Z`);
  return Array.from({ length: 7 }, (_, index) => new Date(start + index * 86400000).toISOString().slice(0, 10));
}

function addMinutes(time: string, minutes: number): string {
  const [hours, mins] = time.split(':').map(Number);
  const total = ((hours * 60 + mins + minutes) % 1440 + 1440) % 1440;
  return `${String(Math.floor(total / 60)).padStart(2, '0')}:${String(total % 60).padStart(2, '0')}`;
}

const LINE_PATTERNS: Record<'A' | 'B' | 'C', { name: string; pattern: string; kinds: RosterDay['kind'][] }> = {
  A: {
    get name() {
      return t('liba.roster.lineA.name');
    },
    get pattern() {
      return t('liba.roster.lineA.pattern');
    },
    kinds: ['flight', 'flight', 'flight', 'flight', 'reserve', 'off', 'off'],
  },
  B: {
    get name() {
      return t('liba.roster.lineB.name');
    },
    get pattern() {
      return t('liba.roster.lineB.pattern');
    },
    kinds: ['off', 'flight', 'flight', 'flight', 'flight', 'flight', 'reserve'],
  },
  C: {
    get name() {
      return t('liba.roster.lineC.name');
    },
    get pattern() {
      return t('liba.roster.lineC.pattern');
    },
    kinds: ['flight', 'off', 'reserve', 'flight', 'flight', 'flight', 'flight'],
  },
};

const REPORT_TIMES = ['05:40', '06:25', '07:10', '08:30', '09:45', '12:15', '14:30', '16:45'];

/** Build the three bid lines for this airline's week. The same inputs always give the same roster. */
export function buildRoster(
  airline: Airline,
  routes: RouteDef[],
  pilot: Pilot,
  weekStart: string,
): RosterBidLine[] {
  const dates = rosterWeekDates(weekStart);
  const owned = routes.filter((route) => pilot.ratingIds.includes(AIRCRAFT[route.aircraftCode]?.ratingId ?? ''));
  const pool = owned.length > 0 ? owned : routes;
  const base = getAirport(pilot.baseIata)?.iata ?? '';
  const sorted = [...pool].sort((a, b) => {
    const aBase = a.origin === base ? 0 : 1;
    const bBase = b.origin === base ? 0 : 1;
    if (aBase !== bBase) return aBase - bBase;
    return a.flightNo.localeCompare(b.flightNo);
  });

  return (['A', 'B', 'C'] as const).map((lineId) => {
    const config = LINE_PATTERNS[lineId];
    let cursor = 0;
    const days: RosterDay[] = dates.map((date, dayIndex) => {
      const kind = config.kinds[dayIndex];
      if (kind === 'off') {
        return { date, kind, reportTime: null, sectors: [], note: t('liba.roster.dayOff') };
      }
      if (kind === 'reserve') {
        return {
          date,
          kind,
          reportTime: '06:00',
          sectors: [],
          note: t('liba.roster.reserve', { base: pilot.baseIata || t('liba.roster.baseWord') }),
        };
      }
      if (sorted.length === 0) {
        return { date, kind: 'off', reportTime: null, sectors: [], note: t('liba.roster.noSectors') };
      }
      const daySeed = hashSeed(`${airline.id}|${weekStart}|${lineId}|${dayIndex}`);
      const firstIndex = (cursor + daySeed) % sorted.length;
      const first = sorted[firstIndex];
      const reportTime = REPORT_TIMES[(daySeed >>> 3) % REPORT_TIMES.length];
      const sectors = [
        {
          routeId: first.id,
          flightNo: first.flightNo,
          origin: first.origin,
          destination: first.destination,
          blockMinutes: first.blockMinutes,
          aircraftCode: first.aircraftCode,
          reportTime,
        },
      ];
      // Short sectors can pair into a two-sector day.
      if (first.blockMinutes <= 170 && sorted.length > 1 && (daySeed & 1) === 0) {
        const second = sorted[(firstIndex + 1 + ((daySeed >>> 5) % (sorted.length - 1))) % sorted.length];
        if (second.id !== first.id) {
          const secondReport = addMinutes(reportTime, first.blockMinutes + 50);
          sectors.push({
            routeId: second.id,
            flightNo: second.flightNo,
            origin: second.origin,
            destination: second.destination,
            blockMinutes: second.blockMinutes,
            aircraftCode: second.aircraftCode,
            reportTime: secondReport,
          });
        }
      }
      cursor = (firstIndex + 1) % sorted.length;
      const note =
        sectors.length > 1
          ? t('liba.roster.sectorsScheduledMany', { count: sectors.length })
          : t('liba.roster.sectorsScheduledOne');
      return { date, kind, reportTime, sectors, note };
    });
    return { id: lineId, name: config.name, pattern: config.pattern, days };
  });
}
