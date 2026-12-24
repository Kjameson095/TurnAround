import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { AIRLINES, airlineAcceptanceBand, airlineLogoFile, airlineRatingIds } from '../src/data/airlines';
import { AIRLINE_ROUTES, ALL_ROUTES, ROUTE_ISSUES } from '../src/data/networks';
import { AIRCRAFT, TYPE_RATINGS, RATINGS_BY_ID } from '../src/data/fleet';
import { AIRPORTS, getAirport } from '../src/data/airports';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const errors: string[] = [];

const logoFiles = new Set(AIRLINES.map((airline) => airlineLogoFile(airline)));
const missingLogos = [...logoFiles].filter((file) => !fs.existsSync(path.join(root, 'public', 'airlines', file)));
console.log(`Airline logos: ${logoFiles.size} files for ${AIRLINES.length} airlines`);
if (missingLogos.length) errors.push(`Missing airline logo files in public/airlines: ${missingLogos.join(', ')}`);

const telemetryPath = path.join(root, 'server', 'telemetry-data.json');
if (!fs.existsSync(telemetryPath)) {
  errors.push('Missing server/telemetry-data.json. Run node scripts/build-telemetry-data.mjs.');
} else {
  const telemetryData = JSON.parse(fs.readFileSync(telemetryPath, 'utf8')) as {
    airports?: Record<string, { runways?: { ends?: unknown[] }[] }>;
  };
  const telemetryAirports = telemetryData.airports || {};
  const missingTelemetry = Object.entries(AIRPORTS)
    .filter(([iata]) => !(telemetryAirports[iata]?.runways || []).some((runway) => (runway.ends || []).length > 0))
    .map(([iata]) => iata);
  console.log(`Telemetry runway data: ${Object.keys(AIRPORTS).length - missingTelemetry.length}/${Object.keys(AIRPORTS).length} airports`);
  if (missingTelemetry.length) errors.push(`Telemetry runway data is missing for: ${missingTelemetry.join(', ')}`);
}

console.log(`Airlines: ${AIRLINES.length}, Airports: ${Object.keys(AIRPORTS).length}`);
console.log('Airlines:', AIRLINES.length, 'Routes:', ALL_ROUTES.length, 'Issues:', ROUTE_ISSUES.length);
if (ROUTE_ISSUES.length) errors.push(...ROUTE_ISSUES);
console.log('\nRoutes per airline:');
for (const a of AIRLINES) console.log(`${a.id.padEnd(16)} ${String(AIRLINE_ROUTES[a.id]?.length ?? 0).padStart(3)}  ${a.tier.padEnd(8)} ${a.cargo ? 'cargo' : 'pax  '}  fleet=${a.fleet.join(',')} ratings=${airlineRatingIds(a).join(',')}`);

// Fleet and rating integrity.
for (const [code, aircraft] of Object.entries(AIRCRAFT)) {
  if (aircraft.code !== code) errors.push(`Aircraft key ${code} does not match code ${aircraft.code}`);
  if (!RATINGS_BY_ID[aircraft.ratingId]) errors.push(`Aircraft ${code} has unknown rating ${aircraft.ratingId}`);
  else if (!RATINGS_BY_ID[aircraft.ratingId].covers.includes(code)) errors.push(`Aircraft ${code} is not in the covers of rating ${aircraft.ratingId}`);
}
for (const rating of TYPE_RATINGS) {
  for (const code of rating.covers) {
    const aircraft = AIRCRAFT[code];
    if (!aircraft) errors.push(`Rating ${rating.id} covers unknown aircraft ${code}`);
    else if (aircraft.ratingId !== rating.id) errors.push(`Rating ${rating.id} covers ${code}, which belongs to ${aircraft.ratingId}`);
  }
}

for (const a of AIRLINES) {
  for (const code of a.fleet) {
    if (!AIRCRAFT[code]) errors.push(`${a.id}: unknown fleet aircraft ${code}`);
    else if (!RATINGS_BY_ID[AIRCRAFT[code].ratingId]) errors.push(`${a.id}: aircraft ${code} has an unknown rating`);
  }
  if (a.tier === 'regional' && !a.starterAircraft) errors.push(`${a.id}: missing starterAircraft`);
  if (a.starterAircraft && !a.fleet.includes(a.starterAircraft)) errors.push(`${a.id}: starterAircraft ${a.starterAircraft} is not in the fleet`);
  if (a.cargo) {
    if (!a.fleet.some((code) => AIRCRAFT[code]?.cargo)) errors.push(`${a.id}: cargo airline has no cargo aircraft`);
    if (a.starterAircraft && !AIRCRAFT[a.starterAircraft]?.cargo) errors.push(`${a.id}: cargo starter ${a.starterAircraft} is not a cargo aircraft`);
  } else if (!a.fleet.some((code) => AIRCRAFT[code] && !AIRCRAFT[code].cargo)) {
    errors.push(`${a.id}: passenger airline has no passenger aircraft`);
  }
  for (const hub of a.hubs) if (!getAirport(hub)) errors.push(`${a.id}: unknown hub ${hub}`);
}

// Type rating dead-end checks.
const usedRatings = new Set(AIRLINES.flatMap((a) => airlineRatingIds(a)));
for (const r of TYPE_RATINGS) if (!usedRatings.has(r.id)) errors.push(`Unused rating: ${r.id}`);
for (const focus of ['passenger', 'cargo'] as const) {
  const eligible = TYPE_RATINGS.filter((r) => r.uses.includes(focus) && r.minRank === 0);
  for (const r of eligible) {
    const airlines = AIRLINES.filter((a) => a.cargo === (focus === 'cargo') && airlineRatingIds(a).includes(r.id));
    const high = airlines.filter((a) => airlineAcceptanceBand(a) === 'high');
    console.log(`Focus ${focus}: entry rating ${r.id} -> ${airlines.map((a) => a.id).join(', ') || 'NONE (DEAD END!)'} (high: ${high.map((a) => a.id).join(', ') || 'NONE'})`);
    if (!airlines.length) errors.push(`No ${focus} airline uses entry rating ${r.id}`);
    if (!high.length) errors.push(`No high-acceptance ${focus} airline uses entry rating ${r.id}`);
  }
}

if (errors.length) {
  console.error(`\nData validation failed (${errors.length}):\n${errors.join('\n')}`);
  process.exitCode = 1;
} else {
  console.log('\nData validation passed.');
}
