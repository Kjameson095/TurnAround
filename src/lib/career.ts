import type {
  AcceptanceBand,
  ActiveFlight,
  Aircraft,
  Airline,
  AirlineApplication,
  AirlineTier,
  BaseAssignment,
  BaseDemandLevel,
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
  PilotPerformance,
  Rank,
  RouteDef,
  SimBriefPlan,
  StartPath,
  TelemetryVerification,
  TrackOffer,
} from '../types';
import {
  ACCEPTANCE_CHANCE,
  AIRLINES,
  AIRLINES_BY_ID,
  FLYING_REGIONS,
  airlineAcceptanceBand,
  airlineRatingIds,
  fastTrackPartners,
  getAirline,
  starterAircraftCodeFor,
} from '../data/airlines';
import { AIRCRAFT, RATINGS_BY_ID, TYPE_RATINGS, matchSimAircraftTitle } from '../data/fleet';
import { STARTER_DEFAULT_LICENSE, STARTER_LICENSES, STARTER_PATH_FOCUS, airlineMatchesStarter } from '../data/starting';
import { blockMinutesFor, cruiseAltitudeFor, getAirlineRoutes, getRoute } from '../data/networks';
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
  pathwayPayMultiplier,
  payloadBonusFor,
  perDiemFor,
  roundTo,
  tailNumberFor,
  validateLandingMetrics,
  vrefForPayload,
} from './aviation';
import type { LandingContext, LandingWind } from '../types';
import { t } from './i18n';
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
const STARTER_ACCEPTANCE_WEIGHT: Record<AcceptanceBand, number> = { high: 100, medium: 25, low: 5 };

export function uid(prefix: string): string {
  const random = Math.random().toString(36).slice(2, 10);
  return `${prefix}_${Date.now().toString(36)}_${random}`;
}

function hashSeed(input: string): number {
  let hash = 2166136261;
  for (let i = 0; i < input.length; i += 1) {
    hash ^= input.charCodeAt(i);
    hash = Math.imul(hash, 16777619);
  }
  return Math.abs(hash);
}

function seededRoll(input: string): number {
  return (hashSeed(input) % 10000) / 10000;
}

export function getRank(rankIndex: number): Rank {
  return RANKS[Math.max(0, Math.min(RANKS.length - 1, rankIndex))];
}

export function landingAverage(pilot: Pilot): number {
  if (pilot.landingCount <= 0) return 0;
  return pilot.landingSum / pilot.landingCount;
}

/** Flight hours that count for career progress. Free-flight hours are in pilot.hours only. */
export function careerHours(pilot: Pilot): number {
  return Math.max(0, pilot.hours - Math.max(0, pilot.freeHours ?? 0));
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

  const hours = careerHours(pilot);
  const reqs: RequirementStatus[] = [
    {
      key: 'hours',
      label: t('liba.req.hours.label'),
      met: hours >= rank.minHours,
      current: hours,
      target: rank.minHours,
      ratio: rank.minHours === 0 ? 1 : Math.min(1, hours / rank.minHours),
      detail: t('liba.req.hours.detail', { hours: hours.toFixed(1), target: rank.minHours }),
    },
    {
      key: 'flights',
      label: t('liba.req.flights.label'),
      met: pilot.flights >= rank.minFlights,
      current: pilot.flights,
      target: rank.minFlights,
      ratio: rank.minFlights === 0 ? 1 : Math.min(1, pilot.flights / rank.minFlights),
      detail: t('liba.req.flights.detail', { count: pilot.flights, target: rank.minFlights }),
    },
    {
      key: 'landing',
      label: t('liba.req.landing.label'),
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
          ? t('liba.req.landing.noMinimum')
          : hasLanding
            ? t('liba.req.landing.detail', { avg: avg.toFixed(1), target: rank.minLanding })
            : t('liba.req.landing.notLogged', { target: rank.minLanding }),
    },
    {
      key: 'ratings',
      label: t('liba.req.ratings.label'),
      met: ratingCount >= rank.minRatings,
      current: ratingCount,
      target: rank.minRatings,
      ratio: rank.minRatings === 0 ? 1 : Math.min(1, ratingCount / rank.minRatings),
      detail: t('liba.req.ratings.detail', { count: ratingCount, target: rank.minRatings }),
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
      addLedger(state, 'promotion', t('liba.ledger.promotionBonus', { rank: next.name }), next.promotionBonus);
    }
    promotions.push(next);
  }
  return { state, promotions };
}

// ───────────────────────────── Airline offers ─────────────────────────────

export function roleTitleFor(pilot: Pilot): string {
  if (pilot.rankIndex >= 4) return t('liba.role.captain');
  if (pilot.rankIndex >= 1) return t('liba.role.firstOfficer');
  return t('liba.role.cadetPilot');
}

export function signingBonusFor(airline: Airline, pilot: Pilot): number {
  const base = airline.tier === 'regional' ? 2500 : airline.tier === 'lcc' ? 7500 : 20000;
  const cargoBonus = airline.cargo ? 1.15 : 1;
  const captainBonus = pilot.rankIndex >= 4 ? 5000 : 0;
  return roundTo(base * cargoBonus + captainBonus, 500);
}

/** A regional pilot can move sideways to another regional that flies a new type on their licence. */
function lateralRegionalEligible(
  pilot: Pilot,
  currentEmployer: Airline | null,
  airline: Airline,
  performance: PilotPerformance,
): boolean {
  if (!currentEmployer || currentEmployer.tier !== 'regional' || airline.tier !== 'regional') return false;
  if (performance.score < 68) return true;
  const currentRatings = new Set(airlineRatingIds(currentEmployer));
  return airlineRatingIds(airline).some((ratingId) => pilot.ratingIds.includes(ratingId) && !currentRatings.has(ratingId));
}

// ───────────────────────────── Bases, seniority and performance ─────────────────────────────

// Popular bases need more company seniority. Seniority grows with time on property,
// career flight hours and rank. Free-flight hours do not count. These points are
// company-specific and reset when a pilot signs with a new airline.
export const BASE_HIGH_SENIORITY = 18;
export const BASE_MEDIUM_SENIORITY = 10;

export const HIGH_DEMAND_BASES = new Set([
  'JFK', 'LAX', 'SFO', 'BOS', 'ORD', 'ATL', 'DFW', 'MIA', 'SEA', 'DEN',
  'LHR', 'CDG', 'FRA', 'AMS', 'DXB', 'HND', 'SYD', 'YYZ',
]);

export const MEDIUM_DEMAND_BASES = new Set([
  'EWR', 'IAD', 'PHL', 'CLT', 'IAH', 'MCO', 'FLL', 'PHX', 'LAS', 'MSP', 'DTW', 'SLC',
  'MUC', 'MAD', 'BCN', 'FCO', 'LGW', 'YVR', 'YUL', 'MEL', 'BNE', 'NRT', 'KIX', 'IST', 'DOH', 'SIN', 'GRU', 'GIG',
]);

export function baseDemandFor(airline: Airline, baseIata: string): BaseDemandLevel {
  const code = baseIata.toUpperCase();
  if (HIGH_DEMAND_BASES.has(code)) return 'high';
  if (MEDIUM_DEMAND_BASES.has(code) || airline.hubs[0] === code) return 'medium';
  return 'low';
}

export function baseDemandLabel(level: BaseDemandLevel): string {
  if (level === 'high') return t('liba.demand.high');
  if (level === 'medium') return t('liba.demand.medium');
  return t('liba.demand.standard');
}

export function baseSeniorityRequirement(airline: Airline, baseIata: string): number {
  const demand = baseDemandFor(airline, baseIata);
  if (demand === 'high') return BASE_HIGH_SENIORITY;
  if (demand === 'medium') return BASE_MEDIUM_SENIORITY;
  return 0;
}

export function seniorityPoints(pilot: Pilot, nowMs = Date.now()): number {
  const startMs = Date.parse(pilot.hiredAt ?? pilot.createdAt ?? '');
  const months = Number.isFinite(startMs) ? Math.max(0, (nowMs - startMs) / (30.4375 * 86400000)) : 0;
  return Math.max(0, Math.floor(months + careerHours(pilot) / 100 + Math.max(0, pilot.rankIndex) * 2));
}

export interface BaseAward {
  baseIata: string;
  demand: BaseDemandLevel;
  requiredSeniority: number;
  seniority: number;
  preferenceRank: number;
  choiceCount: number;
  juniorAssignment: boolean;
  message: string;
}

/**
 * Award a home base from up to three ranked choices. The airline tries each choice
 * in order and awards the first one the pilot's seniority can hold. If none can be
 * held, the least competitive choice is assigned as a junior base. A single-base
 * airline always assigns its only base, without a junior assignment.
 */
