import { createCareer, createDemoCareer, completeTypeRating, getOffers, acceptOffer, startFlight, completeFlight, nextRankInfo, landingAverage, ratingEligibility, dutyStatus, currencyStatus, divertFlight, bidRoster, reserveFlight, cancelReservation, completeRecurrentTraining, claimMonthlySalary, nextSalaryAvailableAt, RECURRENT_COST } from '../src/lib/career';
import { ALL_ROUTES, AIRLINE_ROUTES, getRoute } from '../src/data/networks';
import { AIRLINES, getAirline } from '../src/data/airlines';
import { AIRCRAFT, TYPE_RATINGS } from '../src/data/fleet';
import { RANKS } from '../src/data/ranks';
import { gradeLanding, sampleLandingMetrics, computePay, computeXp, computeComfort, perDiemFor, payloadBonusFor, vrefForPayload, monthlySalaryFor, crosswindComponents, logbookTotals } from '../src/lib/aviation';
import { buildRoster, rosterWeekStart } from '../src/lib/roster';
import { buildTimetable, localDateAt, localTimeAt, nextTimetableDeparture, plannedDepartureUtcFor, zonedDateTimeToUtc } from '../src/lib/timetable';
import { getRank } from '../src/lib/career';
import * as serverRules from '../server/career-rules.mjs';
import type { TelemetryVerification } from '../src/types';

const demo = createDemoCareer();
serverRules.validateCareerEconomics(demo, (message: string) => {
  throw new Error(`Demo career failed server economics checks: ${message}`);
});
console.log('DEMO pilot', {hours: demo.pilot.hours, flights: demo.pilot.flights, avg: landingAverage(demo.pilot).toFixed(2), balance: demo.pilot.balance, ledgerSum: demo.ledger.reduce((s,e)=>s+e.amount,0), logs: demo.log.length, priorHours: demo.pilot.priorHours, priorFlights: demo.pilot.priorFlights, xp: demo.pilot.xp});
console.log('DEMO log grades', demo.log.map(l => `${l.flightNo} ${l.origin}-${l.destination} ${l.landing.grade} ${l.landing.overall} pay ${l.pay.total}`).join(' | '));
const offers = getOffers(demo);
console.log('DEMO offers', offers.length, 'eligible', offers.filter(o=>o.eligible).length, offers.slice(0,5).map(o=>`${o.airlineId}:${o.aircraftCode}:${o.signingBonus}`).join(', '));
console.log('Next rank', nextRankInfo(demo.pilot).nextRank?.name, nextRankInfo(demo.pilot).progress, nextRankInfo(demo.pilot).requirements.map(r=>`${r.key}:${r.met}`).join(','));

// Cadet flow
let s = createCareer({ name: 'Test Pilot', focus: 'passenger', path: 'cadet' });
console.log('CADET', s.pilot.balance, s.pilot.rankIndex, s.pilot.ratingIds);
console.log('elig before rating', ratingEligibility(s, 'a320'));
s = completeTypeRating(s, 'a320').state;
console.log('after a320', s.pilot.balance, s.pilot.ratingIds, s.pilot.rankIndex);
const cadetOffers = getOffers(s);
console.log('cadet offers', cadetOffers.length, cadetOffers.filter(o=>o.eligible).slice(0,5).map(o=>`${o.airlineId}:${o.tier}:${o.aircraftCode}`).join(', '));
const accepted = acceptOffer(s, cadetOffers.find(o=>o.eligible)!.airlineId);
s = accepted.state;
console.log('hired at', s.pilot.employerId, 'balance', s.pilot.balance, 'bonus', accepted.offer.signingBonus);
const routes = AIRLINE_ROUTES[s.pilot.employerId!];
const flyable = routes.find(r => s.pilot.ratingIds.includes(AIRCRAFT[r.aircraftCode].ratingId) && r.distanceNm > 300)!;
console.log('route', flyable.flightNo, flyable.origin, flyable.destination, flyable.aircraftCode, flyable.distanceNm, flyable.blockMinutes, flyable.cruiseAltFt);
s = startFlight(s, flyable.id, { weatherSource: 'VATSIM' });
const ac = AIRCRAFT[flyable.aircraftCode];
const res = completeFlight(s, sampleLandingMetrics(ac), 'Test landing');
s = res.state;
console.log('completed', res.landing.grade, res.landing.overall, 'base', res.pay.basePay, 'total', res.pay.total, 'xp', res.log.xpEarned, 'promotions', res.promotions.map(p=>p.name));
if (res.log.unverified !== true) throw new Error('Manual PIREP was not marked unverified.');
if (res.pay.landingBonus !== 0 || res.pay.total !== res.pay.basePay - res.pay.reviewFee) {
  throw new Error('Unverified PIREP should not earn a landing bonus.');
}
if (res.state.pilot.landingCount !== 0) throw new Error('Unverified landing counted toward landing average.');
serverRules.validateCareerEconomics(res.state, (message: string) => {
  throw new Error(`Manual PIREP state failed server economics checks: ${message}`);
});
console.log('unverified PIREP', { unverified: res.log.unverified, landingBonus: res.pay.landingBonus, landingCount: res.state.pilot.landingCount });
console.log('ledger vs balance', s.pilot.balance, s.ledger.reduce((a,e)=>a+e.amount,0), 'hours', s.pilot.hours, 'flights', s.pilot.flights, 'avg', landingAverage(s.pilot));

