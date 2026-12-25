// Builds server/telemetry-data.json: runway threshold geometry for every TurnAround airport.
// Inputs: src/data/airports.ts and the OurAirports runways.csv file.
// Usage: node scripts/build-telemetry-data.mjs [path/to/runways.csv]
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const csvPath = process.argv[2] || process.env.OURAIRPORTS_RUNWAYS_CSV || '/tmp/ourairports-runways.csv';
const outputPath = path.join(root, 'server', 'telemetry-data.json');

if (!fs.existsSync(csvPath)) {
  console.error(`Runways CSV not found: ${csvPath}`);
  console.error('Download it from https://davidmegginson.github.io/ourairports-data/runways.csv and pass its path.');
  process.exit(1);
}

const NM_TO_FT = 6076.12;
const toRad = (deg) => (deg * Math.PI) / 180;
const toDeg = (rad) => (rad * 180) / Math.PI;

function destinationPoint(lat, lon, bearingDeg, distanceNm) {
  const angular = distanceNm / 3440.065;
  const bearing = toRad(bearingDeg);
  const lat1 = toRad(lat);
  const lon1 = toRad(lon);
  const lat2 = Math.asin(
    Math.sin(lat1) * Math.cos(angular) + Math.cos(lat1) * Math.sin(angular) * Math.cos(bearing),
  );
  const lon2 =
    lon1 +
    Math.atan2(
      Math.sin(bearing) * Math.sin(angular) * Math.cos(lat1),
      Math.cos(angular) - Math.sin(lat1) * Math.sin(lat2),
    );
  return { lat: Number(toDeg(lat2).toFixed(6)), lon: Number((((toDeg(lon2) + 540) % 360) - 180).toFixed(6)) };
}

function bearingDeg(lat1, lon1, lat2, lon2) {
  const p1 = toRad(lat1);
  const p2 = toRad(lat2);
  const dLon = toRad(lon2 - lon1);
  const y = Math.sin(dLon) * Math.cos(p2);
  const x = Math.cos(p1) * Math.sin(p2) - Math.sin(p1) * Math.cos(p2) * Math.cos(dLon);
  return ((toDeg(Math.atan2(y, x)) + 360) % 360);
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let field = '';
  let quoted = false;
  for (let i = 0; i < text.length; i += 1) {
    const char = text[i];
    if (quoted) {
      if (char === '"') {
        if (text[i + 1] === '"') {
          field += '"';
          i += 1;
        } else {
          quoted = false;
        }
      } else {
        field += char;
      }
    } else if (char === '"') {
      quoted = true;
    } else if (char === ',') {
      row.push(field);
      field = '';
    } else if (char === '\n' || char === '\r') {
      if (char === '\r' && text[i + 1] === '\n') i += 1;
      row.push(field);
      field = '';
      if (row.some((value) => value !== '')) rows.push(row);
      row = [];
    } else {
      field += char;
    }
  }
  if (field !== '' || row.length > 0) {
    row.push(field);
    if (row.some((value) => value !== '')) rows.push(row);
  }
  const header = rows.shift() || [];
  return rows.map((values) => Object.fromEntries(header.map((name, index) => [name, values[index] ?? ''])));
}

function loadAirports() {
  const airports = {};
  for (const file of ['airports.ts', 'airports-extra.ts', 'airports-regions.ts']) {
    const source = fs.readFileSync(path.join(root, 'src', 'data', file), 'utf8');
    for (const line of source.split('\n')) {
      const match = /^\s*"([A-Z0-9]{3})":\s*(\{.*\}),?\s*$/.exec(line);
      if (!match) continue;
      airports[match[1]] = JSON.parse(match[2]);
    }
  }
  return airports;
}

// OurAirports still files two airports under their former ICAO codes.
const IDENT_ALIASES = { SPJC: 'SPIM', FLKK: 'FLLS' };

const airports = loadAirports();
const rows = parseCsv(fs.readFileSync(csvPath, 'utf8'));
const rowsByIdent = new Map();
for (const row of rows) {
  if (row.closed === '1') continue;
  const ident = (row.airport_ident || '').trim().toUpperCase();
  if (!ident) continue;
  if (!rowsByIdent.has(ident)) rowsByIdent.set(ident, []);
  rowsByIdent.get(ident).push(row);
}

