import { createCareer, createDemoCareer, completeTypeRating, getOffers, acceptOffer, applyToAirlines, getApplicationChoices, updatePreferredRegions, startFlight, startFreeFlight, completeFlight, nextRankInfo, landingAverage, ratingEligibility, dutyStatus, currencyStatus, divertFlight, bidRoster, reserveFlight, cancelReservation, completeRecurrentTraining, claimMonthlySalary, nextSalaryAvailableAt, RECURRENT_COST, awardBase, baseSeniorityRequirement, baseDemandFor, seniorityPoints, requestBaseTransfer, pilotPerformance, majorOfferThresholds, getTrackOffers, acceptTrackOffer, declineTrackOffer, trackOfferRefreshIn, trackSwitchCooldownRemaining, TRACK_OFFER_REFRESH_SECTORS, TRACK_SWITCH_COOLDOWN_SECTORS, estimatedMonthlyPayFor } from '../src/lib/career';
import { ALL_ROUTES, AIRLINE_ROUTES, blockMinutesFor, getRoute } from '../src/data/networks';
import { AIRLINES, airlineRatingIds, getAirline } from '../src/data/airlines';
import { AIRCRAFT, TYPE_RATINGS, matchSimAircraftTitle } from '../src/data/fleet';
import { RANKS } from '../src/data/ranks';
import { gradeLanding, sampleLandingMetrics, computePay, computeXp, computeComfort, perDiemFor, payloadBonusFor, vrefForPayload, monthlySalaryFor, crosswindComponents, logbookTotals, formatMoney, formatSignedMoney, formatDate, formatUtcClock, formatShortDate } from '../src/lib/aviation';
import { applyFormatSettings, CURRENCY_OPTIONS, LOCALE_OPTIONS, formatCurrency, formatNumber, formatNumberAuto, getFormatCurrency, getFormatLocale, isCurrencyCode, isLocaleCode } from '../src/lib/locale';
import { CATALOGS, en, t, translate } from '../src/lib/i18n';
import { buildRoster, rosterWeekStart } from '../src/lib/roster';
import { buildTimetable, localDateAt, localTimeAt, nextTimetableDeparture, plannedDepartureUtcFor, reservationMinutesUntil, zonedDateTimeToUtc } from '../src/lib/timetable';
import { getRank, readyOfferCount } from '../src/lib/career';
import { ACHIEVEMENTS, getAchievements, syncAchievements, unlockedAchievementCount } from '../src/lib/achievements';
import { buildSimBriefDispatchUrl, simbriefAircraftType } from '../src/lib/simbrief';
import { liveFlightStatus, realismChecks, TAXI_SPEED_LIMIT_KT } from '../src/lib/live-flight';
import { getAirport } from '../src/data/airports';
import * as serverRules from '../server/career-rules.mjs';
import { matchAircraftTitle as serverMatchAircraftTitle } from '../server/aircraft-match.mjs';
import { realismChecksFor as serverRealismChecks, realismPhase as serverRealismPhase } from '../server/realism.mjs';
import type { TelemetryLive, TelemetrySession, TelemetryVerification } from '../src/types';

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
const cadetChoices = getApplicationChoices(s);
const easyjetChoice = cadetChoices.find((choice) => choice.airline.id === 'easyjet');
if (!easyjetChoice || easyjetChoice.chance !== 25) {
  throw new Error('A rated cadet should see easyJet at medium acceptance (25%).');
}
if (getOffers(s).length !== 0) throw new Error('A new free agent should not see offers before applying.');
s = applyToAirlines(s, ['easyjet'], () => 0).state;
const cadetOffers = getOffers(s);
console.log('cadet offers', cadetOffers.length, cadetOffers.filter(o=>o.eligible).slice(0,5).map(o=>`${o.airlineId}:${o.tier}:${o.aircraftCode}`).join(', '));
const accepted = acceptOffer(s, cadetOffers.find(o=>o.eligible)!.airlineId);
s = accepted.state;
console.log('hired at', s.pilot.employerId, 'base', accepted.baseAward.baseIata, 'balance', s.pilot.balance, 'bonus', accepted.offer.signingBonus);
if (!s.pilot.baseIata || s.pilot.baseHistory?.length !== 1 || s.pilot.baseHistory[0].kind !== 'hire') {
  throw new Error('Accepting an offer did not record the hired base.');
}

// Base preferences: new hires get the lowest-demand choice, senior pilots hold a popular base.
{
  const jetblue = getAirline('jetblue')!;
  if (baseDemandFor(jetblue, 'JFK') !== 'high' || baseSeniorityRequirement(jetblue, 'JFK') <= baseSeniorityRequirement(jetblue, 'FLL')) {
    throw new Error('Popular base demand is not higher than a standard base.');
  }
  const now = Date.parse('2026-12-23T12:00:00.000Z');
  const newHire = { ...s.pilot, hiredAt: '2026-12-23T12:00:00.000Z', hours: 0, rankIndex: 0 };
  if (seniorityPoints(newHire, now) !== 0) throw new Error('A new hire should start with zero seniority points.');
  const junior = awardBase(jetblue, newHire, ['JFK', 'BOS', 'FLL'], now);
  if (junior.baseIata !== 'FLL' || junior.preferenceRank !== 3 || !junior.juniorAssignment) {
    throw new Error(`New hire should get the least popular choice (FLL), got ${junior.baseIata}.`);
  }
  const senior = { ...newHire, hiredAt: '2024-01-01T00:00:00.000Z', hours: 500, rankIndex: 4 };
  const firstChoice = awardBase(jetblue, senior, ['JFK', 'BOS', 'FLL'], now);
  if (firstChoice.baseIata !== 'JFK' || firstChoice.preferenceRank !== 1 || firstChoice.juniorAssignment) {
    throw new Error(`Senior pilot should hold JFK, got ${firstChoice.baseIata}.`);
  }
  try {
    awardBase(jetblue, newHire, ['JFK', 'JFK', 'FLL'], now);
    throw new Error('Duplicate base preferences were accepted.');
  } catch (error) {
    if (!/different base/i.test(String(error?.message))) throw error;
  }
  try {
    awardBase(jetblue, newHire, ['LHR', 'BOS', 'FLL'], now);
    throw new Error('A non-hub base was accepted.');
  } catch (error) {
    if (!/not a base/i.test(String(error?.message))) throw error;
  }
  const singleBaseAirline = getAirline('emirates')!;
  const singleAward = awardBase(singleBaseAirline, newHire, [singleBaseAirline.hubs[0]], now);
  if (singleAward.baseIata !== singleBaseAirline.hubs[0] || singleAward.juniorAssignment) {
    throw new Error('A single-base airline should assign its only base without a junior assignment.');
  }
  if (/junior/i.test(singleAward.message)) throw new Error('Single-base award message mentions a junior assignment.');
}

// Base transfers need seniority for popular bases.
{
  let baseCareer = createCareer({ name: 'Base Transfer', focus: 'passenger', path: 'cadet' });
  baseCareer = completeTypeRating(baseCareer, 'a320').state;
  baseCareer = applyToAirlines(baseCareer, ['easyjet'], () => 0).state;
  const offer = getOffers(baseCareer).find((item) => item.airlineId === 'easyjet' && item.eligible);
  if (!offer) throw new Error('Expected an eligible easyJet offer after the A320 rating.');
  const signed = acceptOffer(baseCareer, 'easyjet', ['LGW', 'MAN', 'BRS']);
  baseCareer = signed.state;
  if (baseCareer.pilot.baseIata !== 'MAN' || signed.baseAward.preferenceRank !== 2 || signed.baseAward.juniorAssignment) {
    throw new Error(`Expected MAN as the second choice for a new hire, got ${baseCareer.pilot.baseIata}.`);
  }
  try {
    requestBaseTransfer(baseCareer, 'LGW');
    throw new Error('A new hire transferred to a high-demand base without seniority.');
  } catch (error) {
    if (!/seniority points/i.test(String(error?.message))) throw error;
  }
  const seniorCareer = structuredClone(baseCareer);
  seniorCareer.pilot.hiredAt = '2024-01-01T00:00:00.000Z';
  seniorCareer.pilot.hours = 500;
  const transferred = requestBaseTransfer(seniorCareer, 'LGW', Date.parse('2026-12-23T12:00:00.000Z'));
  if (transferred.state.pilot.baseIata !== 'LGW' || transferred.fromBaseIata !== 'MAN') {
    throw new Error('Senior pilot base transfer did not move to LGW.');
  }
  if (transferred.state.pilot.baseHistory?.at(-1)?.kind !== 'transfer') {
    throw new Error('Base transfer was not recorded in base history.');
  }
  console.log('base transfer', transferred.message, 'seniority', transferred.seniority);
}

