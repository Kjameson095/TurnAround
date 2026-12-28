// SimConnect connection manager. It talks to a local MSFS 2020/2024 through
// node-simconnect (no SDK or add-on needed) and feeds samples into FlightTracker.
// On non-Windows systems it stays unsupported and never attempts a connection.
import fs from 'node:fs';
import path from 'node:path';
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { FILING_TOKEN_TTL_MS, FlightTracker } from './flight-tracker.mjs';
import { METRIC_KEYS } from './receipts.mjs';
import { ratingIdForAircraftCode } from './aircraft-match.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, 'telemetry-data.json');

let loadedAirports = {};
try {
  const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
  loadedAirports = parsed?.airports || {};
} catch (error) {
  console.error('TurnAround telemetry data could not be loaded:', error?.message || error);
}

const APP_NAME = 'TurnAround';
const DATA_DEFINITION_ID = 1;
const DATA_REQUEST_ID = 2;
// ATC MODEL is a separate definition so a short TITLE packet cannot hide it.
const ATC_MODEL_DEFINITION_ID = 3;
const ATC_MODEL_REQUEST_ID = 4;
const DEFAULT_RETRY_MS = 5000;
const EVENT_NOTIFICATION_GROUP = 1;

// SimConnect client events used to set simulator UTC time. MSFS derives local
// time from UTC at the aircraft position, so the client converts the planned
// local departure at the origin airport to UTC before arming telemetry.
const TIME_EVENT_IDS = {
  ZULU_YEAR_SET: 1,
  ZULU_DAY_SET: 2,
  ZULU_HOURS_SET: 3,
  ZULU_MINUTES_SET: 4,
};
const SIM_SYSTEM_EVENT_ID = 5;
const TIME_APPLY_MAX_ATTEMPTS = 5;

const SIM_VARIABLES = [
  ['PLANE LATITUDE', 'degrees', 'FLOAT64'],
  ['PLANE LONGITUDE', 'degrees', 'FLOAT64'],
  ['PLANE ALT ABOVE GROUND', 'feet', 'FLOAT64'],
  ['AIRSPEED INDICATED', 'knots', 'FLOAT64'],
  ['GROUND VELOCITY', 'knots', 'FLOAT64'],
  ['VERTICAL SPEED', 'Feet per minute', 'FLOAT64'],
  ['PLANE HEADING DEGREES TRUE', 'degrees', 'FLOAT64'],
  ['SIM ON GROUND', 'Bool', 'INT32'],
  ['PLANE TOUCHDOWN NORMAL VELOCITY', 'Feet per second', 'FLOAT64'],
  ['PLANE TOUCHDOWN LATITUDE', 'Radians', 'FLOAT64'],
  ['PLANE TOUCHDOWN LONGITUDE', 'Radians', 'FLOAT64'],
  ['PLANE TOUCHDOWN HEADING DEGREES TRUE', 'degrees', 'FLOAT64'],
  ['PLANE BANK DEGREES', 'degrees', 'FLOAT64'],
  ['G FORCE', 'G units', 'FLOAT64'],
  ['FLAPS HANDLE PERCENT', 'percent', 'FLOAT64'],
  ['SPOILERS HANDLE POSITION', 'percent', 'FLOAT64'],
  ['GEAR HANDLE POSITION', 'Bool', 'INT32'],
  ['LIGHT LANDING', 'Bool', 'INT32'],
  ['LIGHT TAXI', 'Bool', 'INT32'],
  ['LIGHT STROBE', 'Bool', 'INT32'],
  ['LIGHT BEACON', 'Bool', 'INT32'],
  ['LIGHT NAV', 'Bool', 'INT32'],
  ['AMBIENT WIND DIRECTION', 'degrees', 'FLOAT64'],
  ['AMBIENT WIND VELOCITY', 'knots', 'FLOAT64'],
  // Simulator UTC clock, read back to confirm the assigned departure time took effect.
  ['ZULU YEAR', 'number', 'INT32'],
  ['ZULU MONTH OF YEAR', 'number', 'INT32'],
  ['ZULU DAY OF MONTH', 'number', 'INT32'],
  ['ZULU TIME', 'seconds', 'FLOAT64'],
  // Frame-accurate landing measurements, like the Butter landing monitor.
  ['PLANE PITCH DEGREES', 'degrees', 'FLOAT64'],
  ['VELOCITY WORLD X', 'feet per second', 'FLOAT64'],
  ['VELOCITY WORLD Z', 'feet per second', 'FLOAT64'],
  ['ACCELERATION BODY Y', 'feet per second squared', 'FLOAT64'],
  ['TOTAL WEIGHT', 'kilograms', 'FLOAT64'],
  ['FLAPS HANDLE INDEX', 'number', 'FLOAT64'],
  ['FLAPS NUM HANDLE POSITIONS', 'number', 'FLOAT64'],
  ['IS SLEW ACTIVE', 'Bool', 'FLOAT64'],
  ['SIMULATION RATE', 'number', 'FLOAT64'],
  ['ABSOLUTE TIME', 'seconds', 'FLOAT64'],
  // Actual gear extension, used because GEAR HANDLE POSITION is not reliable in MSFS 2024.
  ['GEAR TOTAL PCT EXTENDED', 'percent', 'FLOAT64'],
  // Aircraft title, used to recognise payware and freeware add-ons.
  ['TITLE', null, 'STRING256'],
];

