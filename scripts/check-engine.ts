import { createCareer, createDemoCareer, createRegionalTest, completeTypeRating, getOffers, acceptOffer, startFlight, completeFlight, nextRankInfo, landingAverage, ratingEligibility } from '../src/lib/career';
import { ALL_ROUTES, AIRLINE_ROUTES, getRoute } from '../src/data/networks';
import { AIRLINES, getAirline } from '../src/data/airlines';
import { AIRCRAFT, TYPE_RATINGS } from '../src/data/fleet';
import { RANKS } from '../src/data/ranks';
import { gradeLanding, sampleLandingMetrics, computePay, computeXp } from '../src/lib/aviation';
import { getRank } from '../src/lib/career';
import * as serverRules from '../server/career-rules.mjs';
import type { TelemetryVerification } from '../src/types';

const demo = createDemoCareer();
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
    comparedLandings += 1;
  }
}
console.log(`server career rules match the app engine (${comparedRules} pay/XP and ${comparedLandings} landing comparisons)`);
