// Checks for local career file storage and server-signed telemetry receipts.
// Every verified PIREP needs an unedited receipt from a one-time tracked flight.
import assert from 'node:assert/strict';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { ReceiptAuthority } from '../server/receipts.mjs';
import { CareerStore, CareerValidationError, resolveDataDir, validateCareer } from '../server/career-store.mjs';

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

const NOW = '2026-12-23T12:00:00.000Z';

function makeTelemetry({ logId, sessionId, fpm = 120, origin = 'LHR', destination = 'CDG' }) {
  return {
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
    origin,
    destination,
    originIcao: origin === 'LHR' ? 'EGLL' : 'KJFK',
    destinationIcao: destination === 'CDG' ? 'LFPG' : 'KJFK',
    runway: { airport: destination, icao: destination === 'CDG' ? 'LFPG' : 'KJFK', ident: '26L', heading: 265, lengthFt: 8858 },
    metrics: { fpm, speed: 140, centerlineFt: 10, rollFt: 3200, touchdownZoneFt: 1200, bounces: 0 },
    pathNm: 180,
    directNm: 175,
    flightMinutes: 65,
    maxAglFt: 30000,
    goArounds: 0,
    linkLosses: 0,
    touchdownLat: 49.0123,
    touchdownLon: 2.55,
    issuedAt: NOW,
    claimedAt: NOW,
  };
}

function signedTelemetry(receipts, params) {
  const telemetry = makeTelemetry(params);
  telemetry.receipt = receipts.sign(telemetry);
  return telemetry;
}

function verifiedLog(receipts, params) {
  const telemetry = signedTelemetry(receipts, params);
  return {
    id: params.logId,
    flightNo: 'BA 2900',
    origin: telemetry.origin,
    destination: telemetry.destination,
    metrics: { ...telemetry.metrics },
    telemetry,
    landing: { grade: 'A', overall: 90 },
    pay: { total: 1000 },
  };
}

function manualLog(id = 'manual_1') {
  return {
    id,
    flightNo: 'BA 2901',
    origin: 'LHR',
    destination: 'CDG',
    metrics: { fpm: 140, speed: 138, vref: 132, centerlineFt: 12, rollFt: 3000, touchdownZoneFt: 1300, bounces: 0 },
    telemetry: null,
    unverified: true,
    landing: { grade: 'B', overall: 80 },
    pay: { total: 900 },
  };
}

function makeCareer(logs) {
  return {
    version: 1,
    pilot: { name: 'Test Pilot', ratingIds: [], focus: 'passenger', balance: 1000, hours: 10, flights: logs.length },
    log: logs,
    ledger: [],
    activeFlight: null,
  };
}

const root = fs.mkdtempSync(path.join(os.tmpdir(), 'turnaround-career-check-'));
try {
  // ── Signing key and receipts ───────────────────────────────────────────────
  console.log('Receipt authority');
  const keyDir = path.join(root, 'keys');
  const authority = new ReceiptAuthority({ dataDir: keyDir });
  const telemetry = makeTelemetry({ logId: 'log_alpha', sessionId: 'session_alpha' });
  telemetry.receipt = authority.sign(telemetry);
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

  const verified = verifiedLog(receipts, { logId: 'log_1', sessionId: 'session_1', fpm: 118 });
  const career1 = makeCareer([verified, manualLog()]);
  store.write(career1);
  const careerFile = path.join(dataDir, 'career.json');
  const backupFile = path.join(dataDir, 'career.backup.json');
  ok(fs.existsSync(careerFile), 'career.json is written in the data folder');
  ok(!fs.existsSync(backupFile), 'first save has no previous version to back up');
  assert.deepEqual(store.read(), career1);
  checks += 1;
  console.log('  ok  valid career with a signed PIREP and an unverified manual PIREP reads back');

  // A legacy manual log without the unverified flag is still accepted as unverified.
  const legacyManual = { ...manualLog('manual_legacy') };
  delete legacyManual.unverified;
  validateCareer(makeCareer([legacyManual]), receipts);
  checks += 1;
  console.log('  ok  legacy manual PIREP without telemetry is accepted');

  const career2 = makeCareer([verified, manualLog('manual_2')]);
  career2.pilot.balance = 2000;
  store.write(career2);
  const newer = makeCareer([verifiedLog(receipts, { logId: 'log_2', sessionId: 'session_2' }), manualLog()]);
  newer.pilot.balance = 2000;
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

  const forgedCases = [
    {
      name: 'verified PIREP without a receipt',
      career: makeCareer([{ ...verifiedLog(receipts, { logId: 'log_x', sessionId: 'session_x' }), telemetry: { ...verifiedLog(receipts, { logId: 'log_x', sessionId: 'session_x' }).telemetry, receipt: undefined } }]),
      pattern: /missing a server-issued receipt/,
    },
    {
      name: 'verified PIREP with forged receipt text',
      career: makeCareer([{ ...verified, telemetry: { ...verified.telemetry, receipt: 'forged.receipt' } }]),
      pattern: /receipt is invalid or was edited/,
    },
    {
      name: 'verified PIREP with edited landing metrics',
      career: makeCareer([{ ...verified, metrics: { ...verified.metrics, fpm: 60 } }]),
      pattern: /landing metrics do not match its receipt/,
    },
    {
      name: 'verified PIREP with a changed log ID',
      career: makeCareer([{ ...verified, id: 'log_other' }]),
      pattern: /log ID does not match its receipt/,
    },
    {
      name: 'verified PIREP with a changed route',
      career: makeCareer([{ ...verified, destination: 'JFK' }]),
      pattern: /route does not match its receipt/,
    },
    {
      name: 'verified PIREP marked unverified',
      career: makeCareer([{ ...verified, unverified: true }]),
      pattern: /unverified PIREP must not carry telemetry/,
    },
    {
      name: 'verified PIREP with a changed verification source',
      career: makeCareer([{ ...verified, telemetry: { ...verified.telemetry, source: 'manual' } }]),
      pattern: /not a SimConnect verification/,
    },
    {
      name: 'duplicate receipt pasted into a second log',
      career: makeCareer([verified, { ...verified, flightNo: 'BA 2902' }]),
      pattern: /already used/,
    },
    {
      name: 'duplicate telemetry session with a new receipt',
      career: makeCareer([
        verified,
        verifiedLog(receipts, { logId: 'log_dup_session', sessionId: 'session_1' }),
      ]),
      pattern: /telemetry session was already used/,
    },
  ];
  for (const testCase of forgedCases) {
    throwsWith(() => store.write(testCase.career), testCase.pattern, `rejects ${testCase.name}`);
  }
  ok(fs.readFileSync(careerFile, 'utf8') === beforeForgeries, 'rejected saves leave the stored career file unchanged');
  ok(store.read().log[0].telemetry.receipt === newer.log[0].telemetry.receipt, 'stored receipt is still readable after rejected saves');

  // A copied signed PIREP from another career file is still a valid historic receipt,
  // but a second copy or an edited copy is rejected above.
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