// Regional flow
let r = createCareer({ name: 'Regional Pilot', focus: 'cargo', path: 'regional', starterAirlineId: 'swiftair' });
console.log('REGIONAL', r.pilot.employerId, r.pilot.ratingIds, r.pilot.balance, r.pilot.rankIndex, 'offers', getOffers(r).length, getOffers(r).filter(o=>o.eligible).length);
const rr = AIRLINE_ROUTES[r.pilot.employerId!].find(x => AIRCRAFT[x.aircraftCode].ratingId === 'b737')!;
console.log('swiftair 737 route', rr.flightNo, rr.origin, rr.destination, rr.aircraftCode);
const bad = gradeLanding({fpm: 700, speed: 160, vref: 140, centerlineFt: 30, rollFt: 7000, touchdownZoneFt: 4000, bounces: 1}, AIRCRAFT.A320);
console.log('bad landing', bad.grade, bad.overall, bad.summary);

// Telemetry-verified PIREP
let tf = startFlight(r, rr.id);
const nowIso = new Date().toISOString();
const verifiedMetrics = sampleLandingMetrics(AIRCRAFT[rr.aircraftCode]);
const telemetry: TelemetryVerification = {
  verified: true,
  source: 'simconnect',
  sessionId: 'test-session',
  flightId: tf.activeFlight!.id,
  logId: 'log_test_verified',
  issuedAt: nowIso,
  claimedAt: nowIso,
  metrics: {
    fpm: verifiedMetrics.fpm,
    speed: verifiedMetrics.speed,
    centerlineFt: verifiedMetrics.centerlineFt,
    rollFt: verifiedMetrics.rollFt,
    touchdownZoneFt: verifiedMetrics.touchdownZoneFt,
    bounces: verifiedMetrics.bounces,
  },
  receipt: 'test-payload.test-signature',
  armedAt: nowIso,
  startedAt: tf.activeFlight!.startedAt,
  takeoffAt: nowIso,
  touchdownAt: nowIso,
  rolloutAt: nowIso,
  origin: rr.origin,
  destination: rr.destination,
  originIcao: 'ORIG',
  destinationIcao: 'DEST',
  runway: { airport: rr.destination, icao: 'DEST', ident: '27L', heading: 270, lengthFt: 12000 },
  pathNm: rr.distanceNm + 5,
  directNm: rr.distanceNm,
  flightMinutes: rr.blockMinutes,
  maxAglFt: 30000,
  goArounds: 0,
  linkLosses: 0,
  touchdownLat: 0,
  touchdownLon: 0,
};
const landingCountBefore = r.pilot.landingCount;
const verifiedResult = completeFlight(tf, verifiedMetrics, '', telemetry);
if (verifiedResult.log.telemetry?.verified !== true || verifiedResult.log.telemetry.sessionId !== 'test-session') {
  throw new Error('Telemetry verification was not attached to the log.');
}
if (verifiedResult.log.id !== 'log_test_verified') throw new Error('Verified log did not use the server log ID.');
if (verifiedResult.log.unverified) throw new Error('Verified PIREP was marked unverified.');
if (verifiedResult.pay.landingBonus <= 0) throw new Error('Verified PIREP did not earn a landing bonus.');
if (verifiedResult.state.pilot.landingCount !== landingCountBefore + 1) {
  throw new Error('Verified landing did not count toward landing average.');
}
serverRules.validateCareerEconomics(verifiedResult.state, (message: string) => {
  throw new Error(`Verified PIREP state failed server economics checks: ${message}`);
});
console.log('telemetry PIREP', verifiedResult.log.telemetry.source, verifiedResult.log.telemetry.runway.ident, verifiedResult.log.landing.grade);
let mismatchThrew = false;
try {
  const tf2 = startFlight(r, rr.id);
  completeFlight(tf2, sampleLandingMetrics(AIRCRAFT[rr.aircraftCode]), '', { ...telemetry, destination: 'ZZZ' });
} catch {
  mismatchThrew = true;
}
if (!mismatchThrew) throw new Error('Mismatched telemetry route was not rejected.');
let fakeThrew = false;
try {
  const tf3 = startFlight(r, rr.id);
  completeFlight(tf3, sampleLandingMetrics(AIRCRAFT[rr.aircraftCode]), '', { ...telemetry, verified: false as true });
} catch {
  fakeThrew = true;
}
if (!fakeThrew) throw new Error('Unverified telemetry payload was not rejected.');
let receiptThrew = false;
try {
  const tf4 = startFlight(r, rr.id);
  completeFlight(tf4, verifiedMetrics, '', { ...telemetry, receipt: '' });
} catch {
  receiptThrew = true;
}
if (!receiptThrew) throw new Error('Verified telemetry without a server receipt was not rejected.');
let metricMismatchThrew = false;
try {
  const tf5 = startFlight(r, rr.id);
  completeFlight(tf5, { ...verifiedMetrics, fpm: verifiedMetrics.fpm + 25 }, '', telemetry);
} catch {
  metricMismatchThrew = true;
}
if (!metricMismatchThrew) throw new Error('Telemetry with edited landing metrics was not rejected.');
console.log('telemetry verification checks passed');