export function awardBase(
  airline: Airline,
  pilot: Pilot,
  preferences?: string[],
  nowMs = Date.now(),
): BaseAward {
  if (airline.hubs.length === 0) throw new Error(t('liba.base.noBases', { airline: airline.name }));
  const cleaned: string[] = [];
  if (preferences !== undefined) {
    for (const raw of preferences) {
      const code = typeof raw === 'string' ? raw.trim().toUpperCase() : '';
      if (!code) continue;
      if (!airline.hubs.includes(code)) throw new Error(t('liba.base.notBase', { code, airline: airline.name }));
      if (cleaned.includes(code)) throw new Error(t('liba.base.different'));
      cleaned.push(code);
    }
  }
  const choices = (cleaned.length > 0 ? cleaned : airline.hubs).slice(0, 3);
  if (cleaned.length > 3) throw new Error(t('liba.base.maxThree'));
  const seniority = seniorityPoints(pilot, nowMs);
  const evaluated = choices.map((code, index) => ({
    code,
    rank: index + 1,
    demand: baseDemandFor(airline, code),
    required: baseSeniorityRequirement(airline, code),
  }));
  const onlyBase = airline.hubs.length === 1;
  const eligible = evaluated.find((entry) => seniority >= entry.required);
  const pick = eligible
    ?? [...evaluated].sort((a, b) => a.required - b.required || a.rank - b.rank)[0];
  const juniorAssignment = !eligible && !onlyBase;
  const message = onlyBase
    ? t('liba.base.awardSingle', { airline: airline.name, base: pick.code })
    : juniorAssignment
      ? t('liba.base.awardJunior', {
          airline: airline.name,
          base: pick.code,
          choice: pick.rank,
          total: evaluated.length,
          required: pick.required,
          seniority,
        })
      : pick.rank === 1
        ? t('liba.base.awardFirst', { airline: airline.name, base: pick.code, seniority })
        : t('liba.base.awardOther', {
            airline: airline.name,
            base: pick.code,
            choice: pick.rank,
            total: evaluated.length,
            previous: pick.rank - 1,
            seniority,
          });
  return {
    baseIata: pick.code,
    demand: pick.demand,
    requiredSeniority: pick.required,
    seniority,
    preferenceRank: pick.rank,
    choiceCount: evaluated.length,
    juniorAssignment,
    message,
  };
}

export function requestBaseTransfer(
  state: CareerState,
  targetIata: string,
  nowMs = Date.now(),
): { state: CareerState; fromBaseIata: string; baseIata: string; seniority: number; requiredSeniority: number; message: string } {
  const airline = getAirline(state.pilot.employerId);
  if (!airline) throw new Error(t('liba.base.needContract'));
  const code = targetIata.trim().toUpperCase();
  if (!airline.hubs.includes(code)) throw new Error(t('liba.base.notBase', { code, airline: airline.name }));
  if (code === state.pilot.baseIata) throw new Error(t('liba.base.alreadyThere', { code }));
  const required = baseSeniorityRequirement(airline, code);
  const seniority = seniorityPoints(state.pilot, nowMs);
  if (seniority < required) {
    throw new Error(
      t('liba.base.transferInsufficient', {
        code,
        demand: baseDemandLabel(baseDemandFor(airline, code)).toLowerCase(),
        required,
        seniority,
      }),
    );
  }
  const next = structuredClone(state);
  const fromBaseIata = next.pilot.baseIata;
  next.pilot.baseIata = code;
  const assignment: BaseAssignment = {
    baseIata: code,
    at: new Date(nowMs).toISOString(),
    kind: 'transfer',
    fromBaseIata,
    demand: baseDemandFor(airline, code),
  };
  next.pilot.baseHistory = [...(next.pilot.baseHistory ?? []), assignment];
  return {
    state: next,
    fromBaseIata,
    baseIata: code,
    seniority,
    requiredSeniority: required,
    message: t('liba.base.transferApproved', { from: fromBaseIata, to: code }),
  };
}

/** Performance score from landing average, type ratings, flight hours and rank. */
export function pilotPerformance(pilot: Pilot): PilotPerformance {
  const avg = landingAverage(pilot);
  const landingScore = pilot.landingCount > 0 ? avg : 50;
  const ratingScore = Math.min(100, 25 + Math.max(0, pilot.ratingIds.length - 1) * 35 + (pilot.ratingIds.length > 0 ? 10 : 0));
  const hoursScore = Math.min(100, (Math.max(0, careerHours(pilot)) / 200) * 100);
  const rankScore = Math.min(100, 20 + Math.max(0, pilot.rankIndex) * 20);
  const score = Math.round(0.55 * landingScore + 0.25 * ratingScore + 0.12 * hoursScore + 0.08 * rankScore);
  if (score >= 82) {
    return {
      score,
      tier: 'elite',
      label: t('liba.perf.elite.label'),
      note: t('liba.perf.elite.note'),
    };
  }
  if (score >= 68) {
    return {
      score,
      tier: 'strong',
      label: t('liba.perf.strong.label'),
      note: t('liba.perf.strong.note'),
    };
  }
  if (score >= 52) {
    return {
      score,
      tier: 'steady',
      label: t('liba.perf.steady.label'),
      note: t('liba.perf.steady.note'),
    };
  }
  return {
    score,
    tier: 'developing',
    label: t('liba.perf.developing.label'),
    note: t('liba.perf.developing.note'),
  };
}

export function majorOfferThresholds(
  performance: PilotPerformance,
  partnerFastTrack = false,
): { rankIndex: number; rankName: string; hours: number; ratings: number } {
  if (partnerFastTrack && (performance.tier === 'elite' || performance.tier === 'strong')) {
    return {
      rankIndex: 2,
      rankName: t('rank.fo.name'),
      hours: performance.tier === 'elite' ? 66 : 90,
      ratings: 2,
    };
  }
  if (performance.tier === 'elite') return { rankIndex: 3, rankName: t('rank.sfo.name'), hours: 110, ratings: 2 };
  if (performance.tier === 'strong') return { rankIndex: 3, rankName: t('rank.sfo.name'), hours: 150, ratings: 2 };
  if (performance.tier === 'steady') return { rankIndex: 4, rankName: t('rank.captain.name'), hours: 180, ratings: 2 };
  return { rankIndex: 4, rankName: t('rank.captain.name'), hours: 200, ratings: 2 };
}

// ───────────────────────────── Airline applications ─────────────────────────────

export interface ApplicationChoice {
  airline: Airline;
  band: AcceptanceBand;
  chance: number;
  inPreferredRegion: boolean;
}

export interface ApplicationResult {
  airlineId: string;
  accepted: boolean;
  band: AcceptanceBand;
  chance: number;
  status: 'offer' | 'denied';
}

/** Entry airlines open to a free agent's applications, sorted by acceptance band. */
export function getApplicationChoices(
  state: CareerState,
  options: { includeOutsideRegion?: boolean } = {},
): ApplicationChoice[] {
  const pilot = state.pilot;
  if (pilot.employerId || !Array.isArray(pilot.applications)) return [];
  const applied = new Set(pilot.applications.map((entry) => entry.airlineId));
  const regions = pilot.preferredRegions ?? [];
  const bandRank: Record<AcceptanceBand, number> = { high: 0, medium: 1, low: 2 };
  return AIRLINES.filter((airline) => airline.cargo === (pilot.focus === 'cargo'))
    .filter((airline) => airline.tier === 'regional' || airline.tier === 'lcc')
    .filter((airline) => !applied.has(airline.id))
    .filter((airline) => airlineRatingIds(airline).some((ratingId) => pilot.ratingIds.includes(ratingId)))
    .filter((airline) => options.includeOutsideRegion || regions.length === 0 || regions.includes(airline.region))
    .map((airline) => {
      const band = airlineAcceptanceBand(airline);
      return {
        airline,
        band,
        chance: ACCEPTANCE_CHANCE[band],
        inPreferredRegion: regions.length === 0 || regions.includes(airline.region),
      };
    })
    .sort((a, b) => bandRank[a.band] - bandRank[b.band] || a.airline.name.localeCompare(b.airline.name));
}

/** Submit up to three applications. High = 100%, medium = 25%, low = 0% acceptance. */
export function applyToAirlines(
  state: CareerState,
  airlineIds: string[],
  roll: () => number = Math.random,
  nowMs = Date.now(),
): { state: CareerState; results: ApplicationResult[] } {
  const pilot = state.pilot;
  if (pilot.employerId) throw new Error(t('liba.apply.alreadyEmployed'));
  const unique = Array.from(new Set(airlineIds.map((id) => id.trim()).filter(Boolean)));
  if (unique.length === 0) throw new Error(t('liba.apply.chooseOne'));
  if (unique.length > 3) throw new Error(t('liba.apply.maxThree'));
  const existing = pilot.applications ?? [];
  const nowIso = new Date(nowMs).toISOString();
  const additions: AirlineApplication[] = [];
  const results: ApplicationResult[] = [];
  for (const airlineId of unique) {
    const airline = getAirline(airlineId);
    if (!airline) throw new Error(t('liba.apply.noAirline'));
    if (airline.cargo !== (pilot.focus === 'cargo')) throw new Error(t('liba.apply.wrongTrack'));
    if (airline.tier !== 'regional' && airline.tier !== 'lcc') {
      throw new Error(t('liba.apply.onlyEntry'));
    }
    if (!airlineRatingIds(airline).some((ratingId) => pilot.ratingIds.includes(ratingId))) {
      throw new Error(t('liba.apply.noRating', { airline: airline.name }));
    }
    if (existing.some((entry) => entry.airlineId === airlineId) || additions.some((entry) => entry.airlineId === airlineId)) {
      throw new Error(t('liba.apply.alreadyApplied', { airline: airline.name }));
    }
    const band = airlineAcceptanceBand(airline);
    const chance = ACCEPTANCE_CHANCE[band];
    const accepted = chance === 100 || (chance > 0 && roll() * 100 < chance);
    const status: 'offer' | 'denied' = accepted ? 'offer' : 'denied';
    const entry: AirlineApplication = {
      airlineId,
      appliedAt: nowIso,
      band,
      status,
    };
    additions.push(entry);
    results.push({ airlineId, accepted, band, chance, status });
  }
  const next = structuredClone(state);
  next.pilot.applications = [...existing, ...additions];
  return { state: next, results };
}

