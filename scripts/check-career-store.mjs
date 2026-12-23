// Checks for local career file storage, server-signed telemetry receipts and
// recomputed landing grades, pay, XP, pilot totals and ledger entries.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ReceiptAuthority } from '../server/receipts.mjs';
import { CareerStore, CareerValidationError, resolveDataDir, validateCareer } from '../server/career-store.mjs';
import { CAREER_DATA, RANKS, computePay, computeXp, gradeLanding } from '../server/career-rules.mjs';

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

function signedTelemetry(receipts, { logId, sessionId, metrics, route = ROUTE }) {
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
  };
  telemetry.receipt = receipts.sign(telemetry);
  return telemetry;
}

function verifiedLog(receipts, { logId, sessionId, metrics = goodMetrics(), route = ROUTE, date = NOW }) {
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
    telemetry: signedTelemetry(receipts, { logId, sessionId, metrics, route }),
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
  const reloaded = new ReceiptAuthority({ dataDir: keyDir });
  ok(reloaded.verify(telemetry), 'receipt still verifies after a server restart with the saved key');

  const tamperedFpm = { ...telemetry, metrics: { ...telemetry.metrics, fpm: 999 } };
  ok(!authority.verify(tamperedFpm), 'edited landing metrics break the receipt');
  ok(!authority.verify({ ...telemetry, claimedAt: '2026-12-23T12:01:00.000Z' }), 'edited claim time breaks the receipt');
  ok(!authority.verify({ ...telemetry, receipt: 'eyJmb28iOiJiYXIifQ.bad' }), 'forged receipt text is rejected');
  ok(!authority.verify({ ...telemetry, receipt: undefined }), 'missing receipt is rejected');
  ok(!authority.verify({ ...telemetry, receipt: telemetry.receipt.replace(/.$/, (c) => (c === 'A' ? 'B' : 'A')) }), 'edited receipt signature is rejected');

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

  const legacyManual = manualLog('manual_legacy');
  delete legacyManual.unverified;
  delete legacyManual.telemetry;
  const legacyCareer = makeCareer([legacyManual]);
  validateCareer(legacyCareer, receipts);
  checks += 1;
  console.log('  ok  legacy manual PIREP without telemetry is accepted');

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
