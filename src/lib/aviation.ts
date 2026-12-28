import type {
  Aircraft,
  Airline,
  ApproachData,
  ComfortResult,
  FlightLog,
  LandingContext,
  LandingMetrics,
  LandingResult,
  LandingSubscore,
  PayBreakdown,
  Rank,
  RouteDef,
} from '../types';
import { AIRPORTS, AIRPORT_LIST, getAirport } from '../data/airports';
import { haversineNm } from '../data/networks';
import { formatCurrency, formatNumber, getFormatLocale } from './locale';
import { t } from './i18n';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

/** Format a USD amount in the currency and locale chosen in settings. */
export function formatMoney(value: number, showCents = false): string {
  return formatCurrency(value, showCents);
}

export function formatSignedMoney(value: number): string {
  if (value > 0) return `+${formatMoney(value)}`;
  if (value < 0) return `-${formatMoney(Math.abs(value))}`;
  return formatMoney(0);
}

export function formatHours(hours: number, decimals = 1): string {
  return `${formatNumber(hours, decimals)} h`;
}

export function formatHoursMinutes(hours: number): string {
  const totalMinutes = Math.max(0, Math.round(hours * 60));
  const h = Math.floor(totalMinutes / 60);
  const m = totalMinutes % 60;
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatDuration(minutes: number): string {
  const h = Math.floor(minutes / 60);
  const m = Math.round(minutes % 60);
  if (h === 0) return `${m}m`;
  return `${h}h ${String(m).padStart(2, '0')}m`;
}

export function formatAltitude(ft: number): string {
  if (ft >= 18000) return `FL${String(Math.round(ft / 100)).padStart(3, '0')}`;
  return `${formatNumber(Math.round(ft))} ft`;
}

export function formatDate(iso: string, withTime = false): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const locale = getFormatLocale();
  const datePart = date.toLocaleDateString(locale, {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  if (!withTime) return datePart;
  const timePart = date.toLocaleTimeString(locale, {
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
    timeZone: 'UTC',
  });
  return `${datePart} · ${timePart}z`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString(getFormatLocale(), { day: '2-digit', month: 'short', timeZone: 'UTC' });
}

export function timeAgo(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '—';
  const diff = Math.max(0, now - then);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return t('libb.time.justNow');
  if (minutes < 60) return t('libb.time.minutesAgo', { count: minutes });
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return t('libb.time.hoursAgo', { count: hours });
  const days = Math.floor(hours / 24);
  if (days < 30) return t('libb.time.daysAgo', { count: days });
  const months = Math.floor(days / 30);
  return t('libb.time.monthsAgo', { count: months });
}

export function formatUtcClock(date: Date): string {
  return date.toLocaleTimeString(getFormatLocale(), {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    hour12: false,
  });
}

export function formatUtcDate(date: Date): string {
  return date.toLocaleDateString(getFormatLocale(), {
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    timeZone: 'UTC',
  });
}

export function xpProgressInLevel(xp: number): { level: number; into: number; span: number; pct: number } {
  const span = 3500;
  const level = Math.floor(xp / span) + 1;
  const into = xp % span;
  return { level, into, span, pct: Math.round((into / span) * 100) };
}

// ───────────────────────────── Landing grading ─────────────────────────────

export function scoreTouchdownRate(fpm: number): number {
  const v = Math.abs(fpm);
  if (v >= 60 && v <= 180) return 100;
  if (v < 60) return clamp(100 - (60 - v) * 0.8, 45, 100);
  if (v <= 300) return 100 - (v - 180) * 0.12;
  if (v <= 600) return 85.6 - (v - 300) * 0.06;
  if (v <= 900) return 67.6 - (v - 600) * 0.05;
  return Math.max(0, 52.6 - (v - 900) * 0.1);
}

export function scoreLandingSpeed(speed: number, vref: number): number {
  const dev = Math.abs(speed - vref);
  if (dev <= 2) return 100;
  if (dev <= 4) return 94;
  if (dev <= 6) return 86;
  if (dev <= 10) return 74;
  if (dev <= 15) return 58;
  return Math.max(0, 58 - (dev - 15) * 3);
}

export function scoreCenterline(offsetFt: number): number {
  const v = Math.abs(offsetFt);
  if (v <= 1.5) return 100;
  if (v <= 4) return 96;
  if (v <= 8) return 90;
  if (v <= 15) return 80;
  if (v <= 25) return 68;
  if (v <= 40) return 52;
  return Math.max(0, 52 - (v - 40) * 0.8);
}

export function scoreLandingRoll(rollFt: number, baselineFt: number): number {
  const ratio = Math.max(0, rollFt) / baselineFt;
  if (ratio <= 0.85) return 100;
  if (ratio <= 1.0) return 95;
  if (ratio <= 1.15) return 86;
  if (ratio <= 1.3) return 74;
  if (ratio <= 1.5) return 58;
  return Math.max(0, 58 - (ratio - 1.5) * 40);
}

export function scoreTouchdownZone(tdzFt: number): number {
  const v = Math.max(0, tdzFt);
  if (v >= 500 && v <= 2500) return 100;
  if (v < 500) return 100 - (500 - v) * 0.05;
  if (v <= 3500) return 100 - (v - 2500) * 0.03;
  return Math.max(0, 70 - (v - 3500) * 0.03);
}

function fpmNote(fpm: number): string {
  const v = Math.abs(fpm);
  if (v >= 60 && v <= 180) return t('libb.fpm.ideal');
  if (v < 60) return t('libb.fpm.veryGentle');
  if (v <= 300) return t('libb.fpm.firm');
  if (v <= 600) return t('libb.fpm.hard');
  return t('libb.fpm.veryHard');
}

function gradeFor(overall: number): { grade: string; label: string } {
  if (overall >= 97) return { grade: 'A+', label: t('libb.grade.butter') };
  if (overall >= 93) return { grade: 'A', label: t('libb.grade.textbook') };
  if (overall >= 89) return { grade: 'A-', label: t('libb.grade.excellent') };
  if (overall >= 85) return { grade: 'B+', label: t('libb.grade.stable') };
  if (overall >= 81) return { grade: 'B', label: t('libb.grade.good') };
  if (overall >= 77) return { grade: 'B-', label: t('libb.grade.satisfactory') };
  if (overall >= 73) return { grade: 'C+', label: t('libb.grade.passable') };
  if (overall >= 69) return { grade: 'C', label: t('libb.grade.needsPolish') };
  if (overall >= 65) return { grade: 'C-', label: t('libb.grade.marginal') };
  if (overall >= 58) return { grade: 'D', label: t('libb.grade.firmArrival') };
  return { grade: 'F', label: t('libb.grade.unsatisfactory') };
}

export function gradeTone(grade: string): 'excellent' | 'good' | 'fair' | 'poor' {
  if (grade.startsWith('A') || grade.startsWith('B')) return 'excellent';
  if (grade.startsWith('B')) return 'good';
  if (grade.startsWith('C')) return 'fair';
  return 'poor';
}

export function gradeClass(overall: number): 'excellent' | 'good' | 'fair' | 'poor' {
  if (overall >= 85) return 'excellent';
  if (overall >= 77) return 'good';
  if (overall >= 65) return 'fair';
  return 'poor';
}

export function crosswindComponents(
  windDirection: number | null,
  windSpeedKt: number | null,
  runwayHeading: number | null,
): { crosswindKt: number; headwindKt: number } {
  if (windDirection === null || windSpeedKt === null || runwayHeading === null || !windSpeedKt) {
    return { crosswindKt: 0, headwindKt: 0 };
  }
  const angle = ((windDirection - runwayHeading) * Math.PI) / 180;
  const crosswindKt = Math.round(Math.abs(windSpeedKt * Math.sin(angle)) * 10) / 10;
  const headwindKt = Math.round(windSpeedKt * Math.cos(angle) * 10) / 10;
  return { crosswindKt, headwindKt };
}

/** Extra landing score penalties from runway wind and a stable approach. Zero when data is absent. */
function windPenaltyFor(context: LandingContext | null): { penalty: number; summary: string } {
  if (!context || !context.wind || context.wind.speedKt === null || context.runwayHeading === null) {
    return { penalty: 0, summary: '' };
  }
  const { crosswindKt, headwindKt } = crosswindComponents(
    context.wind.direction,
    context.wind.speedKt,
    context.runwayHeading,
  );
  let penalty = 0;
  const notes: string[] = [];
  const tailwind = Math.max(0, -headwindKt);
  if (tailwind > 5) {
    const extra = Math.min(15, Math.round((tailwind - 5) * 1.5));
    penalty += extra;
    notes.push(t('libb.penalty.tailwind', { value: Math.round(tailwind), penalty: extra }));
  }
  if (crosswindKt > 15) {
    const extra = Math.min(10, Math.round((crosswindKt - 15) * 0.5));
    penalty += extra;
    notes.push(t('libb.penalty.crosswind', { value: Math.round(crosswindKt), penalty: extra }));
  }
  const gustSpread = (context.wind.gustKt ?? context.wind.speedKt) - context.wind.speedKt;
  if (gustSpread > 10 && crosswindKt > 8) {
    penalty += 2;
    notes.push(t('libb.penalty.gust', { value: Math.round(gustSpread), penalty: 2 }));
  }
  penalty = Math.min(20, penalty);
  return { penalty, summary: notes.join(' · ') };
}

function stabilityPenaltyFor(approach: ApproachData | null): { penalty: number; summary: string } {
  if (!approach) return { penalty: 0, summary: '' };
  let penalty = 0;
  const notes: string[] = [];
  if (!approach.gearDown) {
    penalty += 10;
    notes.push(t('libb.penalty.gear'));
  }
  if (approach.flapsPercent < 50) {
    penalty += 5;
    notes.push(t('libb.penalty.flaps'));
  }
  if (approach.maxBankDeg > 15) {
    penalty += 5;
    notes.push(t('libb.penalty.bank', { value: Math.round(approach.maxBankDeg) }));
  }
  if (!approach.landingLights) {
    penalty += 3;
    notes.push(t('libb.penalty.lights'));
  }
  if (approach.maxG > 1.35) {
    penalty += 4;
    notes.push(t('libb.penalty.load', { value: approach.maxG.toFixed(1) }));
  }
  penalty = Math.min(20, penalty);
  return { penalty, summary: notes.join(' · ') };
}

/** Small landing score cut for simulator time acceleration. It never fails the flight. */
export function timeAccelPenaltyFor(maxSimRate: number | null | undefined): number {
  if (!Number.isFinite(maxSimRate) || (maxSimRate as number) <= 1.05) return 0;
  return Math.max(0, Math.min(5, Math.round(((maxSimRate as number) - 1) * 2)));
}

export function gradeLanding(
  metrics: LandingMetrics,
  aircraft: Aircraft,
  context: LandingContext | null = null,
  approach: ApproachData | null = null,
  maxSimRate: number | null | undefined = 1,
): LandingResult {
  const fpm = metrics.fpm;
  const speedDev = Math.abs(metrics.speed - metrics.vref);
  const centerlineFt = Math.abs(metrics.centerlineFt);
  const rollRatio = metrics.rollFt / aircraft.landingRollRef;
  const tdz = metrics.touchdownZoneFt;
  const bounces = Math.max(0, Math.floor(metrics.bounces || 0));

  const fpmScore = scoreTouchdownRate(fpm);
  const speedScore = scoreLandingSpeed(metrics.speed, metrics.vref);
  const centerScore = scoreCenterline(centerlineFt);
  const rollScore = scoreLandingRoll(metrics.rollFt, aircraft.landingRollRef);
  const tdzScore = scoreTouchdownZone(tdz);
  const bouncePenalty = Math.min(30, bounces * 8);
  const wind = windPenaltyFor(context);
  const stability = stabilityPenaltyFor(approach);
  const timeAccelPenalty = timeAccelPenaltyFor(maxSimRate);

  const subscores: LandingSubscore[] = [
    {
      key: 'fpm',
      label: t('libb.sub.fpm'),
      inputLabel: t('libb.input.fpm', { value: Math.round(Math.abs(fpm)) }),
      score: Math.round(fpmScore),
      weight: 30,
      note: fpmNote(fpm),
    },
    {
      key: 'speed',
      label: t('libb.sub.speed'),
      inputLabel: t('libb.input.speed', { speed: metrics.speed, vref: metrics.vref }),
      score: Math.round(speedScore),
      weight: 22,
      note:
        speedDev <= 2
          ? t('libb.note.speedOnTarget')
          : speedDev <= 6
            ? t('libb.note.speedClose', { value: speedDev })
            : t('libb.note.speedFar', { value: speedDev }),
    },
    {
      key: 'centerline',
      label: t('libb.sub.centerline'),
      inputLabel: t('libb.input.centerline', { value: centerlineFt.toFixed(1) }),
      score: Math.round(centerScore),
      weight: 20,
      note:
        centerlineFt <= 1.5
          ? t('libb.note.centerOn')
          : centerlineFt <= 8
            ? t('libb.note.centerClose')
            : t('libb.note.centerOff'),
    },
    {
      key: 'roll',
      label: t('libb.sub.roll'),
      inputLabel: t('libb.input.roll', { value: formatNumber(Math.round(metrics.rollFt)) }),
      score: Math.round(rollScore),
      weight: 18,
      note:
        rollRatio <= 1.0
          ? t('libb.note.rollOk', { code: aircraft.code, value: formatNumber(aircraft.landingRollRef) })
          : t('libb.note.rollLong', { value: Math.round((rollRatio - 1) * 100), code: aircraft.code }),
    },
    {
      key: 'touchdownZone',
      label: t('libb.sub.tdz'),
      inputLabel: t('libb.input.tdz', { value: formatNumber(Math.round(tdz)) }),
      score: Math.round(tdzScore),
      weight: 10,
      note:
        tdz >= 500 && tdz <= 2500
          ? t('libb.note.tdzOk')
          : tdz < 500
            ? t('libb.note.tdzEarly')
            : t('libb.note.tdzDeep'),
    },
  ];

  const weighted =
    fpmScore * 0.3 +
    speedScore * 0.22 +
    centerScore * 0.2 +
    rollScore * 0.18 +
    tdzScore * 0.1;
  const overall = Math.round(clamp(weighted - bouncePenalty - wind.penalty - stability.penalty - timeAccelPenalty, 0, 100));
  const { grade, label } = gradeFor(overall);

  const weakest = [...subscores].sort((a, b) => a.score - b.score)[0];
  const focusKeys: Record<string, string> = {
    fpm: 'libb.focus.fpm',
    speed: 'libb.focus.speed',
    centerline: 'libb.focus.centerline',
    roll: 'libb.focus.roll',
    touchdownZone: 'libb.focus.tdz',
  };
  let summary = t('libb.summary.balanced');
  if (stability.penalty > 0) {
    summary = t('libb.summary.unstable', { detail: stability.summary });
  } else if (bouncePenalty > 0) {
    summary = t('libb.summary.bounces');
  } else if (wind.penalty > 0) {
    summary = t('libb.summary.conditions', { detail: wind.summary });
  } else if (weakest && weakest.score < 85) {
    summary = t('libb.summary.focusNext', {
      label: t(focusKeys[weakest.key] ?? 'libb.sub.fpm'),
      note: weakest.note,
    });
  } else if (overall >= 93) {
    summary = t('libb.summary.textbook');
  }

  const result: LandingResult = { overall, grade, label, subscores, bouncePenalty, summary };
  if (context) {
    result.windPenalty = wind.penalty;
    result.windSummary = wind.summary;
  }
  if (approach) {
    result.stabilityPenalty = stability.penalty;
    result.stabilitySummary = stability.summary;
  }
  if (timeAccelPenalty > 0) {
    result.timeAccelPenalty = timeAccelPenalty;
    result.timeAccelMaxRate = Math.round((maxSimRate as number) * 100) / 100;
  }
  return result;
}

/** Cabin comfort 0–100 from the landing and the approach. It is shown to the pilot, not used for pay. */
export function computeComfort(
  metrics: LandingMetrics,
  aircraft: Aircraft,
  approach: ApproachData | null = null,
): ComfortResult {
  let score = 100;
  const notes: string[] = [];
  const fpm = Math.abs(metrics.fpm);
  if (fpm > 300) {
    const d = Math.min(18, Math.round((fpm - 300) / 60) * 3);
    score -= d;
    notes.push(t('libb.comfort.fpmHard', { value: Math.round(fpm), penalty: d }));
  } else if (fpm < 60) {
    score -= 3;
    notes.push(t('libb.comfort.fpmGentle'));
  }
  const speedDev = Math.abs(metrics.speed - metrics.vref);
  if (speedDev > 10) {
    score -= 5;
    notes.push(t('libb.comfort.speed', { value: Math.round(speedDev) }));
  }
  const rollRatio = metrics.rollFt / aircraft.landingRollRef;
  if (rollRatio > 1.25) {
    score -= 6;
    notes.push(t('libb.comfort.roll'));
  }
  if (metrics.bounces > 0) {
    const d = Math.min(20, metrics.bounces * 8);
    score -= d;
    notes.push(
      metrics.bounces === 1
        ? t('libb.comfort.bounceOne', { penalty: d })
        : t('libb.comfort.bounceMany', { count: metrics.bounces, penalty: d }),
    );
  }
  if (metrics.centerlineFt > 15) {
    score -= 4;
    notes.push(t('libb.comfort.center'));
  }
  if (approach) {
    if (approach.maxBankDeg > 10) {
      score -= Math.min(10, Math.round((approach.maxBankDeg - 10) / 3) * 2);
      notes.push(t('libb.comfort.bank', { value: Math.round(approach.maxBankDeg) }));
    }
    if (Math.abs(approach.maxG - 1) > 0.25) {
      score -= 6;
      notes.push(t('libb.comfort.load', { value: approach.maxG.toFixed(1) }));
    }
  }
  score = Math.round(clamp(score, 0, 100));
  const label =
    score >= 95
      ? t('libb.comfort.silkSmooth')
      : score >= 85
        ? t('libb.comfort.comfortable')
        : score >= 70
          ? t('libb.comfort.noticeable')
          : t('libb.comfort.uncomfortable');
  if (notes.length === 0) notes.push(t('libb.comfort.none'));
  return { score, label, notes };
}

export function validateLandingMetrics(metrics: LandingMetrics): string | null {
  if (!Number.isFinite(metrics.fpm) || metrics.fpm <= 0 || metrics.fpm > 3000)
    return t('libb.valid.fpm');
  if (!Number.isFinite(metrics.speed) || metrics.speed < 60 || metrics.speed > 220)
    return t('libb.valid.speed');
  if (!Number.isFinite(metrics.vref) || metrics.vref < 60 || metrics.vref > 200)
    return t('libb.valid.vref');
  if (!Number.isFinite(metrics.centerlineFt) || metrics.centerlineFt < 0 || metrics.centerlineFt > 200)
    return t('libb.valid.centerline');
  if (!Number.isFinite(metrics.rollFt) || metrics.rollFt < 500 || metrics.rollFt > 12000)
    return t('libb.valid.roll');
  if (!Number.isFinite(metrics.touchdownZoneFt) || metrics.touchdownZoneFt < 0 || metrics.touchdownZoneFt > 10000)
    return t('libb.valid.tdz');
  if (!Number.isInteger(metrics.bounces) || metrics.bounces < 0 || metrics.bounces > 5)
    return t('libb.valid.bounces');
  return null;
}

/** A landed example used to pre-fill the PIREP form when a pilot wants a quick start. */
export function sampleLandingMetrics(aircraft: Aircraft): LandingMetrics {
  return {
    fpm: 135,
    speed: aircraft.vref,
    vref: aircraft.vref,
    centerlineFt: 2,
    rollFt: Math.round(aircraft.landingRollRef * 0.92),
    touchdownZoneFt: 1350,
    bounces: 0,
  };
}

// ───────────────────────────── Economy ─────────────────────────────

export function landingBonusRate(overall: number): number {
  if (overall >= 90) return 0.15;
  if (overall >= 80) return 0.08;
  if (overall >= 70) return 0.03;
  return 0;
}

/** Permanent sector-pay and salary bonus for pilots who started on the regional pathway. */
export const REGIONAL_PATHWAY_BONUS = 0.2;

export function pathwayPayMultiplier(pilot: { startPath?: string }): number {
  return pilot.startPath === 'regional' ? 1 + REGIONAL_PATHWAY_BONUS : 1;
}

export function computePay(
  route: RouteDef,
  airline: { payMultiplier: number },
  aircraft: Aircraft,
  rank: Rank,
  overall: number,
  pathwayMultiplier = 1,
): PayBreakdown {
  const baseSector = aircraft.cargo ? 900 : 700;
  const perNm = aircraft.cargo ? 5.2 : 4.8;
  const raw =
    (baseSector + route.distanceNm * perNm * aircraft.payFactor) *
    airline.payMultiplier *
    rank.payMultiplier *
    pathwayMultiplier;
  const basePay = roundTo(raw, 5);
  const rate = landingBonusRate(overall);
  const landingBonus = roundTo(basePay * rate, 5);
  const reviewFee = overall < 60 ? 2000 : 0;
  return {
    basePay,
    landingBonusRate: rate,
    landingBonus,
    reviewFee,
    total: basePay + landingBonus - reviewFee,
  };
}

export function computeXp(route: RouteDef, overall: number): number {
  const landingXp = Math.round(overall * 4);
  const butterBonus = overall >= 93 ? 150 : 0;
  return route.xpBase + landingXp + butterBonus;
}

/** Trip per diem by airline tier and block time. */
export function perDiemFor(route: RouteDef, airline: Airline, aircraft: Aircraft): number {
  const rate = airline.tier === 'regional' ? 65 : airline.tier === 'lcc' ? 85 : 110;
  const hours = route.blockMinutes / 60;
  return roundTo(rate * hours * (airline.cargo || aircraft.cargo ? 1.1 : 1), 5);
}

/** Extra pay for carrying a fuller load. Runs from 0 to 8% of base pay. */
export function payloadBonusFor(basePay: number, payloadFactor: number | null | undefined): number {
  if (payloadFactor === null || payloadFactor === undefined || !Number.isFinite(payloadFactor)) return 0;
  return roundTo(basePay * 0.08 * clamp(payloadFactor, 0, 1), 5);
}

/** Heavier loads need a slightly faster approach speed. */
export function vrefForPayload(aircraft: Aircraft, payloadFactor: number | null | undefined): number {
  if (payloadFactor === null || payloadFactor === undefined || !Number.isFinite(payloadFactor)) return aircraft.vref;
  if (payloadFactor >= 0.85) return aircraft.vref + 3;
  if (payloadFactor <= 0.35) return aircraft.vref - 2;
  return aircraft.vref;
}

/** Monthly base salary by airline tier and rank. */
export function monthlySalaryFor(
  airline: Pick<Airline, 'tier' | 'cargo'>,
  rank: Pick<Rank, 'payMultiplier'>,
  pathwayMultiplier = 1,
): number {
  const base = airline.tier === 'regional' ? 2800 : airline.tier === 'lcc' ? 4200 : 6200;
  const cargo = airline.cargo ? 1.05 : 1;
  return roundTo(base * cargo * rank.payMultiplier * pathwayMultiplier, 100);
}

const TAIL_PREFIX: Record<string, string> = {
  US: 'N',
  GB: 'G',
  CA: 'C',
  AU: 'VH',
  NZ: 'ZK',
  DE: 'D',
  FR: 'F',
  NL: 'PH',
  IE: 'EI',
  ES: 'EC',
  IT: 'I',
  PT: 'CS',
  BR: 'PR',
  MX: 'XA',
  CL: 'CC',
  AR: 'LV',
  CO: 'HK',
  AE: 'A6',
  QA: 'A7',
  TR: 'TC',
  IL: '4X',
  EG: 'SU',
  ZA: 'ZS',
  KE: '5Y',
  ET: 'ET',
  IN: 'VT',
  TH: 'HS',
  MY: '9M',
  SG: '9V',
  ID: 'PK',
  PH: 'RP',
  CN: 'B',
  JP: 'JA',
  KR: 'HL',
  SE: 'SE',
  NO: 'LN',
  DK: 'OY',
  FI: 'OH',
  PL: 'SP',
  AT: 'OE',
  CH: 'HB',
  BE: 'OO',
  GR: 'SX',
  HU: 'HA',
  CZ: 'OK',
  IS: 'TF',
  SA: 'HZ',
  OM: 'A4',
  HK: 'B-H',
  TW: 'B-',
};

export function tailPrefixFor(country: string | undefined): string {
  return (country && TAIL_PREFIX[country.toUpperCase()]) || 'N';
}

function seedHash(seed: string): number {
  let hash = 2166136261;
  for (let index = 0; index < seed.length; index += 1) {
    hash ^= seed.charCodeAt(index);
    hash = Math.imul(hash, 16777619) >>> 0;
  }
  return hash;
}

/** A stable tail number for a sector. Same airline and seed always give the same registration. */
export function tailNumberFor(country: string | undefined, seed: string): string {
  const prefix = tailPrefixFor(country);
  const hash = seedHash(seed);
  const digits = String(1000 + (hash % 9000));
  const letters = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'J', 'K', 'L', 'M', 'N', 'P', 'R', 'S', 'T', 'U', 'V', 'W', 'X', 'Y', 'Z'];
  const code = Array.from({ length: 4 }, (_, index) => {
    const value = (hash >>> (index * 5)) & 31;
    return letters[value % letters.length];
  }).join('');
  if (prefix === 'N') return `N${digits}`;
  if (prefix.length === 1) return `${prefix}-${code}`;
  return `${prefix}-${code.slice(0, 3)}`;
}

export interface LogbookTotals {
  totalHours: number;
  flownHours: number;
  scheduledHours: number;
  picHours: number;
  dayHours: number;
  nightHours: number;
  crosswindLandings: number;
  instrumentApproaches: number;
  verifiedLandings: number;
  manualLandings: number;
}

/** Derived pilot log totals. All sectors in TurnAround are flown by you as pilot flying. */
/** Gate-to-gate hours from verified telemetry, or scheduled block hours for legacy logs. */
export function hoursFlownFor(log: FlightLog): number {
  const block = log.flightTimes?.blockMinutes;
  return Number.isFinite(block) && (block as number) > 0 ? (block as number) / 60 : log.blockMinutes / 60;
}

export function logbookTotals(logs: FlightLog[]): LogbookTotals {
  let dayHours = 0;
  let nightHours = 0;
  let crosswindLandings = 0;
  let instrumentApproaches = 0;
  let verifiedLandings = 0;
  let manualLandings = 0;
  for (const log of logs) {
    const hours = log.blockMinutes / 60;
    const origin = getAirport(log.origin);
    const dest = getAirport(log.destination);
    const lon = ((origin?.lon ?? 0) + (dest?.lon ?? origin?.lon ?? 0)) / 2;
    let night: boolean;
    const planned = log.plannedDepartureLocal;
    const plannedMinutes = planned ? Number(planned.slice(0, 2)) * 60 + Number(planned.slice(3, 5)) : null;
    if (plannedMinutes !== null && Number.isFinite(plannedMinutes)) {
      // Day or night follows the pilot's planned local departure time when one is saved.
      const midLocalMinutes = (plannedMinutes + log.blockMinutes / 2) % 1440;
      night = midLocalMinutes < 360 || midLocalMinutes >= 1200;
    } else {
      const startMs = log.flightTimes?.takeoffAt ? Date.parse(log.flightTimes.takeoffAt) : Date.parse(log.date) - log.blockMinutes * 60000;
      const midMs = (Number.isFinite(startMs) ? startMs : Date.now()) + (log.blockMinutes * 60000) / 2;
      const utcHours = (((midMs / 3600000) % 24) + 24) % 24;
      const localHours = (utcHours + lon / 15 + 24) % 24;
      night = localHours < 6 || localHours >= 20;
    }
    if (night) nightHours += hours;
    else dayHours += hours;
    if ((log.landingContext?.crosswindKt ?? 0) >= 10) crosswindLandings += 1;
    const category = (log.landingContext?.flightCategory ?? '').toUpperCase();
    if (['MVFR', 'IFR', 'LIFR'].includes(category) || (log.approachType && log.approachType !== 'Visual')) instrumentApproaches += 1;
    if (log.telemetry?.verified && log.unverified !== true) verifiedLandings += 1;
    else if (log.unverified === true) manualLandings += 1;
  }
  const scheduledHours = logs.reduce((sum, log) => sum + log.blockMinutes / 60, 0);
  const flownHours = logs.reduce((sum, log) => sum + hoursFlownFor(log), 0);
  const totalHours = scheduledHours;
  return { totalHours, flownHours, scheduledHours, picHours: totalHours, dayHours, nightHours, crosswindLandings, instrumentApproaches, verifiedLandings, manualLandings };
}

export function routeTier(route: RouteDef, overall: number): 'elite' | 'standard' | 'review' {
  if (overall >= 90) return 'elite';
  if (overall >= 70) return 'standard';
  return 'review';
}

// ───────────────────────────── Alternate airports ─────────────────────────────

const PREFERRED_ALTERNATES: Record<string, string> = {
  ATL: 'CLT',
  DFW: 'IAH',
  DEN: 'SLC',
  ORD: 'MSP',
  LAX: 'SAN',
  JFK: 'BOS',
  LHR: 'LTN',
  CDG: 'ORY',
  AMS: 'FRA',
  FRA: 'MUC',
  MAD: 'VLC',
  DXB: 'DOH',
  DOH: 'DXB',
  SIN: 'KUL',
  HKG: 'TPE',
  SYD: 'CBR',
  MEL: 'ADL',
  BNE: 'OOL',
  PER: 'ADL',
  NRT: 'HND',
  HND: 'NRT',
  ICN: 'KIX',
  YYZ: 'YOW',
  YVR: 'SEA',
  YUL: 'YOW',
  YYC: 'YEG',
  SFO: 'LAX',
  SEA: 'PDX',
  SLC: 'BOI',
  MSP: 'ORD',
  DTW: 'ORD',
  CLT: 'ATL',
  PHL: 'EWR',
  MIA: 'FLL',
  MCO: 'FLL',
  BOS: 'JFK',
  EWR: 'PHL',
  IAD: 'DCA',
  IAH: 'AUS',
  PHX: 'LAS',
  LAS: 'LAX',
  SAN: 'LAX',
  PDX: 'SEA',
  BWI: 'PHL',
  MDW: 'ORD',
  DAL: 'DFW',
  HOU: 'AUS',
  FLL: 'MIA',
  LGA: 'BOS',
  DCA: 'IAD',
  IND: 'CMH',
  CMH: 'IND',
  STL: 'ORD',
  BNA: 'ATL',
  AUS: 'IAH',
  RDU: 'CLT',
  MEM: 'SDF',
  SDF: 'CVG',
  ANC: 'SEA',
  ONT: 'LAX',
  RFD: 'ORD',
  OAK: 'SFO',
  CVG: 'SDF',
  LUX: 'FRA',
  BGY: 'MXP',
  STN: 'LTN',
  LGW: 'LTN',
  LTN: 'STN',
  ORY: 'CDG',
  MAN: 'LGW',
  EDI: 'GLA',
  BRS: 'LGW',
  BFS: 'DUB',
  DUB: 'BFS',
  LIS: 'OPO',
  BCN: 'PMI',
  FCO: 'MXP',
  MXP: 'FCO',
  MUC: 'FRA',
  ZRH: 'MUC',
  VIE: 'PRG',
  CPH: 'ARN',
  ARN: 'OSL',
  OSL: 'CPH',
  HEL: 'ARN',
  WAW: 'PRG',
  PRG: 'VIE',
  BUD: 'VIE',
  IST: 'ATH',
  ATH: 'IST',
  TLV: 'CAI',
  CAI: 'TLV',
  JNB: 'DUR',
  CPT: 'JNB',
  NBO: 'ADD',
  ADD: 'NBO',
  BOM: 'BLR',
  DEL: 'BOM',
  BLR: 'MAA',
  MAA: 'BLR',
  CCU: 'HYD',
  HYD: 'BLR',
  COK: 'BLR',
  KUL: 'SIN',
  BKK: 'KUL',
  CGK: 'SIN',
  MNL: 'HKG',
  PVG: 'TPE',
  PEK: 'ICN',
  CAN: 'HKG',
  TPE: 'HKG',
  KIX: 'ITM',
  CTS: 'HND',
  FUK: 'KIX',
  OKA: 'TPE',
  ITM: 'KIX',
  YOW: 'YUL',
  YEG: 'YYC',
  GLA: 'EDI',
  ABZ: 'EDI',
  INV: 'ABZ',
  SOU: 'LTN',
  DUR: 'JNB',
  WDH: 'GBE',
  GBE: 'JNB',
  MRU: 'JNB',
  HRE: 'JNB',
  LUN: 'HRE',
  VFA: 'JNB',
  NCE: 'MXP',
  PMI: 'BCN',
  AGP: 'MAD',
  BIO: 'MAD',
  VLC: 'MAD',
  BER: 'HAM',
  HAM: 'BER',
  DUS: 'FRA',
  MRS: 'NCE',
  BOD: 'TLS',
  TLS: 'MRS',
  LYS: 'MRS',
  OPO: 'LIS',
  PEN: 'KUL',
  BKI: 'KCH',
  KCH: 'BKI',
  DPS: 'SIN',
  AKL: 'SYD',
  CHC: 'WLG',
  WLG: 'AKL',
  ADL: 'MEL',
  CBR: 'SYD',
  OOL: 'BNE',
  CNS: 'BNE',
  GRU: 'GIG',
  GIG: 'GRU',
  BSB: 'GIG',
  CNF: 'GIG',
  POA: 'GRU',
  REC: 'SSA',
  SSA: 'REC',
  EZE: 'MVD',
  SCL: 'EZE',
  MVD: 'EZE',
  BOG: 'LIM',
  LIM: 'BOG',
  BOI: 'GEG',
  GEG: 'BOI',
  COE: 'GEG',
  RDM: 'PDX',
  MSO: 'BOI',
  FCA: 'GEG',
  HNL: 'OAK',
};

/** Pick a nearby diversion airport. Prefers a curated, realistic alternate. */
export function getAlternateIata(destIata: string): string {
  const dest = getAirport(destIata);
  if (!dest) return 'LHR';
  const preferred = PREFERRED_ALTERNATES[destIata];
  if (preferred && preferred !== destIata && AIRPORTS[preferred]) {
    const alt = getAirport(preferred);
    const dist = haversineNm(dest.lat, dest.lon, alt.lat, alt.lon);
    if (dist >= 8 && dist <= 1600) return preferred;
  }
  let best: { iata: string; dist: number } | null = null;
  for (const airport of AIRPORT_LIST) {
    if (airport.iata === destIata) continue;
    const dist = haversineNm(dest.lat, dest.lon, airport.lat, airport.lon);
    if (dist < 30 || dist > 1600) continue;
    if (!best || dist < best.dist) best = { iata: airport.iata, dist };
  }
  return best?.iata ?? (destIata === 'LHR' ? 'CDG' : 'LHR');
}
