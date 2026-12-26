// Local career file storage. The career lives in the TurnAround data folder so
// it survives updates and is independent of the browser address. Verified
// telemetry PIREPs are only accepted with a valid server-issued receipt.
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { METRIC_KEYS } from './receipts.mjs';
import { validateCareerEconomics } from './career-rules.mjs';

const CAREER_FILE = 'career.json';
const BACKUP_FILE = 'career.backup.json';

export class CareerValidationError extends Error {
  constructor(message) {
    super(message);
    this.name = 'CareerValidationError';
    this.statusCode = 400;
  }
}

/** Folder for career.json and the telemetry signing key. The launcher keeps it beside its state.json. */
export function resolveDataDir(env = process.env, platform = process.platform, home = os.homedir()) {
  const explicit = typeof env.TURNAROUND_DATA_DIR === 'string' ? env.TURNAROUND_DATA_DIR.trim() : '';
  if (explicit) return path.resolve(explicit);

  const homeOverride = typeof env.TURNAROUND_HOME === 'string' ? env.TURNAROUND_HOME.trim() : '';
  if (homeOverride) return path.join(path.resolve(homeOverride), 'data');

  let root;
  if (platform === 'win32') {
    root = path.join(env.LOCALAPPDATA || path.join(home, 'AppData', 'Local'), 'TurnAround');
  } else if (platform === 'darwin') {
    root = path.join(home, 'Library', 'Application Support', 'TurnAround');
  } else {
    root = path.join(env.XDG_DATA_HOME || path.join(home, '.local', 'share'), 'TurnAround');
  }
  return path.join(root, 'data');
}

function fail(message) {
  throw new CareerValidationError(message);
}

