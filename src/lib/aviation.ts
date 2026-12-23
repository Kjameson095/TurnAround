import type {
  Aircraft,
  LandingMetrics,
  LandingResult,
  LandingSubscore,
  PayBreakdown,
  Rank,
  RouteDef,
} from '../types';
import { AIRPORTS, AIRPORT_LIST, getAirport } from '../data/airports';
import { haversineNm } from '../data/networks';

export function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

export function roundTo(value: number, step: number): number {
  return Math.round(value / step) * step;
}

export function formatMoney(value: number, showCents = false): string {
  const sign = value < 0 ? '-' : '';
  return `${sign}$${Math.abs(value).toLocaleString('en-US', {
    minimumFractionDigits: showCents ? 2 : 0,
    maximumFractionDigits: showCents ? 2 : 0,
  })}`;
}

export function formatSignedMoney(value: number): string {
  if (value > 0) return `+${formatMoney(value)}`;
  if (value < 0) return `-${formatMoney(Math.abs(value))}`;
  return '$0';
}

export function formatHours(hours: number, decimals = 1): string {
  return `${hours.toLocaleString('en-US', {
    minimumFractionDigits: decimals,
    maximumFractionDigits: decimals,
  })} h`;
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
  return `${ft.toLocaleString('en-US')} ft`;
}

export function formatDate(iso: string, withTime = false): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  const datePart = date.toLocaleDateString('en-GB', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC',
  });
  if (!withTime) return datePart;
  const timePart = date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
  });
  return `${datePart} · ${timePart}z`;
}

export function formatShortDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
}

export function timeAgo(iso: string, now = Date.now()): string {
  const then = new Date(iso).getTime();
  if (Number.isNaN(then)) return '—';
  const diff = Math.max(0, now - then);
  const minutes = Math.floor(diff / 60000);
  if (minutes < 1) return 'just now';
  if (minutes < 60) return `${minutes}m ago`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  const months = Math.floor(days / 30);
  return `${months}mo ago`;
}

export function formatUtcClock(date: Date): string {
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC',
    hour12: false,
  });
}

