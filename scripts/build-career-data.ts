// Builds server/career-data.json: aircraft, airlines, ratings, ranks and routes
// used by the local server to recompute verified PIREP grades, pay and XP.
// Usage: npx tsx scripts/build-career-data.ts
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AIRLINES } from '../src/data/airlines';
import { AIRCRAFT, TYPE_RATINGS } from '../src/data/fleet';
import { ALL_ROUTES } from '../src/data/networks';
import { RANKS } from '../src/data/ranks';
import { getAlternateIata } from '../src/lib/aviation';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const outputPath = path.join(root, 'server', 'career-data.json');

const data = {
  version: 1,
  ranks: RANKS.map((rank) => ({
    id: rank.id,
    name: rank.name,
    payMultiplier: rank.payMultiplier,
    promotionBonus: rank.promotionBonus,
  })),
  aircraft: Object.fromEntries(
    Object.values(AIRCRAFT).map((aircraft) => [
      aircraft.code,
      {
        code: aircraft.code,
        ratingId: aircraft.ratingId,
        cargo: aircraft.cargo,
        rangeNm: aircraft.rangeNm,
        cruiseKt: aircraft.cruiseKt,
        vref: aircraft.vref,
        landingRollRef: aircraft.landingRollRef,
        payFactor: aircraft.payFactor,
      },
    ]),
  ),
  airlines: Object.fromEntries(
    AIRLINES.map((airline) => [
      airline.id,
      {
        id: airline.id,
        name: airline.name,
        tier: airline.tier,
        cargo: airline.cargo,
        fleet: airline.fleet,
        country: airline.country,
        payMultiplier: airline.payMultiplier,
      },
    ]),
  ),
  alternates: Object.fromEntries(
    [...new Set(ALL_ROUTES.map((route) => route.destination))].map((destination) => [
      destination,
      getAlternateIata(destination),
    ]),
  ),
  ratings: TYPE_RATINGS.map((rating) => ({
    id: rating.id,
    name: rating.name,
    cost: rating.cost,
    simModels: rating.simModels,
  })),
  routes: Object.fromEntries(
    ALL_ROUTES.map((route) => [
      route.id,
      {
        id: route.id,
        airlineId: route.airlineId,
        origin: route.origin,
        destination: route.destination,
        aircraftCode: route.aircraftCode,
        flightNo: route.flightNo,
        callsign: route.callsign,
        cargo: route.cargo,
        distanceNm: route.distanceNm,
        blockMinutes: route.blockMinutes,
        cruiseAltFt: route.cruiseAltFt,
        xpBase: route.xpBase,
      },
    ]),
  ),
};

fs.writeFileSync(outputPath, `${JSON.stringify(data)}\n`, 'utf8');
console.log(
  `Wrote ${path.relative(root, outputPath)} (${data.ranks.length} ranks, ${Object.keys(data.aircraft).length} aircraft, ` +
    `${Object.keys(data.airlines).length} airlines, ${data.ratings.length} ratings, ${Object.keys(data.routes).length} routes)`,
);
