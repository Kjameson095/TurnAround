// Whole-flight realism tracking. Mirrors the live checks in src/lib/live-flight.ts
// and turns the per-phase results into a signed summary for the PIREP.

const EARTH_RADIUS_NM = 3440.065;
const NEAR_ORIGIN_NM = 8;
const APPROACH_RANGE_NM = 12;
const APPROACH_CLOSE_NM = 25;
const APPROACH_AGL_FT = 5000;
const TEN_THOUSAND_FT = 10000;
const MOVING_GROUND_KT = 3;
const MAX_SAMPLE_GAP_MS = 5000;
export const TAXI_SPEED_LIMIT_KT = 30;

export const REALISM_CHECK_LABELS = {
  'landing-lights': 'Landing lights',
  'taxi-lights': 'Taxi lights',
  strobes: 'Strobe lights',
  beacon: 'Beacon light',
  'nav-lights': 'Nav lights',
  'taxi-speed': 'Taxi speed',
  gear: 'Landing gear',
};

export const REALISM_CHECK_IDS = Object.keys(REALISM_CHECK_LABELS);

const toRad = (deg) => (deg * Math.PI) / 180;

function distanceNm(lat1, lon1, lat2, lon2) {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_NM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Current flight phase from a sample. Keep this in step with liveFlightStatus in src/lib/live-flight.ts. */
export function realismPhase({
  live,
  sessionState,
  takeoffAtMs = null,
  originAirport = null,
  destinationAirport = null,
  nowMs,
}) {
  if (!live) return null;
  const originDistance = originAirport ? distanceNm(live.lat, live.lon, originAirport.lat, originAirport.lon) : null;
  const destinationDistance = destinationAirport
    ? distanceNm(live.lat, live.lon, destinationAirport.lat, destinationAirport.lon)
    : null;

  if (live.onGround) {
    if (sessionState === 'waiting') return live.gsKt >= MOVING_GROUND_KT ? 'taxi' : 'preflight';
    if (sessionState === 'rollout' || sessionState === 'airborne') {
      return live.gsKt > TAXI_SPEED_LIMIT_KT ? 'rollout' : 'taxi-in';
    }
    if (sessionState === 'complete') return live.gsKt >= MOVING_GROUND_KT ? 'taxi-in' : 'parked';
    return live.gsKt >= MOVING_GROUND_KT ? 'taxi' : 'parked';
  }

  const sinceTakeoffMs = Number.isFinite(takeoffAtMs) ? nowMs - takeoffAtMs : null;
  const nearOrigin = originDistance !== null && originDistance <= NEAR_ORIGIN_NM;
  const approaching =
    destinationDistance !== null &&
    (destinationDistance <= APPROACH_RANGE_NM ||
      (destinationDistance <= APPROACH_CLOSE_NM && live.aglFt <= APPROACH_AGL_FT));
  if (
    (sinceTakeoffMs !== null && sinceTakeoffMs >= 0 && sinceTakeoffMs < 90000) ||
    (nearOrigin && live.aglFt <= 3000 && live.vsFpm >= 0)
  ) {
    return 'takeoff';
  }
  if (approaching) return 'approach';
  if (live.vsFpm > 200) return 'climb';
  if (live.vsFpm < -200) return 'descent';
  return 'cruise';
}

/** Live realism check results. Keep this in step with realismChecks in src/lib/live-flight.ts. */
export function realismChecksFor(live, phase) {
  const checks = [];
  const airborne = !live.onGround;
  const belowTenThousand = airborne && live.aglFt < TEN_THOUSAND_FT;
  const takeoffOrLanding = phase === 'takeoff' || phase === 'approach' || phase === 'rollout';
  const taxiing = phase === 'taxi' || phase === 'taxi-in';
  const parked = phase === 'preflight' || phase === 'parked';

  let landingTone = 'neutral';
  if (takeoffOrLanding || belowTenThousand) landingTone = live.landingLights ? 'good' : 'warn';
  else if (!airborne && !taxiing) landingTone = live.landingLights ? 'warn' : 'neutral';
  checks.push({ id: 'landing-lights', label: REALISM_CHECK_LABELS['landing-lights'], tone: landingTone });

  const taxiTone = taxiing ? (live.taxiLights ? 'good' : 'warn') : 'neutral';
  checks.push({ id: 'taxi-lights', label: REALISM_CHECK_LABELS['taxi-lights'], tone: taxiTone });

  let strobeTone = live.strobeLights ? 'warn' : 'good';
  if (parked) strobeTone = live.strobeLights ? 'warn' : 'neutral';
  else if (!taxiing) strobeTone = live.strobeLights ? 'good' : 'warn';
  checks.push({ id: 'strobes', label: REALISM_CHECK_LABELS.strobes, tone: strobeTone });

  const beaconTone = parked ? 'neutral' : live.beaconLights ? 'good' : 'warn';
  checks.push({ id: 'beacon', label: REALISM_CHECK_LABELS.beacon, tone: beaconTone });

  const navTone = live.navLights ? 'good' : parked ? 'neutral' : 'warn';
  checks.push({ id: 'nav-lights', label: REALISM_CHECK_LABELS['nav-lights'], tone: navTone });

  let speedTone = 'neutral';
  if (taxiing) speedTone = live.gsKt > TAXI_SPEED_LIMIT_KT ? 'warn' : 'good';
  checks.push({ id: 'taxi-speed', label: REALISM_CHECK_LABELS['taxi-speed'], tone: speedTone });

  let gearTone = live.gearDown ? 'warn' : 'good';
  if (phase === 'approach' || live.onGround) gearTone = live.gearDown ? 'good' : 'warn';
  else if (phase === 'takeoff' || phase === 'descent') gearTone = 'neutral';
  checks.push({ id: 'gear', label: REALISM_CHECK_LABELS.gear, tone: gearTone });

  return checks;
}

export function newRealismAccumulator() {
  return { lastT: null, checks: {} };
}

/** Add one sample to the running totals. Only applicable (good or warn) checks count. */
export function accumulateRealism(accumulator, checks, sampleT) {
  if (!accumulator || !Array.isArray(checks)) return;
  let deltaMs = 0;
  if (Number.isFinite(sampleT)) {
    if (accumulator.lastT !== null && sampleT > accumulator.lastT) {
      deltaMs = Math.min(sampleT - accumulator.lastT, MAX_SAMPLE_GAP_MS);
    }
    accumulator.lastT = sampleT;
  }
  if (deltaMs <= 0) return;
  for (const check of checks) {
    if (!check || (check.tone !== 'good' && check.tone !== 'warn')) continue;
    const entry = accumulator.checks[check.id] || (accumulator.checks[check.id] = { trackedMs: 0, flaggedMs: 0 });
    entry.trackedMs += deltaMs;
    if (check.tone === 'warn') entry.flaggedMs += deltaMs;
  }
}

export function realismLabel(score) {
  if (score >= 90) return 'Exemplary';
  if (score >= 80) return 'Good';
  if (score >= 65) return 'Fair';
  return 'Needs work';
}

export function finaliseRealism(accumulator) {
  const checks = [];
  let totalTracked = 0;
  let totalFlagged = 0;
  const source = accumulator?.checks || {};
  for (const id of REALISM_CHECK_IDS) {
    const entry = source[id];
    if (!entry || entry.trackedMs <= 0) continue;
    const trackedSeconds = Math.round(entry.trackedMs / 1000);
    if (trackedSeconds <= 0) continue;
    const flaggedSeconds = Math.min(trackedSeconds, Math.round(entry.flaggedMs / 1000));
    const score = Math.round(((trackedSeconds - flaggedSeconds) / trackedSeconds) * 100);
    checks.push({ id, label: REALISM_CHECK_LABELS[id], score, trackedSeconds, flaggedSeconds });
    totalTracked += trackedSeconds;
    totalFlagged += flaggedSeconds;
  }
  const score = totalTracked > 0 ? Math.round(((totalTracked - totalFlagged) / totalTracked) * 100) : 100;
  return { score, label: realismLabel(score), checks };
}

/** Validate and normalise a realism summary. Throws when the data is edited or inconsistent. */
export function validateRealismSummary(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
    throw new Error('Realism summary is invalid.');
  }
  if (!Number.isInteger(raw.score) || raw.score < 0 || raw.score > 100) {
    throw new Error('Realism score is invalid.');
  }
  if (typeof raw.label !== 'string' || raw.label !== realismLabel(raw.score)) {
    throw new Error('Realism label does not match the score.');
  }
  if (!Array.isArray(raw.checks) || raw.checks.length > REALISM_CHECK_IDS.length) {
    throw new Error('Realism checks are invalid.');
  }
  const checks = [];
  let lastIndex = -1;
  let totalTracked = 0;
  let totalFlagged = 0;
  for (const rawCheck of raw.checks) {
    if (!rawCheck || typeof rawCheck !== 'object' || Array.isArray(rawCheck)) {
      throw new Error('Realism check entry is invalid.');
    }
    const id = rawCheck.id;
    if (typeof id !== 'string' || !Object.prototype.hasOwnProperty.call(REALISM_CHECK_LABELS, id)) {
      throw new Error('Realism check ID is invalid.');
    }
    const order = REALISM_CHECK_IDS.indexOf(id);
    if (order <= lastIndex) throw new Error('Realism checks are out of order or duplicated.');
    lastIndex = order;
    const label = REALISM_CHECK_LABELS[id];
    if (rawCheck.label !== label) throw new Error('Realism check label is invalid.');
    const trackedSeconds = rawCheck.trackedSeconds;
    const flaggedSeconds = rawCheck.flaggedSeconds;
    if (!Number.isInteger(trackedSeconds) || trackedSeconds <= 0) {
      throw new Error('Realism check tracked time is invalid.');
    }
    if (!Number.isInteger(flaggedSeconds) || flaggedSeconds < 0 || flaggedSeconds > trackedSeconds) {
      throw new Error('Realism check flagged time is invalid.');
    }
    const score = Math.round(((trackedSeconds - flaggedSeconds) / trackedSeconds) * 100);
    if (rawCheck.score !== score) throw new Error('Realism check score does not match its times.');
    checks.push({ id, label, score, trackedSeconds, flaggedSeconds });
    totalTracked += trackedSeconds;
    totalFlagged += flaggedSeconds;
  }
  const expectedScore = totalTracked > 0 ? Math.round(((totalTracked - totalFlagged) / totalTracked) * 100) : 100;
  if (raw.score !== expectedScore) throw new Error('Realism score does not match the checks.');
  return { score: raw.score, label: raw.label, checks };
}
