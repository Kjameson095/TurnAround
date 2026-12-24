import type { RouteDef, TelemetryLive, TelemetrySession } from '../types';
import { getAirport } from '../data/airports';

const EARTH_RADIUS_NM = 3440.065;
const NEAR_ORIGIN_NM = 8;
const APPROACH_RANGE_NM = 12;
const APPROACH_CLOSE_NM = 25;
const APPROACH_AGL_FT = 5000;
const TEN_THOUSAND_FT = 10000;
const MOVING_GROUND_KT = 3;
export const TAXI_SPEED_LIMIT_KT = 30;

export type FlightPhase =
  | 'preflight'
  | 'taxi'
  | 'takeoff'
  | 'climb'
  | 'cruise'
  | 'descent'
  | 'approach'
  | 'rollout'
  | 'taxi-in'
  | 'parked';

export type RealismTone = 'good' | 'warn' | 'neutral';

export interface LiveFlightStatus {
  phase: FlightPhase;
  label: string;
  distanceToDestinationNm: number | null;
  eteMinutes: number | null;
  progressPct: number | null;
}

export interface RealismCheck {
  id: string;
  label: string;
  value: string;
  tone: RealismTone;
  note: string;
}

const PHASE_LABELS: Record<FlightPhase, string> = {
  preflight: 'Preflight',
  taxi: 'Taxi',
  takeoff: 'Takeoff',
  climb: 'Climb',
  cruise: 'Cruise',
  descent: 'Descent',
  approach: 'Approach',
  rollout: 'Landing rollout',
  'taxi-in': 'Taxi in',
  parked: 'Parked',
};

const toRad = (deg: number) => (deg * Math.PI) / 180;

function distanceNm(lat1: number, lon1: number, lat2: number, lon2: number): number {
  const dLat = toRad(lat2 - lat1);
  const dLon = toRad(lon2 - lon1);
  const a =
    Math.sin(dLat / 2) ** 2 +
    Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLon / 2) ** 2;
  return 2 * EARTH_RADIUS_NM * Math.asin(Math.min(1, Math.sqrt(a)));
}

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function onOff(value: boolean): string {
  return value ? 'On' : 'Off';
}

/** Current flight phase, distance to destination and route progress from live telemetry. */
export function liveFlightStatus(
  live: TelemetryLive | null | undefined,
  session: TelemetrySession | null | undefined,
  route: Pick<RouteDef, 'origin' | 'destination' | 'distanceNm'>,
  nowMs = Date.now(),
): LiveFlightStatus | null {
  if (!live) return null;
  const origin = getAirport(route.origin);
  const destination = getAirport(route.destination);
  const originDistance = origin ? distanceNm(live.lat, live.lon, origin.lat, origin.lon) : null;
  const destinationDistance = destination ? distanceNm(live.lat, live.lon, destination.lat, destination.lon) : null;

  let phase: FlightPhase;
  if (live.onGround) {
    if (session?.state === 'waiting') {
      phase = live.gsKt >= MOVING_GROUND_KT ? 'taxi' : 'preflight';
    } else if (session?.state === 'rollout' || session?.state === 'airborne') {
      phase = live.gsKt > TAXI_SPEED_LIMIT_KT ? 'rollout' : 'taxi-in';
    } else if (session?.state === 'complete') {
      phase = live.gsKt >= MOVING_GROUND_KT ? 'taxi-in' : 'parked';
    } else {
      phase = live.gsKt >= MOVING_GROUND_KT ? 'taxi' : 'parked';
    }
  } else {
    const takeoffAtMs = session?.takeoffAt ? Date.parse(session.takeoffAt) : NaN;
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
      phase = 'takeoff';
    } else if (approaching) {
      phase = 'approach';
    } else if (live.vsFpm > 200) {
      phase = 'climb';
    } else if (live.vsFpm < -200) {
      phase = 'descent';
    } else {
      phase = 'cruise';
    }
  }

  const distanceToDestinationNm = destinationDistance !== null ? Math.round(destinationDistance) : null;
  const eteMinutes =
    !live.onGround && destinationDistance !== null && live.gsKt >= 50
      ? Math.max(1, Math.round((destinationDistance / live.gsKt) * 60))
      : null;
  const progressPct =
    destinationDistance !== null && route.distanceNm > 0
      ? clamp(Math.round((1 - Math.min(destinationDistance, route.distanceNm) / route.distanceNm) * 100), 0, 100)
      : null;

  return {
    phase,
    label: PHASE_LABELS[phase],
    distanceToDestinationNm,
    eteMinutes,
    progressPct,
  };
}