// Verified PIREPs use the wind signed in the telemetry receipt, not the briefing wind.
{
  const wf = startFlight(r, rr.id, {
    arrivalWind: { direction: 270, speedKt: 3, gustKt: null },
    flightCategory: 'VFR',
  });
  const wTelemetry: TelemetryVerification = {
    ...telemetry,
    sessionId: 'test-session-wind',
    flightId: wf.activeFlight!.id,
    logId: 'log_test_wind',
    receipt: 'wind-payload.wind-signature',
    wind: { direction: 320, speedKt: 32, gustKt: null },
  };
  const wRes = completeFlight(wf, sampleLandingMetrics(AIRCRAFT[rr.aircraftCode]), 'Signed crosswind', wTelemetry);
  if (wRes.log.telemetry?.wind?.speedKt !== 32) throw new Error('Signed telemetry wind was not stored on the PIREP.');
  if (wRes.log.landingContext?.wind?.speedKt !== 32 || wRes.log.landingContext.wind.direction !== 320) {
    throw new Error('Verified PIREP did not use the signed telemetry wind.');
  }
  if (!wRes.log.landing.windPenalty || wRes.log.landing.windPenalty <= 0) {
    throw new Error('Signed crosswind did not add a wind penalty to the landing grade.');
  }
  serverRules.validateCareerEconomics(wRes.state, (message: string) => {
    throw new Error(`Signed wind PIREP failed server checks: ${message}`);
  });
  console.log('signed wind PIREP', { wind: wRes.log.landingContext.wind, windPenalty: wRes.log.landing.windPenalty, grade: wRes.log.landing.grade });
}

