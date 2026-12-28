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
  Coins,
  Languages,
  Upload,
  Wifi,
  WifiOff,
} from 'lucide-react';
import type { CareerBackupFile, CareerState, IntegrationSettings, TelemetryStatus, WeatherSourceId } from '../types';
import { parseCareerBackup } from '../lib/storage';
import { requestWeather } from '../lib/api';
import { WEATHER_SOURCE_OPTIONS } from '../lib/weather';
import { formatDate, formatDuration, timeAgo } from '../lib/aviation';
import { CURRENCY_OPTIONS, LOCALE_OPTIONS, formatNumber, isCurrencyCode, isLocaleCode } from '../lib/locale';
import { t, type TranslationKey } from '../lib/i18n';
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

const WEATHER_HINT_KEYS: Record<WeatherSourceId, TranslationKey> = {
  auto: 'weather.source.auto.hint',
  sayintentions: 'weather.source.sayintentions.hint',
  beyondatc: 'weather.source.beyondatc.hint',
  vatsim: 'weather.source.vatsim.hint',
  ivao: 'weather.source.ivao.hint',
};

function weatherSourceName(id: WeatherSourceId, fallback: string): string {
  return id === 'auto' ? t('weather.source.auto') : fallback;
}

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
      <span>{status.state === 'testing' ? t('settings.test.testing') : status.message}</span>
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
          aria-label={show ? t('settings.keyInput.hideLabel', { label }) : t('settings.keyInput.showLabel', { label })}
          title={show ? t('common.hide') : t('common.show')}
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
      setSimbriefError(t('settings.simbrief.invalidId'));
      return;
    }
    setSimbriefError(null);
    setSimbriefSaving(true);
    const result = await onSaveSimbrief(id);
    setSimbriefSaving(false);
    if (result.ok) {
      setSimbriefDraft(id);
      toast(
        id
          ? id === settings.simbriefUserId
            ? t('settings.simbrief.toastRefreshed')
            : t('settings.simbrief.toastConnected')
          : t('settings.simbrief.toastRemoved'),
        'success',
      );
    } else {
      setSimbriefError(result.error ?? t('settings.simbrief.loadFailed'));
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
          setTest(kind, { state: 'fail', message: network?.error ?? t('settings.vatsim.testOffline') });
        } else if (airport?.available) {
          setTest(kind, {
            state: 'ok',
            message: t('settings.vatsim.testOk', {
              pilots: formatNumber(network.pilotsOnline),
              controllers: formatNumber(network.totalControllers),
            }),
          });
        } else {
          setTest(kind, {
            state: 'warn',
            message: t('settings.vatsim.testWarn', { pilots: formatNumber(network.pilotsOnline), note }),
          });
        }
        return;
      }

      if (kind === 'ivao') {
        const network = result.network.ivao;
        if (!network?.connected) {
          setTest(kind, { state: 'fail', message: network?.error ?? t('settings.ivao.testOffline') });
        } else if (airport?.available) {
          setTest(kind, {
            state: 'ok',
            message: nextSettings.ivaoApiKey
              ? t('settings.ivao.testOkKey', { pilots: formatNumber(network.pilotsOnline) })
              : t('settings.ivao.testOkAtis', { pilots: formatNumber(network.pilotsOnline) }),
          });
        } else if (/rejected the API key/i.test(note)) {
          setTest(kind, { state: 'fail', message: note });
        } else if (nextSettings.ivaoApiKey) {
          setTest(kind, {
            state: 'warn',
            message: t('settings.ivao.testWarnDirect', { pilots: formatNumber(network.pilotsOnline), note }),
          });
        } else {
          setTest(kind, {
            state: 'warn',
            message: t('settings.ivao.testWarnNoAtis', { pilots: formatNumber(network.pilotsOnline) }),
          });
        }
        return;
      }

      if (kind === 'sayintentions') {
        if (airport?.available) {
          setTest(kind, {
            state: 'ok',
            message: t('settings.si.testOk'),
          });
        } else {
          setTest(kind, { state: 'fail', message: note || t('settings.si.testFail') });
        }
        return;
      }

      if (kind === 'beyondatc') {
        if (airport?.available) {
          setTest(kind, {
            state: 'ok',
            message: airport.atis ? t('settings.batc.testOkAtis') : t('settings.batc.testOkNoAtis'),
          });
        } else {
          setTest(kind, {
            state: 'warn',
            message: note || t('settings.batc.testWarn'),
          });
        }
      }
    } catch (error) {
      setTest(kind, { state: 'fail', message: error instanceof Error ? error.message : t('settings.test.failed') });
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
    toast(t('settings.ivao.keyRemoved'), 'info');
  }

  function clearSayIntentionsKeys() {
    const next = { ...settings, sayIntentionsApiKey: '', sayIntentionsDevKey: '' };
    onSettingsChange(next);
    setSiApiDraft('');
    setSiDevDraft('');
    setTest('sayintentions', { state: 'idle' });
    toast(t('settings.si.keysRemoved'), 'info');
  }

  async function handleBackup() {
    setBackupBusy(true);
    try {
      const { filename } = await onExportCareer();
      toast(t('settings.data.backupDownloaded', { filename }), 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : t('settings.data.exportFailed'), 'error');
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
      const message = t('settings.data.tooLarge');
      setImportError(message);
      toast(message, 'error');
      return;
    }
    try {
      const backup = parseCareerBackup(await file.text());
      setPendingImport({ filename: file.name, backup });
    } catch (error) {
      const message = error instanceof Error ? error.message : t('settings.data.readFailed');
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
      toast(t('settings.data.restored', { filename }), 'success');
    } else {
      setImportError(result.error ?? t('settings.data.restoreFailed'));
    }
  }

  const briefingsUsingDefault = WEATHER_SOURCE_OPTIONS.find((option) => option.id === settings.defaultWeatherSource);
  const defaultWeatherLabel = briefingsUsingDefault
    ? weatherSourceName(briefingsUsingDefault.id, briefingsUsingDefault.label)
    : '';
  const defaultWeatherHint = briefingsUsingDefault ? t(WEATHER_HINT_KEYS[briefingsUsingDefault.id]) : '';
  const sessionLabel = telemetry?.session
    ? ({
        waiting: t('settings.msfs.sessionWaiting'),
        airborne: t('settings.msfs.sessionAirborne'),
        rollout: t('settings.msfs.sessionRollout'),
        complete: t('settings.msfs.sessionComplete'),
        failed: t('settings.msfs.sessionFailed'),
      } as const)[telemetry.session.state]
    : '';
  const ivaoDirty = ivaoDraft.trim() !== settings.ivaoApiKey;
  const siDirty = siApiDraft.trim() !== settings.sayIntentionsApiKey || siDevDraft.trim() !== settings.sayIntentionsDevKey;

  return (
    <>
      <PageHeader
        kicker={t('settings.kicker')}
        title={t('settings.title')}
        subtitle={t('settings.subtitle')}
      />

      <section className="card card--pad int-prefs" aria-labelledby="prefs-title">
        <div className="int-prefs__head">
          <span className="int-prefs__icon" aria-hidden="true"><Coins size={20} /></span>
          <div>
            <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('settings.prefs.eyebrow')}</div>
            <h2 className="section-title" id="prefs-title" style={{ marginTop: 7 }}>{t('settings.prefs.title')}</h2>
            <p className="section-sub">{t('settings.prefs.subtitle')}</p>
          </div>
        </div>
        <div className="int-prefs__grid">
          <label className="field" htmlFor="setting-currency">
            <span className="field__label">{t('settings.prefs.currency')}</span>
            <select
              id="setting-currency"
              className="input select"
              value={settings.currency}
              onChange={(event) => {
                const value = event.target.value;
                if (!isCurrencyCode(value)) return;
                onSettingsChange({ ...settings, currency: value });
                toast(
                  t('settings.prefs.currencySet', {
                    label: CURRENCY_OPTIONS.find((option) => option.code === value)?.label ?? value,
                  }),
                  'info',
                );
              }}
            >
              {CURRENCY_OPTIONS.map((option) => (
                <option key={option.code} value={option.code}>{option.label}</option>
              ))}
            </select>
            <span className="field__hint">{t('settings.prefs.currencyHint')}</span>
          </label>
          <label className="field" htmlFor="setting-locale">
            <span className="field__label"><Languages size={13} /> {t('settings.prefs.locale')}</span>
            <select
              id="setting-locale"
              className="input select"
              value={settings.locale}
              onChange={(event) => {
                const value = event.target.value;
                if (!isLocaleCode(value)) return;
                onSettingsChange({ ...settings, locale: value });
                toast(
                  t('settings.prefs.localeSet', {
                    label: LOCALE_OPTIONS.find((option) => option.code === value)?.label ?? value,
                  }),
                  'info',
                );
              }}
            >
              {LOCALE_OPTIONS.map((option) => (
                <option key={option.code} value={option.code}>{option.label}</option>
              ))}
            </select>
            <span className="field__hint">{t('settings.prefs.localeHint')}</span>
          </label>
        </div>
      </section>

      <div className="int-default card">
        <div className="int-default__copy">
          <span className="int-default__icon"><Globe2 size={20} /></span>
          <div>
            <strong>{t('settings.weather.title')}</strong>
            <p>
              {t('settings.weather.desc')}{' '}
              {briefingsUsingDefault
                ? t('settings.weather.currently', { label: defaultWeatherLabel, hint: defaultWeatherHint })
                : ''}
            </p>
          </div>
        </div>
        <label className="field int-default__field" htmlFor="default-weather">
          <span className="sr-only">{t('settings.weather.selectLabel')}</span>
          <select
            id="default-weather"
            className="input select"
            value={settings.defaultWeatherSource}
            onChange={(event) => {
              const value = event.target.value as WeatherSourceId;
              onSettingsChange({ ...settings, defaultWeatherSource: value });
              const option = WEATHER_SOURCE_OPTIONS.find((entry) => entry.id === value);
              toast(
                t('settings.weather.set', {
                  label: option ? weatherSourceName(option.id, option.label) : value,
                }),
                'info',
              );
            }}
          >
            {WEATHER_SOURCE_OPTIONS.map((option) => (
              <option key={option.id} value={option.id}>
                {weatherSourceName(option.id, option.label)}
                {option.id === 'auto' ? t('settings.weather.recommendedSuffix') : ''}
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
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('settings.simbrief.eyebrow')}</div>
              <h2 className="section-title" style={{ marginTop: 7 }}>SimBrief</h2>
              <p className="section-sub">{t('settings.simbrief.desc')}</p>
            </div>
          </div>
          <div className="int-simbrief__status">
            {simbrief.loading ? (
              <span className="tag tag--neutral"><RefreshCw size={11} className="spin" /> {t('settings.simbrief.syncing')}</span>
            ) : simbrief.plan ? (
              <span className="tag tag--good"><CheckCircle size={11} /> {t('settings.simbrief.connected')}</span>
            ) : simbrief.error ? (
              <span className="tag tag--bad"><AlertTriangle size={11} /> {t('settings.simbrief.notSynced')}</span>
            ) : (
              <span className="tag tag--outline">{t('settings.simbrief.notLinked')}</span>
            )}
          </div>
        </div>

        <div className="int-simbrief__body">
          <form className="int-simbrief__form" onSubmit={handleSimbriefSubmit} noValidate>
            <label className="field" htmlFor="simbrief-pilot-id">
              <span className="field__label">{t('settings.simbrief.fieldLabel')} <small>{t('settings.simbrief.numbersOnly')}</small></span>
              <span className="int-simbrief__input-row">
                <input
                  id="simbrief-pilot-id"
                  className="input input--mono"
                  type="text"
                  inputMode="numeric"
                  pattern="[0-9]*"
                  maxLength={7}
                  placeholder={t('settings.simbrief.placeholder')}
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
                  {simbriefDraft.trim()
                    ? t('settings.simbrief.saveTest')
                    : settings.simbriefUserId
                      ? t('settings.simbrief.unlink')
                      : t('settings.simbrief.connect')}
                </button>
              </span>
              <span className="field__hint">
                {t('settings.simbrief.hintLead')}{' '}
                <a className="int-link" href="https://dispatch.simbrief.com/account" target="_blank" rel="noreferrer">
                  {t('settings.simbrief.accountSettings')} <ExternalLink size={11} />
                </a>
                {t('settings.simbrief.hintAfter')}
              </span>
            </label>

            {simbriefError && (
              <div className="callout callout--bad" role="alert">
                <AlertTriangle size={15} />
                <div>
                  <strong>{t('settings.simbrief.linkFailed')}</strong> {simbriefError}
                  <div style={{ marginTop: 8 }}>
                    <button type="button" className="btn btn--sm btn--outline" onClick={onRefreshSimbrief} disabled={simbrief.loading}>
                      <RefreshCw size={13} /> {t('common.retry')}
                    </button>
                  </div>
                </div>
              </div>
            )}
            {!simbriefError && simbrief.error && (
              <div className="callout callout--bad" role="alert">
                <AlertTriangle size={15} />
                <div>
                  <strong>{t('settings.simbrief.ofpFailed')}</strong> {simbrief.error}
                  <div style={{ marginTop: 8 }}>
                    <button type="button" className="btn btn--sm btn--outline" onClick={onRefreshSimbrief} disabled={simbrief.loading}>
                      <RefreshCw size={13} /> {t('common.retry')}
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
                    <span className="eyebrow eyebrow--plain">{t('settings.simbrief.latestOfp')}</span>
                    <strong className="int-ofp__route">
                      {simbrief.plan.origin.iata || simbrief.plan.origin.icao} → {simbrief.plan.destination.iata || simbrief.plan.destination.icao}
                    </strong>
                  </div>
                  <button type="button" className="icon-btn" onClick={onRefreshSimbrief} disabled={simbrief.loading} aria-label={t('settings.simbrief.refreshOfp')} title={t('settings.simbrief.refreshOfp')}>
                    <RefreshCw size={16} className={simbrief.loading ? 'spin' : ''} />
                  </button>
                </div>
                <div className="int-ofp__grid">
                  <div><span>{t('settings.simbrief.flight')}</span><strong className="mono">{simbrief.plan.airlineIcao} {simbrief.plan.flightNumber || simbrief.plan.callsign || '—'}</strong></div>
                  <div><span>{t('settings.simbrief.aircraft')}</span><strong>{simbrief.plan.aircraft.name || simbrief.plan.aircraft.icao || '—'}</strong></div>
                  <div><span>{t('settings.simbrief.blockTime')}</span><strong>{simbrief.plan.blockMinutes ? formatDuration(simbrief.plan.blockMinutes) : '—'}</strong></div>
                  <div><span>{t('settings.simbrief.generated')}</span><strong>{simbrief.plan.generatedAt ? formatDate(simbrief.plan.generatedAt) : '—'}</strong></div>
                </div>
                <div className="int-ofp__route-text">
                  <span>{t('settings.simbrief.route')}</span>
                  <code>{simbrief.plan.route || t('settings.simbrief.noRoute')}</code>
                </div>
                <div className="int-ofp__foot">
                  <span className="mono">{t('settings.simbrief.fetched', { ago: timeAgo(simbrief.plan.fetchedAt) })}</span>
                  <div className="int-ofp__links">
                    {simbrief.plan.pdfUrl && (
                      <a className="text-link" href={simbrief.plan.pdfUrl} target="_blank" rel="noreferrer">
                        {t('settings.simbrief.ofpPdf')} <ExternalLink size={12} />
                      </a>
                    )}
                    <a className="text-link" href={`https://dispatch.simbrief.com/?pilotid=${encodeURIComponent(simbrief.plan.userId)}`} target="_blank" rel="noreferrer">
                      {t('settings.simbrief.openSimbrief')} <ExternalLink size={12} />
                    </a>
                  </div>
                </div>
              </>
            ) : simbrief.loading ? (
              <div className="int-simbrief__skeleton" aria-busy="true" aria-label={t('settings.simbrief.loadingOfp')}>
                <div className="skeleton" style={{ width: '40%', height: 14 }} />
                <div className="skeleton" style={{ width: '70%', height: 30, marginTop: 12 }} />
                <div className="skeleton" style={{ width: '100%', height: 42, marginTop: 14 }} />
              </div>
            ) : (
              <div className="int-simbrief__empty">
                <span className="int-simbrief__empty-icon"><Sparkles size={22} /></span>
                <h3>{t('settings.simbrief.emptyTitle')}</h3>
                <p>{t('settings.simbrief.emptyText')}</p>
              </div>
            )}
          </div>
        </div>
      </section>

      <section className="card card--pad int-telemetry">
        <div className="int-card__head">
          <span className="int-mark int-mark--telemetry" aria-hidden="true">MS</span>
          <div>
            <h3 className="int-card__name">{t('settings.msfs.title')}</h3>
            <p className="int-card__sub">{t('settings.msfs.sub')}</p>
          </div>
          {telemetry?.connected ? (
            <span className="tag tag--good"><CheckCircle size={11} /> {t('settings.msfs.tagConnected')}</span>
          ) : telemetry && !telemetry.supported ? (
            <span className="tag tag--outline">{t('settings.msfs.tagWindowsOnly')}</span>
          ) : (
            <span className="tag tag--outline"><WifiOff size={11} /> {t('settings.msfs.tagWaiting')}</span>
          )}
        </div>
        <p className="int-card__desc">{t('settings.msfs.desc')}</p>
        <div className="int-telemetry__status">
          <div>
            <span>{t('settings.msfs.status')}</span>
            <strong>
              {telemetry?.connected
                ? t('settings.msfs.connectedTo', { sim: telemetry.sim ?? 'MSFS' })
                : telemetry?.supported
                  ? t('settings.msfs.waitingFor')
                  : telemetry
                    ? t('settings.msfs.notSupported')
                    : t('settings.msfs.unreachable')}
            </strong>
          </div>
          <div>
            <span>{t('settings.msfs.tracking')}</span>
            <strong>
              {telemetry?.session
                ? `${telemetry.session.origin} → ${telemetry.session.destination} · ${sessionLabel}`
                : t('settings.msfs.noSector')}
            </strong>
          </div>
          <div>
            <span>{t('settings.msfs.lastSample')}</span>
            <strong>{telemetry?.lastSampleAt ? timeAgo(telemetry.lastSampleAt) : '—'}</strong>
          </div>
        </div>
        {telemetry?.error && (
          <div className="callout callout--info" style={{ marginTop: 12 }}>
            <Info size={15} />
            <span>{telemetry.supported ? telemetry.error : t('nav.msfsTitleUnsupported')}</span>
          </div>
        )}
        <ul className="int-feature-list">
          <li><CheckCircle size={14} /> {t('settings.msfs.feature1')}</li>
          <li><CheckCircle size={14} /> {t('settings.msfs.feature2')}</li>
          <li><CheckCircle size={14} /> {t('settings.msfs.feature3')}</li>
          <li><CheckCircle size={14} /> {t('settings.msfs.feature4')}</li>
        </ul>
      </section>

      <div className="int-grid">
        <section className="card card--pad int-card">
          <div className="int-card__head">
            <span className="int-mark int-mark--vatsim" aria-hidden="true">VS</span>
            <div>
              <h3 className="int-card__name">VATSIM</h3>
              <p className="int-card__sub">{t('settings.vatsim.sub')}</p>
            </div>
            <span className="tag tag--good">{t('settings.vatsim.tag')}</span>
          </div>
          <p className="int-card__desc">{t('settings.vatsim.desc')}</p>
          <ul className="int-feature-list">
            <li><CheckCircle size={14} /> {t('settings.vatsim.feature1')}</li>
            <li><CheckCircle size={14} /> {t('settings.vatsim.feature2')}</li>
            <li><CheckCircle size={14} /> {t('settings.vatsim.feature3')}</li>
          </ul>
          <div className="int-card__actions">
            <button type="button" className="btn btn--ink btn--sm" onClick={() => void runTest('vatsim', 'vatsim', settings)} disabled={tests.vatsim.state === 'testing'}>
              {tests.vatsim.state === 'testing' ? <RefreshCw size={14} className="spin" /> : <Wifi size={14} />} {t('settings.testConnection')}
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
              <p className="int-card__sub">{t('settings.ivao.sub')}</p>
            </div>
            <span className="tag tag--outline">{t('settings.ivao.tag')}</span>
          </div>
          <p className="int-card__desc">{t('settings.ivao.desc')}</p>
          <div className="int-card__form">
            <KeyInput
              id="ivao-key"
              label={t('settings.ivao.keyLabel')}
              value={ivaoDraft}
              onChange={(value) => setIvaoDraft(value)}
              placeholder={t('settings.ivao.placeholder')}
              show={Boolean(showKeys.ivao)}
              onToggleShow={() => toggleShow('ivao')}
              hint={t('settings.ivao.keyHint')}
            />
            <div className="int-card__actions">
              <button type="button" className="btn btn--ink btn--sm" onClick={testIvao} disabled={tests.ivao.state === 'testing'}>
                {tests.ivao.state === 'testing' ? <RefreshCw size={14} className="spin" /> : <KeyRound size={14} />}
                {ivaoDirty ? t('settings.ivao.saveTest') : t('settings.testConnection')}
              </button>
              {settings.ivaoApiKey && (
                <button type="button" className="btn btn--ghost btn--sm" onClick={clearIvaoKey}>
                  {t('settings.ivao.removeKey')}
                </button>
              )}
              <a className="text-link" href="https://developers.ivao.aero/" target="_blank" rel="noreferrer">
                {t('settings.ivao.getKey')} <ExternalLink size={12} />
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
              <p className="int-card__sub">{t('settings.si.sub')}</p>
            </div>
            <span className="tag tag--outline">{t('settings.si.tag')}</span>
          </div>
          <p className="int-card__desc">{t('settings.si.desc')}</p>
          <div className="int-card__form">
            <div className="input-row">
              <KeyInput
                id="si-api-key"
                label={t('settings.si.apiKey')}
                value={siApiDraft}
                onChange={(value) => setSiApiDraft(value)}
                placeholder={t('settings.si.apiPlaceholder')}
                show={Boolean(showKeys.siApi)}
                onToggleShow={() => toggleShow('siApi')}
              />
              <KeyInput
                id="si-dev-key"
                label={t('settings.si.devKey')}
                value={siDevDraft}
                onChange={(value) => setSiDevDraft(value)}
                placeholder="X-Developer-Key"
                show={Boolean(showKeys.siDev)}
                onToggleShow={() => toggleShow('siDev')}
              />
            </div>
            <details className="int-help">
              <summary><Info size={13} /> {t('settings.si.helpSummary')}</summary>
              <p>
                {t('settings.si.helpBefore')} <code>X-Developer-Key</code> {t('settings.si.helpAfter')}
              </p>
            </details>
            <div className="int-card__actions">
              <button type="button" className="btn btn--ink btn--sm" onClick={testSayIntentions} disabled={tests.sayintentions.state === 'testing'}>
                {tests.sayintentions.state === 'testing' ? <RefreshCw size={14} className="spin" /> : <KeyRound size={14} />}
                {siDirty ? t('settings.si.saveKeys') : t('settings.testConnection')}
              </button>
              {(settings.sayIntentionsApiKey || settings.sayIntentionsDevKey) && (
                <button type="button" className="btn btn--ghost btn--sm" onClick={clearSayIntentionsKeys}>
                  {t('settings.si.removeKeys')}
                </button>
              )}
              <a className="text-link" href="https://p2.sayintentions.ai/p2/docs" target="_blank" rel="noreferrer">
                {t('settings.si.docs')} <ExternalLink size={12} />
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
              <p className="int-card__sub">{t('settings.batc.sub')}</p>
            </div>
            <span className="tag tag--brand">{t('settings.batc.tag')}</span>
          </div>
          <p className="int-card__desc">{t('settings.batc.desc')}</p>
          <div className="int-port">
            <span>{t('settings.batc.endpoints')}</span>
            <code>127.0.0.1:57698/acars/metar/&#123;ICAO&#125;</code>
            <code>127.0.0.1:57698/acars/atis/&#123;ICAO&#125;</code>
          </div>
          <ul className="int-feature-list">
            <li><CheckCircle size={14} /> {t('settings.batc.feature1')}</li>
            <li><CheckCircle size={14} /> {t('settings.batc.feature2')}</li>
            <li><CheckCircle size={14} /> {t('settings.batc.feature3')}</li>
          </ul>
          <div className="int-card__actions">
            <button
              type="button"
              className="btn btn--ink btn--sm"
              onClick={() => void runTest('beyondatc', 'beyondatc', settings)}
              disabled={tests.beyondatc.state === 'testing'}
            >
              {tests.beyondatc.state === 'testing' ? <RefreshCw size={14} className="spin" /> : <Wifi size={14} />} {t('settings.batc.testLocal')}
            </button>
          </div>
          <TestResult status={tests.beyondatc} />
        </section>
      </div>

      <section className="card card--pad int-data">
        <div className="int-data__copy">
          <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('settings.data.eyebrow')}</div>
          <h2 className="section-title" style={{ marginTop: 8 }}>{t('settings.data.title')}</h2>
          <p className="section-sub">{t('settings.data.desc')}</p>
          <ul className="int-data__list">
            <li><ShieldCheck size={15} /> {t('settings.data.item1')}</li>
            <li><ShieldCheck size={15} /> {t('settings.data.item2')}</li>
            <li><ShieldCheck size={15} /> {t('settings.data.item3')}</li>
            <li><ShieldCheck size={15} /> {t('settings.data.item4')}</li>
          </ul>
        </div>
        <div className="int-data__actions">
          <button type="button" className="btn btn--outline" onClick={() => void handleBackup()} disabled={backupBusy}>
            {backupBusy ? <RefreshCw size={15} className="spin" /> : <Download size={15} />}
            {backupBusy ? t('settings.data.preparing') : t('settings.data.download')}
          </button>
          <button type="button" className="btn btn--outline" onClick={openImportPicker} disabled={importBusy}>
            <Upload size={15} /> {t('settings.data.restoreFrom')}
          </button>
          <input
            ref={importInputRef}
            className="sr-only"
            type="file"
            accept=".json,application/json"
            onChange={(event) => void handleImportFile(event)}
            aria-label={t('settings.data.chooseFile')}
          />
          <button type="button" className="btn btn--danger" onClick={() => setResetOpen(true)}>
            <RotateCcw size={15} /> {t('settings.data.reset')}
          </button>
          <span className="int-data__note">{t('settings.data.note')}</span>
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
        kicker={t('settings.import.kicker')}
        title={t('settings.import.title')}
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
              {t('settings.import.keep')}
            </button>
            <button type="button" className="btn btn--primary" onClick={() => void confirmImport()} disabled={importBusy}>
              {importBusy ? <RefreshCw size={14} className="spin" /> : <Upload size={14} />}
              {importBusy ? t('settings.import.restoring') : t('settings.import.restore')}
            </button>
          </>
        }
      >
        {pendingImport && (
          <>
            <p>
              {t('settings.import.summary', {
                name: pendingImport.backup.career.pilot.name,
                hours: formatNumber(pendingImport.backup.career.pilot.hours, 1),
                sectors: formatNumber(pendingImport.backup.career.pilot.flights),
                pireps: formatNumber(pendingImport.backup.career.log.length),
              })}
            </p>
            <p className="muted">
              {t('settings.import.exported', {
                date: pendingImport.backup.exportedAt
                  ? formatDate(pendingImport.backup.exportedAt, true)
                  : t('settings.import.dateUnknown'),
                filename: pendingImport.filename,
              })}
            </p>
            <div className="callout callout--info" style={{ marginTop: 14 }}>
              <Info size={15} />
              <span>
                {t('settings.import.infoReplace')}{' '}
                {pendingImport.backup.telemetryKey
                  ? t('settings.import.infoKeyPresent')
                  : t('settings.import.infoKeyMissing')}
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
        kicker={t('settings.reset.kicker')}
        title={t('settings.reset.title')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--outline" onClick={() => setResetOpen(false)}>
              {t('settings.reset.keep')}
            </button>
            <button
              type="button" className="btn btn--danger"
              onClick={() => {
                setResetOpen(false);
                onResetCareer();
              }}
            >
              {t('settings.data.reset')}
            </button>
          </>
        }
      >
        <p className="muted">
          {t('settings.reset.body', {
            sectors: formatNumber(career.pilot.flights),
            pireps: formatNumber(career.log.length),
            tail: career.activeFlight ? t('settings.reset.activeSector') : t('settings.reset.savedProgress'),
          })}
        </p>
        <div className="callout callout--info" style={{ marginTop: 14 }}>
          <Info size={15} />
          <span>{t('settings.reset.info')}</span>
        </div>
      </Modal>
    </>
  );
}

export default IntegrationsView;
