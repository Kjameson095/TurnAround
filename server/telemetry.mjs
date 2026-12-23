// SimConnect connection manager. It talks to a local MSFS 2020/2024 through
// node-simconnect (no SDK or add-on needed) and feeds samples into FlightTracker.
// On non-Windows systems it stays unsupported and never attempts a connection.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { FlightTracker } from './flight-tracker.mjs';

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
const DEFAULT_RETRY_MS = 5000;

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
];

function errorMessage(error) {
  const message = typeof error?.message === 'string' && error.message.trim() ? error.message.trim() : String(error || '');
  return message.slice(0, 240) || 'Could not connect to SimConnect.';
}

const radToDeg = (rad) => (rad * 180) / Math.PI;

export class TelemetryManager {
  constructor({
    supported = process.platform === 'win32',
    openSimConnect = null,
    airports = loadedAirports,
    now = () => Date.now(),
    retryMs = DEFAULT_RETRY_MS,
  } = {}) {
    this.supported = supported;
    this.openSimConnect = openSimConnect;
    this.airports = airports || {};
    this.now = now;
    this.retryMs = retryMs;
    this.tracker = new FlightTracker({ airports: this.airports, now });
    this.phase = supported ? 'disconnected' : 'unsupported';
    this.connected = false;
    this.sim = null;
    this.error = supported ? null : 'MSFS telemetry is available only on Windows, where Microsoft Flight Simulator runs.';
    this.lastConnectedAt = null;
    this.handle = null;
    this.started = false;
    this.stopped = false;
    this.timer = null;
    this.generation = 0;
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
    this.phase = this.supported ? 'disconnected' : 'unsupported';
  }

  arm({ flightId, origin, destination, startedAt, restart = false } = {}) {
    const session = this.tracker.arm({ flightId, origin, destination, startedAt, restart });
    return { session, status: this.getStatus() };
  }

  cancel() {
    this.tracker.cancel();
    return this.getStatus();
  }

  ack(sessionId) {
    const acked = this.tracker.ack(typeof sessionId === 'string' ? sessionId : '');
    return { acked, status: this.getStatus() };
  }

  getStatus() {
    return {
      supported: this.supported,
      platform: process.platform,
      phase: this.phase,
      connected: this.connected,
      sim: this.sim,
      error: this.error,
      lastSampleAt: this.tracker.lastSampleAt ? new Date(this.tracker.lastSampleAt).toISOString() : null,
      live: this.tracker.getLive(),
      session: this.tracker.getSession(),
    };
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
      session = this.openSimConnect
        ? await this.openSimConnect(mod)
        : await mod.open(APP_NAME, mod.Protocol.FSX_SP2);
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
      const { SimConnectDataType, SimConnectPeriod, SimConnectConstants } = mod;
      for (const [name, unit, type] of SIM_VARIABLES) {
        handle.addToDataDefinition(DATA_DEFINITION_ID, name, unit, SimConnectDataType[type]);
      }
      handle.requestDataOnSimObject(
        DATA_REQUEST_ID,
        DATA_DEFINITION_ID,
        SimConnectConstants.OBJECT_ID_USER,
        SimConnectPeriod.SECOND,
      );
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
      this.error = `SimConnect data request failed: ${errorMessage(error)}`;
      this._scheduleRetry();
      return;
    }

    this.handle = handle;
    this.connected = true;
    this.phase = 'connected';
    this.sim = session.recvOpen?.applicationName || 'Microsoft Flight Simulator';
    this.error = null;
    this.lastConnectedAt = new Date(this.now()).toISOString();
    console.log(`TurnAround telemetry connected to ${this.sim}.`);

    const drop = (message) => {
      if (generation !== this.generation || this.handle !== handle) return;
      this.handle = null;
      this.connected = false;
      this.sim = null;
      this.phase = 'disconnected';
      this.error = message;
      this.tracker.noteLinkLost();
      try {
        handle.close?.();
      } catch {
        // Ignore.
      }
      this._scheduleRetry();
    };

    handle.on('simObjectData', (recv) => {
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
        });
      } catch (error) {
        this.error = `Telemetry data could not be read: ${errorMessage(error)}`;
      }
    });

    handle.on('quit', () => drop('MSFS closed. Start MSFS again to resume telemetry.'));
    handle.on('close', () => drop('The connection to MSFS closed. Waiting for MSFS to return.'));
    handle.on('error', (error) => {
      this.error = errorMessage(error);
    });
    handle.on('exception', (recv) => {
      console.warn('TurnAround telemetry SimConnect exception:', recv?.exception ?? recv);
    });
  }
}

export default TelemetryManager;