// Performance-based offers: regionals, smaller carriers, and legacy fast-track.
{
  const regionalPoor = createCareer({ name: 'Regional Offers', focus: 'passenger', path: 'regional', starterAirlineId: 'skywest' });
  const poorPerformance = pilotPerformance(regionalPoor.pilot);
  if (poorPerformance.tier !== 'developing') throw new Error(`Expected developing performance for a new regional pilot, got ${poorPerformance.score}.`);
  const regionalOffers = getOffers(regionalPoor);
  if (!regionalOffers.some((item) => item.airlineId !== 'skywest' && item.tier === 'regional' && item.eligible)) {
    throw new Error('A developing regional pilot should receive lateral regional offers.');
  }
  const poorCadet = createCareer({ name: 'Small Carrier', focus: 'passenger', path: 'cadet' });
  const ratedCadet = completeTypeRating(poorCadet, 'a320').state;
  const cadetChoices = getApplicationChoices(ratedCadet);
  const jetblueChoice = cadetChoices.find((choice) => choice.airline.id === 'jetblue');
  if (!jetblueChoice || jetblueChoice.band !== 'low' || jetblueChoice.chance !== 0) {
    throw new Error('A low-performance pilot should see top LCC JetBlue at low acceptance (0%).');
  }
  const easyjetChoice = cadetChoices.find((choice) => choice.airline.id === 'easyjet');
  if (!easyjetChoice || easyjetChoice.chance !== 25) {
    throw new Error('A low-performance pilot should still see easyJet at medium acceptance (25%).');
  }
  const declined = applyToAirlines(ratedCadet, ['jetblue', 'easyjet'], () => 0.99);
  if (declined.results.some((entry) => entry.accepted)) throw new Error('A 0% and 25% airline should both decline at roll 0.99.');
  if (getOffers(declined.state).length !== 0) throw new Error('Declined applications should not create offers.');
  const afterDenial = getApplicationChoices(declined.state);
  if (afterDenial.some((choice) => choice.airline.id === 'jetblue' || choice.airline.id === 'easyjet')) {
    throw new Error('Declined airlines should not be open for a second application.');
  }
  const euroOnly = updatePreferredRegions(ratedCadet, ['Europe']);
  const euroChoices = getApplicationChoices(euroOnly);
  if (euroChoices.length === 0 || !euroChoices.every((choice) => choice.airline.region === 'Europe')) {
    throw new Error('Preferred region filter did not limit application choices to Europe.');
  }
  const outsideEurope = getApplicationChoices(euroOnly, { includeOutsideRegion: true });
  if (!outsideEurope.some((choice) => choice.airline.region !== 'Europe')) {
    throw new Error('Relocation choices should include airlines outside the preferred region.');
  }
  if (!euroChoices.some((choice) => choice.airline.id === 'easyjet')) {
    throw new Error('Europe choices should include easyJet for an A320 pilot.');
  }

  const now = new Date().toISOString();
  const regionalBase = createCareer({ name: 'Legacy Track', focus: 'passenger', path: 'cadet' });
  const strongPilot = structuredClone(regionalBase);
  strongPilot.pilot.employerId = 'skywest';
  strongPilot.pilot.hiredAt = '2025-01-01T00:00:00.000Z';
  strongPilot.pilot.rankIndex = 3;
  strongPilot.pilot.hours = 150;
  strongPilot.pilot.flights = 40;
  strongPilot.pilot.ratingIds = ['a320', 'b737'];
  strongPilot.pilot.landingCount = 10;
  strongPilot.pilot.landingSum = 900;
  const high = pilotPerformance(strongPilot.pilot);
  if (high.tier !== 'elite') throw new Error(`Expected elite performance, got ${high.score} (${high.tier}).`);
  if (majorOfferThresholds(high).rankIndex !== 3 || majorOfferThresholds(high).hours !== 110) {
    throw new Error('Elite performance should lower the legacy carrier rank and hour thresholds.');
  }
  const legacyOffers = getOffers(strongPilot).filter((item) => item.tier === 'major');
  if (!legacyOffers.some((item) => item.eligible)) {
    throw new Error('A high-performing Senior First Officer should get an earlier legacy carrier offer.');
  }
  const partnerPilot = structuredClone(strongPilot);
  partnerPilot.pilot.landingSum = 700;
  const partnerPerformance = pilotPerformance(partnerPilot.pilot);
  if (partnerPerformance.tier !== 'strong') throw new Error(`Expected strong performance for partner fast-track, got ${partnerPerformance.score} (${partnerPerformance.tier}).`);
  const partnerOffers = getOffers(partnerPilot).filter((item) => item.tier === 'major');
  const deltaOffer = partnerOffers.find((item) => item.airlineId === 'delta');
  if (!deltaOffer || !deltaOffer.fastTrack) {
    throw new Error('A strong SkyWest pilot should get a partner fast-track First Officer offer at Delta.');
  }
  if (deltaOffer.requirements[1].label !== 'First Officer rank (partner fast-track)' || deltaOffer.requirements[2].label !== '90+ flight hours') {
    throw new Error(`Partner fast-track thresholds are wrong: ${deltaOffer.requirements.map((r) => r.label).join(' | ')}`);
  }
  if (!deltaOffer.eligible) throw new Error('Strong partner fast-track offer should be ready to sign.');
  const lufthansaOffer = partnerOffers.find((item) => item.airlineId === 'lufthansa');
  if (!lufthansaOffer || lufthansaOffer.fastTrack) {
    throw new Error('A non-partner legacy carrier should not get the partner fast-track.');
  }
  const partnerThresholds = majorOfferThresholds(high, true);
  if (partnerThresholds.rankIndex !== 2 || partnerThresholds.hours !== 66) {
    throw new Error('Elite partner fast-track should be First Officer at 66 hours.');
  }
  const weakPilot = structuredClone(strongPilot);
  weakPilot.pilot.rankIndex = 2;
  weakPilot.pilot.hours = 120;
  weakPilot.pilot.ratingIds = ['a320'];
  weakPilot.pilot.landingCount = 10;
  weakPilot.pilot.landingSum = 550;
  const weak = pilotPerformance(weakPilot.pilot);
  if (weak.tier !== 'developing') throw new Error(`Expected developing performance for a weak pilot, got ${weak.score} (${weak.tier}).`);
  if (getOffers(weakPilot).some((item) => item.tier === 'major' && item.eligible)) {
    throw new Error('A weak pilot should not get an early legacy carrier offer.');
  }
  console.log('performance offers', { high: high.score, highTier: high.tier, weak: weak.score, weakTier: weak.tier, regionalLateral: regionalOffers.filter((item) => item.tier === 'regional' && item.eligible && item.airlineId !== 'skywest').length });
  void now;
}