const TIME_MATCH_TOLERANCE_MS = 120000;

// Fixed bytes before TITLE. The data definition and the packet reader must agree
// on this size, so it is derived from the definition itself.
const DATA_FIXED_BYTES = SIM_VARIABLES.slice(0, -1).reduce((total, [, , type]) => total + (type === 'FLOAT64' ? 8 : 4), 0);

function errorMessage(error) {
  const message = typeof error?.message === 'string' && error.message.trim() ? error.message.trim() : String(error || '');
  return message.slice(0, 240) || 'Could not connect to SimConnect.';
}

const radToDeg = (rad) => (rad * 180) / Math.PI;

// TITLE and ATC MODEL are single string fields, each in its own data definition,
// so each read can meet a shorter packet. Read only the bytes that remain, and
// never let a bad string reject the rest of the aircraft sample.
function readAircraftString(data) {
  if (!data || typeof data !== 'object') return '';
  let remaining = 256;
  try {
    if (typeof data.remaining === 'function') {
      const value = data.remaining();
      if (Number.isFinite(value)) remaining = Math.max(0, Math.min(256, value));
    }
  } catch {
    remaining = 256;
  }
  if (remaining === 0) return '';
  try {
    let rawTitle = '';
    if (remaining >= 256 && typeof data.readString256 === 'function') rawTitle = data.readString256();
    else if (typeof data.readString === 'function') rawTitle = data.readString(remaining);
    else if (typeof data.readString256 === 'function') rawTitle = data.readString256();
    return typeof rawTitle === 'string' ? rawTitle.replace(/\0/g, '').trim().slice(0, 160) : '';
  } catch {
    return '';
  }
}

function simulatorClockUtcFromZulu(year, month, day, seconds) {
  if (![year, month, day, seconds].every(Number.isFinite)) return null;
  if (year < 2000 || year > 9999 || month < 1 || month > 12 || day < 1 || day > 31 || seconds < 0 || seconds >= 86400) return null;
  const date = new Date(Date.UTC(year, month - 1, day) + Math.round(seconds * 1000));
  if (date.getUTCFullYear() !== year || date.getUTCMonth() !== month - 1 || date.getUTCDate() !== day) return null;
  return date.toISOString();
}