export function updatePreferredRegions(state: CareerState, regions: string[]): CareerState {
  const allowed = new Set<string>(FLYING_REGIONS);
  const cleaned = Array.from(new Set(regions.filter((region) => allowed.has(region))));
  const next = structuredClone(state);
  next.pilot.preferredRegions = cleaned;
  return next;
}

export function buildOffer(pilot: Pilot, airline: Airline, performance: PilotPerformance = pilotPerformance(pilot)): Offer {
  const currentEmployer = getAirline(pilot.employerId);
  const partnerFastTrack = Boolean(
    currentEmployer &&
      currentEmployer.tier === 'regional' &&
      fastTrackPartners(currentEmployer).includes(airline.id) &&
      performance.score >= 68,
  );
  const ownedCompatible = airline.fleet
    .filter((code) => AIRCRAFT[code] && pilot.ratingIds.includes(AIRCRAFT[code].ratingId))
    .sort((a, b) => AIRCRAFT[b].payFactor - AIRCRAFT[a].payFactor);
  const compatibleRatingIds = airlineRatingIds(airline).filter((id) => pilot.ratingIds.includes(id));
  const requiredRatingNames = airlineRatingIds(airline).map((id) => RATINGS_BY_ID[id]?.name ?? id);
  const requirements: Offer['requirements'] = [
    {
      label: t('liba.offer.fleetRating'),
      met: compatibleRatingIds.length > 0,
      detail:
        compatibleRatingIds.length > 0
          ? t('liba.offer.holdsRatings', {
              ratings: compatibleRatingIds.map((id) => RATINGS_BY_ID[id]?.name ?? id).join(', '),
            })
          : t('liba.offer.needsOneOf', { ratings: requiredRatingNames.join(', ') }),
    },
  ];
  if (airline.tier === 'major') {
    const thresholds = majorOfferThresholds(performance, partnerFastTrack);
    const rankLabel = partnerFastTrack
      ? t('liba.offer.rankLabelPartner', { rank: thresholds.rankName })
      : performance.tier === 'elite' || performance.tier === 'strong'
        ? t('liba.offer.rankLabelPerformance', { rank: thresholds.rankName })
        : t('liba.offer.rankLabel', { rank: thresholds.rankName });
    const track = partnerFastTrack ? t('liba.offer.trackPartner') : performance.label;
    requirements.push(
      {
        label: rankLabel,
        met: pilot.rankIndex >= thresholds.rankIndex,
        detail:
          pilot.rankIndex >= thresholds.rankIndex
            ? t('liba.offer.rankDetailMet', { rank: getRank(pilot.rankIndex).name, track })
            : t('liba.offer.rankDetailNeed', {
                rank: thresholds.rankName,
                current: getRank(pilot.rankIndex).name,
              }),
      },
      {
        label: t('liba.offer.hoursLabel', { hours: thresholds.hours }),
        met: careerHours(pilot) >= thresholds.hours,
        detail: t('liba.offer.hoursDetail', {
          hours: careerHours(pilot).toFixed(1),
          target: thresholds.hours,
          track,
        }),
      },
      {
        label: t('liba.offer.twoRatings'),
        met: pilot.ratingIds.length >= thresholds.ratings,
        detail:
          pilot.ratingIds.length >= thresholds.ratings
            ? t('liba.offer.ratingsHeld', { count: pilot.ratingIds.length })
            : t('liba.offer.ratingsOf', { count: pilot.ratingIds.length, target: thresholds.ratings }),
      },
    );
  }
  if (airline.tier === 'lcc' && airline.payMultiplier >= 0.98) {
    requirements.push({
      label: t('liba.offer.perfLabel'),
      met: performance.score >= 52,
      detail:
        performance.score >= 52
          ? t('liba.offer.perfDetailMet', { score: performance.score, label: performance.label })
          : t('liba.offer.perfDetailNeed', { score: performance.score }),
    });
  }
  if (currentEmployer && currentEmployer.id !== airline.id) {
    const stepUp = TIER_VALUE[airline.tier] > TIER_VALUE[currentEmployer.tier];
    const lateralRegional = !stepUp && lateralRegionalEligible(pilot, currentEmployer, airline, performance);
    requirements.push({
      label: lateralRegional ? t('liba.offer.regionalLateral') : t('liba.offer.moveUp'),
      met: stepUp || lateralRegional,
      detail: lateralRegional
        ? performance.score < 68
          ? t('liba.offer.lateralPerf', {
              from: currentEmployer.name,
              to: airline.name,
              label: performance.label,
            })
          : t('liba.offer.lateralNewType', { from: currentEmployer.name, to: airline.name })
        : stepUp
          ? t('liba.offer.stepUp', { from: currentEmployer.name, to: airline.name })
          : t('liba.offer.alreadyTier'),
    });
  }
  const eligible = requirements.every((r) => r.met);
  const aircraftCode = ownedCompatible[0] ?? airline.fleet[0];
  const offerLabel = partnerFastTrack
    ? t('liba.offer.labelPartnerFastTrack', {
        track: airline.cargo ? t('liba.offer.trackMajorCargo') : t('liba.offer.trackLegacy'),
      })
    : currentEmployer && currentEmployer.id !== airline.id && currentEmployer.tier === 'regional' && airline.tier === 'regional'
      ? t('liba.offer.regionalLateral')
      : airline.tier === 'major'
        ? airline.cargo
          ? t('liba.offer.labelMajorCargo')
          : t('liba.offer.labelLegacy')
        : airline.tier === 'lcc'
          ? t('liba.offer.labelLcc')
          : t('liba.offer.labelRegional');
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
    offerLabel,
    performance,
    baseOptions: [...airline.hubs],
    fastTrack: partnerFastTrack,
  };
}

/**
 * Returns every airline offer a pilot can see for their current focus and held ratings:
 * all carriers when unemployed, or only higher-tier carriers once employed.
 */
export function getOffers(state: CareerState): Offer[] {
  const pilot = state.pilot;
  const performance = pilotPerformance(pilot);
  const currentEmployer = getAirline(pilot.employerId);
  const currentTierValue = currentEmployer ? TIER_VALUE[currentEmployer.tier] : 0;
  const allowLateralRegional = (airline: Airline) => lateralRegionalEligible(pilot, currentEmployer, airline, performance);
  const applications = Array.isArray(pilot.applications) ? pilot.applications : null;
  const acceptedApplication = (airlineId: string) =>
    Boolean(applications?.some((entry) => entry.airlineId === airlineId && entry.status === 'offer'));
  const regionAllowed = (airline: Airline) =>
    acceptedApplication(airline.id) ||
    !pilot.preferredRegions?.length ||
    pilot.preferredRegions.includes(airline.region);
  const fliesHeldRating = (airline: Airline) =>
    airlineRatingIds(airline).some((ratingId) => pilot.ratingIds.includes(ratingId));
  const sortOffers = (a: Offer, b: Offer) => {
    if (a.eligible !== b.eligible) return a.eligible ? -1 : 1;
    const tierDiff = TIER_VALUE[a.tier] - TIER_VALUE[b.tier];
    if (tierDiff !== 0) return tierDiff;
    return b.payMultiplier - a.payMultiplier;
  };
  if (!currentEmployer && applications) {
    return AIRLINES.filter((airline) => airline.cargo === (pilot.focus === 'cargo'))
      .filter((airline) => acceptedApplication(airline.id))
      .filter(fliesHeldRating)
      .map((airline) => buildOffer(pilot, airline, performance))
      .sort(sortOffers);
  }
  return AIRLINES.filter((airline) => airline.cargo === (pilot.focus === 'cargo'))
    .filter((airline) => airline.id !== pilot.employerId)
    .filter(fliesHeldRating)
    .filter(regionAllowed)
    .filter(
      (airline) =>
        !currentEmployer ||
        TIER_VALUE[airline.tier] > currentTierValue ||
        allowLateralRegional(airline),
    )
    .map((airline) => buildOffer(pilot, airline, performance))
    .sort(sortOffers);
}

