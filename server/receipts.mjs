// Server-issued proof for verified telemetry PIREPs. A completed tracked flight
// is claimed with its one-time token; the server then signs the verification
// record with a secret kept next to the career file. Browser saves without a
// valid signature are rejected when the career file is stored.
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import { validateRealismSummary } from './realism.mjs';

const SECRET_FILE = 'telemetry-secret.key';
const RECEIPT_VERSION = 2;
export const LEGACY_RECEIPT_VERSION = 1;

export const RUNWAY_KEYS = ['airport', 'icao', 'ident', 'heading', 'lengthFt'];
export const METRIC_KEYS = ['fpm', 'speed', 'centerlineFt', 'rollFt', 'touchdownZoneFt', 'bounces'];

const STRING_KEYS = [
  'sessionId',
  'flightId',
  'logId',
  'armedAt',
  'startedAt',
  'takeoffAt',
  'touchdownAt',
  'rolloutAt',
  'origin',
  'destination',
  'originIcao',
  'destinationIcao',
  'issuedAt',
  'claimedAt',
];

const NUMBER_KEYS = [
  'pathNm',
  'directNm',
  'flightMinutes',
  'maxAglFt',
  'goArounds',
  'linkLosses',
  'touchdownLat',
  'touchdownLon',
];

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function isFiniteNumber(value) {
  return typeof value === 'number' && Number.isFinite(value);
}

/** Read the payload version of a stored receipt without checking its signature. */
export function receiptPayloadVersion(receipt) {
  try {
    if (typeof receipt !== 'string') return null;
    const parts = receipt.split('.');
    if (parts.length !== 2) return null;
    const parsed = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
    return parsed && typeof parsed === 'object' ? parsed.v ?? null : null;
  } catch {
    return null;
  }
}

/**
 * Build the exact, fixed-order payload that the receipt signs. Throws when a field is missing or malformed.
 * Version 1 (legacy) keeps the old fields so saves created before aircraft checks still verify.
 * Version 2 adds the MSFS aircraft title and its matched type rating.
 */