/** Live checks for common real-world light, speed and gear habits. */
export function realismChecks(live: TelemetryLive, phase: FlightPhase): RealismCheck[] {
  const checks: RealismCheck[] = [];
  const airborne = !live.onGround;
  const belowTenThousand = airborne && live.aglFt < TEN_THOUSAND_FT;
  const takeoffOrLanding = phase === 'takeoff' || phase === 'approach' || phase === 'rollout';
  const taxiing = phase === 'taxi' || phase === 'taxi-in';
  const parked = phase === 'preflight' || phase === 'parked';
  const flying = phase === 'takeoff' || phase === 'climb' || phase === 'cruise' || phase === 'descent' || phase === 'approach';

  let landingTone: RealismTone = 'neutral';
  let landingNote = '';
  if (takeoffOrLanding) {
    landingTone = live.landingLights ? 'good' : 'warn';
    landingNote = live.landingLights ? 'On for takeoff and landing' : 'Switch on for takeoff and landing';
  } else if (belowTenThousand) {
    landingTone = live.landingLights ? 'good' : 'warn';
    landingNote = live.landingLights ? 'On below 10,000 ft' : 'Switch on below 10,000 ft';
  } else if (airborne) {
    landingNote = live.landingLights ? 'On above 10,000 ft' : 'Off above 10,000 ft';
  } else if (taxiing) {
    landingNote = live.landingLights ? 'On while taxiing' : 'Off while taxiing';
  } else {
    landingTone = live.landingLights ? 'warn' : 'neutral';
    landingNote = live.landingLights ? 'Switch off while parked' : 'Off while parked';
  }
  checks.push({
    id: 'landing-lights',
    label: 'Landing lights',
    value: onOff(live.landingLights),
    tone: landingTone,
    note: landingNote,
  });

  let taxiTone: RealismTone = 'neutral';
  let taxiNote = '';
  if (taxiing) {
    taxiTone = live.taxiLights ? 'good' : 'warn';
    taxiNote = live.taxiLights ? 'On while taxiing' : 'Switch on while taxiing';
  } else if (flying) {
    taxiNote = live.taxiLights ? 'On during takeoff or flight' : 'Off for takeoff and flight';
  } else {
    taxiNote = live.taxiLights ? 'On while parked' : 'Off while parked';
  }
  checks.push({
    id: 'taxi-lights',
    label: 'Taxi lights',
    value: onOff(live.taxiLights),
    tone: taxiTone,
    note: taxiNote,
  });

  let strobeTone: RealismTone = live.strobeLights ? 'warn' : 'good';
  let strobeNote = live.strobeLights ? 'Switch off while taxiing' : 'Off while taxiing';
  if (parked) {
    strobeTone = live.strobeLights ? 'warn' : 'neutral';
    strobeNote = live.strobeLights ? 'Switch off while parked' : 'Off while parked';
  } else if (!taxiing) {
    strobeTone = live.strobeLights ? 'good' : 'warn';
    strobeNote = live.strobeLights ? 'On for takeoff and flight' : 'Switch on for takeoff and flight';
  }
  checks.push({
    id: 'strobes',
    label: 'Strobe lights',
    value: onOff(live.strobeLights),
    tone: strobeTone,
    note: strobeNote,
  });

  let beaconTone: RealismTone = 'neutral';
  let beaconNote = live.beaconLights ? 'On while parked' : 'Off while parked';
  if (!parked) {
    beaconTone = live.beaconLights ? 'good' : 'warn';
    beaconNote = live.beaconLights ? 'On for ground and flight operations' : 'Switch on before moving';
  }
  checks.push({
    id: 'beacon',
    label: 'Beacon light',
    value: onOff(live.beaconLights),
    tone: beaconTone,
    note: beaconNote,
  });

  let navTone: RealismTone = 'good';
  let navNote = 'On';
  if (!live.navLights) {
    navTone = parked ? 'neutral' : 'warn';
    navNote = parked ? 'Off while parked' : 'Switch on for ground and flight operations';
  }
  checks.push({
    id: 'nav-lights',
    label: 'Nav lights',
    value: onOff(live.navLights),
    tone: navTone,
    note: navNote,
  });

  let speedTone: RealismTone = 'neutral';
  let speedNote = 'In flight';
  if (taxiing) {
    const over = live.gsKt > TAXI_SPEED_LIMIT_KT;
    speedTone = over ? 'warn' : 'good';
    speedNote = over ? `Above ${TAXI_SPEED_LIMIT_KT} kt taxi limit` : `Within ${TAXI_SPEED_LIMIT_KT} kt taxi limit`;
  } else if (live.onGround) {
    speedNote = phase === 'rollout' ? 'Landing rollout' : phase === 'takeoff' ? 'Takeoff roll' : 'On the ground';
  }
  checks.push({
    id: 'taxi-speed',
    label: 'Taxi speed',
    value: `${live.gsKt} kt`,
    tone: speedTone,
    note: speedNote,
  });

  let gearTone: RealismTone = 'good';
  let gearNote = 'Up in flight';
  if (phase === 'approach') {
    gearTone = live.gearDown ? 'good' : 'warn';
    gearNote = live.gearDown ? 'Down for landing' : 'Lower gear for landing';
  } else if (live.onGround) {
    gearTone = live.gearDown ? 'good' : 'warn';
    gearNote = live.gearDown ? 'Down on the ground' : 'Gear is up on the ground';
  } else if (phase === 'takeoff' || phase === 'descent') {
    gearTone = 'neutral';
    gearNote = live.gearDown ? 'Down during transition' : 'Up';
  } else if (live.gearDown) {
    gearTone = 'warn';
    gearNote = 'Gear down in flight';
  }
  checks.push({
    id: 'gear',
    label: 'Landing gear',
    value: live.gearDown ? 'Down' : 'Up',
    tone: gearTone,
    note: gearNote,
  });

  return checks;
}