export function acceptOffer(
  state: CareerState,
  airlineId: string,
  basePreferences?: string[],
): { state: CareerState; offer: Offer; baseAward: BaseAward } {
  const next = structuredClone(state);
  const airline = getAirline(airlineId);
  if (!airline) throw new Error(t('liba.apply.noAirline'));
  if (airline.cargo !== (next.pilot.focus === 'cargo')) throw new Error(t('liba.apply.wrongTrack'));
  if (next.pilot.employerId === airlineId) throw new Error(t('liba.accept.alreadyFly'));
  const offer = buildOffer(next.pilot, airline);
  if (!offer.eligible) throw new Error(offer.blockers.join(' ') || t('liba.accept.notEligible'));
  // An offer is a guaranteed contract. Accepting it never rolls for rejection.
  const nowIso = new Date().toISOString();
  const award = awardBase(airline, { ...next.pilot, hiredAt: nowIso }, basePreferences, Date.parse(nowIso));
  next.pilot.employerId = airlineId;
  next.pilot.baseIata = award.baseIata;
  next.pilot.hiredAt = nowIso;
  if (Array.isArray(next.pilot.applications)) {
    next.pilot.applications = next.pilot.applications.map((entry) =>
      entry.airlineId === airlineId ? { ...entry, status: 'hired' as const } : entry,
    );
  }
  next.pilot.baseHistory = [
    ...(next.pilot.baseHistory ?? []),
    {
      baseIata: award.baseIata,
      at: nowIso,
      kind: 'hire',
      preferenceRank: award.preferenceRank,
      juniorAssignment: award.juniorAssignment,
      demand: award.demand,
    },
  ];
  offer.baseIata = award.baseIata;
  addLedger(next, 'signing', t('liba.ledger.signingBonus', { airline: airline.name }), offer.signingBonus);
  next.pilot.xp += 500;
  return { state: next, offer, baseAward: award };
}

// ───────────────────────────── Track-switch offers ─────────────────────────────

const TRACK_OFFER_LIMIT = 4;
const TRACK_OFFER_SECTORS_PER_MONTH = 16;
const TRACK_OFFER_CHANCE: Record<AirlineTier, number> = { regional: 0.65, lcc: 0.45, major: 0.4 };
/** Track offers re-roll after this many career sectors flown. */
export const TRACK_OFFER_REFRESH_SECTORS = 10;
/** Career sectors a pilot must fly after a track switch before new track offers open. */
export const TRACK_SWITCH_COOLDOWN_SECTORS = 15;

/** Which offer refresh window the pilot is in. Every 10 career sectors moves to the next window. */
export function trackOfferRefreshIndex(pilot: Pilot): number {
  return Math.floor(Math.max(0, pilot.flights) / TRACK_OFFER_REFRESH_SECTORS);
}

/** Career sectors left before the next automatic track-offer refresh. */
export function trackOfferRefreshIn(pilot: Pilot): number {
  const remainder = Math.max(0, pilot.flights) % TRACK_OFFER_REFRESH_SECTORS;
  return TRACK_OFFER_REFRESH_SECTORS - remainder;
}

/** Career sectors left before track offers open again after a track switch. */
export function trackSwitchCooldownRemaining(pilot: Pilot): number {
  const last = pilot.lastTrackSwitch;
  if (!last) return 0;
  const flownSince = Math.max(0, pilot.flights - last.flights);
  return Math.max(0, TRACK_SWITCH_COOLDOWN_SECTORS - flownSince);
}

/** Estimated monthly gross pay: base salary plus 16 sectors on a typical airline route. */
export function estimatedMonthlyPayFor(pilot: Pilot, airline: Airline, aircraftCode?: string): number {
  const rank = getRank(pilot.rankIndex);
  const pathway = pathwayPayMultiplier(pilot);
  const salary = monthlySalaryFor(airline, rank, pathway);
  const fleet = airline.fleet.map((code) => AIRCRAFT[code]).filter((item): item is Aircraft => Boolean(item));
  const requested = aircraftCode ? AIRCRAFT[aircraftCode] : null;
  const aircraft = requested ?? fleet.find((item) => pilot.ratingIds.includes(item.ratingId)) ?? fleet[0];
  if (!aircraft) return roundTo(salary, 10);
  const allRoutes = getAirlineRoutes(airline.id);
  const matchingRoutes = allRoutes.filter((route) => route.aircraftCode === aircraft.code);
  const routePool = matchingRoutes.length > 0 ? matchingRoutes : allRoutes;
  if (routePool.length === 0) return roundTo(salary, 10);
  const averageDistance = routePool.reduce((sum, route) => sum + route.distanceNm, 0) / routePool.length;
  const sampleRoute = routePool.reduce(
    (best, route) =>
      Math.abs(route.distanceNm - averageDistance) < Math.abs(best.distanceNm - averageDistance) ? route : best,
    routePool[0],
  );
  const overall = pilot.landingCount > 0 ? Math.max(60, landingAverage(pilot)) : 80;
  const sector = computePay(sampleRoute, airline, aircraft, rank, overall, pathway);
  return roundTo(salary + (sector.basePay + sector.landingBonus) * TRACK_OFFER_SECTORS_PER_MONTH, 10);
}

/** Pick a stable licence for a cross-track offer that is not part of the current airline's ratings. */
function switchRequiredRatingId(pilot: Pilot, current: Airline, airline: Airline): string | null {
  const currentRatings = new Set(airlineRatingIds(current));
  const options = airlineRatingIds(airline)
    .filter((id) => !currentRatings.has(id))
    .map((id) => RATINGS_BY_ID[id])
    .filter((rating): rating is (typeof TYPE_RATINGS)[number] => Boolean(rating))
    .sort((a, b) => a.cost - b.cost || a.id.localeCompare(b.id));
  const held = options.find((rating) => pilot.ratingIds.includes(rating.id));
  return (held ?? options[0])?.id ?? null;
}

function trackOfferLabel(airline: Airline, toFocus: CareerFocus): string {
  if (airline.tier === 'regional') {
    return toFocus === 'cargo' ? t('liba.offer.labelCargoFeeder') : t('liba.offer.labelPassengerRegional');
  }
  if (airline.tier === 'lcc') {
    return toFocus === 'cargo' ? t('liba.offer.labelCargoCarrier') : t('liba.offer.labelLcc');
  }
  return toFocus === 'cargo' ? t('liba.offer.labelMajorCargo') : t('liba.offer.labelLegacy');
}

function buildTrackOffer(
  pilot: Pilot,
  current: Airline,
  airline: Airline,
  toFocus: CareerFocus,
  requiredRatingId: string,
): TrackOffer {
  const requiredRating = RATINGS_BY_ID[requiredRatingId];
  const held = pilot.ratingIds.includes(requiredRatingId);
  const hasRank = pilot.rankIndex >= requiredRating.minRank;
  const aircraftCode =
    airline.fleet.find((code) => AIRCRAFT[code]?.ratingId === requiredRatingId) ?? airline.fleet[0] ?? 'A320';
  const currentMonthlyPay = estimatedMonthlyPayFor(pilot, current);
  const newMonthlyPay = estimatedMonthlyPayFor(pilot, airline, aircraftCode);
  const requirements: TrackOffer['requirements'] = [
    {
      label: t('liba.track.licenceLabel', { name: requiredRating.name }),
      met: held,
      detail: held
        ? t('liba.track.licenceHeld', { name: requiredRating.name })
        : t('liba.track.licenceBuy', {
            name: requiredRating.name,
            cost: formatMoney(requiredRating.cost),
          }),
    },
  ];
  if (!hasRank) {
    requirements.push({
      label: t('liba.track.rankLabel', {
        rank: RANKS[requiredRating.minRank]?.name ?? t('liba.track.higher'),
      }),
      met: false,
      detail: t('liba.track.rankDetail', {
        rank: RANKS[requiredRating.minRank]?.name ?? t('liba.track.higherLower'),
        current: getRank(pilot.rankIndex).name,
      }),
    });
  }
  const eligible = requirements.every((requirement) => requirement.met);
  return {
    airlineId: airline.id,
    fromFocus: pilot.focus,
    toFocus,
    requiredRatingId,
    aircraftCode,
    baseIata: airline.hubs[0] ?? '—',
    role: roleTitleFor(pilot),
    tier: airline.tier,
    offerLabel: trackOfferLabel(airline, toFocus),
    signingBonus: signingBonusFor(airline, pilot),
    eligible,
    blockers: requirements.filter((requirement) => !requirement.met).map((requirement) => requirement.detail),
    requirements,
    currentMonthlyPay,
    newMonthlyPay,
    payDifference: newMonthlyPay - currentMonthlyPay,
    payPercentChange:
      currentMonthlyPay > 0 ? Math.round(((newMonthlyPay - currentMonthlyPay) / currentMonthlyPay) * 100) : null,
  };
}

/**
 * Offers from airlines on the other career track. Regional pilots get offers from opposite-track
 * regionals (feeder carriers), while low-cost and legacy pilots get offers from opposite-track
 * majors. The roll is deterministic per pilot, employer, track and refresh window (one window per
 * 10 career sectors), so offers stay stable between refreshes. No offers open while the
 * switch-back cooldown runs, and declined offers stay hidden until the next refresh.
 */