// New realism rules: wind and stability penalties, comfort, diversion, duty, currency, salary, recurrent and roster.
{
  const ac = AIRCRAFT.A320;
  const base = sampleLandingMetrics(ac);
  const comps = crosswindComponents(320, 32, 270);
  const windyContext = { runwayIdent: '27L', runwayHeading: 270, runwayLengthFt: 12000, wind: { direction: 320, speedKt: 32, gustKt: 45 }, crosswindKt: comps.crosswindKt, headwindKt: comps.headwindKt, flightCategory: 'MVFR' };
  const calmContext = { ...windyContext, wind: { direction: 270, speedKt: 4, gustKt: null }, crosswindKt: 0, headwindKt: 4 };
  const windy = gradeLanding(base, ac, windyContext);
  const calm = gradeLanding(base, ac, calmContext);
  if ((windy.windPenalty ?? 0) <= 0) throw new Error('Crosswind and gusts did not add a wind penalty.');
  if ((calm.windPenalty ?? 0) !== 0) throw new Error('Calm wind should not add a wind penalty.');
  const unstableApproach = { stable: false, gearDown: false, flapsPercent: 20, spoilersPercent: 0, landingLights: true, maxBankDeg: 24, maxG: 1.5 };
  const unstable = gradeLanding(base, ac, null, unstableApproach);
  if ((unstable.stabilityPenalty ?? 0) <= 0 || unstable.overall >= gradeLanding(base, ac).overall) throw new Error('Unstable approach was not penalised.');
  const rough = computeComfort({ ...base, fpm: 620, bounces: 2 }, ac, unstableApproach);
  if (rough.score >= 100) throw new Error('Rough landing did not reduce cabin comfort.');
  const smooth = computeComfort(base, ac, null);
  if (smooth.score !== 100) throw new Error('Smooth landing should have full cabin comfort.');

  const lapsed = structuredClone(r);
  lapsed.pilot.createdAt = '2025-01-01T00:00:00.000Z';
  lapsed.pilot.hiredAt = '2025-01-01T00:00:00.000Z';
  if (currencyStatus(lapsed, nowIso).current) throw new Error('Old career with no landings should not be current.');
  let currencyThrew = false;
  try {
    startFlight(lapsed, rr.id);
  } catch {
    currencyThrew = true;
  }
  if (!currencyThrew) throw new Error('A non-current pilot could start a sector.');
  const recurrentState = completeRecurrentTraining(lapsed);
  if (!currencyStatus(recurrentState, nowIso).current) throw new Error('Recurrent training did not restore currency.');
  serverRules.validateCareerEconomics(recurrentState, (message: string) => {
    throw new Error(`Recurrent state failed server checks: ${message}`);
  });

  const someHoursAgo = new Date(Date.parse(nowIso) - 6 * 3600000).toISOString();
  const oneHourAgo = new Date(Date.parse(nowIso) - 1 * 3600000).toISOString();
  const dutyLog = { ...verifiedResult.log, flightTimes: { startedAt: someHoursAgo, takeoffAt: someHoursAgo, touchdownAt: oneHourAgo, rolloutAt: oneHourAgo, airborneMinutes: 290, blockMinutes: 300 } };
  const dutyHeavy = dutyStatus([dutyLog as typeof verifiedResult.log], nowIso, 420);
  if (dutyHeavy.canStart) throw new Error('Duty limit did not block a sector that exceeds 12 h.');
  const dutyRest = dutyStatus([], nowIso, 120);
  if (!dutyRest.canStart) throw new Error('Fresh pilot should be able to start a sector.');

  let diverted = startFlight(r, rr.id);
  const alternate = diverted.activeFlight!.alternateIata;
  diverted = divertFlight(diverted);
  if (diverted.activeFlight!.destination !== alternate) throw new Error('Diversion did not change the destination to the alternate.');
  const divRes = completeFlight(diverted, sampleLandingMetrics(AIRCRAFT[rr.aircraftCode]), 'Diverted for weather');
  if (!divRes.log.diversion || divRes.log.destination !== alternate) throw new Error('Diversion was not stored on the PIREP.');
  if (!divRes.log.unverified) throw new Error('Manual diversion should be unverified.');
  const fullBase = computePay(rr, getAirline(rr.airlineId)!, AIRCRAFT[rr.aircraftCode], getRank(r.pilot.rankIndex), divRes.landing.overall).basePay;
  if (divRes.pay.basePay >= fullBase) throw new Error('Diversion pay was not reduced.');
  serverRules.validateCareerEconomics(divRes.state, (message: string) => {
    throw new Error(`Diversion state failed server checks: ${message}`);
  });

  let salaried = claimMonthlySalary(verifiedResult.state);
  if (!salaried.ledger.some((entry) => entry.type === 'salary')) throw new Error('Salary claim did not add a ledger entry.');
  const nextSalary = nextSalaryAvailableAt(salaried);
  if (!nextSalary) throw new Error('Next salary date was not set.');
  let salaryThrew = false;
  try {
    claimMonthlySalary(salaried);
  } catch {
    salaryThrew = true;
  }
  if (!salaryThrew) throw new Error('Salary could be claimed twice in 30 days.');
  salaried = claimMonthlySalary(salaried, new Date(Date.parse(nowIso) + 31 * 86400000).toISOString());
  serverRules.validateCareerEconomics(salaried, (message: string) => {
    throw new Error(`Salary state failed server checks: ${message}`);
  });

  const roster = buildRoster(getAirline('swiftair')!, AIRLINE_ROUTES.swiftair, r.pilot, rosterWeekStart(nowIso));
  if (roster.length !== 3 || roster.some((line) => line.days.length !== 7)) throw new Error('Roster should have 3 bid lines of 7 days.');
  if (roster.some((line) => !line.days.some((day) => day.kind === 'reserve') || !line.days.some((day) => day.kind === 'off'))) {
    throw new Error('Roster lines should include reserve and off days.');
  }
  const bid = bidRoster(r, 'B', nowIso);
  if (bid.roster?.lineId !== 'B' || new Date(`${bid.roster.weekStart}T00:00:00.000Z`).getUTCDay() !== 1) {
    throw new Error('Roster bid was not stored on a Monday week.');
  }
  console.log('realism checks passed', { windPenalty: windy.windPenalty, stabilityPenalty: unstable.stabilityPenalty, comfort: rough.score, diversionBase: divRes.pay.basePay, recurrentCost: RECURRENT_COST });
}

