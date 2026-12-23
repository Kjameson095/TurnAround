import type {
  ActiveFlight,
  Airline,
  CareerFocus,
  CareerPath,
  CareerState,
  FlightLog,
  LandingMetrics,
  LandingResult,
  LedgerEntry,
  LedgerType,
  Offer,
  PayBreakdown,
  Pilot,
  Rank,
  RouteDef,
  SimBriefPlan,
  TelemetryVerification,
} from '../types';
import { AIRLINES, AIRLINES_BY_ID, getAirline, airlineRatingIds } from '../data/airlines';
import { AIRCRAFT, RATINGS_BY_ID, TYPE_RATINGS } from '../data/fleet';
import { getAirlineRoutes, getRoute } from '../data/networks';
import { RANKS, TIER_VALUE } from '../data/ranks';
import {
  computeComfort,
  computePay,
  computeXp,
  crosswindComponents,
  formatMoney,
  getAlternateIata,
  gradeLanding,
  monthlySalaryFor,
  payloadBonusFor,
  perDiemFor,
  roundTo,
  tailNumberFor,
  validateLandingMetrics,
  vrefForPayload,
} from './aviation';
import type { LandingContext, LandingWind } from '../types';
import { rosterWeekStart } from './roster';
import { isValidHhmm, isValidLocalDate } from './timetable';

export const STATE_VERSION = 1;
export const DUTY_LIMIT_MINUTES = 12 * 60;
export const REST_MINIMUM_MINUTES = 10 * 60;
export const MAX_SECTORS_PER_DUTY = 6;
export const RECURRENT_COST = 2500;
export const RECURRENT_XP = 200;
export const CURRENCY_DAYS = 90;
export const CURRENCY_LANDINGS = 3;
export const SALARY_INTERVAL_DAYS = 30;
export const DIVERSION_PAY_FACTOR = 0.8;