function newTimeSync(flightId, simulatorTimeUtc) {
  return {
    flightId,
    simulatorTimeUtc,
    appliedAt: null,
    attempts: 0,
    error: null,
    simulatorClockUtc: null,
    clockCheckedAt: null,
    clockMatches: null,
  };
}

function sameToken(a, b) {
  const left = createHash('sha256').update(String(a)).digest();
  const right = createHash('sha256').update(String(b)).digest();
  return timingSafeEqual(left, right);
}

export class TelemetryManager {
  constructor({
    supported = process.platform === 'win32',
    openSimConnect = null,
    airports = loadedAirports,
    now = () => Date.now(),
    retryMs = DEFAULT_RETRY_MS,
    receipts = null,
    tokenTtlMs = FILING_TOKEN_TTL_MS,
    timeReadbackGraceMs = 5000,
  } = {}) {
    this.supported = supported;
    this.openSimConnect = openSimConnect;
    this.airports = airports || {};
    this.now = now;
    this.retryMs = retryMs;
    this.receipts = receipts;
    this.tokenTtlMs = tokenTtlMs;
    this.timeReadbackGraceMs = timeReadbackGraceMs;
    this.tracker = new FlightTracker({ airports: this.airports, now });
    this.phase = supported ? 'disconnected' : 'unsupported';
    this.connected = false;
    this.sim = null;
    this.simAircraftTitle = null;
    this.simAircraftAtcModel = null;
    this.atcModelReady = false;
    this.error = supported ? null : 'MSFS telemetry is available only on Windows, where Microsoft Flight Simulator runs.';
    this.lastConnectedAt = null;
    this.handle = null;
    this.started = false;
    this.stopped = false;
    this.timer = null;
    this.generation = 0;
    this.timeSync = null;
    this.simInFlight = null;
    this._simconnect = null;
  }

  start() {
    if (this.started) return;
    this.started = true;
    this.stopped = false;
    if (!this.supported) return;
    void this._connect();
  }

  stop() {
    this.stopped = true;
    this.generation += 1;
    if (this.timer) {
      clearTimeout(this.timer);
      this.timer = null;
    }
    try {
      this.handle?.close?.();
    } catch {
      // Ignore a closed socket.
    }
    this.handle = null;
    this.connected = false;
    this.sim = null;
    this.simAircraftTitle = null;
    this.simAircraftAtcModel = null;
    this.atcModelReady = false;
    this.simInFlight = null;
    this.phase = this.supported ? 'disconnected' : 'unsupported';
    this._simconnect = null;
  }

  arm({ flightId, origin, destination, startedAt, restart = false, simulatorTimeUtc = null, aircraftCode = null } = {}) {
    const expectedRatingId = ratingIdForAircraftCode(aircraftCode);
    if (!expectedRatingId) throw new Error('A valid aircraft type is required to arm telemetry.');
    let requestedTime = null;
    if (simulatorTimeUtc !== null && simulatorTimeUtc !== undefined && simulatorTimeUtc !== '') {
      const parsed = typeof simulatorTimeUtc === 'string' ? Date.parse(simulatorTimeUtc) : NaN;
      if (!Number.isFinite(parsed)) throw new Error('A valid simulator time is required.');
      requestedTime = new Date(parsed).toISOString();
    }
    const session = this.tracker.arm({ flightId, origin, destination, startedAt, restart, expectedRatingId });
    if (requestedTime) {
      const existing = this.timeSync;
      const sameRequest = existing && existing.flightId === session.flightId && existing.simulatorTimeUtc === requestedTime;
      if (!sameRequest || restart) {
        this.timeSync = newTimeSync(session.flightId, requestedTime);
      }
      if (this.connected) this._applyScheduledTime();
    } else if (this.timeSync && this.timeSync.flightId !== session.flightId) {
      this.timeSync = null;
    }
    // A periodic request sent while MSFS was on the menu can be lost. Re-send it
    // whenever a sector is armed so the first aircraft sample is requested again.
    if (this.connected) this._requestSimData();
    return { session, status: this.getStatus() };
  }

