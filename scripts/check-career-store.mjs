// Checks for local career file storage, server-signed telemetry receipts and
// recomputed landing grades, pay, XP, pilot totals and ledger entries.
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ReceiptAuthority } from '../server/receipts.mjs';
import { CareerStore, CareerValidationError, resolveDataDir, validateCareer } from '../server/career-store.mjs';
import {
  CAREER_DATA,
  RANKS,
  computeComfort,
  computePay,
  computeXp,
  crosswindComponents,
  gradeLanding,
  monthlySalaryFor,
  payloadBonusFor,
  perDiemFor,
  vrefForPayload,
} from '../server/career-rules.mjs';

let checks = 0;
function ok(condition, message) {
  assert.ok(condition, message);
  checks += 1;
  console.log(`  ok  ${message}`);
}
function throwsWith(fn, pattern, message) {
  assert.throws(fn, (error) => {
    if (!(error instanceof CareerValidationError)) return false;
    if (pattern && !pattern.test(error.message)) {
      throw new Error(`${message}: unexpected error "${error.message}"`);
    }
    return true;
  });
  checks += 1;
  console.log(`  ok  ${message}`);
}
function clone(value) {
  return JSON.parse(JSON.stringify(value));
}

const NOW = '2026-12-23T12:00:00.000Z';
const ROUTE = CAREER_DATA.routes['britishairways:LHR-CDG:17'] || Object.values(CAREER_DATA.routes)[0];
const AIRLINE = CAREER_DATA.airlines[ROUTE.airlineId];
const AIRCRAFT = CAREER_DATA.aircraft[ROUTE.aircraftCode];
const RANK = RANKS[0];

function goodMetrics() {
  return {
    fpm: 120,
    speed: AIRCRAFT.vref,
    vref: AIRCRAFT.vref,
    centerlineFt: 5,
    rollFt: Math.round(AIRCRAFT.landingRollRef * 0.9),
    touchdownZoneFt: 1200,
    bounces: 0,
  };
}

function badMetrics() {
  return {
    fpm: 2200,
    speed: 220,
    vref: AIRCRAFT.vref,
    centerlineFt: 150,
    rollFt: 11000,
    touchdownZoneFt: 6000,
    bounces: 1,
  };
}

function sampleRealism() {
  return {
    score: 96,
    label: 'Exemplary',
    checks: [
      { id: 'landing-lights', label: 'Landing lights', score: 100, trackedSeconds: 200, flaggedSeconds: 0 },
      { id: 'taxi-lights', label: 'Taxi lights', score: 80, trackedSeconds: 100, flaggedSeconds: 20 },
      { id: 'gear', label: 'Landing gear', score: 100, trackedSeconds: 200, flaggedSeconds: 0 },
    ],
  };
}

function alternateRealism() {
  return {
    score: 80,
    label: 'Good',
    checks: [
      { id: 'landing-lights', label: 'Landing lights', score: 80, trackedSeconds: 200, flaggedSeconds: 40 },
      { id: 'taxi-lights', label: 'Taxi lights', score: 80, trackedSeconds: 100, flaggedSeconds: 20 },
      { id: 'gear', label: 'Landing gear', score: 80, trackedSeconds: 200, flaggedSeconds: 40 },
    ],
  };
}

function aircraftIdentity(route) {
  const aircraft = CAREER_DATA.aircraft[route.aircraftCode];
  const rating = CAREER_DATA.ratings.find((item) => item.id === aircraft.ratingId);
  const model = rating.simModels[0];
  return { aircraftTitle: model.match[0], aircraftRatingId: rating.id };
}

function signedTelemetry(receipts, { logId, sessionId, metrics, route = ROUTE, wind = null, aircraftTitle = null, aircraftRatingId = null, realism = null }) {
  const identity = aircraftIdentity(route);
  const six = {
    fpm: metrics.fpm,
    speed: metrics.speed,
    centerlineFt: metrics.centerlineFt,
    rollFt: metrics.rollFt,
    touchdownZoneFt: metrics.touchdownZoneFt,
    bounces: metrics.bounces,
  };
  const telemetry = {
    verified: true,
    source: 'simconnect',
    sessionId,
    flightId: `flight_${sessionId}`,
    logId,
    armedAt: NOW,
    startedAt: NOW,
    takeoffAt: NOW,
    touchdownAt: NOW,
    rolloutAt: NOW,
    origin: route.origin,
    destination: route.destination,
    originIcao: 'EGLL',
    destinationIcao: 'LFPG',
    aircraftTitle: aircraftTitle ?? identity.aircraftTitle,
    aircraftRatingId: aircraftRatingId ?? identity.aircraftRatingId,
    runway: { airport: route.destination, icao: 'LFPG', ident: '26L', heading: 265, lengthFt: 8858 },
    metrics: six,
    pathNm: route.distanceNm + 5,
    directNm: route.distanceNm,
    flightMinutes: route.blockMinutes,
    maxAglFt: 30000,
    goArounds: 0,
    linkLosses: 0,
    touchdownLat: 49.0123,
    touchdownLon: 2.55,
    issuedAt: NOW,
    claimedAt: NOW,
    ...(wind ? { wind } : {}),
    ...(realism ? { realism } : {}),
  };
  telemetry.receipt = receipts.sign(telemetry);
  return telemetry;
}

function verifiedWindLog(receipts, { logId, sessionId, metrics = goodMetrics(), route = ROUTE, date = NOW }) {
  const aircraft = CAREER_DATA.aircraft[route.aircraftCode];
  const airline = CAREER_DATA.airlines[route.airlineId];
  const wind = { direction: 320, speedKt: 32, gustKt: null };
  const runway = { ident: '26L', heading: 265, lengthFt: 8858 };
  const comps = crosswindComponents(wind.direction, wind.speedKt, runway.heading);
  const landingContext = {
    runwayIdent: runway.ident,
    runwayHeading: runway.heading,
    runwayLengthFt: runway.lengthFt,
    wind,
    crosswindKt: comps.crosswindKt,
    headwindKt: comps.headwindKt,
    flightCategory: 'MVFR',
  };
  const landing = gradeLanding(metrics, aircraft, landingContext);
  const pay = computePay(route, airline, aircraft, RANK, landing.overall);
  const xpEarned = computeXp(route, landing.overall);
  return {
    id: logId,
    flightNo: route.flightNo,
    callsign: route.callsign,
    airlineId: route.airlineId,
    routeId: route.id,
    origin: route.origin,
    destination: route.destination,
    alternateIata: null,
    aircraftCode: route.aircraftCode,
    cargo: route.cargo,
    distanceNm: route.distanceNm,
    blockMinutes: route.blockMinutes,
    cruiseAltFt: route.cruiseAltFt,
    date,
    metrics: { ...metrics },
    landingContext,
    landing,
    pay,
    xpEarned,
    remarks: '',
    weatherSource: 'VATSIM',
    conditions: null,
    simbriefUsed: false,
    telemetry: signedTelemetry(receipts, { logId, sessionId, metrics, route, wind }),
  };
}