export function getTrackOffers(
  state: CareerState,
  options: { roll?: (airline: Airline) => number } = {},
): TrackOffer[] {
  const pilot = state.pilot;
  const current = getAirline(pilot.employerId);
  if (!current) return [];
  if (trackSwitchCooldownRemaining(pilot) > 0) return [];
  const toFocus: CareerFocus = pilot.focus === 'cargo' ? 'passenger' : 'cargo';
  const toCargo = toFocus === 'cargo';
  const tiers: AirlineTier[] =
    current.tier === 'regional' ? ['regional'] : current.tier === 'lcc' ? (toCargo ? ['major'] : ['lcc']) : ['major'];
  const chance = TRACK_OFFER_CHANCE[current.tier];
  const refreshIndex = trackOfferRefreshIndex(pilot);
  const declinedIds = new Set(
    (pilot.declinedTrackOffers ?? [])
      .filter((entry) => entry.refreshIndex === refreshIndex)
      .map((entry) => entry.airlineId),
  );
  const seedBase = `${pilot.createdAt}|${current.id}|${pilot.focus}|${refreshIndex}`;
  return AIRLINES.filter((airline) => airline.cargo === toCargo && tiers.includes(airline.tier) && airline.id !== current.id)
    .map((airline) => ({ airline, requiredRatingId: switchRequiredRatingId(pilot, current, airline) }))
    .filter(
      (entry): entry is { airline: Airline; requiredRatingId: string } =>
        Boolean(entry.requiredRatingId) && getAirlineRoutes(entry.airline.id).length > 0,
    )
    .filter((entry) => !declinedIds.has(entry.airline.id))
    .map((entry) => ({
      ...entry,
      roll: options.roll ? options.roll(entry.airline) : seededRoll(`${seedBase}|${entry.airline.id}`),
    }))
    .filter((entry) => entry.roll < chance)
    .sort((a, b) => a.roll - b.roll || a.airline.name.localeCompare(b.airline.name))
    .slice(0, TRACK_OFFER_LIMIT)
    .map((entry) => buildTrackOffer(pilot, current, entry.airline, toFocus, entry.requiredRatingId))
    .sort((a, b) => b.payDifference - a.payDifference || b.signingBonus - a.signingBonus);
}

/** Offers the pilot can sign right now: same-track and cross-track. Used by the sidebar badge. */
export function readyOfferCount(state: CareerState): number {
  return (
    getOffers(state).filter((offer) => offer.eligible).length +
    getTrackOffers(state).filter((offer) => offer.eligible).length
  );
}

/** Decline a track offer. It stays hidden until the next sector refresh. */
export function declineTrackOffer(state: CareerState, airlineId: string): CareerState {
  const offer = getTrackOffers(state).find((item) => item.airlineId === airlineId);
  if (!offer) throw new Error(t('liba.accept.trackUnavailable'));
  const next = structuredClone(state);
  const refreshIndex = trackOfferRefreshIndex(next.pilot);
  const kept = (next.pilot.declinedTrackOffers ?? []).filter(
    (entry) => entry.refreshIndex === refreshIndex && entry.airlineId !== airlineId,
  );
  next.pilot.declinedTrackOffers = [...kept, { airlineId, refreshIndex }];
  return next;
}

/** Accept a cross-track offer. The pilot must already hold the required licence. */
export function acceptTrackOffer(
  state: CareerState,
  airlineId: string,
  basePreferences?: string[],
): { state: CareerState; offer: TrackOffer; baseAward: BaseAward } {
  const next = structuredClone(state);
  if (next.activeFlight) throw new Error(t('liba.accept.finishActive'));
  const airline = getAirline(airlineId);
  const current = getAirline(next.pilot.employerId);
  if (!airline) throw new Error(t('liba.apply.noAirline'));
  if (!current) throw new Error(t('liba.accept.needCurrentContract'));
  const offer = getTrackOffers(next).find((item) => item.airlineId === airlineId);
  if (!offer) throw new Error(t('liba.accept.trackUnavailable'));
  if (!offer.eligible) {
    throw new Error(offer.blockers.join(' ') || t('liba.accept.buyLicence'));
  }
  const nowIso = new Date().toISOString();
  const award = awardBase(airline, { ...next.pilot, hiredAt: nowIso }, basePreferences, Date.parse(nowIso));
  next.pilot.employerId = airlineId;
  next.pilot.focus = offer.toFocus;
  next.pilot.baseIata = award.baseIata;
  next.pilot.hiredAt = nowIso;
  next.pilot.lastTrackSwitch = {
    airlineId,
    fromFocus: state.pilot.focus,
    toFocus: offer.toFocus,
    at: nowIso,
    flights: next.pilot.flights,
  };
  next.pilot.declinedTrackOffers = [];
  next.pilot.baseHistory = [
    ...(next.pilot.baseHistory ?? []),
    {
      baseIata: award.baseIata,
      at: nowIso,
      kind: 'hire',
      preferenceRank: award.preferenceRank,
      juniorAssignment: award.juniorAssignment,
      demand: award.demand,
    },
  ];
  addLedger(next, 'signing', t('liba.ledger.signingBonus', { airline: airline.name }), offer.signingBonus);
  next.pilot.xp += 500;
  return { state: next, offer: { ...offer, baseIata: award.baseIata }, baseAward: award };
}

// ───────────────────────────── Academy ─────────────────────────────

export interface RatingEligibility {
  eligible: boolean;
  reasons: string[];
}

/** True when a widebody rating is needed for a major offer whose other requirements are already met. */
function majorOfferReadyForRating(pilot: Pilot, ratingId: string): boolean {
  const performance = pilotPerformance(pilot);
  const regions = pilot.preferredRegions ?? [];
  return AIRLINES.filter((airline) => airline.tier === 'major' && airline.cargo === (pilot.focus === 'cargo'))
    .filter((airline) => regions.length === 0 || regions.includes(airline.region))
    .filter((airline) => airlineRatingIds(airline).includes(ratingId))
    .some((airline) => {
      const offer = buildOffer(pilot, airline, performance);
      return offer.requirements
        .filter((requirement) => requirement.label !== t('liba.offer.fleetRating'))
        .every((requirement) => requirement.met);
    });
}

export function ratingEligibility(state: CareerState, ratingId: string): RatingEligibility {
  const rating = RATINGS_BY_ID[ratingId];
  const reasons: string[] = [];
  if (!rating) return { eligible: false, reasons: [t('liba.elig.unknownRating')] };
  const { pilot } = state;
  const switchOffer = getTrackOffers(state).find((offer) => offer.requiredRatingId === ratingId) ?? null;
  if (!rating.uses.includes(pilot.focus) && !switchOffer) reasons.push(t('liba.elig.notOnTrack'));
  if (pilot.ratingIds.includes(ratingId)) reasons.push(t('liba.elig.alreadyHeld'));
  if (pilot.rankIndex < rating.minRank) {
    reasons.push(
      RANKS[rating.minRank]
        ? t('liba.elig.needRank', { rank: RANKS[rating.minRank].name })
        : t('liba.elig.needHigherRank'),
    );
  }
  if (rating.widebody && !switchOffer) {
    const employer = pilot.employerId ? getAirline(pilot.employerId) : null;
    const employerFliesType = Boolean(employer && airlineRatingIds(employer).includes(ratingId));
    if (!employerFliesType && !majorOfferReadyForRating(pilot, ratingId)) {
      reasons.push(
        employer
          ? t('liba.elig.widebodyEmployer', { name: rating.name })
          : t('liba.elig.widebodyNoEmployer', { name: rating.name }),
      );
    }
  }
  if (pilot.balance < rating.cost) {
    reasons.push(t('liba.elig.insufficient', { amount: formatMoney(rating.cost - pilot.balance) }));
  }
  return { eligible: reasons.length === 0, reasons };
}

export function completeTypeRating(
  state: CareerState,
  ratingId: string,
): { state: CareerState; rating: typeof TYPE_RATINGS[number]; promotions: Rank[] } {
  const rating = RATINGS_BY_ID[ratingId];
  if (!rating) throw new Error(t('liba.elig.unknownRating'));
  const check = ratingEligibility(state, ratingId);
  if (!check.eligible) throw new Error(check.reasons.join(' '));
  const next = structuredClone(state);
  addLedger(next, 'training', t('liba.ledger.typeRating', { name: rating.name }), -rating.cost);
  next.pilot.ratingIds.push(ratingId);
  next.pilot.xp += 400;
  const promoted = applyPromotions(next);
  return { state: promoted.state, rating, promotions: promoted.promotions };
}

// ───────────────────────────── Flight lifecycle ─────────────────────────────

