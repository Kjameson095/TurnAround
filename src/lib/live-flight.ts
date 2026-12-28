import type { RouteDef, TelemetryLive, TelemetrySession } from '../types';
import { getAirport } from '../data/airports';
import { t } from './i18n';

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

const PHASE_LABEL_KEYS: Record<FlightPhase, string> = {
  preflight: 'libb.phase.preflight',
  taxi: 'libb.phase.taxi',
  takeoff: 'libb.phase.takeoff',
  climb: 'libb.phase.climb',
  cruise: 'libb.phase.cruise',
  descent: 'libb.phase.descent',
  approach: 'libb.phase.approach',
  rollout: 'libb.phase.rollout',
  'taxi-in': 'libb.phase.taxiIn',
  parked: 'libb.phase.parked',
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
  return value ? t('libb.onOff.on') : t('libb.onOff.off');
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
    label: t(PHASE_LABEL_KEYS[phase]),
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
    landingNote = live.landingLights
      ? t('libb.note.onForTakeoffLanding')
      : t('libb.note.switchOnForTakeoffLanding');
  } else if (belowTenThousand) {
    landingTone = live.landingLights ? 'good' : 'warn';
    landingNote = live.landingLights ? t('libb.note.onBelow10k') : t('libb.note.switchOnBelow10k');
  } else if (airborne) {
    landingNote = live.landingLights ? t('libb.note.onAbove10k') : t('libb.note.offAbove10k');
  } else if (taxiing) {
    landingNote = live.landingLights ? t('libb.note.onWhileTaxiing') : t('libb.note.offWhileTaxiing');
  } else {
    // Parked at the gate before or after the flight: show the switch state, but do not score it.
    landingTone = 'neutral';
    landingNote = live.landingLights ? t('libb.note.switchOffWhileParked') : t('libb.note.offWhileParked');
  }
  checks.push({
    id: 'landing-lights',
    label: t('libb.check.landingLights'),
    value: onOff(live.landingLights),
    tone: landingTone,
    note: landingNote,
  });

  let taxiTone: RealismTone = 'neutral';
  let taxiNote = '';
  if (taxiing) {
    taxiTone = live.taxiLights ? 'good' : 'warn';
    taxiNote = live.taxiLights ? t('libb.note.onWhileTaxiing') : t('libb.note.switchOnWhileTaxiing');
  } else if (flying) {
    taxiNote = live.taxiLights ? t('libb.note.onDuringTakeoffFlight') : t('libb.note.offForTakeoffFlight');
  } else {
    taxiNote = live.taxiLights ? t('libb.note.onWhileParked') : t('libb.note.offWhileParked');
  }
  checks.push({
    id: 'taxi-lights',
    label: t('libb.check.taxiLights'),
    value: onOff(live.taxiLights),
    tone: taxiTone,
    note: taxiNote,
  });

  let strobeTone: RealismTone = live.strobeLights ? 'warn' : 'good';
  let strobeNote = live.strobeLights ? t('libb.note.switchOffWhileTaxiing') : t('libb.note.offWhileTaxiing');
  if (parked) {
    // Parked at the gate: show the switch state, but do not score it.
    strobeTone = 'neutral';
    strobeNote = live.strobeLights ? t('libb.note.switchOffWhileParked') : t('libb.note.offWhileParked');
  } else if (!taxiing) {
    strobeTone = live.strobeLights ? 'good' : 'warn';
    strobeNote = live.strobeLights
      ? t('libb.note.onForTakeoffFlight')
      : t('libb.note.switchOnForTakeoffFlight');
  }
  checks.push({
    id: 'strobes',
    label: t('libb.check.strobes'),
    value: onOff(live.strobeLights),
    tone: strobeTone,
    note: strobeNote,
  });

  let beaconTone: RealismTone = 'neutral';
  let beaconNote = live.beaconLights ? t('libb.note.onWhileParked') : t('libb.note.offWhileParked');
  if (!parked) {
    beaconTone = live.beaconLights ? 'good' : 'warn';
    beaconNote = live.beaconLights ? t('libb.note.onGroundFlightOps') : t('libb.note.switchOnBeforeMoving');
  }
  checks.push({
    id: 'beacon',
    label: t('libb.check.beacon'),
    value: onOff(live.beaconLights),
    tone: beaconTone,
    note: beaconNote,
  });

  let navTone: RealismTone = 'good';
  let navNote = t('libb.onOff.on');
  if (!live.navLights) {
    navTone = parked ? 'neutral' : 'warn';
    navNote = parked ? t('libb.note.offWhileParked') : t('libb.note.switchOnGroundFlightOps');
  }
  checks.push({
    id: 'nav-lights',
    label: t('libb.check.navLights'),
    value: onOff(live.navLights),
    tone: navTone,
    note: navNote,
  });

  let speedTone: RealismTone = 'neutral';
  let speedNote = t('libb.note.inFlight');
  if (taxiing) {
    const over = live.gsKt > TAXI_SPEED_LIMIT_KT;
    speedTone = over ? 'warn' : 'good';
    speedNote = over
      ? t('libb.note.aboveTaxiLimit', { limit: TAXI_SPEED_LIMIT_KT })
      : t('libb.note.withinTaxiLimit', { limit: TAXI_SPEED_LIMIT_KT });
  } else if (live.onGround) {
    speedNote =
      phase === 'rollout'
        ? t('libb.phase.rollout')
        : phase === 'takeoff'
          ? t('libb.note.takeoffRoll')
          : t('libb.note.onGround');
  }
  checks.push({
    id: 'taxi-speed',
    label: t('libb.check.taxiSpeed'),
    value: `${live.gsKt} kt`,
    tone: speedTone,
    note: speedNote,
  });

  let gearTone: RealismTone = 'good';
  let gearNote = t('libb.note.upInFlight');
  if (phase === 'approach') {
    gearTone = live.gearDown ? 'good' : 'warn';
    gearNote = live.gearDown ? t('libb.note.downForLanding') : t('libb.note.lowerGearForLanding');
  } else if (live.onGround) {
    gearTone = live.gearDown ? 'good' : 'warn';
    gearNote = live.gearDown ? t('libb.note.downOnGround') : t('libb.note.gearUpOnGround');
  } else if (phase === 'takeoff' || phase === 'descent') {
    gearTone = 'neutral';
    gearNote = live.gearDown ? t('libb.note.downDuringTransition') : t('libb.gear.up');
  } else if (live.gearDown) {
    gearTone = 'warn';
    gearNote = t('libb.note.gearDownInFlight');
  }
  checks.push({
    id: 'gear',
    label: t('libb.check.landingGear'),
    value: live.gearDown ? t('libb.gear.down') : t('libb.gear.up'),
    tone: gearTone,
    note: gearNote,
  });

  return checks;
}