export function uid(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

export function getRank(rankIndex: number): Rank {
  return RANKS[Math.max(0, Math.min(RANKS.length - 1, rankIndex))];
}

export function landingAverage(pilot: Pilot): number {
  if (pilot.landingCount <= 0) return 0;
  return pilot.landingSum / pilot.landingCount;
}

export interface RequirementStatus {
  key: string;
  label: string;
  met: boolean;
  current: number;
  target: number;
  ratio: number;
  detail: string;
}

export function getRankRequirements(pilot: Pilot, targetRankIndex: number): RequirementStatus[] {
  const rank = RANKS[targetRankIndex];
  if (!rank) return [];
  const avg = landingAverage(pilot);
  const hasLanding = pilot.landingCount > 0;
  const ratingCount = pilot.ratingIds.length;

  const reqs: RequirementStatus[] = [
    {
      key: 'hours',
      label: 'Flight hours',
      met: pilot.hours >= rank.minHours,
      current: pilot.hours,
      target: rank.minHours,
      ratio: rank.minHours === 0 ? 1 : Math.min(1, pilot.hours / rank.minHours),
      detail: `${pilot.hours.toFixed(1)} / ${rank.minHours} h`,
    },
    {
      key: 'flights',
      label: 'Sectors flown',
      met: pilot.flights >= rank.minFlights,
      current: pilot.flights,
      target: rank.minFlights,
      ratio: rank.minFlights === 0 ? 1 : Math.min(1, pilot.flights / rank.minFlights),
      detail: `${pilot.flights} / ${rank.minFlights} sectors`,
    },
    {
      key: 'landing',
      label: 'Landing average',
      met: rank.minLanding === 0 || (hasLanding && avg >= rank.minLanding),
      current: avg,
      target: rank.minLanding,
      ratio:
        rank.minLanding === 0
          ? 1
          : hasLanding
            ? Math.min(1, avg / rank.minLanding)
            : 0,
      detail:
        rank.minLanding === 0
          ? 'No minimum'
          : hasLanding
            ? `${avg.toFixed(1)} / ${rank.minLanding} average`
            : `Log a telemetry-verified landing to set your average (${rank.minLanding} needed)`,
    },
    {
      key: 'ratings',
      label: 'Type ratings',
      met: ratingCount >= rank.minRatings,
      current: ratingCount,
      target: rank.minRatings,
      ratio: rank.minRatings === 0 ? 1 : Math.min(1, ratingCount / rank.minRatings),
      detail: `${ratingCount} / ${rank.minRatings} held`,
    },
  ];
  return reqs;
}

export interface NextRankInfo {
  rank: Rank;
  nextRank: Rank | null;
  requirements: RequirementStatus[];
  ready: boolean;
  progress: number;
  average: number;
}

export function nextRankInfo(pilot: Pilot): NextRankInfo {
  const rank = getRank(pilot.rankIndex);
  const nextRank = RANKS[pilot.rankIndex + 1] ?? null;
  if (!nextRank) {
    return { rank, nextRank: null, requirements: [], ready: false, progress: 100, average: landingAverage(pilot) };
  }
  const requirements = getRankRequirements(pilot, pilot.rankIndex + 1);
  const ready = requirements.every((r) => r.met);
  const progress = Math.round(
    (requirements.reduce((sum, r) => sum + r.ratio, 0) / Math.max(1, requirements.length)) * 100,
  );
  return { rank, nextRank, requirements, ready, progress, average: landingAverage(pilot) };
}

function addLedger(
  state: CareerState,
  type: LedgerType,
  description: string,
  amount: number,
  timestamp = new Date().toISOString(),
): LedgerEntry {
  const entry: LedgerEntry = { id: uid('led'), timestamp, type, description, amount };
  state.pilot.balance += amount;
  state.ledger.unshift(entry);
  return entry;
}

export interface PromotionsResult {
  state: CareerState;
  promotions: Rank[];
}

export function applyPromotions(state: CareerState): PromotionsResult {
  const promotions: Rank[] = [];
  while (state.pilot.rankIndex < RANKS.length - 1) {
    const nextIndex = state.pilot.rankIndex + 1;
    const reqs = getRankRequirements(state.pilot, nextIndex);
    if (!reqs.every((r) => r.met)) break;
    const next = RANKS[nextIndex];
    state.pilot.rankIndex = nextIndex;
    if (next.promotionBonus > 0) {
      addLedger(state, 'promotion', `Promotion bonus — ${next.name}`, next.promotionBonus);
    }
    promotions.push(next);
  }
  return { state, promotions };
}

// ───────────────────────────── Airline offers ─────────────────────────────

export function roleTitleFor(pilot: Pilot): string {
  if (pilot.rankIndex >= 4) return 'Captain';
  if (pilot.rankIndex >= 1) return 'First Officer';
  return 'Cadet Pilot';
}

export function signingBonusFor(airline: Airline, pilot: Pilot): number {
  const base = airline.tier === 'regional' ? 2500 : airline.tier === 'lcc' ? 7500 : 20000;
  const cargoBonus = airline.cargo ? 1.15 : 1;
  const captainBonus = pilot.rankIndex >= 4 ? 5000 : 0;
  return roundTo(base * cargoBonus + captainBonus, 500);
}

export function buildOffer(pilot: Pilot, airline: Airline): Offer {
  const ownedCompatible = airline.fleet
    .filter((code) => AIRCRAFT[code] && pilot.ratingIds.includes(AIRCRAFT[code].ratingId))
    .sort((a, b) => AIRCRAFT[b].payFactor - AIRCRAFT[a].payFactor);
  const compatibleRatingIds = airlineRatingIds(airline).filter((id) => pilot.ratingIds.includes(id));
  const requiredRatingNames = airlineRatingIds(airline).map((id) => RATINGS_BY_ID[id]?.name ?? id);
  const requirements: Offer['requirements'] = [
    {
      label: 'Fleet type rating',
      met: compatibleRatingIds.length > 0,
      detail:
        compatibleRatingIds.length > 0
          ? `Holds ${compatibleRatingIds.map((id) => RATINGS_BY_ID[id]?.name ?? id).join(', ')}`
          : `Needs one of: ${requiredRatingNames.join(', ')}`,
    },
  ];
  if (airline.tier === 'major') {
    requirements.push(
      {
        label: 'Captain rank',
        met: pilot.rankIndex >= 4,
        detail: pilot.rankIndex >= 4 ? `${getRank(pilot.rankIndex).name}` : `Reach Captain (currently ${getRank(pilot.rankIndex).name})`,
      },
      {
        label: '180+ flight hours',
        met: pilot.hours >= 180,
        detail: `${pilot.hours.toFixed(1)} / 180 h`,
      },
      {
        label: 'Two type ratings',
        met: pilot.ratingIds.length >= 2,
        detail: pilot.ratingIds.length >= 2 ? `${pilot.ratingIds.length} ratings held` : `${pilot.ratingIds.length} of 2 held`,
      },
    );
  }
  const currentEmployer = getAirline(pilot.employerId);
  if (currentEmployer && currentEmployer.id !== airline.id) {
    const stepUp = TIER_VALUE[airline.tier] > TIER_VALUE[currentEmployer.tier];
    requirements.push({
      label: 'Move up a tier',
      met: stepUp,
      detail: stepUp
        ? `${currentEmployer.name} → ${airline.name}`
        : 'You already fly at this tier or higher. Finish your current chapter first.',
    });
  }
  const eligible = requirements.every((r) => r.met);
  const aircraftCode = ownedCompatible[0] ?? airline.fleet[0];
  return {
    airlineId: airline.id,
    role: roleTitleFor(pilot),
    aircraftCode,
    baseIata: airline.hubs[0] ?? '—',
    signingBonus: signingBonusFor(airline, pilot),
    payMultiplier: airline.payMultiplier,
    tier: airline.tier,
    eligible,
    blockers: requirements.filter((r) => !r.met).map((r) => r.detail),
    requirements,
  };
}

/**
 * Returns every airline offer a pilot can see for their current focus:
 * all carriers when unemployed, or only higher-tier carriers once employed.
 */
export function getOffers(state: CareerState): Offer[] {
  const pilot = state.pilot;
  const currentEmployer = getAirline(pilot.employerId);
  const currentTierValue = currentEmployer ? TIER_VALUE[currentEmployer.tier] : 0;
  return AIRLINES.filter((airline) => airline.cargo === (pilot.focus === 'cargo'))
    .filter((airline) => airline.id !== pilot.employerId)
    .filter((airline) => !currentEmployer || TIER_VALUE[airline.tier] > currentTierValue)
    .map((airline) => buildOffer(pilot, airline))
    .sort((a, b) => {
      if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
      const tierDiff = TIER_VALUE[a.tier] - TIER_VALUE[b.tier];
      if (tierDiff !== 0) return tierDiff;
      return b.payMultiplier - a.payMultiplier;
    });
}

export function acceptOffer(state: CareerState, airlineId: string): { state: CareerState; offer: Offer } {
  const next = structuredClone(state);
  const airline = getAirline(airlineId);
  if (!airline) throw new Error('That airline does not exist.');
  if (airline.cargo !== (next.pilot.focus === 'cargo')) throw new Error('That airline is not on your career track.');
  if (next.pilot.employerId === airlineId) throw new Error('You already fly for this airline.');
  const offer = buildOffer(next.pilot, airline);
  if (!offer.eligible) throw new Error(offer.blockers.join(' ') || 'You do not meet the requirements yet.');
  next.pilot.employerId = airlineId;
  next.pilot.baseIata = offer.baseIata;
  next.pilot.hiredAt = new Date().toISOString();
  addLedger(next, 'signing', `Signing bonus — ${airline.name}`, offer.signingBonus);
  next.pilot.xp += 500;
  return { state: next, offer };
}

// ───────────────────────────── Academy ─────────────────────────────

export interface RatingEligibility {
  eligible: boolean;
  reasons: string[];
}

export function ratingEligibility(state: CareerState, ratingId: string): RatingEligibility {
  const rating = RATINGS_BY_ID[ratingId];
  const reasons: string[] = [];
  if (!rating) return { eligible: false, reasons: ['Unknown type rating.'] };
  const { pilot } = state;
  if (!rating.uses.includes(pilot.focus)) reasons.push('Not used on your career track.');
  if (pilot.ratingIds.includes(ratingId)) reasons.push('Already on your licence.');
  if (pilot.rankIndex < rating.minRank) {
    reasons.push(`Requires ${RANKS[rating.minRank]?.name ?? 'a higher rank'} rank.`);
  }
  if (pilot.balance < rating.cost) {
    reasons.push(`Insufficient funds — ${formatMoney(rating.cost - pilot.balance)} more needed.`);
  }
  return { eligible: reasons.length === 0, reasons };
}

export function completeTypeRating(
  state: CareerState,
  ratingId: string,
): { state: CareerState; rating: typeof TYPE_RATINGS[number]; promotions: Rank[] } {
  const rating = RATINGS_BY_ID[ratingId];
  if (!rating) throw new Error('Unknown type rating.');
  const check = ratingEligibility(state, ratingId);
  if (!check.eligible) throw new Error(check.reasons.join(' '));
  const next = structuredClone(state);
  addLedger(next, 'training', `Type rating — ${rating.name}`, -rating.cost);
  next.pilot.ratingIds.push(ratingId);
  next.pilot.xp += 400;
  const promoted = applyPromotions(next);
  return { state: promoted.state, rating, promotions: promoted.promotions };
}

// ───────────────────────────── Flight lifecycle ─────────────────────────────

export function canFlyRoute(state: CareerState, route: RouteDef): { ok: boolean; reason: string | null } {
  const { pilot } = state;
  if (!pilot.employerId) return { ok: false, reason: 'You need an airline job before you can fly a line sector.' };
  if (route.airlineId !== pilot.employerId) return { ok: false, reason: 'This sector belongs to another airline.' };
  const aircraft = AIRCRAFT[route.aircraftCode];
  if (!aircraft) return { ok: false, reason: 'Unknown aircraft type.' };
  if (!pilot.ratingIds.includes(aircraft.ratingId)) {
    return { ok: false, reason: `Requires the ${RATINGS_BY_ID[aircraft.ratingId]?.name ?? aircraft.ratingId} type rating.` };
  }
  if (state.activeFlight) return { ok: false, reason: 'Finish or abort your active sector first.' };
  return { ok: true, reason: null };
}

export interface FlightIntel {
  weatherSource?: string | null;
  conditions?: string | null;
  simbriefUsed?: boolean;
  simbriefPlan?: SimBriefPlan | null;
  arrivalWind?: LandingWind | null;
  flightCategory?: string | null;
  plannedDate?: string | null;
  plannedDepartureLocal?: string | null;
}

export interface DutyStatus {
  dutyUsedMinutes: number;
  projectedMinutes: number;
  maxDutyMinutes: number;
  sectors: number;
  maxSectors: number;
  restUntil: string | null;
  canStart: boolean;
  reason: string | null;
}

export interface CurrencyStatus {
  current: boolean;
  landingsLast90: number;
  required: number;
  graceUntil: string | null;
  detail: string;
}

function logStartMs(log: FlightLog): number {
  if (log.flightTimes?.startedAt) return Date.parse(log.flightTimes.startedAt);
  return Date.parse(log.date) - log.blockMinutes * 60000;
}

function logEndMs(log: FlightLog): number {
  if (log.flightTimes?.rolloutAt) return Date.parse(log.flightTimes.rolloutAt);
  return Date.parse(log.date);
}

/** Flight duty and rest check based on the pilot's log times. */
export function dutyStatus(logs: FlightLog[], nowIso: string, pendingBlockMinutes = 0, delayMinutes = 0): DutyStatus {
  const now = Date.parse(nowIso);
  const sorted = [...logs]
    .filter((log) => Number.isFinite(logStartMs(log)) && Number.isFinite(logEndMs(log)))
    .sort((a, b) => logStartMs(a) - logStartMs(b));
  const past = sorted.filter((log) => logEndMs(log) <= now);
  const last = past[past.length - 1];
  const restUntilMs = last ? logEndMs(last) + REST_MINIMUM_MINUTES * 60000 : now;
  const onRest = last ? now < restUntilMs : false;
  let dutyStart = now;
  let sectors = 0;
  if (last && onRest) {
    // Walk back to the first flight of the current duty period (no 10 h rest inside it).
    dutyStart = logStartMs(last);
    sectors = 1;
    for (let index = past.length - 2; index >= 0; index -= 1) {
      const gapMinutes = (logStartMs(past[index + 1]) - logEndMs(past[index])) / 60000;
      if (gapMinutes >= REST_MINIMUM_MINUTES) break;
      dutyStart = Math.min(dutyStart, logStartMs(past[index]));
      sectors += 1;
    }
  }
  const dutyUsedMinutes = onRest ? Math.round((now - dutyStart) / 60000) : 0;
  const projectedMinutes =
    (onRest ? (now - dutyStart) / 60000 : 0) + Math.max(0, delayMinutes) + Math.max(0, pendingBlockMinutes);
  let reason: string | null = null;
  if (pendingBlockMinutes > 0) {
    if (onRest && sectors >= MAX_SECTORS_PER_DUTY) {
      reason = `Duty limit reached: ${sectors} of ${MAX_SECTORS_PER_DUTY} sectors flown in this duty period. Rest 10 hours before the next sector.`;
    } else if (projectedMinutes > DUTY_LIMIT_MINUTES) {
      reason = `Flight duty limit reached: this sector would make ${(projectedMinutes / 60).toFixed(1)} h of duty, above the ${DUTY_LIMIT_MINUTES / 60} h limit. Rest 10 hours before the next duty period.`;
    }
  }
  return {
    dutyUsedMinutes,
    projectedMinutes: Math.round(projectedMinutes),
    maxDutyMinutes: DUTY_LIMIT_MINUTES,
    sectors,
    maxSectors: MAX_SECTORS_PER_DUTY,
    restUntil: onRest && last ? new Date(restUntilMs).toISOString() : null,
    canStart: reason === null,
    reason,
  };
}

/** Landing currency: 3 counted landings in the last 90 days, with a 90-day grace period after hire or a recurrent check. */
export function currencyStatus(career: CareerState, nowIso: string): CurrencyStatus {
  const { pilot, log: logs, ledger } = career;
  const now = Date.parse(nowIso);
  const windowStart = now - CURRENCY_DAYS * 86400000;
  const landingsLast90 = logs.filter((log) => {
    if (log.unverified === true || log.telemetry === null) return false;
    const time = Date.parse(log.date);
    return Number.isFinite(time) && time >= windowStart && time <= now;
  }).length;
  const lastRecurrent = ledger
    .filter((entry) => entry.type === 'recurrent' && Number.isFinite(Date.parse(entry.timestamp)))
    .map((entry) => entry.timestamp)
    .sort()
    .pop();
  const baseTimes = [pilot.createdAt, pilot.hiredAt ?? pilot.createdAt, lastRecurrent].filter(
    (value): value is string => typeof value === 'string' && Number.isFinite(Date.parse(value)),
  );
  const baseline = baseTimes.reduce((latest, value) => Math.max(latest, Date.parse(value)), 0);
  const graceUntilMs = baseline + CURRENCY_DAYS * 86400000;
  const inGrace = now < graceUntilMs;
  const current = landingsLast90 >= CURRENCY_LANDINGS || inGrace;
  const detail = current
    ? inGrace && landingsLast90 < CURRENCY_LANDINGS
      ? `In initial currency grace until ${new Date(graceUntilMs).toISOString().slice(0, 10)} (${landingsLast90} of ${CURRENCY_LANDINGS} landings in 90 days)`
      : `${landingsLast90} landings in the last 90 days`
    : `Landing currency lapsed: ${landingsLast90} of ${CURRENCY_LANDINGS} landings in 90 days. Complete recurrent training in the Academy.`;
  return {
    current,
    landingsLast90,
    required: CURRENCY_LANDINGS,
    graceUntil: inGrace ? new Date(graceUntilMs).toISOString() : null,
    detail,
  };
}

function delayFor(routeId: string, conditions: string | null, nowMs: number): { minutes: number; reason: string | null } {
  let hash = 2166136261;
  const seed = `${routeId}|${new Date(nowMs).toISOString().slice(0, 10)}`;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  if (hash % 100 < 45) return { minutes: 0, reason: null };
  const badWeather = conditions ? /IFR|LIFR/i.test(conditions) : false;
  const reasons = badWeather
    ? ['Weather holding', 'Flow control into arrival', 'Low visibility arrival spacing']
    : ['ATC flow control', 'Late inbound aircraft', 'Gate hold', 'Holding pattern for arrival spacing'];
  return { minutes: 10 + (hash % 36), reason: reasons[hash % reasons.length] };
}

function payloadFactorFor(aircraft: { seats: number; payloadT: number }, plan: SimBriefPlan | null | undefined): number | null {
  if (!plan) return null;
  const raw = plan.cargoKg && plan.cargoKg > 0 && aircraft.payloadT > 0
    ? plan.cargoKg / (aircraft.payloadT * 1000)
    : plan.passengers && plan.passengers > 0 && aircraft.seats > 0
      ? plan.passengers / aircraft.seats
      : null;
  if (raw === null || !Number.isFinite(raw)) return null;
  return Math.round(Math.max(0, Math.min(1, raw)) * 100) / 100;
}

export function startFlight(state: CareerState, routeId: string, intel: FlightIntel = {}): CareerState {
  const route = getRoute(routeId);
  if (!route) throw new Error('That route is no longer in the schedule.');
  const check = canFlyRoute(state, route);
  if (!check.ok) throw new Error(check.reason ?? 'You cannot fly this sector.');
  const nowIso = new Date().toISOString();
  if (state.pilot.employerId) {
    const currency = currencyStatus(state, nowIso);
    if (!currency.current) throw new Error(`${currency.detail} You cannot start a sector until you are current again.`);
  }
  const airline = getAirline(route.airlineId);
  const aircraft = AIRCRAFT[route.aircraftCode];
  const delay = delayFor(route.id, intel.conditions ?? null, Date.parse(nowIso));
  const duty = dutyStatus(state.log, nowIso, route.blockMinutes, delay.minutes);
  if (!duty.canStart) throw new Error(duty.reason ?? 'Duty limit reached.');
  const next = structuredClone(state);
  const flightId = uid('flt');
  const active: ActiveFlight = {
    id: flightId,
    routeId: route.id,
    flightNo: route.flightNo,
    callsign: route.callsign,
    airlineId: route.airlineId,
    origin: route.origin,
    destination: route.destination,
    alternateIata: getAlternateIata(route.destination),
    aircraftCode: route.aircraftCode,
    cargo: route.cargo,
    distanceNm: route.distanceNm,
    blockMinutes: route.blockMinutes,
    cruiseAltFt: route.cruiseAltFt,
    startedAt: nowIso,
    weatherSource: intel.weatherSource ?? null,
    conditions: intel.conditions ?? null,
    simbriefUsed: intel.simbriefUsed ?? false,
    simbriefPlan: intel.simbriefPlan ? structuredClone(intel.simbriefPlan) : null,
    tailNumber: tailNumberFor(airline?.country, flightId),
    arrivalWind: intel.arrivalWind ?? null,
    flightCategory: intel.flightCategory ?? null,
    payloadFactor: payloadFactorFor(aircraft, intel.simbriefPlan),
    delayMinutes: delay.minutes,
    delayReason: delay.reason,
    diversion: null,
    plannedDate: isValidLocalDate(intel.plannedDate) ? intel.plannedDate : null,
    plannedDepartureLocal: isValidHhmm(intel.plannedDepartureLocal) ? intel.plannedDepartureLocal : null,
  };
  next.activeFlight = active;
  if (next.reservation?.routeId === route.id) next.reservation = null;
  return next;
}

export function divertFlight(state: CareerState): CareerState {
  if (!state.activeFlight) throw new Error('There is no active flight to divert.');
  if (state.activeFlight.diversion) throw new Error('This sector is already diverting.');
  const alternate = state.activeFlight.alternateIata;
  if (!alternate || alternate === state.activeFlight.destination) throw new Error('This sector has no alternate airport.');
  const next = structuredClone(state);
  const active = next.activeFlight!;
  const originalDestination = active.destination;
  active.diversion = { alternateIata: alternate, originalDestination, divertedAt: new Date().toISOString() };
  active.destination = alternate;
  active.alternateIata = originalDestination;
  return next;
}

export function bidRoster(state: CareerState, lineId: 'A' | 'B' | 'C', nowIso = new Date().toISOString()): CareerState {
  if (!['A', 'B', 'C'].includes(lineId)) throw new Error('Choose a valid roster line.');
  const next = structuredClone(state);
  next.roster = { weekStart: rosterWeekStart(nowIso), lineId, bidAt: nowIso };
  return next;
}

/** Save a flight plan for later. A reservation is a reminder only and never blocks any flight. */
export function reserveFlight(
  state: CareerState,
  routeId: string,
  plannedDate: string,
  plannedDepartureLocal: string,
  nowIso = new Date().toISOString(),
): CareerState {
  const route = getRoute(routeId);
  if (!route) throw new Error('That route is no longer in the schedule.');
  if (!isValidLocalDate(plannedDate)) throw new Error('Choose a valid local date for the reservation.');
  if (!isValidHhmm(plannedDepartureLocal)) throw new Error('Choose a valid local departure time for the reservation.');
  const next = structuredClone(state);
  next.reservation = { routeId, plannedDate, plannedDepartureLocal, reservedAt: nowIso };
  return next;
}

export function cancelReservation(state: CareerState): CareerState {
  const next = structuredClone(state);
  next.reservation = null;
  return next;
}

export function updateFlightIntel(state: CareerState, intel: FlightIntel): CareerState {
  if (!state.activeFlight) return state;
  const next = structuredClone(state);
  if (!next.activeFlight) return state;
  if (intel.weatherSource !== undefined) next.activeFlight.weatherSource = intel.weatherSource;
  if (intel.conditions !== undefined) next.activeFlight.conditions = intel.conditions;
  if (intel.simbriefUsed !== undefined) next.activeFlight.simbriefUsed = intel.simbriefUsed;
  if (intel.simbriefPlan !== undefined) {
    next.activeFlight.simbriefPlan = intel.simbriefPlan ? structuredClone(intel.simbriefPlan) : null;
  }
  return next;
}

export function abortFlight(state: CareerState): CareerState {
  const next = structuredClone(state);
  next.activeFlight = null;
  return next;
}

export interface CompleteFlightResult {
  state: CareerState;
  log: FlightLog;
  landing: LandingResult;
  pay: PayBreakdown;
  promotions: Rank[];
}

/** Downgrade legacy telemetry saves that have no server receipt before they are written to the career file. */
export function prepareCareerForStorage(state: CareerState): CareerState {
  const next = structuredClone(state);
  next.log = next.log.map((log) => {
    if (!log.telemetry) return log;
    const usable =
      log.unverified !== true &&
      log.telemetry.verified === true &&
      log.telemetry.source === 'simconnect' &&
      typeof log.telemetry.logId === 'string' &&
      log.telemetry.logId.trim().length > 0 &&
      typeof log.telemetry.receipt === 'string' &&
      log.telemetry.receipt.trim().length > 0 &&
      Boolean(log.telemetry.metrics && typeof log.telemetry.metrics === 'object');
    if (usable) return log;
    return { ...log, telemetry: null, unverified: true };
  });
  return next;
}

export function completeFlight(
  state: CareerState,
  metrics: LandingMetrics,
  remarks: string,
  telemetry: TelemetryVerification | null = null,
): CompleteFlightResult {
  const active = state.activeFlight;
  if (!active) throw new Error('There is no active flight to file.');
  const route = getRoute(active.routeId);
  const airline = getAirline(active.airlineId);
  const aircraft = AIRCRAFT[active.aircraftCode];
  if (!route || !airline || !aircraft) throw new Error('The active flight data is incomplete.');
  if (telemetry) {
    if (telemetry.verified !== true || telemetry.source !== 'simconnect') {
      throw new Error('Only verified MSFS telemetry can be attached to a PIREP.');
    }
    if (
      typeof telemetry.logId !== 'string' ||
      !telemetry.logId.trim() ||
      typeof telemetry.receipt !== 'string' ||
      !telemetry.receipt.trim()
    ) {
      throw new Error('A verified PIREP needs a receipt issued by the local TurnAround server. Restart tracking and land again.');
    }
    if (telemetry.origin !== active.origin || telemetry.destination !== active.destination) {
      throw new Error('Telemetry does not match the active sector route.');
    }
  }
  const cleanMetrics: LandingMetrics = {
    fpm: Number(metrics.fpm),
    speed: Number(metrics.speed),
    // Vref always comes from the aircraft, never from the submitted form.
    vref: aircraft.vref,
    centerlineFt: Number(metrics.centerlineFt),
    rollFt: Number(metrics.rollFt),
    touchdownZoneFt: Number(metrics.touchdownZoneFt),
    bounces: Number(metrics.bounces),
  };
  const validationError = validateLandingMetrics(cleanMetrics);
  if (validationError) throw new Error(validationError);
  if (telemetry) {
    const signed = telemetry.metrics;
    const metricKeys = ['fpm', 'speed', 'centerlineFt', 'rollFt', 'touchdownZoneFt', 'bounces'] as const;
    if (!signed || metricKeys.some((key) => !Number.isFinite(signed[key]) || signed[key] !== cleanMetrics[key])) {
      throw new Error('Telemetry landing metrics do not match the filed PIREP.');
    }
  }

  const verified = telemetry !== null;
  const next = structuredClone(state);
  const rankBefore = getRank(next.pilot.rankIndex);
  const now = new Date().toISOString();
  const hoursFlown = route.blockMinutes / 60;
  const expectedVref = vrefForPayload(aircraft, active.payloadFactor ?? null);
  cleanMetrics.vref = expectedVref;

  const telemetryRunway = telemetry?.runway ?? null;
  // Verified flights use the wind signed in the telemetry receipt. The briefing wind is
  // only used for manual PIREPs, where it cannot be trusted by the server.
  const wind: LandingWind | null = telemetry ? (telemetry.wind ?? null) : (active.arrivalWind ?? null);
  const hasContext = Boolean(telemetryRunway || wind || active.flightCategory);
  const components = crosswindComponents(wind?.direction ?? null, wind?.speedKt ?? null, telemetryRunway?.heading ?? null);
  const landingContext: LandingContext | null = hasContext
    ? {
        runwayIdent: telemetryRunway?.ident ?? null,
        runwayHeading: telemetryRunway?.heading ?? null,
        runwayLengthFt: telemetryRunway?.lengthFt ?? null,
        wind: wind ? { direction: wind.direction, speedKt: wind.speedKt, gustKt: wind.gustKt } : null,
        crosswindKt: components.crosswindKt,
        headwindKt: components.headwindKt,
        flightCategory: active.flightCategory ?? null,
      }
    : null;
  const approach = telemetry?.approach ?? null;
  const landing = gradeLanding(cleanMetrics, aircraft, landingContext, approach);
  let basePay = computePay(route, airline, aircraft, rankBefore, landing.overall);
  const diversion = active.diversion ?? null;
  if (diversion) {
    basePay = {
      ...basePay,
      basePay: roundTo(basePay.basePay * DIVERSION_PAY_FACTOR, 5),
      landingBonus: roundTo(basePay.landingBonus * DIVERSION_PAY_FACTOR, 5),
    };
    basePay.total = basePay.basePay + basePay.landingBonus - basePay.reviewFee;
  }
  // Unverified manual PIREPs are a fallback only: base sector pay, no landing bonus,
  // capped XP, and the landing does not count toward the pilot's landing average.
  const pay: PayBreakdown = verified
    ? basePay
    : {
        ...basePay,
        landingBonusRate: 0,
        landingBonus: 0,
        total: basePay.basePay - basePay.reviewFee,
      };
  const xpEarned = verified ? computeXp(route, landing.overall) : computeXp(route, 70);
  const perDiem = perDiemFor(route, airline, aircraft);
  const payloadFactor = typeof active.payloadFactor === 'number' ? active.payloadFactor : null;
  const payloadBonus = payloadBonusFor(pay.basePay, payloadFactor);
  const comfort = computeComfort(cleanMetrics, aircraft, approach);
  const flightTimes = telemetry
    ? {
        startedAt: telemetry.startedAt,
        takeoffAt: telemetry.takeoffAt,
        touchdownAt: telemetry.touchdownAt,
        rolloutAt: telemetry.rolloutAt,
        airborneMinutes: Math.round(Math.max(0, (Date.parse(telemetry.touchdownAt) - Date.parse(telemetry.takeoffAt)) / 60000) * 10) / 10,
        blockMinutes: Math.round(Math.max(0, (Date.parse(telemetry.rolloutAt) - Date.parse(telemetry.startedAt)) / 60000) * 10) / 10,
      }
    : null;
  const category = (active.flightCategory ?? '').toUpperCase();
  const approachType = ['MVFR', 'IFR', 'LIFR'].includes(category) ? 'Instrument' : 'Visual';

  next.pilot.hours = Math.round((next.pilot.hours + hoursFlown) * 100) / 100;
  next.pilot.flights += 1;
  if (verified) {
    next.pilot.landingSum += landing.overall;
    next.pilot.landingCount += 1;
  }
  next.pilot.xp += xpEarned;

  const log: FlightLog = {
    id: telemetry ? telemetry.logId : uid('log'),
    routeId: route.id,
    flightNo: active.flightNo,
    callsign: active.callsign,
    airlineId: active.airlineId,
    origin: active.origin,
    destination: active.destination,
    alternateIata: active.alternateIata ?? null,
    aircraftCode: active.aircraftCode,
    cargo: active.cargo,
    distanceNm: active.distanceNm,
    blockMinutes: active.blockMinutes,
    cruiseAltFt: active.cruiseAltFt,
    date: now,
    metrics: cleanMetrics,
    landing,
    pay,
    xpEarned,
    remarks: remarks.trim().slice(0, 400),
    weatherSource: active.weatherSource,
    conditions: active.conditions,
    simbriefUsed: active.simbriefUsed,
    simbriefPlan: active.simbriefPlan ?? null,
    telemetry: telemetry ? structuredClone(telemetry) : null,
    ...(verified ? {} : { unverified: true }),
    tailNumber: active.tailNumber ?? tailNumberFor(airline.country, telemetry ? telemetry.logId : active.id),
    perDiem,
    payloadBonus,
    ...(payloadFactor !== null ? { payloadFactor } : {}),
    ...(landingContext ? { landingContext } : {}),
    comfort,
    ...(flightTimes ? { flightTimes } : {}),
    approachType,
    ...(diversion ? { diversion } : {}),
    ...(active.plannedDate ? { plannedDate: active.plannedDate } : {}),
    ...(active.plannedDepartureLocal ? { plannedDepartureLocal: active.plannedDepartureLocal } : {}),
  };

  next.log.unshift(log);
  addLedger(
    next,
    'flight',
    `${active.flightNo} · ${active.origin} → ${active.destination} · Sector pay`,
    pay.basePay + pay.landingBonus + perDiem + payloadBonus,
    now,
  );
  if (pay.reviewFee > 0) {
    addLedger(next, 'fee', `Landing review — ${active.flightNo} (unsatisfactory arrival)`, -pay.reviewFee, now);
  }
  next.activeFlight = null;

  const promoted = applyPromotions(next);
  const finalLog = promoted.state.log[0] ?? log;
  return { state: promoted.state, log: finalLog, landing, pay, promotions: promoted.promotions };
}

// ───────────────────────────── Currency, salary and roster actions ─────────────────────────────

export function completeRecurrentTraining(state: CareerState, nowIso = new Date().toISOString()): CareerState {
  if (!state.pilot.employerId) throw new Error('Recurrent training is for line pilots with an airline. Earn a type rating and sign a contract first.');
  if (state.pilot.balance < RECURRENT_COST) {
    throw new Error(`Recurrent training costs ${formatMoney(RECURRENT_COST)}; your balance is ${formatMoney(state.pilot.balance)}.`);
  }
  const next = structuredClone(state);
  addLedger(next, 'recurrent', 'Recurrent training — Line check', -RECURRENT_COST, nowIso);
  next.pilot.xp += RECURRENT_XP;
  return next;
}

export function nextSalaryAvailableAt(state: CareerState): string | null {
  const salaryTimes = state.ledger
    .filter((entry) => entry.type === 'salary' && Number.isFinite(Date.parse(entry.timestamp)))
    .map((entry) => Date.parse(entry.timestamp));
  if (salaryTimes.length === 0) return null;
  return new Date(Math.max(...salaryTimes) + SALARY_INTERVAL_DAYS * 86400000).toISOString();
}

export function claimMonthlySalary(state: CareerState, nowIso = new Date().toISOString()): CareerState {
  const airline = getAirline(state.pilot.employerId);
  if (!airline) throw new Error('You need an airline contract to earn a monthly salary.');
  const next = nextSalaryAvailableAt(state);
  const now = Date.parse(nowIso);
  if (next && now < Date.parse(next) - 1000) {
    throw new Error(`Your next monthly salary is available on ${next.slice(0, 10)}.`);
  }
  const rank = getRank(state.pilot.rankIndex);
  const amount = monthlySalaryFor(airline, rank);
  const cloned = structuredClone(state);
  addLedger(cloned, 'salary', `Monthly salary — ${airline.name}`, amount, nowIso);
  return cloned;
}

// ───────────────────────────── Career creation ─────────────────────────────

export interface OnboardingInput {
  name: string;
  focus: CareerFocus;
  path: CareerPath;
  starterAirlineId?: string;
}

export const CADET_FUNDS = 42000;
export const REGIONAL_ADVANCE = 7500;
export const REGIONAL_PRIOR_HOURS = 66.4;
export const REGIONAL_PRIOR_FLIGHTS = 19;

export function createCareer(input: OnboardingInput): CareerState {
  const name = input.name.trim().slice(0, 36) || 'Captain';
  const now = new Date().toISOString();
  const focus = input.focus === 'cargo' ? 'cargo' : 'passenger';

  if (input.path === 'regional') {
    const airline = getAirline(input.starterAirlineId);
    if (!airline || airline.tier !== 'regional' || !airline.starterAircraft) {
      throw new Error('Choose a regional partner airline to start your career.');
    }
    if (airline.cargo !== (focus === 'cargo')) {
      throw new Error('Choose a regional airline that matches your career focus.');
    }
    const aircraft = AIRCRAFT[airline.starterAircraft];
    const pilot: Pilot = {
      name,
      focus,
      path: 'regional',
      employerId: airline.id,
      baseIata: airline.hubs[0],
      rankIndex: 2,
      hours: REGIONAL_PRIOR_HOURS,
      flights: REGIONAL_PRIOR_FLIGHTS,
      priorHours: REGIONAL_PRIOR_HOURS,
      priorFlights: REGIONAL_PRIOR_FLIGHTS,
      balance: REGIONAL_ADVANCE,
      xp: 4200,
      ratingIds: [aircraft.ratingId],
      landingSum: 0,
      landingCount: 0,
      createdAt: now,
      hiredAt: now,
    };
    const ledger: LedgerEntry[] = [
      {
        id: uid('led'),
        timestamp: now,
        type: 'opening',
        description: `First officer joining advance — ${airline.name}`,
        amount: REGIONAL_ADVANCE,
      },
    ];
    return { version: STATE_VERSION, pilot, log: [], ledger, activeFlight: null };
  }

  const pilot: Pilot = {
    name,
    focus,
    path: 'cadet',
    employerId: null,
    baseIata: '',
    rankIndex: 0,
    hours: 0,
    flights: 0,
    priorHours: 0,
    priorFlights: 0,
    balance: CADET_FUNDS,
    xp: 0,
    ratingIds: [],
    landingSum: 0,
    landingCount: 0,
    createdAt: now,
    hiredAt: null,
  };
  const ledger: LedgerEntry[] = [
    {
      id: uid('led'),
      timestamp: now,
      type: 'opening',
      description: 'Cadet training fund',
      amount: CADET_FUNDS,
    },
  ];
  return { version: STATE_VERSION, pilot, log: [], ledger, activeFlight: null };
}

// ───────────────────────────── Demo career ─────────────────────────────

interface DemoSpec {
  origin: string;
  dest: string;
  aircraftCode: string;
  daysAgo: number;
  remark: string;
  metrics: Omit<LandingMetrics, 'vref'>;
}

const DEMO_SPECS: DemoSpec[] = [
  {
    origin: 'BOS',
    dest: 'LHR',
    aircraftCode: 'A21N',
    daysAgo: 26,
    remark: 'Overnight crossing. Landed 27L just after sunrise.',
    metrics: { fpm: 252, speed: 143, centerlineFt: 8.2, rollFt: 4600, touchdownZoneFt: 2300, bounces: 0 },
  },
  {
    origin: 'LGA',
    dest: 'ORD',
    aircraftCode: 'A320',
    daysAgo: 21,
    remark: 'Firm arrival in gusty Chicago winds.',
    metrics: { fpm: 305, speed: 149, centerlineFt: 12, rollFt: 4620, touchdownZoneFt: 2750, bounces: 0 },
  },
  {
    origin: 'MCO',
    dest: 'LAX',
    aircraftCode: 'A21N',
    daysAgo: 18,
    remark: 'Busy Saturday. Flow control into LAX.',
    metrics: { fpm: 96, speed: 145, centerlineFt: 7.9, rollFt: 4500, touchdownZoneFt: 2800, bounces: 0 },
  },
  {
    origin: 'FLL',
    dest: 'LAX',
    aircraftCode: 'A21N',
    daysAgo: 14,
    remark: 'Greased it. Best landing of the month.',
    metrics: { fpm: 84, speed: 136, centerlineFt: 0.8, rollFt: 3610, touchdownZoneFt: 1080, bounces: 0 },
  },
  {
    origin: 'JFK',
    dest: 'SFO',
    aircraftCode: 'A21N',
    daysAgo: 11,
    remark: 'Bay approach vectors, a little right of the centerline in the flare.',
    metrics: { fpm: 215, speed: 144, centerlineFt: 8.5, rollFt: 4460, touchdownZoneFt: 2600, bounces: 0 },
  },
  {
    origin: 'JFK',
    dest: 'FLL',
    aircraftCode: 'A320',
    daysAgo: 8,
    remark: 'Firm but safe. Reverse thrust to idle by 80 kt.',
    metrics: { fpm: 335, speed: 143, centerlineFt: 9.5, rollFt: 4780, touchdownZoneFt: 2350, bounces: 0 },
  },
  {
    origin: 'BOS',
    dest: 'SEA',
    aircraftCode: 'A21N',
    daysAgo: 5,
    remark: 'Long transcon. Beautiful sunset arrival.',
    metrics: { fpm: 205, speed: 145, centerlineFt: 6.5, rollFt: 4520, touchdownZoneFt: 2200, bounces: 0 },
  },
  {
    origin: 'JFK',
    dest: 'LHR',
    aircraftCode: 'A21N',
    daysAgo: 3,
    remark: 'Eastbound red-eye. Crosswind at Heathrow, landed 27R.',
    metrics: { fpm: 480, speed: 150, centerlineFt: 21, rollFt: 5720, touchdownZoneFt: 2900, bounces: 1 },
  },
  {
    origin: 'JFK',
    dest: 'LAX',
    aircraftCode: 'A21N',
    daysAgo: 1,
    remark: 'Smooth evening arrival on 25L. Taxi to gate 4.',
    metrics: { fpm: 185, speed: 145, centerlineFt: 8.2, rollFt: 4600, touchdownZoneFt: 2800, bounces: 0 },
  },
];

export function createDemoCareer(): CareerState {
  const now = Date.now();
  const airline = AIRLINES_BY_ID.jetblue;
  const routes = getAirlineRoutes(airline.id);
  const createdAt = new Date(now - 480 * 86400000).toISOString();
  const hiredAt = new Date(now - 210 * 86400000).toISOString();

  const chronologicalLogs: FlightLog[] = [];
  const chronologicalLedger: LedgerEntry[] = [];

  chronologicalLedger.push(
    {
      id: uid('led'),
      timestamp: new Date(now - 470 * 86400000).toISOString(),
      type: 'opening',
      description: 'Career opening balance',
      amount: 30000,
    },
    {
      id: uid('led'),
      timestamp: new Date(now - 420 * 86400000).toISOString(),
      type: 'training',
      description: 'Type rating — Airbus A320 family',
      amount: -19500,
    },
    {
      id: uid('led'),
      timestamp: new Date(now - 350 * 86400000).toISOString(),
      type: 'training',
      description: 'Type rating — Boeing 787',
      amount: -30000,
    },
    {
      id: uid('led'),
      timestamp: new Date(now - 290 * 86400000).toISOString(),
      type: 'training',
      description: 'Type rating — Boeing 777',
      amount: -34000,
    },
    {
      id: uid('led'),
      timestamp: new Date(now - 260 * 86400000).toISOString(),
      type: 'promotion',
      description: 'Promotion bonus — Senior First Officer',
      amount: 5000,
    },
    {
      id: uid('led'),
      timestamp: new Date(now - 215 * 86400000).toISOString(),
      type: 'promotion',
      description: 'Promotion bonus — Captain',
      amount: 10000,
    },
    {
      id: uid('led'),
      timestamp: hiredAt,
      type: 'signing',
      description: 'Signing bonus — JetBlue Airways',
      amount: 22000,
    },
  );

  const tempState: CareerState = {
    version: STATE_VERSION,
    pilot: {
      name: 'Jordan Reyes',
      focus: 'passenger',
      path: 'regional',
      employerId: airline.id,
      baseIata: 'JFK',
      rankIndex: 4,
      hours: 0,
      flights: 0,
      priorHours: 0,
      priorFlights: 0,
      balance: 0,
      xp: 0,
      ratingIds: ['a320', 'b787', 'b777'],
      landingSum: 0,
      landingCount: 0,
      createdAt,
      hiredAt,
    },
    log: [],
    ledger: [],
    activeFlight: null,
  };
  const demoRank = getRank(4);
  let loggedHours = 0;
  let landingSum = 0;
  let xpSum = 0;

  for (const spec of DEMO_SPECS) {
    const route = routes.find(
      (r) =>
        r.origin === spec.origin &&
        r.destination === spec.dest &&
        r.aircraftCode === spec.aircraftCode,
    );
    if (!route) continue;
    const aircraft = AIRCRAFT[route.aircraftCode];
    const metrics: LandingMetrics = { ...spec.metrics, vref: aircraft.vref };
    const landing = gradeLanding(metrics, aircraft);
    const pay = computePay(route, airline, aircraft, demoRank, landing.overall);
    const xpEarned = computeXp(route, landing.overall);
    const date = new Date(now - spec.daysAgo * 86400000 - 4 * 3600000).toISOString();
    const log: FlightLog = {
      id: uid('log'),
      routeId: route.id,
      flightNo: route.flightNo,
      callsign: route.callsign,
      airlineId: airline.id,
      origin: route.origin,
      destination: route.destination,
      alternateIata: getAlternateIata(route.destination),
      aircraftCode: route.aircraftCode,
      cargo: false,
      distanceNm: route.distanceNm,
      blockMinutes: route.blockMinutes,
      cruiseAltFt: route.cruiseAltFt,
      date,
      metrics,
      landing,
      pay,
      xpEarned,
      remarks: spec.remark,
      weatherSource: 'VATSIM',
      conditions: 'Live METAR snapshot',
      simbriefUsed: spec.daysAgo % 2 === 1,
    };
    chronologicalLogs.push(log);
    chronologicalLedger.push({
      id: uid('led'),
      timestamp: date,
      type: 'flight',
      description: `${route.flightNo} · ${route.origin} → ${route.destination} · Sector pay`,
      amount: pay.basePay + pay.landingBonus,
    });
    if (pay.reviewFee > 0) {
      chronologicalLedger.push({
        id: uid('led'),
        timestamp: date,
        type: 'fee',
        description: `Landing review — ${route.flightNo}`,
        amount: -pay.reviewFee,
      });
    }
    loggedHours += route.blockMinutes / 60;
    landingSum += landing.overall;
    xpSum += xpEarned;
  }

  const balance = chronologicalLedger.reduce((sum, entry) => sum + entry.amount, 0);
  const totalHours = 242.8;
  const totalFlights = 71;
  tempState.pilot.balance = balance;
  tempState.pilot.hours = totalHours;
  tempState.pilot.flights = totalFlights;
  tempState.pilot.priorHours = Math.max(0, Math.round((totalHours - loggedHours) * 100) / 100);
  tempState.pilot.priorFlights = Math.max(0, totalFlights - chronologicalLogs.length);
  tempState.pilot.landingSum = landingSum;
  tempState.pilot.landingCount = chronologicalLogs.length;
  tempState.pilot.xp = 32000 + xpSum;
  tempState.log = chronologicalLogs.slice().reverse();
  tempState.ledger = chronologicalLedger.slice().reverse();
  return tempState;
}

export { AIRLINES };