export function canFlyRoute(state: CareerState, route: RouteDef): { ok: boolean; reason: string | null } {
  const { pilot } = state;
  if (!pilot.employerId) return { ok: false, reason: t('liba.flight.noAirlineJob') };
  if (route.airlineId !== pilot.employerId) return { ok: false, reason: t('liba.flight.otherAirline') };
  const aircraft = AIRCRAFT[route.aircraftCode];
  if (!aircraft) return { ok: false, reason: t('liba.flight.unknownAircraft') };
  if (!pilot.ratingIds.includes(aircraft.ratingId)) {
    return {
      ok: false,
      reason: t('liba.flight.needsRating', {
        rating: RATINGS_BY_ID[aircraft.ratingId]?.name ?? aircraft.ratingId,
      }),
    };
  }
  if (state.activeFlight) return { ok: false, reason: t('liba.flight.finishActive') };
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
      reason = t('liba.duty.limitSectors', { sectors, max: MAX_SECTORS_PER_DUTY });
    } else if (projectedMinutes > DUTY_LIMIT_MINUTES) {
      reason = t('liba.duty.limitHours', {
        hours: (projectedMinutes / 60).toFixed(1),
        limit: DUTY_LIMIT_MINUTES / 60,
      });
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
      ? t('liba.currency.grace', {
          date: new Date(graceUntilMs).toISOString().slice(0, 10),
          landings: landingsLast90,
          required: CURRENCY_LANDINGS,
        })
      : t('liba.currency.current', { landings: landingsLast90 })
    : t('liba.currency.lapsed', { landings: landingsLast90, required: CURRENCY_LANDINGS });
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
    ? [t('liba.delay.weatherHolding'), t('liba.delay.flowControlArrival'), t('liba.delay.lowVisibilitySpacing')]
    : [t('liba.delay.atcFlowControl'), t('liba.delay.lateInbound'), t('liba.delay.gateHold'), t('liba.delay.holdingSpacing')];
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
  if (!route) throw new Error(t('liba.flight.routeGone'));
  const check = canFlyRoute(state, route);
  if (!check.ok) throw new Error(check.reason ?? t('liba.flight.cannotFly'));
  const nowIso = new Date().toISOString();
  if (state.pilot.employerId) {
    const currency = currencyStatus(state, nowIso);
    if (!currency.current) {
      throw new Error(t('liba.currency.blocked', { detail: currency.detail }));
    }
  }
  const airline = getAirline(route.airlineId);
  const aircraft = AIRCRAFT[route.aircraftCode];
  const delay = delayFor(route.id, intel.conditions ?? null, Date.parse(nowIso));
  const duty = dutyStatus(state.log, nowIso, route.blockMinutes, delay.minutes);
  if (!duty.canStart) throw new Error(duty.reason ?? t('liba.duty.limitReached'));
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

/** True when an aircraft is realistic for a free flight: the airline flies it, the cargo type matches and the range covers the route. */
export function isAircraftAllowedForFreeRoute(airline: Airline, route: RouteDef, aircraft: Aircraft): boolean {
  if (!airline.fleet.includes(aircraft.code)) return false;
  if (aircraft.cargo !== route.cargo) return false;
  return route.distanceNm <= aircraft.rangeNm * 1.02;
}

/** Start a free flight. It skips airline, rating, currency and duty rules, and never touches the roster or a reservation. The player may choose any aircraft in the airline fleet that can fly the route. */
export function startFreeFlight(state: CareerState, routeId: string, aircraftCode?: string): CareerState {
  if (state.activeFlight) throw new Error(t('liba.flight.finishBeforeAnother'));
  const route = getRoute(routeId);
  if (!route) throw new Error(t('liba.flight.routeGone'));
  const airline = getAirline(route.airlineId);
  const chosenCode = typeof aircraftCode === 'string' && aircraftCode.trim() ? aircraftCode.trim().toUpperCase() : route.aircraftCode;
  const aircraft = AIRCRAFT[chosenCode];
  if (!airline || !aircraft) throw new Error(t('liba.flight.routeAircraftIncomplete'));
  if (!isAircraftAllowedForFreeRoute(airline, route, aircraft)) {
    throw new Error(
      t('liba.flight.freeNotAllowed', {
        airline: airline.name,
        aircraft: aircraft.name,
        origin: route.origin,
        destination: route.destination,
      }),
    );
  }
  const blockMinutes = blockMinutesFor(route.distanceNm, aircraft.cruiseKt);
  const cruiseAltFt = cruiseAltitudeFor(route.distanceNm, aircraft.rangeNm, aircraft.cruiseKt);
  const nowIso = new Date().toISOString();
  const flightId = uid('flt');
  const next = structuredClone(state);
  next.activeFlight = {
    id: flightId,
    routeId: route.id,
    flightNo: route.flightNo,
    callsign: route.callsign,
    airlineId: route.airlineId,
    origin: route.origin,
    destination: route.destination,
    alternateIata: getAlternateIata(route.destination),
    aircraftCode: aircraft.code,
    cargo: aircraft.cargo,
    distanceNm: route.distanceNm,
    blockMinutes,
    cruiseAltFt,
    startedAt: nowIso,
    weatherSource: null,
    conditions: null,
    simbriefUsed: false,
    simbriefPlan: null,
    tailNumber: tailNumberFor(airline.country, flightId),
    arrivalWind: null,
    flightCategory: null,
    payloadFactor: null,
    delayMinutes: 0,
    delayReason: null,
    diversion: null,
    plannedDate: null,
    plannedDepartureLocal: null,
    freeFlight: true,
    freeFlightRule: 2,
  };
  return next;
}

export function divertFlight(state: CareerState): CareerState {
  if (!state.activeFlight) throw new Error(t('liba.flight.noActiveToDivert'));
  if (state.activeFlight.diversion) throw new Error(t('liba.flight.alreadyDiverting'));
  const alternate = state.activeFlight.alternateIata;
  if (!alternate || alternate === state.activeFlight.destination) throw new Error(t('liba.flight.noAlternate'));
  const next = structuredClone(state);
  const active = next.activeFlight!;
  const originalDestination = active.destination;
  active.diversion = { alternateIata: alternate, originalDestination, divertedAt: new Date().toISOString() };
  active.destination = alternate;
  active.alternateIata = originalDestination;
  return next;
}

export function bidRoster(state: CareerState, lineId: 'A' | 'B' | 'C', nowIso = new Date().toISOString()): CareerState {
  if (!['A', 'B', 'C'].includes(lineId)) throw new Error(t('liba.flight.invalidRosterLine'));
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
  if (!route) throw new Error(t('liba.flight.routeGone'));
  if (!isValidLocalDate(plannedDate)) throw new Error(t('liba.flight.invalidReserveDate'));
  if (!isValidHhmm(plannedDepartureLocal)) throw new Error(t('liba.flight.invalidReserveTime'));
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
    if (!log.telemetry) {
      if (log.realism === undefined) return log;
      const cleaned = { ...log };
      delete cleaned.realism;
      return cleaned;
    }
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
    const downgraded = { ...log, telemetry: null, unverified: true };
    delete downgraded.realism;
    return downgraded;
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
  if (!active) throw new Error(t('liba.flight.noActiveToFile'));
  const route = getRoute(active.routeId);
  const airline = getAirline(active.airlineId);
  const aircraft = AIRCRAFT[active.aircraftCode];
  if (!route || !airline || !aircraft) throw new Error(t('liba.flight.activeIncomplete'));
  if (!telemetry) {
    throw new Error(t('liba.flight.telemetryRequired'));
  }
  if (telemetry) {
    if (telemetry.verified !== true || telemetry.source !== 'simconnect') {
      throw new Error(t('liba.flight.telemetryUnverified'));
    }
    if (
      typeof telemetry.logId !== 'string' ||
      !telemetry.logId.trim() ||
      typeof telemetry.receipt !== 'string' ||
      !telemetry.receipt.trim()
    ) {
      throw new Error(t('liba.flight.telemetryReceipt'));
    }
    if (telemetry.origin !== active.origin || telemetry.destination !== active.destination) {
      throw new Error(t('liba.flight.telemetryRouteMismatch'));
    }
    const aircraftTitle = typeof telemetry.aircraftTitle === 'string' ? telemetry.aircraftTitle.trim() : '';
    if (!aircraftTitle || typeof telemetry.aircraftRatingId !== 'string' || !telemetry.aircraftRatingId.trim()) {
      throw new Error(t('liba.flight.telemetryAircraftMissing'));
    }
    const titleMatch = matchSimAircraftTitle(aircraftTitle);
    if (!titleMatch) {
      throw new Error(t('liba.flight.telemetryAircraftUnknown', { title: aircraftTitle }));
    }
    if (titleMatch.ratingId !== telemetry.aircraftRatingId) {
      throw new Error(t('liba.flight.telemetryTitleMismatch'));
    }
    if (telemetry.aircraftRatingId !== aircraft.ratingId) {
      const expectedName = RATINGS_BY_ID[aircraft.ratingId]?.name ?? aircraft.ratingId;
      throw new Error(
        t('liba.flight.telemetryTypeMismatch', {
          expected: expectedName,
          reported: titleMatch.ratingName,
          title: aircraftTitle,
        }),
      );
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
      throw new Error(t('liba.flight.metricsMismatch'));
    }
  }

  const verified = telemetry !== null;
  const isFree = active.freeFlight === true;
  const next = structuredClone(state);
  const rankBefore = getRank(next.pilot.rankIndex);
  const now = new Date().toISOString();
  const hoursFlown = active.blockMinutes / 60;
  const expectedVref = vrefForPayload(aircraft, active.payloadFactor ?? null);
  cleanMetrics.vref = expectedVref;

  const telemetryRunway = telemetry?.runway ?? null;
  // Verified flights use the wind signed in the telemetry receipt.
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
  const landing = gradeLanding(cleanMetrics, aircraft, landingContext, approach, telemetry?.maxSimRate ?? 1);
  const freePay: PayBreakdown = { basePay: 0, landingBonusRate: 0, landingBonus: 0, reviewFee: 0, total: 0 };
  let basePay = isFree
    ? freePay
    : computePay(route, airline, aircraft, rankBefore, landing.overall, pathwayPayMultiplier(next.pilot));
  const diversion = isFree ? null : active.diversion ?? null;
  if (diversion) {
    basePay = {
      ...basePay,
      basePay: roundTo(basePay.basePay * DIVERSION_PAY_FACTOR, 5),
      landingBonus: roundTo(basePay.landingBonus * DIVERSION_PAY_FACTOR, 5),
    };
    basePay.total = basePay.basePay + basePay.landingBonus - basePay.reviewFee;
  }
  // Legacy unverified PIREPs from older saves keep base sector pay only, no landing
  // bonus, capped XP, and do not count toward the pilot's landing average. New career
  // flights need verified telemetry. Free flights record hours and the logbook only.
  const pay: PayBreakdown = isFree
    ? freePay
    : verified
      ? basePay
      : {
          ...basePay,
          landingBonusRate: 0,
          landingBonus: 0,
          total: basePay.basePay - basePay.reviewFee,
        };
  const xpEarned = isFree ? 0 : verified ? computeXp(route, landing.overall) : computeXp(route, 70);
  const perDiem = isFree ? 0 : perDiemFor(route, airline, aircraft);
  const payloadFactor = isFree ? null : typeof active.payloadFactor === 'number' ? active.payloadFactor : null;
  const payloadBonus = isFree ? 0 : payloadBonusFor(pay.basePay, payloadFactor);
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
  if (isFree) {
    // Free flights add total time only. Airline seniority, rank, offers, landing average and XP stay unchanged.
    next.pilot.freeHours = Math.round(((next.pilot.freeHours ?? 0) + hoursFlown) * 100) / 100;
  } else {
    next.pilot.flights += 1;
    if (verified) {
      next.pilot.landingSum += landing.overall;
      next.pilot.landingCount += 1;
    }
    next.pilot.xp += xpEarned;
  }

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
    ...(isFree ? { freeFlight: true, ...(active.freeFlightRule !== undefined ? { freeFlightRule: active.freeFlightRule } : {}) } : {}),
    remarks: remarks.trim().slice(0, 400),
    weatherSource: active.weatherSource,
    conditions: active.conditions,
    simbriefUsed: active.simbriefUsed,
    simbriefPlan: active.simbriefPlan ?? null,
    telemetry: telemetry ? structuredClone(telemetry) : null,
    ...(verified ? {} : { unverified: true }),
    tailNumber: active.tailNumber ?? tailNumberFor(airline.country, telemetry ? telemetry.logId : active.id),
    ...(isFree ? {} : { perDiem, payloadBonus }),
    ...(payloadFactor !== null ? { payloadFactor } : {}),
    ...(landingContext ? { landingContext } : {}),
    comfort,
    ...(flightTimes ? { flightTimes } : {}),
    ...(telemetry?.realism ? { realism: structuredClone(telemetry.realism) } : {}),
    approachType,
    ...(diversion ? { diversion } : {}),
    ...(active.plannedDate ? { plannedDate: active.plannedDate } : {}),
    ...(active.plannedDepartureLocal ? { plannedDepartureLocal: active.plannedDepartureLocal } : {}),
  };

  next.log.unshift(log);
  if (!isFree) {
    addLedger(
      next,
      'flight',
      t('liba.ledger.sectorPay', {
        flightNo: active.flightNo,
        origin: active.origin,
        destination: active.destination,
      }),
      pay.basePay + pay.landingBonus + perDiem + payloadBonus,
      now,
    );
    if (pay.reviewFee > 0) {
      addLedger(
        next,
        'fee',
        t('liba.ledger.landingReviewUnsatisfactory', { flightNo: active.flightNo }),
        -pay.reviewFee,
        now,
      );
    }
  }
  next.activeFlight = null;

  const promoted = isFree ? { state: next, promotions: [] as Rank[] } : applyPromotions(next);
  const finalLog = promoted.state.log[0] ?? log;
  return { state: promoted.state, log: finalLog, landing, pay, promotions: promoted.promotions };
}