function verifiedLog(receipts, { logId, sessionId, metrics = goodMetrics(), route = ROUTE, date = NOW, aircraftTitle = null, aircraftRatingId = null, realism = null }) {
  const aircraft = CAREER_DATA.aircraft[route.aircraftCode];
  const airline = CAREER_DATA.airlines[route.airlineId];
  const landing = gradeLanding(metrics, aircraft);
  const pay = computePay(route, airline, aircraft, RANK, landing.overall);
  const xpEarned = computeXp(route, landing.overall);
  return {
    id: logId,
    flightNo: route.flightNo,
    callsign: route.callsign,
    airlineId: route.airlineId,
    routeId: route.id,
    origin: route.origin,
    destination: route.destination,
    alternateIata: null,
    aircraftCode: route.aircraftCode,
    cargo: route.cargo,
    distanceNm: route.distanceNm,
    blockMinutes: route.blockMinutes,
    cruiseAltFt: route.cruiseAltFt,
    date,
    metrics: { ...metrics },
    landing,
    pay,
    xpEarned,
    remarks: '',
    weatherSource: 'VATSIM',
    conditions: null,
    simbriefUsed: false,
    ...(realism ? { realism } : {}),
    telemetry: signedTelemetry(receipts, { logId, sessionId, metrics, route, aircraftTitle, aircraftRatingId, realism }),
  };
}

function manualLog(id = 'manual_1', { metrics = goodMetrics(), route = ROUTE } = {}) {
  const aircraft = CAREER_DATA.aircraft[route.aircraftCode];
  const airline = CAREER_DATA.airlines[route.airlineId];
  const landing = gradeLanding(metrics, aircraft);
  const basePay = computePay(route, airline, aircraft, RANK, landing.overall);
  const pay = {
    ...basePay,
    landingBonusRate: 0,
    landingBonus: 0,
    total: basePay.basePay - basePay.reviewFee,
  };
  return {
    id,
    flightNo: route.flightNo,
    callsign: route.callsign,
    airlineId: route.airlineId,
    routeId: route.id,
    origin: route.origin,
    destination: route.destination,
    alternateIata: null,
    aircraftCode: route.aircraftCode,
    cargo: route.cargo,
    distanceNm: route.distanceNm,
    blockMinutes: route.blockMinutes,
    cruiseAltFt: route.cruiseAltFt,
    date: '2026-12-23T13:00:00.000Z',
    metrics: { ...metrics },
    landing,
    pay,
    xpEarned: computeXp(route, 70),
    remarks: '',
    weatherSource: null,
    conditions: null,
    simbriefUsed: false,
    telemetry: null,
    unverified: true,
  };
}

/** Build a full career that matches all server rules, then add optional extra ledger entries. */
function makeCareer(logs, { extraLedger = [], extraXp = 0, extraBalance = 0 } = {}) {
  const ledger = [
    {
      id: 'led_open',
      timestamp: NOW,
      type: 'opening',
      description: 'Cadet training fund',
      amount: 42000,
    },
  ];
  const chronological = [...logs].sort((a, b) => Date.parse(a.date) - Date.parse(b.date));
  for (const log of chronological) {
    ledger.unshift({
      id: `led_flight_${log.id}`,
      timestamp: log.date,
      type: 'flight',
      description: `${log.flightNo} · ${log.origin} → ${log.destination} · Sector pay`,
      amount: log.pay.basePay + log.pay.landingBonus,
    });
    if (log.pay.reviewFee > 0) {
      ledger.unshift({
        id: `led_fee_${log.id}`,
        timestamp: log.date,
        type: 'fee',
        description: `Landing review — ${log.flightNo} (unsatisfactory arrival)`,
        amount: -log.pay.reviewFee,
      });
    }
  }
  for (const entry of extraLedger) ledger.unshift(entry);

  const counted = logs.filter((log) => log.telemetry !== null && log.unverified !== true);
  const landingCount = counted.length;
  const landingSum = counted.reduce((sum, log) => sum + log.landing.overall, 0);
  const hours = Math.round(logs.reduce((sum, log) => sum + log.blockMinutes / 60, 0) * 100) / 100;
  const loggedXp = logs.reduce((sum, log) => sum + log.xpEarned, 0);
  const xp = loggedXp + extraXp;
  const balance = ledger.reduce((sum, entry) => sum + entry.amount, 0) + extraBalance;

  return {
    version: 1,
    pilot: {
      name: 'Test Pilot',
      focus: AIRLINE.cargo ? 'cargo' : 'passenger',
      path: 'cadet',
      employerId: ROUTE.airlineId,
      baseIata: ROUTE.origin,
      rankIndex: 0,
      hours,
      flights: logs.length,
      priorHours: 0,
      priorFlights: 0,
      balance,
      xp,
      ratingIds: [],
      landingSum,
      landingCount,
      createdAt: NOW,
      hiredAt: null,
    },
    log: logs,
    ledger,
    activeFlight: null,
  };
}

function trainingEntry() {
  const rating = CAREER_DATA.ratings[0];
  return {
    entry: {
      id: 'led_training',
      timestamp: NOW,
      type: 'training',
      description: `Type rating — ${rating.name}`,
      amount: -rating.cost,
    },
    xp: 400,
  };
}