export function canonicalReceiptPayload(telemetry, { legacy = false } = {}) {
  if (!telemetry || typeof telemetry !== 'object') {
    throw new Error('Telemetry verification is missing.');
  }
  if (telemetry.verified !== true || telemetry.source !== 'simconnect') {
    throw new Error('Telemetry verification is not a SimConnect verification.');
  }
  for (const key of STRING_KEYS) {
    if (!isNonEmptyString(telemetry[key])) {
      throw new Error(`Telemetry verification is missing ${key}.`);
    }
  }
  for (const key of NUMBER_KEYS) {
    if (!isFiniteNumber(telemetry[key])) {
      throw new Error(`Telemetry verification has an invalid ${key}.`);
    }
  }
  if (!legacy) {
    for (const key of ['aircraftTitle', 'aircraftRatingId']) {
      if (!isNonEmptyString(telemetry[key])) {
        throw new Error(`Telemetry verification is missing ${key}.`);
      }
    }
    if (telemetry.aircraftTitle.length > 160) {
      throw new Error('Telemetry verification aircraftTitle is too long.');
    }
  }
  const runway = telemetry.runway;
  if (!runway || typeof runway !== 'object') {
    throw new Error('Telemetry verification is missing the runway.');
  }
  if (!isNonEmptyString(runway.airport) || !isNonEmptyString(runway.icao) || !isNonEmptyString(runway.ident)) {
    throw new Error('Telemetry verification runway is incomplete.');
  }
  if (!isFiniteNumber(runway.heading) || !isFiniteNumber(runway.lengthFt)) {
    throw new Error('Telemetry verification runway is invalid.');
  }
  const metrics = telemetry.metrics;
  if (!metrics || typeof metrics !== 'object' || !METRIC_KEYS.every((key) => isFiniteNumber(metrics[key]))) {
    throw new Error('Telemetry verification metrics are incomplete.');
  }
  let wind = null;
  if (telemetry.wind !== undefined && telemetry.wind !== null) {
    const raw = telemetry.wind;
    if (
      typeof raw !== 'object' ||
      Array.isArray(raw) ||
      !isFiniteNumber(raw.direction) ||
      raw.direction < 0 ||
      raw.direction > 360 ||
      !isFiniteNumber(raw.speedKt) ||
      raw.speedKt < 0 ||
      raw.speedKt > 200 ||
      (raw.gustKt !== undefined && raw.gustKt !== null && (!isFiniteNumber(raw.gustKt) || raw.gustKt < 0 || raw.gustKt > 250))
    ) {
      throw new Error('Telemetry verification wind data is invalid.');
    }
    wind = {
      direction: raw.direction,
      speedKt: raw.speedKt,
      gustKt: raw.gustKt ?? null,
    };
  }
  let approach = null;
  if (telemetry.approach !== undefined && telemetry.approach !== null) {
    const raw = telemetry.approach;
    if (
      typeof raw !== 'object' ||
      Array.isArray(raw) ||
      typeof raw.stable !== 'boolean' ||
      typeof raw.gearDown !== 'boolean' ||
      typeof raw.landingLights !== 'boolean' ||
      !isFiniteNumber(raw.flapsPercent) ||
      !isFiniteNumber(raw.spoilersPercent) ||
      !isFiniteNumber(raw.maxBankDeg) ||
      !isFiniteNumber(raw.maxG)
    ) {
      throw new Error('Telemetry verification approach data is invalid.');
    }
    approach = {
      stable: raw.stable,
      gearDown: raw.gearDown,
      flapsPercent: raw.flapsPercent,
      spoilersPercent: raw.spoilersPercent,
      landingLights: raw.landingLights,
      maxBankDeg: raw.maxBankDeg,
      maxG: raw.maxG,
    };
  }

  let landingData = null;
  if (telemetry.landingData !== undefined && telemetry.landingData !== null) {
    const raw = telemetry.landingData;
    if (
      typeof raw !== 'object' ||
      Array.isArray(raw) ||
      !isFiniteNumber(raw.peakG) ||
      raw.peakG < 0 ||
      raw.peakG > 20 ||
      (raw.rateSource !== 'touchdown' && raw.rateSource !== 'vs') ||
      !Array.isArray(raw.contacts) ||
      raw.contacts.length < 1 ||
      raw.contacts.length > 8
    ) {
      throw new Error('Telemetry verification landingData is invalid.');
    }
    const contacts = raw.contacts.map((contact) => {
      if (!contact || typeof contact !== 'object' || Array.isArray(contact)) {
        throw new Error('Telemetry verification landing contact is invalid.');
      }
      const finiteOrNull = (value) => value === null || isFiniteNumber(value);
      const bounded = (value, min, max) => isFiniteNumber(value) && value >= min && value <= max;
      if (
        !bounded(contact.tS, 0, 60) ||
        !(contact.airBeforeS === null || bounded(contact.airBeforeS, 0, 60)) ||
        !bounded(contact.rateFpm, 0, 6000) ||
        (contact.rateSource !== 'touchdown' && contact.rateSource !== 'vs') ||
        !bounded(contact.g, 0, 20) ||
        !bounded(contact.accelYFps2, -1000, 1000) ||
        !bounded(contact.pitchDeg, -90, 90) ||
        !bounded(contact.bankDeg, -180, 180) ||
        !bounded(contact.crabDeg, -180, 180) ||
        !bounded(contact.iasKt, 0, 500) ||
        !bounded(contact.gsKt, 0, 700) ||
        !bounded(contact.headwindKt, -200, 200) ||
        !bounded(contact.crosswindKt, -200, 200) ||
        !finiteOrNull(contact.pastThresholdFt) ||
        !finiteOrNull(contact.centrelineOffsetFt) ||
        (contact.pastThresholdFt !== null && Math.abs(contact.pastThresholdFt) > 100000) ||
        (contact.centrelineOffsetFt !== null && Math.abs(contact.centrelineOffsetFt) > 1000)
      ) {
        throw new Error('Telemetry verification landing contact is invalid.');
      }
      return {
        tS: contact.tS,
        airBeforeS: contact.airBeforeS,
        rateFpm: contact.rateFpm,
        rateSource: contact.rateSource,
        g: contact.g,
        accelYFps2: contact.accelYFps2,
        pitchDeg: contact.pitchDeg,
        bankDeg: contact.bankDeg,
        crabDeg: contact.crabDeg,
        iasKt: contact.iasKt,
        gsKt: contact.gsKt,
        headwindKt: contact.headwindKt,
        crosswindKt: contact.crosswindKt,
        pastThresholdFt: contact.pastThresholdFt,
        centrelineOffsetFt: contact.centrelineOffsetFt,
      };
    });
    landingData = { peakG: raw.peakG, rateSource: raw.rateSource, contacts };
  }

  let joinedInFlight = false;
  if (telemetry.joinedInFlight !== undefined && telemetry.joinedInFlight !== null) {
    if (typeof telemetry.joinedInFlight !== 'boolean') {
      throw new Error('Telemetry verification joinedInFlight is invalid.');
    }
    joinedInFlight = telemetry.joinedInFlight;
  }

  let maxSimRate = null;
  if (telemetry.maxSimRate !== undefined && telemetry.maxSimRate !== null) {
    if (!isFiniteNumber(telemetry.maxSimRate) || telemetry.maxSimRate < 1 || telemetry.maxSimRate > 16) {
      throw new Error('Telemetry verification maxSimRate is invalid.');
    }
    maxSimRate = telemetry.maxSimRate;
  }

  let realism = null;
  if (telemetry.realism !== undefined && telemetry.realism !== null) {
    try {
      realism = validateRealismSummary(telemetry.realism);
    } catch (error) {
      throw new Error(`Telemetry verification realism data is invalid: ${error.message}`);
    }
  }

  return {
    v: legacy ? LEGACY_RECEIPT_VERSION : RECEIPT_VERSION,
    logId: telemetry.logId,
    verification: {
      verified: true,
      source: 'simconnect',
      sessionId: telemetry.sessionId,
      flightId: telemetry.flightId,
      logId: telemetry.logId,
      armedAt: telemetry.armedAt,
      startedAt: telemetry.startedAt,
      takeoffAt: telemetry.takeoffAt,
      touchdownAt: telemetry.touchdownAt,
      rolloutAt: telemetry.rolloutAt,
      origin: telemetry.origin,
      destination: telemetry.destination,
      originIcao: telemetry.originIcao,
      destinationIcao: telemetry.destinationIcao,
      ...(legacy
        ? {}
        : {
            aircraftTitle: telemetry.aircraftTitle.trim(),
            aircraftRatingId: telemetry.aircraftRatingId.trim(),
          }),
      ...(joinedInFlight ? { joinedInFlight: true } : {}),
      ...(maxSimRate !== null ? { maxSimRate } : {}),
      runway: {
        airport: runway.airport,
        icao: runway.icao,
        ident: runway.ident,
        heading: runway.heading,
        lengthFt: runway.lengthFt,
      },
      metrics: Object.fromEntries(METRIC_KEYS.map((key) => [key, metrics[key]])),
      ...(approach ? { approach } : {}),
      ...(wind ? { wind } : {}),
      ...(realism ? { realism } : {}),
      ...(landingData ? { landingData } : {}),
      pathNm: telemetry.pathNm,
      directNm: telemetry.directNm,
      flightMinutes: telemetry.flightMinutes,
      maxAglFt: telemetry.maxAglFt,
      goArounds: telemetry.goArounds,
      linkLosses: telemetry.linkLosses,
      touchdownLat: telemetry.touchdownLat,
      touchdownLon: telemetry.touchdownLon,
      issuedAt: telemetry.issuedAt,
      claimedAt: telemetry.claimedAt,
    },
  };
}

