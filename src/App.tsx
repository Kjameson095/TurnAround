import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  BookOpen,
  Briefcase,
  CheckCircle,
  Clock,
  GraduationCap,
  Info,
  LayoutDashboard,
  Menu,
  Navigation,
  Plane,
  PlaneTakeoff,
  Plug,
  Wallet,
  Wifi,
  X,
  type LucideIcon,
} from 'lucide-react';
import type {
  ActiveFlight,
  CareerBackupFile,
  CareerState,
  IntegrationSettings,
  LandingMetrics,
  SimBriefPlan,
  TelemetryStatus,
  ViewId,
} from './types';
import { getAirport } from './data/airports';
import { getAirline } from './data/airlines';
import { AIRCRAFT } from './data/fleet';
import { getRoute } from './data/networks';
import {
  formatMoney,
  formatUtcClock,
  formatUtcDate,
} from './lib/aviation';
import {
  abortFlight,
  completeFlight,
  createCareer,
  createDemoCareer,
  getRank,
  prepareCareerForStorage,
  readyOfferCount,
  roleTitleFor,
  startFlight,
  type CompleteFlightResult,
  type OnboardingInput,
} from './lib/career';
import {
  clearCareerStorage,
  downloadCareerBackup,
  loadCareer,
  loadSettings,
  REMINDER_MINUTES_OPTIONS,
  saveCareer,
  saveSettings,
} from './lib/storage';
import { syncAchievements } from './lib/achievements';
import { plannedDepartureUtcFor, reservationMinutesUntil } from './lib/timetable';
import { planMatchesRoute } from './lib/weather';
import {
  ackTelemetry,
  armTelemetry,
  cancelTelemetry,
  claimTelemetry,
  deleteCareerFile,
  exportCareerFile,
  fetchCareerFile,
  importCareerFile,
  requestSimBrief,
  requestTelemetryStatus,
  storeCareerFile,
} from './lib/api';
import { AirlineMark, BrandMark } from './components/ui';
import { Onboarding } from './views/Onboarding';
import { Overview } from './views/Overview';
import { FlightBoard } from './views/FlightBoard';
import { FreeFlightView } from './views/FreeFlightView';
import { ActiveFlightView } from './views/ActiveFlightView';
import { CareerView } from './views/CareerView';
import { TrainingView } from './views/TrainingView';
import { LogbookView } from './views/LogbookView';
import { FinancesView } from './views/FinancesView';
import { IntegrationsView } from './views/IntegrationsView';

function simulatorTimeForActive(active: ActiveFlight): string | null {
  if (!active.plannedDate || !active.plannedDepartureLocal) return null;
  return plannedDepartureUtcFor(active.origin, active.plannedDate, active.plannedDepartureLocal)?.toISOString() ?? null;
}

type ToastTone = 'success' | 'error' | 'info';

interface ToastItem {
  id: number;
  message: string;
  tone: ToastTone;
}

interface SimBriefUiState {
  plan: SimBriefPlan | null;
  loading: boolean;
  error: string | null;
}

const VIEW_TITLES: Record<ViewId, string> = {
  overview: 'Overview',
  flights: 'Flight board',
  freeflight: 'Free flight',
  active: 'Active sector',
  career: 'Airline office',
  training: 'Academy',
  logbook: 'Logbook',
  finances: 'Finances',
  integrations: 'Integrations',
};