// ───────────────────────────── Currency, salary and roster actions ─────────────────────────────

export function completeRecurrentTraining(state: CareerState, nowIso = new Date().toISOString()): CareerState {
  if (!state.pilot.employerId) throw new Error(t('liba.training.recurrentNoAirline'));
  if (state.pilot.balance < RECURRENT_COST) {
    throw new Error(
      t('liba.training.recurrentCost', {
        cost: formatMoney(RECURRENT_COST),
        balance: formatMoney(state.pilot.balance),
      }),
    );
  }
  const next = structuredClone(state);
  addLedger(next, 'recurrent', t('liba.ledger.recurrentTraining'), -RECURRENT_COST, nowIso);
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
  if (!airline) throw new Error(t('liba.salary.noAirline'));
  const next = nextSalaryAvailableAt(state);
  const now = Date.parse(nowIso);
  if (next && now < Date.parse(next) - 1000) {
    throw new Error(t('liba.salary.nextAvailable', { date: next.slice(0, 10) }));
  }
  const rank = getRank(state.pilot.rankIndex);
  const amount = monthlySalaryFor(airline, rank, pathwayPayMultiplier(state.pilot));
  const cloned = structuredClone(state);
  addLedger(cloned, 'salary', t('liba.ledger.monthlySalary', { airline: airline.name }), amount, nowIso);
  return cloned;
}

// ───────────────────────────── Career creation ─────────────────────────────

export interface OnboardingInput {
  name: string;
  focus: CareerFocus;
  path: CareerPath;
  starterAirlineId?: string;
  starterAirlineIds?: string[];
  /** Starting type rating chosen with the regional, low-cost or cargo start flow. */
  starterRatingId?: string;
  basePreferences?: string[];
  preferredRegions?: string[];
}

export const CADET_FUNDS = 42000;
export const REGIONAL_ADVANCE = 7500;
export const REGIONAL_PRIOR_HOURS = 66.4;
export const REGIONAL_PRIOR_FLIGHTS = 19;

function cleanPreferredRegions(regions?: string[]): string[] {
  const allowed = new Set<string>(FLYING_REGIONS);
  return Array.from(new Set((regions ?? []).filter((region) => allowed.has(region))));
}