function isObject(value) {
  return Boolean(value) && typeof value === 'object' && !Array.isArray(value);
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

function logLabel(index, log) {
  const flight = typeof log?.flightNo === 'string' && log.flightNo.trim() ? `${log.flightNo.trim()} ` : '';
  const route = typeof log?.origin === 'string' && typeof log?.destination === 'string' ? `${log.origin} → ${log.destination}` : '';
  const detail = `${flight}${route}`.trim();
  return detail ? `Log ${index + 1} (${detail})` : `Log ${index + 1}`;
}

/** Check the career shape and require a valid receipt for every verified PIREP. Mutates nothing. */
export function validateCareer(career, receipts) {
  if (!isObject(career)) fail('Career data must be a JSON object.');
  if (career.version !== 1) fail('Unsupported career version.');
  if (!isObject(career.pilot) || typeof career.pilot.name !== 'string' || !Array.isArray(career.pilot.ratingIds)) {
    fail('Career pilot data is incomplete.');
  }
  if (!Array.isArray(career.log)) fail('Career logbook must be an array.');
  if (!Array.isArray(career.ledger)) fail('Career ledger must be an array.');
  if (career.activeFlight !== null && career.activeFlight !== undefined && !isObject(career.activeFlight)) {
    fail('Career active sector is invalid.');
  }
  if (career.roster !== null && career.roster !== undefined) {
    const roster = career.roster;
    if (!isObject(roster) || !['A', 'B', 'C'].includes(roster.lineId)) fail('Roster bid is invalid.');
    if (typeof roster.weekStart !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(roster.weekStart)) fail('Roster week is invalid.');
    const weekStart = Date.parse(`${roster.weekStart}T00:00:00.000Z`);
    if (!Number.isFinite(weekStart) || new Date(weekStart).getUTCDay() !== 1) fail('Roster week must start on a Monday.');
    if (typeof roster.bidAt !== 'string' || !Number.isFinite(Date.parse(roster.bidAt))) fail('Roster bid time is invalid.');
  }
  if (career.reservation !== null && career.reservation !== undefined) {
    const reservation = career.reservation;
    if (!isObject(reservation)) fail('Flight reservation is invalid.');
    if (typeof reservation.routeId !== 'string' || !reservation.routeId.trim()) fail('Flight reservation is missing its route.');
    if (typeof reservation.plannedDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(reservation.plannedDate)) {
      fail('Flight reservation date is invalid.');
    }
    const plannedDate = Date.parse(`${reservation.plannedDate}T00:00:00.000Z`);
    if (!Number.isFinite(plannedDate) || new Date(plannedDate).toISOString().slice(0, 10) !== reservation.plannedDate) {
      fail('Flight reservation date is invalid.');
    }
    if (typeof reservation.plannedDepartureLocal !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(reservation.plannedDepartureLocal)) {
      fail('Flight reservation departure time is invalid.');
    }
    if (typeof reservation.reservedAt !== 'string' || !Number.isFinite(Date.parse(reservation.reservedAt))) {
      fail('Flight reservation time is invalid.');
    }
  }
  if (isObject(career.activeFlight)) {
    const active = career.activeFlight;
    if (active.plannedDate !== undefined && active.plannedDate !== null) {
      if (typeof active.plannedDate !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(active.plannedDate)) fail('Active flight planned date is invalid.');
    }
    if (active.plannedDepartureLocal !== undefined && active.plannedDepartureLocal !== null) {
      if (typeof active.plannedDepartureLocal !== 'string' || !/^([01]\d|2[0-3]):[0-5]\d$/.test(active.plannedDepartureLocal)) {
        fail('Active flight planned departure time is invalid.');
      }
    }
    if (active.freeFlight !== undefined && typeof active.freeFlight !== 'boolean') {
      fail('Active flight free flight flag is invalid.');
    }
  }
  if (!receipts || typeof receipts.verify !== 'function') {
    throw new Error('Receipt verification is not configured.');
  }

  const verifiedLogIds = new Set();
  const verifiedSessions = new Set();
  const verifiedReceipts = new Set();

  career.log.forEach((log, index) => {
    const label = logLabel(index, log);
    if (!isObject(log)) fail(`${label}: logbook entry is invalid.`);
    if (typeof log.id !== 'string' || !log.id.trim()) fail(`${label}: logbook entry is missing its ID.`);
    if (typeof log.origin !== 'string' || typeof log.destination !== 'string') {
      fail(`${label}: route is incomplete.`);
    }
    if (!isObject(log.metrics) || !METRIC_KEYS.every((key) => isFiniteNumber(log.metrics[key]))) {
      fail(`${label}: landing metrics are incomplete.`);
    }
    if (log.freeFlight !== undefined && typeof log.freeFlight !== 'boolean') {
      fail(`${label}: free flight flag is invalid.`);
    }

    const telemetry = log.telemetry;
    if (telemetry === null || telemetry === undefined) return;
    if (!isObject(telemetry)) fail(`${label}: telemetry verification is invalid.`);
    if (telemetry.verified !== true || telemetry.source !== 'simconnect') {
      fail(`${label}: telemetry verification is not a SimConnect verification.`);
    }
    if (log.unverified === true) {
      fail(`${label}: an unverified PIREP must not carry telemetry verification.`);
    }
    if (typeof telemetry.receipt !== 'string' || !telemetry.receipt.trim()) {
      fail(`${label}: verified PIREP is missing a server-issued receipt.`);
    }
    if (!receipts.verify(telemetry)) {
      fail(`${label}: verified PIREP receipt is invalid or was edited.`);
    }
    if (typeof telemetry.logId !== 'string' || telemetry.logId !== log.id) {
      fail(`${label}: verified PIREP log ID does not match its receipt.`);
    }
    if (telemetry.origin !== log.origin || telemetry.destination !== log.destination) {
      fail(`${label}: verified PIREP route does not match its receipt.`);
    }
    for (const key of METRIC_KEYS) {
      if (log.metrics[key] !== telemetry.metrics[key]) {
        fail(`${label}: verified PIREP landing metrics do not match its receipt.`);
      }
    }
    if (verifiedReceipts.has(telemetry.receipt)) fail(`${label}: this receipt was already used by another log.`);
    if (verifiedSessions.has(telemetry.sessionId)) fail(`${label}: this telemetry session was already used by another log.`);
    if (verifiedLogIds.has(log.id)) fail(`${label}: this verified log ID was already used.`);
    verifiedReceipts.add(telemetry.receipt);
    verifiedSessions.add(telemetry.sessionId);
    verifiedLogIds.add(log.id);
  });

  validateCareerEconomics(career, fail);
  return career;
}

export class CareerStore {
  constructor({ dataDir, receipts, now = () => new Date() }) {
    if (!dataDir) throw new Error('A data folder is needed to store the career file.');
    this.dataDir = path.resolve(dataDir);
    this.receipts = receipts;
    this.now = now;
    this.file = path.join(this.dataDir, CAREER_FILE);
    this.backupFile = path.join(this.dataDir, BACKUP_FILE);
  }

  _readFile(file) {
    let text;
    try {
      text = fs.readFileSync(file, 'utf8');
    } catch (error) {
      if (error?.code === 'ENOENT') return { missing: true };
      throw error;
    }
    try {
      const parsed = JSON.parse(text);
      validateCareer(parsed, this.receipts);
      return { career: parsed };
    } catch (error) {
      return { invalid: error };
    }
  }

  read() {
    const primary = this._readFile(this.file);
    if (primary.missing) return null;
    if (primary.career) return primary.career;
    const backup = this._readFile(this.backupFile);
    if (backup.career) return backup.career;
    const detail = primary.invalid instanceof Error ? primary.invalid.message : 'Unknown error.';
    const error = new Error(`The saved career file is damaged: ${detail}`);
    error.statusCode = 500;
    throw error;
  }

  write(career) {
    validateCareer(career, this.receipts);
    fs.mkdirSync(this.dataDir, { recursive: true });
    const serialized = `${JSON.stringify(career, null, 2)}\n`;
    const suffix = `${process.pid}-${Date.now()}-${Math.random().toString(16).slice(2)}`;
    const temp = path.join(this.dataDir, `.${CAREER_FILE}.tmp-${suffix}`);
    const backupTemp = path.join(this.dataDir, `.${BACKUP_FILE}.tmp-${suffix}`);
    fs.writeFileSync(temp, serialized, 'utf8');
    try {
      if (fs.existsSync(this.file)) {
        fs.copyFileSync(this.file, backupTemp);
        fs.renameSync(backupTemp, this.backupFile);
      }
      fs.renameSync(temp, this.file);
    } catch (error) {
      try {
        fs.rmSync(temp, { force: true });
        fs.rmSync(backupTemp, { force: true });
      } catch {
        // Ignore cleanup errors.
      }
      throw error;
    }
    return career;
  }

  clear() {
    fs.rmSync(this.file, { force: true });
    fs.rmSync(this.backupFile, { force: true });
    return true;
  }
}

export default CareerStore;
