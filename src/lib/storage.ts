import type { CareerBackupFile, CareerState, IntegrationSettings, WeatherSourceId } from '../types';
import { isCurrencyCode, isLocaleCode } from './locale';

const CAREER_KEY = 'turnaround.career.v1';
const SETTINGS_KEY = 'turnaround.settings.v1';

export const DEFAULT_SETTINGS: IntegrationSettings = {
  simbriefUserId: '',
  currency: 'USD',
  locale: 'en-US',
  defaultWeatherSource: 'auto',
  preferredDepartureTime: '14:00',
  reservationReminderMinutes: 30,
  reservationReminderNotify: false,
  sayIntentionsApiKey: '',
  sayIntentionsDevKey: '',
  ivaoApiKey: '',
};

const WEATHER_SOURCES: WeatherSourceId[] = ['auto', 'sayintentions', 'beyondatc', 'vatsim', 'ivao'];
export const REMINDER_MINUTES_OPTIONS = [0, 15, 30, 60];
const LOCAL_TIME_PATTERN = /^([01]\d|2[0-3]):[0-5]\d$/;

function storageAvailable(): boolean {
  try {
    const key = '__turnaround_test__';
    window.localStorage.setItem(key, '1');
    window.localStorage.removeItem(key);
    return true;
  } catch {
    return false;
  }
}

function isCareerShape(value: unknown): value is CareerState {
  if (!value || typeof value !== 'object' || Array.isArray(value)) return false;
  const parsed = value as Partial<CareerState>;
  return (
    parsed.version === 1 &&
    Boolean(parsed.pilot) &&
    typeof parsed.pilot?.name === 'string' &&
    Array.isArray(parsed.pilot?.ratingIds) &&
    Array.isArray(parsed.log) &&
    Array.isArray(parsed.ledger)
  );
}