// Timetables, reservations, preferred departure time and logbook day/night totals.
{
  const jfkAfternoon = zonedDateTimeToUtc('2026-12-23', '14:00', 'America/New_York');
  if (jfkAfternoon.toISOString() !== '2026-12-23T19:00:00.000Z') {
    throw new Error(`New York local 14:00 did not convert to 19:00 UTC (${jfkAfternoon.toISOString()}).`);
  }
  const londonAfternoon = zonedDateTimeToUtc('2026-12-23', '14:00', 'Europe/London');
  if (londonAfternoon.toISOString() !== '2026-12-23T14:00:00.000Z') {
    throw new Error('London local 14:00 did not convert to 14:00 UTC.');
  }
  const tokyoMorning = zonedDateTimeToUtc('2026-12-23', '14:00', 'Asia/Tokyo');
  if (tokyoMorning.toISOString() !== '2026-12-23T05:00:00.000Z') {
    throw new Error('Tokyo local 14:00 did not convert to 05:00 UTC.');
  }
  if (localDateAt(jfkAfternoon, 'America/New_York') !== '2026-12-23' || localTimeAt(jfkAfternoon, 'America/New_York') !== '14:00') {
    throw new Error('Local date or time did not round trip in the airport time zone.');
  }
  const jfkSummer = plannedDepartureUtcFor('JFK', '2026-07-15', '14:00');
  if (jfkSummer?.toISOString() !== '2026-07-15T18:00:00.000Z') {
    throw new Error(`JFK planned departure did not convert to UTC with daylight time (${jfkSummer?.toISOString()}).`);
  }
  if (plannedDepartureUtcFor('JFK', '2026-02-30', '14:00') !== null) {
    throw new Error('Planned departure accepted an invalid local date.');
  }
  const timetable = buildTimetable(rr, '2026-12-23');
  if (timetable.length !== 4) throw new Error('A daily timetable should have four departures.');
  if (!timetable.some((slot) => slot.label === 'Afternoon' && slot.departureLocal >= '14:00' && slot.departureLocal <= '17:20')) {
    throw new Error('The daily timetable is missing an afternoon departure.');
  }
  for (const slot of timetable) {
    if (Date.parse(slot.arrivalUtc) - Date.parse(slot.departureUtc) !== rr.blockMinutes * 60000) {
      throw new Error('Timetable arrival time does not match the sector block time.');
    }
    if (!slot.departureUtc || !slot.arrivalLocal) throw new Error('Timetable slot is incomplete.');
  }
  const nextDeparture = nextTimetableDeparture(rr, new Date('2026-12-23T12:00:00.000Z'));
  if (Date.parse(nextDeparture.departureUtc) < Date.parse('2026-12-23T12:00:00.000Z')) {
    throw new Error('Next timetable departure is in the past.');
  }

  const planPilot = createCareer({ name: 'Timetable Pilot', focus: 'cargo', path: 'regional', starterAirlineId: 'swiftair' });
  let planned = reserveFlight(planPilot, rr.id, '2026-12-25', '14:30', '2026-12-23T12:00:00.000Z');
  if (planned.reservation?.routeId !== rr.id || planned.reservation.plannedDepartureLocal !== '14:30') {
    throw new Error('Reservation was not stored.');
  }
  // The reservation never blocks another date or time.
  let plannedFlight = startFlight(planned, rr.id, { plannedDate: '2026-12-23', plannedDepartureLocal: '09:15' });
  if (plannedFlight.activeFlight?.plannedDepartureLocal !== '09:15' || plannedFlight.activeFlight.plannedDate !== '2026-12-23') {
    throw new Error('Chosen departure date and time were not saved on the active sector.');
  }
  if (plannedFlight.reservation !== null) throw new Error('A reservation should clear when its route starts.');
  const plannedResult = completeFlight(plannedFlight, sampleLandingMetrics(AIRCRAFT[rr.aircraftCode]), 'Afternoon planned flight');
  if (plannedResult.log.plannedDepartureLocal !== '09:15' || plannedResult.log.plannedDate !== '2026-12-23') {
    throw new Error('Chosen departure date and time were not saved on the PIREP.');
  }
  serverRules.validateCareerEconomics(plannedResult.state, (message: string) => {
    throw new Error(`Planned departure PIREP failed server checks: ${message}`);
  });
  const cancelled = cancelReservation(planned);
  if (cancelled.reservation !== null) throw new Error('Reservation was not cancelled.');
  let invalidReservationThrew = false;
  try {
    reserveFlight(planPilot, rr.id, '2026-12-25', '25:00');
  } catch {
    invalidReservationThrew = true;
  }
  if (!invalidReservationThrew) throw new Error('Reservation accepted an invalid departure time.');

  const dayLog = { ...plannedResult.log, plannedDepartureLocal: '14:00', blockMinutes: 120, date: '2026-12-23T12:00:00.000Z' };
  const nightLog = { ...plannedResult.log, plannedDepartureLocal: '22:00', blockMinutes: 120, date: '2026-12-23T12:00:00.000Z' };
  const totals = logbookTotals([dayLog, nightLog]);
  if (totals.dayHours !== 2 || totals.nightHours !== 2) {
    throw new Error(`Logbook day/night totals did not follow the planned local departure time (${totals.dayHours}/${totals.nightHours}).`);
  }
  console.log('timetable and reservation checks passed', {
    nextDeparture: `${nextDeparture.departureLocal} local`,
    afternoon: timetable.find((slot) => slot.label === 'Afternoon')?.departureLocal,
    dayHours: totals.dayHours,
    nightHours: totals.nightHours,
  });
}

