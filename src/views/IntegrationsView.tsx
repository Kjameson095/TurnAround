import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle,
  Download,
  ExternalLink,
  Eye,
  EyeOff,
  Globe2,
  Info,
  KeyRound,
  Link2,
  RefreshCw,
  RotateCcw,
  ShieldCheck,
  Sparkles,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { CareerBackupFile, CareerState, IntegrationSettings, TelemetryStatus, WeatherSourceId } from '../types';
import { parseCareerBackup } from '../lib/storage';
import { requestWeather } from '../lib/api';
import { WEATHER_SOURCE_OPTIONS } from '../lib/weather';
import { formatDate, formatDuration, timeAgo } from '../lib/aviation';
import { Modal, PageHeader } from '../components/ui';

interface SimBriefState {
  plan: import('../types').SimBriefPlan | null;
  loading: boolean;
  error: string | null;
}

interface IntegrationsViewProps {
  career: CareerState;
  settings: IntegrationSettings;
  onSettingsChange: (settings: IntegrationSettings) => void;
  simbrief: SimBriefState;
  telemetry: TelemetryStatus | null;
  onSaveSimbrief: (userId: string) => Promise<{ ok: boolean; error?: string }>;
  onRefreshSimbrief: () => void;
  onExportCareer: () => Promise<{ filename: string }>;
  onImportCareer: (backup: CareerBackupFile) => Promise<{ ok: boolean; error?: string }>;
  onResetCareer: () => void;
  toast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

type TestKind = 'vatsim' | 'ivao' | 'sayintentions' | 'beyondatc';
type TestStatus =
  | { state: 'idle' }
  | { state: 'testing' }
  | { state: 'ok' | 'warn' | 'fail'; message: string };

const IDLE_TESTS: Record<TestKind, TestStatus> = {
  vatsim: { state: 'idle' },
  ivao: { state: 'idle' },
  sayintentions: { state: 'idle' },
  beyondatc: { state: 'idle' },
};

function TestResult({ status }: { status: TestStatus }) {
  if (status.state === 'idle') return null;
  const tone = status.state === 'testing' ? 'info' : status.state === 'ok' ? 'good' : status.state === 'warn' ? 'warn' : 'bad';
  return (
    <div className={`int-result int-result--${tone}`} role="status" aria-live="polite">
      {status.state === 'testing' ? (
        <RefreshCw size={15} className="spin" />
      ) : status.state === 'ok' ? (
        <CheckCircle size={15} />
      ) : status.state === 'warn' ? (
        <AlertTriangle size={15} />
      ) : (
        <WifiOff size={15} />
      )}
      <span>{status.state === 'testing' ? 'Testing connection…' : status.message}</span>
    </div>
  );
}

function KeyInput({
  id,
  label,
  value,
  onChange,
  placeholder,
  show,
  onToggleShow,
  hint,
}: {
  id: string;
  label: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  show: boolean;
  onToggleShow: () => void;
  hint?: string;
}) {
  return (
    <label className="field" htmlFor={id}>
      <span className="field__label">{label}</span>
      <span className="input-wrap">
        <input
          id={id}
          className="input input--mono"
          type={show ? 'text' : 'password'}
          value={value}
          placeholder={placeholder}
          autoComplete="off"
          spellCheck={false}
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="input-wrap__btn"
          onClick={onToggleShow}
          aria-label={show ? `Hide ${label}` : `Show ${label}`}
          title={show ? 'Hide' : 'Show'}
        >
          {show ? <EyeOff size={16} /> : <Eye size={16} />}
        </button>
      </span>
      {hint && <span className="field__hint">{hint}</span>}
    </label>
  );
}

export function IntegrationsView({
  career,
  settings,
  onSettingsChange,
  simbrief,
  telemetry,
  onSaveSimbrief,
  onRefreshSimbrief,
  onExportCareer,
  onImportCareer,
  onResetCareer,
  toast,
}: IntegrationsViewProps) {
  const [simbriefDraft, setSimbriefDraft] = useState(settings.simbriefUserId);
  const [simbriefError, setSimbriefError] = useState<string | null>(null);
  const [simbriefSaving, setSimbriefSaving] = useState(false);

  const [ivaoDraft, setIvaoDraft] = useState(settings.ivaoApiKey);
  const [siApiDraft, setSiApiDraft] = useState(settings.sayIntentionsApiKey);
  const [siDevDraft, setSiDevDraft] = useState(settings.sayIntentionsDevKey);

  const [showKeys, setShowKeys] = useState<Record<string, boolean>>({});
  const [tests, setTests] = useState<Record<TestKind, TestStatus>>(IDLE_TESTS);
  const [resetOpen, setResetOpen] = useState(false);
  const [backupBusy, setBackupBusy] = useState(false);
  const [importBusy, setImportBusy] = useState(false);
  const [importError, setImportError] = useState<string | null>(null);
  const [pendingImport, setPendingImport] = useState<{ filename: string; backup: CareerBackupFile } | null>(null);
  const importInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    setSimbriefDraft(settings.simbriefUserId);
  }, [settings.simbriefUserId]);

  useEffect(() => {
    setIvaoDraft(settings.ivaoApiKey);
    setSiApiDraft(settings.sayIntentionsApiKey);
    setSiDevDraft(settings.sayIntentionsDevKey);
  }, [settings.ivaoApiKey, settings.sayIntentionsApiKey, settings.sayIntentionsDevKey]);

  function toggleShow(key: string) {
    setShowKeys((previous) => ({ ...previous, [key]: !previous[key] }));
  }

  function setTest(kind: TestKind, status: TestStatus) {
    setTests((previous) => ({ ...previous, [kind]: status }));
  }

  async function handleSimbriefSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = simbriefDraft.trim();
    if (id !== '' && !/^\d{1,7}$/.test(id)) {
      setSimbriefError('A SimBrief Pilot ID is a number with 1 to 7 digits.');
      return;
    }
    setSimbriefError(null);
    setSimbriefSaving(true);
    const result = await onSaveSimbrief(id);
    setSimbriefSaving(false);
    if (result.ok) {
      setSimbriefDraft(id);
      toast(id ? (id === settings.simbriefUserId ? 'SimBrief refreshed.' : 'SimBrief connected. Latest OFP loaded.') : 'SimBrief link removed.', 'success');
    } else {
      setSimbriefError(result.error ?? 'Could not load your SimBrief flight plan.');
    }
  }

  async function runTest(kind: TestKind, source: WeatherSourceId, nextSettings: IntegrationSettings) {
    setTest(kind, { state: 'testing' });
    try {
      const result = await requestWeather(['EGLL'], source, nextSettings);
      const airport = result.airports[0];
      const note = airport?.note ?? '';

      if (kind === 'vatsim') {
        const network = result.network.vatsim;
        if (!network?.connected) {
          setTest(kind, { state: 'fail', message: network?.error ?? 'The VATSIM network feed did not respond. Try again shortly.' });
        } else if (airport?.available) {
          setTest(kind, {
            state: 'ok',
            message: `VATSIM connected. EGLL METAR loaded. ${network.pilotsOnline.toLocaleString('en-US')} pilots and ${network.totalControllers} controllers are online right now.`,
          });
        } else {
          setTest(kind, {
            state: 'warn',
            message: `VATSIM network is reachable (${network.pilotsOnline.toLocaleString('en-US')} pilots online), but the METAR feed did not return EGLL. ${note}`,
          });
        }
        return;
      }

      if (kind === 'ivao') {
        const network = result.network.ivao;
        if (!network?.connected) {
          setTest(kind, { state: 'fail', message: network?.error ?? 'The IVAO public feed did not respond. Try again shortly.' });
        } else if (airport?.available) {
          setTest(kind, {
            state: 'ok',
            message: `IVAO connected. EGLL weather loaded${nextSettings.ivaoApiKey ? ' with your API key' : ' from live online ATIS'}. ${network.pilotsOnline.toLocaleString('en-US')} pilots are online.`,
          });
        } else if (/rejected the API key/i.test(note)) {
          setTest(kind, { state: 'fail', message: note });
        } else if (nextSettings.ivaoApiKey) {
          setTest(kind, {
            state: 'warn',
            message: `IVAO public feed is online (${network.pilotsOnline.toLocaleString('en-US')} pilots), but direct weather failed. ${note}`,
          });
        } else {
          setTest(kind, {
            state: 'warn',
            message: `IVAO public feed is online (${network.pilotsOnline.toLocaleString('en-US')} pilots). EGLL has no online ATIS right now, so no METAR came back. Save an IVAO API key for direct airport METAR and TAF coverage.`,
          });
        }
        return;
      }

      if (kind === 'sayintentions') {
        if (airport?.available) {
          setTest(kind, {
            state: 'ok',
            message: 'SayIntentions connected. EGLL weather loaded through the SAPI weather service.',
          });
        } else {
          setTest(kind, { state: 'fail', message: note || 'SayIntentions did not return weather for EGLL.' });
        }
        return;
      }

      if (kind === 'beyondatc') {
        if (airport?.available) {
          setTest(kind, {
            state: 'ok',
            message: `BeyondATC local ACARS connected. EGLL weather${airport.atis ? ' and ATIS' : ''} loaded from this PC.`,
          });
        } else {
          setTest(kind, {
            state: 'warn',
            message:
              note ||
              'BeyondATC did not answer on its local weather port. Start BeyondATC with the local ACARS/CPDLC service enabled on this PC, then test again.',
          });
        }
      }
    } catch (error) {
      setTest(kind, { state: 'fail', message: error instanceof Error ? error.message : 'Connection test failed.' });
    }
  }

  function testIvao() {
    const next = { ...settings, ivaoApiKey: ivaoDraft.trim() };
    if (next.ivaoApiKey !== settings.ivaoApiKey) onSettingsChange(next);
    setIvaoDraft(next.ivaoApiKey);
    void runTest('ivao', 'ivao', next);
  }

  function testSayIntentions() {
    const next = {
      ...settings,
      sayIntentionsApiKey: siApiDraft.trim(),
      sayIntentionsDevKey: siDevDraft.trim(),
    };
    if (next.sayIntentionsApiKey !== settings.sayIntentionsApiKey || next.sayIntentionsDevKey !== settings.sayIntentionsDevKey) {
      onSettingsChange(next);
    }
    setSiApiDraft(next.sayIntentionsApiKey);
    setSiDevDraft(next.sayIntentionsDevKey);
    void runTest('sayintentions', 'sayintentions', next);
  }

  function clearIvaoKey() {
    const next = { ...settings, ivaoApiKey: '' };
    onSettingsChange(next);
    setIvaoDraft('');
    setTest('ivao', { state: 'idle' });
    toast('IVAO API key removed.', 'info');
  }

  function clearSayIntentionsKeys() {
    const next = { ...settings, sayIntentionsApiKey: '', sayIntentionsDevKey: '' };
    onSettingsChange(next);
    setSiApiDraft('');
    setSiDevDraft('');
    setTest('sayintentions', { state: 'idle' });
    toast('SayIntentions keys removed.', 'info');
  }

  async function handleBackup() {
    setBackupBusy(true);
    try {
      const { filename } = await onExportCareer();
      toast(`Backup downloaded: ${filename}`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not export your career.', 'error');
    } finally {
      setBackupBusy(false);
    }
  }

  function openImportPicker() {
    setImportError(null);
    importInputRef.current?.click();
  }

  async function handleImportFile(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;
    setImportError(null);
    if (file.size > 2 * 1024 * 1024) {
      const message = 'That file is too large to be a TurnAround backup.';
      setImportError(message);
      toast(message, 'error');
      return;
    }
    try {
      const backup = parseCareerBackup(await file.text());
      setPendingImport({ filename: file.name, backup });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'Could not read that backup file.';
      setImportError(message);
      toast(message, 'error');
    }
  }

  async function confirmImport() {
    if (!pendingImport) return;
    setImportBusy(true);
    setImportError(null);
    const result = await onImportCareer(pendingImport.backup);
    setImportBusy(false);
    if (result.ok) {
      const filename = pendingImport.filename;
      setPendingImport(null);
      setImportError(null);
      toast(`Career restored from ${filename}.`, 'success');
    } else {
      setImportError(result.error ?? 'Could not restore the backup.');
    }
  }

  const briefingsUsingDefault = WEATHER_SOURCE_OPTIONS.find((option) => option.id === settings.defaultWeatherSource);
  const sessionLabel = telemetry?.session
    ? ({ waiting: 'waiting for takeoff', airborne: 'in flight', rollout: 'rollout', complete: 'PIREP ready', failed: 'verification failed' } as const)[
        telemetry.session.state
      ]
    : '';
  const ivaoDirty = ivaoDraft.trim() !== settings.ivaoApiKey;
  const siDirty = siApiDraft.trim() !== settings.sayIntentionsApiKey || siDevDraft.trim() !== settings.sayIntentionsDevKey;

  return (
    <>
      <PageHeader
        kicker="Integrations · Connections"
        title="Integrations"
        subtitle="Plug in SimBrief, choose how live weather is fetched for briefings, and connect SayIntentions, BeyondATC, VATSIM or IVAO. Everything runs on this PC."
      />

      <div className="int-default card">
        <div className="int-default__copy">
          <span className="int-default__icon"><Globe2 size={20} /></span>
          <div>
            <strong>Default weather source for flight briefings</strong>
            <p>
              Every briefing lets you switch sources. This setting picks the source that is selected when you open a sector.{' '}
              {briefingsUsingDefault ? `Currently: ${briefingsUsingDefault.label}. ${briefingsUsingDefault.hint}` : ''}
            </p>
          </div>
        </div>
        <label className="field int-default__field" htmlFor="default-weather">
          <span className="sr-only">Default weather source</span>
          <select
            id="default-weather"
            className="input select"
            value={settings.defaultWeatherSource}
            onChange={(event) => {
              const value = event.target.value as WeatherSourceId;
              onSettingsChange({ ...settings, defaultWeatherSource: value });
              toast(`Default weather source set to ${WEATHER_SOURCE_OPTIONS.find((option) => option.id === value)?.label ?? value}.`, 'info');
            }}
          >
            {WEATHER_SOURCE_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {option.label}
                {option.id === 'auto' ? ' (recommended)' : ''}
              </option>
            ))}
          </select>
        </label>
      </div>

      <section className="card card--pad int-simbrief">
        <div className="int-simbrief__head">
          <div className="int-simbrief__title">
            <span className="int-simbrief__logo" aria-hidden="true">SB</span>
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Flight planning</div>
              <h2 className="section-title" style={{ marginTop: 7 }}>SimBrief</h2>
              <p className="section-sub">
                Enter your SimBrief Pilot ID. TurnAround fetches your latest OFP and attaches it to a sector when its origin and
                destination match.
              </p>
            </div>
          </div>
          <div className="int-simbrief__status">
            {simbrief.loading ? (
              <span className="tag tag--neutral"><RefreshCw size={11} className="spin" /> Syncing</span>
            ) : simbrief.plan ? (
              <span className="tag tag--good"><CheckCircle size={11} /> Connected</span>
            ) : simbrief.error ? (
              <span className="tag tag--bad"><AlertTriangle size={11} /> Not synced</span>
            ) : (
              <span className="tag tag--outline">Not linked</span>
            )}
          </div>
        </div>

        <div className="int-simbrief__body">
          <form className="int-simbrief__form" onSubmit={handleSimbriefSubmit} noValidate>
            <label className="field" htmlFor="simbrief-pilot-id">
              <span className="field__label">SimBrief Pilot ID <small>Numbers only</small></span>
              <span className="int-simbrief__input-row">
                <input
                  id="simbrief-pilot-id"
                  className="input input--mono"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={7}
                  placeholder="e.g. 123456"
                  value={simbriefDraft}
                  autoComplete="off"
                  onChange={(event) => {
                    setSimbriefDraft(event.target.value.replace(/[^\d]/g, '').slice(0, 7));
                    setSimbriefError(null);
                  }}
                />
                <button
                  type="submit"
                  className="btn btn--ink"
                  disabled={simbriefSaving || simbrief.loading || (!simbriefDraft.trim() && !settings.simbriefUserId)}
                >
                  {simbriefSaving || simbrief.loading ? <RefreshCw size={15} className="spin" /> : <Link2 size={15} />}
                  {simbriefDraft.trim() ? 'Save & test' : settings.simbriefUserId ? 'Unlink' : 'Connect'}
                </button>
              </span>
              <span className="field__hint">
                Find your Pilot ID in your{' '}
                <a className="int-link" href="https://dispatch.simbrief.com/account" target="_blank" rel="noreferrer">
                  SimBrief account settings <ExternalLink size={11} />
                </a>
                . Your OFP is read through the public SimBrief API with the client name TurnAround. To file a sector, select it on the Flight board and use File this sector in SimBrief.
              </span>
            </label>

            {simbriefError && (
              <div className="callout callout--bad" role="alert">
                <AlertTriangle size={15} />
                <div>
                  <strong>SimBrief link failed.</strong> {simbriefError}
                  <div style={{ marginTop: 8 }}>
                    <button type="button" className="btn btn--sm btn--outline" onClick={onRefreshSimbrief} disabled={simbrief.loading}>
                      <RefreshCw size={13} /> Retry
                    </button>
                  </div>
                </div>
              </div>
            )}
            {!simbriefError && simbrief.error && (
              <div className="callout callout--bad" role="alert">
                <AlertTriangle size={15} />
                <div>
                  <strong>Could not refresh your OFP.</strong> {simbrief.error}
                  <div style={{ marginTop: 8 }}>
                    <button type="button" className="btn btn--sm btn--outline" onClick={onRefreshSimbrief} disabled={simbrief.loading}>
                      <RefreshCw size={13} /> Retry
                    </button>
                  </div>
                </div>
              </div>
            )}
          </form>

          <div className="int-simbrief__panel">
            {simbrief.plan ? (
              <>
                <div className="int-ofp__top">
                  <div>
                    <span className="eyebrow eyebrow--plain">Latest OFP</span>
                    <strong className="int-ofp__route">
                      {simbrief.plan.origin.iata || simbrief.plan.origin.icao} → {simbrief.plan.destination.iata || simbrief.plan.destination.icao}
                    </strong>
                  </div>
                  <button type="button" className="icon-btn" onClick={onRefreshSimbrief} disabled={simbrief.loading} aria-label="Refresh SimBrief OFP" title="Refresh OFP">
                    <RefreshCw size={16} className={simbrief.loading ? 'spin' : ''} />
                  </button>
                </div>
                <div className="int-ofp__grid">
                  <div><span>Flight</span><strong className="mono">{simbrief.plan.airlineIcao} {simbrief.plan.flightNumber || simbrief.plan.callsign || '—'}</strong></div>
                  <div><span>Aircraft</span><strong>{simbrief.plan.aircraft.name || simbrief.plan.aircraft.icao || '—'}</strong></div>
                  <div><span>Block time</span><strong>{simbrief.plan.blockMinutes ? formatDuration(simbrief.plan.blockMinutes) : '—'}</strong></div>
                  <div><span>Generated</span><strong>{simbrief.plan.generatedAt ? formatDate(simbrief.plan.generatedAt) : '—'}</strong></div>
                </div>
                <div className="int-ofp__route-text">
                  <span>Route</span>
                  <code>{simbrief.plan.route || 'No route string in this OFP.'}</code>
                </div>
                <div className="int-ofp__foot">
                  <span className="mono">Fetched {timeAgo(simbrief.plan.fetchedAt)}</span>
                  <div className="int-ofp__links">
                    {simbrief.plan.pdfUrl && (
                      <a className="text-link" href={simbrief.plan.pdfUrl} target="_blank" rel="noreferrer">
                        OFP PDF <ExternalLink size={12} />
                      </a>
                    )}
                    <a className="text-link" href={`https://dispatch.simbrief.com/?pilotid=${encodeURIComponent(simbrief.plan.userId)}`} target="_blank" rel="noreferrer">
                      Open SimBrief <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </>
            ) : simbrief.loading ? (
              <div className="int-simbrief__skeleton" aria-busy="true" aria-label="Loading SimBrief OFP">
                <div className="skeleton" style={{ width: '40%', height: 14 }} />
                <div className="skeleton" style={{ width: '70%', height: 30, marginTop: 12 }} />
                <div className="skeleton" style={{ width: '100%', height: 42, marginTop: 14 }} />
              </div>
            ) : (
              <div className="int-simbrief__empty">
                <span className="int-simbrief__empty-icon"><Sparkles size={22} /></span>
                <h3>No SimBrief plan linked</h3>
                <p>
                  Generate a flight plan in SimBrief with this Pilot ID, or file a selected sector from the Flight board.
                  Your latest OFP will appear on the Overview, on the Flight board and inside your active sector.
                </p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="card card--pad int-telemetry">
        <div className="int-card__head">
          <span className="int-mark int-mark--telemetry" aria-hidden="true">MS</span>
          <div>
            <h3 className="int-card__name">MSFS telemetry</h3>
            <p className="int-card__sub">Automatic PIREP import from Microsoft Flight Simulator 2024</p>
          </div>
          {telemetry?.connected ? (
            <span className="tag tag--good"><CheckCircle size={11} /> Connected</span>
          ) : telemetry && !telemetry.supported ? (
            <span className="tag tag--outline">Windows only</span>
          ) : (
            <span className="tag tag--outline"><WifiOff size={11} /> Waiting for MSFS</span>
          )}
        </div>
        <p className="int-card__desc">
          TurnAround connects to MSFS over SimConnect on this PC. Start a sector, fly it from your departure airport, and
          TurnAround reads your landing directly from the aircraft, grades it and files the PIREP when you slow to taxi speed.
          No SDK, add-on or manual entry is needed.
        </p>
        <div className="int-telemetry__status">
          <div>
            <span>Status</span>
            <strong>
              {telemetry?.connected
                ? `Connected to ${telemetry.sim ?? 'MSFS'}`
                : telemetry?.supported
                  ? 'Waiting for MSFS'
                  : telemetry
                    ? 'Not supported on this PC'
                    : 'Telemetry server unreachable'}
            </strong>
          </div>
          <div>
            <span>Tracking</span>
            <strong>
              {telemetry?.session
                ? `${telemetry.session.origin} → ${telemetry.session.destination} · ${sessionLabel}`
                : 'No sector armed'}
            </strong>
          </div>
          <div>
            <span>Last sample</span>
            <strong>{telemetry?.lastSampleAt ? timeAgo(telemetry.lastSampleAt) : '—'}</strong>
          </div>
        </div>
        {telemetry?.error && (
          <div className="callout callout--info" style={{ marginTop: 12 }}>
            <Info size={15} />
            <span>{telemetry.error}</span>
          </div>
        )}
        <ul className="int-feature-list">
          <li><CheckCircle size={14} /> Reads position, speed, vertical speed and ground contact directly from MSFS over SimConnect</li>
          <li><CheckCircle size={14} /> Verifies takeoff at the departure airport, touchdown on a destination runway, tracked distance and position jumps</li>
          <li><CheckCircle size={14} /> Measures touchdown rate, landing speed, centerline offset, rollout and touchdown zone, then files the PIREP automatically</li>
          <li><CheckCircle size={14} /> Manual PIREP entry unlocks only while MSFS is not connected and is marked unverified</li>
        </ul>
      </section>

      <div className="int-grid">
        <section className="card card--pad int-card">
          <div className="int-card__head">
            <span className="int-mark int-mark--vatsim" aria-hidden="true">VS</span>
            <div>
              <h3 className="int-card__name">VATSIM</h3>
              <p className="int-card__sub">Live METAR, ATIS and controller positions</p>
            </div>
            <span className="tag tag--good">Public · no key</span>
          </div>
          <p className="int-card__desc">
            VATSIM’s public weather and network feeds need no account. TurnAround reads live METARs, online ATIS and every
            controller position at your departure and arrival airports.
          </p>
          <ul className="int-feature-list">
            <li><CheckCircle size={14} /> METAR reports for any airport</li>
            <li><CheckCircle size={14} /> Online ATIS text and information code</li>
            <li><CheckCircle size={14} /> Live VATSIM controllers with frequencies</li>
          </ul>
          <div className="int-card__actions">
            <button type="button" className="btn btn--ink btn--sm" onClick={() => void runTest('vatsim', 'vatsim', settings)} disabled={tests.vatsim.state === 'testing'}>
              {tests.vatsim.state === 'testing' ? <RefreshCw size={14} className="spin" /> : <Wifi size={14} />} Test connection
            </button>
            <a className="text-link" href="https://vatsim.net" target="_blank" rel="noreferrer">
              vatsim.net <ExternalLink size={12} />
            </a>
          </div>
          <TestResult status={tests.vatsim} />
        </section>

        <section className="card card--pad int-card">
          <div className="int-card__head">
            <span className="int-mark int-mark--ivao" aria-hidden="true">IV</span>
            <div>
              <h3 className="int-card__name">IVAO</h3>
              <p className="int-card__sub">Network ATC, online ATIS and direct METAR/TAF</p>
            </div>
            <span className="tag tag--outline">Optional API key</span>
          </div>
          <p className="int-card__desc">
            The IVAO public feed gives live controllers, pilots and online ATIS without a key, and TurnAround can pull a METAR
            from an online ATIS. For direct IVAO METAR and TAF at any airport, add your free IVAO API key.
          </p>
          <div className="int-card__form">
            <KeyInput
              id="ivao-key"
              label="IVAO API key"
              value={ivaoDraft}
              onChange={(value) => setIvaoDraft(value)}
              placeholder="Paste your IVAO API key"
              show={Boolean(showKeys.ivao)}
              onToggleShow={() => toggleShow('ivao')}
              hint="Stored in this browser only. Used by your local server for IVAO weather requests."
            />
            <div className="int-card__actions">
              <button type="button" className="btn btn--ink btn--sm" onClick={testIvao} disabled={tests.ivao.state === 'testing'}>
                {tests.ivao.state === 'testing' ? <RefreshCw size={14} className="spin" /> : <KeyRound size={14} />}
                {ivaoDirty ? 'Save key & test' : 'Test connection'}
              </button>
              {settings.ivaoApiKey && (
                <button type="button" className="btn btn--ghost btn--sm" onClick={clearIvaoKey}>
                  Remove key
                </button>
              )}
              <a className="text-link" href="https://developers.ivao.aero/" target="_blank" rel="noreferrer">
                Get a free key <ExternalLink size={12} />
              </a>
            </div>
            <TestResult status={tests.ivao} />
          </div>
        </section>

        <section className="card card--pad int-card">
          <div className="int-card__head">
            <span className="int-mark int-mark--si" aria-hidden="true">SI</span>
            <div>
              <h3 className="int-card__name">SayIntentions</h3>
              <p className="int-card__sub">SAPI weather, ATIS and active runway</p>
            </div>
            <span className="tag tag--outline">API key + developer key</span>
          </div>
          <p className="int-card__desc">
            SayIntentions weather comes from its SAPI service and needs two keys: your SayIntentions pilot API key and a SAPI
            developer key. If the SayIntentions client is running on this PC, TurnAround can also read the API key from its
            local flight feed.
          </p>
          <div className="int-card__form">
            <div className="input-row">
              <KeyInput
                id="si-api-key"
                label="SayIntentions API key"
                value={siApiDraft}
                onChange={(value) => setSiApiDraft(value)}
                placeholder="Pilot API key"
                show={Boolean(showKeys.siApi)}
                onToggleShow={() => toggleShow('siApi')}
              />
              <KeyInput
                id="si-dev-key"
                label="SAPI developer key"
                value={siDevDraft}
                onChange={(value) => setSiDevDraft(value)}
                placeholder="X-Developer-Key"
                show={Boolean(showKeys.siDev)}
                onToggleShow={() => toggleShow('siDev')}
              />
            </div>
            <details className="int-help">
              <summary><Info size={13} /> Where do I find these keys?</summary>
              <p>
                Your pilot API key is in your SayIntentions account or portal. The SAPI developer key is issued by SayIntentions
                for API access and is sent in the <code>X-Developer-Key</code> header. Both keys stay in this browser and are
                sent only to your local TurnAround server when you request weather.
              </p>
            </details>
            <div className="int-card__actions">
              <button type="button" className="btn btn--ink btn--sm" onClick={testSayIntentions} disabled={tests.sayintentions.state === 'testing'}>
                {tests.sayintentions.state === 'testing' ? <RefreshCw size={14} className="spin" /> : <KeyRound size={14} />}
                {siDirty ? 'Save keys & test' : 'Test connection'}
              </button>
              {(settings.sayIntentionsApiKey || settings.sayIntentionsDevKey) && (
                <button type="button" className="btn btn--ghost btn--sm" onClick={clearSayIntentionsKeys}>
                  Remove keys
                </button>
              )}
              <a className="text-link" href="https://p2.sayintentions.ai/p2/docs" target="_blank" rel="noreferrer">
                SayIntentions API docs <ExternalLink size={12} />
              </a>
            </div>
            <TestResult status={tests.sayintentions} />
          </div>
        </section>

        <section className="card card--pad int-card">
          <div className="int-card__head">
            <span className="int-mark int-mark--batc" aria-hidden="true">BA</span>
            <div>
              <h3 className="int-card__name">BeyondATC</h3>
              <p className="int-card__sub">Local ACARS weather and ATIS from this PC</p>
            </div>
            <span className="tag tag--brand">Local · no keys</span>
          </div>
          <p className="int-card__desc">
            BeyondATC exposes a local weather service while it runs. TurnAround calls it on your own computer — no keys and no
            cloud account. When BeyondATC is closed, Auto moves on to the next available source.
          </p>
          <div className="int-port">
            <span>Local endpoints</span>
            <code>127.0.0.1:57698/acars/metar/&#123;ICAO&#125;</code>
            <code>127.0.0.1:57698/acars/atis/&#123;ICAO&#125;</code>
          </div>
          <ul className="int-feature-list">
            <li><CheckCircle size={14} /> Start BeyondATC on the same PC as TurnAround</li>
            <li><CheckCircle size={14} /> Enable its local ACARS / CPDLC weather service</li>
            <li><CheckCircle size={14} /> Select BeyondATC in a briefing, or leave weather on Auto</li>
          </ul>
          <div className="int-card__actions">
            <button
              type="button"
              className="btn btn--ink btn--sm"
              onClick={() => void runTest('beyondatc', 'beyondatc', settings)}
              disabled={tests.beyondatc.state === 'testing'}
            >
              {tests.beyondatc.state === 'testing' ? <RefreshCw size={14} className="spin" /> : <Wifi size={14} />} Test local connection
            </button>
          </div>
          <TestResult status={tests.beyondatc} />
        </section>
      </div>

      <section className="card card--pad int-data">
        <div className="int-data__copy">
          <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Data &amp; privacy</div>
          <h2 className="section-title" style={{ marginTop: 8 }}>Your career stays on this PC</h2>
          <p className="section-sub">
            TurnAround has no account system and no cloud database. Your career, logbook and ledger are saved in a local file on
            this PC, with a browser copy kept as a cache. To move to a new PC, download a career backup and restore it there. The
            backup includes your career and the local telemetry signing key, so verified PIREPs still validate after import.
            Keep the backup private and do not share it. API keys stay in this browser and are never included.
          </p>
          <ul className="int-data__list">
            <li><ShieldCheck size={15} /> Career, logbook, ledger and active sector: saved in a local file on this PC</li>
            <li><ShieldCheck size={15} /> Career backup: JSON file with your progress and telemetry signing key</li>
            <li><ShieldCheck size={15} /> SimBrief, weather and network API keys: kept in this browser, never in a backup</li>
            <li><ShieldCheck size={15} /> Resetting your career keeps Integrations and API keys</li>
          </ul>
        </div>
        <div className="int-data__actions">
          <button type="button" className="btn btn--outline" onClick={() => void handleBackup()} disabled={backupBusy}>
            {backupBusy ? <RefreshCw size={15} className="spin" /> : <Download size={15} />}
            {backupBusy ? 'Preparing backup…' : 'Download career backup'}
          </button>
          <button type="button" className="btn btn--outline" onClick={openImportPicker} disabled={importBusy}>
            <Upload size={15} /> Restore from backup
          </button>
          <input
            ref={importInputRef}
            className="sr-only"
            type="file"
            accept=".json,application/json"
            onChange={(event) => void handleImportFile(event)}
            aria-label="Choose a career backup file"
          />
          <button type="button" className="btn btn--danger" onClick={() => setResetOpen(true)}>
            <RotateCcw size={15} /> Reset career
          </button>
          <span className="int-data__note">Backup file: JSON · telemetry key included · API keys excluded</span>
          {importError && !pendingImport && (
            <div className="callout callout--bad" role="alert" style={{ marginTop: 8 }}>
              <AlertTriangle size={15} />
              <span>{importError}</span>
            </div>
          )}
        </div>
      </section>

      <Modal
        open={Boolean(pendingImport)}
        onClose={() => {
          if (!importBusy) {
            setPendingImport(null);
            setImportError(null);
          }
        }}
        kicker="Restore backup"
        title="Replace your career with this backup?"
        size="sm"
        footer={
          <>
            <button
              type="button"
              className="btn btn--outline"
              disabled={importBusy}
              onClick={() => {
                setPendingImport(null);
                setImportError(null);
              }}
            >
              Keep current career
            </button>
            <button type="button" className="btn btn--primary" onClick={() => void confirmImport()} disabled={importBusy}>
              {importBusy ? <RefreshCw size={14} className="spin" /> : <Upload size={14} />}
              {importBusy ? 'Restoring…' : 'Restore career'}
            </button>
          </>
        }
      >
        {pendingImport && (
          <>
            <p>
              <strong>{pendingImport.backup.career.pilot.name}</strong> · {pendingImport.backup.career.pilot.hours.toFixed(1)} h ·{' '}
              {pendingImport.backup.career.pilot.flights} sectors · {pendingImport.backup.career.log.length} PIREP
              {pendingImport.backup.career.log.length === 1 ? '' : 's'}
            </p>
            <p className="muted">
              Exported {pendingImport.backup.exportedAt ? formatDate(pendingImport.backup.exportedAt, true) : 'date unknown'} ·{' '}
              {pendingImport.filename}
            </p>
            <div className="callout callout--info" style={{ marginTop: 14 }}>
              <Info size={15} />
              <span>
                This replaces your current career on this PC, including the local career file. Your API keys stay saved.{' '}
                {pendingImport.backup.telemetryKey
                  ? 'The backup includes its telemetry signing key, so verified PIREPs keep working on this PC.'
                  : 'This backup has no telemetry signing key. Verified PIREPs in it cannot be checked unless the current PC already has its key.'}
              </span>
            </div>
            {importError && (
              <div className="callout callout--bad" role="alert" style={{ marginTop: 12 }}>
                <AlertTriangle size={15} />
                <span>{importError}</span>
              </div>
            )}
          </>
        )}
      </Modal>

      <Modal
        open={resetOpen}
        onClose={() => setResetOpen(false)}
        kicker="Danger zone"
        title="Reset your career?"
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--outline" onClick={() => setResetOpen(false)}>
              Keep my career
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                setResetOpen(false);
                onResetCareer();
              }}
            >
              Reset career
            </button>
          </>
        }
      >
        <p className="muted">
          This permanently deletes your pilot profile, {career.pilot.flights} career sectors, {career.log.length} PIREP
          {career.log.length === 1 ? '' : 's'}, ledger and {career.activeFlight ? 'active sector' : 'saved progress'} from this
          PC, including the local career file. You will return to the setup screen.
        </p>
        <div className="callout callout--info" style={{ marginTop: 14 }}>
          <Info size={15} />
          <span>Integrations stay saved: your SimBrief Pilot ID, weather default and API keys are kept.</span>
        </div>
      </Modal>
    </>
  );
}

export default IntegrationsView;