  cancel() {
    this.tracker.cancel();
    this.timeSync = null;
    return this.getStatus();
  }

  ack(sessionId) {
    const acked = this.tracker.ack(typeof sessionId === 'string' ? sessionId : '');
    if (acked) this.timeSync = null;
    return { acked, status: this.getStatus() };
  }

  /**
   * Exchange the one-time token of a completed tracked flight for a signed
   * verification record. The token, tracked flight details and landing metrics
   * must all match; any failed claim ends the session so the client can restart tracking.
   */
  claim(input = {}) {
    const sessionId = typeof input.sessionId === 'string' ? input.sessionId.trim() : '';
    const session = this.tracker.getSession();
    if (!sessionId || !session || session.id !== sessionId || session.state !== 'complete') {
      throw new Error('No completed flight is waiting for verification.');
    }
    if (!this.receipts) {
      throw new Error('Telemetry receipt signing is not configured on this server.');
    }

    const nowMs = this.now();
    const fail = (message) => {
      this.tracker.expireVerification(sessionId, message, nowMs);
      throw new Error(message);
    };

    if (!session.filingToken) {
      fail('The one-time verification token was already used or expired. Restart tracking for this sector.');
    }
    const issuedAt = session.tokenIssuedAt ? Date.parse(session.tokenIssuedAt) : NaN;
    if (!Number.isFinite(issuedAt)) {
      fail('The one-time verification token is not valid. Restart tracking for this sector.');
    }
    if (nowMs - issuedAt > this.tokenTtlMs) {
      fail('The one-time verification token expired. Restart tracking for this sector.');
    }
    const token = typeof input.token === 'string' ? input.token : '';
    if (!sameToken(token, session.filingToken)) {
      fail('The one-time verification token is not valid for this flight.');
    }

    const flightId = typeof input.flightId === 'string' ? input.flightId.trim() : '';
    if (!flightId || flightId !== session.flightId) {
      fail('Verification request does not match the tracked flight.');
    }
    const origin = typeof input.origin === 'string' ? input.origin.trim().toUpperCase() : '';
    const destination = typeof input.destination === 'string' ? input.destination.trim().toUpperCase() : '';
    if (origin !== session.origin || destination !== session.destination) {
      fail('Verification request does not match the tracked route.');
    }
    if (!session.metrics || !session.verification) {
      fail('The tracked flight has no landing metrics to verify.');
    }
    const metrics = input.metrics;
    if (
      !metrics ||
      typeof metrics !== 'object' ||
      !METRIC_KEYS.every((key) => typeof metrics[key] === 'number' && Number.isFinite(metrics[key]) && metrics[key] === session.metrics[key])
    ) {
      fail('Verification request landing metrics do not match the tracked flight.');
    }

    const logId = `log_${randomBytes(12).toString('hex')}`;
    const verification = {
      ...session.verification,
      flightId: session.flightId,
      logId,
      metrics: Object.fromEntries(METRIC_KEYS.map((key) => [key, session.metrics[key]])),
      issuedAt: new Date(issuedAt).toISOString(),
      claimedAt: new Date(nowMs).toISOString(),
    };
    verification.receipt = this.receipts.sign(verification);
    if (!this.tracker.consumeFilingToken(sessionId)) {
      throw new Error('The one-time verification token could not be used. Restart tracking for this sector.');
    }
    return {
      logId,
      claimedAt: verification.claimedAt,
      verification,
      status: this.getStatus(),
    };
  }

  getStatus() {
    return {
      supported: this.supported,
      platform: process.platform,
      phase: this.phase,
      connected: this.connected,
      sim: this.sim,
      simAircraftTitle: this.simAircraftTitle,
      simAircraftAtcModel: this.simAircraftAtcModel,
      error: this.error,
      lastSampleAt: this.tracker.lastSampleAt ? new Date(this.tracker.lastSampleAt).toISOString() : null,
      live: this.tracker.getLive(),
      session: this.tracker.getSession(),
      timeSync: this.timeSync ? { ...this.timeSync } : null,
    };
  }