// Server rules must match the app engine and the bundled career data snapshot.
const serverData = serverRules.CAREER_DATA;
if (Object.keys(serverData.routes).length !== ALL_ROUTES.length) {
  throw new Error('server/career-data.json is stale. Run npm run build:career-data.');
}
for (const rank of RANKS) {
  const mirror = serverData.ranks.find((item: { id: string }) => item.id === rank.id);
  if (!mirror || mirror.name !== rank.name || mirror.payMultiplier !== rank.payMultiplier || mirror.promotionBonus !== rank.promotionBonus) {
    throw new Error(`Server rank data does not match ${rank.name}. Run npm run build:career-data.`);
  }
}
for (const rating of TYPE_RATINGS) {
  const mirror = serverData.ratings.find((item: { id: string }) => item.id === rating.id);
  if (!mirror || mirror.name !== rating.name || mirror.cost !== rating.cost) {
    throw new Error(`Server rating data does not match ${rating.name}. Run npm run build:career-data.`);
  }
}
for (const airline of AIRLINES) {
  const mirror = serverData.airlines[airline.id];
  if (!mirror || mirror.name !== airline.name || mirror.tier !== airline.tier || mirror.cargo !== airline.cargo || mirror.payMultiplier !== airline.payMultiplier) {
    throw new Error(`Server airline data does not match ${airline.id}. Run npm run build:career-data.`);
  }
}
let comparedRules = 0;
for (const route of ALL_ROUTES) {
  const mirrorRoute = serverData.routes[route.id];
  if (!mirrorRoute) throw new Error(`Server route data is missing ${route.id}. Run npm run build:career-data.`);
  if (
    mirrorRoute.xpBase !== route.xpBase ||
    mirrorRoute.distanceNm !== route.distanceNm ||
    mirrorRoute.blockMinutes !== route.blockMinutes ||
    mirrorRoute.aircraftCode !== route.aircraftCode ||
    mirrorRoute.payFactor !== undefined
  ) {
    throw new Error(`Server route data does not match ${route.id}. Run npm run build:career-data.`);
  }
  const airline = getAirline(route.airlineId)!;
  const aircraft = AIRCRAFT[route.aircraftCode];
  const mirrorAirline = serverData.airlines[route.airlineId];
  const mirrorAircraft = serverData.aircraft[route.aircraftCode];
  for (const rank of RANKS) {
    const mirrorRank = serverData.ranks.find((item: { id: string }) => item.id === rank.id);
    for (const overall of [55, 80, 92, 96]) {
      const clientPay = computePay(route, airline, aircraft, rank, overall);
      const serverPay = serverRules.computePay(mirrorRoute, mirrorAirline, mirrorAircraft, mirrorRank, overall);
      if (JSON.stringify(clientPay) !== JSON.stringify(serverPay)) {
        throw new Error(`Server pay rules differ for ${route.id} at ${rank.name} (${overall}).`);
      }
      const clientXp = computeXp(route, overall);
      const serverXp = serverRules.computeXp(mirrorRoute, overall);
      if (clientXp !== serverXp) throw new Error(`Server XP rules differ for ${route.id}.`);
      if (perDiemFor(route, airline, aircraft) !== serverRules.perDiemFor(mirrorRoute, mirrorAirline, mirrorAircraft)) {
        throw new Error(`Server per diem rules differ for ${route.id}.`);
      }
      if (payloadBonusFor(clientPay.basePay, 0.72) !== serverRules.payloadBonusFor(serverPay.basePay, 0.72)) {
        throw new Error(`Server payload bonus rules differ for ${route.id}.`);
      }
      if (vrefForPayload(aircraft, 0.9) !== serverRules.vrefForPayload(mirrorAircraft, 0.9)) {
        throw new Error(`Server Vref load rules differ for ${route.id}.`);
      }
      if (monthlySalaryFor(airline, rank) !== serverRules.monthlySalaryFor(mirrorAirline, mirrorRank)) {
        throw new Error(`Server salary rules differ for ${route.id}.`);
      }
      comparedRules += 1;
    }
  }
}
let comparedLandings = 0;
for (const aircraft of Object.values(AIRCRAFT)) {
  const base = sampleLandingMetrics(aircraft);
  for (const metrics of [
    base,
    { ...base, fpm: 450, speed: aircraft.vref + 12, centerlineFt: 30, rollFt: Math.round(aircraft.landingRollRef * 1.3), touchdownZoneFt: 3300, bounces: 2 },
    { ...base, fpm: 2200, speed: 220, centerlineFt: 150, rollFt: 11000, touchdownZoneFt: 6000, bounces: 1 },
  ]) {
    const clientLanding = gradeLanding(metrics, aircraft);
    const serverLanding = serverRules.gradeLanding(metrics, serverData.aircraft[aircraft.code]);
    if (JSON.stringify(clientLanding) !== JSON.stringify(serverLanding)) {
      throw new Error(`Server landing rules differ for ${aircraft.code}.`);
    }
    const comps = crosswindComponents(320, 32, 270);
    const context = { runwayIdent: '27L', runwayHeading: 270, runwayLengthFt: 12000, wind: { direction: 320, speedKt: 32, gustKt: 45 }, crosswindKt: comps.crosswindKt, headwindKt: comps.headwindKt, flightCategory: 'IFR' };
    const approach = { stable: metrics.bounces === 0, gearDown: true, flapsPercent: 30, spoilersPercent: 0, landingLights: true, maxBankDeg: 22, maxG: 1.45 };
    const clientContextLanding = gradeLanding(metrics, aircraft, context, approach);
    const serverContextLanding = serverRules.gradeLanding(metrics, serverData.aircraft[aircraft.code], context, approach);
    if (JSON.stringify(clientContextLanding) !== JSON.stringify(serverContextLanding)) {
      throw new Error(`Server wind/stability landing rules differ for ${aircraft.code}.`);
    }
    const clientComfort = computeComfort(metrics, aircraft, approach);
    const serverComfort = serverRules.computeComfort(metrics, serverData.aircraft[aircraft.code], approach);
    if (JSON.stringify(clientComfort) !== JSON.stringify(serverComfort)) {
      throw new Error(`Server comfort rules differ for ${aircraft.code}.`);
    }
    comparedLandings += 1;
  }
}
console.log(`server career rules match the app engine (${comparedRules} pay/XP and ${comparedLandings} landing comparisons)`);
