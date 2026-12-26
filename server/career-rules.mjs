// Server-side recomputation of PIREP results and career totals.
// The local server never trusts stored landing, pay, XP, pilot totals or
// ledger amounts: it recomputes landing grades for every log from the landing
// metrics, and pay and XP for verified, manual and legacy flights from the
// route data, rank history, the career data snapshot and the ledger history.
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { LEGACY_RECEIPT_VERSION, METRIC_KEYS, receiptPayloadVersion } from './receipts.mjs';
import { matchAircraftTitle } from './aircraft-match.mjs';
import { validateRealismSummary } from './realism.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, 'career-data.json');

export const CAREER_DATA = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
export const RANKS = CAREER_DATA.ranks;
const AIRCRAFT = CAREER_DATA.aircraft;
const AIRLINES = CAREER_DATA.airlines;
const RATINGS = CAREER_DATA.ratings;
const ROUTES = CAREER_DATA.routes;
const ALTERNATES = CAREER_DATA.alternates || {};

const RATINGS_BY_NAME = new Map(RATINGS.map((rating) => [rating.name, rating]));
const RANKS_BY_NAME = new Map(RANKS.map((rank) => [rank.name, rank]));
const AIRLINES_BY_NAME = new Map(Object.values(AIRLINES).map((airline) => [airline.name, airline]));

const CADET_FUNDS = 42000;
const REGIONAL_ADVANCE = 7500;
const DEMO_OPENING = 30000;
const DEMO_SIGNING_BONUS = 22000;
const DEMO_SEED_RATINGS = new Set(['Airbus A320 family', 'Boeing 787', 'Boeing 777']);
const LEDGER_TYPES = new Set(['opening', 'flight', 'training', 'signing', 'promotion', 'fee', 'salary', 'recurrent']);
const RECURRENT_COST = 2500;
const RECURRENT_XP = 200;
const SALARY_INTERVAL_DAYS = 30;
const DIVERSION_PAY_FACTOR = 0.8;
const APPROACH_TYPES = new Set(['Visual', 'Instrument', 'ILS', 'RNAV', 'VOR', 'LOC']);
const FLIGHT_CATEGORIES = new Set(['VFR', 'MVFR', 'IFR', 'LIFR', 'UNKNOWN']);
const TAIL_PREFIX = {
  US: 'N', GB: 'G', CA: 'C', AU: 'VH', NZ: 'ZK', DE: 'D', FR: 'F', NL: 'PH', IE: 'EI', ES: 'EC', IT: 'I', PT: 'CS',
  BR: 'PR', MX: 'XA', CL: 'CC', AR: 'LV', CO: 'HK', AE: 'A6', QA: 'A7', TR: 'TC', IL: '4X', EG: 'SU', ZA: 'ZS',
  KE: '5Y', ET: 'ET', IN: 'VT', TH: 'HS', MY: '9M', SG: '9V', ID: 'PK', PH: 'RP', CN: 'B', JP: 'JA', KR: 'HL',
  SE: 'SE', NO: 'LN', DK: 'OY', FI: 'OH', PL: 'SP', AT: 'OE', CH: 'HB', BE: 'OO', GR: 'SX', HU: 'HA', CZ: 'OK',
  IS: 'TF', SA: 'HZ', OM: 'A4', HK: 'B-H', TW: 'B-',
};

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function roundTo(value, step) {
  return Math.round(value / step) * step;
}

// ───────────────────────────── Landing grading (mirror of src/lib/aviation.ts) ─────────────────────────────

function scoreTouchdownRate(fpm) {
  const v = Math.abs(fpm);
  if (v >= 60 && v <= 180) return 100;
  if (v < 60) return clamp(100 - (60 - v) * 0.8, 45, 100);
  if (v <= 300) return 100 - (v - 180) * 0.12;
  if (v <= 600) return 85.6 - (v - 300) * 0.06;
  if (v <= 900) return 67.6 - (v - 600) * 0.05;
  return Math.max(0, 52.6 - (v - 900) * 0.1);
}

function scoreLandingSpeed(speed, vref) {
  const dev = Math.abs(speed - vref);
  if (dev <= 2) return 100;
  if (dev <= 4) return 94;
  if (dev <= 6) return 86;
  if (dev <= 10) return 74;
  if (dev <= 15) return 58;
  return Math.max(0, 58 - (dev - 15) * 3);
}

function scoreCenterline(offsetFt) {
  const v = Math.abs(offsetFt);
  if (v <= 1.5) return 100;
  if (v <= 4) return 96;
  if (v <= 8) return 90;
  if (v <= 15) return 80;
  if (v <= 25) return 68;
  if (v <= 40) return 52;
  return Math.max(0, 52 - (v - 40) * 0.8);
}

function scoreLandingRoll(rollFt, baselineFt) {
  const ratio = Math.max(0, rollFt) / baselineFt;
  if (ratio <= 0.85) return 100;
  if (ratio <= 1.0) return 95;
  if (ratio <= 1.15) return 86;
  if (ratio <= 1.3) return 74;
  if (ratio <= 1.5) return 58;
  return Math.max(0, 58 - (ratio - 1.5) * 40);
}

function scoreTouchdownZone(tdzFt) {
  const v = Math.max(0, tdzFt);
  if (v >= 500 && v <= 2500) return 100;
  if (v < 500) return 100 - (500 - v) * 0.05;
  if (v <= 3500) return 100 - (v - 2500) * 0.03;
  return Math.max(0, 70 - (v - 3500) * 0.03);
}

function fpmNote(fpm) {
  const v = Math.abs(fpm);
  if (v >= 60 && v <= 180) return 'In the ideal 60–180 fpm window.';
  if (v < 60) return 'Very gentle. Watch for floating in ground effect.';
  if (v <= 300) return 'Firm, but well within a normal touchdown rate.';
  if (v <= 600) return 'Hard arrival. Reduce the descent rate in the flare.';
  return 'Very hard landing. A go-around is the safer choice.';
}

/** Mirror of src/lib/aviation.ts timeAccelPenaltyFor. */
function timeAccelPenaltyFor(maxSimRate) {
  if (!isFiniteNumber(maxSimRate) || maxSimRate <= 1.05) return 0;
  return Math.max(0, Math.min(5, Math.round((maxSimRate - 1) * 2)));
}

/** Mirror of src/data/networks.ts blockMinutesFor. */
function blockMinutesFor(distanceNm, cruiseKt) {
  const airborne = (distanceNm / cruiseKt) * 60;
  const total = Math.max(35, airborne + 34);
  return Math.round(total / 5) * 5;
}