  _applyScheduledTime({ force = false, resetClock = false } = {}) {
    const pending = this.timeSync;
    if (!pending || (pending.appliedAt && !force) || !this.connected || !this.handle) return;
    const session = this.tracker.getSession();
    if (!session || session.flightId !== pending.flightId || session.state === 'failed' || session.state === 'complete') return;
    try {
      const { SimConnectConstants, EventFlag } = this._simconnect || {};
      if (!SimConnectConstants || !EventFlag || typeof this.handle.transmitClientEvent !== 'function') {
        throw new Error('SimConnect time control is not available.');
      }
      const instant = new Date(pending.simulatorTimeUtc);
      const year = instant.getUTCFullYear();
      const dayOfYear = Math.floor((Date.UTC(year, instant.getUTCMonth(), instant.getUTCDate()) - Date.UTC(year, 0, 1)) / 86400000) + 1;
      const events = [
        [TIME_EVENT_IDS.ZULU_YEAR_SET, year],
        [TIME_EVENT_IDS.ZULU_DAY_SET, dayOfYear],
        [TIME_EVENT_IDS.ZULU_HOURS_SET, instant.getUTCHours()],
        [TIME_EVENT_IDS.ZULU_MINUTES_SET, instant.getUTCMinutes()],
      ];
      for (const [eventId, value] of events) {
        this.handle.transmitClientEvent(
          SimConnectConstants.OBJECT_ID_USER,
          eventId,
          value,
          EVENT_NOTIFICATION_GROUP,
          EventFlag.EVENT_FLAG_GROUPID_IS_PRIORITY,
        );
      }
      this.timeSync = {
        ...pending,
        appliedAt: new Date(this.now()).toISOString(),
        attempts: (pending.attempts ?? 0) + 1,
        error: null,
        ...(resetClock ? { simulatorClockUtc: null, clockCheckedAt: null, clockMatches: null } : {}),
      };
    } catch (error) {
      this.timeSync = { ...pending, error: errorMessage(error) };
    }
  }

  _recordSimulatorClock(clockUtc) {
    const pending = this.timeSync;
    if (!pending || !clockUtc) return;
    const nowMs = this.now();
    const clockMs = Date.parse(clockUtc);
    const targetMs = Date.parse(pending.simulatorTimeUtc);
    let clockMatches = pending.clockMatches;
    let retry = false;
    if (pending.appliedAt && clockMatches !== true) {
      if (Number.isFinite(clockMs) && Number.isFinite(targetMs) && Math.abs(clockMs - targetMs) <= TIME_MATCH_TOLERANCE_MS) {
        clockMatches = true;
      } else if (nowMs - Date.parse(pending.appliedAt) >= this.timeReadbackGraceMs) {
        clockMatches = false;
        retry = (pending.attempts ?? 0) < TIME_APPLY_MAX_ATTEMPTS;
      }
    }
    this.timeSync = {
      ...pending,
      simulatorClockUtc: clockUtc,
      clockCheckedAt: new Date(nowMs).toISOString(),
      clockMatches,
    };
    if (retry) this._applyScheduledTime({ force: true });
  }

