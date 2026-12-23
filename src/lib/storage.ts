import type { CareerState, IntegrationSettings, WeatherSourceId } from '../types';

const CAREER_KEY = 'turnaround.career.v1';
const SETTINGS_KEY = 'turnaround.settings.v1';

export const DEFAULT_SETTINGS: IntegrationSettings = {
  simbriefUserId: '',
  defaultWeatherSource: 'auto',
  sayIntentionsApiKey: '',
  sayIntentionsDevKey: '',
  ivaoApiKey: '',
};

const WEATHER_SOURCES: WeatherSourceId[] = ['auto', 'sayintentions', 'beyondatc', 'vatsim', 'ivao'];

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

export function loadCareer(): CareerState | null {
  if (!storageAvailable()) return null;
  try {
    const raw = window.localStorage.getItem(CAREER_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CareerState;
    if (
      !parsed ||
      parsed.version !== 1 ||
      !parsed.pilot ||
      typeof parsed.pilot.name !== 'string' ||
      !Array.isArray(parsed.pilot.ratingIds) ||
      !Array.isArray(parsed.log) ||
      !Array.isArray(parsed.ledger)
    ) {
      return null;
    }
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
      defaultWeatherSource: WEATHER_SOURCES.includes(parsed.defaultWeatherSource as WeatherSourceId)
        ? (parsed.defaultWeatherSource as WeatherSourceId)
        : 'auto',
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

/** Download a backup of the career. API keys are deliberately left out of exports. */
export function downloadCareerBackup(state: CareerState, settings: IntegrationSettings): string {
  const payload = {
    app: 'TurnAround',
    kind: 'career-backup',
    version: state.version,
    exportedAt: new Date().toISOString(),
    career: state,
    settings: {
      simbriefUserId: settings.simbriefUserId,
      defaultWeatherSource: settings.defaultWeatherSource,
      note: 'API keys are not included in backups.',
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