export class ReceiptAuthority {
  constructor({ dataDir = null, secret = null } = {}) {
    this.dataDir = dataDir ? path.resolve(dataDir) : null;
    this.secret = secret === null || secret === undefined ? null : Buffer.isBuffer(secret) ? secret : Buffer.from(String(secret), 'utf8');
  }

  get secretFile() {
    if (!this.dataDir) throw new Error('A data folder is needed to store the telemetry signing key.');
    return path.join(this.dataDir, SECRET_FILE);
  }

  /** Load the signing key. Verification never creates a key. */
  _loadSecret(create) {
    if (this.secret) return this.secret;
    const file = this.secretFile;
    try {
      const text = fs.readFileSync(file, 'utf8').trim();
      if (!/^[0-9a-f]{64}$/i.test(text)) {
        throw new Error('The telemetry signing key file is damaged.');
      }
      this.secret = Buffer.from(text, 'hex');
      return this.secret;
    } catch (error) {
      if (error?.code !== 'ENOENT') {
        if (create) throw error;
        return null;
      }
    }
    if (!create) return null;
    return this._writeSecretFile(crypto.randomBytes(32));
  }

  _writeSecretFile(secret) {
    fs.mkdirSync(this.dataDir, { recursive: true });
    const file = this.secretFile;
    const temp = `${file}.tmp-${process.pid}-${Date.now()}`;
    fs.writeFileSync(temp, `${secret.toString('hex')}\n`, { mode: 0o600 });
    try {
      fs.chmodSync(temp, 0o600);
    } catch {
      // Windows does not use POSIX file modes; the data folder is per-user.
    }
    fs.renameSync(temp, file);
    this.secret = secret;
    return secret;
  }