  _requestSimData() {
    if (!this.connected || !this.handle) return;
    const { SimConnectConstants, SimConnectPeriod } = this._simconnect || {};
    if (!SimConnectConstants || !SimConnectPeriod) return;
    try {
      this.handle.requestDataOnSimObject(
        DATA_REQUEST_ID,
        DATA_DEFINITION_ID,
        SimConnectConstants.OBJECT_ID_USER,
        SimConnectPeriod.SIM_FRAME,
      );
    } catch (error) {
      this.error = `Telemetry data request failed: ${errorMessage(error)}`;
    }
    if (this.atcModelReady) {
      try {
        this.handle.requestDataOnSimObject(
          ATC_MODEL_REQUEST_ID,
          ATC_MODEL_DEFINITION_ID,
          SimConnectConstants.OBJECT_ID_USER,
          SimConnectPeriod.SIM_FRAME,
        );
      } catch (error) {
        this.atcModelReady = false;
        console.warn('TurnAround could not request the MSFS ATC model:', errorMessage(error));
      }
    }
  }

  _scheduleRetry() {
    if (this.stopped || this.timer || !this.supported) return;
    this.timer = setTimeout(() => {
      this.timer = null;
      void this._connect();
    }, this.retryMs);
    if (typeof this.timer.unref === 'function') this.timer.unref();
  }