export default function App() {
  const [boot] = useState(() => ({ career: loadCareer(), settings: loadSettings() }));
  const [career, setCareer] = useState<CareerState | null>(boot.career);
  const [careerReady, setCareerReady] = useState(false);
  const [settings, setSettings] = useState<IntegrationSettings>(boot.settings);
  const [view, setView] = useState<ViewId>(boot.career?.activeFlight ? 'active' : 'overview');
  const [result, setResult] = useState<CompleteFlightResult | null>(null);
  const [pendingRouteId, setPendingRouteId] = useState<string | null>(null);
  const [careerTab, setCareerTab] = useState<'offers' | 'switch' | 'ranks' | 'achievements'>('offers');
  const [mobileOpen, setMobileOpen] = useState(false);
  const [toasts, setToasts] = useState<ToastItem[]>([]);
  const [simbrief, setSimbrief] = useState<SimBriefUiState>({ plan: null, loading: false, error: null });
  const [now, setNow] = useState(() => new Date());
  const [dismissedReminderKey, setDismissedReminderKey] = useState<string | null>(null);
  const notifiedReminderRef = useRef<string | null>(null);
  const [serverVersion, setServerVersion] = useState('');
  const [telemetry, setTelemetry] = useState<TelemetryStatus | null>(null);
  const simbriefTicket = useRef(0);
  const activeFlightRef = useRef<ActiveFlight | null>(null);
  const armPendingRef = useRef<string | null>(null);
  const autoFiledRef = useRef<string | null>(null);
  const careerRef = useRef<CareerState | null>(career);
  const lastSyncedRef = useRef<string | null>(null);
  const achievementsPrimedRef = useRef(false);
  const pendingSaveRef = useRef<{ state: CareerState | null; serialized: string } | null>(null);
  const savingRef = useRef(false);
  activeFlightRef.current = career?.activeFlight ?? null;
  careerRef.current = career;

  const toast = useCallback((message: string, tone: ToastTone = 'info') => {
    const id = Date.now() + Math.random();
    setToasts((previous) => [...previous.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((previous) => previous.filter((item) => item.id !== id));
    }, 4600);
  }, []);

  const dismissToast = useCallback((id: number) => {
    setToasts((previous) => previous.filter((item) => item.id !== id));
  }, []);

  useEffect(() => {
    saveCareer(career);
  }, [career]);

  // The local career file is the source of truth. Keep the browser copy as a cache and
  // upload an existing browser-only career once when the file is empty.
  useEffect(() => {
    let cancelled = false;
    const load = async () => {
      let fileCareer: CareerState | null = null;
      let readError: unknown = null;
      try {
        fileCareer = await fetchCareerFile();
      } catch (error) {
        readError = error;
      }
      if (cancelled) return;
      if (fileCareer) {
        lastSyncedRef.current = JSON.stringify(fileCareer);
        saveCareer(fileCareer);
        setCareer(fileCareer);
        setView(fileCareer.activeFlight ? 'active' : 'overview');
      } else if (boot.career) {
        const prepared = prepareCareerForStorage(boot.career);
        const serialized = JSON.stringify(prepared);
        saveCareer(prepared);
        setCareer(prepared);
        if (!readError) {
          try {
            await storeCareerFile(prepared);
          } catch (error) {
            if (!cancelled) {
              const message = error instanceof Error ? error.message : 'Unknown error.';
              toast(`Could not save your career to the local file: ${message} Your browser copy is kept.`, 'error');
            }
          }
        }
        if (!cancelled) lastSyncedRef.current = serialized;
      }
      if (!cancelled) {
        if (readError) {
          const message = readError instanceof Error ? readError.message : 'Unknown error.';
          toast(`${message} Your browser copy is kept.`, 'error');
        }
        setCareerReady(true);
      }
    };
    void load();
    return () => {
      cancelled = true;
    };
    // Run once on mount. The browser cache is only a fallback until the local file is checked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const flushCareerSave = useCallback(async () => {
    if (savingRef.current) return;
    savingRef.current = true;
    try {
      while (pendingSaveRef.current) {
        const job = pendingSaveRef.current;
        pendingSaveRef.current = null;
        try {
          if (job.state === null) await deleteCareerFile();
          else await storeCareerFile(job.state);
          lastSyncedRef.current = job.serialized;
        } catch (error) {
          const message = error instanceof Error ? error.message : 'Unknown error.';
          toast(`Could not save your career file: ${message}`, 'error');
        }
      }
    } finally {
      savingRef.current = false;
    }
  }, [toast]);

  // Save career changes to the local file after a short pause. Saves run one at a time.
  useEffect(() => {
    if (!careerReady) return;
    const serialized = career === null ? 'null' : JSON.stringify(career);
    if (serialized === lastSyncedRef.current) return;
    const state = career;
    const timer = window.setTimeout(() => {
      pendingSaveRef.current = { state, serialized };
      void flushCareerSave();
    }, 300);
    return () => window.clearTimeout(timer);
  }, [career, careerReady, flushCareerSave]);

  useEffect(() => {
    saveSettings(settings);
  }, [settings]);

  const readyOffers = useMemo(() => (career ? readyOfferCount(career) : 0), [career]);

  // Record new achievements on the pilot. The first sync after load is silent, so old
  // progress does not flood the screen with toasts. Achievements give no pay, XP or rank.
  useEffect(() => {
    if (!careerReady || !career) return;
    const first = !achievementsPrimedRef.current;
    achievementsPrimedRef.current = true;
    const { state, unlocked } = syncAchievements(career);
    if (unlocked.length === 0) return;
    setCareer(state);
    if (!first) {
      for (const item of unlocked) toast(`Achievement unlocked: ${item.title}.`, 'success');
    }
  }, [career, careerReady, toast]);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 15000);
    return () => window.clearInterval(timer);
  }, []);

  useEffect(() => {
    if (!mobileOpen) return;
    const onKey = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMobileOpen(false);
    };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [mobileOpen]);

  // The launcher restarts the local server with a new version tag after an update.
  // Compare the server version with the version this page was built as, so an open tab
  // reloads by itself when the new server is ready. This also works when the first health
  // check happens after the restart.
  useEffect(() => {
    let cancelled = false;
    let timer: number | undefined;
    const check = async () => {
      if (cancelled) return;
      try {
        const response = await fetch('/api/health', { cache: 'no-store' });
        if (response.ok) {
          const data = (await response.json()) as { ok?: boolean; service?: string; version?: string };
          const version = typeof data?.version === 'string' ? data.version.trim() : '';
          if (!cancelled && data?.ok === true && data?.service === 'TurnAround' && version) {
            setServerVersion((previous) => (previous === version ? previous : version));
            if (version !== __APP_VERSION__) {
              cancelled = true;
              window.location.reload();
              return;
            }
          }
        }
      } catch {
        // The local server can be restarting for an update; try again shortly.
      }
      if (!cancelled) timer = window.setTimeout(check, 10000);
    };
    void check();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, []);

  // Poll local SimConnect telemetry. While a sector is active, arm a tracking session
  // on the server so the PIREP can be imported automatically after landing.
  const hasCareer = career !== null;
  useEffect(() => {
    if (!hasCareer || !careerReady) {
      setTelemetry(null);
      return;
    }
    let cancelled = false;
    let timer: number | undefined;
    const tick = async () => {
      try {
        let status = await requestTelemetryStatus();
        if (cancelled) return;
        const active = activeFlightRef.current;
        if (
          active &&
          status.supported &&
          status.session?.flightId !== active.id &&
          armPendingRef.current !== active.id
        ) {
          armPendingRef.current = active.id;
          try {
            status = await armTelemetry({
              flightId: active.id,
              origin: active.origin,
              destination: active.destination,
              startedAt: active.startedAt,
              aircraftCode: active.aircraftCode,
              simulatorTimeUtc: simulatorTimeForActive(active),
            });
          } catch {
            // Keep polling; arming is retried on the next tick.
          } finally {
            if (armPendingRef.current === active.id) armPendingRef.current = null;
          }
        }
        if (!cancelled) setTelemetry(status);
      } catch {
        if (!cancelled) setTelemetry(null);
      }
      if (!cancelled) timer = window.setTimeout(tick, 1000);
    };
    void tick();
    return () => {
      cancelled = true;
      if (timer !== undefined) window.clearTimeout(timer);
    };
  }, [hasCareer, careerReady]);

  // When the server reports a complete and verified tracked sector, exchange its
  // one-time token for a signed verification, then file the PIREP once.
  useEffect(() => {
    if (!careerReady || !career?.activeFlight || !telemetry?.session) return;
    const active = career.activeFlight;
    const session = telemetry.session;
    if (session.flightId !== active.id || session.state !== 'complete') return;
    if (!session.metrics || !session.verification || !session.filingToken) return;
    if (autoFiledRef.current === session.id) return;
    autoFiledRef.current = session.id;
    const sessionId = session.id;
    const filingToken = session.filingToken;
    const trackedMetrics = session.metrics;
    void (async () => {
      try {
        const claimed = await claimTelemetry({
          sessionId,
          token: filingToken,
          flightId: active.id,
          origin: active.origin,
          destination: active.destination,
          metrics: trackedMetrics,
        });
        const current = careerRef.current;
        if (!current || current.activeFlight?.id !== active.id) return;
        const aircraft = AIRCRAFT[current.activeFlight.aircraftCode];
        const metrics: LandingMetrics = { ...trackedMetrics, vref: aircraft.vref };
        const completed = completeFlight(current, metrics, '', claimed.verification);
        setCareer(completed.state);
        setResult(completed);
        setTelemetry(claimed.status);
        setView('active');
        setMobileOpen(false);
        window.scrollTo({ top: 0, behavior: 'auto' });
        toast(
          `PIREP filed automatically: ${active.flightNo} ${active.origin} → ${active.destination}, landing grade ${completed.landing.grade}.`,
          'success',
        );
        void ackTelemetry(sessionId)
          .then((status) => setTelemetry(status))
          .catch(() => {
            // The session expires with the server process; no retry needed.
          });
      } catch (error) {
        toast(`Automatic PIREP import failed: ${error instanceof Error ? error.message : 'Unknown error.'}`, 'error');
        window.setTimeout(() => {
          if (autoFiledRef.current === sessionId) autoFiledRef.current = null;
        }, 5000);
      }
    })();
  }, [career, careerReady, telemetry, toast]);

  const fetchSimBriefFor = useCallback(
    async (id: string, options?: { fresh?: boolean }): Promise<{ ok: boolean; error?: string }> => {
      const ticket = ++simbriefTicket.current;
      setSimbrief((previous) => ({
        plan: previous.plan && previous.plan.userId === id ? previous.plan : null,
        loading: true,
        error: null,
      }));
      try {
        const plan = await requestSimBrief(id, options);
        if (ticket === simbriefTicket.current) {
          setSimbrief({ plan, loading: false, error: null });
        }
        return { ok: true };
      } catch (error) {
        const message = error instanceof Error ? error.message : 'Could not load your SimBrief flight plan.';
        if (ticket === simbriefTicket.current) {
          setSimbrief({ plan: null, loading: false, error: message });
        }
        return { ok: false, error: message };
      }
    },
    [],
  );

  useEffect(() => {
    const savedId = boot.settings.simbriefUserId.trim();
    if (/^\d{1,7}$/.test(savedId)) {
      void fetchSimBriefFor(savedId);
    }
    // Run once on mount for the saved SimBrief Pilot ID.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const saveSimbrief = useCallback(
    async (rawUserId: string): Promise<{ ok: boolean; error?: string }> => {
      const id = rawUserId.trim();
      if (id !== '' && !/^\d{1,7}$/.test(id)) {
        return { ok: false, error: 'A SimBrief Pilot ID is a number with 1 to 7 digits.' };
      }
      if (id === '') {
        simbriefTicket.current += 1;
        setSettings((previous) => (previous.simbriefUserId === '' ? previous : { ...previous, simbriefUserId: '' }));
        setSimbrief({ plan: null, loading: false, error: null });
        return { ok: true };
      }
      // Save the Pilot ID only after SimBrief confirms it, so a mistyped ID is not retried on reload.
      const result = await fetchSimBriefFor(id);
      if (result.ok) {
        setSettings((previous) => (previous.simbriefUserId === id ? previous : { ...previous, simbriefUserId: id }));
      }
      return result;
    },
    [fetchSimBriefFor],
  );

  const refreshSimbrief = useCallback(() => {
    const id = settings.simbriefUserId.trim();
    if (/^\d{1,7}$/.test(id)) {
      void fetchSimBriefFor(id, { fresh: true });
    }
  }, [settings.simbriefUserId, fetchSimBriefFor]);

  const handleExportCareer = useCallback(async (): Promise<{ filename: string }> => {
    if (!career) throw new Error('There is no career to export.');
    const backup = await exportCareerFile(career);
    return { filename: downloadCareerBackup(backup, settings) };
  }, [career, settings]);

  const handleImportCareer = useCallback(
    async (backup: CareerBackupFile): Promise<{ ok: boolean; error?: string }> => {
      try {
        const saved = await importCareerFile(backup);
        const serialized = JSON.stringify(saved);
        pendingSaveRef.current = null;
        lastSyncedRef.current = serialized;
        saveCareer(saved);
        setCareer(saved);
        setResult(null);
        setView(saved.activeFlight ? 'active' : 'overview');
        setPendingRouteId(null);
        setCareerTab('offers');
        setMobileOpen(false);
        autoFiledRef.current = null;
        const imported = backup.settings;
        const nextSettings = { ...settings };
        if (imported && typeof imported.simbriefUserId === 'string' && /^\d{1,7}$/.test(imported.simbriefUserId.trim())) {
          nextSettings.simbriefUserId = imported.simbriefUserId.trim();
        }
        if (
          imported?.defaultWeatherSource &&
          ['auto', 'sayintentions', 'beyondatc', 'vatsim', 'ivao'].includes(imported.defaultWeatherSource)
        ) {
          nextSettings.defaultWeatherSource = imported.defaultWeatherSource;
        }
        if (
          imported &&
          typeof imported.preferredDepartureTime === 'string' &&
          /^([01]\d|2[0-3]):[0-5]\d$/.test(imported.preferredDepartureTime)
        ) {
          nextSettings.preferredDepartureTime = imported.preferredDepartureTime;
        }
        if (
          imported &&
          typeof imported.reservationReminderMinutes === 'number' &&
          REMINDER_MINUTES_OPTIONS.includes(imported.reservationReminderMinutes)
        ) {
          nextSettings.reservationReminderMinutes = imported.reservationReminderMinutes;
        }
        if (imported && typeof imported.reservationReminderNotify === 'boolean') {
          nextSettings.reservationReminderNotify = imported.reservationReminderNotify;
        }
        setSettings(nextSettings);
        setDismissedReminderKey(null);
        notifiedReminderRef.current = null;
        if (nextSettings.simbriefUserId && nextSettings.simbriefUserId !== settings.simbriefUserId) {
          void fetchSimBriefFor(nextSettings.simbriefUserId);
        }
        void cancelTelemetry()
          .then((status) => setTelemetry(status))
          .catch(() => undefined);
        window.scrollTo({ top: 0, behavior: 'auto' });
        return { ok: true };
      } catch (error) {
        return { ok: false, error: error instanceof Error ? error.message : 'Could not import the career backup.' };
      }
    },
    [fetchSimBriefFor, settings],
  );

  const navigate = useCallback((next: ViewId) => {
    if (next !== 'active') setResult(null);
    setView(next);
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const openCareerTab = useCallback(
    (tab: 'offers' | 'switch' | 'ranks' | 'achievements') => {
      setCareerTab(tab);
      navigate('career');
    },
    [navigate],
  );

  const briefRoute = useCallback((routeId: string) => {
    setPendingRouteId(routeId);
    setResult(null);
    setView('flights');
    setMobileOpen(false);
    window.scrollTo({ top: 0, behavior: 'auto' });
  }, []);

  const consumeInitialRoute = useCallback(() => {
    setPendingRouteId(null);
  }, []);

  const handleCreateCareer = useCallback(
    (input: OnboardingInput) => {
      const state = createCareer(input);
      setCareer(state);
      setView('overview');
      setResult(null);
      setPendingRouteId(null);
      setCareerTab('offers');
      const employer = getAirline(state.pilot.employerId);
      const applications = state.pilot.applications ?? [];
      const allDeclined =
        input.path === 'regional' &&
        !employer &&
        applications.length > 0 &&
        applications.every((entry) => entry.status === 'denied');
      toast(
        employer
          ? `Welcome aboard, ${state.pilot.name}. You start as a First Officer at ${employer.name}, based at ${state.pilot.baseIata}.`
          : allDeclined
            ? `All ${applications.length} fast-start application${applications.length === 1 ? '' : 's'} were declined, ${state.pilot.name}. You keep your joining advance and can apply to other airlines in the Airline office.`
            : `Career started. Welcome, ${state.pilot.name}. Earn your first type rating in the Academy.`,
        employer ? 'success' : allDeclined ? 'info' : 'success',
      );
    },
    [toast],
  );

  const handleDemoCareer = useCallback(() => {
    const state = createDemoCareer();
    setCareer(state);
    setView('overview');
    setResult(null);
    setPendingRouteId(null);
    setCareerTab('offers');
    toast('Demo career loaded: Captain Jordan Reyes at JetBlue, with 242.8 hours and 9 PIREPs.', 'success');
  }, [toast]);

  const handleStartFlight = useCallback(
    (nextState: CareerState) => {
      setResult(null);
      setCareer(nextState);
      setView('active');
      setMobileOpen(false);
      window.scrollTo({ top: 0, behavior: 'auto' });
      const active = nextState.activeFlight;
      if (active) {
        if (active.freeFlight) {
          toast(`Free flight started: ${active.flightNo} ${active.origin} → ${active.destination}. It counts toward total flight time and the logbook only.`, 'success');
        } else {
          const planned = active.plannedDepartureLocal ? ` Planned departure ${active.plannedDepartureLocal} local.` : '';
          toast(`Sector started: ${active.flightNo} ${active.origin} → ${active.destination}.${planned} Telemetry tracks the flight and files the PIREP after landing.`, 'success');
        }
      }
    },
    [toast],
  );

  // Start the saved reservation directly from Overview or the reminder banner.
  // Weather is not fetched here; the active sector keeps the planned date and time.
  const startReservedFlight = useCallback(() => {
    const current = careerRef.current;
    if (!current) return;
    if (current.activeFlight) {
      toast('Finish or abort your active sector before starting another.', 'info');
      return;
    }
    const reservation = current.reservation;
    if (!reservation) {
      toast('There is no reserved flight to start.', 'info');
      return;
    }
    const route = getRoute(reservation.routeId);
    if (!route || route.airlineId !== current.pilot.employerId) {
      toast('Your reservation is not in your current airline schedule.', 'error');
      return;
    }
    try {
      const simMatch = planMatchesRoute(simbrief.plan, route);
      const next = startFlight(current, route.id, {
        plannedDate: reservation.plannedDate,
        plannedDepartureLocal: reservation.plannedDepartureLocal,
        simbriefUsed: simMatch,
        simbriefPlan: simMatch && simbrief.plan ? simbrief.plan : null,
      });
      setDismissedReminderKey(null);
      handleStartFlight(next);
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not start the reserved sector.', 'error');
    }
  }, [handleStartFlight, simbrief.plan, toast]);

  const handleRestartTelemetry = useCallback(async () => {
    if (!career?.activeFlight) return;
    const active = career.activeFlight;
    try {
      const status = await armTelemetry({
        flightId: active.id,
        origin: active.origin,
        destination: active.destination,
        startedAt: active.startedAt,
        aircraftCode: active.aircraftCode,
        restart: true,
        simulatorTimeUtc: simulatorTimeForActive(active),
      });
      autoFiledRef.current = null;
      setTelemetry(status);
      toast(`Telemetry tracking restarted for ${active.flightNo}. Take off from ${active.origin}.`, 'info');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not restart telemetry tracking.', 'error');
    }
  }, [career, toast]);

  const handleAbortFlight = useCallback(() => {
    if (!career) return;
    const wasFree = career.activeFlight?.freeFlight === true;
    setCareer(abortFlight(career));
    setResult(null);
    setView(wasFree ? 'freeflight' : 'flights');
    setMobileOpen(false);
    void cancelTelemetry()
      .then((status) => setTelemetry(status))
      .catch(() => undefined);
    toast(wasFree ? 'Free flight aborted. No hours or logbook entry were recorded.' : 'Sector aborted. No pay, hours or logbook entry were recorded.', 'info');
  }, [career, toast]);

  const handleFinishDebrief = useCallback(
    (nextView: 'overview' | 'logbook' | 'flights' | 'freeflight') => {
      setResult(null);
      setPendingRouteId(null);
      setView(nextView);
      window.scrollTo({ top: 0, behavior: 'auto' });
    },
    [],
  );

  const handleResetCareer = useCallback(() => {
    clearCareerStorage();
    setCareer(null);
    setResult(null);
    setView('overview');
    setPendingRouteId(null);
    setCareerTab('offers');
    achievementsPrimedRef.current = false;
    setMobileOpen(false);
    setDismissedReminderKey(null);
    notifiedReminderRef.current = null;
    simbriefTicket.current += 1;
    autoFiledRef.current = null;
    pendingSaveRef.current = { state: null, serialized: 'null' };
    void flushCareerSave();
    void cancelTelemetry()
      .then((status) => setTelemetry(status))
      .catch(() => undefined);
    setSimbrief((previous) => ({ plan: previous.plan, loading: false, error: null }));
    toast('Career reset. Your integrations and API keys stay saved.', 'info');
  }, [flushCareerSave, toast]);

  const effectiveView: ViewId = useMemo(() => {
    if (!career) return 'overview';
    if (view === 'active' && !career.activeFlight && !result) return 'overview';
    return view;
  }, [career, view, result]);

  const reservationReminder = useMemo(() => {
    if (!career || career.activeFlight || settings.reservationReminderMinutes <= 0) return null;
    const reservation = career.reservation;
    if (!reservation) return null;
    const route = getRoute(reservation.routeId);
    if (!route || route.airlineId !== career.pilot.employerId) return null;
    const minutesUntil = reservationMinutesUntil(route, reservation, now.getTime());
    if (minutesUntil === null || minutesUntil < 0 || minutesUntil > settings.reservationReminderMinutes) return null;
    return {
      key: `${reservation.routeId}|${reservation.plannedDate}|${reservation.plannedDepartureLocal}`,
      route,
      reservation,
      minutesUntil,
    };
  }, [career, now, settings.reservationReminderMinutes]);

  useEffect(() => {
    const reminder = reservationReminder;
    if (!reminder || !settings.reservationReminderNotify) return;
    if (notifiedReminderRef.current === reminder.key) return;
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return;
    notifiedReminderRef.current = reminder.key;
    const origin = getAirport(reminder.route.origin);
    const minutesLeft = Math.max(1, Math.ceil(reminder.minutesUntil));
    try {
      new Notification('TurnAround flight reminder', {
        body: `${reminder.route.flightNo} ${reminder.route.origin} → ${reminder.route.destination} departs in ${minutesLeft} min (${reminder.reservation.plannedDepartureLocal} local${origin ? `, ${origin.city}` : ''}).`,
        tag: reminder.key,
      });
    } catch {
      // The in-app reminder still shows if the browser blocks the notification.
    }
  }, [reservationReminder, settings.reservationReminderNotify]);

  if (!careerReady) {
    return (
      <div className="boot-gate" role="status" aria-live="polite">
        <div className="boot-gate__card">
          <BrandMark />
          <p>Loading your career file…</p>
        </div>
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </div>
    );
  }

  if (!career) {
    return (
      <>
        <Onboarding
          onStart={handleCreateCareer}
          onDemo={handleDemoCareer}
        />
        <ToastStack toasts={toasts} onDismiss={dismissToast} />
      </>
    );
  }

  const pilot = career.pilot;
  const rank = getRank(pilot.rankIndex);
  const airline = getAirline(pilot.employerId);
  const activeFlight = career.activeFlight;

  const flightOps: { id: ViewId; label: string; icon: LucideIcon; live?: boolean }[] = [
    { id: 'overview', label: 'Overview', icon: LayoutDashboard },
    { id: 'flights', label: 'Flight board', icon: PlaneTakeoff },
    { id: 'freeflight', label: 'Free flight', icon: Plane },
  ];
  if (activeFlight) {
    flightOps.push({ id: 'active', label: 'Active sector', icon: Navigation, live: true });
  }
  flightOps.push({ id: 'logbook', label: 'Logbook', icon: BookOpen });

  const careerOps: { id: ViewId; label: string; icon: LucideIcon; badge?: number }[] = [
    { id: 'career', label: 'Airline office', icon: Briefcase, badge: readyOffers },
    { id: 'training', label: 'Academy', icon: GraduationCap },
    { id: 'finances', label: 'Finances', icon: Wallet },
    { id: 'integrations', label: 'Integrations', icon: Plug },
  ];

  const initials = pilot.name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('') || 'CP';

  const pageTitle =
    effectiveView === 'active' && !activeFlight && result ? 'Debrief' : VIEW_TITLES[effectiveView];

  const simbriefChip = simbrief.loading
    ? { dot: 'wait', label: 'SimBrief syncing' }
    : simbrief.plan
      ? { dot: 'on', label: 'SimBrief linked' }
      : simbrief.error
        ? { dot: 'err', label: 'SimBrief issue' }
        : { dot: '', label: 'Connect SimBrief' };

  const msfsChip = !telemetry
    ? { dot: 'wait', label: 'MSFS checking' }
    : telemetry.connected
      ? { dot: 'on', label: `MSFS connected${telemetry.sim ? ` · ${telemetry.sim}` : ''}` }
      : !telemetry.supported
        ? { dot: 'err', label: 'MSFS not connected' }
        : telemetry.phase === 'connecting'
          ? { dot: 'wait', label: 'MSFS connecting' }
          : { dot: 'err', label: 'MSFS not connected' };
  const msfsTitle = telemetry?.connected
    ? `Connected to ${telemetry.sim ?? 'Microsoft Flight Simulator'}${telemetry.simAircraftTitle ? ` · ${telemetry.simAircraftTitle}` : ''}. Open Integrations.`
    : telemetry && !telemetry.supported
      ? 'MSFS telemetry is available only on Windows, where Microsoft Flight Simulator runs.'
      : telemetry?.error || 'Start MSFS 2024 to connect telemetry. Open Integrations.';

  return (
    <div className="app-shell">
      {mobileOpen && <div className="sidebar-scrim" onClick={() => setMobileOpen(false)} aria-hidden="true" />}
      <aside className={`sidebar ${mobileOpen ? 'sidebar--open' : ''}`} aria-label="Sidebar">
        <div className="sidebar__brand">
          <BrandMark />
          <button type="button" className="icon-btn icon-btn--dark sidebar__close" onClick={() => setMobileOpen(false)} aria-label="Close navigation">
            <X size={18} />
          </button>
        </div>

        <button type="button" className="sidebar__employer" onClick={() => navigate('career')} title="Open Airline office">
          {airline ? (
            <AirlineMark airline={airline} size="sm" />
          ) : (
            <span className="sidebar__free" aria-hidden="true"><GraduationCap size={16} /></span>
          )}
          <span className="sidebar__employer-copy">
            <span className="sidebar__employer-label">{airline ? 'Employed by' : 'Status'}</span>
            <span className="sidebar__employer-name">{airline ? airline.name : 'Free agent'}</span>
            <span className="sidebar__employer-role">
              {airline ? `${roleTitleFor(pilot)} · Base ${pilot.baseIata || '—'}` : `${rank.name} · ${pilot.focus === 'cargo' ? 'Cargo' : 'Passenger'} track`}
            </span>
          </span>
        </button>

        <nav className="sidebar__nav" aria-label="Main navigation">
          <div className="side-group"><span>Flight operations</span></div>
          {flightOps.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`side-link ${effectiveView === item.id ? 'side-link--active' : ''}`}
              aria-current={effectiveView === item.id ? 'page' : undefined}
              onClick={() => navigate(item.id)}
            >
              <item.icon size={17} />
              <span>{item.label}</span>
              {item.live && (
                <span className="side-link__live">
                  <span className="pulse-dot" /> LIVE
                </span>
              )}
            </button>
          ))}

          <div className="side-group"><span>Pilot career</span></div>
          {careerOps.map((item) => (
            <button
              key={item.id}
              type="button"
              className={`side-link ${effectiveView === item.id ? 'side-link--active' : ''}`}
              aria-current={effectiveView === item.id ? 'page' : undefined}
              onClick={() => navigate(item.id)}
            >
              <item.icon size={17} />
              <span>{item.label}</span>
              {item.badge ? (
                <span
                  className="side-link__badge"
                  title={`${item.badge} offer${item.badge === 1 ? '' : 's'} ready to sign`}
                  aria-label={`${item.badge} offer${item.badge === 1 ? '' : 's'} ready to sign`}
                >
                  {item.badge}
                </span>
              ) : null}
            </button>
          ))}
        </nav>

        <div className="sidebar__bottom">
          <div className="side-pilot">
            <span className="side-pilot__avatar" aria-hidden="true">{initials}</span>
            <div className="side-pilot__copy">
              <div className="side-pilot__name">{pilot.name}</div>
              <div className="side-pilot__rank">{rank.name}</div>
            </div>
            <span className="side-pilot__balance">{formatMoney(pilot.balance)}</span>
          </div>
          <div className="sidebar__local" title="Career, logbook and ledger are saved in a local file on this PC.">
            <Wifi size={11} /> Local file{serverVersion ? ` · ${serverVersion}` : ''}
          </div>
        </div>
      </aside>

      <div className="app-body">
        <header className="topbar">
          <button type="button" className="icon-btn topbar__menu" onClick={() => setMobileOpen(true)} aria-label="Open navigation">
            <Menu size={20} />
          </button>
          <div className="topbar__title">
            <span className="topbar__crumb">{airline ? `${airline.name} · ${pilot.baseIata || '—'}` : 'Free agent · TurnAround'}</span>
            <span className="topbar__page">{pageTitle}</span>
          </div>
          <div className="topbar__spacer" />
          <span className="topbar__clock" aria-label="Current time in UTC">
            <span className="pulse-dot" aria-hidden="true" />
            <strong>{formatUtcClock(now)}z</strong>
            <span>{formatUtcDate(now)}</span>
          </span>
          {activeFlight && effectiveView !== 'active' && (
            <button type="button" className="topbar__chip topbar__chip--flight" onClick={() => navigate('active')} title="Return to your active sector">
              <span className="topbar__chip-dot" />
              <span className="topbar__chip-label">Active: {activeFlight.origin} → {activeFlight.destination}</span>
            </button>
          )}
          <button
            type="button"
            className="topbar__chip topbar__chip--msfs"
            onClick={() => navigate('integrations')}
            title={msfsTitle}
            aria-label={`MSFS status: ${msfsChip.label}`}
          >
            <span className={`topbar__chip-dot topbar__chip-dot--${msfsChip.dot}`} />
            <span className="topbar__chip-label">{msfsChip.label}</span>
          </button>
          <button
            type="button"
            className="topbar__chip"
            onClick={() => navigate('integrations')}
            title={simbrief.plan ? `SimBrief linked · latest OFP ${simbrief.plan.origin.iata} → ${simbrief.plan.destination.iata}` : 'Open Integrations'}
          >
            <span className={`topbar__chip-dot ${simbriefChip.dot ? `topbar__chip-dot--${simbriefChip.dot}` : ''}`} />
            <span className="topbar__chip-label">{simbriefChip.label}</span>
          </button>
        </header>

        <main className="app-content" id="main-content">
          {reservationReminder && dismissedReminderKey !== reservationReminder.key && (
            <div className="reservation-reminder" role="status">
              <span className="reservation-reminder__icon"><Clock size={18} /></span>
              <div className="reservation-reminder__copy">
                <span className="reservation-reminder__kicker mono">Flight reminder · {reservationReminder.reservation.plannedDate}</span>
                <strong>
                  {reservationReminder.route.flightNo} · {reservationReminder.route.origin} → {reservationReminder.route.destination} departs in{' '}
                  {Math.max(1, Math.ceil(reservationReminder.minutesUntil))} min
                </strong>
                <small>
                  Departs {reservationReminder.reservation.plannedDepartureLocal} local (
                  {getAirport(reservationReminder.route.origin)?.city ?? reservationReminder.route.origin}). This is only a plan;
                  start whenever you like.
                </small>
              </div>
              <div className="reservation-reminder__actions">
                <button type="button" className="btn btn--sm btn--primary" onClick={startReservedFlight}>
                  <PlaneTakeoff size={14} /> Start sector
                </button>
                <button type="button" className="btn btn--sm btn--outline" onClick={() => briefRoute(reservationReminder.route.id)}>
                  Open briefing
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={() => setDismissedReminderKey(reservationReminder.key)}
                  aria-label="Dismiss flight reminder"
                >
                  <X size={15} />
                </button>
              </div>
            </div>
          )}
          {effectiveView === 'overview' && (
            <Overview
              career={career}
              simbrief={simbrief}
              onNavigate={navigate}
              onBriefRoute={briefRoute}
              onStartReserved={startReservedFlight}
              onOpenCareerTab={openCareerTab}
            />
          )}
          {effectiveView === 'flights' && (
            <FlightBoard
              career={career}
              settings={settings}
              simbrief={simbrief}
              initialRouteId={pendingRouteId}
              onConsumeInitialRoute={consumeInitialRoute}
              onStartFlight={handleStartFlight}
              onCareerChange={setCareer}
              onSettingsChange={setSettings}
              onNavigate={navigate}
              onRefreshSimbrief={refreshSimbrief}
            />
          )}
          {effectiveView === 'freeflight' && (
            <FreeFlightView
              career={career}
              onStartFlight={handleStartFlight}
              onNavigate={navigate}
            />
          )}
          {effectiveView === 'active' && (career.activeFlight || result) && (
            <ActiveFlightView
              career={career}
              simbrief={simbrief}
              result={result}
              telemetry={telemetry}
              onRestartTelemetry={handleRestartTelemetry}
              onAbortFlight={handleAbortFlight}
              onFinishDebrief={handleFinishDebrief}
            />
          )}
          {effectiveView === 'career' && (
            <CareerView
              career={career}
              onCareerChange={setCareer}
              tab={careerTab}
              onTabChange={setCareerTab}
              onNavigate={navigate}
              toast={toast}
            />
          )}
          {effectiveView === 'training' && (
            <TrainingView
              career={career}
              onCareerChange={setCareer}
              toast={toast}
              onOpenCareerRanks={() => openCareerTab('ranks')}
              onNavigate={navigate}
            />
          )}
          {effectiveView === 'logbook' && <LogbookView career={career} onNavigate={navigate} />}
          {effectiveView === 'finances' && <FinancesView career={career} onCareerChange={setCareer} />}
          {effectiveView === 'integrations' && (
            <IntegrationsView
              career={career}
              settings={settings}
              onSettingsChange={setSettings}
              simbrief={simbrief}
              telemetry={telemetry}
              onSaveSimbrief={saveSimbrief}
              onRefreshSimbrief={refreshSimbrief}
              onExportCareer={handleExportCareer}
              onImportCareer={handleImportCareer}
              onResetCareer={handleResetCareer}
              toast={toast}
            />
          )}
        </main>
      </div>

      <ToastStack toasts={toasts} onDismiss={dismissToast} />
    </div>
  );
}

function ToastStack({ toasts, onDismiss }: { toasts: ToastItem[]; onDismiss: (id: number) => void }) {
  return (
    <div className="toast-stack" aria-live="polite" aria-atomic="false">
      {toasts.map((item) => (
        <div className={`toast toast--${item.tone}`} key={item.id} role="status">
          {item.tone === 'success' ? <CheckCircle size={17} /> : item.tone === 'error' ? <AlertTriangle size={17} /> : <Info size={17} />}
          <span>{item.message}</span>
          <button type="button" className="toast__close" onClick={() => onDismiss(item.id)} aria-label="Dismiss notification">
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  );
}
