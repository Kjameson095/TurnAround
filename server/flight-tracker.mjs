// Pure flight-tracking state machine used for automatic PIREP import.
// It receives simulated-aircraft samples from server/telemetry.mjs (or tests) and
// turns a tracked sector into landing metrics plus a verification record.
import { randomBytes, randomUUID } from 'node:crypto';
import { aircraftModelLabel, matchAircraftTitle, ratingNameForId } from './aircraft-match.mjs';
import {
  accumulateRealism,
  finaliseRealism,
  newRealismAccumulator,
  realismChecksFor,
  realismPhase,
} from './realism.mjs';

export const NM_TO_FT = 6076.12;
export const FILING_TOKEN_TTL_MS = 30 * 60 * 1000;
const EARTH_RADIUS_NM = 3440.065;
const ORIGIN_AIRPORT_RADIUS_NM = 5;
const ORIGIN_RUNWAY_RADIUS_NM = 2.5;
// Time acceleration moves the aircraft faster per real second. 3,600 kt leaves
// room for 4x acceleration on a 600 kt ground speed while still catching teleports.
const JUMP_SPEED_KT = 3600;
const JUMP_FAIL_NM = 50;
const MAX_JUMPS = 3;
const BOUNCE_MAX_AGL_FT = 400;
const ROLLOUT_MAX_MS = 180000;
// Landing detector thresholds, adapted from Butter (MIT, abaza738/butter).
const ARM_AIRBORNE_S = 5;
const ARM_AGL_FT = 50;
const G_WINDOW_S = 1;
const VS_LOOKBACK_S = 0.5;
const BOUNCE_MIN_AIR_S = 0.4;
const BOUNCE_WINDOW_S = 10;
const GO_AROUND_AIR_S = 10;
const FULL_STOP_KT = 30;
const MAX_CONTACTS = 8;
const RING_SIZE = 128;
const TOUCHDOWN_MAX_CENTERLINE_FT = 250;
const TOUCHDOWN_EDGE_MARGIN_FT = 200;
const MIN_AIRBORNE_AGL_FT = 100;
const JOIN_MIN_ORIGIN_NM = 15;
const JOIN_MIN_REMAINING_FRACTION = 0.5;

const toRad = (deg) => (deg * Math.PI) / 180;

function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