  /** Current signing key as hex, for a portable career backup. Creates a key when none exists yet. */
  exportKeyHex() {
    return this._loadSecret(true).toString('hex');
  }

  /** Read the key file without creating or changing it. Returns null when no key exists. */
  snapshotKeyHex() {
    try {
      const text = fs.readFileSync(this.secretFile, 'utf8').trim();
      return /^[0-9a-f]{64}$/i.test(text) ? text.toLowerCase() : null;
    } catch (error) {
      if (error?.code === 'ENOENT') return null;
      throw error;
    }
  }

  /** Install a signing key from a validated career backup so old verified PIREPs verify on this PC. */
  installKeyHex(hex) {
    if (typeof hex !== 'string' || !/^[0-9a-f]{64}$/i.test(hex)) {
      throw new Error('Telemetry signing key is invalid.');
    }
    const secret = Buffer.from(hex.toLowerCase(), 'hex');
    if (!this.dataDir) return secret;
    this._writeSecretFile(secret);
    return secret;
  }

  /** Put the previous signing key back after a failed import. */
  restoreKeyHex(hex) {
    if (hex === null || hex === undefined) {
      if (this.dataDir) fs.rmSync(this.secretFile, { force: true });
      this.secret = null;
      return;
    }
    this.installKeyHex(hex);
  }

  /** Sign a verification record (without its receipt field). Returns receipt = payload.signature. */
  sign(telemetry) {
    const secret = this._loadSecret(true);
    const payload = canonicalReceiptPayload(telemetry);
    const encoded = Buffer.from(JSON.stringify(payload), 'utf8').toString('base64url');
    const signature = crypto.createHmac('sha256', secret).update(encoded).digest('base64url');
    return `${encoded}.${signature}`;
  }

  /** Check the receipt stored on a verification record. Returns true only for an unedited record signed by this data folder. */
  verify(telemetry) {
    try {
      const receipt = telemetry?.receipt;
      if (typeof receipt !== 'string') return false;
      const parts = receipt.split('.');
      if (parts.length !== 2 || !/^[A-Za-z0-9_-]+$/.test(parts[0]) || !/^[A-Za-z0-9_-]+$/.test(parts[1])) return false;
      const secret = this._loadSecret(false);
      if (!secret) return false;
      const expected = crypto.createHmac('sha256', secret).update(parts[0]).digest();
      const supplied = Buffer.from(parts[1], 'base64url');
      if (supplied.length !== expected.length || !crypto.timingSafeEqual(expected, supplied)) return false;
      const parsed = JSON.parse(Buffer.from(parts[0], 'base64url').toString('utf8'));
      const version = parsed && typeof parsed === 'object' ? parsed.v : null;
      if (version !== RECEIPT_VERSION && version !== LEGACY_RECEIPT_VERSION) return false;
      return isDeepStrictEqual(parsed, canonicalReceiptPayload(telemetry, { legacy: version === LEGACY_RECEIPT_VERSION }));
    } catch {
      return false;
    }
  }
}

export default ReceiptAuthority;