// Cross-track offers: licence gate, progress kept, pay comparison and server rules.
{
  const cadetBase = createCareer({ name: 'Track Switch', focus: 'passenger', path: 'cadet' });
  if (getTrackOffers(cadetBase).length !== 0) throw new Error('A free agent should not get track switch offers.');

  const regional = structuredClone(cadetBase);
  Object.assign(regional.pilot, {
    employerId: 'skywest',
    focus: 'passenger' as const,
    baseIata: 'SLC',
    rankIndex: 2,
    ratingIds: ['e175'],
    hiredAt: '2025-01-01T00:00:00.000Z',
    createdAt: '2025-01-01T00:00:00.000Z',
  });
  const regionalOffers = getTrackOffers(regional);
  if (regionalOffers.length === 0) throw new Error('A passenger regional pilot should receive cargo feeder offers.');
  if (
    !regionalOffers.every(
      (offer) =>
        offer.fromFocus === 'passenger' &&
        offer.toFocus === 'cargo' &&
        offer.tier === 'regional' &&
        getAirline(offer.airlineId)?.cargo === true &&
        getAirline(offer.airlineId)?.tier === 'regional',
    )
  ) {
    throw new Error('Regional passenger track offers should come from cargo regional feeders.');
  }
  const offer = regionalOffers[0];
  const offerAirline = getAirline(offer.airlineId)!;
  if (offer.eligible) throw new Error('A cross-track offer should need its new licence first.');
  if (offer.payDifference !== offer.newMonthlyPay - offer.currentMonthlyPay) {
    throw new Error('Track offer pay difference does not match the two pay estimates.');
  }
  if (offer.currentMonthlyPay !== estimatedMonthlyPayFor(regional.pilot, getAirline('skywest')!)) {
    throw new Error('Track offer current pay estimate does not match the current airline.');
  }
  if (offer.newMonthlyPay !== estimatedMonthlyPayFor(regional.pilot, offerAirline, offer.aircraftCode)) {
    throw new Error('Track offer new pay estimate does not match the offered airline.');
  }
  if (offer.payPercentChange === null) throw new Error('Track offer is missing its pay percentage change.');
  let blocked = false;
  try {
    acceptTrackOffer(regional, offer.airlineId);
  } catch (error) {
    blocked = /licence/i.test(error instanceof Error ? error.message : '');
  }
  if (!blocked) throw new Error('A track offer was accepted without the required licence.');
  if (regional.pilot.employerId !== 'skywest' || regional.pilot.focus !== 'passenger') {
    throw new Error('A blocked track offer changed the current employer or track.');
  }
  const licenceCheck = ratingEligibility(regional, offer.requiredRatingId);
  if (!licenceCheck.eligible) throw new Error(`Switch licence should be open for purchase: ${licenceCheck.reasons.join(' ')}`);
  const rated = completeTypeRating(regional, offer.requiredRatingId).state;
  const sameOffer = getTrackOffers(rated).find((item) => item.airlineId === offer.airlineId);
  if (!sameOffer?.eligible) throw new Error('The same track offer should become eligible after buying the licence.');
  const progress = {
    hours: rated.pilot.hours,
    flights: rated.pilot.flights,
    logs: rated.log.length,
    ratings: rated.pilot.ratingIds.length,
    startPath: rated.pilot.startPath,
  };
  const switched = acceptTrackOffer(rated, offer.airlineId);
  if (switched.state.pilot.employerId !== offer.airlineId || switched.state.pilot.focus !== 'cargo') {
    throw new Error('Accepting a cargo feeder offer did not move the pilot to the cargo track.');
  }
  if (
    switched.state.pilot.hours !== progress.hours ||
    switched.state.pilot.flights !== progress.flights ||
    switched.state.log.length !== progress.logs ||
    switched.state.pilot.ratingIds.length !== progress.ratings ||
    switched.state.pilot.startPath !== progress.startPath ||
    !switched.state.pilot.ratingIds.includes(offer.requiredRatingId)
  ) {
    throw new Error('A track switch did not keep the pilot progress and purchased licence.');
  }
  serverRules.validateCareerEconomics(switched.state, (message: string) => {
    throw new Error(`Track switch state failed server economics checks: ${message}`);
  });

  // Cooldown stops quick switch-backs: no offers until enough sectors are flown at the new airline.
  if (trackSwitchCooldownRemaining(switched.state.pilot) !== TRACK_SWITCH_COOLDOWN_SECTORS) {
    throw new Error('A track switch should start the full switch-back cooldown.');
  }
  if (getTrackOffers(switched.state, { roll: () => 0 }).length !== 0) {
    throw new Error('A pilot should not get track offers right after a track switch.');
  }
  const cooling = structuredClone(switched.state);
  cooling.pilot.flights += TRACK_SWITCH_COOLDOWN_SECTORS - 1;
  if (getTrackOffers(cooling, { roll: () => 0 }).length !== 0) {
    throw new Error('Track offers should stay closed until the switch cooldown ends.');
  }
  cooling.pilot.flights += 1;
  if (getTrackOffers(cooling, { roll: () => 0 }).length === 0) {
    throw new Error('Track offers should open again after the switch cooldown ends.');
  }

  // Offers refresh every TRACK_OFFER_REFRESH_SECTORS career sectors and declined offers return later.
  const refreshBase = structuredClone(cadetBase);
  Object.assign(refreshBase.pilot, {
    employerId: 'skywest',
    focus: 'passenger' as const,
    baseIata: 'SLC',
    rankIndex: 2,
    ratingIds: ['e175'],
    flights: 0,
    hiredAt: '2025-01-01T00:00:00.000Z',
    createdAt: '2025-01-01T00:00:00.000Z',
  });
  if (trackOfferRefreshIn(refreshBase.pilot) !== TRACK_OFFER_REFRESH_SECTORS) {
    throw new Error('A fresh pilot should see the full sector count before the next offer refresh.');
  }
  const baseOfferIds = getTrackOffers(refreshBase).map((item) => item.airlineId).join(',');
  if (!baseOfferIds) throw new Error('Expected track offers for the refresh check.');
  let refreshed = false;
  for (let window = 1; window <= 12 && !refreshed; window += 1) {
    const probe = structuredClone(refreshBase);
    probe.pilot.flights = window * TRACK_OFFER_REFRESH_SECTORS;
    refreshed = getTrackOffers(probe).map((item) => item.airlineId).join(',') !== baseOfferIds;
  }
  if (!refreshed) throw new Error('Track offers did not change after flying more career sectors.');
  const firstOfferId = baseOfferIds.split(',')[0];
  const onlyRoll = (airline: { id: string }) => (airline.id === firstOfferId ? 0 : 0.99);
  const isolated = getTrackOffers(refreshBase, { roll: onlyRoll });
  if (isolated.length !== 1 || isolated[0].airlineId !== firstOfferId) {
    throw new Error('The roll option should isolate one track offer.');
  }
  const declined = declineTrackOffer(refreshBase, firstOfferId);
  if (getTrackOffers(declined, { roll: onlyRoll }).length !== 0) {
    throw new Error('A declined track offer should stay hidden until the next refresh.');
  }
  let declinedBlocked = false;
  try {
    acceptTrackOffer(declined, firstOfferId);
  } catch (error) {
    declinedBlocked = /no longer available/i.test(error instanceof Error ? error.message : '');
  }
  if (!declinedBlocked) throw new Error('A declined track offer should not be accepted.');
  const nextWindow = structuredClone(declined);
  nextWindow.pilot.flights = TRACK_OFFER_REFRESH_SECTORS;
  const returned = getTrackOffers(nextWindow, { roll: onlyRoll });
  if (returned.length !== 1 || returned[0].airlineId !== firstOfferId) {
    throw new Error('A declined track offer should return after the next refresh.');
  }
  serverRules.validateCareerEconomics(declined, (message: string) => {
    throw new Error(`Declining a track offer failed server economics checks: ${message}`);
  });

  const lcc = structuredClone(cadetBase);
  Object.assign(lcc.pilot, {
    employerId: 'southwest',
    focus: 'passenger' as const,
    baseIata: 'DAL',
    rankIndex: 3,
    ratingIds: ['b737'],
    hiredAt: '2025-01-01T00:00:00.000Z',
    createdAt: '2025-02-01T00:00:00.000Z',
  });
  const lccOffers = getTrackOffers(lcc);
  if (lccOffers.length === 0) throw new Error('A low-cost passenger pilot should have a chance at a major cargo offer.');
  if (
    !lccOffers.every(
      (item) =>
        item.fromFocus === 'passenger' &&
        item.toFocus === 'cargo' &&
        item.tier === 'major' &&
        getAirline(item.airlineId)?.cargo === true &&
        getAirline(item.airlineId)?.tier === 'major',
    )
  ) {
    throw new Error('Low-cost passenger track offers should come from major cargo airlines.');
  }
  const lccOffer = lccOffers[0];
  if (lccOffer.eligible) throw new Error('A major cargo track offer should also need its licence first.');
  const lccRated = completeTypeRating(lcc, lccOffer.requiredRatingId).state;
  const lccSwitched = acceptTrackOffer(lccRated, lccOffer.airlineId).state;
  if (lccSwitched.pilot.focus !== 'cargo' || getAirline(lccSwitched.pilot.employerId)?.tier !== 'major') {
    throw new Error('Accepting a major cargo offer did not switch the low-cost pilot to cargo.');
  }
  serverRules.validateCareerEconomics(lccSwitched, (message: string) => {
    throw new Error(`LCC track switch state failed server economics checks: ${message}`);
  });

  const cargo = structuredClone(cadetBase);
  Object.assign(cargo.pilot, {
    employerId: 'swiftair',
    focus: 'cargo' as const,
    baseIata: 'LEJ',
    rankIndex: 2,
    ratingIds: ['atr72'],
    hiredAt: '2025-01-01T00:00:00.000Z',
    createdAt: '2025-03-01T00:00:00.000Z',
  });
  const cargoOffers = getTrackOffers(cargo);
  if (cargoOffers.length === 0) throw new Error('A cargo regional pilot should receive passenger regional offers.');
  if (
    !cargoOffers.every(
      (item) =>
        item.fromFocus === 'cargo' &&
        item.toFocus === 'passenger' &&
        item.tier === 'regional' &&
        getAirline(item.airlineId)?.cargo === false &&
        getAirline(item.airlineId)?.tier === 'regional',
    )
  ) {
    throw new Error('Cargo regional track offers should come from passenger regionals.');
  }
  // The sidebar badge counts only offers the pilot can sign right now.
  if (readyOfferCount(cadetBase) !== 0) {
    throw new Error('A free agent should have no ready offers for the badge.');
  }
  const badgeExpected = getOffers(rated).filter((item) => item.eligible).length + getTrackOffers(rated).filter((item) => item.eligible).length;
  if (readyOfferCount(rated) !== badgeExpected || badgeExpected < 1) {
    throw new Error('The ready offer badge should count same-track and cross-track offers the pilot can sign.');
  }
  if (readyOfferCount(switched.state) !== getOffers(switched.state).filter((item) => item.eligible).length) {
    throw new Error('Track offers in cooldown should not count toward the ready offer badge.');
  }

  console.log('track switch offers', {
    regional: regionalOffers.length,
    lcc: lccOffers.length,
    cargo: cargoOffers.length,
    pay: {
      current: offer.currentMonthlyPay,
      next: offer.newMonthlyPay,
      difference: offer.payDifference,
    },
  });
}

// Achievements: unlock from career progress, store once, and stay cosmetic.
{
  const start = createCareer({ name: 'Badge Pilot', focus: 'passenger', path: 'cadet' });
  const startBadges = getAchievements(start);
  if (startBadges.length !== ACHIEVEMENTS.length) throw new Error('Not every achievement is listed.');
  if (unlockedAchievementCount(start) !== 0) throw new Error('A new cadet should not hold any achievements.');
  const quiet = syncAchievements(start, '2026-12-26T00:00:00.000Z');
  if (quiet.state !== start || quiet.unlocked.length !== 0) {
    throw new Error('An unchanged career should not record achievements.');
  }

  const rated = completeTypeRating(start, 'a320').state;
  const ratingBadge = getAchievements(rated).find((item) => item.id === 'first-rating');
  if (!ratingBadge?.unlocked || ratingBadge.current !== 1 || ratingBadge.unlockedAt !== null) {
    throw new Error('A type rating should unlock the Type rated achievement.');
  }
  const stamped = syncAchievements(rated, '2026-12-26T00:00:00.000Z');
  if (stamped.unlocked.length !== 1 || stamped.unlocked[0].id !== 'first-rating') {
    throw new Error('The first achievement sync should report the new Type rated achievement.');
  }
  if (
    stamped.state.pilot.achievements?.length !== 1 ||
    stamped.state.pilot.achievements[0].at !== '2026-12-26T00:00:00.000Z' ||
    getAchievements(stamped.state).find((item) => item.id === 'first-rating')?.unlockedAt !== '2026-12-26T00:00:00.000Z'
  ) {
    throw new Error('A new achievement was not stored on the pilot with its unlock time.');
  }
  const repeat = syncAchievements(stamped.state);
  if (repeat.state !== stamped.state || repeat.unlocked.length !== 0) {
    throw new Error('An already earned achievement should not unlock again.');
  }
  if (rated.pilot.achievements !== undefined) throw new Error('Syncing achievements should not change the input state.');
  serverRules.validateCareerEconomics(stamped.state, (message: string) => {
    throw new Error(`A career with achievements failed server economics checks: ${message}`);
  });

  const flown = structuredClone(stamped.state);
  flown.pilot.flights = 10;
  flown.pilot.hours = 100;
  flown.pilot.rankIndex = 4;
  const progress = getAchievements(flown);
  for (const id of ['ten-sectors', 'hundred-hours', 'first-promotion', 'captain']) {
    if (!progress.find((item) => item.id === id)?.unlocked) {
      throw new Error(`${id} should unlock from the tuned career progress.`);
    }
  }
  const fifty = progress.find((item) => item.id === 'fifty-sectors');
  if (!fifty || fifty.unlocked || fifty.current !== 10) {
    throw new Error('A locked achievement should show capped progress toward its target.');
  }

  // Free flight hours and free flights do not count toward achievements.
  const freeHours = structuredClone(flown);
  freeHours.pilot.freeHours = 90;
  freeHours.pilot.hours = 500;
  if (getAchievements(freeHours).find((item) => item.id === 'five-hundred-hours')?.unlocked) {
    throw new Error('Free-flight hours should not unlock the 500 hours achievement.');
  }
  const poorLogs = structuredClone(stamped.state);
  poorLogs.log = [{ freeFlight: true, landing: { overall: 99 } } as unknown as (typeof poorLogs.log)[number]];
  if (getAchievements(poorLogs).find((item) => item.id === 'smooth-landing')?.unlocked) {
    throw new Error('A free flight landing should not unlock Silk smooth.');
  }
  const goodLogs = structuredClone(stamped.state);
  goodLogs.log = [
    { landing: { overall: 94 } } as unknown as (typeof goodLogs.log)[number],
    { landing: { overall: 95 } } as unknown as (typeof goodLogs.log)[number],
  ];
  if (!getAchievements(goodLogs).find((item) => item.id === 'smooth-landing')?.unlocked) {
    throw new Error('A career landing of 95 should unlock Silk smooth.');
  }
  const paid = structuredClone(stamped.state);
  paid.ledger.push({ id: 'led_salary', timestamp: '2026-12-26T00:00:00.000Z', type: 'salary', description: 'Monthly salary', amount: 0 });
  if (!getAchievements(paid).find((item) => item.id === 'first-payday')?.unlocked) {
    throw new Error('A salary payment should unlock First payday.');
  }
  console.log('achievements', { listed: ACHIEVEMENTS.length, unlocked: unlockedAchievementCount(demo) });
}