export function createCareer(input: OnboardingInput, options: { roll?: () => number } = {}): CareerState {
  const name = input.name.trim().slice(0, 36) || 'Captain';
  const now = new Date().toISOString();
  const nowMs = Date.parse(now);
  const focus = input.focus === 'cargo' ? 'cargo' : 'passenger';
  const preferredRegions = cleanPreferredRegions(input.preferredRegions);

  const starterPath =
    input.path === 'cargo' || input.path === 'lcc' || (input.path === 'regional' && input.starterRatingId)
      ? (input.path as StartPath)
      : null;
  if (starterPath) {
    const starterFocus = STARTER_PATH_FOCUS[starterPath];
    const starterRatingId = input.starterRatingId ?? STARTER_DEFAULT_LICENSE[starterPath];
    if (!starterRatingId || !RATINGS_BY_ID[starterRatingId]) throw new Error(t('liba.onb.chooseLicence'));
    if (!STARTER_LICENSES[starterPath].includes(starterRatingId)) {
      throw new Error(t('liba.onb.licenceUnavailable'));
    }
    const topChoices = Array.from(new Set((input.starterAirlineIds ?? []).map((id) => id.trim()).filter(Boolean))).slice(0, 3);
    if (topChoices.length === 0) throw new Error(t('liba.onb.chooseStartAirline'));
    const choiceAirlines = topChoices.map((id) => {
      const airline = getAirline(id);
      if (!airline) throw new Error(t('liba.onb.chooseAirlineFromList'));
      if (!airlineMatchesStarter(starterPath, airline, starterRatingId)) {
        throw new Error(t('liba.onb.airlineMismatch'));
      }
      return airline;
    });
    const roll = options.roll ?? Math.random;
    const bands = choiceAirlines.map((airline) => airlineAcceptanceBand(airline));
    const weights = bands.map((band) => STARTER_ACCEPTANCE_WEIGHT[band]);
    const totalWeight = weights.reduce((sum, weight) => sum + weight, 0);
    const target = Math.min(Math.max(roll(), 0), 0.999999) * totalWeight;
    let selectedIndex = 0;
    let cursor = 0;
    for (let index = 0; index < choiceAirlines.length; index += 1) {
      cursor += weights[index];
      if (target < cursor) {
        selectedIndex = index;
        break;
      }
    }
    const hiredAirline = choiceAirlines[selectedIndex];
    const applications: AirlineApplication[] = choiceAirlines.map((airline, index) => ({
      airlineId: airline.id,
      appliedAt: now,
      band: bands[index],
      status: index === selectedIndex ? 'hired' : 'denied',
    }));
    const starterCode = starterAircraftCodeFor(hiredAirline) ?? hiredAirline.fleet.find((code) => AIRCRAFT[code]?.ratingId === starterRatingId) ?? null;
    if (!starterCode) throw new Error(t('liba.onb.noStarterAircraft'));
    const pilot: Pilot = {
      name,
      focus: starterFocus,
      path: starterPath,
      startPath: starterPath,
      employerId: hiredAirline.id,
      baseIata: '',
      rankIndex: 2,
      hours: REGIONAL_PRIOR_HOURS,
      flights: REGIONAL_PRIOR_FLIGHTS,
      priorHours: REGIONAL_PRIOR_HOURS,
      priorFlights: REGIONAL_PRIOR_FLIGHTS,
      balance: REGIONAL_ADVANCE,
      xp: 4200,
      ratingIds: [starterRatingId],
      landingSum: 0,
      landingCount: 0,
      createdAt: now,
      hiredAt: now,
      preferredRegions,
      applications,
    };
    const award = awardBase(hiredAirline, pilot, undefined, nowMs);
    pilot.baseIata = award.baseIata;
    pilot.baseHistory = [
      {
        baseIata: award.baseIata,
        at: now,
        kind: 'hire',
        preferenceRank: award.preferenceRank,
        juniorAssignment: award.juniorAssignment,
        demand: award.demand,
      },
    ];
    const ledger: LedgerEntry[] = [
      {
        id: uid('led'),
        timestamp: now,
        type: 'opening',
        description: t('liba.ledger.joiningAdvance', { airline: hiredAirline.name }),
        amount: REGIONAL_ADVANCE,
      },
    ];
    return { version: STATE_VERSION, pilot, log: [], ledger, activeFlight: null };
  }

  if (input.path === 'regional') {
    const topChoices = Array.from(new Set((input.starterAirlineIds ?? []).map((id) => id.trim()).filter(Boolean))).slice(0, 3);
    if (topChoices.length > 0) {
      const choiceAirlines = topChoices.map((id) => {
        const airline = getAirline(id);
        if (!airline) throw new Error(t('liba.onb.chooseAirlineFromList'));
        if (airline.cargo !== (focus === 'cargo')) throw new Error(t('liba.onb.chooseAirlineFocus'));
        if (airline.tier !== 'regional' && airline.tier !== 'lcc') {
          throw new Error(t('liba.onb.chooseRegionalOrLcc'));
        }
        return airline;
      });
      const firstAirline = choiceAirlines[0];
      const firstAircraftCode = starterAircraftCodeFor(firstAirline);
      if (!firstAircraftCode) throw new Error(t('liba.onb.noStarterAircraftFirst'));
      const firstAircraft = AIRCRAFT[firstAircraftCode];
      const pilot: Pilot = {
        name,
        focus,
        path: 'regional',
        employerId: null,
        baseIata: '',
        rankIndex: 2,
        hours: REGIONAL_PRIOR_HOURS,
        flights: REGIONAL_PRIOR_FLIGHTS,
        priorHours: REGIONAL_PRIOR_HOURS,
        priorFlights: REGIONAL_PRIOR_FLIGHTS,
        balance: REGIONAL_ADVANCE,
        xp: 4200,
        ratingIds: [firstAircraft.ratingId],
        landingSum: 0,
        landingCount: 0,
        createdAt: now,
        hiredAt: null,
        preferredRegions,
        applications: [],
      };
      const roll = options.roll ?? Math.random;
      const applications: AirlineApplication[] = [];
      let hiredAirline: Airline | null = null;
      for (const airline of choiceAirlines) {
        const band = airlineAcceptanceBand(airline);
        const chance = ACCEPTANCE_CHANCE[band];
        const accepted = chance === 100 || (chance > 0 && roll() * 100 < chance);
        if (accepted) {
          hiredAirline = airline;
          applications.push({ airlineId: airline.id, appliedAt: now, band, status: 'hired' });
          break;
        }
        applications.push({ airlineId: airline.id, appliedAt: now, band, status: 'denied' });
      }
      if (hiredAirline) {
        const starterCode = starterAircraftCodeFor(hiredAirline) ?? firstAircraftCode;
        const aircraft = AIRCRAFT[starterCode];
        pilot.ratingIds = [aircraft.ratingId];
        pilot.employerId = hiredAirline.id;
        pilot.hiredAt = now;
        const award = awardBase(hiredAirline, pilot, undefined, nowMs);
        pilot.baseIata = award.baseIata;
        pilot.baseHistory = [
          {
            baseIata: award.baseIata,
            at: now,
            kind: 'hire',
            preferenceRank: award.preferenceRank,
            juniorAssignment: award.juniorAssignment,
            demand: award.demand,
          },
        ];
      }
      pilot.applications = applications;
      const openingAirline = hiredAirline ?? firstAirline;
      const ledger: LedgerEntry[] = [
        {
          id: uid('led'),
          timestamp: now,
          type: 'opening',
          description: t('liba.ledger.joiningAdvance', { airline: openingAirline.name }),
          amount: REGIONAL_ADVANCE,
        },
      ];
      return { version: STATE_VERSION, pilot, log: [], ledger, activeFlight: null };
    }

    const airline = getAirline(input.starterAirlineId);
    if (!airline || airline.tier !== 'regional' || !airline.starterAircraft) {
      throw new Error(t('liba.onb.chooseRegionalPartner'));
    }
    if (airline.cargo !== (focus === 'cargo')) {
      throw new Error(t('liba.onb.chooseRegionalFocus'));
    }
    const aircraft = AIRCRAFT[airline.starterAircraft];
    const pilot: Pilot = {
      name,
      focus,
      path: 'regional',
      employerId: airline.id,
      baseIata: '',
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
      preferredRegions,
      applications: [],
    };
    const award = awardBase(airline, pilot, input.basePreferences, nowMs);
    pilot.baseIata = award.baseIata;
    pilot.baseHistory = [
      {
        baseIata: award.baseIata,
        at: now,
        kind: 'hire',
        preferenceRank: award.preferenceRank,
        juniorAssignment: award.juniorAssignment,
        demand: award.demand,
      },
    ];
    const ledger: LedgerEntry[] = [
      {
        id: uid('led'),
        timestamp: now,
        type: 'opening',
        description: t('liba.ledger.joiningAdvance', { airline: airline.name }),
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
    preferredRegions,
    applications: [],
  };
  const ledger: LedgerEntry[] = [
    {
      id: uid('led'),
      timestamp: now,
      type: 'opening',
      description: t('liba.ledger.cadetFund'),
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
      description: t('liba.ledger.openingBalance'),
      amount: 30000,
    },
    {
      id: uid('led'),
      timestamp: new Date(now - 420 * 86400000).toISOString(),
      type: 'training',
      description: t('liba.ledger.typeRating', { name: 'Airbus A320 family' }),
      amount: -19500,
    },
    {
      id: uid('led'),
      timestamp: new Date(now - 350 * 86400000).toISOString(),
      type: 'training',
      description: t('liba.ledger.typeRating', { name: 'Boeing 787' }),
      amount: -30000,
    },
    {
      id: uid('led'),
      timestamp: new Date(now - 290 * 86400000).toISOString(),
      type: 'training',
      description: t('liba.ledger.typeRating', { name: 'Boeing 777' }),
      amount: -34000,
    },
    {
      id: uid('led'),
      timestamp: new Date(now - 260 * 86400000).toISOString(),
      type: 'promotion',
      description: t('liba.ledger.promotionBonus', { rank: t('rank.sfo.name') }),
      amount: 5000,
    },
    {
      id: uid('led'),
      timestamp: new Date(now - 215 * 86400000).toISOString(),
      type: 'promotion',
      description: t('liba.ledger.promotionBonus', { rank: t('rank.captain.name') }),
      amount: 10000,
    },
    {
      id: uid('led'),
      timestamp: hiredAt,
      type: 'signing',
      description: t('liba.ledger.signingBonus', { airline: 'JetBlue Airways' }),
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
      description: t('liba.ledger.sectorPay', {
        flightNo: route.flightNo,
        origin: route.origin,
        destination: route.destination,
      }),
      amount: pay.basePay + pay.landingBonus,
    });
    if (pay.reviewFee > 0) {
      chronologicalLedger.push({
        id: uid('led'),
        timestamp: date,
        type: 'fee',
        description: t('liba.ledger.landingReview', { flightNo: route.flightNo }),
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
