// Checks for automatic PIREP import: flight tracker state machine, runway geometry,
// anti-cheat rejection paths and the SimConnect manager (with a mocked SimConnect handle).
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { EventEmitter } from 'node:events';
import assert from 'node:assert/strict';
import { FILING_TOKEN_TTL_MS, FlightTracker, haversineNm, matchRunway, offsetFromThreshold } from '../server/flight-tracker.mjs';
import { TelemetryManager } from '../server/telemetry.mjs';
import { ReceiptAuthority } from '../server/receipts.mjs';
import { accumulateRealism, finaliseRealism, newRealismAccumulator } from '../server/realism.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const data = JSON.parse(fs.readFileSync(path.join(root, 'server', 'telemetry-data.json'), 'utf8'));
const airports = data.airports;
const NM_TO_FT = 6076.12;
const toRad = (deg) => (deg * Math.PI) / 180;

function fakeSimConnectHandle() {
  const handle = new EventEmitter();
  handle.definitions = [];
  handle.requests = [];
  handle.mappedEvents = [];
  handle.transmittedEvents = [];
  handle.subscribedEvents = [];
  handle.closed = false;
  handle.addToDataDefinition = (...args) => handle.definitions.push(args);
  handle.requestDataOnSimObject = (...args) => handle.requests.push(args);
  handle.mapClientEventToSimEvent = (...args) => handle.mappedEvents.push(args);
  handle.transmitClientEvent = (...args) => handle.transmittedEvents.push(args);
  handle.subscribeToSystemEvent = (...args) => handle.subscribedEvents.push(args);
  handle.close = () => {
    handle.closed = true;
    handle.emit('close');
  };
  return handle;
}

function emitSimObjectData(handle, sample, zulu = { year: 0, month: 0, day: 0, seconds: 0 }, title = 'FlyByWire A32NX', titleBytes = 256) {
  const floats = [
    sample.lat,
    sample.lon,
    sample.aglFt,
    sample.iasKt,
    sample.gsKt,
    sample.vsFpm,
    sample.heading,
    sample.tdNormalVelocityFps,
    sample.lat * (Math.PI / 180),
    sample.lon * (Math.PI / 180),
    sample.heading,
    sample.bankDeg ?? 0,
    sample.gForce ?? 1,
    sample.flapsPercent ?? 100,
    sample.spoilersPercent ?? 0,
    sample.windDirection ?? 0,
    sample.windSpeedKt ?? 0,
    zulu.seconds,
    -(sample.pitchDeg ?? 0),
    sample.velocityXFps ?? 0,
    sample.velocityZFps ?? 0,
    sample.accelYFps2 ?? 0,
    sample.weightKg ?? 50000,
    sample.flapsIndex ?? 3,
    sample.flapsPositions ?? 5,
    sample.slew ? 1 : 0,
    sample.simRate ?? 1,
    sample.simTime ?? sample.t / 1000,
    sample.gearExtPct === undefined ? (sample.gearDown === false ? 0 : 100) : sample.gearExtPct,
  ];
  const ints = [
    sample.onGround ? 1 : 0,
    sample.gearDown === undefined ? 1 : sample.gearDown ? 1 : 0,
    sample.landingLights === undefined ? 1 : sample.landingLights ? 1 : 0,
    sample.taxiLights === undefined ? 0 : sample.taxiLights ? 1 : 0,
    sample.strobeLights === undefined ? 0 : sample.strobeLights ? 1 : 0,
    sample.beaconLights === undefined ? 0 : sample.beaconLights ? 1 : 0,
    sample.navLights === undefined ? 0 : sample.navLights ? 1 : 0,
    zulu.year,
    zulu.month,
    zulu.day,
  ];
  let fi = 0;
  let ii = 0;
  const buffer = {
    readFloat64: () => floats[fi++],
    readInt32: () => ints[ii++],
    readString256: () => {
      if (titleBytes < 256) throw new RangeError('Illegal offset: short title');
      return title;
    },
    readString: (length) => String(title).slice(0, length),
    remaining: () => titleBytes,
  };
  handle.emit('simObjectData', { requestID: 2, data: buffer });
}

function emitAtcModelData(handle, atcModel, modelBytes = 256) {
  const buffer = {
    readString256: () => {
      if (modelBytes < 256) throw new RangeError('Illegal offset: short ATC model');
      return atcModel;
    },
    readString: (length) => String(atcModel).slice(0, length),
    remaining: () => modelBytes,
  };
  handle.emit('simObjectData', { requestID: 4, data: buffer });
}

let checks = 0;
function ok(condition, message) {
  assert.ok(condition, message);
  checks += 1;
  console.log(`  ok  ${message}`);
}
function eq(actual, expected, message) {
  assert.equal(actual, expected, `${message} (got ${actual}, expected ${expected})`);
  checks += 1;
  console.log(`  ok  ${message}`);
}
function near(actual, expected, tolerance, message) {
  assert.ok(Math.abs(actual - expected) <= tolerance, `${message} (got ${actual}, expected ${expected} ± ${tolerance})`);
  checks += 1;
  console.log(`  ok  ${message}`);
}

function destinationPoint(lat, lon, bearingDeg, distanceNm) {
  const angular = distanceNm / 3440.065;
  const bearing = toRad(bearingDeg);
  const lat1 = toRad(lat);
  const lon1 = toRad(lon);
  const lat2 = Math.asin(Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(bearing));
  const lon2 =
    lon1 +
    Math.atan2(Math.sin(bearing) * Math.sin(angular) * Math.cos(lat1), Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2));
  return { lat: (lat2 * 180) / Math.PI, lon: ((((lon2 * 180) / Math.PI + 540) % 360) - 180) };
}

/** Point at alongFt from the runway threshold along the landing heading, lateralFt right of centerline. */
function pointOnRunway(end, alongFt, lateralFt) {
  const alongNm = alongFt / NM_TO_FT;
  const lateralNm = lateralFt / NM_TO_FT;
  const heading = toRad(end.heading);
  const northNm = alongNm * Math.cos(heading) - lateralNm * Math.sin(heading);
  const eastNm = alongNm * Math.sin(heading) + lateralNm * Math.cos(heading);
  return {
    lat: end.thresholdLat + northNm / 60,
    lon: end.thresholdLon + eastNm / (60 * Math.cos(toRad(end.thresholdLat))),
  };
}

const SIGN = { lat: 0, lon: 0 };

function buildFlight({
  origin = 'LHR',
  destination = 'CDG',
  endIndex = 0,
  alongFt = 1200,
  lateralFt = 8,
  fpm = 135,
  speed = 140,
  bounces = 0,
  bounceFpm = null,
  takeoffAway = false,
  skipOriginGround = false,
  wrongLanding = false,
  jumpNm = 0,
  startOffsetNm = 0,
  timeScale = 1,
  customAirports = null,
  windDirection = 280,
  windSpeedKt = 8,
  aircraftTitle = 'FlyByWire A32NX',
  aircraftAtcModel = null,
} = {}) {
  const map = customAirports || airports;
  const originAp = map[origin];
  const destAp = map[destination];
  const originRunways = originAp.runways || [];
  const originEnd = originRunways[0]?.ends?.[0] || { thresholdLat: originAp.lat, thresholdLon: originAp.lon, heading: 90 };
  const landingAp = wrongLanding ? originAp : destAp;
  const landingRunways = landingAp.runways || [];
  const landRunway = landingRunways.find((runway) => runway.lengthFt >= 6000) || landingRunways[0];
  const landEnd = landRunway.ends[endIndex % landRunway.ends.length];
  const tdPoint = pointOnRunway(landEnd, alongFt, lateralFt);
  const samples = [];
  let t = Date.parse('2026-12-23T12:00:00Z');
  const push = (dtSeconds, sample) => {
    samples.push({ aircraftTitle, aircraftAtcModel, simRate: timeScale, t, ...sample });
    t += (dtSeconds * 1000) / timeScale;
  };

  let takeoffPoint = { lat: originAp.lat, lon: originAp.lon };
  if (!skipOriginGround) {
    if (takeoffAway) {
      const remote = destinationPoint(originAp.lat, originAp.lon, 0, 40);
      takeoffPoint = remote;
      push(1, { ...remote, aglFt: 0, iasKt: 0, gsKt: 10, vsFpm: 0, heading: 180, onGround: true, tdNormalVelocityFps: -1.2 });
      push(1, { ...remote, aglFt: 0, iasKt: 0, gsKt: 50, vsFpm: 0, heading: 180, onGround: true });
      push(1, { ...destinationPoint(remote.lat, remote.lon, 180, 0.3), aglFt: 80, iasKt: 140, gsKt: 145, vsFpm: 1600, heading: 180, onGround: false });
    } else {
      for (let i = 0; i < 3; i += 1) {
        push(1, {
          lat: originAp.lat,
          lon: originAp.lon,
          aglFt: 0,
          iasKt: 0,
          gsKt: i === 2 ? 60 : 5,
          vsFpm: 0,
          heading: originEnd.heading,
          onGround: true,
          tdNormalVelocityFps: -1.2,
        });
      }
      const lift = pointOnRunway(originEnd, 3000, 0);
      takeoffPoint = lift;
      push(1, {
        lat: lift.lat,
        lon: lift.lon,
        aglFt: 30,
        iasKt: 150,
        gsKt: 155,
        vsFpm: 1600,
        heading: originEnd.heading,
        onGround: false,
      });
    }
  }

  const approachStart = pointOnRunway(landEnd, -8 * NM_TO_FT, 0);
  const legNm = haversineNm(takeoffPoint.lat, takeoffPoint.lon, approachStart.lat, approachStart.lon);
  const effectiveLegNm = Math.max(0.5, legNm - startOffsetNm);
  const cruiseSamples = Math.max(skipOriginGround ? 6 : 8, Math.ceil(effectiveLegNm / 4));
  for (let i = 1; i <= cruiseSamples; i += 1) {
    const f = Math.min(1, (startOffsetNm + (effectiveLegNm * i) / cruiseSamples) / legNm);
    let lat = takeoffPoint.lat + (approachStart.lat - takeoffPoint.lat) * f;
    let lon = takeoffPoint.lon + (approachStart.lon - takeoffPoint.lon) * f;
    if (jumpNm && i === Math.floor(cruiseSamples / 2)) {
      const shifted = destinationPoint(lat, lon, 0, jumpNm);
      lat = shifted.lat;
      lon = shifted.lon;
    }
    if (skipOriginGround && i === 1) {
      push(2, { lat, lon, aglFt: 5000, iasKt: 260, gsKt: 430, vsFpm: 0, heading: 90, onGround: false });
      continue;
    }
    const aglFt = i === cruiseSamples ? 2500 : Math.min(30000, 30 + i * 900);
    const vsFpm = i <= 3 ? 1600 : i > cruiseSamples - 3 ? -1400 : 0;
    push(30, {
      lat,
      lon,
      aglFt,
      iasKt: i === cruiseSamples ? 180 : 280,
      gsKt: i === cruiseSamples ? 190 : 450,
      vsFpm,
      heading: 90,
      onGround: false,
      tdNormalVelocityFps: -1.2,
    });
  }

  // Final approach: 8 nm out to the touchdown point, drifting onto the centerline offset.
  const finalSteps = 20;
  for (let i = 1; i < finalSteps; i += 1) {
    const f = i / finalSteps;
    const along = -8 * NM_TO_FT + f * (8 * NM_TO_FT + alongFt);
    const pos = pointOnRunway(landEnd, along, lateralFt * f);
    push(2, {
      ...pos,
      aglFt: Math.max(15, 2500 * (1 - f) ** 1.4),
      iasKt: speed + 12 * (1 - f),
      gsKt: speed + 12 * (1 - f),
      vsFpm: -Math.max(150, fpm + 250 * (1 - f)),
      heading: landEnd.heading,
      onGround: false,
      tdNormalVelocityFps: -1.2,
    });
  }

  // Touchdown.
  push(2, {
    ...tdPoint,
    aglFt: 0,
    iasKt: speed,
    gsKt: speed - 5,
    vsFpm: -fpm,
    heading: landEnd.heading,
    onGround: true,
    tdNormalVelocityFps: -(fpm / 60),
  });

  // Optional bounces after the first touchdown.
  const bounceRate = bounceFpm ?? fpm;
  let along = alongFt;
  for (let b = 0; b < bounces; b += 1) {
    for (let k = 1; k <= 2; k += 1) {
      along += 150;
      push(1, {
        ...pointOnRunway(landEnd, along, lateralFt),
        aglFt: 14,
        iasKt: speed - 10,
        gsKt: speed - 10,
        vsFpm: 200,
        heading: landEnd.heading,
        onGround: false,
        tdNormalVelocityFps: -(fpm / 60),
      });
    }
    along += 150;
    push(1, {
      ...pointOnRunway(landEnd, along, lateralFt),
      aglFt: 0,
      iasKt: speed - 12,
      gsKt: speed - 12,
      vsFpm: -80,
      heading: landEnd.heading,
      onGround: true,
      tdNormalVelocityFps: -(bounceRate / 60),
    });
  }

  // Rollout to taxi speed.
  let groundSpeed = speed - 5 - bounces * 12;
  const decel = [105, 85, 68, 52, 38, 24];
  for (const nextSpeed of decel) {
    const gs = Math.min(groundSpeed, nextSpeed);
    const average = (groundSpeed + gs) / 2;
    along += average * 1.68781 * 2;
    push(2, {
      ...pointOnRunway(landEnd, along, lateralFt),
      aglFt: 0,
      iasKt: gs,
      gsKt: gs,
      vsFpm: 0,
      heading: landEnd.heading,
      onGround: true,
      tdNormalVelocityFps: -(fpm / 60),
    });
    groundSpeed = gs;
    if (gs <= 24) break;
  }
  const simBase = samples[0].t;
  for (const sample of samples) {
    sample.simTime = (sample.t - simBase) / 1000;
    if (sample.windDirection === undefined) sample.windDirection = windDirection;
    if (sample.windSpeedKt === undefined) sample.windSpeedKt = windSpeedKt;
  }
  return { samples, landEnd, landingAp, tdPoint };
}