// Regional fast-start: top choices, LCC chance and denied-all fallback.
{
  const hiredEnvoy = createCareer(
    { name: 'Choice Hire', focus: 'passenger', path: 'regional', starterAirlineIds: ['skywest', 'republic', 'envoy'], preferredRegions: ['North America'] },
    { roll: () => 0.99 },
  );
  if (hiredEnvoy.pilot.employerId !== 'envoy' || hiredEnvoy.pilot.rankIndex !== 2 || hiredEnvoy.pilot.applications?.[2]?.status !== 'hired') {
    throw new Error(`Expected auto-placement at high-acceptance Envoy, got ${hiredEnvoy.pilot.employerId}.`);
  }
  if (hiredEnvoy.pilot.applications?.filter((entry) => entry.status === 'denied').length !== 2) {
    throw new Error('Declined top choices were not recorded as denied.');
  }
  if (hiredEnvoy.pilot.preferredRegions?.[0] !== 'North America') throw new Error('Preferred region was not saved.');
  serverRules.validateCareerEconomics(hiredEnvoy, (message: string) => {
    throw new Error(`Fast-start hire failed server economics checks: ${message}`);
  });

  const lccHigh = createCareer(
    { name: 'High LCC', focus: 'passenger', path: 'regional', starterAirlineIds: ['flydubai'], preferredRegions: ['Middle East'] },
    { roll: () => 0.99 },
  );
  if (lccHigh.pilot.employerId !== 'flydubai' || getAirline(lccHigh.pilot.employerId)?.tier !== 'lcc') {
    throw new Error('A high-acceptance low-cost choice should auto-place the pilot at the LCC.');
  }
  const firstChoiceHired = createCareer(
    { name: 'First Choice', focus: 'passenger', path: 'regional', starterAirlineIds: ['breeze', 'jetblue'], preferredRegions: ['North America'] },
    { roll: () => 0.99 },
  );
  if (firstChoiceHired.pilot.employerId !== 'breeze' || firstChoiceHired.pilot.applications?.length !== 1) {
    throw new Error('Fast-start placement should stop after the first choice that hires the pilot.');
  }
  const lccMedium = createCareer(
    { name: 'Medium LCC', focus: 'passenger', path: 'regional', starterAirlineIds: ['easyjet'], preferredRegions: ['Europe'] },
    { roll: () => 0 },
  );
  if (lccMedium.pilot.employerId !== 'easyjet') throw new Error('A medium LCC choice should accept at roll 0.');
  const lccDenied = createCareer(
    { name: 'Denied LCC', focus: 'passenger', path: 'regional', starterAirlineIds: ['easyjet'], preferredRegions: ['Europe'] },
    { roll: () => 0.99 },
  );
  if (lccDenied.pilot.employerId !== null) throw new Error('A medium LCC choice should decline at roll 0.99.');

  const deniedStart = createCareer(
    { name: 'Denied Start', focus: 'passenger', path: 'regional', starterAirlineIds: ['skywest', 'republic', 'horizon'], preferredRegions: ['North America'] },
    { roll: () => 0.99 },
  );
  if (deniedStart.pilot.employerId !== null || deniedStart.pilot.baseIata !== '') {
    throw new Error('A pilot declined by all top choices should start as a free agent.');
  }
  if (!deniedStart.pilot.applications || deniedStart.pilot.applications.length !== 3 || deniedStart.pilot.applications.some((entry) => entry.status !== 'denied')) {
    throw new Error('All declined fast-start applications should be recorded as denied.');
  }
  if (!deniedStart.ledger[0]?.description.startsWith('First officer joining advance — ')) {
    throw new Error('Denied fast-start pilot should keep the joining advance ledger entry.');
  }
  const fallbackChoices = getApplicationChoices(deniedStart);
  if (fallbackChoices.some((choice) => ['skywest', 'republic', 'horizon'].includes(choice.airline.id))) {
    throw new Error('Denied airlines should be excluded from the next application round.');
  }
  const envoyChoice = fallbackChoices.find((choice) => choice.airline.id === 'envoy');
  if (!envoyChoice || envoyChoice.chance !== 100) throw new Error('Envoy should be open at 100% after all top choices decline.');
  const fallbackApply = applyToAirlines(deniedStart, ['envoy']);
  const fallbackOffers = getOffers(fallbackApply.state);
  if (!fallbackOffers.some((offer) => offer.airlineId === 'envoy' && offer.eligible)) {
    throw new Error('Accepted application should create an eligible Envoy offer.');
  }
  const savedRandom = Math.random;
  Math.random = () => 0.999999;
  const fallbackHire = acceptOffer(fallbackApply.state, 'envoy').state;
  Math.random = savedRandom;
  if (fallbackHire.pilot.employerId !== 'envoy' || fallbackHire.pilot.applications?.find((entry) => entry.airlineId === 'envoy')?.status !== 'hired') {
    throw new Error('Accepting an application offer should always hire the pilot and mark the application hired.');
  }
  serverRules.validateCareerEconomics(fallbackHire, (message: string) => {
    throw new Error(`Fallback hire failed server economics checks: ${message}`);
  });

  // Every entry rating has a sure next choice, so a free agent cannot run out of airlines.
  for (const focus of ['passenger', 'cargo'] as const) {
    const ratings = new Set(
      AIRLINES.filter((airline) => airline.cargo === (focus === 'cargo') && (airline.tier === 'regional' || airline.tier === 'lcc'))
        .flatMap((airline) => airlineRatingIds(airline)),
    );
    for (const ratingId of ratings) {
      const freeAgent = createCareer({ name: 'Recovery', focus, path: 'cadet' });
      freeAgent.pilot.ratingIds = [ratingId];
      const choices = getApplicationChoices(freeAgent, { includeOutsideRegion: true });
      if (!choices.some((choice) => choice.band === 'high')) {
        throw new Error(`No high-acceptance entry airline is open for ${focus} rating ${ratingId}.`);
      }
    }
  }
  const a220FreeAgent = createCareer({ name: 'A220 Recovery', focus: 'passenger', path: 'cadet' });
  a220FreeAgent.pilot.ratingIds = ['a220'];
  const a220Denied = applyToAirlines(a220FreeAgent, ['jetblue'], () => 0.99).state;
  const a220Choices = getApplicationChoices(a220Denied, { includeOutsideRegion: true });
  if (!a220Choices.some((choice) => choice.airline.id === 'breeze' && choice.band === 'high')) {
    throw new Error('An A220 pilot denied by JetBlue should still have high-acceptance Breeze open.');
  }
  const expectedA220Operators: Record<string, string[]> = {
    jetblue: ['A223'],
    breeze: ['A221', 'A223'],
    delta: ['A221', 'A223'],
    airfrance: ['A223'],
    aircanada: ['A223'],
    qantaslink: ['A223'],
  };
  const a220Operators = AIRLINES.filter((airline) => airlineRatingIds(airline).includes('a220')).map((airline) => airline.id).sort();
  if (a220Operators.join(',') !== Object.keys(expectedA220Operators).sort().join(',')) {
    throw new Error(`A220 airline list changed: ${a220Operators.join(', ')}`);
  }
  for (const [airlineId, expectedCodes] of Object.entries(expectedA220Operators)) {
    const codes = [...new Set(AIRLINE_ROUTES[airlineId].filter((route) => AIRCRAFT[route.aircraftCode].ratingId === 'a220').map((route) => route.aircraftCode))].sort();
    if (codes.join(',') !== [...expectedCodes].sort().join(',')) {
      throw new Error(`${airlineId} A220 routes use ${codes.join(', ') || 'none'}, expected ${expectedCodes.join(', ')}`);
    }
  }
  const a220JobPilot = createCareer({ name: 'A220 Jobs', focus: 'passenger', path: 'cadet' });
  a220JobPilot.pilot.ratingIds = ['a220'];
  a220JobPilot.pilot.employerId = 'jetblue';
  a220JobPilot.pilot.hiredAt = '2025-01-01T00:00:00.000Z';
  a220JobPilot.pilot.rankIndex = 3;
  a220JobPilot.pilot.hours = 150;
  a220JobPilot.pilot.flights = 40;
  a220JobPilot.pilot.landingCount = 10;
  a220JobPilot.pilot.landingSum = 800;
  const a220JobOffers = getOffers(a220JobPilot);
  if (a220JobOffers.length === 0) throw new Error('An A220 pilot at JetBlue should see airline offers.');
  if (a220JobOffers.some((offer) => !airlineRatingIds(getAirline(offer.airlineId)!).includes('a220'))) {
    throw new Error('Job offers included an airline that does not fly a rating the pilot holds.');
  }
  if (!a220JobOffers.some((offer) => offer.airlineId === 'delta')) {
    throw new Error('An A220 pilot at JetBlue should see Delta as an A220 job offer.');
  }
  const a320FreeAgent = createCareer({ name: 'A320 Recovery', focus: 'passenger', path: 'cadet' });
  a320FreeAgent.pilot.ratingIds = ['a320'];
  const a320Denied = applyToAirlines(a320FreeAgent, ['easyjet', 'indigo'], () => 0.99).state;
  const a320Choices = getApplicationChoices(a320Denied, { includeOutsideRegion: true });
  if (!a320Choices.some((choice) => choice.airline.id === 'airasia' && choice.band === 'high')) {
    throw new Error('An A320 pilot denied by easyJet and IndiGo should still have high-acceptance AirAsia open.');
  }
  console.log('fast-start', { envoy: hiredEnvoy.pilot.employerId, lccHigh: lccHigh.pilot.employerId, lccMedium: lccMedium.pilot.employerId, deniedChoices: fallbackChoices.length, fallback: fallbackHire.pilot.employerId });
}
const routes = AIRLINE_ROUTES[s.pilot.employerId!];
const flyable = routes.find(r => s.pilot.ratingIds.includes(AIRCRAFT[r.aircraftCode].ratingId) && r.distanceNm > 300)!;
console.log('route', flyable.flightNo, flyable.origin, flyable.destination, flyable.aircraftCode, flyable.distanceNm, flyable.blockMinutes, flyable.cruiseAltFt);
s = startFlight(s, flyable.id, { weatherSource: 'VATSIM' });
const ac = AIRCRAFT[flyable.aircraftCode];
let manualCareerThrew = false;
try {
  completeFlight(s, sampleLandingMetrics(ac), 'Test landing');
} catch (error) {
  manualCareerThrew = /verified MSFS telemetry/i.test(error instanceof Error ? error.message : '');
}
if (!manualCareerThrew) throw new Error('Manual career PIREP was not rejected.');
console.log('manual career PIREP rejected', { flight: s.activeFlight?.flightNo, balance: s.pilot.balance, hours: s.pilot.hours });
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
  aircraftTitle: 'PMDG 737-800',
  aircraftRatingId: 'b737',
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

