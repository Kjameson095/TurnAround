import type {
  CareerBackupFile,
  CareerState,
  IntegrationSettings,
  SimBriefPlan,
  SimBriefResponse,
  TelemetryClaimResult,
  TelemetryMetrics,
  TelemetryStatus,
  WeatherResponse,
  WeatherSourceId,
} from '../types';

async function readError(response: Response, fallback: string): Promise<string> {
  try {
    const data = await response.json();
    if (data && typeof data.error === 'string' && data.error.trim()) return data.error;
  } catch {
    // Ignore non-JSON error bodies.
  }
  return fallback;
}

export async function requestWeather(
  icaos: string[],
  source: WeatherSourceId,
  settings: IntegrationSettings,
): Promise<WeatherResponse> {
  let response: Response;
  try {
    response = await fetch('/api/weather', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        icaos,
        source,
        credentials: {
          sayIntentionsApiKey: settings.sayIntentionsApiKey,
          sayIntentionsDevKey: settings.sayIntentionsDevKey,
          ivaoApiKey: settings.ivaoApiKey,
        },
      }),
    });
  } catch {
    throw new Error('TurnAround could not reach its local server. Is the app still running?');
  }
  if (!response.ok) throw new Error(await readError(response, 'Weather request failed.'));
  return (await response.json()) as WeatherResponse;
}

export async function requestSimBrief(userId: string, options?: { fresh?: boolean }): Promise<SimBriefPlan> {
  const id = userId.trim();
  if (!/^\d{1,7}$/.test(id)) {
    throw new Error('A SimBrief Pilot ID is a number with 1 to 7 digits.');
  }
  let response: Response;
  try {
    response = await fetch(`/api/simbrief?userid=${encodeURIComponent(id)}${options?.fresh ? '&fresh=1' : ''}`);
  } catch {
    throw new Error('TurnAround could not reach its local server. Is the app still running?');
  }
  if (!response.ok) throw new Error(await readError(response, 'Could not load your SimBrief OFP.'));
  const data = (await response.json()) as SimBriefResponse;
  if (!data?.plan || !data.plan.origin || !data.plan.destination) {
    throw new Error('SimBrief returned an empty flight plan. Generate an OFP in SimBrief first.');
  }
  return data.plan;
}

async function requestTelemetry<T = TelemetryStatus>(path: string, body?: unknown): Promise<T> {
  let response: Response;
  try {
    response = await fetch(path, {
      method: body === undefined ? 'GET' : 'POST',
      cache: 'no-store',
      ...(body === undefined
        ? {}
        : { headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) }),
    });
  } catch {
    throw new Error('TurnAround could not reach its local server. Is the app still running?');
  }
  if (!response.ok) throw new Error(await readError(response, 'Telemetry request failed.'));
  return (await response.json()) as T;
}

export function requestTelemetryStatus(): Promise<TelemetryStatus> {
  return requestTelemetry('/api/telemetry/status');
}

export function armTelemetry(input: {
  flightId: string;
  origin: string;
  destination: string;
  startedAt: string;
  aircraftCode: string;
  restart?: boolean;
  simulatorTimeUtc?: string | null;
}): Promise<TelemetryStatus> {
  return requestTelemetry('/api/telemetry/arm', input);
}

export function cancelTelemetry(): Promise<TelemetryStatus> {
  return requestTelemetry('/api/telemetry/cancel', {});
}

export function ackTelemetry(sessionId: string): Promise<TelemetryStatus> {
  return requestTelemetry('/api/telemetry/ack', { sessionId });
}

export function claimTelemetry(input: {
  sessionId: string;
  token: string;
  flightId: string;
  origin: string;
  destination: string;
  metrics: TelemetryMetrics;
}): Promise<TelemetryClaimResult> {
  return requestTelemetry<TelemetryClaimResult>('/api/telemetry/claim', input);
}

async function requestCareer(path: string, init?: RequestInit, fallback = 'Career file request failed.'): Promise<Response> {
  let response: Response;
  try {
    response = await fetch(path, { cache: 'no-store', ...init });
  } catch {
    throw new Error('TurnAround could not reach its local server. Is the app still running?');
  }
  if (!response.ok) throw new Error(await readError(response, fallback));
  return response;
}

export async function fetchCareerFile(): Promise<CareerState | null> {
  const response = await requestCareer('/api/career', undefined, 'Could not load your career file.');
  const data = (await response.json()) as { career?: CareerState | null };
  return data?.career ?? null;
}

export async function storeCareerFile(career: CareerState): Promise<void> {
  await requestCareer(
    '/api/career',
    {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ career }),
    },
    'Could not save your career file.',
  );
}

export async function deleteCareerFile(): Promise<void> {
  await requestCareer('/api/career', { method: 'DELETE' }, 'Could not remove your career file.');
}

export async function exportCareerFile(career: CareerState): Promise<CareerBackupFile> {
  const response = await requestCareer(
    '/api/career/export',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ career }),
    },
    'Could not export your career.',
  );
  const data = (await response.json()) as { backup?: CareerBackupFile };
  if (!data?.backup) throw new Error('The server did not return a career backup.');
  return data.backup;
}

export async function importCareerFile(backup: CareerBackupFile): Promise<CareerState> {
  const response = await requestCareer(
    '/api/career/import',
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ backup }),
    },
    'Could not import the career backup.',
  );
  const data = (await response.json()) as { career?: CareerState };
  if (!data?.career) throw new Error('The server did not return a restored career.');
  return data.career;
}