  async _connect() {
    if (this.stopped) return;
    const generation = ++this.generation;
    this.phase = 'connecting';
    let session;
    let mod;
    try {
      mod = await import('node-simconnect');
      // KittyHawk works with MSFS 2020 and MSFS 2024. Fall back to FSX_SP2 only
      // when the library does not expose KittyHawk.
      session = this.openSimConnect
        ? await this.openSimConnect(mod)
        : await mod.open(APP_NAME, mod.Protocol?.KittyHawk ?? mod.Protocol?.FSX_SP2);
    } catch (error) {
      if (generation !== this.generation || this.stopped) return;
      this.phase = 'disconnected';
      this.connected = false;
      this.sim = null;
      this.error = errorMessage(error);
      this._scheduleRetry();
      return;
    }

    const handle = session?.handle;
    if (generation !== this.generation || this.stopped || !handle) {
      try {
        handle?.close?.();
      } catch {
        // Ignore.
      }
      return;
    }

    try {
      const { SimConnectDataType, SimConnectPeriod, SimConnectConstants, EventFlag } = mod;
      for (const [name, unit, type] of SIM_VARIABLES) {
        handle.addToDataDefinition(DATA_DEFINITION_ID, name, unit, SimConnectDataType[type]);
      }
      // ATC MODEL names the aircraft type for add-ons whose TITLE is a short code
      // (for example Fenix in MSFS 2024). Keep it separate from the main sample.
      try {
        handle.addToDataDefinition(ATC_MODEL_DEFINITION_ID, 'ATC MODEL', null, SimConnectDataType.STRING256);
        this.atcModelReady = true;
      } catch (error) {
        this.atcModelReady = false;
        console.warn('TurnAround could not add the MSFS ATC model:', errorMessage(error));
      }
      for (const [eventName, eventId] of Object.entries(TIME_EVENT_IDS)) {
        handle.mapClientEventToSimEvent(eventId, eventName);
      }
      if (typeof handle.subscribeToSystemEvent === 'function') {
        try {
          handle.subscribeToSystemEvent(SIM_SYSTEM_EVENT_ID, 'Sim');
        } catch (error) {
          console.warn('TurnAround could not subscribe to the MSFS flight state:', errorMessage(error));
        }
      }
      handle.requestDataOnSimObject(
        DATA_REQUEST_ID,
        DATA_DEFINITION_ID,
        SimConnectConstants.OBJECT_ID_USER,
        SimConnectPeriod.SIM_FRAME,
      );
      if (this.atcModelReady) {
        try {
          handle.requestDataOnSimObject(
            ATC_MODEL_REQUEST_ID,
            ATC_MODEL_DEFINITION_ID,
            SimConnectConstants.OBJECT_ID_USER,
            SimConnectPeriod.SIM_FRAME,
          );
        } catch (error) {
          this.atcModelReady = false;
          console.warn('TurnAround could not request the MSFS ATC model:', errorMessage(error));
        }
      }
    } catch (error) {
      try {
        handle.close?.();
      } catch {
        // Ignore.
      }
      if (generation !== this.generation || this.stopped) return;
      this.phase = 'disconnected';
      this.connected = false;
      this.sim = null;
      this.error = `SimConnect setup failed: ${errorMessage(error)}`;
      this._scheduleRetry();
      return;
    }

    this.handle = handle;
    this.connected = true;
    this.phase = 'connected';
    this.simAircraftTitle = null;
    this.simAircraftAtcModel = null;
    this.sim = session.recvOpen?.applicationName || 'Microsoft Flight Simulator';
    this.error = null;
    this.lastConnectedAt = new Date(this.now()).toISOString();
    this._simconnect = {
      SimConnectConstants: mod.SimConnectConstants,
      EventFlag: mod.EventFlag,
      SimConnectPeriod: mod.SimConnectPeriod,
    };
    console.log(`TurnAround telemetry connected to ${this.sim}.`);
    this._applyScheduledTime();

    const drop = (message) => {
      if (generation !== this.generation || this.handle !== handle) return;
      this.handle = null;
      this.connected = false;
      this.sim = null;
      this.simAircraftTitle = null;
      this.simAircraftAtcModel = null;
      this.phase = 'disconnected';
      this.error = message;
      this._simconnect = null;
      this.tracker.noteLinkLost();
      try {
        handle.close?.();
      } catch {
        // Ignore.
      }
      this._scheduleRetry();
    };

    handle.on('simObjectData', (recv) => {
      if (recv.requestID === ATC_MODEL_REQUEST_ID) {
        const atcModel = readAircraftString(recv.data);
        if (atcModel) this.simAircraftAtcModel = atcModel;
        return;
      }
      if (recv.requestID !== DATA_REQUEST_ID) return;
      try {
        const data = recv.data;
        const lat = data.readFloat64();
        const lon = data.readFloat64();
        const aglFt = data.readFloat64();
        const iasKt = data.readFloat64();
        const gsKt = data.readFloat64();
        const vsFpm = data.readFloat64();
        const heading = data.readFloat64();
        const onGround = data.readInt32() !== 0;
        const tdNormalVelocityFps = data.readFloat64();
        const tdLatRad = data.readFloat64();
        const tdLonRad = data.readFloat64();
        const tdHeading = data.readFloat64();
        const bankDeg = data.readFloat64();
        const gForce = data.readFloat64();
        const flapsPercent = data.readFloat64();
        const spoilersPercent = data.readFloat64();
        const gearHandleDown = data.readInt32() !== 0;
        const landingLights = data.readInt32() !== 0;
        const taxiLights = data.readInt32() !== 0;
        const strobeLights = data.readInt32() !== 0;
        const beaconLights = data.readInt32() !== 0;
        const navLights = data.readInt32() !== 0;
        const windDirection = data.readFloat64();
        const windSpeedKt = data.readFloat64();
        const zuluYear = data.readInt32();
        const zuluMonth = data.readInt32();
        const zuluDay = data.readInt32();
        const zuluSeconds = data.readFloat64();
        const pitchRawDeg = data.readFloat64();
        const velocityXFps = data.readFloat64();
        const velocityZFps = data.readFloat64();
        const accelYFps2 = data.readFloat64();
        const weightKg = data.readFloat64();
        const flapsIndex = data.readFloat64();
        const flapsPositions = data.readFloat64();
        const slewRaw = data.readFloat64();
        const simRate = data.readFloat64();
        const absoluteTime = data.readFloat64();
        const gearExtPct = data.readFloat64();
        // On the ground the gear is always down. In flight use the measured gear
        // extension, and fall back to the handle only when the simulator gives no value.
        const gearDown = onGround || (Number.isFinite(gearExtPct) ? gearExtPct >= 90 : gearHandleDown);
        // MSFS can return fewer than 256 bytes for TITLE. Read the bytes that
        // remain so a short title does not reject the whole aircraft sample.
        const simAircraftTitle = readAircraftString(data);
        if (simAircraftTitle) this.simAircraftTitle = simAircraftTitle;
        this._recordSimulatorClock(simulatorClockUtcFromZulu(zuluYear, zuluMonth, zuluDay, zuluSeconds));
        this.tracker.sample({
          t: this.now(),
          lat,
          lon,
          aglFt,
          iasKt,
          gsKt,
          vsFpm,
          heading,
          onGround,
          tdNormalVelocityFps,
          tdLatDeg: Number.isFinite(tdLatRad) ? radToDeg(tdLatRad) : null,
          tdLonDeg: Number.isFinite(tdLonRad) ? radToDeg(tdLonRad) : null,
          tdHeading: Number.isFinite(tdHeading) ? tdHeading : null,
          bankDeg,
          pitchDeg: Number.isFinite(pitchRawDeg) ? -pitchRawDeg : 0,
          velocityXFps: Number.isFinite(velocityXFps) ? velocityXFps : 0,
          velocityZFps: Number.isFinite(velocityZFps) ? velocityZFps : 0,
          accelYFps2: Number.isFinite(accelYFps2) ? accelYFps2 : 0,
          weightKg: Number.isFinite(weightKg) ? weightKg : null,
          flapsIndex: Number.isFinite(flapsIndex) ? flapsIndex : null,
          flapsPositions: Number.isFinite(flapsPositions) ? flapsPositions : null,
          slew: Number.isFinite(slewRaw) ? slewRaw !== 0 : false,
          simRate: Number.isFinite(simRate) && simRate > 0 ? simRate : 1,
          simTime: Number.isFinite(absoluteTime) ? absoluteTime : null,
          gForce,
          flapsPercent,
          spoilersPercent,
          gearDown,
          landingLights,
          taxiLights,
          strobeLights,
          beaconLights,
          navLights,
          windDirection: Number.isFinite(windDirection) ? windDirection : null,
          windSpeedKt: Number.isFinite(windSpeedKt) ? windSpeedKt : null,
          aircraftTitle: simAircraftTitle || null,
          aircraftAtcModel: this.simAircraftAtcModel || null,
        });
        this.error = null;
      } catch (error) {
        const shortPacket = error instanceof RangeError && /Illegal offset/i.test(error.message || '');
        this.error = shortPacket
          ? `Telemetry data could not be read: the aircraft data packet was shorter than the expected ${DATA_FIXED_BYTES} bytes.`
          : `Telemetry data could not be read: ${errorMessage(error)}`;
      }
    });

    // Time events are ignored while MSFS is on the menu or still loading. When the
    // cockpit becomes active, apply the planned departure again.
    handle.on('event', (recv) => {
      if (generation !== this.generation || this.handle !== handle) return;
      if (recv?.clientEventId !== SIM_SYSTEM_EVENT_ID) return;
      const inFlight = Number(recv.data) === 1;
      const enteredFlight = inFlight && this.simInFlight !== true;
      this.simInFlight = inFlight;
      if (!enteredFlight) return;
      // The first request may have been sent before the aircraft loaded. Request
      // the user aircraft data again as soon as the cockpit becomes active.
      this._requestSimData();
      if (this.timeSync) this._applyScheduledTime({ force: true, resetClock: true });
    });
    handle.on('quit', () => drop('MSFS closed. Start MSFS again to resume telemetry.'));
    handle.on('close', () => drop('The connection to MSFS closed. Waiting for MSFS to return.'));
    handle.on('error', (error) => {
      this.error = errorMessage(error);
    });
    handle.on('exception', (recv) => {
      const detail = recv?.exceptionName || `code ${recv?.exception ?? 'unknown'}`;
      this.error = `MSFS reported a SimConnect error: ${detail}.`;
      console.warn('TurnAround telemetry SimConnect exception:', recv?.exception ?? recv);
    });
  }
}

export default TelemetryManager;