// Free flights also require verified telemetry. The aircraft must be in the airline fleet and able to fly the route.
const freeAircraft = AIRCRAFT.AT7F;
const freeMetrics = sampleLandingMetrics(freeAircraft);
const freeStart = startFreeFlight(verifiedResult.state, rr.id, freeAircraft.code);
if (
  !freeStart.activeFlight ||
  freeStart.activeFlight.aircraftCode !== freeAircraft.code ||
  freeStart.activeFlight.blockMinutes !== blockMinutesFor(rr.distanceNm, freeAircraft.cruiseKt) ||
  freeStart.activeFlight.freeFlightRule !== 2
) {
  throw new Error('Free flight did not use the selected fleet aircraft and its scheduled block time.');
}
for (const [label, routeId, code] of [
  ['cargo airline', rr.id, 'A320'],
  ['SkyWest', AIRLINE_ROUTES.skywest[0].id, 'A320'],
  ['Southwest', AIRLINE_ROUTES.southwest[0].id, 'A320'],
] as const) {
  let blocked = false;
  try {
    startFreeFlight(verifiedResult.state, routeId, code);
  } catch (error) {
    blocked = /cannot fly/i.test(error instanceof Error ? error.message : '');
  }
  if (!blocked) throw new Error(`Unrealistic free flight aircraft was accepted for ${label}.`);
}
const southwestRoute = AIRLINE_ROUTES.southwest.find((route) => route.aircraftCode === 'B738')!;
const southwestFree = startFreeFlight(verifiedResult.state, southwestRoute.id, 'B38M');
if (southwestFree.activeFlight?.aircraftCode !== 'B38M') {
  throw new Error('Southwest free flight did not accept another Boeing from its fleet.');
}
const skywestRoute = AIRLINE_ROUTES.skywest.find((route) => route.aircraftCode === 'E75L')!;
const skywestFree = startFreeFlight(verifiedResult.state, skywestRoute.id, 'CRJ9');
if (skywestFree.activeFlight?.aircraftCode !== 'CRJ9') {
  throw new Error('SkyWest free flight did not accept another aircraft from its fleet.');
}
const shortRange = ALL_ROUTES.map((route) => {
  const airline = getAirline(route.airlineId);
  if (!airline) return null;
  const aircraft = Object.values(AIRCRAFT).find(
    (item) => airline.fleet.includes(item.code) && item.cargo === route.cargo && item.rangeNm * 1.02 < route.distanceNm,
  );
  return aircraft ? { route, aircraft } : null;
}).find(Boolean);
if (!shortRange) throw new Error('No short-range test route was found.');
let shortRangeBlocked = false;
try {
  startFreeFlight(verifiedResult.state, shortRange.route.id, shortRange.aircraft.code);
} catch (error) {
  shortRangeBlocked = /cannot fly/i.test(error instanceof Error ? error.message : '');
}
if (!shortRangeBlocked) {
  throw new Error(`Free flight accepted ${shortRange.aircraft.code} outside its range on ${shortRange.route.id}.`);
}
let manualFreeThrew = false;
try {
  completeFlight(freeStart, freeMetrics, 'Free manual');
} catch (error) {
  manualFreeThrew = /verified MSFS telemetry/i.test(error instanceof Error ? error.message : '');
}
if (!manualFreeThrew) throw new Error('Manual free flight PIREP was not rejected.');
const freeBefore = verifiedResult.state.pilot;
const freeTelemetry: TelemetryVerification = {
  ...telemetry,
  sessionId: 'test-session-free',
  flightId: freeStart.activeFlight!.id,
  logId: 'log_test_free',
  receipt: 'test-payload-free.test-signature',
  aircraftTitle: 'Microsoft ATR 72-600',
  aircraftRatingId: 'atr72',
  metrics: {
    fpm: freeMetrics.fpm,
    speed: freeMetrics.speed,
    centerlineFt: freeMetrics.centerlineFt,
    rollFt: freeMetrics.rollFt,
    touchdownZoneFt: freeMetrics.touchdownZoneFt,
    bounces: freeMetrics.bounces,
  },
};
const freeResult = completeFlight(freeStart, freeMetrics, '', freeTelemetry);
if (freeResult.log.freeFlight !== true || freeResult.log.telemetry?.verified !== true) {
  throw new Error('Verified free flight was not saved as a verified free flight.');
}
if (freeResult.log.aircraftCode !== freeAircraft.code || freeResult.log.cargo !== freeAircraft.cargo) {
  throw new Error('Free flight did not keep the selected aircraft and its cargo type.');
}
if (freeResult.log.pay.total !== 0 || freeResult.log.xpEarned !== 0) {
  throw new Error('Verified free flight earned pay or XP.');
}
if (freeResult.state.pilot.landingCount !== freeBefore.landingCount || freeResult.state.pilot.flights !== freeBefore.flights) {
  throw new Error('Free flight changed the landing average or career flight count.');
}
if (!(freeResult.state.pilot.freeHours! > (freeBefore.freeHours ?? 0))) {
  throw new Error('Verified free flight did not add free-flight hours.');
}
serverRules.validateCareerEconomics(freeResult.state, (message: string) => {
  throw new Error(`Verified free flight state failed server economics checks: ${message}`);
});
console.log('manual free flight PIREP rejected and verified fleet free flight accepted', {
  aircraft: freeResult.log.aircraftCode,
  routeAircraft: rr.aircraftCode,
  rule: freeResult.log.freeFlightRule,
  hours: freeResult.log.blockMinutes / 60,
});

// Time acceleration cuts a few landing points but the flight stays verified and rated.
{
  const baseFlight = startFlight(r, rr.id);
  const baseTelemetry: TelemetryVerification = {
    ...telemetry,
    sessionId: 'test-session-rate-base',
    flightId: baseFlight.activeFlight!.id,
    logId: 'log_test_rate_base',
    receipt: 'rate-base.payload.sig',
  };
  const baseResult = completeFlight(baseFlight, verifiedMetrics, '', baseTelemetry);
  const accelFlight = startFlight(r, rr.id);
  const accelTelemetry: TelemetryVerification = {
    ...baseTelemetry,
    sessionId: 'test-session-rate-4',
    flightId: accelFlight.activeFlight!.id,
    logId: 'log_test_rate_4',
    receipt: 'rate-4.payload.sig',
    maxSimRate: 4,
  };
  const accelResult = completeFlight(accelFlight, verifiedMetrics, '', accelTelemetry);
  const expectedPenalty = 5;
  if (accelResult.log.landing.timeAccelPenalty !== expectedPenalty || accelResult.log.landing.timeAccelMaxRate !== 4) {
    throw new Error(`Time acceleration penalty was not recorded (${accelResult.log.landing.timeAccelPenalty}, ${accelResult.log.landing.timeAccelMaxRate}).`);
  }
  if (accelResult.log.landing.overall !== baseResult.log.landing.overall - expectedPenalty) {
    throw new Error(`Time acceleration should cut ${expectedPenalty} points: ${baseResult.log.landing.overall} -> ${accelResult.log.landing.overall}.`);
  }
  if (accelResult.state.pilot.landingCount !== baseResult.state.pilot.landingCount) {
    throw new Error('Time-accelerated flight did not count toward the landing average.');
  }
  serverRules.validateCareerEconomics(accelResult.state, (message: string) => {
    throw new Error(`Time acceleration state failed server economics checks: ${message}`);
  });
  console.log('time acceleration penalty', {
    base: baseResult.log.landing.overall,
    accelerated: accelResult.log.landing.overall,
    penalty: accelResult.log.landing.timeAccelPenalty,
  });
}