export function formatUtcDate(date: Date): string {
  return date.toLocaleDateString('en-GB', {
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
  if (v >= 60 && v <= 180) return 'In the ideal 60–180 fpm window.';
  if (v < 60) return 'Very gentle. Watch for floating in ground effect.';
  if (v <= 300) return 'Firm, but well within a normal touchdown rate.';
  if (v <= 600) return 'Hard arrival. Reduce the descent rate in the flare.';
  return 'Very hard landing. A go-around is the safer choice.';
}

function gradeFor(overall: number): { grade: string; label: string } {
  if (overall >= 97) return { grade: 'A+', label: 'Butter' };
  if (overall >= 93) return { grade: 'A', label: 'Textbook' };
  if (overall >= 89) return { grade: 'A-', label: 'Excellent' };
  if (overall >= 85) return { grade: 'B+', label: 'Stable' };
  if (overall >= 81) return { grade: 'B', label: 'Good' };
  if (overall >= 77) return { grade: 'B-', label: 'Satisfactory' };
  if (overall >= 73) return { grade: 'C+', label: 'Passable' };
  if (overall >= 69) return { grade: 'C', label: 'Needs polish' };
  if (overall >= 65) return { grade: 'C-', label: 'Marginal' };
  if (overall >= 58) return { grade: 'D', label: 'Firm arrival' };
  return { grade: 'F', label: 'Unsatisfactory' };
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

export function gradeLanding(metrics: LandingMetrics, aircraft: Aircraft): LandingResult {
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

  const subscores: LandingSubscore[] = [
    {
      key: 'fpm',
      label: 'Touchdown rate',
      inputLabel: `${Math.round(Math.abs(fpm))} fpm`,
      score: Math.round(fpmScore),
      weight: 30,
      note: fpmNote(fpm),
    },
    {
      key: 'speed',
      label: 'Landing speed',
      inputLabel: `${metrics.speed} kt vs ${metrics.vref} kt Vref`,
      score: Math.round(speedScore),
      weight: 22,
      note:
        speedDev <= 2
          ? 'On target, within 2 kt of Vref.'
          : speedDev <= 6
            ? `${speedDev} kt off Vref. Small correction needed.`
            : `${speedDev} kt off Vref. Stabilise the approach speed earlier.`,
    },
    {
      key: 'centerline',
      label: 'Centerline',
      inputLabel: `${centerlineFt.toFixed(1)} ft off`,
      score: Math.round(centerScore),
      weight: 20,
      note:
        centerlineFt <= 1.5
          ? 'On the stripes at touchdown.'
          : centerlineFt <= 8
            ? 'Close to the centerline. Minor drift.'
            : 'Significant offset. Correct with rudder before touchdown.',
    },
    {
      key: 'roll',
      label: 'Landing roll',
      inputLabel: `${Math.round(metrics.rollFt).toLocaleString('en-US')} ft`,
      score: Math.round(rollScore),
      weight: 18,
      note:
        rollRatio <= 1.0
          ? `At or below the ${aircraft.code} baseline of ${aircraft.landingRollRef.toLocaleString('en-US')} ft.`
          : `${Math.round((rollRatio - 1) * 100)}% longer than the ${aircraft.code} baseline.`,
    },
    {
      key: 'touchdownZone',
      label: 'Touchdown zone',
      inputLabel: `${Math.round(tdz).toLocaleString('en-US')} ft from threshold`,
      score: Math.round(tdzScore),
      weight: 10,
      note:
        tdz >= 500 && tdz <= 2500
          ? 'Inside the touchdown zone.'
          : tdz < 500
            ? 'Too early. Risk of undershoot or tail strike.'
            : 'Too deep. Use less float and a stable glide path.',
    },
  ];

  const weighted =
    fpmScore * 0.3 +
    speedScore * 0.22 +
    centerScore * 0.2 +
    rollScore * 0.18 +
    tdzScore * 0.1;
  const overall = Math.round(clamp(weighted - bouncePenalty, 0, 100));
  const { grade, label } = gradeFor(overall);

  const weakest = [...subscores].sort((a, b) => a.score - b.score)[0];
  let summary = 'A balanced arrival across every metric. Keep it consistent.';
  if (bouncePenalty > 0) {
    summary = 'Bounces cost you points. Hold the flare and avoid taxiing back into the air.';
  } else if (weakest && weakest.score < 85) {
    summary = `Focus next: ${weakest.label.toLowerCase()}. ${weakest.note}`;
  } else if (overall >= 93) {
    summary = 'Textbook arrival. Smooth, centred and on speed.';
  }

  return { overall, grade, label, subscores, bouncePenalty, summary };
}

export function validateLandingMetrics(metrics: LandingMetrics): string | null {
  if (!Number.isFinite(metrics.fpm) || metrics.fpm <= 0 || metrics.fpm > 3000)
    return 'Touchdown rate must be between 1 and 3,000 fpm.';
  if (!Number.isFinite(metrics.speed) || metrics.speed < 60 || metrics.speed > 220)
    return 'Landing speed must be between 60 and 220 kt.';
  if (!Number.isFinite(metrics.vref) || metrics.vref < 60 || metrics.vref > 200)
    return 'Vref must be between 60 and 200 kt.';
  if (!Number.isFinite(metrics.centerlineFt) || metrics.centerlineFt < 0 || metrics.centerlineFt > 200)
    return 'Centerline offset must be between 0 and 200 ft.';
  if (!Number.isFinite(metrics.rollFt) || metrics.rollFt < 500 || metrics.rollFt > 12000)
    return 'Landing roll must be between 500 and 12,000 ft.';
  if (!Number.isFinite(metrics.touchdownZoneFt) || metrics.touchdownZoneFt < 0 || metrics.touchdownZoneFt > 10000)
    return 'Touchdown zone distance must be between 0 and 10,000 ft.';
  if (!Number.isInteger(metrics.bounces) || metrics.bounces < 0 || metrics.bounces > 5)
    return 'Bounces must be a whole number between 0 and 5.';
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

export function computePay(
  route: RouteDef,
  airline: { payMultiplier: number },
  aircraft: Aircraft,
  rank: Rank,
  overall: number,
): PayBreakdown {
  const baseSector = aircraft.cargo ? 900 : 700;
  const perNm = aircraft.cargo ? 5.2 : 4.8;
  const raw =
    (baseSector + route.distanceNm * perNm * aircraft.payFactor) *
    airline.payMultiplier *
    rank.payMultiplier;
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