function finiteNumber(value) {
  if (value === undefined || value === null || value === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function iso(ms) {
  return new Date(ms).toISOString();
}

export function haversineNm(lat1, lon1, lat2, lon2) {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_NM * Math.asin(Math.min(1, Math.sqrt(a)));
}

/** Project a point onto a runway end: distance along the runway from the threshold and offset from centerline. */
export function offsetFromThreshold(end, lat, lon) {
  const cosLat = Math.cos(toRad(end.thresholdLat));
  const northNm = (lat - end.thresholdLat) * 60;
  const eastNm = (lon - end.thresholdLon) * 60 * cosLat;
  const heading = toRad(end.heading);
  const alongNm = eastNm * Math.sin(heading) + northNm * Math.cos(heading);
  const crossNm = eastNm * Math.cos(heading) - northNm * Math.sin(heading);
  return {
    alongFt: alongNm * NM_TO_FT,
    centerlineFt: Math.abs(crossNm) * NM_TO_FT,
    signedCenterlineFt: crossNm * NM_TO_FT,
  };
}

function angleDifference(a, b) {
  let d = (a - b) % 360;
  if (d <= -180) d += 360;
  if (d > 180) d -= 360;
  return d;
}

function distanceFt(lat1, lon1, lat2, lon2) {
  return haversineNm(lat1, lon1, lat2, lon2) * NM_TO_FT;
}

function roundTo(value, digits) {
  const factor = 10 ** digits;
  const rounded = Math.round(value * factor) / factor;
  return rounded === 0 ? 0 : rounded;
}

function nearAirport(airport, lat, lon) {
  if (!airport) return false;
  if (haversineNm(airport.lat, airport.lon, lat, lon) <= ORIGIN_AIRPORT_RADIUS_NM) return true;
  for (const runway of airport.runways || []) {
    for (const end of runway.ends || []) {
      if (haversineNm(end.thresholdLat, end.thresholdLon, lat, lon) <= ORIGIN_RUNWAY_RADIUS_NM) return true;
    }
  }
  return false;
}

function headingDifference(a, b) {
  return Math.abs(((((a - b) % 360) + 540) % 360) - 180);
}

/**
 * Find the runway end a touchdown belongs to, using the destination airport's runway geometry.
 * When the aircraft heading is supplied, runway ends that point the other way are ignored so
 * opposite ends of the same runway cannot be confused near the far end.
 */
export function matchRunway(airport, lat, lon, aircraftHeading = null) {
  const ends = [];
  for (const runway of airport?.runways || []) {
    for (const end of runway.ends || []) ends.push({ ...end, lengthFt: runway.lengthFt, widthFt: runway.widthFt ?? 150 });
  }
  if (ends.length === 0) return { ok: false, reason: 'no-runway-data' };
  let best = null;
  for (const end of ends) {
    if (aircraftHeading !== null && Number.isFinite(aircraftHeading) && headingDifference(end.heading, aircraftHeading) > 90) continue;
    const offset = offsetFromThreshold(end, lat, lon);
    if (offset.alongFt < -TOUCHDOWN_EDGE_MARGIN_FT - 50 || offset.alongFt > end.lengthFt + TOUCHDOWN_EDGE_MARGIN_FT + 300) continue;
    if (offset.centerlineFt > 600) continue;
    if (!best || offset.centerlineFt < best.centerlineFt) best = { ...end, ...offset };
  }
  if (
    !best ||
    best.centerlineFt > TOUCHDOWN_MAX_CENTERLINE_FT ||
    best.alongFt < -TOUCHDOWN_EDGE_MARGIN_FT ||
    best.alongFt > best.lengthFt + TOUCHDOWN_EDGE_MARGIN_FT
  ) {
    return { ok: false, reason: 'off-runway' };
  }
  return {
    ok: true,
    ident: best.ident,
    heading: best.heading,
    lengthFt: best.lengthFt,
    widthFt: best.widthFt,
    thresholdLat: best.thresholdLat,
    thresholdLon: best.thresholdLon,
    displacedFt: best.displacedFt ?? 0,
    centerlineFt: best.centerlineFt,
    signedCenterlineFt: best.signedCenterlineFt,
    alongFt: best.alongFt,
  };
}

export class FlightTracker {
  constructor({ airports = {}, now = () => Date.now() } = {}) {
    this.airports = airports;
    this.now = now;
    this.session = null;
    this.live = null;
    this.lastSampleAt = null;
    this.sampleCount = 0;
  }

  arm({ flightId, origin, destination, startedAt, restart = false, expectedRatingId = null } = {}) {
    const id = typeof flightId === 'string' ? flightId.trim().slice(0, 128) : '';
    if (!id) throw new Error('A sector ID is required to arm telemetry.');
    const expected = typeof expectedRatingId === 'string' ? expectedRatingId.trim() : '';
    if (!expected) throw new Error('The flight aircraft type is required to arm telemetry.');
    const originCode = String(origin || '').trim().toUpperCase();
    const destinationCode = String(destination || '').trim().toUpperCase();
    const originAirport = this.airports[originCode];
    const destinationAirport = this.airports[destinationCode];
    if (!originAirport) throw new Error(`Unknown departure airport: ${originCode || '—'}.`);
    if (!destinationAirport) throw new Error(`Unknown arrival airport: ${destinationCode || '—'}.`);
    const start = typeof startedAt === 'string' && startedAt ? startedAt : iso(this.now());

    if (this.session && this.session.flightId === id && !restart) {
      return this.getSession();
    }

    this.session = {
      id: randomUUID(),
      flightId: id,
      origin: originCode,
      destination: destinationCode,
      originAirport,
      destinationAirport,
      startedAt: start,
      armedAt: iso(this.now()),
      expectedRatingId: expected,
      aircraftTitle: null,
      aircraftRatingId: null,
      state: 'waiting',
      originSeen: false,
      joinedInFlight: false,
      sawAirborne: false,
      takeoffAt: null,
      takeoffT: null,
      takeoffLat: null,
      takeoffLon: null,
      touchdownAt: null,
      rolloutAt: null,
      completedAt: null,
      touchdown: null,
      rollFt: 0,
      pathFt: 0,
      maxAglFt: 0,
      bounces: 0,
      goArounds: 0,
      jumpCount: 0,
      linkLosses: 0,
      maxSimRate: 1,
      failure: null,
      metrics: null,
      verification: null,
      filingToken: null,
      tokenIssuedAt: null,
      _lastT: null,
      _lastLat: null,
      _lastLon: null,
      _prevOnGround: null,
      _lastAirborneVsFpm: 0,
      _linkLost: false,
      _sawGround: false,
      _firstAirborneOriginNm: null,
      _landingArmed: false,
      _airborneSimT: null,
      _airborneAglReached: false,
      _landing: null,
      _ring: [],
      _simTLast: null,
      _approach: {
        seen: false,
        gearDown: true,
        flapsPercent: 100,
        spoilersPercent: 0,
        landingLights: true,
        maxBankDeg: 0,
        maxG: 1,
      },
      _realism: newRealismAccumulator(),
    };
    return this.getSession();
  }

  cancel() {
    this.session = null;
  }

  /** Tell the tracker the SimConnect link dropped so the first sample after reconnect resumes instead of looking like a jump. */
  noteLinkLost() {
    if (this.session && (this.session.state === 'airborne' || this.session.state === 'rollout')) {
      this.session._linkLost = true;
    }
  }

  ack(sessionId) {
    if (this.session && this.session.id === sessionId && this.session.state === 'complete') {
      this.session = null;
      return true;
    }
    return false;
  }

  getLive() {
    return this.live;
  }

  getSession() {
    const session = this.session;
    if (!session) return null;
    return {
      id: session.id,
      flightId: session.flightId,
      origin: session.origin,
      destination: session.destination,
      startedAt: session.startedAt,
      armedAt: session.armedAt,
      expectedRatingId: session.expectedRatingId,
      aircraftTitle: session.aircraftTitle,
      aircraftRatingId: session.aircraftRatingId,
      state: session.state,
      originSeen: session.originSeen || session.state !== 'waiting',
      joinedInFlight: Boolean(session.joinedInFlight),
      takeoffAt: session.takeoffAt,
      touchdownAt: session.touchdownAt,
      rolloutAt: session.rolloutAt,
      completedAt: session.completedAt,
      pathNm: Math.round((session.pathFt / NM_TO_FT) * 10) / 10,
      maxAglFt: Math.round(session.maxAglFt),
      goArounds: session.goArounds,
      bounces: session.bounces,
      linkLosses: session.linkLosses,
      maxSimRate: session.maxSimRate,
      runway: session.touchdown?.runway ?? null,
      metrics: session.metrics,
      verification: session.state === 'complete' ? session.verification : null,
      filingToken: session.state === 'complete' ? session.filingToken : null,
      tokenIssuedAt: session.state === 'complete' && session.tokenIssuedAt !== null ? iso(session.tokenIssuedAt) : null,
      failure: session.failure,
    };
  }

  /** Clear a used one-time token and the unsigned verification. */
  consumeFilingToken(sessionId) {
    const session = this.session;
    if (!session || session.id !== sessionId || session.state !== 'complete' || !session.filingToken) return false;
    session.filingToken = null;
    session.verification = null;
    return true;
  }

  /** End a completed session when its verification token cannot be used. */
  expireVerification(sessionId, message, t = this.now()) {
    const session = this.session;
    if (!session || session.id !== sessionId || session.state !== 'complete') return false;
    session.state = 'failed';
    session.failure = { message: String(message || 'Telemetry verification failed.'), at: iso(t) };
    session.metrics = null;
    session.verification = null;
    session.filingToken = null;
    session.tokenIssuedAt = null;
    return true;
  }

  sample(input = {}) {
    const t = finiteNumber(input.t) ?? this.now();
    const lat = finiteNumber(input.lat);
    const lon = finiteNumber(input.lon);
    if (lat === null || lon === null || Math.abs(lat) > 90 || Math.abs(lon) > 180) return;

    const aglFt = finiteNumber(input.aglFt) ?? 0;
    // MSFS can briefly report SIM ON GROUND as true after lift-off. Treat a sample
    // well above the ground as airborne so a stuck flag cannot hold the takeoff wait.
    const onGround = Boolean(input.onGround) && aglFt <= 20;

    const sample = {
      t,
      lat,
      lon,
      aglFt,
      iasKt: Math.max(0, finiteNumber(input.iasKt) ?? 0),
      gsKt: Math.max(0, finiteNumber(input.gsKt) ?? 0),
      vsFpm: finiteNumber(input.vsFpm) ?? 0,
      heading: finiteNumber(input.heading) ?? 0,
      onGround,
      tdNormalVelocityFps: finiteNumber(input.tdNormalVelocityFps),
      tdLatDeg: finiteNumber(input.tdLatDeg),
      tdLonDeg: finiteNumber(input.tdLonDeg),
      tdHeading: finiteNumber(input.tdHeading),
      bankDeg: Math.abs(finiteNumber(input.bankDeg) ?? 0),
      bankSignedDeg: -(finiteNumber(input.bankDeg) ?? 0),
      pitchDeg: finiteNumber(input.pitchDeg) ?? 0,
      velocityXFps: finiteNumber(input.velocityXFps) ?? 0,
      velocityZFps: finiteNumber(input.velocityZFps) ?? 0,
      accelYFps2: finiteNumber(input.accelYFps2) ?? 0,
      weightKg: finiteNumber(input.weightKg),
      flapsIndex: finiteNumber(input.flapsIndex),
      flapsPositions: finiteNumber(input.flapsPositions),
      slew: Boolean(input.slew),
      simRate: Math.max(1, finiteNumber(input.simRate) ?? 1),
      simTime: finiteNumber(input.simTime) ?? t / 1000,
      hasSimTime: finiteNumber(input.simTime) !== null,
      gForce: finiteNumber(input.gForce) ?? 1,
      flapsPercent: clamp(finiteNumber(input.flapsPercent) ?? 100, 0, 100),
      spoilersPercent: clamp(finiteNumber(input.spoilersPercent) ?? 0, 0, 100),
      gearDown: input.gearDown === undefined ? true : Boolean(input.gearDown),
      landingLights: input.landingLights === undefined ? true : Boolean(input.landingLights),
      taxiLights: input.taxiLights === undefined ? false : Boolean(input.taxiLights),
      strobeLights: input.strobeLights === undefined ? false : Boolean(input.strobeLights),
      beaconLights: input.beaconLights === undefined ? false : Boolean(input.beaconLights),
      navLights: input.navLights === undefined ? false : Boolean(input.navLights),
      windDirection: finiteNumber(input.windDirection),
      windSpeedKt: finiteNumber(input.windSpeedKt),
      aircraftTitle: typeof input.aircraftTitle === 'string' ? input.aircraftTitle : null,
      aircraftAtcModel: typeof input.aircraftAtcModel === 'string' ? input.aircraftAtcModel : null,
    };
    const vx = finiteNumber(input.velocityXFps);
    const vz = finiteNumber(input.velocityZFps);
    sample.trackDeg = vx !== null && vz !== null && vx * vx + vz * vz > 1
      ? ((Math.atan2(vx, vz) * 180) / Math.PI + 360) % 360
      : sample.heading;

    this.sampleCount += 1;
    this.lastSampleAt = t;
    this.live = {
      lat: Number(lat.toFixed(6)),
      lon: Number(lon.toFixed(6)),
      aglFt: Math.round(sample.aglFt),
      iasKt: Math.round(sample.iasKt),
      gsKt: Math.round(sample.gsKt),
      vsFpm: Math.round(sample.vsFpm),
      heading: Math.round(((sample.heading % 360) + 360) % 360),
      onGround: sample.onGround,
      landingLights: sample.landingLights,
      taxiLights: sample.taxiLights,
      strobeLights: sample.strobeLights,
      beaconLights: sample.beaconLights,
      navLights: sample.navLights,
      gearDown: sample.gearDown,
      flapsPercent: Math.round(sample.flapsPercent),
      spoilersPercent: Math.round(sample.spoilersPercent),
    };

    const session = this.session;
    if (!session || session.state === 'complete' || session.state === 'failed') return;

    if (session.state === 'airborne' || session.state === 'rollout') {
      const rate = Math.round(clamp(sample.simRate, 1, 16) * 100) / 100;
      if (rate > session.maxSimRate) session.maxSimRate = rate;
    }

    if (sample.slew && (session.state === 'airborne' || session.state === 'rollout')) {
      this._fail(session, 'Slew mode was active during the flight. Telemetry cannot verify this flight.', sample.t);
      return;
    }
    if (session._simTLast !== null && sample.simTime < session._simTLast - 0.05) {
      // The simulator clock moved back: a time-of-day change or a replay rewind.
      if (session.state === 'rollout') {
        this._fail(session, 'Simulator time changed during landing rollout. Telemetry cannot verify this landing. Restart tracking.', sample.t);
        return;
      }
      // Drop the landing detector state and re-arm from the current frame.
      session._ring = [];
      session._landing = null;
      session._landingArmed = false;
      session._airborneSimT = sample.simTime;
      session._airborneAglReached = sample.aglFt >= ARM_AGL_FT;
    }
    if (session._simTLast !== null && sample.hasSimTime && sample.simTime === session._simTLast) {
      // Paused simulator: repeated identical frames do not move the flight forward.
      return;
    }
    session._simTLast = sample.simTime;
    if (session.state === 'airborne' || session.state === 'rollout') {
      this._pushRing(session, sample);
    }

    const phase = realismPhase({
      live: sample,
      sessionState: session.state,
      takeoffAtMs: session.takeoffT,
      originAirport: session.originAirport,
      destinationAirport: session.destinationAirport,
      nowMs: t,
    });
    accumulateRealism(session._realism, realismChecksFor(sample, phase), t);

    if (session.state === 'waiting') this._sampleWaiting(session, sample);
    else if (session.state === 'airborne') this._sampleAirborne(session, sample);
    else if (session.state === 'rollout') this._sampleRollout(session, sample);
  }

  _sampleWaiting(session, sample) {
    if (sample.onGround) {
      session._sawGround = true;
      if (nearAirport(session.originAirport, sample.lat, sample.lon)) {
        session.originSeen = true;
      } else if (
        !session.originSeen &&
        session.sawAirborne &&
        sample.aglFt < 100 &&
        nearAirport(session.destinationAirport, sample.lat, sample.lon)
      ) {
        this._fail(
          session,
          `Telemetry did not record a takeoff from ${session.origin}. Start the sector on the ground at ${session.origin} before takeoff.`,
          sample.t,
        );
        return;
      }
      session._prevOnGround = true;
      return;
    }

    // Airborne samples before a takeoff has been observed at the origin.
    if (!session.originSeen) {
      if (sample.aglFt > MIN_AIRBORNE_AGL_FT) session.sawAirborne = true;
      const originDistance = haversineNm(session.originAirport.lat, session.originAirport.lon, sample.lat, sample.lon);
      const nearOrigin = nearAirport(session.originAirport, sample.lat, sample.lon);
      if (session._firstAirborneOriginNm === null) session._firstAirborneOriginNm = originDistance;
      if (nearOrigin && sample.aglFt <= 2 && sample.gsKt < 40) {
        // The sim reported the aircraft as airborne while it is still on the ground
        // at the departure airport. Keep waiting for the real lift-off.
        session.originSeen = true;
        session._prevOnGround = true;
        return;
      }
      if (nearOrigin && sample.aglFt >= 20 && sample.aglFt <= 3000 && sample.gsKt >= 40) {
        // Tracking armed or first sampled during the initial climb: the aircraft is
        // low over the departure airport, so accept this as the origin takeoff.
        session.originSeen = true;
      } else if (
        !session._sawGround &&
        session._firstAirborneOriginNm > JOIN_MIN_ORIGIN_NM &&
        haversineNm(sample.lat, sample.lon, session.destinationAirport.lat, session.destinationAirport.lon) >=
          haversineNm(session.originAirport.lat, session.originAirport.lon, session.destinationAirport.lat, session.destinationAirport.lon) *
            JOIN_MIN_REMAINING_FRACTION
      ) {
        // Tracking was armed after takeoff: the first sample is already airborne,
        // well clear of the departure airport and at least half the route remains.
        // Track the rest of the flight from here.
        session.joinedInFlight = true;
        session.originSeen = true;
      } else {
        session._prevOnGround = false;
        return;
      }
    }

    // Still skimming the runway on the ground flag flicker; wait for a real lift-off.
    if (sample.aglFt < 20 && sample.gsKt < 30) return;

    // Check the MSFS aircraft title at takeoff before accepting the flight.
    const titleStage = session.joinedInFlight ? 'in flight' : 'at takeoff';
    const checked = this._checkAircraftTitle(session, sample, titleStage);
    if (!checked) return;
    session.aircraftTitle = checked.title;
    session.aircraftRatingId = checked.matched.ratingId;

    session.state = 'airborne';
    session.takeoffAt = iso(sample.t);
    session.takeoffT = sample.t;
    session.takeoffLat = sample.lat;
    session.takeoffLon = sample.lon;
    session.pathFt = 0;
    session.rollFt = 0;
    session.maxAglFt = Math.max(0, sample.aglFt);
    session._lastT = sample.t;
    session._lastLat = sample.lat;
    session._lastLon = sample.lon;
    session._prevOnGround = false;
    session._lastAirborneVsFpm = sample.vsFpm;
    session._airborneSimT = sample.simTime;
    session._airborneAglReached = sample.aglFt >= ARM_AGL_FT;
    session._landingArmed = false;
    session._landing = null;
    session._ring = [];
  }

  _checkAircraftTitle(session, sample, stage) {
    const expectedName = ratingNameForId(session.expectedRatingId);
    const title = typeof sample.aircraftTitle === 'string' ? sample.aircraftTitle.trim().slice(0, 160) : '';
    const atcModel = typeof sample.aircraftAtcModel === 'string' ? sample.aircraftAtcModel.trim().slice(0, 160) : '';
    const reported = title || atcModel;
    if (!reported) {
      this._fail(
        session,
        `MSFS did not report an aircraft title ${stage}, so the aircraft cannot be verified. This sector needs the ${expectedName}. The verified PIREP is blocked. Restart tracking in a matching aircraft.`,
        sample.t,
      );
      return null;
    }
    // MSFS 2024 can hide the title of an encrypted add-on behind a short code.
    // Fall back to the ATC model (for example "ATCCOM.AC_MODEL A319.0.text").
    const titleMatch = matchAircraftTitle(title);
    const matched = titleMatch || (atcModel ? matchAircraftTitle(atcModel) : null);
    if (!matched) {
      const modelNote = title && atcModel ? ` (ATC model "${atcModel}")` : '';
      this._fail(
        session,
        `MSFS reports "${reported}"${modelNote} ${stage}, which is not a recognized aircraft for TurnAround. This sector needs the ${expectedName}. The verified PIREP is blocked. Restart tracking in a matching aircraft.`,
        sample.t,
      );
      return null;
    }
    const identity = titleMatch ? title : aircraftModelLabel(atcModel);
    if (matched.ratingId !== session.expectedRatingId) {
      const switched = stage === 'at takeoff' ? '' : ' The aircraft may have changed during the flight.';
      this._fail(
        session,
        `MSFS reports ${matched.ratingName} ("${identity}") ${stage}, but this sector needs the ${expectedName}.${switched} The verified PIREP is blocked. Restart tracking in a matching aircraft.`,
        sample.t,
      );
      return null;
    }
    return { title: identity, matched };
  }

  _currentLatchFpm(sample) {
    if (sample.tdNormalVelocityFps === null || !Number.isFinite(sample.tdNormalVelocityFps)) return 0;
    return Math.abs(sample.tdNormalVelocityFps) * 60;
  }

  _pushRing(session, sample) {
    session._ring.push({ simT: sample.simTime, vsFpm: sample.vsFpm, latchFpm: this._currentLatchFpm(sample) });
    if (session._ring.length > RING_SIZE) session._ring.shift();
  }

  _minVsSince(session, t0) {
    let minimum = 0;
    for (let i = session._ring.length - 1; i >= 0; i -= 1) {
      if (session._ring[i].simT < t0) break;
      minimum = Math.min(minimum, session._ring[i].vsFpm);
    }
    return minimum;
  }

  _latchAt(session, t0) {
    const ring = session._ring;
    if (ring.length === 0) return -1;
    for (let i = ring.length - 1; i >= 0; i -= 1) {
      if (ring[i].simT <= t0) return ring[i].latchFpm;
    }
    return ring[0].latchFpm;
  }

  _takeRate(session, sample, contact) {
    if (!contact._ratePending) return;
    const current = this._currentLatchFpm(sample);
    // A fresh simulator touchdown latch is positive, plausible, and different from
    // the value held 0.5 s before contact. Otherwise the vertical-speed fallback stands.
    if (current > 0.05 && current <= 6000 && Math.abs(current - contact._latchBefore) > 0.05) {
      contact.rateFpm = current;
      contact.rateSource = 'touchdown';
      contact._ratePending = false;
    }
  }

  _closeGWindow(session) {
    const landing = session._landing;
    if (!landing || !landing.gWindowOpen) return;
    const contact = landing.contacts[landing.contacts.length - 1];
    if (contact && contact._ratePending) {
      contact.rateFpm = contact._vsFallback;
      contact.rateSource = 'vs';
      contact._ratePending = false;
    }
    landing.gWindowOpen = false;
  }

  _beginContact(session, sample, airBefore, runwayEnd, touchdownPoint = null) {
    const landing = session._landing;
    const lat = touchdownPoint ? touchdownPoint.lat : sample.lat;
    const lon = touchdownPoint ? touchdownPoint.lon : sample.lon;
    const headingTrue = touchdownPoint ? touchdownPoint.heading : sample.heading;
    let pastThresholdFt = null;
    let centrelineOffsetFt = null;
    if (runwayEnd) {
      const offset = offsetFromThreshold(runwayEnd, lat, lon);
      const withinHeading = Math.abs(angleDifference(headingTrue, runwayEnd.heading)) <= 30;
      const withinRunway =
        offset.alongFt >= -TOUCHDOWN_EDGE_MARGIN_FT &&
        offset.alongFt <= runwayEnd.lengthFt + TOUCHDOWN_EDGE_MARGIN_FT &&
        Math.abs(offset.signedCenterlineFt) <= Math.max(100, (runwayEnd.widthFt ?? 150) / 2);
      if ((withinHeading && withinRunway) || touchdownPoint) {
        pastThresholdFt = offset.alongFt - (runwayEnd.displacedFt ?? 0);
        centrelineOffsetFt = offset.signedCenterlineFt;
      }
    }
    const windDirection = sample.windDirection;
    const windSpeedKt = sample.windSpeedKt;
    let headwindKt = 0;
    let crosswindKt = 0;
    if (windDirection !== null && windSpeedKt !== null) {
      const windAngle = toRad(windDirection - headingTrue);
      headwindKt = windSpeedKt * Math.cos(windAngle);
      crosswindKt = windSpeedKt * Math.sin(windAngle);
    }
    const contact = {
      _simT: sample.simTime,
      airBeforeS: airBefore === null ? null : roundTo(airBefore, 2),
      rateFpm: 0,
      rateSource: 'vs',
      _ratePending: true,
      _latchBefore: this._latchAt(session, sample.simTime - VS_LOOKBACK_S),
      _vsFallback: Math.max(0, -this._minVsSince(session, sample.simTime - VS_LOOKBACK_S)),
      g: sample.gForce,
      accelYFps2: sample.accelYFps2,
      pitchDeg: sample.pitchDeg,
      bankDeg: sample.bankSignedDeg,
      crabDeg: angleDifference(sample.heading, sample.trackDeg),
      iasKt: sample.iasKt,
      gsKt: sample.gsKt,
      headwindKt,
      crosswindKt,
      lat,
      lon,
      headingTrue,
      pastThresholdFt,
      centrelineOffsetFt,
      windDirection,
      windSpeedKt,
    };
    landing.contacts.push(contact);
    landing.gWindowOpen = true;
    landing.lastContactSimT = sample.simTime;
    this._takeRate(session, sample, contact);
    return contact;
  }

  _sampleAirborne(session, sample) {
    // Check the aircraft title on every airborne sample, not only at takeoff and touchdown.
    if (!sample.onGround && !this._checkAircraftTitle(session, sample, 'in flight')) return;
    const step = this._step(session, sample, 'pathFt');
    if (step.failed) return;
    session.maxAglFt = Math.max(session.maxAglFt, sample.aglFt);

    if (!sample.onGround) {
      if (session._airborneSimT === null) session._airborneSimT = sample.simTime;
      if (sample.aglFt >= ARM_AGL_FT) session._airborneAglReached = true;
      if (
        !session._landingArmed &&
        session._airborneAglReached &&
        sample.simTime - session._airborneSimT >= ARM_AIRBORNE_S
      ) {
        session._landingArmed = true;
      }
      session._prevOnGround = false;
      session._lastAirborneVsFpm = sample.vsFpm;
      if (sample.aglFt <= 1000) {
        const approach = session._approach;
        approach.seen = true;
        approach.gearDown = approach.gearDown && sample.gearDown;
        approach.flapsPercent = Math.min(approach.flapsPercent, sample.flapsPercent);
        approach.spoilersPercent = Math.max(approach.spoilersPercent, sample.spoilersPercent);
        approach.landingLights = approach.landingLights && sample.landingLights;
        approach.maxBankDeg = Math.max(approach.maxBankDeg, sample.bankDeg);
        approach.maxG = Math.max(approach.maxG, sample.gForce);
      }
      return;
    }

    if (session._landingArmed) {
      this._handleTouchdown(session, sample);
      return;
    }
    // Ground contact before the detector is armed is not a valid landing attempt.
    this._fail(
      session,
      'Touchdown occurred before the landing detector was armed. Fly at least 5 seconds above 50 ft AGL before landing. Restart tracking.',
      sample.t,
    );
  }

  _handleTouchdown(session, sample) {
    // Check the MSFS aircraft title at touchdown so an aircraft switch after takeoff is rejected.
    if (!this._checkAircraftTitle(session, sample, 'at touchdown')) return;
    const destination = session.destinationAirport;
    // Prefer the simulator's latched touchdown position and heading when they are close
    // to the current sample; otherwise fall back to the sample itself.
    let touchdownLat = sample.lat;
    let touchdownLon = sample.lon;
    let touchdownHeading = sample.heading;
    if (
      sample.tdLatDeg !== null &&
      sample.tdLonDeg !== null &&
      Math.abs(sample.tdLatDeg) <= 90 &&
      Math.abs(sample.tdLonDeg) <= 180 &&
      haversineNm(sample.lat, sample.lon, sample.tdLatDeg, sample.tdLonDeg) <= 1
    ) {
      touchdownLat = sample.tdLatDeg;
      touchdownLon = sample.tdLonDeg;
      if (sample.tdHeading !== null) touchdownHeading = sample.tdHeading;
    }
    const end = matchRunway(destination, touchdownLat, touchdownLon, touchdownHeading);
    if (!end.ok) {
      const message =
        end.reason === 'no-runway-data'
          ? `Runway data is not available for ${session.destination} (${destination.icao}), so the landing cannot be verified automatically.`
          : `Touchdown was not on a runway at ${session.destination} (${destination.icao}). The PIREP was not imported.`;
      this._fail(session, message, sample.t);
      return;
    }

    session.state = 'rollout';
    session.touchdownAt = iso(sample.t);
    session.rollFt = 0;
    session.bounces = 0;
    session._prevOnGround = true;
    session._landingArmed = false;
    session._airborneSimT = null;
    session._airborneAglReached = false;
    session._landing = {
      end,
      firstSimT: sample.simTime,
      firstGs: sample.gsKt,
      firstLat: touchdownLat,
      firstLon: touchdownLon,
      contacts: [],
      gWindowOpen: false,
      lastContactSimT: null,
      airSinceSim: null,
      airMaxAgl: 0,
    };
    const contact = this._beginContact(session, sample, null, end, {
      lat: touchdownLat,
      lon: touchdownLon,
      heading: touchdownHeading,
    });
    const wind =
      sample.windDirection !== null && sample.windSpeedKt !== null
        ? {
            direction: Math.round(((sample.windDirection % 360) + 360) % 360) % 360,
            speedKt: Math.round(Math.max(0, sample.windSpeedKt) * 10) / 10,
            gustKt: null,
          }
        : null;
    const speed = sample.iasKt > 0 ? sample.iasKt : sample.gsKt;
    session.touchdown = {
      t: sample.t,
      at: iso(sample.t),
      lat: touchdownLat,
      lon: touchdownLon,
      fpm: Math.max(1, contact.rateFpm || contact._vsFallback),
      speed: clamp(speed, 60, 220),
      centerlineFt: contact.centrelineOffsetFt !== null ? Math.abs(contact.centrelineOffsetFt) : end.centerlineFt,
      tdzFt: contact.pastThresholdFt !== null
        ? clamp(contact.pastThresholdFt, 0, 10000)
        : clamp(end.alongFt - (end.displacedFt ?? 0), 0, 10000),
      wind,
      runway: {
        airport: destination.iata,
        icao: destination.icao,
        ident: end.ident,
        heading: end.heading,
        lengthFt: end.lengthFt,
      },
    };
  }

  _sampleRollout(session, sample) {
    if (!this._checkAircraftTitle(session, sample, 'in flight')) return;
    const step = this._step(session, sample, 'rollFt');
    if (step.failed) return;
    const landing = session._landing;
    if (!landing) return;

    if (landing.gWindowOpen) {
      if (sample.simTime - landing.lastContactSimT <= G_WINDOW_S) {
        const contact = landing.contacts[landing.contacts.length - 1];
        contact.g = Math.max(contact.g, sample.gForce);
        contact.accelYFps2 = Math.max(contact.accelYFps2, sample.accelYFps2);
        this._takeRate(session, sample, contact);
      } else {
        this._closeGWindow(session);
      }
    }

    if (!sample.onGround) {
      if (landing.airSinceSim === null) {
        landing.airSinceSim = sample.simTime;
        landing.airMaxAgl = sample.aglFt;
      } else {
        landing.airMaxAgl = Math.max(landing.airMaxAgl, sample.aglFt);
      }
      const airS = sample.simTime - landing.airSinceSim;
      if (airS >= GO_AROUND_AIR_S || landing.airMaxAgl > BOUNCE_MAX_AGL_FT) {
        this._goAround(session, sample);
        return;
      }
      session._prevOnGround = false;
      return;
    }

    if (session._prevOnGround === false && landing.airSinceSim !== null) {
      const airS = sample.simTime - landing.airSinceSim;
      landing.airSinceSim = null;
      landing.airMaxAgl = 0;
      if (
        airS >= BOUNCE_MIN_AIR_S &&
        sample.simTime - landing.firstSimT <= BOUNCE_WINDOW_S &&
        landing.contacts.length < MAX_CONTACTS
      ) {
        this._closeGWindow(session);
        this._beginContact(session, sample, airS, landing.end);
        session.bounces = Math.max(0, landing.contacts.length - 1);
      }
    }
    session._prevOnGround = true;

    if (!landing.gWindowOpen) {
      const fullStopKt = Math.min(FULL_STOP_KT, Math.max(5, landing.firstGs / 2));
      if (sample.gsKt < fullStopKt) {
        this._finish(session, sample);
        return;
      }
    }
    const elapsedMs = sample.t - session.touchdown.t;
    if (elapsedMs >= ROLLOUT_MAX_MS) {
      this._closeGWindow(session);
      this._finish(session, sample);
    }
  }

  _goAround(session, sample) {
    this._closeGWindow(session);
    session.goArounds += 1;
    session.state = 'airborne';
    session.touchdown = null;
    session.touchdownAt = null;
    session.rollFt = 0;
    session.bounces = 0;
    session._landing = null;
    session._landingArmed = false;
    session._airborneSimT = null;
    session._airborneAglReached = false;
    session._prevOnGround = false;
    session._lastAirborneVsFpm = sample.vsFpm;
  }

  _step(session, sample, bucket) {
    if (session._linkLost) {
      // Resume after a SimConnect interruption: no jump check or distance for the gap.
      session._linkLost = false;
      session.linkLosses += 1;
      session._lastT = sample.t;
      session._lastLat = sample.lat;
      session._lastLon = sample.lon;
      return { failed: false };
    }
    const previousT = session._lastT;
    if (previousT !== null && sample.t > previousT) {
      const dtSeconds = (sample.t - previousT) / 1000;
      const distanceNm = haversineNm(session._lastLat, session._lastLon, sample.lat, sample.lon);
      const impliedKt = distanceNm / (dtSeconds / 3600);
      if (distanceNm > JUMP_FAIL_NM || (distanceNm > 0.05 && impliedKt > JUMP_SPEED_KT * sample.simRate)) {
        session.jumpCount += 1;
        if (distanceNm > JUMP_FAIL_NM || session.jumpCount >= MAX_JUMPS) {
          this._fail(
            session,
            `Aircraft position jumped ${distanceNm.toFixed(1)} nm in ${dtSeconds.toFixed(1)} s. Telemetry cannot verify this flight.`,
            sample.t,
          );
          return { failed: true };
        }
      } else {
        session[bucket] += distanceNm * NM_TO_FT;
      }
    }
    session._lastT = sample.t;
    session._lastLat = sample.lat;
    session._lastLon = sample.lon;
    return { failed: false };
  }

  _finish(session, sample) {
    const origin = session.originAirport;
    const destination = session.destinationAirport;
    const touchdown = session.touchdown;
    if (!touchdown) return;

    const pathNm = session.pathFt / NM_TO_FT;
    const directNm = session.joinedInFlight
      ? haversineNm(session.takeoffLat, session.takeoffLon, destination.lat, destination.lon)
      : haversineNm(origin.lat, origin.lon, destination.lat, destination.lon);
    const requiredNm = Math.max(5, directNm * 0.85);
    if (session.linkLosses === 0 && pathNm < requiredNm) {
      this._fail(
        session,
        `Tracked distance ${pathNm.toFixed(1)} nm is too short for ${session.joinedInFlight ? `the flight to ${session.destination}` : `${session.origin} → ${session.destination}`} (${directNm.toFixed(0)} nm direct). The PIREP was not imported.`,
        sample.t,
      );
      return;
    }
    if (session.maxAglFt < MIN_AIRBORNE_AGL_FT) {
      this._fail(
        session,
        `Telemetry did not record a climb above ${MIN_AIRBORNE_AGL_FT} ft AGL. The PIREP was not imported.`,
        sample.t,
      );
      return;
    }

    if (session._landing?.gWindowOpen) this._closeGWindow(session);
    const landing = session._landing;
    const contacts = landing?.contacts ?? [];
    let worstContact = null;
    for (const contact of contacts) {
      if (!worstContact || contact.rateFpm > worstContact.rateFpm) worstContact = contact;
    }
    const worstRate = worstContact ? worstContact.rateFpm : touchdown.fpm;
    const rollFt = landing && contacts.length
      ? distanceFt(landing.firstLat, landing.firstLon, sample.lat, sample.lon)
      : session.rollFt;
    const bounces = contacts.length > 0 ? contacts.length - 1 : session.bounces;
    const metrics = {
      fpm: Math.round(clamp(worstRate, 1, 3000)),
      speed: Math.round(clamp(touchdown.speed, 60, 220) * 10) / 10,
      centerlineFt: Math.round(clamp(touchdown.centerlineFt, 0, 200) * 10) / 10,
      rollFt: Math.round(clamp(rollFt, 500, 12000)),
      touchdownZoneFt: Math.round(clamp(touchdown.tdzFt, 0, 10000)),
      bounces: Math.round(clamp(bounces, 0, 5)),
    };
    const landingData = contacts.length > 0
      ? {
          peakG: roundTo(Math.max(...contacts.map((contact) => contact.g)), 2),
          rateSource: worstContact?.rateSource ?? contacts[0].rateSource,
          contacts: contacts.map((contact) => ({
            tS: roundTo(contact._simT - landing.firstSimT, 2),
            airBeforeS: contact.airBeforeS,
            rateFpm: Math.round(contact.rateFpm),
            rateSource: contact.rateSource,
            g: roundTo(contact.g, 2),
            accelYFps2: roundTo(contact.accelYFps2, 1),
            pitchDeg: roundTo(contact.pitchDeg, 1),
            bankDeg: roundTo(contact.bankDeg, 1),
            crabDeg: roundTo(contact.crabDeg, 1),
            iasKt: Math.round(contact.iasKt),
            gsKt: Math.round(contact.gsKt),
            headwindKt: Math.round(contact.headwindKt),
            crosswindKt: Math.round(contact.crosswindKt),
            pastThresholdFt: contact.pastThresholdFt === null ? null : Math.round(contact.pastThresholdFt),
            centrelineOffsetFt: contact.centrelineOffsetFt === null ? null : Math.round(contact.centrelineOffsetFt),
          })),
        }
      : null;

    session.rolloutAt = iso(sample.t);
    session.completedAt = iso(sample.t);
    session.metrics = metrics;
    session.bounces = metrics.bounces;
    // Wind is signed at the touchdown contact, not at the end of rollout.
    let wind = touchdown.wind && typeof touchdown.wind === 'object' ? { ...touchdown.wind } : null;
    const rawApproach = session._approach;
    const approach = rawApproach.seen
      ? {
          stable:
            rawApproach.gearDown &&
            rawApproach.landingLights &&
            rawApproach.flapsPercent >= 50 &&
            rawApproach.maxBankDeg <= 15 &&
            rawApproach.maxG <= 1.35,
          gearDown: rawApproach.gearDown,
          flapsPercent: Math.round(rawApproach.flapsPercent),
          spoilersPercent: Math.round(rawApproach.spoilersPercent),
          landingLights: rawApproach.landingLights,
          maxBankDeg: Math.round(rawApproach.maxBankDeg * 10) / 10,
          maxG: Math.round(rawApproach.maxG * 100) / 100,
        }
      : null;
    const realism = finaliseRealism(session._realism);
    session.filingToken = randomBytes(32).toString('base64url');
    session.tokenIssuedAt = sample.t;
    session.verification = {
      verified: true,
      source: 'simconnect',
      sessionId: session.id,
      armedAt: session.armedAt,
      startedAt: session.startedAt,
      takeoffAt: session.takeoffAt,
      touchdownAt: session.touchdownAt,
      rolloutAt: session.rolloutAt,
      origin: session.origin,
      destination: session.destination,
      originIcao: origin.icao,
      destinationIcao: destination.icao,
      aircraftTitle: session.aircraftTitle,
      aircraftRatingId: session.aircraftRatingId,
      ...(session.joinedInFlight ? { joinedInFlight: true } : {}),
      ...(approach ? { approach } : {}),
      ...(wind ? { wind } : {}),
      realism,
      runway: touchdown.runway,
      ...(landingData ? { landingData } : {}),
      pathNm: Math.round(pathNm * 10) / 10,
      directNm: Math.round(directNm * 10) / 10,
      flightMinutes: Math.round(((touchdown.t - session.takeoffT) / 60000) * 10) / 10,
      maxAglFt: Math.round(session.maxAglFt),
      goArounds: session.goArounds,
      linkLosses: session.linkLosses,
      maxSimRate: session.maxSimRate,
      touchdownLat: Number(touchdown.lat.toFixed(6)),
      touchdownLon: Number(touchdown.lon.toFixed(6)),
    };
    session.state = 'complete';
  }

  _fail(session, message, t) {
    session.state = 'failed';
    session.failure = { message, at: iso(t) };
    session.completedAt = iso(t);
    session.metrics = null;
    session.verification = null;
    session.filingToken = null;
    session.tokenIssuedAt = null;
  }
}

export default FlightTracker;