/** Mirror of src/data/networks.ts cruiseAltitudeFor. */
function cruiseAltitudeFor(distanceNm, rangeNm, cruiseKt) {
  if (cruiseKt < 330) {
    if (distanceNm < 150) return 12000;
    if (distanceNm < 300) return 18000;
    return 24000;
  }
  let alt;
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

function gradeFor(overall) {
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

export function crosswindComponents(windDirection, windSpeedKt, runwayHeading) {
  if (windDirection === null || windDirection === undefined || windSpeedKt === null || windSpeedKt === undefined || runwayHeading === null || runwayHeading === undefined || !windSpeedKt) {
    return { crosswindKt: 0, headwindKt: 0 };
  }
  const angle = ((windDirection - runwayHeading) * Math.PI) / 180;
  const crosswindKt = Math.round(Math.abs(windSpeedKt * Math.sin(angle)) * 10) / 10;
  const headwindKt = Math.round(windSpeedKt * Math.cos(angle) * 10) / 10;
  return { crosswindKt, headwindKt };
}

function windPenaltyFor(context) {
  if (!context || !context.wind || context.wind.speedKt === null || context.wind.speedKt === undefined || context.runwayHeading === null || context.runwayHeading === undefined) {
    return { penalty: 0, summary: '' };
  }
  const { crosswindKt, headwindKt } = crosswindComponents(context.wind.direction, context.wind.speedKt, context.runwayHeading);
  let penalty = 0;
  const notes = [];
  const tailwind = Math.max(0, -headwindKt);
  if (tailwind > 5) {
    const extra = Math.min(15, Math.round((tailwind - 5) * 1.5));
    penalty += extra;
    notes.push(`Tailwind ${Math.round(tailwind)} kt (-${extra})`);
  }
  if (crosswindKt > 15) {
    const extra = Math.min(10, Math.round((crosswindKt - 15) * 0.5));
    penalty += extra;
    notes.push(`Crosswind ${Math.round(crosswindKt)} kt (-${extra})`);
  }
  const gustSpread = (context.wind.gustKt ?? context.wind.speedKt) - context.wind.speedKt;
  if (gustSpread > 10 && crosswindKt > 8) {
    penalty += 2;
    notes.push(`Gust spread ${Math.round(gustSpread)} kt (-2)`);
  }
  penalty = Math.min(20, penalty);
  return { penalty, summary: notes.join(' · ') };
}

function stabilityPenaltyFor(approach) {
  if (!approach) return { penalty: 0, summary: '' };
  let penalty = 0;
  const notes = [];
  if (!approach.gearDown) {
    penalty += 10;
    notes.push('Gear not down in the approach (-10)');
  }
  if (approach.flapsPercent < 50) {
    penalty += 5;
    notes.push('Flaps not set for landing (-5)');
  }
  if (approach.maxBankDeg > 15) {
    penalty += 5;
    notes.push(`Bank ${Math.round(approach.maxBankDeg)}° below 1,000 ft (-5)`);
  }
  if (!approach.landingLights) {
    penalty += 3;
    notes.push('Landing lights off (-3)');
  }
  if (approach.maxG > 1.35) {
    penalty += 4;
    notes.push(`Load ${approach.maxG.toFixed(1)} g (-4)`);
  }
  penalty = Math.min(20, penalty);
  return { penalty, summary: notes.join(' · ') };
}

export function gradeLanding(metrics, aircraft, context = null, approach = null, maxSimRate = 1) {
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

  const subscores = [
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
  const overall = Math.round(clamp(weighted - bouncePenalty - wind.penalty - stability.penalty - timeAccelPenalty, 0, 100));
  const { grade, label } = gradeFor(overall);

  const weakest = [...subscores].sort((a, b) => a.score - b.score)[0];
  let summary = 'A balanced arrival across every metric. Keep it consistent.';
  if (stability.penalty > 0) {
    summary = `Unstable approach: ${stability.summary}.`;
  } else if (bouncePenalty > 0) {
    summary = 'Bounces cost you points. Hold the flare and avoid taxiing back into the air.';
  } else if (wind.penalty > 0) {
    summary = `Conditions cost you points: ${wind.summary}.`;
  } else if (weakest && weakest.score < 85) {
    summary = `Focus next: ${weakest.label.toLowerCase()}. ${weakest.note}`;
  } else if (overall >= 93) {
    summary = 'Textbook arrival. Smooth, centred and on speed.';
  }

  const result = { overall, grade, label, subscores, bouncePenalty, summary };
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
    result.timeAccelMaxRate = Math.round(maxSimRate * 100) / 100;
  }
  return result;
}

export function computeComfort(metrics, aircraft, approach = null) {
  let score = 100;
  const notes = [];
  const fpm = Math.abs(metrics.fpm);
  if (fpm > 300) {
    const d = Math.min(18, Math.round((fpm - 300) / 60) * 3);
    score -= d;
    notes.push(`${Math.round(fpm)} fpm touchdown (-${d})`);
  } else if (fpm < 60) {
    score -= 3;
    notes.push('Very gentle touchdown, long float (-3)');
  }
  const speedDev = Math.abs(metrics.speed - metrics.vref);
  if (speedDev > 10) {
    score -= 5;
    notes.push(`Speed ${Math.round(speedDev)} kt off Vref (-5)`);
  }
  const rollRatio = metrics.rollFt / aircraft.landingRollRef;
  if (rollRatio > 1.25) {
    score -= 6;
    notes.push('Long landing roll (-6)');
  }
  if (metrics.bounces > 0) {
    const d = Math.min(20, metrics.bounces * 8);
    score -= d;
    notes.push(`${metrics.bounces} bounce${metrics.bounces === 1 ? '' : 's'} (-${d})`);
  }
  if (metrics.centerlineFt > 15) {
    score -= 4;
    notes.push('Well off the centerline (-4)');
  }
  if (approach) {
    if (approach.maxBankDeg > 10) {
      score -= Math.min(10, Math.round((approach.maxBankDeg - 10) / 3) * 2);
      notes.push(`Bank ${Math.round(approach.maxBankDeg)}° in the flare (-2 per 3°)`);
    }
    if (Math.abs(approach.maxG - 1) > 0.25) {
      score -= 6;
      notes.push(`Load ${approach.maxG.toFixed(1)} g (-6)`);
    }
  }
  score = Math.round(clamp(score, 0, 100));
  const label = score >= 95 ? 'Silk smooth' : score >= 85 ? 'Comfortable' : score >= 70 ? 'Noticeable' : 'Uncomfortable';
  if (notes.length === 0) notes.push('No discomfort reported in the cabin.');
  return { score, label, notes };
}

function validateLandingMetrics(metrics) {
  if (!Number.isFinite(metrics.fpm) || metrics.fpm <= 0 || metrics.fpm > 3000) return 'Touchdown rate must be between 1 and 3,000 fpm.';
  if (!Number.isFinite(metrics.speed) || metrics.speed < 60 || metrics.speed > 220) return 'Landing speed must be between 60 and 220 kt.';
  if (!Number.isFinite(metrics.vref) || metrics.vref < 60 || metrics.vref > 200) return 'Vref must be between 60 and 200 kt.';
  if (!Number.isFinite(metrics.centerlineFt) || metrics.centerlineFt < 0 || metrics.centerlineFt > 200) {
    return 'Centerline offset must be between 0 and 200 ft.';
  }
  if (!Number.isFinite(metrics.rollFt) || metrics.rollFt < 500 || metrics.rollFt > 12000) {
    return 'Landing roll must be between 500 and 12,000 ft.';
  }
  if (!Number.isFinite(metrics.touchdownZoneFt) || metrics.touchdownZoneFt < 0 || metrics.touchdownZoneFt > 10000) {
    return 'Touchdown zone distance must be between 0 and 10,000 ft.';
  }
  if (!Number.isInteger(metrics.bounces) || metrics.bounces < 0 || metrics.bounces > 5) {
    return 'Bounces must be a whole number between 0 and 5.';
  }
  return null;
}

// ───────────────────────────── Economy (mirror of src/lib/aviation.ts) ─────────────────────────────

export function landingBonusRate(overall) {
  if (overall >= 90) return 0.15;
  if (overall >= 80) return 0.08;
  if (overall >= 70) return 0.03;
  return 0;
}

export const REGIONAL_PATHWAY_BONUS = 0.2;

export function pathwayPayMultiplier(pilot) {
  return pilot?.startPath === 'regional' ? 1 + REGIONAL_PATHWAY_BONUS : 1;
}

export function computePay(route, airline, aircraft, rank, overall, pathwayMultiplier = 1) {
  const baseSector = aircraft.cargo ? 900 : 700;
  const perNm = aircraft.cargo ? 5.2 : 4.8;
  const raw = (baseSector + route.distanceNm * perNm * aircraft.payFactor) * airline.payMultiplier * rank.payMultiplier * pathwayMultiplier;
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

export function computeXp(route, overall) {
  const landingXp = Math.round(overall * 4);
  const butterBonus = overall >= 93 ? 150 : 0;
  return route.xpBase + landingXp + butterBonus;
}

export function perDiemFor(route, airline, aircraft) {
  const rate = airline.tier === 'regional' ? 65 : airline.tier === 'lcc' ? 85 : 110;
  const hours = route.blockMinutes / 60;
  return roundTo(rate * hours * (airline.cargo || aircraft.cargo ? 1.1 : 1), 5);
}

export function payloadBonusFor(basePay, payloadFactor) {
  if (payloadFactor === null || payloadFactor === undefined || !Number.isFinite(payloadFactor)) return 0;
  return roundTo(basePay * 0.08 * clamp(payloadFactor, 0, 1), 5);
}

export function vrefForPayload(aircraft, payloadFactor) {
  if (payloadFactor === null || payloadFactor === undefined || !Number.isFinite(payloadFactor)) return aircraft.vref;
  if (payloadFactor >= 0.85) return aircraft.vref + 3;
  if (payloadFactor <= 0.35) return aircraft.vref - 2;
  return aircraft.vref;
}

export function monthlySalaryFor(airline, rank, pathwayMultiplier = 1) {
  const base = airline.tier === 'regional' ? 2800 : airline.tier === 'lcc' ? 4200 : 6200;
  const cargo = airline.cargo ? 1.05 : 1;
  return roundTo(base * cargo * rank.payMultiplier * pathwayMultiplier, 100);
}

function tailPrefixFor(country) {
  return (country && TAIL_PREFIX[String(country).toUpperCase()]) || 'N';
}

// ───────────────────────────── Career validation helpers ─────────────────────────────

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function labelForLog(index, log) {
  const flight = typeof log?.flightNo === 'string' && log.flightNo.trim() ? `${log.flightNo.trim()} ` : '';
  const route = typeof log?.origin === 'string' && typeof log?.destination === 'string' ? `${log.origin} → ${log.destination}` : '';
  const detail = `${flight}${route}`.trim();
  return detail ? `Log ${index + 1} (${detail})` : `Log ${index + 1}`;
}

function signingBonusFor(airline, rankIndex) {
  const base = airline.tier === 'regional' ? 2500 : airline.tier === 'lcc' ? 7500 : 20000;
  const raw = base * (airline.cargo ? 1.15 : 1) + (rankIndex >= 4 ? 5000 : 0);
  return roundTo(raw, 500);
}

function descriptionTail(description, prefix) {
  return description.startsWith(prefix) ? description.slice(prefix.length).trim() : null;
}

function validateLedger(career, fail) {
  const { ledger } = career;
  if (!Array.isArray(ledger)) fail('Career ledger must be an array.');
  const seenIds = new Set();
  ledger.forEach((entry, index) => {
    const where = `Ledger entry ${index + 1}`;
    if (!entry || typeof entry !== 'object' || Array.isArray(entry)) fail(`${where} is invalid.`);
    if (!isNonEmptyString(entry.id)) fail(`${where} is missing its ID.`);
    if (seenIds.has(entry.id)) fail(`${where}: duplicate ledger ID.`);
    seenIds.add(entry.id);
    if (typeof entry.timestamp !== 'string' || !Number.isFinite(Date.parse(entry.timestamp))) fail(`${where} has an invalid timestamp.`);
    if (!LEDGER_TYPES.has(entry.type)) fail(`${where} has an unsupported type.`);
    if (!isNonEmptyString(entry.description)) fail(`${where} is missing its description.`);
    if (!isFiniteNumber(entry.amount)) fail(`${where} has an invalid amount.`);
  });

  const openings = ledger.filter((entry) => entry.type === 'opening');
  if (openings.length !== 1) {
    fail(openings.length === 0 ? 'Career ledger is missing its opening entry.' : 'Career ledger has more than one opening entry.');
  }
  const opening = openings[0];
  let demo = false;
  if (opening.description === 'Cadet training fund') {
    if (opening.amount !== CADET_FUNDS) fail('Cadet opening ledger amount was edited.');
  } else if (opening.description === 'Career opening balance') {
    demo = true;
    if (opening.amount !== DEMO_OPENING) fail('Career opening ledger amount was edited.');
  } else {
    const airlineName = descriptionTail(opening.description, 'First officer joining advance — ');
    if (airlineName === null || !AIRLINES_BY_NAME.has(airlineName)) fail('Career opening ledger entry is invalid.');
    if (opening.amount !== REGIONAL_ADVANCE) fail('First officer joining advance ledger amount was edited.');
  }

  const promotions = ledger.filter((entry) => entry.type === 'promotion');
  const salaryEntries = ledger.filter((entry) => entry.type === 'salary');
  if (salaryEntries.length > 1) {
    const times = salaryEntries.map((entry) => Date.parse(entry.timestamp)).sort((a, b) => a - b);
    for (let index = 1; index < times.length; index += 1) {
      if (times[index] - times[index - 1] < SALARY_INTERVAL_DAYS * 86400000 - 1000) {
        fail('Monthly salary was claimed more than once in 30 days.');
      }
    }
  }
  let signingCount = 0;
  let recurrentCount = 0;
  const trainingNames = [];
  for (const entry of ledger) {
    if (entry.type === 'recurrent') {
      if (entry.description !== 'Recurrent training — Line check') fail('Recurrent training ledger entry is invalid.');
      if (entry.amount !== -RECURRENT_COST) fail('Recurrent training ledger amount was edited.');
      recurrentCount += 1;
    } else if (entry.type === 'salary') {
      const name = descriptionTail(entry.description, 'Monthly salary — ');
      const airline = name ? AIRLINES_BY_NAME.get(name) : null;
      if (!airline) fail(`Ledger entry "${entry.description}" does not match an airline.`);
      const salaryTime = Date.parse(entry.timestamp);
      const promotionsAfter = promotions.filter((promotion) => Date.parse(promotion.timestamp) >= salaryTime).length;
      const rankIndex = career.pilot.rankIndex - promotionsAfter;
      const rank = RANKS[rankIndex];
      if (!rank) fail('Monthly salary rank history does not match the pilot.');
      const expectedSalary = monthlySalaryFor(airline, rank, pathwayPayMultiplier(career.pilot));
      if (entry.amount !== expectedSalary) fail(`Monthly salary amount for ${name} was edited.`);
    } else if (entry.type === 'training') {
      const name = descriptionTail(entry.description, 'Type rating — ');
      const rating = name ? RATINGS_BY_NAME.get(name) : null;
      if (!rating) fail(`Ledger entry "${entry.description}" does not match a type rating.`);
      if (entry.amount !== -rating.cost) fail(`Type rating ledger amount for ${name} was edited.`);
      trainingNames.push(name);
    } else if (entry.type === 'promotion') {
      const name = descriptionTail(entry.description, 'Promotion bonus — ');
      const rank = name ? RANKS_BY_NAME.get(name) : null;
      if (!rank) fail(`Ledger entry "${entry.description}" does not match a rank.`);
      if (entry.amount !== rank.promotionBonus) fail(`Promotion bonus ledger amount for ${name} was edited.`);
    } else if (entry.type === 'signing') {
      const name = descriptionTail(entry.description, 'Signing bonus — ');
      const airline = name ? AIRLINES_BY_NAME.get(name) : null;
      if (!airline) fail(`Ledger entry "${entry.description}" does not match an airline.`);
      const signingTime = Date.parse(entry.timestamp);
      const promotionsAfter = promotions.filter((promotion) => Date.parse(promotion.timestamp) >= signingTime).length;
      const rankIndex = career.pilot.rankIndex - promotionsAfter;
      const expectedBonus = RANKS[rankIndex] ? signingBonusFor(airline, rankIndex) : null;
      const demoLegacy = demo && airline.id === 'jetblue' && entry.amount === DEMO_SIGNING_BONUS;
      if (expectedBonus === null || (entry.amount !== expectedBonus && !demoLegacy)) {
        fail(`Signing bonus ledger amount for ${name} was edited.`);
      }
      signingCount += 1;
    }
  }

  return {
    opening,
    demo,
    signingCount,
    recurrentCount,
    trainingNames,
    promotions,
  };
}

/**
 * Recompute landing results for every PIREP, pay and XP for verified, manual
 * and legacy PIREPs, and check every ledger entry plus the pilot totals.
 * `fail` must throw a validation error.
 */
export function validateCareerEconomics(career, fail) {
  const { pilot, log } = career;
  if (!pilot || typeof pilot !== 'object') fail('Career pilot data is incomplete.');

  for (const key of ['hours', 'flights', 'priorHours', 'priorFlights', 'balance', 'xp', 'landingSum', 'landingCount', 'rankIndex']) {
    if (!isFiniteNumber(pilot[key])) fail(`Pilot ${key} is invalid.`);
  }
  if (!Number.isInteger(pilot.rankIndex) || pilot.rankIndex < 0 || pilot.rankIndex >= RANKS.length) fail('Pilot rank is invalid.');
  if (!Number.isInteger(pilot.flights) || pilot.flights < 0 || !Number.isInteger(pilot.priorFlights) || pilot.priorFlights < 0) {
    fail('Pilot flight totals are invalid.');
  }
  if (pilot.hours < 0 || pilot.priorHours < 0) fail('Pilot flight hours are invalid.');
  if (pilot.freeHours !== undefined && (!isFiniteNumber(pilot.freeHours) || pilot.freeHours < 0)) {
    fail('Pilot free flight hours are invalid.');
  }
  if (!Number.isInteger(pilot.landingCount) || pilot.landingCount < 0) fail('Pilot landing count is invalid.');
  if (pilot.landingSum < 0) fail('Pilot landing sum is invalid.');
  if (pilot.xp < 0) fail('Pilot XP is invalid.');
  // A balance may be negative after a review fee; the ledger total check below covers it.

  const { opening, demo, signingCount, recurrentCount, trainingNames, promotions } = validateLedger(career, fail);
  if (!Array.isArray(log)) fail('Career logbook must be an array.');

  const usedLedgerIds = new Set();

  log.forEach((entry, index) => {
    const label = labelForLog(index, entry);
    if (!entry || typeof entry !== 'object') fail(`${label}: logbook entry is invalid.`);
    for (const key of ['id', 'flightNo', 'routeId', 'airlineId', 'origin', 'destination', 'aircraftCode']) {
      if (!isNonEmptyString(entry[key])) fail(`${label}: ${key} is missing.`);
    }
    if (typeof entry.date !== 'string' || !Number.isFinite(Date.parse(entry.date))) fail(`${label}: date is invalid.`);
    for (const key of ['distanceNm', 'blockMinutes', 'cruiseAltFt']) {
      if (!isFiniteNumber(entry[key]) || entry[key] < 0) fail(`${label}: ${key} is invalid.`);
    }
    if (entry.blockMinutes <= 0) fail(`${label}: block time is invalid.`);
    if (!isFiniteNumber(entry.xpEarned) || !Number.isInteger(entry.xpEarned) || entry.xpEarned < 0) fail(`${label}: XP is invalid.`);
    if (
      !entry.landing ||
      typeof entry.landing !== 'object' ||
      !Number.isInteger(entry.landing.overall) ||
      entry.landing.overall < 0 ||
      entry.landing.overall > 100 ||
      !isNonEmptyString(entry.landing.grade)
    ) {
      fail(`${label}: landing result is invalid.`);
    }
    if (!entry.metrics || typeof entry.metrics !== 'object' || !METRIC_KEYS.every((key) => isFiniteNumber(entry.metrics[key]))) {
      fail(`${label}: landing metrics are incomplete.`);
    }
    if (!entry.pay || typeof entry.pay !== 'object') fail(`${label}: pay breakdown is missing.`);
    for (const key of ['basePay', 'landingBonusRate', 'landingBonus', 'reviewFee', 'total']) {
      if (!isFiniteNumber(entry.pay[key])) fail(`${label}: pay breakdown is invalid.`);
    }
    if (
      entry.pay.basePay < 0 ||
      entry.pay.landingBonusRate < 0 ||
      entry.pay.landingBonus < 0 ||
      entry.pay.reviewFee < 0 ||
      entry.pay.total !== entry.pay.basePay + entry.pay.landingBonus - entry.pay.reviewFee
    ) {
      fail(`${label}: pay breakdown is inconsistent.`);
    }

    const aircraft = AIRCRAFT[entry.aircraftCode];
    if (!aircraft) fail(`${label}: aircraft does not exist.`);
    if (entry.payloadFactor !== undefined) {
      if (!isFiniteNumber(entry.payloadFactor) || entry.payloadFactor < 0 || entry.payloadFactor > 1) {
        fail(`${label}: payload factor is invalid.`);
      }
    }
    const expectedVref = vrefForPayload(aircraft, entry.payloadFactor ?? null);
    if (!isFiniteNumber(entry.metrics.vref) || entry.metrics.vref !== expectedVref) {
      fail(`${label}: Vref does not match the aircraft${entry.payloadFactor !== undefined ? ' and load' : ''}.`);
    }
    const metricError = validateLandingMetrics(entry.metrics);
    if (metricError) fail(`${label}: ${metricError}`);

    const telemetry = entry.telemetry ?? null;
    const verified = telemetry !== null;
    if (verified && receiptPayloadVersion(telemetry.receipt) !== LEGACY_RECEIPT_VERSION) {
      if (typeof telemetry.aircraftTitle !== 'string' || !telemetry.aircraftTitle.trim()) {
        fail(`${label}: telemetry receipt is missing the aircraft title.`);
      }
      if (typeof telemetry.aircraftRatingId !== 'string' || !telemetry.aircraftRatingId.trim()) {
        fail(`${label}: telemetry receipt is missing the aircraft type rating.`);
      }
      const aircraftMatch = matchAircraftTitle(telemetry.aircraftTitle);
      if (!aircraftMatch) fail(`${label}: verified PIREP aircraft title is not recognized.`);
      if (aircraftMatch.ratingId !== telemetry.aircraftRatingId) {
        fail(`${label}: verified PIREP aircraft title does not match its type rating.`);
      }
      if (telemetry.aircraftRatingId !== aircraft.ratingId) {
        fail(`${label}: verified PIREP aircraft does not match the flight's type rating.`);
      }
    }
    let signedWind = null;
    if (verified && telemetry.wind !== undefined && telemetry.wind !== null) {
      const raw = telemetry.wind;
      if (
        typeof raw !== 'object' ||
        Array.isArray(raw) ||
        !isFiniteNumber(raw.direction) ||
        raw.direction < 0 ||
        raw.direction > 360 ||
        !isFiniteNumber(raw.speedKt) ||
        raw.speedKt < 0 ||
        raw.speedKt > 200 ||
        (raw.gustKt !== undefined && raw.gustKt !== null && (!isFiniteNumber(raw.gustKt) || raw.gustKt < 0 || raw.gustKt > 250))
      ) {
        fail(`${label}: telemetry wind data is invalid.`);
      }
      signedWind = {
        direction: raw.direction,
        speedKt: raw.speedKt,
        gustKt: raw.gustKt ?? null,
      };
    }
    let landingContext = null;
    if (entry.landingContext !== undefined && entry.landingContext !== null) {
      const context = entry.landingContext;
      if (typeof context !== 'object' || Array.isArray(context)) fail(`${label}: landing context is invalid.`);
      const runwayIdent = context.runwayIdent ?? null;
      const runwayHeading = context.runwayHeading ?? null;
      const runwayLengthFt = context.runwayLengthFt ?? null;
      if (runwayIdent !== null && !isNonEmptyString(runwayIdent)) fail(`${label}: runway ident is invalid.`);
      if (runwayHeading !== null && (!isFiniteNumber(runwayHeading) || runwayHeading < 0 || runwayHeading > 360)) {
        fail(`${label}: runway heading is invalid.`);
      }
      if (runwayLengthFt !== null && (!isFiniteNumber(runwayLengthFt) || runwayLengthFt <= 0)) {
        fail(`${label}: runway length is invalid.`);
      }
      let wind = null;
      if (context.wind !== null && context.wind !== undefined) {
        const raw = context.wind;
        if (typeof raw !== 'object' || Array.isArray(raw)) fail(`${label}: landing wind is invalid.`);
        const direction = raw.direction ?? null;
        const speedKt = raw.speedKt ?? null;
        const gustKt = raw.gustKt ?? null;
        if (direction !== null && (!isFiniteNumber(direction) || direction < 0 || direction > 360)) fail(`${label}: wind direction is invalid.`);
        if (speedKt !== null && (!isFiniteNumber(speedKt) || speedKt < 0 || speedKt > 200)) fail(`${label}: wind speed is invalid.`);
        if (gustKt !== null && (!isFiniteNumber(gustKt) || gustKt < 0 || gustKt > 250)) fail(`${label}: wind gust is invalid.`);
        wind = { direction, speedKt, gustKt };
      }
      if (verified) {
        if (!signedWind && wind) {
          fail(`${label}: landing wind is not signed in the telemetry receipt.`);
        }
        if (signedWind && (!wind || !isDeepStrictEqual(wind, signedWind))) {
          fail(`${label}: landing wind does not match the telemetry receipt.`);
        }
      }
      const category = context.flightCategory ?? null;
      if (category !== null && (typeof category !== 'string' || !FLIGHT_CATEGORIES.has(category))) {
        fail(`${label}: flight category is invalid.`);
      }
      const components = crosswindComponents(wind?.direction ?? null, wind?.speedKt ?? null, runwayHeading);
      if (context.crosswindKt !== components.crosswindKt || context.headwindKt !== components.headwindKt) {
        fail(`${label}: landing wind components were edited.`);
      }
      if (verified && telemetry.runway) {
        if (
          runwayIdent !== telemetry.runway.ident ||
          runwayHeading !== telemetry.runway.heading ||
          runwayLengthFt !== telemetry.runway.lengthFt
        ) {
          fail(`${label}: landing runway does not match the telemetry receipt.`);
        }
      }
      landingContext = {
        runwayIdent,
        runwayHeading,
        runwayLengthFt,
        wind,
        crosswindKt: components.crosswindKt,
        headwindKt: components.headwindKt,
        flightCategory: category,
      };
    }

    // Verified flights with signed wind must always be graded with that wind, even if the
    // landing context was removed from the PIREP. This makes deleting the context fail.
    if (verified && !landingContext && signedWind) {
      if (!telemetry.runway) fail(`${label}: telemetry receipt is missing the landing runway.`);
      const components = crosswindComponents(signedWind.direction, signedWind.speedKt, telemetry.runway.heading);
      landingContext = {
        runwayIdent: telemetry.runway.ident,
        runwayHeading: telemetry.runway.heading,
        runwayLengthFt: telemetry.runway.lengthFt,
        wind: signedWind,
        crosswindKt: components.crosswindKt,
        headwindKt: components.headwindKt,
        flightCategory: null,
      };
    }

    let approach = null;
    if (telemetry && telemetry.approach !== undefined && telemetry.approach !== null) {
      const raw = telemetry.approach;
      if (
        typeof raw !== 'object' ||
        Array.isArray(raw) ||
        typeof raw.stable !== 'boolean' ||
        typeof raw.gearDown !== 'boolean' ||
        typeof raw.landingLights !== 'boolean' ||
        !isFiniteNumber(raw.flapsPercent) ||
        !isFiniteNumber(raw.spoilersPercent) ||
        !isFiniteNumber(raw.maxBankDeg) ||
        !isFiniteNumber(raw.maxG)
      ) {
        fail(`${label}: approach data is invalid.`);
      }
      approach = {
        stable: raw.stable,
        gearDown: raw.gearDown,
        flapsPercent: raw.flapsPercent,
        spoilersPercent: raw.spoilersPercent,
        landingLights: raw.landingLights,
        maxBankDeg: raw.maxBankDeg,
        maxG: raw.maxG,
      };
    }

    let signedRealism = null;
    if (verified && telemetry.realism !== undefined && telemetry.realism !== null) {
      try {
        signedRealism = validateRealismSummary(telemetry.realism);
      } catch (error) {
        fail(`${label}: telemetry realism data is invalid (${error.message}).`);
      }
    }
    if (entry.realism !== undefined && entry.realism !== null) {
      if (!verified || !signedRealism) fail(`${label}: realism summary is not signed in the telemetry receipt.`);
      let realism;
      try {
        realism = validateRealismSummary(entry.realism);
      } catch (error) {
        fail(`${label}: realism summary is invalid (${error.message}).`);
      }
      if (!isDeepStrictEqual(realism, signedRealism)) fail(`${label}: realism summary does not match the telemetry receipt.`);
    } else if (signedRealism) {
      fail(`${label}: realism summary is missing from the PIREP.`);
    }

    const telemetryMaxSimRate = verified && isFiniteNumber(telemetry.maxSimRate) ? telemetry.maxSimRate : 1;
    const expectedLanding = gradeLanding(entry.metrics, aircraft, landingContext, approach, telemetryMaxSimRate);
    if (!isDeepStrictEqual(entry.landing, expectedLanding)) {
      fail(`${label}: landing grade was edited or does not match the landing metrics.`);
    }
    if (entry.comfort !== undefined) {
      const expectedComfort = computeComfort(entry.metrics, aircraft, approach);
      if (!isDeepStrictEqual(entry.comfort, expectedComfort)) {
        fail(`${label}: cabin comfort result was edited.`);
      }
    }

    // Manual PIREPs have no telemetry (or are marked unverified): base sector pay
    // only and capped XP. Legacy PIREPs from before telemetry have no telemetry
    // field and no unverified flag: they keep full pay and XP.
    const manual = !verified && (entry.telemetry === null || entry.unverified === true);
    if (entry.freeFlight !== undefined && typeof entry.freeFlight !== 'boolean') {
      fail(`${label}: free flight flag is invalid.`);
    }
    if (entry.freeFlightRule !== undefined && entry.freeFlightRule !== 2) {
      fail(`${label}: free flight aircraft rule is invalid.`);
    }
    const isFree = entry.freeFlight === true;

    const route = ROUTES[entry.routeId];
    if (!route) fail(`${label}: route does not exist.`);
    let diversion = null;
    if (entry.diversion !== undefined) {
      const raw = entry.diversion;
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail(`${label}: diversion data is invalid.`);
      if (!isNonEmptyString(raw.alternateIata) || !isNonEmptyString(raw.originalDestination)) {
        fail(`${label}: diversion route is incomplete.`);
      }
      if (raw.originalDestination !== route.destination) fail(`${label}: diversion does not start from the route destination.`);
      if (ALTERNATES[route.destination] !== raw.alternateIata) fail(`${label}: diversion airport is not the route alternate.`);
      if (entry.destination !== raw.alternateIata) fail(`${label}: diversion destination does not match the diversion data.`);
      if (verified && telemetry && telemetry.destination !== raw.alternateIata) {
        fail(`${label}: diversion destination does not match the telemetry receipt.`);
      }
      if (!isNonEmptyString(raw.divertedAt) || !Number.isFinite(Date.parse(raw.divertedAt))) fail(`${label}: diversion time is invalid.`);
      diversion = { alternateIata: raw.alternateIata, originalDestination: raw.originalDestination, divertedAt: raw.divertedAt };
    }
    if (isFree) {
      // Free flights may use any TurnAround aircraft with any airline route.
      for (const key of ['airlineId', 'origin', 'destination', 'flightNo', 'callsign', 'distanceNm']) {
        if (entry[key] !== route[key]) fail(`${label}: ${key} does not match the route.`);
      }
      if (entry.cargo !== aircraft.cargo) fail(`${label}: cargo type does not match the aircraft.`);
      if (entry.freeFlightRule === 2) {
        const routeAirline = AIRLINES[route.airlineId];
        if (!routeAirline || !Array.isArray(routeAirline.fleet) || !routeAirline.fleet.includes(entry.aircraftCode)) {
          fail(`${label}: free flight aircraft is not in the airline fleet.`);
        }
        if (route.distanceNm > aircraft.rangeNm * 1.02) {
          fail(`${label}: free flight aircraft range is too short for the route.`);
        }
      }
      const expectedBlock = blockMinutesFor(route.distanceNm, aircraft.cruiseKt);
      const expectedCruise = cruiseAltitudeFor(route.distanceNm, aircraft.rangeNm, aircraft.cruiseKt);
      if (entry.blockMinutes !== expectedBlock) fail(`${label}: block time does not match the chosen aircraft.`);
      if (entry.cruiseAltFt !== expectedCruise) fail(`${label}: cruise altitude does not match the chosen aircraft.`);
    } else {
      for (const key of ['airlineId', 'origin', 'destination', 'aircraftCode', 'flightNo', 'callsign', 'cargo', 'distanceNm', 'blockMinutes', 'cruiseAltFt']) {
        if (key === 'destination' && diversion) continue;
        if (entry[key] !== route[key]) fail(`${label}: ${key} does not match the route.`);
      }
    }
    if (!diversion && entry.destination !== route.destination) fail(`${label}: destination does not match the route.`);
    const airline = AIRLINES[route.airlineId];
    if (!airline) fail(`${label}: route airline data is missing.`);

    if (entry.tailNumber !== undefined) {
      if (typeof entry.tailNumber !== 'string' || !/^[A-Z0-9][A-Z0-9-]{3,9}$/.test(entry.tailNumber)) {
        fail(`${label}: tail number is invalid.`);
      }
      if (!entry.tailNumber.startsWith(tailPrefixFor(airline.country))) fail(`${label}: tail number does not match the airline country.`);
    }
    if (entry.approachType !== undefined && (typeof entry.approachType !== 'string' || !APPROACH_TYPES.has(entry.approachType))) {
      fail(`${label}: approach type is invalid.`);
    }
    if (entry.plannedDate !== undefined && entry.plannedDate !== null) {
      if (typeof entry.plannedDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(entry.plannedDate)) fail(`${label}: planned date is invalid.`);
      const parsedDate = Date.parse(`${entry.plannedDate}T00:00:00.000Z`);
      if (!Number.isFinite(parsedDate) || new Date(parsedDate).toISOString().slice(0, 10) !== entry.plannedDate) {
        fail(`${label}: planned date is invalid.`);
      }
    }
    if (entry.plannedDepartureLocal !== undefined && entry.plannedDepartureLocal !== null) {
      if (typeof entry.plannedDepartureLocal !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(entry.plannedDepartureLocal)) {
        fail(`${label}: planned departure time is invalid.`);
      }
    }
    if (entry.flightTimes !== undefined) {
      const raw = entry.flightTimes;
      if (!telemetry) fail(`${label}: flight times need telemetry verification.`);
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) fail(`${label}: flight times are invalid.`);
      for (const key of ['startedAt', 'takeoffAt', 'touchdownAt', 'rolloutAt']) {
        if (raw[key] !== telemetry[key]) fail(`${label}: flight ${key} does not match the telemetry receipt.`);
      }
      const airborne = Math.round(Math.max(0, (Date.parse(telemetry.touchdownAt) - Date.parse(telemetry.takeoffAt)) / 60000) * 10) / 10;
      const block = Math.round(Math.max(0, (Date.parse(telemetry.rolloutAt) - Date.parse(telemetry.startedAt)) / 60000) * 10) / 10;
      if (raw.airborneMinutes !== airborne || raw.blockMinutes !== block) {
        fail(`${label}: flight times do not match the telemetry receipt.`);
      }
    }

    const logTime = Date.parse(entry.date);
    const promotionsAfter = promotions.filter((promotion) => Date.parse(promotion.timestamp) >= logTime).length;
    const rankIndex = pilot.rankIndex - promotionsAfter;
    const rank = RANKS[rankIndex];
    if (!Number.isInteger(rankIndex) || !rank) fail(`${label}: rank history does not match the pilot.`);

    if (isFree) {
      // Free flights count for total time and the logbook only. They earn no pay or XP
      // and do not add a ledger entry.
      const zeroPay = { basePay: 0, landingBonusRate: 0, landingBonus: 0, reviewFee: 0, total: 0 };
      if (!isDeepStrictEqual(entry.pay, zeroPay)) fail(`${label}: free flights must not carry pay.`);
      if (entry.xpEarned !== 0) fail(`${label}: free flights must not carry XP.`);
      if (entry.perDiem !== undefined || entry.payloadBonus !== undefined) {
        fail(`${label}: free flights must not carry pay.`);
      }
      if (diversion) fail(`${label}: free flights cannot file a diversion.`);
    } else {
      let fullPay = computePay(route, airline, aircraft, rank, expectedLanding.overall, pathwayPayMultiplier(pilot));
      if (diversion) {
        fullPay = {
          ...fullPay,
          basePay: roundTo(fullPay.basePay * DIVERSION_PAY_FACTOR, 5),
          landingBonus: roundTo(fullPay.landingBonus * DIVERSION_PAY_FACTOR, 5),
        };
        fullPay.total = fullPay.basePay + fullPay.landingBonus - fullPay.reviewFee;
      }
      const expectedPay = manual
        ? { ...fullPay, landingBonusRate: 0, landingBonus: 0, total: fullPay.basePay - fullPay.reviewFee }
        : fullPay;
      if (!isDeepStrictEqual(entry.pay, expectedPay)) {
        fail(`${label}: pay breakdown was edited or does not match the route${manual ? '' : ' and landing'}.`);
      }
      const expectedXp = manual ? computeXp(route, 70) : computeXp(route, expectedLanding.overall);
      if (entry.xpEarned !== expectedXp) {
        fail(`${label}: XP was edited or does not match the route${manual ? '' : ' and landing'}.`);
      }

      const expectedPerDiem = perDiemFor(route, airline, aircraft);
      if (entry.perDiem !== undefined) {
        if (!isFiniteNumber(entry.perDiem) || entry.perDiem !== expectedPerDiem) {
          fail(`${label}: per diem was edited or does not match the route.`);
        }
      }
      const expectedPayloadBonus = payloadBonusFor(expectedPay.basePay, entry.payloadFactor ?? null);
      if (entry.payloadBonus !== undefined) {
        if (!isFiniteNumber(entry.payloadBonus) || entry.payloadBonus !== expectedPayloadBonus) {
          fail(`${label}: payload bonus was edited or does not match the load.`);
        }
      }

      // Match the sector pay and review fee ledger entries to this PIREP.
      const flightDescription = `${entry.flightNo} · ${entry.origin} → ${entry.destination} · Sector pay`;
      const flightMatches = career.ledger.filter(
        (ledgerEntry) =>
          ledgerEntry.type === 'flight' &&
          !usedLedgerIds.has(ledgerEntry.id) &&
          ledgerEntry.description === flightDescription &&
          ledgerEntry.timestamp === entry.date,
      );
      if (flightMatches.length !== 1) fail(`${label}: sector pay ledger entry is missing or duplicated.`);
      const flightEntry = flightMatches[0];
      const expectedSectorPay = entry.pay.basePay + entry.pay.landingBonus + (entry.perDiem ?? 0) + (entry.payloadBonus ?? 0);
      if (flightEntry.amount !== expectedSectorPay) {
        fail(`${label}: sector pay ledger amount was edited.`);
      }
      usedLedgerIds.add(flightEntry.id);

      if (entry.pay.reviewFee > 0) {
        const feeDescriptions = new Set([
          `Landing review — ${entry.flightNo} (unsatisfactory arrival)`,
          `Landing review — ${entry.flightNo}`,
        ]);
        const feeMatches = career.ledger.filter(
          (ledgerEntry) =>
            ledgerEntry.type === 'fee' &&
            !usedLedgerIds.has(ledgerEntry.id) &&
            feeDescriptions.has(ledgerEntry.description) &&
            ledgerEntry.timestamp === entry.date,
        );
        if (feeMatches.length !== 1) fail(`${label}: landing review fee ledger entry is missing or duplicated.`);
        if (feeMatches[0].amount !== -entry.pay.reviewFee) fail(`${label}: landing review fee ledger amount was edited.`);
        usedLedgerIds.add(feeMatches[0].id);
      }
    }
  });

  for (const entry of career.ledger) {
    if ((entry.type === 'flight' || entry.type === 'fee') && !usedLedgerIds.has(entry.id)) {
      fail(`Ledger entry "${entry.description}" does not match any PIREP.`);
    }
  }

  // Pilot totals must match the logbook and ledger.
  const ledgerTotal = career.ledger.reduce((sum, entry) => sum + entry.amount, 0);
  if (Math.abs(ledgerTotal - pilot.balance) > 1e-6) fail('Pilot balance does not match the ledger total.');

  const countedLogs = log.filter((entry) => !entry.freeFlight && entry.telemetry !== null && entry.unverified !== true);
  const landingCount = countedLogs.length;
  const landingSum = countedLogs.reduce((sum, entry) => sum + entry.landing.overall, 0);
  if (pilot.landingCount !== landingCount) fail('Pilot landing count does not match the logbook.');
  if (pilot.landingSum !== landingSum) fail('Pilot landing sum does not match the logbook.');

  const careerLogs = log.filter((entry) => entry.freeFlight !== true);
  if (pilot.flights !== pilot.priorFlights + careerLogs.length) fail('Pilot flight count does not match the logbook.');

  const loggedHours = log.reduce((sum, entry) => sum + entry.blockMinutes / 60, 0);
  const oneShotHours = Math.round((pilot.priorHours + loggedHours) * 100) / 100;
  const chronological = [...log].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  let sequentialHours = pilot.priorHours;
  for (const entry of chronological) {
    sequentialHours = Math.round((sequentialHours + entry.blockMinutes / 60) * 100) / 100;
  }
  if (Math.abs(pilot.hours - oneShotHours) > 0.02 && Math.abs(pilot.hours - sequentialHours) > 0.02) {
    fail('Pilot flight hours do not match the logbook.');
  }

  const freeLogs = log.filter((entry) => entry.freeFlight === true);
  if (freeLogs.length > 0 || pilot.freeHours !== undefined) {
    if (!isFiniteNumber(pilot.freeHours) || pilot.freeHours < 0) fail('Pilot free flight hours are invalid.');
    const freeOneShot = Math.round(freeLogs.reduce((sum, entry) => sum + entry.blockMinutes / 60, 0) * 100) / 100;
    const freeChronological = [...freeLogs].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
    let freeSequential = 0;
    for (const entry of freeChronological) {
      freeSequential = Math.round((freeSequential + entry.blockMinutes / 60) * 100) / 100;
    }
    if (Math.abs(pilot.freeHours - freeOneShot) > 0.02 && Math.abs(pilot.freeHours - freeSequential) > 0.02) {
      fail('Pilot free flight hours do not match the logbook.');
    }
  }

  const loggedXp = log.reduce((sum, entry) => sum + entry.xpEarned, 0);
  let baseXp;
  let trainingXp;
  let signingXp;
  if (demo) {
    baseXp = 32000;
    const extraTraining = trainingNames.filter((name) => !DEMO_SEED_RATINGS.has(name)).length;
    trainingXp = extraTraining * 400;
    signingXp = Math.max(0, signingCount - 1) * 500;
  } else {
    baseXp = opening.description.startsWith('First officer joining advance — ') ? 4200 : 0;
    trainingXp = trainingNames.length * 400;
    signingXp = signingCount * 500;
  }
  const expectedXp = baseXp + trainingXp + signingXp + recurrentCount * RECURRENT_XP + loggedXp;
  if (pilot.xp !== expectedXp) fail('Pilot XP does not match the logbook and ledger.');
}

export default {
  CAREER_DATA,
  RANKS,
  crosswindComponents,
  gradeLanding,
  computeComfort,
  computePay,
  computeXp,
  perDiemFor,
  payloadBonusFor,
  vrefForPayload,
  monthlySalaryFor,
  validateCareerEconomics,
};