// Aircraft title matching ignores livery text, word order and punctuation, on the app and server.
{
  const cases: [string, string | null][] = [
    ['FlyByWire A32NX', 'a320'],
    ['Airbus A320neo British Airways', 'a320'],
    ['FenixSim A320 IAE', 'a320'],
    ['Fenix A319 British Airways', 'a320'],
    ['Fenix A321 IAE', 'a320'],
    ['FenixA320', 'a320'],
    ['FNX A320', 'a320'],
    ['O1AEWF', 'a320'],
    ['ATCCOM.AC_MODEL A319.0.text', 'a320'],
    ['ATCCOM.AC_MODEL A320.0.text', 'a320'],
    ['ATCCOM.AC_MODEL A321.0.text', 'a320'],
    ['A319', 'a320'],
    ['A20N easyJet', 'a320'],
    ['PMDG 737-800NGXu KLM', 'b737'],
    ['Boeing 737-900ER', 'b737'],
    ['737-800 Ryanair', 'b737'],
    ['B738 Southwest', 'b737'],
    ['Headwind A330-900 Lufthansa', 'a330'],
    ['Asobo Studio 787-10', 'b787'],
    ['Boeing 767-300ER Delta', 'b767f'],
    ['A220-300 JetBlue', 'a220'],
    ['Cessna 208B Grand Caravan', 'c208'],
    ['Unknown Plane 123', null],
  ];
  for (const [title, expected] of cases) {
    const client = matchSimAircraftTitle(title);
    const server = serverMatchAircraftTitle(title);
    if ((client?.ratingId ?? null) !== expected) {
      throw new Error(`Client title match for "${title}" was ${client?.ratingId ?? 'none'}, expected ${expected}.`);
    }
    if ((server?.ratingId ?? null) !== expected) {
      throw new Error(`Server title match for "${title}" was ${server?.ratingId ?? 'none'}, expected ${expected}.`);
    }
  }
  console.log('aircraft title matching checks passed', { titles: cases.length });
}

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
let aircraftMismatchThrew = false;
try {
  const tf6 = startFlight(r, rr.id);
  completeFlight(tf6, verifiedMetrics, '', { ...telemetry, aircraftTitle: 'FlyByWire A32NX', aircraftRatingId: 'a320' });
} catch {
  aircraftMismatchThrew = true;
}
if (!aircraftMismatchThrew) throw new Error('Verified telemetry for a different aircraft type was not rejected.');
let unknownAircraftThrew = false;
try {
  const tf7 = startFlight(r, rr.id);
  completeFlight(tf7, verifiedMetrics, '', { ...telemetry, aircraftTitle: 'Unknown Plane 123', aircraftRatingId: 'b737' });
} catch {
  unknownAircraftThrew = true;
}
if (!unknownAircraftThrew) throw new Error('Verified telemetry for an unknown aircraft was not rejected.');
{
  const summary = {
    score: 67,
    label: 'Fair',
    checks: [
      { id: 'landing-lights', label: 'Landing lights', score: 100, trackedSeconds: 200, flaggedSeconds: 0 },
      { id: 'taxi-lights', label: 'Taxi lights', score: 0, trackedSeconds: 100, flaggedSeconds: 100 },
    ],
  };
  const rf = startFlight(r, rr.id);
  const realismResult = completeFlight(rf, verifiedMetrics, '', {
    ...telemetry,
    sessionId: 'test-session-realism',
    flightId: rf.activeFlight!.id,
    logId: 'log_test_realism',
    realism: summary,
  });
  if (!realismResult.log.realism || realismResult.log.realism.score !== 67) {
    throw new Error('Signed realism summary was not copied to the PIREP.');
  }
  if (JSON.stringify(realismResult.log.realism) !== JSON.stringify(realismResult.log.telemetry?.realism)) {
    throw new Error('PIREP realism summary does not match the signed telemetry summary.');
  }
  serverRules.validateCareerEconomics(realismResult.state, (message: string) => {
    throw new Error(`Realism summary PIREP failed server checks: ${message}`);
  });
}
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
  let manualDivertThrew = false;
  try {
    completeFlight(diverted, sampleLandingMetrics(AIRCRAFT[rr.aircraftCode]), 'Diverted for weather');
  } catch (error) {
    manualDivertThrew = /verified MSFS telemetry/i.test(error instanceof Error ? error.message : '');
  }
  if (!manualDivertThrew) throw new Error('Manual diversion PIREP was not rejected.');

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
  console.log('realism checks passed', { windPenalty: windy.windPenalty, stabilityPenalty: unstable.stabilityPenalty, comfort: rough.score, divertedDestination: diverted.activeFlight!.destination, recurrentCost: RECURRENT_COST });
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
  const reminderNow = Date.parse('2026-12-25T12:00:00.000Z');
  const minutesUntil = reservationMinutesUntil(rr, planned.reservation, reminderNow);
  const minutesUntilLater = reservationMinutesUntil(rr, planned.reservation, reminderNow + 30 * 60000);
  if (minutesUntil === null || minutesUntilLater === null || minutesUntil - minutesUntilLater !== 30) {
    throw new Error('Reservation reminder countdown did not follow the planned departure time.');
  }
  if (reservationMinutesUntil(rr, { plannedDate: '2026-02-30', plannedDepartureLocal: '14:30' }, reminderNow) !== null) {
    throw new Error('Reservation reminder accepted an invalid planned date.');
  }
  // The reservation never blocks another date or time.
  let plannedFlight = startFlight(planned, rr.id, { plannedDate: '2026-12-23', plannedDepartureLocal: '09:15' });
  if (plannedFlight.activeFlight?.plannedDepartureLocal !== '09:15' || plannedFlight.activeFlight.plannedDate !== '2026-12-23') {
    throw new Error('Chosen departure date and time were not saved on the active sector.');
  }
  if (plannedFlight.reservation !== null) throw new Error('A reservation should clear when its route starts.');
  const plannedResult = completeFlight(plannedFlight, sampleLandingMetrics(AIRCRAFT[rr.aircraftCode]), 'Afternoon planned flight', {
    ...telemetry,
    sessionId: 'test-session-planned',
    flightId: plannedFlight.activeFlight!.id,
    logId: 'log_test_planned',
    receipt: 'planned-payload.planned-signature',
  });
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
  const acceleratedLog = {
    ...plannedResult.log,
    blockMinutes: 120,
    flightTimes: {
      startedAt: '2026-12-23T12:00:00.000Z',
      takeoffAt: null,
      touchdownAt: null,
      rolloutAt: null,
      airborneMinutes: 50,
      blockMinutes: 60,
    },
  };
  const acceleratedTotals = logbookTotals([acceleratedLog]);
  if (acceleratedTotals.flownHours !== 1 || acceleratedTotals.scheduledHours !== 2) {
    throw new Error(`Logbook did not show flown versus scheduled hours (${acceleratedTotals.flownHours}/${acceleratedTotals.scheduledHours}).`);
  }
  console.log('timetable and reservation checks passed', {
    nextDeparture: `${nextDeparture.departureLocal} local`,
    afternoon: timetable.find((slot) => slot.label === 'Afternoon')?.departureLocal,
    dayHours: totals.dayHours,
    nightHours: totals.nightHours,
  });
}

// SimBrief dispatch URLs prefill the selected sector for filing in the browser.
{
  const delta = getAirline('delta')!;
  const route = getRoute('delta:ATL-JFK:0')!;
  const url = new URL(
    buildSimBriefDispatchUrl({
      pilotId: '123456',
      airline: delta,
      route,
      departureUtc: new Date('2026-12-24T19:05:00.000Z'),
    }),
  );
  if (`${url.origin}${url.pathname}` !== 'https://dispatch.simbrief.com/options/custom') {
    throw new Error(`SimBrief dispatch URL uses an unexpected endpoint: ${url.origin}${url.pathname}`);
  }
  const expectParam = (key: string, value: string) => {
    if (url.searchParams.get(key) !== value) {
      throw new Error(`SimBrief dispatch URL ${key} was ${url.searchParams.get(key)}, expected ${value}.`);
    }
  };
  expectParam('airline', 'DAL');
  expectParam('fltnum', '419');
  expectParam('type', 'A320');
  expectParam('orig', 'KATL');
  expectParam('dest', 'KJFK');
  expectParam('date', '24DEC26');
  expectParam('deph', '19');
  expectParam('depm', '05');
  expectParam('steh', '2');
  expectParam('stem', '05');
  expectParam('callsign', 'DAL419');
  expectParam('altn', 'KBOS');
  expectParam('fl', '33000');
  expectParam('pid', '123456');

  const laxRoute = ALL_ROUTES.find((item) => item.origin === 'LAX')!;
  const laxDeparture = plannedDepartureUtcFor('LAX', '2026-12-31', '18:00')!;
  const laxUrl = new URL(
    buildSimBriefDispatchUrl({
      pilotId: '7654321',
      airline: getAirline(laxRoute.airlineId)!,
      route: laxRoute,
      departureUtc: laxDeparture,
    }),
  );
  if (laxDeparture.toISOString() !== '2027-01-01T02:00:00.000Z') {
    throw new Error(`LAX New Year local departure converted to ${laxDeparture.toISOString()} instead of 2027-01-01T02:00:00.000Z.`);
  }
  if (laxUrl.searchParams.get('date') !== '01JAN27' || laxUrl.searchParams.get('deph') !== '02' || laxUrl.searchParams.get('depm') !== '00') {
    throw new Error(`SimBrief dispatch URL did not use the UTC departure date across New Year: ${laxUrl.search}`);
  }

  const typeMap: Record<string, string> = {
    AT72: 'AT76',
    AT7F: 'AT76',
    AT42: 'AT46',
    E75L: 'E175',
    A221: 'BCS1',
    A223: 'BCS3',
    B38F: 'B738',
    B73F: 'B737',
    B748F: 'B48F',
    B744F: 'B74F',
    A33F: 'A332',
    A34F: 'A343',
    A31F: 'A310',
    B72F: 'B722',
    B46F: 'B462',
    M11F: 'MD1F',
    E19F: 'E190',
    C408: 'C208',
    BE99: 'B190',
    SF3F: 'SF34',
    DC6F: 'DC6',
  };
  for (const [appCode, simbriefCode] of Object.entries(typeMap)) {
    if (simbriefAircraftType(appCode) !== simbriefCode) {
      throw new Error(`SimBrief type for ${appCode} should be ${simbriefCode}, got ${simbriefAircraftType(appCode)}.`);
    }
    if (!AIRCRAFT[appCode]) throw new Error(`SimBrief type map references unknown aircraft ${appCode}.`);
  }
  if (simbriefAircraftType('A320') !== 'A320') throw new Error('A supported SimBrief type should pass through unchanged.');
  for (const item of ALL_ROUTES) {
    const dispatchUrl = new URL(
      buildSimBriefDispatchUrl({
        pilotId: '123456',
        airline: getAirline(item.airlineId)!,
        route: item,
        departureUtc: new Date('2026-12-24T12:00:00.000Z'),
      }),
    );
    for (const key of ['airline', 'fltnum', 'type', 'orig', 'dest', 'date', 'deph', 'depm', 'steh', 'stem', 'callsign', 'altn', 'fl', 'pid']) {
      if (!dispatchUrl.searchParams.get(key)) throw new Error(`SimBrief dispatch URL for ${item.id} is missing ${key}.`);
    }
  }
  console.log('SimBrief dispatch URL checks passed', { sample: route.id, date: '01JAN27', mappedTypes: Object.keys(typeMap).length });
}