function finiteOrNull(value) {
  if (value === undefined || value === null || String(value).trim() === '') return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function buildRunways(airport) {
  const ident = IDENT_ALIASES[airport.icao] || airport.icao;
  const airportRows = rowsByIdent.get(ident) || [];
  const runways = [];

  for (const row of airportRows) {
    const lengthFt = finiteOrNull(row.length_ft);
    const widthFt = finiteOrNull(row.width_ft);
    if (!lengthFt || lengthFt <= 0) continue;

    let leLat = finiteOrNull(row.le_latitude_deg);
    let leLon = finiteOrNull(row.le_longitude_deg);
    let heLat = finiteOrNull(row.he_latitude_deg);
    let heLon = finiteOrNull(row.he_longitude_deg);
    let leHeading = finiteOrNull(row.le_heading_degT);
    let heHeading = finiteOrNull(row.he_heading_degT);
    let synthesized = false;

    if (leLat === null || leLon === null || heLat === null || heLon === null) {
      // Some runway records carry no coordinates. Place the runway on the airport
      // reference point with its published length and heading so the airport stays usable.
      if (leHeading === null && heHeading === null) {
        const leIdent = String(row.le_ident || '').trim().match(/^(\d{1,2})[LRC]?$/);
        if (leIdent) leHeading = (Number(leIdent[1]) * 10) % 360;
      }
      if (leHeading === null && heHeading === null) continue;
      if (leHeading === null) leHeading = (heHeading + 180) % 360;
      const halfNm = lengthFt / 2 / NM_TO_FT;
      const le = destinationPoint(airport.lat, airport.lon, leHeading + 180, halfNm);
      const he = destinationPoint(airport.lat, airport.lon, leHeading, halfNm);
      leLat = le.lat;
      leLon = le.lon;
      heLat = he.lat;
      heLon = he.lon;
      if (heHeading === null) heHeading = (leHeading + 180) % 360;
      synthesized = true;
    }

    const leToHe = bearingDeg(leLat, leLon, heLat, heLon);
    const heToLe = (leToHe + 180) % 360;
    const leTrue = leHeading ?? leToHe;
    const heTrue = heHeading ?? heToLe;
    const leDisplaced = finiteOrNull(row.le_displaced_threshold_ft) ?? 0;
    const heDisplaced = finiteOrNull(row.he_displaced_threshold_ft) ?? 0;

    function makeEnd(name, lat, lon, heading, oppositeHeading, displacedFt) {
      let thresholdLat = lat;
      let thresholdLon = lon;
      let displaced = 0;
      if (displacedFt > 0 && displacedFt < lengthFt) {
        const moved = destinationPoint(lat, lon, oppositeHeading, displacedFt / NM_TO_FT);
        thresholdLat = moved.lat;
        thresholdLon = moved.lon;
        displaced = displacedFt;
      }
      return {
        ident: String(name || '').trim() || 'RWY',
        thresholdLat: Number(thresholdLat.toFixed(6)),
        thresholdLon: Number(Number(thresholdLon).toFixed(6)),
        heading: Number(heading.toFixed(1)),
        displacedFt: displaced,
      };
    }

    const ends = [
      makeEnd(row.le_ident, leLat, leLon, leTrue, leToHe, leDisplaced),
      makeEnd(row.he_ident, heLat, heLon, heTrue, heToLe, heDisplaced),
    ];
    runways.push({
      ident: `${ends[0].ident}/${ends[1].ident}`,
      lengthFt: Math.round(lengthFt),
      widthFt: widthFt ? Math.round(widthFt) : null,
      ...(synthesized ? { approximate: true } : {}),
      ends,
    });
  }
  return runways;
}

const result = {};
let covered = 0;
let runwayCount = 0;
let approximate = 0;
const missing = [];
for (const [iata, airport] of Object.entries(airports)) {
  const runways = buildRunways(airport);
  if (runways.length > 0) covered += 1;
  else missing.push(iata);
  runwayCount += runways.length;
  approximate += runways.filter((runway) => runway.approximate).length;
  result[iata] = {
    iata,
    icao: airport.icao,
    name: airport.name,
    lat: airport.lat,
    lon: airport.lon,
    elevation: airport.elevation,
    runways,
  };
}

const payload = {
  source: 'OurAirports runways (public domain) with TurnAround airport reference points',
  generatedAt: new Date().toISOString(),
  airports: result,
};
fs.writeFileSync(outputPath, `${JSON.stringify(payload)}\n`);
console.log(`Wrote ${path.relative(root, outputPath)}`);
console.log(`Airports: ${Object.keys(result).length}, with runways: ${covered}, runways: ${runwayCount}, approximate: ${approximate}`);
if (missing.length) console.log(`Airports without runway data: ${missing.join(', ')}`);
