import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AIRLINES, AIRLINES_BY_ID, REGIONAL_AIRLINES, airlineLogoFile, airlineRatingIds } from '../src/data/airlines';
import { AIRLINE_ROUTES, ALL_ROUTES, ROUTE_ISSUES } from '../src/data/networks';
import { AIRCRAFT, TYPE_RATINGS, RATINGS_BY_ID } from '../src/data/fleet';
import { AIRPORTS, getAirport } from '../src/data/airports';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const logoFiles = new Set(AIRLINES.map((airline) => airlineLogoFile(airline)));
const missingLogos = [...logoFiles].filter((file) => !fs.existsSync(path.join(root, 'public', 'airlines', file)));
console.log(`Airline logos: ${logoFiles.size} files for ${AIRLINES.length} airlines`);
if (missingLogos.length) {
  throw new Error(`Missing airline logo files in public/airlines: ${missingLogos.join(', ')}`);
}

const telemetryPath = path.join(root, 'server', 'telemetry-data.json');
if (!fs.existsSync(telemetryPath)) {
  throw new Error('Missing server/telemetry-data.json. Run node scripts/build-telemetry-data.mjs.');
}
const telemetryData = JSON.parse(fs.readFileSync(telemetryPath, 'utf8')) as {
  airports?: Record<string, { runways?: { ends?: unknown[] }[] }>;
};
const telemetryAirports = telemetryData.airports || {};
const missingTelemetry = Object.entries(AIRPORTS)
  .filter(([iata]) => !(telemetryAirports[iata]?.runways || []).some((runway) => (runway.ends || []).length > 0))
  .map(([iata]) => iata);
console.log(`Telemetry runway data: ${Object.keys(AIRPORTS).length - missingTelemetry.length}/${Object.keys(AIRPORTS).length} airports`);
if (missingTelemetry.length) {
  throw new Error(`Telemetry runway data is missing for: ${missingTelemetry.join(', ')}`);
}

console.log(`Airlines: ${AIRLINES.length}, Airports: ${Object.keys(AIRPORTS).length}`);
console.log('Airlines:', AIRLINES.length, 'Routes:', ALL_ROUTES.length, 'Issues:', ROUTE_ISSUES.length);
if (ROUTE_ISSUES.length) console.log(ROUTE_ISSUES.join('\n'));
console.log('\nRoutes per airline:');
for (const a of AIRLINES) console.log(`${a.id.padEnd(16)} ${String(AIRLINE_ROUTES[a.id]?.length ?? 0).padStart(3)}  ${a.tier.padEnd(8)} ${a.cargo ? 'cargo' : 'pax  '}  fleet=${a.fleet.join(',')} ratings=${airlineRatingIds(a).join(',')}`);
// Fleet/rating integrity
for (const a of AIRLINES) {
  for (const code of a.fleet) {
    if (!AIRCRAFT[code]) console.log('BAD fleet code', a.id, code);
    else if (!RATINGS_BY_ID[AIRCRAFT[code].ratingId]) console.log('BAD rating ref', a.id, code);
  }
  if (a.tier === 'regional' && !a.starterAircraft) console.log('MISSING starterAircraft', a.id);
  if (a.cargo !== (a.id === 'swiftair' || a.id === 'empire' || a.id === 'fedex' || a.id === 'ups' || a.id === 'atlasair' || a.id === 'cargolux' || a.id === 'emiratescargo' || a.id === 'qatarcargo' || a.id === 'lufthansacargo' || a.id === 'cathaycargo' || a.id === 'koreanaircargo' || a.id === 'turkishcargo')) console.log('cargo mismatch?', a.id, a.cargo);
  for (const hub of a.hubs) if (!getAirport(hub)) console.log('BAD hub', a.id, hub);
}
// Type rating dead-end checks
const usedRatings = new Set(AIRLINES.flatMap(a => airlineRatingIds(a)));
for (const r of TYPE_RATINGS) if (!usedRatings.has(r.id)) console.log('UNUSED RATING', r.id);
for (const focus of ['passenger','cargo'] as const) {
  const eligible = TYPE_RATINGS.filter(r => r.uses.includes(focus) && r.minRank === 0);
  for (const r of eligible) {
    const airlines = AIRLINES.filter(a => a.cargo === (focus === 'cargo') && airlineRatingIds(a).includes(r.id));
    console.log(`Focus ${focus}: entry rating ${r.id} -> ${airlines.map(a => a.id).join(', ') || 'NONE (DEAD END!)'}`);
  }
}