// Live flight status and realism checks from telemetry samples.
{
  const route = getRoute('delta:ATL-JFK:0')!;
  const atl = getAirport('ATL')!;
  const jfk = getAirport('JFK')!;
  const nowMs = Date.parse('2026-12-24T19:00:00.000Z');
  const baseLive: TelemetryLive = {
    lat: atl.lat,
    lon: atl.lon,
    aglFt: 0,
    iasKt: 0,
    gsKt: 0,
    vsFpm: 0,
    heading: 90,
    onGround: true,
    landingLights: false,
    taxiLights: true,
    strobeLights: false,
    beaconLights: true,
    navLights: true,
    gearDown: true,
    flapsPercent: 0,
    spoilersPercent: 0,
  };
  const sessionBase: TelemetrySession = {
    id: 'live_test',
    flightId: 'live_flight',
    origin: 'ATL',
    destination: 'JFK',
    startedAt: '2026-12-24T18:50:00.000Z',
    armedAt: '2026-12-24T18:50:00.000Z',
    state: 'waiting',
    originSeen: true,
    takeoffAt: null,
    touchdownAt: null,
    rolloutAt: null,
    completedAt: null,
    pathNm: 0,
    maxAglFt: 0,
    goArounds: 0,
    bounces: 0,
    linkLosses: 0,
    runway: null,
    metrics: null,
    verification: null,
    filingToken: null,
    tokenIssuedAt: null,
    failure: null,
  };

  const assertServerMatchesClient = (
    label: string,
    liveSample: TelemetryLive,
    status: NonNullable<ReturnType<typeof liveFlightStatus>>,
    sessionState: TelemetrySession['state'],
    takeoffAtMs: number | null,
  ) => {
    const serverPhase = serverRealismPhase({
      live: liveSample,
      sessionState,
      takeoffAtMs,
      originAirport: atl,
      destinationAirport: jfk,
      nowMs,
    });
    const clientTones = realismChecks(liveSample, status.phase)
      .map((check) => `${check.id}:${check.tone}`)
      .join('|');
    const serverTones = (serverRealismChecks(liveSample, serverPhase) as { id: string; tone: string }[])
      .map((check) => `${check.id}:${check.tone}`)
      .join('|');
    if (serverPhase !== status.phase) {
      throw new Error(`Server realism phase for ${label} was ${serverPhase}, client phase was ${status.phase}.`);
    }
    if (serverTones !== clientTones) {
      throw new Error(`Server realism checks for ${label} differ from the client: ${serverTones} vs ${clientTones}.`);
    }
  };

  const preflight = liveFlightStatus(baseLive, sessionBase, route, nowMs)!;
  if (preflight.phase !== 'preflight' || preflight.label !== 'Preflight') {
    throw new Error(`Parked at the gate should be preflight, got ${preflight.phase}.`);
  }
  const taxiLive = { ...baseLive, gsKt: 18 };
  const taxi = liveFlightStatus(taxiLive, sessionBase, route, nowMs)!;
  if (taxi.phase !== 'taxi') throw new Error(`Moving on the ground before takeoff should be taxi, got ${taxi.phase}.`);
  const taxiChecks = realismChecks(taxiLive, taxi.phase);
  const checkTone = (id: string) => taxiChecks.find((check) => check.id === id)?.tone;
  if (checkTone('taxi-lights') !== 'good' || checkTone('strobes') !== 'good' || checkTone('taxi-speed') !== 'good') {
    throw new Error('Taxi lights on, strobes off and 18 kt should pass the taxi checks.');
  }
  assertServerMatchesClient('taxi', taxiLive, taxi, 'waiting', null);
  const fastTaxiLive = { ...taxiLive, gsKt: TAXI_SPEED_LIMIT_KT + 5, taxiLights: false, strobeLights: true, landingLights: false };
  const fastTaxiChecks = realismChecks(fastTaxiLive, taxi.phase);
  for (const id of ['taxi-lights', 'strobes', 'taxi-speed']) {
    if (fastTaxiChecks.find((check) => check.id === id)?.tone !== 'warn') {
      throw new Error(`Fast taxi with taxi lights off and strobes on should warn for ${id}.`);
    }
  }

  const takeoffLive = {
    ...baseLive,
    lat: atl.lat + 0.05,
    lon: atl.lon,
    aglFt: 900,
    iasKt: 160,
    gsKt: 170,
    vsFpm: 1800,
    onGround: false,
    landingLights: true,
    taxiLights: false,
    strobeLights: true,
    gearDown: false,
  };
  const takeoff = liveFlightStatus(
    takeoffLive,
    { ...sessionBase, state: 'airborne', takeoffAt: new Date(nowMs - 30000).toISOString() },
    route,
    nowMs,
  )!;
  if (takeoff.phase !== 'takeoff') throw new Error(`Early climb after takeoff should be takeoff, got ${takeoff.phase}.`);
  if (takeoff.eteMinutes === null || takeoff.progressPct === null) {
    throw new Error('Airborne status should show ETE and route progress.');
  }
  assertServerMatchesClient('takeoff', takeoffLive, takeoff, 'airborne', nowMs - 30000);

  const midLat = (atl.lat + jfk.lat) / 2;
  const midLon = (atl.lon + jfk.lon) / 2;
  const cruiseLive = { ...takeoffLive, lat: midLat, lon: midLon, aglFt: 33000, gsKt: 450, vsFpm: 0 };
  const cruise = liveFlightStatus(
    cruiseLive,
    { ...sessionBase, state: 'airborne', takeoffAt: '2026-12-24T18:55:00.000Z' },
    route,
    nowMs,
  )!;
  if (cruise.phase !== 'cruise') throw new Error(`Level flight at altitude should be cruise, got ${cruise.phase}.`);
  if (cruise.progressPct === null || cruise.progressPct < 35 || cruise.progressPct > 65) {
    throw new Error(`Midpoint progress should be near 50%, got ${cruise.progressPct}.`);
  }
  assertServerMatchesClient('cruise', cruiseLive, cruise, 'airborne', Date.parse('2026-12-24T18:55:00.000Z'));
  const cruiseChecks = realismChecks(cruiseLive, cruise.phase);
  if (cruiseChecks.find((check) => check.id === 'landing-lights')?.tone !== 'neutral') {
    throw new Error('Landing lights above 10,000 ft should be neutral.');
  }
  if (cruiseChecks.find((check) => check.id === 'gear')?.tone !== 'good') {
    throw new Error('Gear up in cruise should pass the gear check.');
  }

  const descent = liveFlightStatus({ ...cruiseLive, vsFpm: -1200 }, { ...sessionBase, state: 'airborne', takeoffAt: '2026-12-24T18:55:00.000Z' }, route, nowMs)!;
  if (descent.phase !== 'descent') throw new Error(`Negative vertical speed away from arrival should be descent, got ${descent.phase}.`);

  const approachLive = {
    ...cruiseLive,
    lat: jfk.lat + 0.03,
    lon: jfk.lon,
    aglFt: 1800,
    iasKt: 150,
    gsKt: 155,
    vsFpm: -700,
    gearDown: true,
    flapsPercent: 30,
    landingLights: true,
  };
  const approach = liveFlightStatus(approachLive, { ...sessionBase, state: 'airborne', takeoffAt: '2026-12-24T18:55:00.000Z' }, route, nowMs)!;
  if (approach.phase !== 'approach') throw new Error(`Close to arrival on final should be approach, got ${approach.phase}.`);
  assertServerMatchesClient('approach', approachLive, approach, 'airborne', Date.parse('2026-12-24T18:55:00.000Z'));
  if (realismChecks(approachLive, approach.phase).find((check) => check.id === 'gear')?.tone !== 'good') {
    throw new Error('Gear down on approach should pass the gear check.');
  }
  const gearUpApproach = realismChecks({ ...approachLive, gearDown: false }, approach.phase);
  if (gearUpApproach.find((check) => check.id === 'gear')?.tone !== 'warn') {
    throw new Error('Gear up on approach should warn.');
  }

  const rolloutLive = { ...baseLive, lat: jfk.lat, lon: jfk.lon, gsKt: 90, gearDown: true, landingLights: true, strobeLights: true };
  const rollout = liveFlightStatus(rolloutLive, { ...sessionBase, state: 'rollout', touchdownAt: '2026-12-24T18:59:00.000Z' }, route, nowMs)!;
  if (rollout.phase !== 'rollout') throw new Error(`Ground roll above taxi speed should be rollout, got ${rollout.phase}.`);
  assertServerMatchesClient('rollout', rolloutLive, rollout, 'rollout', null);
  const taxiIn = liveFlightStatus({ ...rolloutLive, gsKt: 20 }, { ...sessionBase, state: 'complete' }, route, nowMs)!;
  if (taxiIn.phase !== 'taxi-in') throw new Error(`Slow movement after landing should be taxi in, got ${taxiIn.phase}.`);
  const parked = liveFlightStatus({ ...rolloutLive, gsKt: 0 }, { ...sessionBase, state: 'complete' }, route, nowMs)!;
  if (parked.phase !== 'parked') throw new Error(`Stopped after landing should be parked, got ${parked.phase}.`);
  console.log('Live flight status and realism checks passed', { preflight: preflight.label, cruise: cruise.label, progressPct: cruise.progressPct, checks: cruiseChecks.length });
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
  if (!mirror || mirror.name !== rating.name || mirror.cost !== rating.cost || JSON.stringify(mirror.simModels) !== JSON.stringify(rating.simModels)) {
    throw new Error(`Server rating data does not match ${rating.name}. Run npm run build:career-data.`);
  }
}
for (const aircraft of Object.values(AIRCRAFT)) {
  const mirror = serverData.aircraft[aircraft.code];
  if (!mirror || mirror.ratingId !== aircraft.ratingId) {
    throw new Error(`Server aircraft data does not match ${aircraft.code}. Run npm run build:career-data.`);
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

// Currency and locale display settings. Defaults are USD and en-US, and amounts stay USD in storage.
{
  applyFormatSettings('en-US', 'USD');
  if (formatMoney(1234) !== '$1,234') throw new Error(`Default money format changed: ${formatMoney(1234)}`);
  if (formatMoney(1234.5, true) !== '$1,234.50') throw new Error(`Default cents format changed: ${formatMoney(1234.5, true)}`);
  if (formatSignedMoney(0) !== '$0' || formatSignedMoney(50) !== '+$50' || formatSignedMoney(-50) !== '-$50') {
    throw new Error(`Signed money format changed: ${formatSignedMoney(0)} ${formatSignedMoney(50)} ${formatSignedMoney(-50)}`);
  }
  if (CURRENCY_OPTIONS.length < 15) throw new Error(`Expected several currencies, got ${CURRENCY_OPTIONS.length}.`);
  if (LOCALE_OPTIONS.length < 10) throw new Error(`Expected several locales, got ${LOCALE_OPTIONS.length}.`);
  if (new Set(CURRENCY_OPTIONS.map((item) => item.code)).size !== CURRENCY_OPTIONS.length) throw new Error('Currency codes must be unique.');
  if (new Set(LOCALE_OPTIONS.map((item) => item.code)).size !== LOCALE_OPTIONS.length) throw new Error('Locale codes must be unique.');
  if (CURRENCY_OPTIONS.find((item) => item.code === 'USD')?.rate !== 1) throw new Error('USD must be the base currency with rate 1.');
  for (const item of CURRENCY_OPTIONS) {
    if (!Number.isFinite(item.rate) || item.rate <= 0) throw new Error(`Currency ${item.code} has an invalid rate.`);
  }

  applyFormatSettings('en-GB', 'EUR');
  if (formatMoney(100) !== '€92') throw new Error(`EUR in en-GB should show €92, got ${formatMoney(100)}`);
  if (formatSignedMoney(100) !== '+€92') throw new Error(`Signed EUR should show +€92, got ${formatSignedMoney(100)}`);
  if (formatMoney(0) !== '€0') throw new Error(`Zero euro should show €0, got ${formatMoney(0)}`);

  applyFormatSettings('en-US', 'JPY');
  if (formatCurrency(10) !== '¥1,520') throw new Error(`JPY has zero decimals: ${formatCurrency(10)}`);

  applyFormatSettings('de-DE', 'EUR');
  if (formatNumber(1234.5, 1) !== '1.234,5') throw new Error(`de-DE number format changed: ${formatNumber(1234.5, 1)}`);
  if (formatNumberAuto(1234.5) !== '1.234,5') throw new Error(`de-DE auto number format is wrong: ${formatNumberAuto(1234.5)}`);
  if (formatNumberAuto(1234) !== '1.234') throw new Error(`de-DE whole number format is wrong: ${formatNumberAuto(1234)}`);
  if (`${formatUtcClock(new Date('2026-12-27T14:05:00.000Z'))}z` !== '14:05z') {
    throw new Error(`de-DE UTC clock format is wrong: ${formatUtcClock(new Date('2026-12-27T14:05:00.000Z'))}`);
  }
  if (!formatShortDate('2026-12-27T14:05:00.000Z').includes('27')) {
    throw new Error(`de-DE short date format is wrong: ${formatShortDate('2026-12-27T14:05:00.000Z')}`);
  }
  applyFormatSettings('en-US', 'USD');
  if (formatShortDate('2026-12-27T14:05:00.000Z') !== 'Dec 27') {
    throw new Error(`Default short date format changed: ${formatShortDate('2026-12-27T14:05:00.000Z')}`);
  }
  if (formatNumberAuto(1234.5) !== '1,234.5') throw new Error(`Default auto number format changed: ${formatNumberAuto(1234.5)}`);
  applyFormatSettings('de-DE', 'EUR');

  applyFormatSettings('fr-FR', 'CAD');
  if (!formatMoney(1234).includes('1,') && !formatMoney(1234).includes('\u202f') && !formatMoney(1234).includes(' ')) {
    throw new Error(`fr-FR money should use locale grouping: ${formatMoney(1234)}`);
  }

  // Unknown values fall back to the defaults.
  applyFormatSettings('xx-XX', 'XXX');
  if (getFormatLocale() !== 'en-US' || getFormatCurrency() !== 'USD') throw new Error('Invalid format settings did not fall back to en-US and USD.');
  if (formatMoney(1234) !== '$1,234') throw new Error('Fallback money format is wrong.');
  if (!isCurrencyCode('EUR') || isCurrencyCode('XXX') || !isLocaleCode('fr-FR') || isLocaleCode('xx')) {
    throw new Error('Currency and locale guards are wrong.');
  }

  applyFormatSettings('en-GB', 'USD');
  const ukDate = formatDate('2026-12-27T14:05:00.000Z', true);
  if (!ukDate.includes('27 Dec 2026') || !ukDate.includes('14:05z')) throw new Error(`en-GB date format is wrong: ${ukDate}`);
  applyFormatSettings('en-US', 'USD');
  const usDate = formatDate('2026-12-27T14:05:00.000Z', true);
  if (!usDate.includes('Dec 27, 2026') || !usDate.includes('14:05z')) throw new Error(`en-US date format is wrong: ${usDate}`);

  applyFormatSettings('en-US', 'USD');
  console.log('currency and locale checks passed', { currencies: CURRENCY_OPTIONS.length, locales: LOCALE_OPTIONS.length });
}

// Translated text: every non-English locale has a full catalog with the same keys and placeholders.
{
  const englishKeys = Object.keys(en) as (keyof typeof en)[];
  const placeholderPattern = /\{(\w+)\}/g;
  const placeholderNames = (text: string) => (text.match(placeholderPattern) ?? []).sort().join(',');
  for (const locale of LOCALE_OPTIONS) {
    const catalog = CATALOGS[locale.code];
    if (locale.code === 'en-US' || locale.code === 'en-GB') {
      if (catalog) throw new Error(`English locale ${locale.code} should use the English source strings.`);
      continue;
    }
    if (!catalog) throw new Error(`Locale ${locale.code} has no translated catalog.`);
    const keys = Object.keys(catalog);
    if (keys.length !== englishKeys.length) {
      throw new Error(`Locale ${locale.code} has ${keys.length} keys, expected ${englishKeys.length}.`);
    }
    for (const key of englishKeys) {
      const value = catalog[key];
      if (typeof value !== 'string' || value.trim() === '') throw new Error(`Locale ${locale.code} is missing text for ${key}.`);
      if (placeholderNames(value) !== placeholderNames(en[key])) {
        throw new Error(`Locale ${locale.code} changed placeholders in ${key}: ${value}`);
      }
    }
  }

  applyFormatSettings('en-US', 'USD');
  if (t('nav.overview') !== 'Overview') throw new Error(`Default navigation text changed: ${t('nav.overview')}`);
  if (t('nav.offerBadgeMany', { count: 3 }) !== '3 offers ready to sign') {
    throw new Error(`Default badge text changed: ${t('nav.offerBadgeMany', { count: 3 })}`);
  }
  applyFormatSettings('en-GB', 'GBP');
  if (t('nav.integrations') !== 'Integrations') throw new Error('en-GB should use the English source strings.');
  applyFormatSettings('de-DE', 'EUR');
  if (t('nav.overview') !== 'Übersicht') throw new Error(`German navigation text is wrong: ${t('nav.overview')}`);
  if (t('settings.title') !== 'Integrationen') throw new Error(`German settings title is wrong: ${t('settings.title')}`);
  applyFormatSettings('fr-FR', 'EUR');
  if (t('nav.overview') === 'Overview') throw new Error('French navigation text is still English.');
  applyFormatSettings('ja-JP', 'JPY');
  if (translate('ja-JP', 'nav.finances') === 'Finances') throw new Error('Japanese navigation text is still English.');
  applyFormatSettings('xx-XX', 'XXX');
  if (t('nav.overview') !== 'Overview') throw new Error('Unknown locale should fall back to English text.');
  applyFormatSettings('en-US', 'USD');
  console.log('translation checks passed', { locales: Object.keys(CATALOGS).length, keys: englishKeys.length });
}
