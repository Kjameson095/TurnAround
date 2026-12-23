// Server-side recomputation of verified PIREP results and career totals.
// The local server never trusts stored landing, pay, XP, pilot totals or
// ledger amounts for verified flights: it recomputes them from the signed
// landing metrics, the career data snapshot and the ledger history.
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { fileURLToPath } from 'node:url';
import { METRIC_KEYS } from './receipts.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, 'career-data.json');

export const CAREER_DATA = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
export const RANKS = CAREER_DATA.ranks;
const AIRCRAFT = CAREER_DATA.aircraft;
const AIRLINES = CAREER_DATA.airlines;
const RATINGS = CAREER_DATA.ratings;
const ROUTES = CAREER_DATA.routes;

const RATINGS_BY_NAME = new Map(RATINGS.map((rating) => [rating.name, rating]));
const RANKS_BY_NAME = new Map(RANKS.map((rank) => [rank.name, rank]));
const AIRLINES_BY_NAME = new Map(Object.values(AIRLINES).map((airline) => [airline.name, airline]));

const CADET_FUNDS = 42000;
const REGIONAL_ADVANCE = 7500;
const DEMO_OPENING = 30000;
const DEMO_SIGNING_BONUS = 22000;
const DEMO_SEED_RATINGS = new Set(['Airbus A320 family', 'Boeing 787', 'Boeing 777']);
const LEDGER_TYPES = new Set(['opening', 'flight', 'training', 'signing', 'promotion', 'fee']);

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

export function gradeLanding(metrics, aircraft) {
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

export function computePay(route, airline, aircraft, rank, overall) {
  const baseSector = aircraft.cargo ? 900 : 700;
  const perNm = aircraft.cargo ? 5.2 : 4.8;
  const raw = (baseSector + route.distanceNm * perNm * aircraft.payFactor) * airline.payMultiplier * rank.payMultiplier;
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
  let signingCount = 0;
  const trainingNames = [];
  for (const entry of ledger) {
    if (entry.type === 'training') {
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
    trainingNames,
    promotions,
  };
}

/**
 * Recompute landing results, pay and XP for verified PIREPs, and check every
 * ledger entry plus the pilot totals. `fail` must throw a validation error.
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
  if (!Number.isInteger(pilot.landingCount) || pilot.landingCount < 0) fail('Pilot landing count is invalid.');
  if (pilot.landingSum < 0) fail('Pilot landing sum is invalid.');
  if (pilot.xp < 0) fail('Pilot XP is invalid.');
  // A balance may be negative after a review fee; the ledger total check below covers it.

  const { opening, demo, signingCount, trainingNames, promotions } = validateLedger(career, fail);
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
    if (!isFiniteNumber(entry.metrics.vref) || entry.metrics.vref !== aircraft.vref) {
      fail(`${label}: Vref does not match the aircraft.`);
    }
    const metricError = validateLandingMetrics(entry.metrics);
    if (metricError) fail(`${label}: ${metricError}`);
    const expectedLanding = gradeLanding(entry.metrics, aircraft);
    if (!isDeepStrictEqual(entry.landing, expectedLanding)) {
      fail(`${label}: landing grade was edited or does not match the landing metrics.`);
    }

    const verified = entry.telemetry !== null && entry.telemetry !== undefined;
    if (verified) {
      const route = ROUTES[entry.routeId];
      if (!route) fail(`${label}: route does not exist.`);
      for (const key of ['airlineId', 'origin', 'destination', 'aircraftCode', 'flightNo', 'callsign', 'cargo', 'distanceNm', 'blockMinutes', 'cruiseAltFt']) {
        if (entry[key] !== route[key]) fail(`${label}: ${key} does not match the route.`);
      }
      const airline = AIRLINES[route.airlineId];
      if (!airline) fail(`${label}: route airline data is missing.`);

      const logTime = Date.parse(entry.date);
      const promotionsAfter = promotions.filter((promotion) => Date.parse(promotion.timestamp) >= logTime).length;
      const rankIndex = pilot.rankIndex - promotionsAfter;
      const rank = RANKS[rankIndex];
      if (!Number.isInteger(rankIndex) || !rank) fail(`${label}: rank history does not match the pilot.`);

      const expectedPay = computePay(route, airline, aircraft, rank, expectedLanding.overall);
      if (!isDeepStrictEqual(entry.pay, expectedPay)) {
        fail(`${label}: pay breakdown was edited or does not match the route and landing.`);
      }
      const expectedXp = computeXp(route, expectedLanding.overall);
      if (entry.xpEarned !== expectedXp) fail(`${label}: XP was edited or does not match the route and landing.`);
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
    if (flightEntry.amount !== entry.pay.basePay + entry.pay.landingBonus) {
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
  });

  for (const entry of career.ledger) {
    if ((entry.type === 'flight' || entry.type === 'fee') && !usedLedgerIds.has(entry.id)) {
      fail(`Ledger entry "${entry.description}" does not match any PIREP.`);
    }
  }

  // Pilot totals must match the logbook and ledger.
  const ledgerTotal = career.ledger.reduce((sum, entry) => sum + entry.amount, 0);
  if (Math.abs(ledgerTotal - pilot.balance) > 1e-6) fail('Pilot balance does not match the ledger total.');

  const countedLogs = log.filter((entry) => entry.telemetry !== null && entry.unverified !== true);
  const landingCount = countedLogs.length;
  const landingSum = countedLogs.reduce((sum, entry) => sum + entry.landing.overall, 0);
  if (pilot.landingCount !== landingCount) fail('Pilot landing count does not match the logbook.');
  if (pilot.landingSum !== landingSum) fail('Pilot landing sum does not match the logbook.');

  if (pilot.flights !== pilot.priorFlights + log.length) fail('Pilot flight count does not match the logbook.');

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
  const expectedXp = baseXp + trainingXp + signingXp + loggedXp;
  if (pilot.xp !== expectedXp) fail('Pilot XP does not match the logbook and ledger.');
}

export default { CAREER_DATA, RANKS, gradeLanding, computePay, computeXp, validateCareerEconomics };