export function loadCareer(): CareerState | null {
  if (!storageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(CAREER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CareerState;
    if (!isCareerShape(parsed)) return null;
    if (parsed.activeFlight === undefined) parsed.activeFlight = null;
    return parsed;
  } catch {
    return null;
  }
}

export function saveCareer(state: CareerState | null): void {
  try {
    if (!state) window.localStorage.removeItem(CAREER_KEY);
    else window.localStorage.setItem(CAREER_KEY, JSON.stringify(state));
  } catch {
    // Storage may be full or blocked; the in-memory session still works.
  }
}

export function clearCareerStorage(): void {
  try {
    window.localStorage.removeItem(CAREER_KEY);
  } catch {
    // Ignore.
  }
}

export function loadSettings(): IntegrationSettings {
  if (!storageAvailable()) return { ...DEFAULT_SETTINGS };
  try {
    const raw = window.localStorage.getItem(SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_SETTINGS };
    const parsed = JSON.parse(raw) as Partial<IntegrationSettings>;
    return {
      simbriefUserId: typeof parsed.simbriefUserId === 'string' ? parsed.simbriefUserId : '',
      currency: isCurrencyCode(parsed.currency) ? parsed.currency : DEFAULT_SETTINGS.currency,
      locale: isLocaleCode(parsed.locale) ? parsed.locale : DEFAULT_SETTINGS.locale,
      defaultWeatherSource: WEATHER_SOURCES.includes(parsed.defaultWeatherSource as WeatherSourceId)
        ? (parsed.defaultWeatherSource as WeatherSourceId)
        : 'auto',
      preferredDepartureTime:
        typeof parsed.preferredDepartureTime === 'string' && LOCAL_TIME_PATTERN.test(parsed.preferredDepartureTime)
          ? parsed.preferredDepartureTime
          : DEFAULT_SETTINGS.preferredDepartureTime,
      reservationReminderMinutes:
        typeof parsed.reservationReminderMinutes === 'number' && REMINDER_MINUTES_OPTIONS.includes(parsed.reservationReminderMinutes)
          ? parsed.reservationReminderMinutes
          : DEFAULT_SETTINGS.reservationReminderMinutes,
      reservationReminderNotify: parsed.reservationReminderNotify === true,
      sayIntentionsApiKey: typeof parsed.sayIntentionsApiKey === 'string' ? parsed.sayIntentionsApiKey : '',
      sayIntentionsDevKey: typeof parsed.sayIntentionsDevKey === 'string' ? parsed.sayIntentionsDevKey : '',
      ivaoApiKey: typeof parsed.ivaoApiKey === 'string' ? parsed.ivaoApiKey : '',
    };
  } catch {
    return { ...DEFAULT_SETTINGS };
  }
}

export function saveSettings(settings: IntegrationSettings): void {
  try {
    window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignore storage failures.
  }
}

/** Parse and check a career backup file before it is sent to the local server. */
export function parseCareerBackup(text: string): CareerBackupFile {
  let parsed: unknown;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error('That file is not valid JSON.');
  }
  if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
    throw new Error('That file is not a TurnAround career backup.');
  }
  const raw = parsed as Record<string, unknown>;
  if (raw.app !== 'TurnAround' || raw.kind !== 'career-backup') {
    throw new Error('That file is not a TurnAround career backup.');
  }
  if (raw.version !== 1) {
    throw new Error('This career backup version is not supported.');
  }
  if (!isCareerShape(raw.career)) {
    throw new Error('The backup does not contain a complete career.');
  }
  if (
    raw.telemetryKey !== undefined &&
    (typeof raw.telemetryKey !== 'string' || !/^[0-9a-f]{64}$/i.test(raw.telemetryKey))
  ) {
    throw new Error('The backup has a damaged telemetry signing key.');
  }
  if (raw.settings !== undefined && (typeof raw.settings !== 'object' || raw.settings === null || Array.isArray(raw.settings))) {
    throw new Error('The backup settings are invalid.');
  }
  const settings = raw.settings as CareerBackupFile['settings'];
  return {
    app: 'TurnAround',
    kind: 'career-backup',
    version: 1,
    exportedAt: typeof raw.exportedAt === 'string' ? raw.exportedAt : '',
    ...(typeof raw.telemetryKey === 'string' ? { telemetryKey: raw.telemetryKey.toLowerCase() } : {}),
    career: raw.career,
    ...(settings
      ? {
          settings: {
            ...(typeof settings.simbriefUserId === 'string' ? { simbriefUserId: settings.simbriefUserId } : {}),
            ...(isCurrencyCode(settings.currency) ? { currency: settings.currency } : {}),
            ...(isLocaleCode(settings.locale) ? { locale: settings.locale } : {}),
            ...(WEATHER_SOURCES.includes(settings.defaultWeatherSource as WeatherSourceId)
              ? { defaultWeatherSource: settings.defaultWeatherSource }
              : {}),
            ...(typeof settings.preferredDepartureTime === 'string' && LOCAL_TIME_PATTERN.test(settings.preferredDepartureTime)
              ? { preferredDepartureTime: settings.preferredDepartureTime }
              : {}),
            ...(typeof settings.reservationReminderMinutes === 'number' &&
            REMINDER_MINUTES_OPTIONS.includes(settings.reservationReminderMinutes)
              ? { reservationReminderMinutes: settings.reservationReminderMinutes }
              : {}),
            ...(typeof settings.reservationReminderNotify === 'boolean'
              ? { reservationReminderNotify: settings.reservationReminderNotify }
              : {}),
            ...(typeof settings.note === 'string' ? { note: settings.note } : {}),
          },
        }
      : {}),
  };
}

/** Download a portable backup of the career. API keys are left out; the telemetry signing key is included. */
export function downloadCareerBackup(backup: CareerBackupFile, settings: IntegrationSettings): string {
  const payload: CareerBackupFile = {
    app: 'TurnAround',
    kind: 'career-backup',
    version: backup.version,
    exportedAt: backup.exportedAt || new Date().toISOString(),
    ...(backup.telemetryKey ? { telemetryKey: backup.telemetryKey } : {}),
    career: backup.career,
    settings: {
      simbriefUserId: settings.simbriefUserId,
      currency: settings.currency,
      locale: settings.locale,
      defaultWeatherSource: settings.defaultWeatherSource,
      preferredDepartureTime: settings.preferredDepartureTime,
      reservationReminderMinutes: settings.reservationReminderMinutes,
      reservationReminderNotify: settings.reservationReminderNotify,
      note: 'API keys are not included in backups. The telemetry signing key is included so verified PIREPs validate on a new PC; keep this file private.',
    },
  };
  const stamp = new Date().toISOString().slice(0, 10);
  const filename = `turnaround-career-${stamp}.json`;
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1500);
  return filename;
}
