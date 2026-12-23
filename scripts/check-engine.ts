import { createCareer, createDemoCareer, createRegionalTest, completeTypeRating, getOffers, acceptOffer, startFlight, completeFlight, nextRankInfo, landingAverage, ratingEligibility } from '../src/lib/career';
import { AIRLINE_ROUTES, getRoute } from '../src/data/networks';
import { AIRCRAFT } from '../src/data/fleet';
import { gradeLanding, sampleLandingMetrics, computePay } from '../src/lib/aviation';
import { getRank } from '../src/lib/career';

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
console.log('ledger vs balance', s.pilot.balance, s.ledger.reduce((a,e)=>a+e.amount,0), 'hours', s.pilot.hours, 'flights', s.pilot.flights, 'avg', landingAverage(s.pilot));

// Regional flow
let r = createCareer({ name: 'Regional Pilot', focus: 'cargo', path: 'regional', starterAirlineId: 'swiftair' });
console.log('REGIONAL', r.pilot.employerId, r.pilot.ratingIds, r.pilot.balance, r.pilot.rankIndex, 'offers', getOffers(r).length, getOffers(r).filter(o=>o.eligible).length);
const rr = AIRLINE_ROUTES[r.pilot.employerId!].find(x => AIRCRAFT[x.aircraftCode].ratingId === 'b737')!;
console.log('swiftair 737 route', rr.flightNo, rr.origin, rr.destination, rr.aircraftCode);
const bad = gradeLanding({fpm: 700, speed: 160, vref: 140, centerlineFt: 30, rollFt: 7000, touchdownZoneFt: 4000, bounces: 1}, AIRCRAFT.A320);
console.log('bad landing', bad.grade, bad.overall, bad.summary);