function signingEntry() {
  return {
    entry: {
      id: 'led_signing',
      timestamp: NOW,
      type: 'signing',
      description: `Signing bonus — ${AIRLINE.name}`,
      amount: 20000,
    },
    xp: 500,
  };
}

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'turnaround-career-check-'));
try {
  // ── Signing key and receipts ───────────────────────────────────────────────
  console.log('Receipt authority');
  const keyDir = path.join(root, 'keys');
  const authority = new ReceiptAuthority({ dataDir: keyDir });
  const sampleMetrics = goodMetrics();
  const telemetry = signedTelemetry(authority, { logId: 'log_alpha', sessionId: 'session_alpha', metrics: sampleMetrics });
  ok(/^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(telemetry.receipt), 'signing creates a payload.signature receipt');
  ok(authority.verify(telemetry), 'signed verification record verifies');
  const secretFile = path.join(keyDir, 'telemetry-secret.key');
  const secretText = fs.readFileSync(secretFile, 'utf8').trim();
  ok(/^[0-9a-f]{64}$/i.test(secretText), 'signing key is stored as 32 random bytes in the data folder');
  if (process.platform !== 'win32') {
    ok((fs.statSync(secretFile).mode & 0o777) === 0o600, 'signing key file is readable only by the current user');
  }
  const legacyReceiptLog = verifiedLog(authority, { logId: 'log_legacy', sessionId: 'session_legacy' });
  delete legacyReceiptLog.telemetry.receipt;
  delete legacyReceiptLog.telemetry.aircraftTitle;
  delete legacyReceiptLog.telemetry.aircraftRatingId;
  const legacyEncoded = Buffer.from(
    JSON.stringify({ v: 1, logId: legacyReceiptLog.telemetry.logId, verification: legacyReceiptLog.telemetry }),
    'utf8',
  ).toString('base64url');
  const legacySignature = crypto.createHmac('sha256', Buffer.from(secretText, 'hex')).update(legacyEncoded).digest('base64url');
  legacyReceiptLog.telemetry = { ...legacyReceiptLog.telemetry, receipt: `${legacyEncoded}.${legacySignature}` };
  ok(authority.verify(legacyReceiptLog.telemetry), 'legacy receipt without aircraft fields still verifies');
  validateCareer(makeCareer([legacyReceiptLog]), authority);
  checks += 1;
  console.log('  ok  old verified PIREP without aircraft fields still validates');
  const reloaded = new ReceiptAuthority({ dataDir: keyDir });
  ok(reloaded.verify(telemetry), 'receipt still verifies after a server restart with the saved key');

  const tamperedFpm = { ...telemetry, metrics: { ...telemetry.metrics, fpm: 999 } };
  ok(!authority.verify(tamperedFpm), 'edited landing metrics break the receipt');
  ok(!authority.verify({ ...telemetry, claimedAt: '2026-12-23T12:01:00.000Z' }), 'edited claim time breaks the receipt');
  ok(!authority.verify({ ...telemetry, receipt: 'eyJmb28iOiJiYXIifQ.bad' }), 'forged receipt text is rejected');
  ok(!authority.verify({ ...telemetry, receipt: undefined }), 'missing receipt is rejected');
  ok(
    !authority.verify({
      ...telemetry,
      receipt: telemetry.receipt.replace(/\.(.)/, (_, c) => `.${c === 'A' ? 'B' : 'A'}`),
    }),
    'edited receipt signature is rejected',
  );

  const windRecord = { ...telemetry, wind: { direction: 320, speedKt: 32, gustKt: null } };
  windRecord.receipt = authority.sign(windRecord);
  ok(authority.verify(windRecord), 'signed verification record with wind verifies');
  ok(!authority.verify({ ...windRecord, wind: { ...windRecord.wind, speedKt: 3 } }), 'edited wind breaks the receipt');
  ok(!authority.verify({ ...windRecord, wind: undefined }), 'deleted wind breaks the receipt');

  const realismRecord = { ...telemetry, realism: sampleRealism() };
  realismRecord.receipt = authority.sign(realismRecord);
  ok(authority.verify(realismRecord), 'signed verification record with a realism summary verifies');
  ok(!authority.verify({ ...realismRecord, realism: alternateRealism() }), 'edited realism summary breaks the receipt');
  ok(!authority.verify({ ...realismRecord, realism: undefined }), 'deleted realism summary breaks the receipt');
  {
    const inconsistent = { ...realismRecord, realism: { ...sampleRealism(), score: 100 } };
    assert.throws(() => authority.sign(inconsistent), /realism/i);
    checks += 1;
    console.log('  ok  inconsistent realism score is rejected before signing');
  }

  const exportedKey = authority.exportKeyHex();
  ok(/^[0-9a-f]{64}$/.test(exportedKey), 'career export provides the telemetry signing key as 64 hex characters');
  const newPcDir = path.join(root, 'new-pc-keys');
  const newPcAuthority = new ReceiptAuthority({ dataDir: newPcDir });
  ok(!newPcAuthority.verify(telemetry), 'a new PC does not accept old verified receipts before the key is installed');
  newPcAuthority.installKeyHex(exportedKey);
  ok(newPcAuthority.verify(telemetry), 'installing the exported telemetry key lets old verified receipts verify on a new PC');
  ok(newPcAuthority.snapshotKeyHex() === exportedKey, 'the installed telemetry key is saved in the new data folder');

  const emptyDir = path.join(root, 'empty');
  const emptyAuthority = new ReceiptAuthority({ dataDir: emptyDir });
  ok(!emptyAuthority.verify(telemetry), 'a different data folder does not accept another server receipt');
  ok(!fs.existsSync(path.join(emptyDir, 'telemetry-secret.key')), 'verification does not create a new signing key');

  // ── Career file validation and storage ─────────────────────────────────────
  console.log('Career file storage');
  const dataDir = path.join(root, 'data');
  const receipts = new ReceiptAuthority({ dataDir });
  const store = new CareerStore({ dataDir, receipts });

  const verified = verifiedLog(receipts, { logId: 'log_1', sessionId: 'session_1' });
  const career1 = makeCareer([verified, manualLog()]);
  store.write(career1);
  const careerFile = path.join(dataDir, 'career.json');
  const backupFile = path.join(dataDir, 'career.backup.json');
  ok(fs.existsSync(careerFile), 'career.json is written in the data folder');
  ok(!fs.existsSync(backupFile), 'first save has no previous version to back up');
  assert.deepEqual(store.read(), career1);
  checks += 1;
  console.log('  ok  valid career with a signed PIREP and an unverified manual PIREP reads back');

  const movedPcDir = path.join(root, 'moved-pc');
  const movedReceipts = new ReceiptAuthority({ dataDir: movedPcDir });
  movedReceipts.installKeyHex(receipts.exportKeyHex());
  const movedStore = new CareerStore({ dataDir: movedPcDir, receipts: movedReceipts });
  movedStore.write(career1);
  assert.deepEqual(movedStore.read(), career1);
  checks += 1;
  console.log('  ok  career with verified PIREPs moves to a new data folder with the exported signing key');

  const legacyLog = manualLog('legacy_1');
  delete legacyLog.unverified;
  delete legacyLog.telemetry;
  legacyLog.pay = computePay(ROUTE, AIRLINE, AIRCRAFT, RANK, legacyLog.landing.overall);
  legacyLog.xpEarned = computeXp(ROUTE, legacyLog.landing.overall);
  const legacyCareer = makeCareer([legacyLog]);
  validateCareer(legacyCareer, receipts);
  checks += 1;
  console.log('  ok  legacy PIREP without telemetry and with full pay and XP is accepted');

  const manualCareer = makeCareer([verified, manualLog('manual_edit')]);
  validateCareer(manualCareer, receipts);
  checks += 1;
  console.log('  ok  manual PIREP with base pay and capped XP is accepted');

  const training = trainingEntry();
  const trainingCareer = makeCareer([verified, manualLog()], { extraLedger: [training.entry], extraXp: training.xp });
  validateCareer(trainingCareer, receipts);
  checks += 1;
  console.log('  ok  valid training ledger entry is accepted');

  const signing = signingEntry();
  const signingCareer = makeCareer([verified, manualLog()], { extraLedger: [signing.entry], extraXp: signing.xp });
  validateCareer(signingCareer, receipts);
  checks += 1;
  console.log('  ok  valid signing ledger entry is accepted');

  const realismLog = verifiedLog(receipts, { logId: 'log_realism', sessionId: 'session_realism', realism: sampleRealism() });
  const realismCareer = makeCareer([realismLog]);
  validateCareer(realismCareer, receipts);
  checks += 1;
  console.log('  ok  verified PIREP with a signed realism summary is accepted');

  const lowMetrics = badMetrics();
  const lowLanding = gradeLanding(lowMetrics, AIRCRAFT);
  ok(lowLanding.overall < 60, 'low-grade test metrics produce a review fee');
  const feeCareer = makeCareer([verifiedLog(receipts, { logId: 'log_fee', sessionId: 'session_fee', metrics: lowMetrics })]);
  store.write(feeCareer);
  validateCareer(feeCareer, receipts);
  checks += 1;
  console.log('  ok  valid low-grade PIREP with a review fee ledger entry is accepted');

  const career2 = makeCareer([verified, manualLog('manual_2')]);
  career2.pilot.balance += 0;
  store.write(career2);
  const newerVerified = verifiedLog(receipts, { logId: 'log_2', sessionId: 'session_2', date: '2026-12-24T12:00:00.000Z' });
  const newer = makeCareer([newerVerified, manualLog()]);
  store.write(newer);
  ok(fs.existsSync(backupFile), 'second save writes a backup of the previous career');
  assert.deepEqual(store.read(), newer);
  checks += 1;
  console.log('  ok  latest career file reads back');

  fs.writeFileSync(careerFile, '{ broken json', 'utf8');
  assert.deepEqual(store.read(), career2);
  checks += 1;
  console.log('  ok  a damaged career.json falls back to the backup copy');

  store.write(newer);
  const beforeForgeries = fs.readFileSync(careerFile, 'utf8');

  const forgedCases = [];
  {
    const log = verifiedLog(receipts, { logId: 'log_x', sessionId: 'session_x' });
    const broken = clone(log);
    delete broken.telemetry.receipt;
    forgedCases.push({ name: 'verified PIREP without a receipt', career: makeCareer([broken]), pattern: /missing a server-issued receipt/ });
  }
  {
    const broken = clone(verified);
    broken.telemetry.receipt = 'forged.receipt';
    forgedCases.push({ name: 'verified PIREP with forged receipt text', career: makeCareer([broken, manualLog()]), pattern: /receipt is invalid or was edited/ });
  }
  {
    const broken = clone(verified);
    broken.metrics.fpm = 60;
    forgedCases.push({ name: 'verified PIREP with edited landing metrics', career: makeCareer([broken]), pattern: /landing metrics do not match/ });
  }
  {
    const broken = clone(verified);
    broken.id = 'log_other';
    forgedCases.push({ name: 'verified PIREP with a changed log ID', career: makeCareer([broken]), pattern: /log ID does not match its receipt/ });
  }
  {
    const broken = clone(verified);
    broken.destination = 'JFK';
    forgedCases.push({ name: 'verified PIREP with a changed route field', career: makeCareer([broken]), pattern: /route does not match its receipt/ });
  }
  {
    const broken = clone(verified);
    broken.unverified = true;
    forgedCases.push({ name: 'verified PIREP marked unverified', career: makeCareer([broken]), pattern: /unverified PIREP must not carry telemetry/ });
  }
  {
    const broken = clone(verified);
    broken.telemetry.source = 'manual';
    forgedCases.push({ name: 'verified PIREP with a changed verification source', career: makeCareer([broken]), pattern: /not a SimConnect verification/ });
  }
  forgedCases.push({
    name: 'duplicate receipt pasted into a second log',
    career: makeCareer([verified, clone(verified)]),
    pattern: /already used/,
  });
  {
    const second = verifiedLog(receipts, { logId: 'log_dup_session', sessionId: 'session_1', date: '2026-12-24T12:00:00.000Z' });
    forgedCases.push({ name: 'duplicate telemetry session with a new receipt', career: makeCareer([verified, second]), pattern: /telemetry session was already used/ });
  }
  {
    const identity = aircraftIdentity(ROUTE);
    const unknownAircraft = verifiedLog(receipts, {
      logId: 'log_unknown_aircraft',
      sessionId: 'session_unknown_aircraft',
      aircraftTitle: 'Unknown Plane 123',
      aircraftRatingId: identity.aircraftRatingId,
    });
    forgedCases.push({ name: 'verified PIREP with an unknown aircraft title', career: makeCareer([unknownAircraft]), pattern: /aircraft title is not recognized/ });
  }
  {
    const mismatchAircraft = verifiedLog(receipts, {
      logId: 'log_mismatch_aircraft',
      sessionId: 'session_mismatch_aircraft',
      aircraftTitle: 'PMDG 737-800',
      aircraftRatingId: 'b737',
    });
    forgedCases.push({ name: 'verified PIREP for a different aircraft type', career: makeCareer([mismatchAircraft]), pattern: /does not match the flight's type rating/ });
  }

  {
    const broken = clone(realismCareer);
    broken.log[0].realism = alternateRealism();
    forgedCases.push({ name: 'verified PIREP with edited realism summary', career: broken, pattern: /realism summary does not match the telemetry receipt/ });
  }
  {
    const broken = clone(realismCareer);
    delete broken.log[0].realism;
    forgedCases.push({ name: 'verified PIREP with deleted realism summary', career: broken, pattern: /realism summary is missing from the PIREP/ });
  }
  {
    const broken = clone(manualCareer);
    broken.log[1].realism = sampleRealism();
    forgedCases.push({ name: 'manual PIREP with unsigned realism summary', career: broken, pattern: /realism summary is not signed in the telemetry receipt/ });
  }

  // Derived values of a verified PIREP and the career totals/ledger.
  {
    const broken = clone(newer);
    broken.log[0].landing.grade = 'A';
    forgedCases.push({ name: 'edited landing grade', career: broken, pattern: /landing grade was edited/ });
  }
  {
    const broken = clone(newer);
    broken.log[0].landing.overall += 1;
    broken.pilot.landingSum += 1;
    forgedCases.push({ name: 'edited landing score with matching pilot average total', career: broken, pattern: /landing grade was edited/ });
  }
  {
    const broken = clone(newer);
    broken.log[0].landing.subscores[0].score = 5;
    forgedCases.push({ name: 'edited landing subscore', career: broken, pattern: /landing grade was edited/ });
  }
  {
    const broken = clone(newer);
    broken.log[0].pay.total = broken.log[0].pay.basePay + broken.log[0].pay.landingBonus - broken.log[0].pay.reviewFee + 1000;
    forgedCases.push({ name: 'edited pay total', career: broken, pattern: /pay breakdown is inconsistent/ });
  }
  {
    const broken = clone(newer);
    const log = broken.log[0];
    log.pay.basePay += 500;
    log.pay.landingBonus = Math.round(log.pay.landingBonus + 500);
    log.pay.total = log.pay.basePay + log.pay.landingBonus - log.pay.reviewFee;
    forgedCases.push({ name: 'edited pay breakdown kept internally consistent', career: broken, pattern: /pay breakdown was edited/ });
  }
  {
    const broken = clone(newer);
    broken.log[0].pay.landingBonusRate = 0.5;
    broken.log[0].pay.landingBonus = Math.round(broken.log[0].pay.basePay * 0.5);
    broken.log[0].pay.total = broken.log[0].pay.basePay + broken.log[0].pay.landingBonus - broken.log[0].pay.reviewFee;
    forgedCases.push({ name: 'edited landing bonus rate', career: broken, pattern: /pay breakdown was edited/ });
  }
  {
    const broken = clone(newer);
    broken.log[0].xpEarned += 100;
    broken.pilot.xp += 100;
    forgedCases.push({ name: 'edited PIREP XP with matching pilot XP', career: broken, pattern: /XP was edited/ });
  }
  {
    const broken = clone(newer);
    broken.pilot.hours += 1;
    forgedCases.push({ name: 'edited pilot flight hours', career: broken, pattern: /flight hours do not match/ });
  }
  {
    const broken = clone(newer);
    broken.pilot.flights += 1;
    forgedCases.push({ name: 'edited pilot flight count', career: broken, pattern: /flight count does not match/ });
  }
  {
    const broken = clone(newer);
    broken.pilot.landingCount += 1;
    forgedCases.push({ name: 'edited pilot landing count', career: broken, pattern: /landing count does not match/ });
  }
  {
    const broken = clone(newer);
    broken.pilot.landingSum += 10;
    forgedCases.push({ name: 'edited pilot landing sum', career: broken, pattern: /landing sum does not match/ });
  }
  {
    const broken = clone(newer);
    broken.pilot.balance += 100;
    forgedCases.push({ name: 'edited pilot balance', career: broken, pattern: /balance does not match the ledger total/ });
  }
  {
    const broken = clone(newer);
    broken.pilot.xp += 100;
    forgedCases.push({ name: 'edited pilot XP', career: broken, pattern: /Pilot XP does not match/ });
  }
  {
    const broken = clone(newer);
    const flightLedger = broken.ledger.find((entry) => entry.type === 'flight');
    flightLedger.amount += 100;
    broken.pilot.balance += 100;
    forgedCases.push({ name: 'edited sector pay ledger amount with matching balance', career: broken, pattern: /sector pay ledger amount was edited/ });
  }
  {
    const broken = clone(newer);
    const flightLedger = broken.ledger.find((entry) => entry.type === 'flight');
    broken.pilot.balance -= flightLedger.amount;
    broken.ledger = broken.ledger.filter((entry) => entry !== flightLedger);
    forgedCases.push({ name: 'deleted sector pay ledger entry', career: broken, pattern: /sector pay ledger entry is missing/ });
  }
  {
    const broken = clone(newer);
    broken.ledger.unshift({
      id: 'led_fake_flight',
      timestamp: newer.log[0].date,
      type: 'flight',
      description: `${newer.log[0].flightNo} · ${newer.log[0].origin} → ${newer.log[0].destination} · Sector pay`,
      amount: 1000,
    });
    broken.pilot.balance += 1000;
    forgedCases.push({ name: 'duplicate sector pay ledger entry', career: broken, pattern: /sector pay ledger entry is missing or duplicated/ });
  }
  {
    const broken = clone(newer);
    const opening = broken.ledger.find((entry) => entry.type === 'opening');
    opening.amount += 100;
    broken.pilot.balance += 100;
    forgedCases.push({ name: 'edited opening ledger amount with matching balance', career: broken, pattern: /opening ledger amount was edited/ });
  }
  {
    const broken = clone(trainingCareer);
    const trainingLedger = broken.ledger.find((entry) => entry.type === 'training');
    trainingLedger.amount += 100;
    broken.pilot.balance += 100;
    forgedCases.push({ name: 'edited training ledger amount with matching balance', career: broken, pattern: /Type rating ledger amount/ });
  }
  {
    const broken = clone(signingCareer);
    const signingLedger = broken.ledger.find((entry) => entry.type === 'signing');
    signingLedger.amount += 100;
    broken.pilot.balance += 100;
    forgedCases.push({ name: 'edited signing ledger amount with matching balance', career: broken, pattern: /Signing bonus ledger amount/ });
  }
  {
    const broken = clone(newer);
    broken.ledger.unshift({ id: 'led_extra', timestamp: NOW, type: 'flight', description: 'Fake sector', amount: 500 });
    broken.pilot.balance += 500;
    forgedCases.push({ name: 'extra flight ledger entry for no PIREP', career: broken, pattern: /does not match any PIREP/ });
  }

  // Manual PIREP derived values.
  {
    const broken = clone(manualCareer);
    const log = broken.log[1];
    log.landing.grade = 'A';
    forgedCases.push({ name: 'manual PIREP with edited landing grade', career: broken, pattern: /landing grade was edited/ });
  }
  {
    const broken = clone(manualCareer);
    const log = broken.log[1];
    log.landing.subscores[0].score = 5;
    forgedCases.push({ name: 'manual PIREP with edited landing subscore', career: broken, pattern: /landing grade was edited/ });
  }
  {
    const broken = clone(manualCareer);
    const log = broken.log[1];
    log.pay.landingBonus = 500;
    log.pay.total = log.pay.basePay + log.pay.landingBonus - log.pay.reviewFee;
    forgedCases.push({ name: 'manual PIREP with edited landing bonus', career: broken, pattern: /pay breakdown was edited/ });
  }
  {
    const broken = clone(manualCareer);
    const log = broken.log[1];
    log.pay.basePay += 500;
    log.pay.total = log.pay.basePay - log.pay.reviewFee;
    const manualFlightLedger = broken.ledger.find((entry) => entry.id === `led_flight_${log.id}`);
    manualFlightLedger.amount += 500;
    broken.pilot.balance += 500;
    forgedCases.push({ name: 'manual PIREP with edited base pay, ledger and balance', career: broken, pattern: /pay breakdown was edited/ });
  }
  {
    const broken = clone(manualCareer);
    const log = broken.log[1];
    log.pay.landingBonusRate = 0.15;
    forgedCases.push({ name: 'manual PIREP with edited landing bonus rate', career: broken, pattern: /pay breakdown was edited/ });
  }
  {
    const broken = clone(manualCareer);
    broken.log[1].xpEarned += 100;
    broken.pilot.xp += 100;
    forgedCases.push({ name: 'manual PIREP with edited XP and matching pilot XP', career: broken, pattern: /XP was edited/ });
  }
  {
    const broken = clone(manualCareer);
    broken.pilot.xp += 100;
    forgedCases.push({ name: 'manual PIREP career with edited pilot XP', career: broken, pattern: /Pilot XP does not match/ });
  }
  {
    const broken = clone(manualCareer);
    broken.pilot.hours += 1;
    forgedCases.push({ name: 'manual PIREP career with edited pilot hours', career: broken, pattern: /flight hours do not match/ });
  }
  {
    const broken = clone(manualCareer);
    broken.pilot.landingCount += 1;
    broken.pilot.landingSum += broken.log[1].landing.overall;
    forgedCases.push({ name: 'manual PIREP counted in pilot landing totals', career: broken, pattern: /landing count does not match/ });
  }
  {
    const broken = clone(manualCareer);
    const manualFlightLedger = broken.ledger.find((entry) => entry.id === `led_flight_${broken.log[1].id}`);
    manualFlightLedger.amount += 100;
    broken.pilot.balance += 100;
    forgedCases.push({ name: 'manual PIREP with edited sector pay ledger amount', career: broken, pattern: /sector pay ledger amount was edited/ });
  }

  // New realism fields: per diem, payload, runway wind context, comfort, tail, approach and diversion.
  const richLog = manualLog('rich_manual');
  const richWind = { direction: 320, speedKt: 32, gustKt: 45 };
  const richComps = crosswindComponents(richWind.direction, richWind.speedKt, 270);
  richLog.payloadFactor = 0.9;
  richLog.metrics.vref = vrefForPayload(AIRCRAFT, richLog.payloadFactor);
  richLog.landingContext = {
    runwayIdent: '27L',
    runwayHeading: 270,
    runwayLengthFt: 12000,
    wind: richWind,
    crosswindKt: richComps.crosswindKt,
    headwindKt: richComps.headwindKt,
    flightCategory: 'MVFR',
  };
  richLog.landing = gradeLanding(richLog.metrics, AIRCRAFT, richLog.landingContext);
  richLog.pay = {
    ...richLog.pay,
    reviewFee: richLog.landing.overall < 60 ? 2000 : 0,
  };
  richLog.pay.total = richLog.pay.basePay - richLog.pay.reviewFee;
  richLog.perDiem = perDiemFor(ROUTE, AIRLINE, AIRCRAFT);
  richLog.payloadBonus = payloadBonusFor(richLog.pay.basePay, richLog.payloadFactor);
  richLog.comfort = computeComfort(richLog.metrics, AIRCRAFT, null);
  richLog.approachType = 'Visual';
  richLog.plannedDate = '2026-12-23';
  richLog.plannedDepartureLocal = '14:30';
  richLog.tailNumber = AIRLINE.country === 'US' ? 'N1234' : AIRLINE.country === 'GB' ? 'G-ABCD' : 'G-ABCD';
  const richCareer = makeCareer([verified, richLog]);
  {
    const id = richLog.id;
    const flightLedger = richCareer.ledger.find((entry) => entry.id === `led_flight_${id}`);
    flightLedger.amount += richLog.perDiem + richLog.payloadBonus;
    richCareer.pilot.balance += richLog.perDiem + richLog.payloadBonus;
  }
  validateCareer(richCareer, receipts);
  checks += 1;
  console.log('  ok  manual PIREP with per diem, payload bonus, wind context, comfort and tail passes checks');

  for (const testCase of [
    {
      name: 'manual PIREP with edited per diem, ledger and balance',
      pattern: /per diem was edited/,
      mutate(career) {
        const log = career.log[1];
        log.perDiem += 100;
        career.ledger.find((entry) => entry.id === `led_flight_${log.id}`).amount += 100;
        career.pilot.balance += 100;
      },
    },
    {
      name: 'manual PIREP with edited payload bonus, ledger and balance',
      pattern: /payload bonus was edited/,
      mutate(career) {
        const log = career.log[1];
        log.payloadBonus += 100;
        career.ledger.find((entry) => entry.id === `led_flight_${log.id}`).amount += 100;
        career.pilot.balance += 100;
      },
    },
    {
      name: 'manual PIREP with edited landing wind components',
      pattern: /wind components were edited/,
      mutate(career) {
        career.log[1].landingContext.crosswindKt += 2;
      },
    },
    {
      name: 'manual PIREP with edited wind speed without updating components',
      pattern: /wind components were edited/,
      mutate(career) {
        career.log[1].landingContext.wind.speedKt += 5;
      },
    },
    {
      name: 'manual PIREP with edited cabin comfort',
      pattern: /cabin comfort result was edited/,
      mutate(career) {
        career.log[1].comfort.score = 0;
      },
    },
    {
      name: 'manual PIREP with a tail number from another country',
      pattern: /tail number does not match the airline country/,
      mutate(career) {
        career.log[1].tailNumber = 'N9999';
      },
    },
    {
      name: 'manual PIREP with an unsupported approach type',
      pattern: /approach type is invalid/,
      mutate(career) {
        career.log[1].approachType = 'Stunt';
      },
    },
    {
      name: 'manual PIREP with telemetry-only flight times',
      pattern: /flight times need telemetry verification/,
      mutate(career) {
        career.log[1].flightTimes = { startedAt: NOW, takeoffAt: NOW, touchdownAt: NOW, rolloutAt: NOW, airborneMinutes: 10, blockMinutes: 10 };
      },
    },
    {
      name: 'manual PIREP with an invalid planned departure time',
      pattern: /planned departure time is invalid/,
      mutate(career) {
        career.log[1].plannedDepartureLocal = '25:00';
      },
    },
    {
      name: 'manual PIREP with an invalid planned date',
      pattern: /planned date is invalid/,
      mutate(career) {
        career.log[1].plannedDate = '2026-02-30';
      },
    },
  ]) {
    const broken = clone(richCareer);
    testCase.mutate(broken);
    forgedCases.push({ name: testCase.name, career: broken, pattern: testCase.pattern });
  }

  // Recurrent training, monthly salary, diversion and roster entries.
  const recurrentEntry = {
    id: 'led_recurrent',
    timestamp: NOW,
    type: 'recurrent',
    description: 'Recurrent training — Line check',
    amount: -2500,
  };
  const recurrentCareer = makeCareer([verified, manualLog()], { extraLedger: [recurrentEntry], extraXp: 200 });
  validateCareer(recurrentCareer, receipts);
  checks += 1;
  console.log('  ok  valid recurrent training ledger entry is accepted');
  {
    const broken = clone(recurrentCareer);
    broken.ledger.find((entry) => entry.type === 'recurrent').amount += 100;
    broken.pilot.balance += 100;
    forgedCases.push({ name: 'edited recurrent training ledger amount', career: broken, pattern: /Recurrent training ledger amount was edited/ });
  }
  {
    const broken = clone(recurrentCareer);
    broken.pilot.xp += 100;
    forgedCases.push({ name: 'recurrent training XP edited', career: broken, pattern: /Pilot XP does not match/ });
  }

  const salaryAmount = monthlySalaryFor(AIRLINE, RANK);
  const salaryEntry = {
    id: 'led_salary',
    timestamp: NOW,
    type: 'salary',
    description: `Monthly salary — ${AIRLINE.name}`,
    amount: salaryAmount,
  };
  const salaryCareer = makeCareer([verified, manualLog()], { extraLedger: [salaryEntry] });
  validateCareer(salaryCareer, receipts);
  checks += 1;
  console.log('  ok  valid monthly salary ledger entry is accepted');
  {
    const broken = clone(salaryCareer);
    broken.ledger.find((entry) => entry.type === 'salary').amount += 100;
    broken.pilot.balance += 100;
    forgedCases.push({ name: 'edited monthly salary ledger amount', career: broken, pattern: /Monthly salary amount/ });
  }
  {
    const later = { ...salaryEntry, id: 'led_salary_2', timestamp: '2026-12-24T12:00:00.000Z' };
    forgedCases.push({
      name: 'second monthly salary inside 30 days',
      career: makeCareer([verified, manualLog()], { extraLedger: [salaryEntry, later] }),
      pattern: /more than once in 30 days/,
    });
  }

  const divertAlternate = CAREER_DATA.alternates[ROUTE.destination];
  const diversionLog = manualLog('divert_1');
  diversionLog.destination = divertAlternate;
  diversionLog.diversion = { alternateIata: divertAlternate, originalDestination: ROUTE.destination, divertedAt: '2026-12-23T13:30:00.000Z' };
  {
    const fullBase = computePay(ROUTE, AIRLINE, AIRCRAFT, RANK, diversionLog.landing.overall);
    const scaledBase = Math.round((fullBase.basePay * 0.8) / 5) * 5;
    diversionLog.pay = {
      ...fullBase,
      basePay: scaledBase,
      landingBonusRate: 0,
      landingBonus: 0,
      total: scaledBase - fullBase.reviewFee,
    };
  }
  const diversionCareer = makeCareer([diversionLog]);
  validateCareer(diversionCareer, receipts);
  checks += 1;
  console.log('  ok  valid manual diversion PIREP with 80% pay is accepted');
  {
    const broken = clone(diversionCareer);
    broken.log[0].destination = ROUTE.destination;
    delete broken.log[0].diversion.originalDestination;
    forgedCases.push({ name: 'diversion PIREP with missing original destination', career: broken, pattern: /diversion route is incomplete/ });
  }
  {
    const broken = clone(diversionCareer);
    broken.log[0].destination = ROUTE.destination;
    forgedCases.push({ name: 'diversion PIREP with destination changed back to the scheduled airport', career: broken, pattern: /diversion destination does not match/ });
  }
  {
    const broken = clone(diversionCareer);
    broken.log[0].destination = 'XXX';
    broken.log[0].diversion.alternateIata = 'XXX';
    forgedCases.push({ name: 'diversion to an airport that is not the route alternate', career: broken, pattern: /not the route alternate/ });
  }

  const rosterCareer = makeCareer([verified]);
  rosterCareer.roster = { weekStart: '2026-12-21', lineId: 'A', bidAt: NOW };
  validateCareer(rosterCareer, receipts);
  checks += 1;
  console.log('  ok  valid weekly roster bid is accepted');
  {
    const broken = clone(rosterCareer);
    broken.roster.lineId = 'D';
    forgedCases.push({ name: 'roster bid with an unknown line', career: broken, pattern: /Roster bid is invalid/ });
  }
  {
    const broken = clone(rosterCareer);
    broken.roster.weekStart = '2026-12-22';
    forgedCases.push({ name: 'roster week that does not start on Monday', career: broken, pattern: /Roster week must start on a Monday/ });
  }

  const reservedCareer = makeCareer([verified]);
  reservedCareer.reservation = { routeId: ROUTE.id, plannedDate: '2026-12-24', plannedDepartureLocal: '14:30', reservedAt: NOW };
  validateCareer(reservedCareer, receipts);
  checks += 1;
  console.log('  ok  valid flight reservation is accepted');
  {
    const broken = clone(reservedCareer);
    broken.reservation.plannedDepartureLocal = '25:00';
    forgedCases.push({ name: 'reservation with an invalid departure time', career: broken, pattern: /Flight reservation departure time is invalid/ });
  }
  {
    const broken = clone(reservedCareer);
    broken.reservation.plannedDate = '2026-02-30';
    forgedCases.push({ name: 'reservation with an invalid date', career: broken, pattern: /Flight reservation date is invalid/ });
  }
  {
    const broken = clone(reservedCareer);
    broken.reservation.routeId = '';
    forgedCases.push({ name: 'reservation without a route', career: broken, pattern: /Flight reservation is missing its route/ });
  }

  // Signed arrival wind on verified PIREPs.
  const windCareer = makeCareer([verifiedWindLog(receipts, { logId: 'log_wind', sessionId: 'session_wind' })]);
  validateCareer(windCareer, receipts);
  checks += 1;
  console.log('  ok  verified PIREP with signed wind and matching landing context is accepted');
  {
    const broken = clone(windCareer);
    broken.log[0].landingContext.wind.speedKt = 4;
    forgedCases.push({ name: 'verified PIREP with edited landing wind', career: broken, pattern: /landing wind does not match the telemetry receipt/ });
  }
  {
    const broken = clone(windCareer);
    broken.log[0].landingContext.crosswindKt += 1;
    forgedCases.push({ name: 'verified PIREP with edited wind components', career: broken, pattern: /landing wind components were edited/ });
  }
  {
    const broken = clone(windCareer);
    delete broken.log[0].landingContext;
    broken.log[0].landing = gradeLanding(broken.log[0].metrics, AIRCRAFT);
    forgedCases.push({ name: 'verified PIREP with removed wind context to escape the penalty', career: broken, pattern: /landing grade was edited/ });
  }
  {
    const broken = makeCareer([clone(verified)]);
    const log = broken.log[0];
    log.landingContext = {
      runwayIdent: '26L',
      runwayHeading: 265,
      runwayLengthFt: 8858,
      wind: { direction: 265, speedKt: 2, gustKt: null },
      crosswindKt: 0,
      headwindKt: 2,
      flightCategory: null,
    };
    forgedCases.push({ name: 'verified PIREP with wind that is not signed in the receipt', career: broken, pattern: /landing wind is not signed in the telemetry receipt/ });
  }

  // Legacy PIREP derived values.
  {
    const broken = clone(legacyCareer);
    broken.log[0].landing.grade = 'A';
    forgedCases.push({ name: 'legacy PIREP with edited landing grade', career: broken, pattern: /landing grade was edited/ });
  }
  {
    const broken = clone(legacyCareer);
    const log = broken.log[0];
    log.pay.basePay += 500;
    log.pay.landingBonus += 500;
    log.pay.total = log.pay.basePay + log.pay.landingBonus - log.pay.reviewFee;
    const manualFlightLedger = broken.ledger.find((entry) => entry.id === `led_flight_${log.id}`);
    manualFlightLedger.amount += 1000;
    broken.pilot.balance += 1000;
    forgedCases.push({ name: 'legacy PIREP with edited pay, ledger and balance', career: broken, pattern: /pay breakdown was edited/ });
  }
  {
    const broken = clone(legacyCareer);
    const log = broken.log[0];
    log.pay.landingBonusRate = 0;
    log.pay.landingBonus = 0;
    log.pay.total = log.pay.basePay - log.pay.reviewFee;
    forgedCases.push({ name: 'legacy PIREP changed to unverified pay', career: broken, pattern: /pay breakdown was edited/ });
  }
  {
    const broken = clone(legacyCareer);
    broken.log[0].xpEarned += 100;
    broken.pilot.xp += 100;
    forgedCases.push({ name: 'legacy PIREP with edited XP and matching pilot XP', career: broken, pattern: /XP was edited/ });
  }
  {
    const broken = clone(legacyCareer);
    broken.pilot.xp += 100;
    forgedCases.push({ name: 'legacy PIREP career with edited pilot XP', career: broken, pattern: /Pilot XP does not match/ });
  }
  {
    const broken = clone(legacyCareer);
    broken.pilot.hours += 1;
    forgedCases.push({ name: 'legacy PIREP career with edited pilot hours', career: broken, pattern: /flight hours do not match/ });
  }
  {
    const broken = clone(legacyCareer);
    broken.pilot.flights += 1;
    forgedCases.push({ name: 'legacy PIREP career with edited pilot flights', career: broken, pattern: /flight count does not match/ });
  }
  {
    const broken = clone(legacyCareer);
    broken.pilot.landingSum += 10;
    forgedCases.push({ name: 'legacy PIREP career with edited pilot landing sum', career: broken, pattern: /landing sum does not match/ });
  }
  {
    const broken = clone(legacyCareer);
    const legacyFlightLedger = broken.ledger.find((entry) => entry.id === `led_flight_${broken.log[0].id}`);
    legacyFlightLedger.amount += 100;
    broken.pilot.balance += 100;
    forgedCases.push({ name: 'legacy PIREP with edited sector pay ledger amount', career: broken, pattern: /sector pay ledger amount was edited/ });
  }

  // Low-grade fee entry tests use the valid low-grade career.
  {
    const broken = clone(feeCareer);
    const feeLedger = broken.ledger.find((entry) => entry.type === 'fee');
    feeLedger.amount += 100;
    broken.pilot.balance += 100;
    forgedCases.push({ name: 'edited review fee ledger amount', career: broken, pattern: /landing review fee ledger amount was edited/ });
  }
  {
    const broken = clone(feeCareer);
    const feeLedger = broken.ledger.find((entry) => entry.type === 'fee');
    broken.pilot.balance -= feeLedger.amount;
    broken.ledger = broken.ledger.filter((entry) => entry !== feeLedger);
    forgedCases.push({ name: 'deleted review fee ledger entry', career: broken, pattern: /landing review fee ledger entry is missing/ });
  }

  for (const testCase of forgedCases) {
    throwsWith(() => store.write(testCase.career), testCase.pattern, `rejects ${testCase.name}`);
  }
  ok(fs.readFileSync(careerFile, 'utf8') === beforeForgeries, 'rejected saves leave the stored career file unchanged');
  ok(store.read().log[0].telemetry.receipt === newer.log[0].telemetry.receipt, 'stored receipt is still readable after rejected saves');

  // A receipt from another career is valid only if the whole career agrees with it.
  store.write(trainingCareer);
  assert.deepEqual(store.read(), trainingCareer);
  checks += 1;
  console.log('  ok  career with a valid training ledger entry saves');

  store.clear();
  ok(!fs.existsSync(careerFile) && !fs.existsSync(backupFile), 'reset removes the career file and backup');
  ok(store.read() === null, 'empty career file reads as no career');

  // ── Data folder resolution ─────────────────────────────────────────────────
  console.log('Data folder resolution');
  ok(resolveDataDir({ TURNAROUND_DATA_DIR: path.join(root, 'custom') }, 'linux', '/home/pilot') === path.join(root, 'custom'), 'TURNAROUND_DATA_DIR overrides the data folder');
  ok(resolveDataDir({ TURNAROUND_HOME: path.join(root, 'home') }, 'win32', 'C:\\Users\\pilot') === path.join(path.join(root, 'home'), 'data'), 'TURNAROUND_HOME keeps the career under the install folder');
  ok(resolveDataDir({ LOCALAPPDATA: 'C:\\Users\\pilot\\AppData\\Local' }, 'win32', 'C:\\Users\\pilot') === path.join('C:\\Users\\pilot\\AppData\\Local', 'TurnAround', 'data'), 'Windows uses LOCALAPPDATA\\\\TurnAround\\\\data by default');
  ok(resolveDataDir({}, 'darwin', '/Users/pilot') === path.join('/Users/pilot', 'Library', 'Application Support', 'TurnAround', 'data'), 'macOS uses Application Support by default');
  ok(resolveDataDir({ XDG_DATA_HOME: '/data/pilot' }, 'linux', '/home/pilot') === path.join('/data/pilot', 'TurnAround', 'data'), 'Linux uses XDG_DATA_HOME when set');
  ok(resolveDataDir({}, 'linux', '/home/pilot') === path.join('/home/pilot', '.local', 'share', 'TurnAround', 'data'), 'Linux uses ~/.local/share by default');
} finally {
  fs.rmSync(root, { recursive: true, force: true });
}

console.log(`\nCareer file checks passed (${checks} assertions).`);