function runFlight(options = {}, airportData = airports) {
  const map = airportData !== airports ? airportData : options.customAirports || airports;
  const built = buildFlight({ ...options, customAirports: map === airports ? null : map });
  const tracker = new FlightTracker({ airports: map, now: () => built.samples[0].t });
  tracker.arm({ flightId: 'flt_test', origin: options.origin || 'LHR', destination: options.destination || 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples) tracker.sample(sample);
  return { ...built, tracker, session: tracker.getSession() };
}

function runJoinedFlight() {
  const built = buildFlight();
  const startIndex = built.samples.findIndex(
    (sample) =>
      !sample.onGround &&
      sample.aglFt > 5000 &&
      haversineNm(airports.LHR.lat, airports.LHR.lon, sample.lat, sample.lon) > 30,
  );
  const tracker = new FlightTracker({ airports, now: () => built.samples[startIndex].t });
  tracker.arm({ flightId: 'flt_joined', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples.slice(startIndex)) tracker.sample(sample);
  return { ...built, tracker, session: tracker.getSession(), startIndex };
}

// ── 1. Runway data coverage ────────────────────────────────────────────────
console.log('Runway data');
eq(Object.keys(airports).length, 618, 'telemetry data covers all 618 airports');
const missingRunways = Object.entries(airports).filter(([, airport]) => !airport.runways?.length).map(([iata]) => iata);
eq(missingRunways.length, 0, 'every airport has at least one runway');
ok(airports.LHR.runways.length >= 2, 'EGLL has both parallel runways');
ok(airports.LIM.runways.length >= 2, 'SPJC legacy ident runways were mapped');
ok(airports.LUN.runways.length >= 1, 'FLKK legacy ident runways were mapped');

// ── 2. Runway geometry ────────────────────────────────────────────────────
console.log('Runway geometry');
const egllEnd = airports.LHR.runways[0].ends[0];
const samplePoint = pointOnRunway(egllEnd, 1500, 12);
const offset = offsetFromThreshold(egllEnd, samplePoint.lat, samplePoint.lon);
near(offset.alongFt, 1500, 3, 'projection along runway matches the test point');
near(offset.centerlineFt, 12, 3, 'centerline offset matches the test point');
const matched = matchRunway(airports.LHR, samplePoint.lat, samplePoint.lon);
ok(matched.ok && matched.ident === egllEnd.ident, 'matchRunway finds the EGLL runway end');
const confirmed = matchRunway(airports.LHR, samplePoint.lat, samplePoint.lon, egllEnd.heading);
ok(confirmed.ok && confirmed.ident === egllEnd.ident, 'aircraft heading confirms the landing runway end');
const shortEnd = airports.CDG.runways.find((runway) => runway.lengthFt < 3000)?.ends[0];
if (shortEnd) {
  const shortPoint = pointOnRunway(shortEnd, shortEnd.displacedFt ? 800 : 1000, 4);
  const shortMatch = matchRunway(airports.CDG, shortPoint.lat, shortPoint.lon, shortEnd.heading);
  ok(shortMatch.ok && shortMatch.ident === shortEnd.ident, 'heading picks the right end of a short runway');
  const reversed = matchRunway(airports.CDG, shortPoint.lat, shortPoint.lon, (shortEnd.heading + 180) % 360);
  ok(!reversed.ok || reversed.ident !== shortEnd.ident, 'landing heading filters out the opposite runway end');
}
ok(!matchRunway(airports.LHR, 51.47, 0.45).ok, 'point far from any runway is rejected');
ok(!matchRunway({ iata: 'XXX', icao: 'XXXX', lat: 0, lon: 0, runways: [] }, 0, 0).ok, 'airport without runway data is rejected');

// ── 3. Normal automatic PIREP ──────────────────────────────────────────────
console.log('Normal automatic PIREP (LHR → CDG)');
const normal = runFlight();
eq(normal.session.state, 'complete', 'session completes after rollout');
ok(normal.session.verification?.verified === true, 'verification is marked true');
eq(normal.session.verification.source, 'simconnect', 'verification source is simconnect');
eq(normal.session.verification.runway.ident, normal.landEnd.ident, 'landing runway matches the destination runway');
eq(normal.session.verification.origin, 'LHR', 'origin recorded');
eq(normal.session.verification.destination, 'CDG', 'destination recorded');
near(normal.session.metrics.fpm, 135, 1, 'touchdown rate comes from touchdown normal velocity');
near(normal.session.metrics.speed, 140, 0.1, 'landing speed comes from IAS at touchdown');
near(normal.session.metrics.centerlineFt, 8, 2, 'centerline offset measured from runway centerline');
near(normal.session.metrics.touchdownZoneFt, 1200, 8, 'touchdown zone measured from threshold');
  eq(normal.session.metrics.bounces, 0, 'no bounces on a smooth landing');
  ok(normal.session.verification.approach && normal.session.verification.approach.stable, 'stable approach data is recorded');
  eq(normal.session.verification.approach.gearDown, true, 'approach records gear down');
  ok(normal.session.verification.approach.flapsPercent >= 50, 'approach records landing flaps');
  eq(normal.session.verification.wind.direction, 280, 'verification signs the ambient wind direction at touchdown');
  eq(normal.session.verification.wind.speedKt, 8, 'verification signs the ambient wind speed at touchdown');
  eq(normal.session.verification.wind.gustKt, null, 'verification wind has a null gust when the simulator gives no gust');
eq(normal.session.verification.aircraftTitle, 'FlyByWire A32NX', 'verification records the MSFS aircraft title from takeoff');
eq(normal.session.verification.aircraftRatingId, 'a320', 'verification records the matched aircraft type rating');
  eq(normal.session.verification.maxSimRate, 1, 'normal-speed flights record a simulator rate of 1');
ok(normal.session.metrics.rollFt >= 500 && normal.session.metrics.rollFt <= 12000, 'rollout distance is in range');
ok(normal.session.verification.pathNm >= 0.85 * normal.session.verification.directNm, 'tracked distance covers the route');
near(normal.session.verification.maxAglFt, 30000, 600, 'max AGL recorded from cruise');
ok(normal.session.verification.flightMinutes > 10, 'airborne time recorded');
ok(normal.session.verification.takeoffAt && normal.session.verification.touchdownAt && normal.session.verification.rolloutAt, 'event timestamps recorded');
ok(normal.tracker.getLive()?.onGround === true, 'live telemetry shows the aircraft on the ground at the end');
const normalRealism = normal.session.verification.realism;
ok(normalRealism && normalRealism.checks.length === 7, 'verification records realism checks across the whole flight');
ok(normalRealism.score >= 0 && normalRealism.score <= 100 && typeof normalRealism.label === 'string', 'verification records a realism score and label');
for (const id of ['landing-lights', 'taxi-lights', 'strobes', 'beacon', 'nav-lights', 'taxi-speed', 'gear']) {
  const check = normalRealism.checks.find((item) => item.id === id);
  ok(check && check.trackedSeconds > 0, `realism summary tracks ${id} over the flight`);
}
eq(normalRealism.checks.find((item) => item.id === 'landing-lights')?.score, 100, 'landing lights used correctly score 100');
ok(normalRealism.checks.find((item) => item.id === 'taxi-speed')?.flaggedSeconds > 0, 'taxi speed above 30 kt is flagged');
{
  const acc = newRealismAccumulator();
  accumulateRealism(acc, [{ id: 'landing-lights', tone: 'good' }, { id: 'taxi-lights', tone: 'neutral' }], 1000);
  accumulateRealism(acc, [{ id: 'landing-lights', tone: 'warn' }, { id: 'taxi-lights', tone: 'neutral' }], 3000);
  accumulateRealism(acc, [{ id: 'landing-lights', tone: 'good' }, { id: 'taxi-lights', tone: 'good' }], 6000);
  const summary = finaliseRealism(acc);
  const landing = summary.checks.find((item) => item.id === 'landing-lights');
  const taxi = summary.checks.find((item) => item.id === 'taxi-lights');
  eq(landing?.trackedSeconds, 5, 'realism tracking follows sample time');
  eq(landing?.flaggedSeconds, 2, 'realism tracking records flagged time');
  eq(landing?.score, 60, 'realism check score follows good and flagged time');
  eq(taxi?.score, 100, 'neutral checks do not lower the score');
  eq(summary.score, 75, 'overall realism score weights tracked time across checks');
}
// Ground detection tolerates simulator flag glitches and late arming.
{
  const built = buildFlight();
  const liftIndex = built.samples.findIndex((sample) => !sample.onGround);
  built.samples[liftIndex] = { ...built.samples[liftIndex], onGround: true, aglFt: 300 };
  const tracker = new FlightTracker({ airports, now: () => built.samples[0].t });
  tracker.arm({ flightId: 'flt_stuck_ground', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples) tracker.sample(sample);
  eq(tracker.getSession().state, 'complete', 'a stuck on-ground flag after lift-off does not hold the takeoff wait');
}
{
  const built = buildFlight();
  const liftIndex = built.samples.findIndex((sample) => !sample.onGround);
  for (let i = 0; i < liftIndex; i += 1) built.samples[i].onGround = false;
  const tracker = new FlightTracker({ airports, now: () => built.samples[0].t });
  tracker.arm({ flightId: 'flt_false_ground', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples) tracker.sample(sample);
  eq(tracker.getSession().state, 'complete', 'an on-ground flag reported false at the gate does not hold the takeoff wait');
}
{
  const built = buildFlight();
  const liftIndex = built.samples.findIndex((sample) => !sample.onGround);
  const tracker = new FlightTracker({ airports, now: () => built.samples[liftIndex].t });
  tracker.arm({ flightId: 'flt_late_arm', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples.slice(liftIndex)) tracker.sample(sample);
  eq(tracker.getSession().state, 'complete', 'arming at lift-off near the origin still tracks the flight');
}
{
  const built = buildFlight();
  for (const sample of built.samples) {
    if (!sample.onGround) sample.onGround = true;
  }
  const tracker = new FlightTracker({ airports, now: () => built.samples[0].t });
  tracker.arm({ flightId: 'flt_all_stuck_ground', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples) tracker.sample(sample);
  eq(tracker.getSession().state, 'complete', 'a permanently stuck on-ground flag does not block the whole flight');
}
// Joining a flight that was already airborne.
console.log('Joining a flight in progress');
{
  const joined = runJoinedFlight();
  ok(joined.startIndex > 0, 'joined flight test starts after takeoff');
  eq(joined.session.state, 'complete', 'armed in flight, the session completes after landing');
  eq(joined.session.joinedInFlight, true, 'session records that tracking joined in flight');
  eq(joined.session.verification?.joinedInFlight, true, 'verification records that tracking joined in flight');
  ok(joined.session.verification.pathNm >= 0.85 * joined.session.verification.directNm, 'joined flight tracks enough distance from the join point');
  ok(joined.session.verification.directNm < normal.session.verification.directNm, 'joined flight distance is measured from the join point');
  ok(!normal.session.verification.joinedInFlight, 'normal takeoff verification does not set joinedInFlight');
}
{
  const built = buildFlight();
  const lateIndex = built.samples.findIndex(
    (sample) =>
      !sample.onGround &&
      haversineNm(airports.CDG.lat, airports.CDG.lon, sample.lat, sample.lon) < 30,
  );
  const tracker = new FlightTracker({ airports, now: () => built.samples[lateIndex].t });
  tracker.arm({ flightId: 'flt_late_join', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples.slice(lateIndex)) tracker.sample(sample);
  const session = tracker.getSession();
  eq(session.state, 'failed', 'a join near arrival cannot complete a verified PIREP');
  ok(/takeoff from LHR/i.test(session.failure?.message ?? ''), 'late join failure explains that takeoff was not tracked');
  eq(session.verification, null, 'late join has no verification');
}
// A second sample sequence from a later flight requires ack/arm reset.
const firstId = normal.session.id;

// ── 3a. Unstable approach data ───────────────────────────────────────────────
console.log('Approach stability');
{
  const built = buildFlight({ fpm: 135 });
  for (const s of built.samples) {
    if (!s.onGround && s.aglFt <= 1000) {
      s.bankDeg = 24;
      s.gForce = 1.5;
      s.gearDown = false;
      s.flapsPercent = 20;
      s.landingLights = false;
    }
  }
  const tracker = new FlightTracker({ airports, now: () => built.samples[0].t });
  tracker.arm({ flightId: 'flt_unstable', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples) tracker.sample(sample);
  const session = tracker.getSession();
  eq(session.state, 'complete', 'unstable approach still completes verification');
  ok(session.verification.approach && session.verification.approach.stable === false, 'unstable approach is marked unstable');
  eq(session.verification.approach.gearDown, false, 'gear state is recorded');
  eq(session.verification.approach.landingLights, false, 'landing light state is recorded');
  near(session.verification.approach.maxBankDeg, 24, 0.5, 'maximum bank below 1,000 ft is recorded');
  near(session.verification.approach.maxG, 1.5, 0.05, 'maximum load is recorded');
  eq(session.verification.approach.flapsPercent, 20, 'minimum flaps below 1,000 ft are recorded');
}

// ── 3b. Time acceleration should not look like a position jump ─────────────
console.log('Time acceleration');
const accelerated = runFlight({ timeScale: 4 });
const normalRate = runFlight({ timeScale: 1 });
eq(accelerated.session.state, 'complete', '4x time acceleration completes without a jump failure');
ok(accelerated.session.metrics.centerlineFt <= 200, 'accelerated landing still produces metrics');
eq(accelerated.session.maxSimRate, 4, 'session records the highest simulator rate in flight');
eq(accelerated.session.verification.maxSimRate, 4, 'verification signs the highest simulator rate');
eq(normalRate.session.verification.maxSimRate, 1, 'normal-speed verification still records a rate of 1');

// ── 3c. Latched touchdown coordinates override a late sample ────────────────
console.log('Latched touchdown position');
{
  const latched = buildFlight({ alongFt: 1200, lateralFt: 8 });
  let seenAirborne = false;
  let touchdownIndex = -1;
  for (let i = 0; i < latched.samples.length; i += 1) {
    const s = latched.samples[i];
    if (!s.onGround && s.aglFt > 50) seenAirborne = true;
    if (seenAirborne && s.onGround) {
      touchdownIndex = i;
      break;
    }
  }
  const td = latched.samples[touchdownIndex];
  const delayed = pointOnRunway(latched.landEnd, 1600, 40);
  td.lat = delayed.lat;
  td.lon = delayed.lon;
  const aimed = pointOnRunway(latched.landEnd, 1500, 5);
  td.tdLatDeg = aimed.lat;
  td.tdLonDeg = aimed.lon;
  td.tdHeading = latched.landEnd.heading;
  const tracker = new FlightTracker({ airports, now: () => latched.samples[0].t });
  tracker.arm({ flightId: 'flt_latched', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of latched.samples) tracker.sample(sample);
  const session = tracker.getSession();
  eq(session.state, 'complete', 'session completes with latched touchdown data');
  near(session.metrics.touchdownZoneFt, 1500, 12, 'latched touchdown coordinates set the touchdown zone');
  near(session.metrics.centerlineFt, 5, 2, 'latched touchdown coordinates set the centerline offset');
  near(session.verification.touchdownLat, aimed.lat, 0.0002, 'verification records the latched touchdown latitude');
}

// ── 3d. SimConnect link loss resumes without a false jump failure ──────────
console.log('SimConnect link loss');
{
  const built = buildFlight();
  const tracker = new FlightTracker({ airports, now: () => built.samples[0].t });
  tracker.arm({ flightId: 'flt_link', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (let i = 0; i < built.samples.length; i += 1) {
    if (i === 20) {
      i += 10; // aircraft moves about 40 nm while the link is down
      tracker.noteLinkLost();
    }
    tracker.sample(built.samples[i]);
  }
  const session = tracker.getSession();
  eq(session.state, 'complete', 'session resumes after a SimConnect interruption');
  eq(session.linkLosses, 1, 'link loss is counted once');
  eq(session.verification.linkLosses, 1, 'verification records the link loss');
  ok(session.verification.pathNm < 0.85 * session.verification.directNm, 'link-loss test skipped enough distance to exercise the path waiver');
}

// ── 4. Touchdown fallback when normal velocity is latched ──────────────────
console.log('Touchdown fallback fpm');
{
  const built = buildFlight({ fpm: 210 });
  for (const sample of built.samples) sample.tdNormalVelocityFps = -1.2; // unchanged latched value
  const tracker = new FlightTracker({ airports, now: () => built.samples[0].t });
  tracker.arm({ flightId: 'flt_latch', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples) tracker.sample(sample);
  const session = tracker.getSession();
  eq(session.state, 'complete', 'session completes with a latched touchdown velocity');
  ok(session.metrics.fpm > 100 && session.metrics.fpm < 400, 'fallback vertical speed gives a plausible touchdown rate');
}

// ── 5. Bounces ─────────────────────────────────────────────────────────────
console.log('Bounces');
const bounced = runFlight({ bounces: 2 });
eq(bounced.session.state, 'complete', 'bouncy landing still completes');
eq(bounced.session.metrics.bounces, 2, 'two bounces counted after touchdown');
{
  const worstBounce = runFlight({ bounces: 1, bounceFpm: 260 });
  eq(worstBounce.session.state, 'complete', 'bounce with a firm second contact completes');
  near(worstBounce.session.metrics.fpm, 260, 1, 'touchdown rate is the worst contact, including a bounce');
  ok(worstBounce.session.verification.landingData?.contacts.length === 2, 'verification signs every landing contact');
  eq(worstBounce.session.verification.landingData?.rateSource, 'touchdown', 'verification signs the rate source of the worst contact');
}

// ── 6. Touchdown rate and speed limits clamp into grading range ────────────
console.log('Clamping');
const hard = runFlight({ fpm: 4500, speed: 260, alongFt: 9000, lateralFt: 230 });
eq(hard.session.state, 'complete', 'firm off-center arrival still produces metrics');
ok(hard.session.metrics.fpm <= 3000, 'touchdown rate clamped to 3000 fpm');
ok(hard.session.metrics.speed <= 220, 'landing speed clamped to 220 kt');
ok(hard.session.metrics.touchdownZoneFt <= 10000, 'touchdown zone clamped to 10,000 ft');
ok(hard.session.metrics.centerlineFt <= 200, 'centerline clamped to 200 ft');

// ── 7. Rejections ──────────────────────────────────────────────────────────
console.log('Anti-cheat and verification failures');
{
  const away = runFlight({ takeoffAway: true });
  eq(away.session.state, 'failed', 'takeoff away from origin fails');
  ok(/takeoff from LHR/i.test(away.session.failure.message), 'failure explains the missing origin takeoff');
  ok(!away.session.verification, 'failed session has no verification');
}
{
  const noGround = runFlight({ skipOriginGround: true });
  eq(noGround.session.state, 'failed', 'landing without a tracked origin takeoff fails');
  ok(/takeoff from LHR/i.test(noGround.session.failure.message), 'failure explains takeoff was not recorded');
}
{
  const jump = runFlight({ jumpNm: 80 });
  eq(jump.session.state, 'failed', 'large position jump fails');
  ok(/position jumped/i.test(jump.session.failure.message), 'failure explains the position jump');
}
{
  const wrongAircraft = runFlight({ aircraftTitle: 'PMDG 737-800' });
  eq(wrongAircraft.session.state, 'failed', 'takeoff in the wrong aircraft fails');
  ok(/Airbus A320 family/i.test(wrongAircraft.session.failure.message), 'wrong aircraft message names the required type rating');
  ok(/Boeing 737/i.test(wrongAircraft.session.failure.message), 'wrong aircraft message names the MSFS aircraft rating');
  ok(/verified PIREP is blocked/i.test(wrongAircraft.session.failure.message), 'wrong aircraft message says the verified PIREP is blocked');
  eq(wrongAircraft.session.verification, null, 'wrong aircraft session has no verification');
}
{
  const unknownAircraft = runFlight({ aircraftTitle: 'Unknown Plane 123' });
  eq(unknownAircraft.session.state, 'failed', 'takeoff in an unknown aircraft fails');
  ok(/not a recognized aircraft/i.test(unknownAircraft.session.failure.message), 'unknown aircraft message explains the title is not recognized');
  ok(/verified PIREP is blocked/i.test(unknownAircraft.session.failure.message), 'unknown aircraft message says the verified PIREP is blocked');
}
{
  // MSFS 2024 can report a short encrypted title (for example O1AEWF for the Fenix A320 family).
  // The ATC model then names the variant: ATCCOM.AC_MODEL A319/A320/A321.0.text.
  for (const variant of ['A319', 'A320', 'A321']) {
    const fenix = runFlight({ aircraftTitle: 'ENCRYPTED CODE', aircraftAtcModel: `ATCCOM.AC_MODEL ${variant}.0.text` });
    eq(fenix.session.state, 'complete', `Fenix ${variant} with an encrypted title completes through the ATC model`);
    eq(fenix.session.verification.aircraftTitle, variant, `ATC model fallback records ${variant} as the aircraft identity`);
    eq(fenix.session.verification.aircraftRatingId, 'a320', `ATC model fallback records the A320 family rating for ${variant}`);
  }
  const obfuscated = runFlight({ aircraftTitle: 'O1AEWF', aircraftAtcModel: 'ATCCOM.AC_MODEL A320.0.text' });
  eq(obfuscated.session.state, 'complete', 'the reported O1AEWF title is recognized as the Fenix A320 family');
  eq(obfuscated.session.verification.aircraftTitle, 'O1AEWF', 'the recognized O1AEWF title is kept in the verification record');
  eq(obfuscated.session.verification.aircraftRatingId, 'a320', 'O1AEWF records the A320 family rating');
  const unknownModel = runFlight({ aircraftTitle: 'ENCRYPTED CODE', aircraftAtcModel: 'ATCCOM.AC_MODEL ZZ9.0.text' });
  eq(unknownModel.session.state, 'failed', 'an encrypted title with an unknown ATC model still fails');
  ok(/ATC model "ATCCOM.AC_MODEL ZZ9.0.text"/.test(unknownModel.session.failure.message), 'failure message includes the ATC model when it is present');
}
{
  const missingTitle = runFlight({ aircraftTitle: '' });
  eq(missingTitle.session.state, 'failed', 'missing aircraft title at takeoff fails');
  ok(/did not report an aircraft title/i.test(missingTitle.session.failure.message), 'missing title message explains the title was not reported');
}
{
  const built = buildFlight();
  const takeoffIndex = built.samples.findIndex((sample) => !sample.onGround);
  const touchdownIndex = built.samples.findIndex((sample, index) => index > takeoffIndex && sample.onGround);
  for (let i = touchdownIndex; i < built.samples.length; i += 1) {
    built.samples[i].aircraftTitle = 'PMDG 737-800';
  }
  const tracker = new FlightTracker({ airports, now: () => built.samples[0].t });
  tracker.arm({ flightId: 'flt_switch', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples) tracker.sample(sample);
  const session = tracker.getSession();
  eq(session.state, 'failed', 'aircraft switch before touchdown fails at touchdown');
  ok(/at touchdown/i.test(session.failure.message), 'aircraft switch failure names the touchdown check');
  ok(/Airbus A320 family/i.test(session.failure.message), 'aircraft switch message names the required type rating');
  ok(/Boeing 737/i.test(session.failure.message), 'aircraft switch message names the aircraft reported at touchdown');
  ok(/changed during the flight/i.test(session.failure.message), 'aircraft switch message explains the aircraft may have changed');
  eq(session.verification, null, 'aircraft switch session has no verification');
}
{
  const built = buildFlight();
  const takeoffIndex = built.samples.findIndex((sample) => !sample.onGround);
  const touchdownIndex = built.samples.findIndex((sample, index) => index > takeoffIndex && sample.onGround);
  const mid = Math.floor((takeoffIndex + touchdownIndex) / 2);
  for (let i = mid - 1; i <= mid + 1; i += 1) {
    built.samples[i].aircraftTitle = 'PMDG 737-800';
  }
  const tracker = new FlightTracker({ airports, now: () => built.samples[0].t });
  tracker.arm({ flightId: 'flt_temp_switch', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples) tracker.sample(sample);
  const session = tracker.getSession();
  eq(session.state, 'failed', 'temporary aircraft switch during the flight fails in flight');
  ok(/in flight/i.test(session.failure.message), 'temporary switch failure names the in-flight check');
  ok(/Airbus A320 family/i.test(session.failure.message), 'temporary switch message names the required type rating');
  ok(/Boeing 737/i.test(session.failure.message), 'temporary switch message names the aircraft reported in flight');
  ok(/changed during the flight/i.test(session.failure.message), 'temporary switch message explains the aircraft may have changed');
  eq(session.verification, null, 'temporary switch session has no verification');
}
{
  const wrong = runFlight({ wrongLanding: true });
  eq(wrong.session.state, 'failed', 'touchdown at the wrong airport fails');
  ok(/not on a runway at CDG/i.test(wrong.session.failure.message), 'failure names the destination airport');
}
{
  const customAirports = {
    AAA: { iata: 'AAA', icao: 'AAAA', name: 'Origin', lat: 48, lon: 2, runways: [] },
    BBB: {
      iata: 'BBB',
      icao: 'BBBB',
      name: 'Destination',
      lat: 48,
      lon: 4.5,
      runways: [
        {
          ident: '09/27',
          lengthFt: 8000,
          widthFt: 150,
          ends: [{ ident: '09', thresholdLat: 48, thresholdLon: 4.5, heading: 90, displacedFt: 0 }],
        },
      ],
    },
  };
  const short = runFlight({ origin: 'AAA', destination: 'BBB', customAirports, startOffsetNm: 40 });
  eq(short.session.state, 'failed', 'flight too short for the route fails');
  ok(/too short/i.test(short.session.failure.message), 'failure explains tracked distance is too short');
}
{
  const built = buildFlight();
  const flightIndex = built.samples.findIndex((sample) => !sample.onGround && sample.aglFt > 50);
  built.samples[flightIndex + 2].slew = true;
  const tracker = new FlightTracker({ airports, now: () => built.samples[0].t });
  tracker.arm({ flightId: 'flt_slew', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples) tracker.sample(sample);
  const session = tracker.getSession();
  eq(session.state, 'failed', 'slew during the flight fails verification');
  ok(/Slew/i.test(session.failure?.message ?? ''), 'slew failure explains the reason');
}
{
  const built = buildFlight();
  const flightIndex = built.samples.findIndex((sample) => !sample.onGround && sample.aglFt > 50);
  built.samples[flightIndex + 2].simTime -= 100;
  const tracker = new FlightTracker({ airports, now: () => built.samples[0].t });
  tracker.arm({ flightId: 'flt_rewind', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples) tracker.sample(sample);
  const session = tracker.getSession();
  eq(session.state, 'complete', 'simulator clock change resets the detector and the landing still completes');
}
{
  const built = buildFlight();
  const noRunways = {
    ...airports,
    CDG: { ...airports.CDG, runways: [] },
  };
  const tracker = new FlightTracker({ airports: noRunways, now: () => built.samples[0].t });
  tracker.arm({ flightId: 'flt_norwy', origin: 'LHR', destination: 'CDG', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  for (const sample of built.samples) tracker.sample(sample);
  const session = tracker.getSession();
  eq(session.state, 'failed', 'destination without runway data fails');
  ok(/Runway data is not available for CDG/i.test(session.failure.message), 'failure explains missing runway data');
}

// ── 8. Session lifecycle ───────────────────────────────────────────────────
console.log('Session lifecycle');
{
  const tracker = new FlightTracker({ airports });
  const armed = tracker.arm({ flightId: 'flt_a', origin: 'lhr', destination: 'cdg', startedAt: '2026-12-23T11:55:00.000Z', expectedRatingId: 'a320' });
  eq(armed.origin, 'LHR', 'airport codes normalise to upper case');
  const again = tracker.arm({ flightId: 'flt_a', origin: 'LHR', destination: 'CDG', expectedRatingId: 'a320' });
  eq(again.id, armed.id, 'arming the same sector keeps the existing session');
  const restarted = tracker.arm({ flightId: 'flt_a', origin: 'LHR', destination: 'CDG', restart: true, expectedRatingId: 'a320' });
  ok(restarted.id !== armed.id, 'restart creates a fresh session');
  assert.throws(() => tracker.arm({ flightId: 'flt_b', origin: 'ZZZ', destination: 'CDG', expectedRatingId: 'a320' }), /Unknown departure airport/);
  checks += 1;
  console.log('  ok  unknown departure airport is rejected');
  assert.throws(() => tracker.arm({ flightId: 'flt_c', origin: 'LHR', destination: 'CDG' }), /aircraft type/i);
  checks += 1;
  console.log('  ok  arming without an aircraft type is rejected');
  checks += 1;
  console.log('  ok  unknown departure airport is rejected');
  tracker.cancel();
  eq(tracker.getSession(), null, 'cancel clears the session');
  const completed = runFlight();
  const tracker2 = new FlightTracker({ airports, now: () => 0 });
  tracker2.arm({ flightId: 'flt_ack', origin: 'LHR', destination: 'CDG', expectedRatingId: 'a320' });
  const s = tracker2.arm({ flightId: 'flt_ack', origin: 'LHR', destination: 'CDG', expectedRatingId: 'a320' });
  ok(!tracker2.ack('wrong-id'), 'ack with wrong session id does nothing');
  tracker2.session = { ...completed.tracker.session, id: s.id, flightId: 'flt_ack' };
  ok(tracker2.ack(s.id), 'ack clears a completed session');
  eq(tracker2.getSession(), null, 'session is empty after ack');
  void firstId;
}

// ── 9. Telemetry manager (unsupported platform and mocked SimConnect) ──────
console.log('Telemetry manager');
{
  const offline = new TelemetryManager({ supported: false, airports });
  offline.start();
  const status = offline.getStatus();
  eq(status.supported, false, 'non-Windows platform reports unsupported');
  eq(status.phase, 'unsupported', 'phase is unsupported');
  ok(/Windows/i.test(status.error || ''), 'status explains telemetry needs Windows');
  offline.stop();
}
{
  const fakeHandle = fakeSimConnectHandle();
  const fake = buildFlight();
  let fakeNow = fake.samples[0].t;
  const receipts = new ReceiptAuthority({ secret: 'turnaround-telemetry-test-key' });
  const manager = new TelemetryManager({
    supported: true,
    airports,
    now: () => fakeNow,
    retryMs: 60000,
    receipts,
    openSimConnect: async () => ({ recvOpen: { applicationName: 'MSFS Test' }, handle: fakeHandle }),
  });
  manager.start();
  await new Promise((resolve) => setTimeout(resolve, 30));
  const connected = manager.getStatus();
  ok(connected.connected && connected.sim === 'MSFS Test', 'manager connects and reports the simulator name');
  eq(connected.phase, 'connected', 'phase is connected');
  eq(fakeHandle.definitions.length, 41, '41 SimConnect variables are registered, including landing detector, gear extension, aircraft title and ATC model');
  eq(fakeHandle.definitions[18][1], 'LIGHT TAXI', 'taxi light variable is registered');
  eq(fakeHandle.definitions[21][1], 'LIGHT NAV', 'nav light variable is registered');
  eq(fakeHandle.definitions[37][1], 'ABSOLUTE TIME', 'absolute simulator time is registered');
  eq(fakeHandle.definitions[38][1], 'GEAR TOTAL PCT EXTENDED', 'gear extension variable is registered');
  eq(fakeHandle.definitions[39][1], 'TITLE', 'aircraft title variable is registered');
  eq(fakeHandle.definitions[40][1], 'ATC MODEL', 'ATC model variable is registered in its own definition');
  eq(fakeHandle.requests.length, 2, 'periodic data requests are sent for the main sample and the ATC model');
  eq(fakeHandle.subscribedEvents.length, 1, 'the simulator flight-state system event is subscribed on connect');
  eq(fakeHandle.subscribedEvents[0][1], 'Sim', 'the Sim system event tracks when a flight is active');
  eq(fakeHandle.mappedEvents.length, 4, 'four SimConnect time events are mapped on connect');
  eq(
    fakeHandle.mappedEvents.map((entry) => entry[1]).join(','),
    'ZULU_YEAR_SET,ZULU_DAY_SET,ZULU_HOURS_SET,ZULU_MINUTES_SET',
    'mapped events set simulator year, day, hours and minutes',
  );
  eq(fakeHandle.transmittedEvents.length, 0, 'no time event is sent before a planned time is armed');
  const { SimConnectPeriod, SimConnectConstants, EventFlag } = await import('node-simconnect');
  eq(fakeHandle.requests[0][3], SimConnectPeriod.SIM_FRAME, 'data is requested every simulator frame');
  eq(fakeHandle.requests[0][2], SimConnectConstants.OBJECT_ID_USER, 'data is requested for the user aircraft');

  const armResult = manager.arm({
    flightId: 'flt_mock',
    origin: 'LHR',
    destination: 'CDG',
    startedAt: '2026-12-23T11:55:00.000Z', aircraftCode: 'A320',
    simulatorTimeUtc: '2026-12-23T14:27:00.000Z',
  });
  eq(armResult.status.session.state, 'waiting', 'manager arms a tracking session');
  eq(fakeHandle.requests.length, 4, 'arming a sector re-requests aircraft data and the ATC model while connected');
  ok(armResult.status.timeSync && armResult.status.timeSync.appliedAt, 'armed planned time is sent to MSFS when connected');
  eq(fakeHandle.transmittedEvents.length, 4, 'simulator time sends year, day, hours and minutes');
  eq(
    fakeHandle.transmittedEvents.map((entry) => entry[2]).join(','),
    '2026,357,14,27',
    'simulator time uses the UTC year, day of year, hours and minutes',
  );
  for (const [index, event] of fakeHandle.transmittedEvents.entries()) {
    eq(event[0], SimConnectConstants.OBJECT_ID_USER, 'simulator time is sent for the user aircraft');
    eq(event[1], fakeHandle.mappedEvents[index][0], 'simulator time events use the mapped client event IDs in order');
    eq(event[3], 1, 'simulator time events use the priority notification group');
    eq(event[4], EventFlag.EVENT_FLAG_GROUPID_IS_PRIORITY, 'simulator time events use the priority group flag');
  }
  manager.arm({
    flightId: 'flt_mock',
    origin: 'LHR',
    destination: 'CDG',
    startedAt: '2026-12-23T11:55:00.000Z', aircraftCode: 'A320',
    simulatorTimeUtc: '2026-12-23T14:27:00.000Z',
  });
  eq(fakeHandle.transmittedEvents.length, 4, 're-arming the same sector and time does not set simulator time again');

  // Simulate SimConnect data packets in the same order as the data definition.
  Object.assign(fake.samples[fake.samples.length - 1], {
    taxiLights: true,
    strobeLights: false,
    beaconLights: true,
    navLights: true,
  });
  const plannedClockMs = Date.parse('2026-12-23T14:27:00.000Z');
  for (const sample of fake.samples) {
    fakeNow = sample.t;
    const simClock = new Date(plannedClockMs + (sample.t - fake.samples[0].t));
    emitAtcModelData(fakeHandle, 'ATCCOM.AC_MODEL A320.0.text');
    emitSimObjectData(fakeHandle, sample, {
      year: simClock.getUTCFullYear(),
      month: simClock.getUTCMonth() + 1,
      day: simClock.getUTCDate(),
      seconds: simClock.getUTCHours() * 3600 + simClock.getUTCMinutes() * 60 + simClock.getUTCSeconds(),
    });
  }
  const after = manager.getStatus();
  eq(after.session.state, 'complete', 'mock SimConnect packets complete the session');
  eq(after.simAircraftTitle, 'FlyByWire A32NX', 'aircraft title is reported from SimConnect for add-on recognition');
  eq(after.simAircraftAtcModel, 'ATCCOM.AC_MODEL A320.0.text', 'ATC model is reported from its own SimConnect definition');
  ok(after.timeSync && after.timeSync.clockMatches === true, 'UTC clock read-back confirms the planned simulator time');
  ok(after.timeSync && Boolean(after.timeSync.clockCheckedAt), 'UTC clock read-back records when the clock was checked');
  eq(after.session.verification.runway.ident, fake.landEnd.ident, 'mock session verification uses the destination runway');
  eq(after.session.verification.wind.direction, 280, 'mock session wind direction comes from SimConnect packets');
  eq(after.session.verification.wind.speedKt, 8, 'mock session wind speed comes from SimConnect packets');
  near(after.session.metrics.fpm, 135, 1, 'mock session touchdown rate matches packets');
  near(after.session.metrics.centerlineFt, 8, 2, 'mock session centerline matches packets');
  ok(after.live && after.live.gsKt === 24, 'live telemetry reflects the last packet');
  eq(after.live.landingLights, true, 'live telemetry exposes landing lights');
  eq(after.live.taxiLights, true, 'live telemetry exposes taxi lights');
  eq(after.live.strobeLights, false, 'live telemetry exposes strobe lights');
  eq(after.live.beaconLights, true, 'live telemetry exposes beacon lights');
  eq(after.live.navLights, true, 'live telemetry exposes nav lights');
  eq(after.live.gearDown, true, 'live telemetry exposes gear state');
  eq(after.live.flapsPercent, 100, 'live telemetry exposes flap setting');
  ok(typeof after.session.filingToken === 'string' && after.session.filingToken.length >= 32, 'completed session exposes a one-time filing token');
  const claimed = manager.claim({
    sessionId: after.session.id,
    token: after.session.filingToken,
    flightId: 'flt_mock',
    origin: 'LHR',
    destination: 'CDG',
    metrics: after.session.metrics,
  });
  ok(claimed.verification.verified && claimed.verification.logId === claimed.logId, 'claim returns a verified record with the issued log ID');
  ok(receipts.verify(claimed.verification), 'claimed verification carries a valid server receipt');
  ok(Boolean(claimed.verification.realism && claimed.verification.realism.checks.length > 0), 'claimed verification carries the realism summary');
  ok(!receipts.verify({ ...claimed.verification, realism: undefined }), 'deleted realism summary breaks the server receipt');
  eq(manager.getStatus().session.filingToken, null, 'claim uses up the filing token');
  const ackResult = manager.ack(after.session.id);
  ok(ackResult.acked && ackResult.status.session === null, 'ack clears the completed session');
  eq(ackResult.status.timeSync, null, 'ack clears the simulator time status');
  fakeHandle.emit('quit');
  const dropped = manager.getStatus();
  ok(!dropped.connected && dropped.phase === 'disconnected', 'sim quit drops the connection');
  eq(dropped.simAircraftTitle, null, 'aircraft title clears when MSFS drops');
  eq(dropped.simAircraftAtcModel, null, 'ATC model clears when MSFS drops');
  manager.stop();
  ok(fakeHandle.closed, 'stop closes the SimConnect handle');
  assert.throws(() => manager.arm({ flightId: 'x', origin: 'LHR', destination: 'CDG' }), /aircraft type/i);
  checks += 1;
  console.log('  ok  manager arm without an aircraft type is rejected');
  assert.throws(() => manager.arm({ flightId: 'x', origin: 'LHR', destination: 'ZZZ', aircraftCode: 'A320' }), /Unknown arrival airport/);
  checks += 1;
  console.log('  ok  unknown arrival airport is rejected');
}
{
  // A sector can be armed before MSFS connects; the planned time is applied when SimConnect connects.
  const handles = [];
  const pendingManager = new TelemetryManager({
    supported: true,
    airports,
    retryMs: 20,
    openSimConnect: async () => {
      const handle = fakeSimConnectHandle();
      handles.push(handle);
      return { recvOpen: { applicationName: 'MSFS Pending' }, handle };
    },
  });
  const pendingArm = pendingManager.arm({
    flightId: 'flt_pending',
    origin: 'LHR',
    destination: 'CDG',
    startedAt: '2026-12-23T11:55:00.000Z', aircraftCode: 'A320',
    simulatorTimeUtc: '2026-12-23T22:45:00.000Z',
  });
  ok(pendingArm.status.timeSync && pendingArm.status.timeSync.appliedAt === null, 'planned time waits while MSFS is disconnected');
  assert.throws(
    () => pendingManager.arm({ flightId: 'flt_bad_time', origin: 'LHR', destination: 'CDG', aircraftCode: 'A320', simulatorTimeUtc: 'not-a-date' }),
    /valid simulator time/i,
  );
  ok(pendingManager.getStatus().session.flightId === 'flt_pending', 'an invalid planned time does not replace the armed session');
  pendingManager.start();
  await new Promise((resolve) => setTimeout(resolve, 30));
  const firstHandle = handles[0];
  const pendingStatus = pendingManager.getStatus();
  ok(pendingStatus.timeSync && pendingStatus.timeSync.appliedAt, 'pending time is applied when MSFS connects');
  eq(firstHandle.transmittedEvents.length, 4, 'pending time sends four events after connect');
  ok(
    firstHandle.transmittedEvents.map((entry) => entry[2]).join(',') === '2026,357,22,45',
    'pending time sends the planned UTC day, hours and minutes',
  );

  // A dropped link reconnects without moving the simulator clock back to the planned time.
  firstHandle.emit('close');
  await new Promise((resolve) => setTimeout(resolve, 80));
  ok(handles.length === 2 && pendingManager.getStatus().connected, 'manager reconnects after SimConnect closes');
  const secondHandle = handles[1];
  eq(secondHandle.mappedEvents.length, 4, 'time events are mapped again on reconnect');
  eq(secondHandle.transmittedEvents.length, 0, 'an applied time is not set again after a SimConnect reconnect');
  ok(pendingManager.getStatus().timeSync?.appliedAt, 'applied time stays marked after reconnect');

  pendingManager.arm({
    flightId: 'flt_pending',
    origin: 'LHR',
    destination: 'CDG',
    startedAt: '2026-12-23T11:55:00.000Z', aircraftCode: 'A320',
    simulatorTimeUtc: '2028-03-01T05:06:00.000Z',
    restart: true,
  });
  ok(
    secondHandle.transmittedEvents.map((entry) => entry[2]).join(',') === '2028,61,5,6',
    'restarting tracking applies the planned time again, including leap-year day of year',
  );
  pendingManager.stop();
  ok(handles.every((handle) => handle.closed), 'pending manager stop closes its SimConnect handles');
}
{
  // A SimConnect transmit error is reported in the telemetry status.
  const errorHandle = fakeSimConnectHandle();
  errorHandle.transmitClientEvent = () => {
    throw new Error('SimConnect rejected time event');
  };
  const errorManager = new TelemetryManager({
    supported: true,
    airports,
    retryMs: 60000,
    openSimConnect: async () => ({ recvOpen: { applicationName: 'MSFS Error' }, handle: errorHandle }),
  });
  errorManager.start();
  await new Promise((resolve) => setTimeout(resolve, 30));
  const errorArm = errorManager.arm({
    flightId: 'flt_time_error',
    origin: 'LHR',
    destination: 'CDG',
    startedAt: '2026-12-23T11:55:00.000Z', aircraftCode: 'A320',
    simulatorTimeUtc: '2026-12-23T14:27:00.000Z',
  });
  eq(errorArm.status.timeSync?.appliedAt, null, 'failed time event leaves the applied time empty');
  ok(/rejected time event/.test(errorArm.status.timeSync?.error || ''), 'failed time event is reported in status');
  errorManager.stop();
}
{
  // The UTC clock read-back reports the simulator time and warns when it does not match.
  const clockHandle = fakeSimConnectHandle();
  const flight = buildFlight();
  let clockNow = Date.parse('2026-12-23T14:27:00.000Z');
  const clockManager = new TelemetryManager({
    supported: true,
    airports,
    now: () => clockNow,
    retryMs: 60000,
    timeReadbackGraceMs: 5000,
    openSimConnect: async () => ({ recvOpen: { applicationName: 'MSFS Clock' }, handle: clockHandle }),
  });
  clockManager.start();
  await new Promise((resolve) => setTimeout(resolve, 30));
  clockManager.arm({
    flightId: 'flt_clock',
    origin: 'LHR',
    destination: 'CDG',
    startedAt: '2026-12-23T11:55:00.000Z', aircraftCode: 'A320',
    simulatorTimeUtc: '2026-12-23T14:27:00.000Z',
  });
  emitSimObjectData(clockHandle, flight.samples[0], { year: 2026, month: 12, day: 23, seconds: 10 * 3600 });
  ok(clockManager.getStatus().timeSync?.clockMatches === null, 'a clock that differs during the grace window is still pending');
  clockNow += 6000;
  emitSimObjectData(clockHandle, flight.samples[0], { year: 2026, month: 12, day: 23, seconds: 10 * 3600 });
  eq(clockManager.getStatus().timeSync?.clockMatches, false, 'a clock that still differs after the grace window is reported as a mismatch');
  eq(
    clockManager.getStatus().timeSync?.simulatorClockUtc,
    '2026-12-23T10:00:00.000Z',
    'the read-back status carries the simulator UTC clock',
  );
  eq(clockHandle.transmittedEvents.length, 8, 'a clock mismatch sends the planned time again');
  eq(clockManager.getStatus().timeSync?.attempts, 2, 'the retry is counted in the time status');
  clockNow += 1000;
  emitSimObjectData(clockHandle, flight.samples[0], { year: 2026, month: 12, day: 23, seconds: 14 * 3600 + 27 * 60 });
  eq(clockManager.getStatus().timeSync?.clockMatches, true, 'the read-back clock confirms the target time when it matches');
  clockNow += 1000;
  emitSimObjectData(clockHandle, flight.samples[0], { year: 0, month: 0, day: 0, seconds: 0 });
  eq(clockManager.getStatus().timeSync?.simulatorClockUtc, '2026-12-23T14:27:00.000Z', 'invalid clock values do not replace the last good read-back');
  clockManager.stop();
}
{
  // Events sent on the MSFS menu are sent again when the cockpit loads and the Sim event turns on.
  const cockpitHandle = fakeSimConnectHandle();
  let cockpitNow = Date.parse('2026-12-23T14:00:00.000Z');
  const cockpitManager = new TelemetryManager({
    supported: true,
    airports,
    now: () => cockpitNow,
    retryMs: 60000,
    openSimConnect: async () => ({ recvOpen: { applicationName: 'MSFS Cockpit' }, handle: cockpitHandle }),
  });
  cockpitManager.start();
  await new Promise((resolve) => setTimeout(resolve, 30));
  const simEventId = cockpitHandle.subscribedEvents[0][0];
  cockpitHandle.emit('event', { clientEventId: simEventId, data: 0 });
  cockpitManager.arm({
    flightId: 'flt_cockpit',
    origin: 'LHR',
    destination: 'CDG',
    startedAt: '2026-12-23T11:55:00.000Z',
    aircraftCode: 'A320',
    simulatorTimeUtc: '2026-12-23T14:27:00.000Z',
  });
  eq(cockpitHandle.transmittedEvents.length, 4, 'time is sent when the sector starts without waiting for the flight');
  cockpitNow += 30000;
  const requestsBeforeCockpit = cockpitHandle.requests.length;
  cockpitHandle.emit('event', { clientEventId: simEventId, data: 1 });
  eq(cockpitHandle.requests.length, requestsBeforeCockpit + 2, 'entering the cockpit re-requests aircraft data and the ATC model');
  eq(cockpitHandle.transmittedEvents.length, 8, 'entering the cockpit applies the planned time again');
  eq(
    cockpitHandle.transmittedEvents.slice(4).map((entry) => entry[2]).join(','),
    '2026,357,14,27',
    'the cockpit reapply sends the same UTC year, day, hours and minutes',
  );
  eq(cockpitManager.getStatus().timeSync?.appliedAt, new Date(cockpitNow).toISOString(), 'the cockpit reapply records a fresh applied time');
  cockpitHandle.emit('event', { clientEventId: simEventId, data: 1 });
  eq(cockpitHandle.transmittedEvents.length, 8, 'repeated in-flight notifications do not resend the time');
  eq(cockpitHandle.requests.length, requestsBeforeCockpit + 2, 'repeated in-flight notifications do not re-request data');
  cockpitManager.stop();
}
{
  // A SimConnect exception is visible in status until aircraft data arrives.
  const exceptionHandle = fakeSimConnectHandle();
  const exceptionFlight = buildFlight();
  const exceptionManager = new TelemetryManager({
    supported: true,
    airports,
    now: () => exceptionFlight.samples[0].t,
    retryMs: 60000,
    openSimConnect: async () => ({ recvOpen: { applicationName: 'MSFS Exception' }, handle: exceptionHandle }),
  });
  exceptionManager.start();
  await new Promise((resolve) => setTimeout(resolve, 30));
  exceptionHandle.emit('exception', { exception: 3, exceptionName: 'UNRECOGNIZED_ID', sendId: 2, index: 0 });
  ok(/UNRECOGNIZED_ID/.test(exceptionManager.getStatus().error || ''), 'SimConnect exceptions are reported in telemetry status');
  emitSimObjectData(exceptionHandle, exceptionFlight.samples[0], { year: 2026, month: 12, day: 23, seconds: 12 * 3600 });
  eq(exceptionManager.getStatus().error, null, 'a valid aircraft sample clears the previous exception');
  exceptionManager.stop();
}
{
  // MSFS 2024 can return a TITLE string shorter than 256 bytes.
  const shortTitleHandle = fakeSimConnectHandle();
  const shortTitleFlight = buildFlight();
  let shortTitleNow = shortTitleFlight.samples[0].t;
  const shortTitleManager = new TelemetryManager({
    supported: true,
    airports,
    now: () => shortTitleNow,
    retryMs: 60000,
    openSimConnect: async () => ({ recvOpen: { applicationName: 'MSFS Short Title' }, handle: shortTitleHandle }),
  });
  shortTitleManager.start();
  await new Promise((resolve) => setTimeout(resolve, 30));
  shortTitleManager.arm({
    flightId: 'flt_short_title',
    origin: 'LHR',
    destination: 'CDG',
    startedAt: '2026-12-23T11:55:00.000Z',
    aircraftCode: 'A320',
  });
  emitSimObjectData(shortTitleHandle, shortTitleFlight.samples[0], { year: 2026, month: 12, day: 23, seconds: 12 * 3600 }, 'Airbus A220-300', 248);
  const shortTitleStatus = shortTitleManager.getStatus();
  eq(shortTitleStatus.error, null, 'a title shorter than 256 bytes does not fail the sample');
  ok(shortTitleStatus.live && shortTitleStatus.live.gsKt === shortTitleFlight.samples[0].gsKt, 'live telemetry loads with a short title');
  eq(shortTitleStatus.simAircraftTitle, 'Airbus A220-300', 'a short aircraft title is still read');
  emitSimObjectData(shortTitleHandle, shortTitleFlight.samples[0], { year: 2026, month: 12, day: 23, seconds: 12 * 3600 }, 'Airbus A220-300', 0);
  const noTitleStatus = shortTitleManager.getStatus();
  eq(noTitleStatus.error, null, 'a packet with no TITLE bytes still loads the sample');
  ok(noTitleStatus.live && noTitleStatus.live.gsKt === shortTitleFlight.samples[0].gsKt, 'live telemetry loads with no title bytes');
  eq(noTitleStatus.simAircraftTitle, 'Airbus A220-300', 'a packet with no title bytes keeps the last known title');
  shortTitleManager.stop();
}
{
  // A TITLE read that fails does not reject the rest of the aircraft sample.
  const badTitleHandle = fakeSimConnectHandle();
  const badTitleFlight = buildFlight();
  const badTitleManager = new TelemetryManager({
    supported: true,
    airports,
    now: () => badTitleFlight.samples[0].t,
    retryMs: 60000,
    openSimConnect: async () => ({ recvOpen: { applicationName: 'MSFS Bad Title' }, handle: badTitleHandle }),
  });
  badTitleManager.start();
  await new Promise((resolve) => setTimeout(resolve, 30));
  const floats = [
    badTitleFlight.samples[0].lat,
    badTitleFlight.samples[0].lon,
    badTitleFlight.samples[0].aglFt,
    badTitleFlight.samples[0].iasKt,
    badTitleFlight.samples[0].gsKt,
    badTitleFlight.samples[0].vsFpm,
    badTitleFlight.samples[0].heading,
    badTitleFlight.samples[0].tdNormalVelocityFps,
    badTitleFlight.samples[0].lat * (Math.PI / 180),
    badTitleFlight.samples[0].lon * (Math.PI / 180),
    badTitleFlight.samples[0].heading,
    0,
    1,
    100,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    0,
    100,
  ];
  const ints = [
    badTitleFlight.samples[0].onGround ? 1 : 0,
    1,
    1,
    0,
    0,
    0,
    0,
    2026,
    12,
    23,
  ];
  let badFi = 0;
  let badIi = 0;
  badTitleHandle.emit('simObjectData', {
    requestID: 2,
    data: {
      readFloat64: () => floats[badFi++],
      readInt32: () => ints[badIi++],
      readString256: () => {
        throw new RangeError('Illegal offset: 0 <= 212 (+256) <= 460');
      },
      readString: () => {
        throw new RangeError('Illegal offset: 0 <= 212 (+240) <= 460');
      },
      remaining: () => 240,
    },
  });
  const badTitleStatus = badTitleManager.getStatus();
  eq(badTitleStatus.error, null, 'a failing TITLE read does not reject the sample');
  ok(badTitleStatus.live && badTitleStatus.live.gsKt === badTitleFlight.samples[0].gsKt, 'live telemetry loads when TITLE cannot be read');
  eq(badTitleStatus.simAircraftTitle, null, 'an unreadable title leaves the title empty');
  badTitleManager.stop();
}
{
  // A short ATC MODEL packet keeps the last known model and still loads the main sample.
  const atcHandle = fakeSimConnectHandle();
  const atcFlight = buildFlight();
  const atcManager = new TelemetryManager({
    supported: true,
    airports,
    now: () => atcFlight.samples[0].t,
    retryMs: 60000,
    openSimConnect: async () => ({ recvOpen: { applicationName: 'MSFS ATC Model' }, handle: atcHandle }),
  });
  atcManager.start();
  await new Promise((resolve) => setTimeout(resolve, 30));
  emitAtcModelData(atcHandle, 'ATCCOM.AC_MODEL A319.0.text', 248);
  eq(atcManager.getStatus().error, null, 'a shorter ATC model packet does not set an error');
  eq(atcManager.getStatus().simAircraftAtcModel, 'ATCCOM.AC_MODEL A319.0.text', 'a shorter ATC model packet is still read');
  emitAtcModelData(atcHandle, '', 0);
  eq(atcManager.getStatus().error, null, 'a packet with no ATC model bytes does not set an error');
  eq(atcManager.getStatus().simAircraftAtcModel, 'ATCCOM.AC_MODEL A319.0.text', 'a packet with no ATC model bytes keeps the last known model');
  emitSimObjectData(atcHandle, atcFlight.samples[0]);
  ok(atcManager.getStatus().live?.gsKt === atcFlight.samples[0].gsKt, 'the main sample loads with a separate ATC model definition');
  atcManager.stop();
}
{
  // End-to-end: an obfuscated Fenix title plus ATC model completes a tracked sector.
  const fenixHandle = fakeSimConnectHandle();
  const fenixFlight = buildFlight({ aircraftTitle: 'O1AEWF' });
  let fenixNow = fenixFlight.samples[0].t;
  const fenixManager = new TelemetryManager({
    supported: true,
    airports,
    now: () => fenixNow,
    retryMs: 60000,
    openSimConnect: async () => ({ recvOpen: { applicationName: 'MSFS Fenix' }, handle: fenixHandle }),
  });
  fenixManager.start();
  await new Promise((resolve) => setTimeout(resolve, 30));
  fenixManager.arm({
    flightId: 'flt_fenix',
    origin: 'LHR',
    destination: 'CDG',
    startedAt: '2026-12-23T11:55:00.000Z',
    aircraftCode: 'A320',
  });
  for (const sample of fenixFlight.samples) {
    fenixNow = sample.t;
    emitAtcModelData(fenixHandle, 'ATCCOM.AC_MODEL A319.0.text');
    emitSimObjectData(fenixHandle, sample, { year: 2026, month: 12, day: 23, seconds: 12 * 3600 }, 'O1AEWF');
  }
  const fenixStatus = fenixManager.getStatus();
  eq(fenixStatus.session.state, 'complete', 'Fenix A319 with title O1AEWF completes through the ATC model');
  eq(fenixStatus.simAircraftTitle, 'O1AEWF', 'the encrypted Fenix title is still shown as reported');
  eq(fenixStatus.simAircraftAtcModel, 'ATCCOM.AC_MODEL A319.0.text', 'the Fenix ATC model is reported');
  eq(fenixStatus.session.aircraftTitle, 'O1AEWF', 'the session keeps the reported title for verification');
  eq(fenixStatus.session.aircraftRatingId, 'a320', 'the Fenix A320 family rating is recorded');
  eq(fenixStatus.session.verification.aircraftTitle, 'O1AEWF', 'the verification record signs the reported title');
  fenixManager.stop();
}
{
  // A packet that is short before TITLE gets a clear error in the telemetry card.
  const shortPacketHandle = fakeSimConnectHandle();
  const shortPacketManager = new TelemetryManager({
    supported: true,
    airports,
    retryMs: 60000,
    openSimConnect: async () => ({ recvOpen: { applicationName: 'MSFS Short Packet' }, handle: shortPacketHandle }),
  });
  shortPacketManager.start();
  await new Promise((resolve) => setTimeout(resolve, 30));
  shortPacketHandle.emit('simObjectData', {
    requestID: 2,
    data: {
      readFloat64: () => {
        throw new RangeError('Illegal offset: 0 <= 120 (+8) <= 120');
      },
      readInt32: () => 0,
      remaining: () => 120,
    },
  });
  eq(
    shortPacketManager.getStatus().error,
    'Telemetry data could not be read: the aircraft data packet was shorter than the expected 272 bytes.',
    'a packet that is short before TITLE shows a clear error',
  );
  shortPacketManager.stop();
}

// ── 10. One-time filing tokens and signed receipts ─────────────────────────
console.log('One-time filing tokens and receipts');
function completedManager({ receipts, offsetMs = 0 }) {
  const flight = runFlight();
  const issuedAtMs = Date.parse(flight.session.tokenIssuedAt);
  const manager = new TelemetryManager({
    supported: false,
    airports,
    now: () => issuedAtMs + offsetMs,
    receipts,
  });
  manager.tracker.session = structuredClone(flight.tracker.session);
  return { manager, flight };
}
function claimRequest(session, overrides = {}) {
  return {
    sessionId: session.id,
    token: session.filingToken,
    flightId: session.flightId,
    origin: session.origin,
    destination: session.destination,
    metrics: JSON.parse(JSON.stringify(session.metrics)),
    ...overrides,
  };
}
{
  const receipts = new ReceiptAuthority({ secret: 'turnaround-token-test-key' });
  const { manager } = completedManager({ receipts });
  const session = manager.getStatus().session;
  ok(typeof session.filingToken === 'string' && session.filingToken.length >= 32, 'finished tracked flight gets a random one-time token');
  ok(session.tokenIssuedAt, 'token issue time is reported');
  eq(session.state, 'complete', 'session waits for the token exchange');

  const request = claimRequest(session);
  const claimed = manager.claim(request);
  ok(claimed.verification.verified === true && claimed.verification.source === 'simconnect', 'valid token returns a verified SimConnect record');
  eq(claimed.verification.logId, claimed.logId, 'claim issues a log ID tied to the receipt');
  eq(claimed.verification.flightId, 'flt_test', 'receipt covers the tracked flight ID');
  eq(claimed.verification.sessionId, session.id, 'receipt covers the tracked session ID');
  eq(claimed.verification.metrics.fpm, session.metrics.fpm, 'receipt covers the tracked landing metrics');
  ok(claimed.verification.landingData?.contacts?.length >= 1, 'receipt covers the landing contact details');
  ok(
    !receipts.verify({ ...claimed.verification, landingData: { ...claimed.verification.landingData, peakG: 9.99 } }),
    'edited landing contact data in a stored PIREP breaks the receipt',
  );
  eq(claimed.verification.aircraftTitle, 'FlyByWire A32NX', 'receipt covers the MSFS aircraft title from takeoff');
  eq(claimed.verification.aircraftRatingId, 'a320', 'receipt covers the matched aircraft type rating');
  eq(claimed.verification.maxSimRate, 1, 'receipt covers the simulator rate');
  ok(!receipts.verify({ ...claimed.verification, maxSimRate: 4 }), 'edited simulator rate in a stored PIREP breaks the receipt');
  ok(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(claimed.verification.receipt), 'claim returns a server-signed receipt');
  ok(receipts.verify(claimed.verification), 'server receipt verifies against the signing key');
  ok(!receipts.verify({ ...claimed.verification, aircraftTitle: 'PMDG 737-800' }), 'edited aircraft title in a stored PIREP breaks the receipt');
  const editedMetrics = { ...claimed.verification, metrics: { ...claimed.verification.metrics, fpm: claimed.verification.metrics.fpm + 1 } };
  ok(!receipts.verify(editedMetrics), 'edited metrics in a stored PIREP break the receipt');
  const editedApproach = { ...claimed.verification, approach: { ...claimed.verification.approach, maxBankDeg: 45 } };
  ok(!receipts.verify(editedApproach), 'edited approach data in a stored PIREP breaks the receipt');
  const editedWind = { ...claimed.verification, wind: { ...claimed.verification.wind, speedKt: 2 } };
  ok(!receipts.verify(editedWind), 'edited wind data in a stored PIREP breaks the receipt');
  eq(claimed.status.session.filingToken, null, 'filing token is cleared after the claim');
  eq(claimed.status.session.verification, null, 'unsigned verification is cleared after the claim');
  eq(claimed.status.session.state, 'complete', 'claimed session remains complete until acknowledged');

  assert.throws(() => manager.claim(request), /already used or expired/);
  checks += 1;
  console.log('  ok  reusing a claimed token is rejected');
  eq(manager.getStatus().session.state, 'failed', 'reused token ends the session');
  eq(manager.getStatus().session.verification, null, 'failed session has no verification');
}
{
  const receipts = new ReceiptAuthority({ secret: 'turnaround-token-test-key' });
  const flight = runJoinedFlight();
  const issuedAtMs = Date.parse(flight.session.tokenIssuedAt);
  const manager = new TelemetryManager({ supported: false, airports, now: () => issuedAtMs, receipts });
  manager.tracker.session = structuredClone(flight.tracker.session);
  const claimed = manager.claim(claimRequest(manager.getStatus().session));
  eq(claimed.verification.joinedInFlight, true, 'claim signs the joined-in-flight flag');
  ok(receipts.verify(claimed.verification), 'joined-in-flight receipt verifies');
  ok(!receipts.verify({ ...claimed.verification, joinedInFlight: undefined }), 'removing joinedInFlight breaks the receipt');
  checks += 1;
  console.log('  ok  edited joined-in-flight flag breaks the receipt');
}
{
  const receipts = new ReceiptAuthority({ secret: 'turnaround-token-test-key' });
  const { manager } = completedManager({ receipts });
  const session = manager.getStatus().session;
  assert.throws(() => manager.claim(claimRequest(session, { token: 'not-the-token' })), /not valid for this flight/);
  checks += 1;
  console.log('  ok  wrong one-time token is rejected');
  eq(manager.getStatus().session.state, 'failed', 'wrong token ends the session');
}
{
  const receipts = new ReceiptAuthority({ secret: 'turnaround-token-test-key' });
  const { manager } = completedManager({ receipts });
  const session = manager.getStatus().session;
  assert.throws(() => manager.claim(claimRequest(session, { token: '' })), /not valid for this flight/);
  checks += 1;
  console.log('  ok  missing one-time token is rejected');
}
{
  const receipts = new ReceiptAuthority({ secret: 'turnaround-token-test-key' });
  const { manager } = completedManager({ receipts, offsetMs: FILING_TOKEN_TTL_MS + 1 });
  const session = manager.getStatus().session;
  const before = session.filingToken;
  assert.throws(() => manager.claim(claimRequest(session)), /token expired/);
  checks += 1;
  console.log('  ok  expired one-time token is rejected');
  eq(manager.getStatus().session.state, 'failed', 'expired token ends the session');
  eq(manager.getStatus().session.filingToken, null, 'expired token is removed');
  ok(before !== null, 'token existed before expiry');
}
{
  const receipts = new ReceiptAuthority({ secret: 'turnaround-token-test-key' });
  const { manager } = completedManager({ receipts, offsetMs: FILING_TOKEN_TTL_MS });
  const claimed = manager.claim(claimRequest(manager.getStatus().session));
  ok(claimed.verification.verified, 'token still works at the end of its lifetime');
}
for (const testCase of [
  { name: 'flight ID mismatch', override: { flightId: 'flt_other' }, pattern: /match the tracked flight/ },
  { name: 'origin mismatch', override: { origin: 'JFK' }, pattern: /match the tracked route/ },
  { name: 'destination mismatch', override: { destination: 'JFK' }, pattern: /match the tracked route/ },
  { name: 'edited landing metric', override: { metrics: null }, pattern: /landing metrics do not match/ },
]) {
  const receipts = new ReceiptAuthority({ secret: 'turnaround-token-test-key' });
  const { manager } = completedManager({ receipts });
  const session = manager.getStatus().session;
  const override = { ...testCase.override };
  if (override.metrics === null) override.metrics = { ...session.metrics, fpm: session.metrics.fpm + 1 };
  assert.throws(() => manager.claim(claimRequest(session, override)), testCase.pattern);
  checks += 1;
  console.log(`  ok  ${testCase.name} is rejected`);
  eq(manager.getStatus().session.state, 'failed', `${testCase.name} ends the session`);
}
{
  const receipts = new ReceiptAuthority({ secret: 'turnaround-token-test-key' });
  const { manager } = completedManager({ receipts });
  const session = manager.getStatus().session;
  assert.throws(() => manager.claim(claimRequest(session, { sessionId: 'other-session' })), /No completed flight/);
  checks += 1;
  console.log('  ok  claim for another session ID is rejected');
  eq(manager.getStatus().session.state, 'complete', 'unknown session ID does not end the real session');
  ok(manager.claim(claimRequest(manager.getStatus().session)).verification.verified, 'real token still works after a wrong session ID');
}
{
  const { manager } = completedManager({ receipts: null });
  assert.throws(() => manager.claim(claimRequest(manager.getStatus().session)), /not configured/);
  checks += 1;
  console.log('  ok  claim without receipt signing is rejected');
}
{
  const receipts = new ReceiptAuthority({ secret: 'turnaround-token-test-key' });
  const manager = new TelemetryManager({ supported: false, airports, receipts });
  assert.throws(() => manager.claim({ sessionId: 'missing' }), /No completed flight/);
  checks += 1;
  console.log('  ok  claim without a completed tracked flight is rejected');
}

console.log(`\nTelemetry checks passed (${checks} assertions).`);
