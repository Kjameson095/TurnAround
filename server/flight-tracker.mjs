// Pure flight-tracking state machine used for automatic PIREP import.
// It receives simulated-aircraft samples from server/telemetry.mjs (or tests) and
// turns a tracked sector into landing metrics plus a verification record.
import { randomBytes, randomUUID } from 'node:crypto';
import { matchAircraftTitle, ratingNameForId } from './aircraft-match.mjs';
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
const BOUNCE_MAX_MS = 30000;
const BOUNCE_MAX_AGL_FT = 400;
const ROLLOUT_MAX_MS = 180000;
const TAXI_SPEED_KT = 30;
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
  return { alongFt: alongNm * NM_TO_FT, centerlineFt: Math.abs(crossNm) * NM_TO_FT };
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
    for (const end of runway.ends || []) ends.push({ ...end, lengthFt: runway.lengthFt });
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
    centerlineFt: best.centerlineFt,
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
      _latchTdFps: null,
      _linkLost: false,
      _sawGround: false,
      _firstAirborneOriginNm: null,
      _offGroundT: null,
      _offGroundMaxAgl: 0,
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
    };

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
  }

  _checkAircraftTitle(session, sample, stage) {
    const expectedName = ratingNameForId(session.expectedRatingId);
    const title = typeof sample.aircraftTitle === 'string' ? sample.aircraftTitle.trim().slice(0, 160) : '';
    if (!title) {
      this._fail(
        session,
        `MSFS did not report an aircraft title ${stage}, so the aircraft cannot be verified. This sector needs the ${expectedName}. The verified PIREP is blocked. Restart tracking in a matching aircraft.`,
        sample.t,
      );
      return null;
    }
    const matched = matchAircraftTitle(title);
    if (!matched) {
      this._fail(
        session,
        `MSFS reports "${title}" ${stage}, which is not a recognized aircraft for TurnAround. This sector needs the ${expectedName}. The verified PIREP is blocked. Restart tracking in a matching aircraft.`,
        sample.t,
      );
      return null;
    }
    if (matched.ratingId !== session.expectedRatingId) {
      const switched = stage === 'at takeoff' ? '' : ' The aircraft may have changed during the flight.';
      this._fail(
        session,
        `MSFS reports ${matched.ratingName} ("${title}") ${stage}, but this sector needs the ${expectedName}.${switched} The verified PIREP is blocked. Restart tracking in a matching aircraft.`,
        sample.t,
      );
      return null;
    }
    return { title, matched };
  }

  _sampleAirborne(session, sample) {
    // Check the aircraft title on every airborne sample, not only at takeoff and touchdown.
    if (!sample.onGround && !this._checkAircraftTitle(session, sample, 'in flight')) return;
    const step = this._step(session, sample, 'pathFt');
    if (step.failed) return;
    session.maxAglFt = Math.max(session.maxAglFt, sample.aglFt);

    if (!sample.onGround) {
      session._prevOnGround = false;
      session._lastAirborneVsFpm = sample.vsFpm;
      // PLANE TOUCHDOWN NORMAL VELOCITY latches the last landing, so remember its
      // airborne value. A new value at touchdown is the fresh contact rate.
      session._latchTdFps = sample.tdNormalVelocityFps;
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

    if (session._prevOnGround) return;
    this._handleTouchdown(session, sample);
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

    let fpm = null;
    const freshTouchdownRate =
      sample.tdNormalVelocityFps !== null &&
      Math.abs(sample.tdNormalVelocityFps) > 0.05 &&
      Math.abs(sample.tdNormalVelocityFps) <= 100 &&
      (session._latchTdFps === null || Math.abs(sample.tdNormalVelocityFps - session._latchTdFps) > 0.05);
    if (freshTouchdownRate) {
      fpm = Math.abs(sample.tdNormalVelocityFps) * 60;
    }
    if (fpm === null || !Number.isFinite(fpm) || fpm <= 0) {
      const vs = sample.vsFpm < 0 ? sample.vsFpm : session._lastAirborneVsFpm < 0 ? session._lastAirborneVsFpm : sample.vsFpm;
      fpm = Math.abs(vs);
    }
    const speed = sample.iasKt > 0 ? sample.iasKt : sample.gsKt;

    session.touchdown = {
      t: sample.t,
      at: iso(sample.t),
      lat: touchdownLat,
      lon: touchdownLon,
      fpm: clamp(fpm, 1, 3000),
      speed: clamp(speed, 60, 220),
      centerlineFt: end.centerlineFt,
      tdzFt: clamp(end.alongFt, 0, 10000),
      runway: {
        airport: destination.iata,
        icao: destination.icao,
        ident: end.ident,
        heading: end.heading,
        lengthFt: end.lengthFt,
      },
    };
    session.state = 'rollout';
    session.touchdownAt = iso(sample.t);
    session.rollFt = 0;
    session.bounces = 0;
    session._offGroundT = null;
    session._offGroundMaxAgl = 0;
    session._prevOnGround = true;
  }

  _sampleRollout(session, sample) {
    if (!this._checkAircraftTitle(session, sample, 'in flight')) return;
    const step = this._step(session, sample, 'rollFt');
    if (step.failed) return;

    if (!sample.onGround) {
      if (session._offGroundT === null) {
        session._offGroundT = sample.t;
        session._offGroundMaxAgl = sample.aglFt;
      }
      session._offGroundMaxAgl = Math.max(session._offGroundMaxAgl, sample.aglFt);
      const offMs = sample.t - session._offGroundT;
      if (offMs > BOUNCE_MAX_MS || session._offGroundMaxAgl > BOUNCE_MAX_AGL_FT) {
        // A real go-around: discard this landing attempt and keep tracking the flight.
        session.goArounds += 1;
        session.state = 'airborne';
        session.touchdown = null;
        session.touchdownAt = null;
        session.rollFt = 0;
        session.bounces = 0;
        session._offGroundT = null;
        session._offGroundMaxAgl = 0;
        session._prevOnGround = false;
        session._lastAirborneVsFpm = sample.vsFpm;
        return;
      }
      session._prevOnGround = false;
      return;
    }

    if (session._prevOnGround === false && session._offGroundT !== null) {
      const offMs = sample.t - session._offGroundT;
      if (offMs <= BOUNCE_MAX_MS && session._offGroundMaxAgl <= BOUNCE_MAX_AGL_FT) {
        session.bounces += 1;
      }
      session._offGroundT = null;
      session._offGroundMaxAgl = 0;
    }
    session._prevOnGround = true;

    const elapsedMs = sample.t - session.touchdown.t;
    if (sample.gsKt <= TAXI_SPEED_KT || elapsedMs >= ROLLOUT_MAX_MS) {
      this._finish(session, sample);
    }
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
      if (distanceNm > JUMP_FAIL_NM || (distanceNm > 0.05 && impliedKt > JUMP_SPEED_KT)) {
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

    const rollFt = session.rollFt;
    const metrics = {
      fpm: Math.round(clamp(touchdown.fpm, 1, 3000)),
      speed: Math.round(clamp(touchdown.speed, 60, 220) * 10) / 10,
      centerlineFt: Math.round(clamp(touchdown.centerlineFt, 0, 200) * 10) / 10,
      rollFt: Math.round(clamp(rollFt, 500, 12000)),
      touchdownZoneFt: Math.round(clamp(touchdown.tdzFt, 0, 10000)),
      bounces: Math.round(clamp(session.bounces, 0, 5)),
    };

    session.rolloutAt = iso(sample.t);
    session.completedAt = iso(sample.t);
    session.metrics = metrics;
    let wind = null;
    if (sample.windDirection !== null && sample.windSpeedKt !== null && sample.windDirection !== undefined && sample.windSpeedKt !== undefined) {
      const direction = ((sample.windDirection % 360) + 360) % 360;
      wind = {
        direction: Math.round(direction) % 360,
        speedKt: Math.round(Math.max(0, sample.windSpeedKt) * 10) / 10,
        gustKt: null,
      };
    }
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
      pathNm: Math.round(pathNm * 10) / 10,
      directNm: Math.round(directNm * 10) / 10,
      flightMinutes: Math.round(((touchdown.t - session.takeoffT) / 60000) * 10) / 10,
      maxAglFt: Math.round(session.maxAglFt),
      goArounds: session.goArounds,
      linkLosses: session.linkLosses,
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
