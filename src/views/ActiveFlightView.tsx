import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle,
  CloudSun,
  ExternalLink,
  FileText,
  Flag,
  Gauge,
  Info,
  MapPin,
  Package,
  Plane,
  PlaneLanding,
  PlaneTakeoff,
  RefreshCw,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
  WifiOff,
} from 'lucide-react';
import type {
  Aircraft,
  CareerState,
  LandingMetrics,
  SimBriefPlan,
  TelemetryStatus,
} from '../types';
import { getAirport } from '../data/airports';
import { getAirline } from '../data/airlines';
import { AIRCRAFT, TYPE_RATINGS, matchSimAircraftTitle } from '../data/fleet';
import { getRoute } from '../data/networks';
import {
  computePay,
  pathwayPayMultiplier,
  formatAltitude,
  formatDate,
  formatDuration,
  formatHours,
  formatMoney,
  formatSignedMoney,
  gradeClass,
  gradeLanding,
  validateLandingMetrics,
} from '../lib/aviation';
import { getRank, type CompleteFlightResult } from '../lib/career';
import { formatSimBriefWeight, planMatchesRoute } from '../lib/weather';
import { liveFlightStatus, realismChecks } from '../lib/live-flight';
import { AirlineMark, GradeBadge, Modal, PageHeader, ProgressRing } from '../components/ui';

function simulatorTimeCallout(
  active: NonNullable<CareerState['activeFlight']>,
  telemetry: TelemetryStatus | null,
  originCity: string,
): { text: string; warn: boolean } | null {
  const localTime = active.plannedDepartureLocal;
  if (!localTime || !active.plannedDate) return null;
  const sync = telemetry?.timeSync;
  if (sync?.error) {
    const reason = sync.error.replace(/[.!?]\s*$/, '');
    return { text: `Could not set MSFS time to ${localTime} local. ${reason}. Set it manually in MSFS.`, warn: true };
  }
  if (sync?.appliedAt) {
    const clock = sync.simulatorClockUtc ? hmmZ(sync.simulatorClockUtc) : null;
    if (sync.clockMatches === true && clock) {
      return { text: `MSFS local time was set to ${localTime} at ${originCity} (${active.plannedDate}). The MSFS clock confirms it: ${clock}.`, warn: false };
    }
    if (sync.clockMatches === false && clock) {
      return { text: `TurnAround tried to set MSFS local time to ${localTime} at ${originCity} (${active.plannedDate}), but the MSFS clock reads ${clock}. Turn off Live Time in MSFS Flight Conditions if it is on, or set the time manually.`, warn: true };
    }
    return { text: `TurnAround sent MSFS local time ${localTime} at ${originCity} (${active.plannedDate}). Waiting for the MSFS clock to confirm it.`, warn: false };
  }
  if (telemetry && !telemetry.supported) {
    return { text: `Automatic MSFS time setting is not available on this PC. Set MSFS to ${localTime} local manually.`, warn: true };
  }
  if (!telemetry) {
    return { text: `The local server is unreachable, so MSFS time was not set. Set MSFS to ${localTime} local manually.`, warn: true };
  }
  if (telemetry.connected) {
    return { text: `Setting MSFS local time to ${localTime} at ${originCity}…`, warn: false };
  }
  return { text: `MSFS local time will be set to ${localTime} at ${originCity} when MSFS connects. You can also set it manually.`, warn: false };
}

interface SimBriefState {
  plan: SimBriefPlan | null;
  loading: boolean;
  error: string | null;
}

interface ActiveFlightViewProps {
  career: CareerState;
  simbrief: SimBriefState;
  result: CompleteFlightResult | null;
  telemetry: TelemetryStatus | null;
  onCompleteFlight: (metrics: LandingMetrics, remarks: string) => CompleteFlightResult;
  onDivertFlight: () => void;
  onRestartTelemetry: () => void | Promise<void>;
  onAbortFlight: () => void;
  onFinishDebrief: (view: 'overview' | 'logbook' | 'flights') => void;
}

interface FormState {
  fpm: string;
  speed: string;
  centerline: string;
  roll: string;
  tdz: string;
  bounces: string;
  remarks: string;
}

const EMPTY_FORM: FormState = {
  fpm: '',
  speed: '',
  centerline: '',
  roll: '',
  tdz: '',
  bounces: '0',
  remarks: '',
};

const PIREP_DRAFT_PREFIX = 'turnaround.pirepDraft.';

function loadPirepDraft(key: string): FormState {
  try {
    const raw = window.sessionStorage.getItem(key);
    if (!raw) return { ...EMPTY_FORM };
    const parsed = JSON.parse(raw) as Partial<Record<keyof FormState, unknown>>;
    const pick = (name: keyof FormState, fallback: string) =>
      typeof parsed?.[name] === 'string' ? (parsed[name] as string) : fallback;
    return {
      fpm: pick('fpm', ''),
      speed: pick('speed', ''),
      centerline: pick('centerline', ''),
      roll: pick('roll', ''),
      tdz: pick('tdz', ''),
      bounces: pick('bounces', '0'),
      remarks: pick('remarks', ''),
    };
  } catch {
    return { ...EMPTY_FORM };
  }
}

function clearPirepDraft(key: string | null): void {
  if (!key) return;
  try {
    window.sessionStorage.removeItem(key);
  } catch {
    // Storage may be unavailable.
  }
}

function hmmZ(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })}z`;
}

function buildMetrics(form: FormState, vref: number): { metrics: LandingMetrics | null; message: string | null } {
  const required: [keyof FormState, string][] = [
    ['fpm', 'touchdown rate'],
    ['speed', 'landing speed'],
    ['centerline', 'centerline offset'],
    ['roll', 'landing roll'],
    ['tdz', 'touchdown zone distance'],
  ];
  for (const [key, label] of required) {
    if (String(form[key]).trim() === '') return { metrics: null, message: `Enter your ${label}.` };
  }
  const metrics: LandingMetrics = {
    fpm: Number(form.fpm),
    speed: Number(form.speed),
    vref,
    centerlineFt: Number(form.centerline),
    rollFt: Number(form.roll),
    touchdownZoneFt: Number(form.tdz),
    bounces: Number(form.bounces),
  };
  const error = validateLandingMetrics(metrics);
  if (error) return { metrics: null, message: error };
  return { metrics, message: null };
}

function MetricField({
  label,
  unit,
  value,
  onChange,
  placeholder,
  hint,
  step,
  min,
  max,
}: {
  label: string;
  unit: string;
  value: string;
  onChange: (value: string) => void;
  placeholder: string;
  hint?: string;
  step?: string;
  min?: string;
  max?: string;
}) {
  return (
    <label className="field">
      <span className="field__label">
        {label} <small>{unit}</small>
      </span>
      <input
        className="input input--mono"
        type="number"
        inputMode="decimal"
        value={value}
        step={step ?? '1'}
        min={min ?? '0'}
        max={max}
        placeholder={placeholder}
        onChange={(event) => onChange(event.target.value)}
      />
      {hint && <span className="field__hint">{hint}</span>}
    </label>
  );
}

export function ActiveFlightView({
  career,
  simbrief,
  result,
  telemetry,
  onCompleteFlight,
  onDivertFlight,
  onRestartTelemetry,
  onAbortFlight,
  onFinishDebrief,
}: ActiveFlightViewProps) {
  const active = career.activeFlight;
  const draftKey = active ? `${PIREP_DRAFT_PREFIX}${active.startedAt}` : null;
  const [form, setForm] = useState<FormState>(() => (draftKey ? loadPirepDraft(draftKey) : { ...EMPTY_FORM }));
  const [submitError, setSubmitError] = useState<string | null>(null);
  const [abortOpen, setAbortOpen] = useState(false);
  const [manualOpen, setManualOpen] = useState(false);
  const connected = Boolean(telemetry?.connected);

  // Telemetry lock: when MSFS connects (or the sector changes), close manual fallback.
  useEffect(() => {
    setManualOpen(false);
  }, [active?.id, connected]);

  // Keep the PIREP form in sessionStorage so an automatic reload after an update does not
  // discard numbers the pilot has already typed. The draft is removed after filing.
  useEffect(() => {
    if (!draftKey) return;
    try {
      if (result) window.sessionStorage.removeItem(draftKey);
      else window.sessionStorage.setItem(draftKey, JSON.stringify(form));
    } catch {
      // Storage may be unavailable; the form still works in memory.
    }
  }, [form, draftKey, result]);

  const previewState = useMemo(() => {
    if (!active) return { metrics: null, message: null, landing: null };
    const aircraft = AIRCRAFT[active.aircraftCode];
    const { metrics, message } = buildMetrics(form, aircraft.vref);
    if (!metrics) return { metrics: null, message, landing: null };
    return { metrics, message: null, landing: gradeLanding(metrics, aircraft) };
  }, [form, active]);

  if (result) {
    return <Debrief result={result} onFinishDebrief={onFinishDebrief} />;
  }

  if (!active) return null;

  const route = getRoute(active.routeId);
  const airline = getAirline(active.airlineId);
  const aircraft = AIRCRAFT[active.aircraftCode];
  if (!route || !airline || !aircraft) {
    return (
      <div className="card">
        <div className="empty-state">
          <h3>Active sector data is incomplete</h3>
          <p>Abort this sector from the Flight Board and start a new one.</p>
        </div>
      </div>
    );
  }

  const rank = getRank(career.pilot.rankIndex);
  const origin = getAirport(active.origin);
  const destination = getAirport(active.destination);
  const timeCallout = simulatorTimeCallout(active, telemetry, origin?.city ?? active.origin);
  const simAircraftMatch = matchSimAircraftTitle(telemetry?.simAircraftTitle);
  const ratingModels = TYPE_RATINGS.find((rating) => rating.id === aircraft.ratingId)?.simModels ?? [];
  const alternate = getAirport(active.alternateIata);
  const basePay = computePay(route, airline, aircraft, rank, 0, pathwayPayMultiplier(career.pilot)).basePay;
  // Prefer the OFP snapshot saved when the sector started. Older saves fall back to the live plan.
  const simPlan =
    active.simbriefPlan ??
    (active.simbriefUsed && planMatchesRoute(simbrief.plan, route) ? simbrief.plan : null);
  const preview = previewState.landing;
  const supported = telemetry?.supported ?? false;
  const canDivert = !connected && !active.diversion && Boolean(active.alternateIata) && active.alternateIata !== active.destination;
  const windText = active.arrivalWind && active.arrivalWind.speedKt !== null
    ? `${active.arrivalWind.direction !== null ? `${String(active.arrivalWind.direction).padStart(3, '0')}° at ` : ''}${active.arrivalWind.speedKt} kt${active.arrivalWind.gustKt ? ` G ${active.arrivalWind.gustKt} kt` : ''}`
    : null;
  const session = telemetry?.session && telemetry.session.flightId === active.id ? telemetry.session : null;
  // Manual entry stays unverified. It is also available when automatic verification fails.
  const manualMode = (!connected || session?.state === 'failed') && manualOpen;
  const live = connected ? (telemetry?.live ?? null) : null;
  const telemetryTitle = !session
    ? 'Starting telemetry'
    : session.state === 'waiting'
      ? 'Waiting for takeoff'
      : session.state === 'airborne'
        ? 'Sector tracked live'
        : session.state === 'rollout'
          ? 'Landing recorded'
          : session.state === 'complete'
            ? 'PIREP ready'
            : 'Telemetry check failed';
  const telemetrySubtitle = !session
    ? `Arming telemetry for ${active.flightNo}. This only takes a moment.`
    : session.state === 'waiting'
      ? live
        ? `Armed for ${active.flightNo}. Start on the ground at ${active.origin} and take off.`
        : `Connected to ${telemetry?.sim ?? 'MSFS'}. Waiting for the first aircraft data sample from the simulator.`
      : session.state === 'airborne'
        ? `Following ${active.flightNo} to ${active.destination}. Keep flying; no numbers to write down.`
        : session.state === 'rollout'
          ? `Touchdown on runway ${session.runway?.ident ?? '—'}. Slowing to taxi speed files the PIREP.`
          : session.state === 'complete'
            ? 'Verified. Filing the PIREP now.'
            : 'This flight could not be verified automatically.';
  const liveStatus = live ? liveFlightStatus(live, session, route) : null;
  const realism = live && liveStatus ? realismChecks(live, liveStatus.phase) : [];
  const realismWarnings = realism.filter((check) => check.tone === 'warn').length;
  const realismGood = realism.filter((check) => check.tone === 'good').length;

  function update<K extends keyof FormState>(key: K, value: FormState[K]) {
    setForm((previous) => ({ ...previous, [key]: value }));
    setSubmitError(null);
  }

  function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { metrics, message } = buildMetrics(form, aircraft.vref);
    if (!metrics) {
      setSubmitError(message ?? 'Check your landing metrics and try again.');
      return;
    }
    try {
      setSubmitError(null);
      onCompleteFlight(metrics, form.remarks);
      clearPirepDraft(draftKey);
      setForm({ ...EMPTY_FORM });
    } catch (error) {
      setSubmitError(error instanceof Error ? error.message : 'Could not file the PIREP.');
    }
  }

  return (
    <>
      <PageHeader
        kicker={`Active sector · started ${hmmZ(active.startedAt)}`}
        title={`${active.origin} → ${active.destination}`}
        subtitle={
          <>
            <strong>{airline.name} {active.flightNo}</strong> · {aircraft.name} · {formatDuration(active.blockMinutes)} block ·{' '}
            {active.cargo ? 'Cargo flight' : 'Passenger flight'}
          </>
        }
        actions={
          <>
            <span className="active-badge">
              <span className="pulse-dot" /> Sector in progress
            </span>
            <button type="button" className="btn btn--danger btn--sm" onClick={() => setAbortOpen(true)}>
              Abort sector
            </button>
          </>
        }
      />

      {(active.diversion || active.delayMinutes) && (
        <div className={`callout ${active.diversion ? 'callout--warn' : 'callout--info'}`} style={{ marginBottom: 16 }}>
          <Info size={15} />
          <span>
            {active.diversion
              ? `Diversion in progress: ${active.diversion.originalDestination} → ${active.diversion.alternateIata}. The landing review is filed manually as unverified, and diversion pay is 80% of sector pay.`
              : `Delayed ${active.delayMinutes} min: ${active.delayReason ?? 'operational delay'}.${windText ? ` Arrival wind ${windText}${active.flightCategory ? ` · ${active.flightCategory}` : ''}.` : ''}`}
          </span>
        </div>
      )}

      <ol className="sector-steps" aria-label="Sector progress">
        <li className="sector-steps__item sector-steps__item--done">
          <span className="sector-steps__num"><CheckCircle size={15} /></span>
          <span><strong>Briefing</strong><small>Weather &amp; SimBrief saved</small></span>
        </li>
        <li className="sector-steps__item sector-steps__item--current">
          <span className="sector-steps__num">2</span>
          <span><strong>In flight</strong><small>Fly the sector in MSFS 2024</small></span>
        </li>
        <li className="sector-steps__item">
          <span className="sector-steps__num">3</span>
          <span><strong>File PIREP</strong><small>{connected ? 'Automatic from MSFS telemetry' : 'Auto-imports once MSFS connects'}</small></span>
        </li>
        <li className="sector-steps__item">
          <span className="sector-steps__num">4</span>
          <span><strong>Debrief</strong><small>Grade, pay &amp; promotion</small></span>
        </li>
      </ol>

      <div className="active-grid">
        <div className="active-main">
          <section className="card card--dark active-hero">
            <div className="active-hero__pattern" aria-hidden="true" />
            <div className="active-hero__top">
              <div className="active-hero__airline">
                <AirlineMark airline={airline} size="md" />
                <div>
                  <span className="active-hero__name">{airline.name}</span>
                  <span className="active-hero__flight mono">{active.flightNo} · {active.callsign}</span>
                </div>
              </div>
              <span className="tag tag--dark-glass">
                {active.cargo ? <Package size={11} /> : <Users size={11} />} {active.cargo ? 'Cargo' : 'Passenger'}
              </span>
            </div>

            <div className="active-hero__route">
              <div className="active-hero__port">
                <span className="active-hero__kicker mono">Departure · {origin?.icao}</span>
                <strong>{active.origin}</strong>
                <span>{origin?.name ?? ''}</span>
                <small>{origin?.city}, {origin?.country}</small>
              </div>
              <div className="active-hero__path" aria-hidden="true">
                <span className="active-hero__line" />
                <span className="active-hero__plane"><Plane size={20} /></span>
                <span className="active-hero__line" />
              </div>
              <div className="active-hero__port active-hero__port--right">
                <span className="active-hero__kicker mono">Arrival · {destination?.icao}</span>
                <strong>{active.destination}</strong>
                <span>{destination?.name ?? ''}</span>
                <small>{destination?.city}, {destination?.country}</small>
              </div>
            </div>

            <div className="active-hero__facts">
              <div><span>Aircraft</span><strong>{aircraft.name}</strong></div>
              <div><span>Block time</span><strong>{formatDuration(active.blockMinutes)}</strong></div>
              <div><span>Distance</span><strong>{active.distanceNm.toLocaleString('en-US')} nm</strong></div>
              <div><span>Cruise</span><strong>{formatAltitude(active.cruiseAltFt)}</strong></div>
              <div><span>Alternate</span><strong>{active.alternateIata}</strong></div>
              {active.plannedDepartureLocal && (
                <div><span>Planned departure</span><strong>{active.plannedDepartureLocal} local</strong></div>
              )}
              <div><span>Started</span><strong>{hmmZ(active.startedAt)}</strong></div>
            </div>
          </section>

          <div className="active-cards">
            <section className="card card--pad active-card">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Flight briefing</div>
                  <h3 className="section-title" style={{ marginTop: 8 }}>Saved at dispatch</h3>
                </div>
                <span className="tag tag--outline">Dispatch snapshot</span>
              </div>
              <dl className="detail-list">
                <div>
                  <dt>Aircraft &amp; target speed</dt>
                  <dd>{aircraft.name} <span className="mono">({active.aircraftCode})</span> · Vref {aircraft.vref} kt</dd>
                </div>
                <div>
                  <dt>Alternate</dt>
                  <dd>{active.alternateIata}{alternate ? ` · ${alternate.name}` : ''}</dd>
                </div>
                {active.plannedDepartureLocal && (
                  <div>
                    <dt>Planned departure</dt>
                    <dd>
                      <strong className="mono">{active.plannedDepartureLocal}</strong> local at {active.origin}
                      {active.plannedDate ? ` · ${active.plannedDate}` : ''}.{' '}
                      {active.plannedDate
                        ? 'TurnAround sets MSFS local time to this departure when you load into the flight.'
                        : 'Set MSFS time to match if you want that daylight.'}{' '}
                      The timetable is only a guide.
                    </dd>
                  </div>
                )}
                <div>
                  <dt>Base sector pay</dt>
                  <dd><strong>{formatMoney(basePay)}</strong> at {rank.name} rank, before landing bonus</dd>
                </div>
                <div>
                  <dt>Landing bonus</dt>
                  <dd>Up to 15% of base pay for a 90+ arrival · 8% for 80+ · 3% for 70+</dd>
                </div>
                <div>
                  <dt>Arrival conditions</dt>
                  <dd>
                    {active.conditions ?? 'No weather snapshot was saved. Check live weather before you fly.'}
                    {active.weatherSource && (
                      <span className="detail-list__tag">
                        <CloudSun size={12} /> {active.weatherSource}
                      </span>
                    )}
                  </dd>
                </div>
              </dl>
              <div className="callout callout--info active-note">
                <Info size={15} />
                <span>
                  TurnAround reads your aircraft directly from MSFS 2024 when SimConnect telemetry is connected. Fly the
                  sector from {active.origin} to {active.destination}; the PIREP files itself after touchdown and rollout. If
                  telemetry is not connected, manual entry stays available and is marked unverified.
                </span>
              </div>
              {timeCallout && (
                <div className={`callout ${timeCallout.warn ? 'callout--warn' : 'callout--info'} active-note`}>
                  <Info size={15} />
                  <span>{timeCallout.text}</span>
                </div>
              )}
              {ratingModels.length > 0 && (
                <p className="telemetry-note active-addons">
                  <Info size={13} /> Recognized MSFS add-ons for {aircraft.ratingId.toUpperCase()}:{' '}
                  {ratingModels
                    .map(
                      (model) =>
                        `${model.name} (${
                          model.source === 'freeware'
                            ? 'freeware'
                            : model.source === 'payware'
                              ? 'payware'
                              : model.source === 'included'
                                ? 'included'
                                : 'MSFS add-on'
                        })`,
                    )
                    .join(', ')}
                  . Freeware aircraft are valid for this type rating.
                </p>
              )}
            </section>

            <section className="card card--pad active-card">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> SimBrief OFP</div>
                  <h3 className="section-title" style={{ marginTop: 8 }}>
                    {simPlan ? 'Attached flight plan' : active.simbriefUsed ? 'Plan no longer matches' : 'No OFP attached'}
                  </h3>
                </div>
                {simPlan ? (
                  <span className="tag tag--good">Attached</span>
                ) : (
                  <span className="tag tag--outline">{active.simbriefUsed ? 'Changed' : 'Not used'}</span>
                )}
              </div>
              {simPlan ? (
                <>
                  <div className="sb-grid sb-grid--active">
                    <div>
                      <span>Callsign</span>
                      <strong className="mono">{simPlan.callsign || simPlan.flightNumber || '—'}</strong>
                    </div>
                    <div>
                      <span>Registration</span>
                      <strong className="mono">{simPlan.aircraft.registration || '—'}</strong>
                    </div>
                    <div>
                      <span>Cruise</span>
                      <strong>{simPlan.cruiseAltitudeFt ? formatAltitude(simPlan.cruiseAltitudeFt) : '—'}</strong>
                      <small>Cost index {simPlan.costIndex || '—'}</small>
                    </div>
                    <div>
                      <span>Block time</span>
                      <strong>{simPlan.blockMinutes ? formatDuration(simPlan.blockMinutes) : '—'}</strong>
                      <small>{simPlan.distanceNm ? `${simPlan.distanceNm.toLocaleString('en-US')} nm` : '—'}</small>
                    </div>
                    <div>
                      <span>Fuel</span>
                      <strong>{formatSimBriefWeight(simPlan.fuelKg, simPlan.units)}</strong>
                    </div>
                    <div>
                      <span>Alternate</span>
                      <strong className="mono">{simPlan.alternate?.icao || '—'}</strong>
                    </div>
                  </div>
                  <div className="sb-route">
                    <span>Route</span>
                    <code>{simPlan.route || 'No route string.'}</code>
                  </div>
                  {simPlan.navlog.length > 0 && (
                    <div className="ofp-navlog">
                      <span className="ofp-navlog__label">Navlog fixes</span>
                      <div className="ofp-navlog__chips">
                        {simPlan.navlog.slice(0, 10).map((fix, index) => (
                          <span className="ofp-fix" key={`${fix.ident}-${index}`}>
                            <strong className="mono">{fix.ident}</strong>
                            {fix.altitudeFt ? <small className="mono">{formatAltitude(fix.altitudeFt)}</small> : null}
                          </span>
                        ))}
                        {simPlan.navlog.length > 10 && (
                          <span className="ofp-fix ofp-fix--more">+{simPlan.navlog.length - 10} more</span>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="sb-foot">
                    <span className="mono">OFP saved with this sector</span>
                    {simPlan.pdfUrl && (
                      <a className="text-link" href={simPlan.pdfUrl} target="_blank" rel="noreferrer">
                        <FileText size={13} /> Open OFP PDF <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <p className="active-muted">
                  {active.simbriefUsed
                    ? 'This sector was started with a matched SimBrief OFP, but the current SimBrief plan is different. You can still fly and file the sector.'
                    : 'This sector was started without a SimBrief OFP. That is fine — you can still file the PIREP. Link SimBrief in Integrations to attach OFPs to future flights.'}
                </p>
              )}
            </section>

            <section className="card card--pad active-card pirep-guide">
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> PIREP guide</div>
              <h3 className="section-title" style={{ marginTop: 8 }}>Reading your landing data</h3>
              <div className="pirep-guide__grid">
                <div>
                  <span className="pirep-guide__icon"><Gauge size={16} /></span>
                  <strong>Touchdown rate (fpm)</strong>
                  <p>Vertical speed at the moment of touchdown. 60–180 fpm is the ideal window.</p>
                </div>
                <div>
                  <span className="pirep-guide__icon"><PlaneLanding size={16} /></span>
                  <strong>Landing speed (kt)</strong>
                  <p>Speed over the threshold or at touchdown. Keep it within a few knots of Vref ({aircraft.vref} kt).</p>
                </div>
                <div>
                  <span className="pirep-guide__icon"><MapPin size={16} /></span>
                  <strong>Centerline offset (ft)</strong>
                  <p>Distance from the runway centerline at touchdown. 0 is perfect. Use 1–3 ft for a normal arrival.</p>
                </div>
                <div>
                  <span className="pirep-guide__icon"><Flag size={16} /></span>
                  <strong>Landing roll &amp; zone</strong>
                  <p>Roll is the distance from touchdown to taxi speed. Touchdown zone is the distance from the threshold. {aircraft.code} baseline roll: {aircraft.landingRollRef.toLocaleString('en-US')} ft.</p>
                </div>
              </div>
            </section>
          </div>
        </div>

        <aside className="active-side">
          {connected && !manualMode && (
            <section className="card pirep-card telemetry-card" aria-live="polite">
              <div className="pirep-card__head">
                <div>
                  <div className="eyebrow"><span className="eyebrow__tick" /> MSFS telemetry</div>
                  <h2 className="pirep-card__title">{telemetryTitle}</h2>
                  <p className="pirep-card__sub">{telemetrySubtitle}</p>
                </div>
                <span className="tag tag--good telemetry-status">
                  <span className="pulse-dot" /> Connected
                </span>
              </div>

              {telemetry?.error && (
                <div className="callout callout--bad" role="alert">
                  <AlertTriangle size={15} />
                  <span>{telemetry.error}</span>
                </div>
              )}

              {session?.state === 'failed' ? (
                <div className="callout callout--bad" role="alert">
                  <AlertTriangle size={15} />
                  <span>{session.failure?.message ?? 'Telemetry could not verify this flight.'}</span>
                </div>
              ) : (
                <>
                  {live && (
                    <>
                      {liveStatus && (
                        <div className="live-status" aria-label="Current flight status">
                          <div className="live-status__head">
                            <div>
                              <span className="live-status__label">Flight status</span>
                              <strong>{liveStatus.label}</strong>
                            </div>
                            {liveStatus.distanceToDestinationNm !== null && (
                              <div className="live-status__dest">
                                <strong className="mono">
                                  {liveStatus.distanceToDestinationNm.toLocaleString('en-US')} nm
                                </strong>
                                <span>
                                  to {active.destination}
                                  {liveStatus.eteMinutes !== null && !live.onGround
                                    ? ` · ~${formatDuration(liveStatus.eteMinutes)}`
                                    : ''}
                                </span>
                              </div>
                            )}
                          </div>
                          {liveStatus.progressPct !== null && (
                            <div
                              className="live-status__progress"
                              role="progressbar"
                              aria-label="Route progress"
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={liveStatus.progressPct}
                            >
                              <span style={{ width: `${liveStatus.progressPct}%` }} />
                            </div>
                          )}
                        </div>
                      )}
                      <div className="telemetry-live" aria-label="Live aircraft telemetry">
                        <div><span>IAS</span><strong className="mono">{live.iasKt} kt</strong></div>
                        <div><span>Ground speed</span><strong className="mono">{live.gsKt} kt</strong></div>
                        <div><span>Altitude AGL</span><strong className="mono">{live.aglFt.toLocaleString('en-US')} ft</strong></div>
                        <div><span>Vertical speed</span><strong className="mono">{live.vsFpm > 0 ? '+' : ''}{live.vsFpm} fpm</strong></div>
                        <div><span>Heading</span><strong className="mono">{String(live.heading).padStart(3, '0')}°</strong></div>
                        <div>
                          <span>Gear · flaps</span>
                          <strong className="mono">{live.gearDown ? 'Down' : 'Up'} · {live.flapsPercent}%</strong>
                        </div>
                      </div>
                      {liveStatus && realism.length > 0 && (
                        <div className="realism-panel" aria-label="Realism checks">
                          <div className="realism-panel__head">
                            <span className="eyebrow eyebrow--plain">Realism checks</span>
                            <span className={`tag ${realismWarnings > 0 ? 'tag--warn' : realismGood > 0 ? 'tag--good' : 'tag--outline'}`}>
                              {realismWarnings > 0
                                ? `${realismWarnings} to check`
                                : realismGood > 0
                                  ? 'All OK'
                                  : 'Monitoring'}
                            </span>
                          </div>
                          <ul className="realism-list">
                            {realism.map((check) => (
                              <li key={check.id} className={`realism-item realism-item--${check.tone}`}>
                                <span className="realism-item__mark" aria-hidden="true" />
                                <span className="realism-item__name">{check.label}</span>
                                <strong className="mono">{check.value}</strong>
                                <small>{check.note}</small>
                              </li>
                            ))}
                          </ul>
                        </div>
                      )}
                    </>
                  )}

                  {telemetry?.simAircraftTitle && (
                    <p className="telemetry-note telemetry-aircraft">
                      <Info size={13} /> MSFS aircraft: <strong>{telemetry.simAircraftTitle}</strong>
                      {simAircraftMatch
                        ? ` · recognized as ${simAircraftMatch.ratingName} (${simAircraftMatch.model.name}, ${
                            simAircraftMatch.model.source === 'freeware'
                              ? 'freeware'
                              : simAircraftMatch.model.source === 'payware'
                                ? 'payware'
                                : simAircraftMatch.model.source === 'included'
                                  ? 'included'
                                  : 'MSFS add-on'
                          }).`
                        : ' · not in the recognized add-on list.'}
                    </p>
                  )}

                  <ul className="telemetry-checks">
                    <li className={session?.aircraftTitle ? 'is-done' : 'is-current'}>
                      {session?.aircraftTitle ? <CheckCircle size={15} /> : <span className="telemetry-dot" />}
                      <span>
                        <strong>Aircraft check at takeoff</strong>
                        <small>
                          {session?.aircraftTitle
                            ? `${session.aircraftTitle} matches the ${TYPE_RATINGS.find((rating) => rating.id === aircraft.ratingId)?.name ?? aircraft.ratingId} rating.`
                            : `MSFS must report a ${TYPE_RATINGS.find((rating) => rating.id === aircraft.ratingId)?.name ?? aircraft.ratingId} aircraft at takeoff.`}
                        </small>
                      </span>
                    </li>
                    <li className={session?.takeoffAt ? 'is-done' : 'is-current'}>
                      {session?.takeoffAt ? <CheckCircle size={15} /> : <span className="telemetry-dot" />}
                      <span>
                        <strong>{session?.joinedInFlight ? 'Tracking from current position' : `Takeoff from ${active.origin}`}</strong>
                        <small>
                          {session?.joinedInFlight && session.takeoffAt
                            ? `Tracking joined this flight at ${hmmZ(session.takeoffAt)}. The takeoff happened before tracking started.`
                            : session?.takeoffAt
                              ? `Recorded at ${hmmZ(session.takeoffAt)}.`
                              : `Start on the ground at ${active.origin} and take off.`}
                        </small>
                      </span>
                    </li>
                    <li className={session?.touchdownAt ? 'is-done' : session?.state === 'airborne' ? 'is-current' : ''}>
                      {session?.touchdownAt ? <CheckCircle size={15} /> : <span className="telemetry-dot" />}
                      <span>
                        <strong>Landing on a {active.destination} runway</strong>
                        <small>
                          {session?.touchdownAt
                            ? `Touchdown on runway ${session.runway?.ident ?? '—'} at ${hmmZ(session.touchdownAt)}.`
                            : `Runway match, distance and position checks run automatically.`}
                        </small>
                      </span>
                    </li>
                    <li className={session?.state === 'complete' ? 'is-done' : session?.state === 'rollout' ? 'is-current' : ''}>
                      {session?.state === 'complete' ? <CheckCircle size={15} /> : <span className="telemetry-dot" />}
                      <span>
                        <strong>Rollout and automatic PIREP</strong>
                        <small>
                          {session?.state === 'rollout'
                            ? 'Slowing to taxi speed. The PIREP files when rollout ends.'
                            : 'Files automatically when you slow to taxi speed after landing.'}
                        </small>
                      </span>
                    </li>
                  </ul>

                  {session?.takeoffAt && (
                    <div className="telemetry-meta">
                      <span><strong className="mono">{session.pathNm.toLocaleString('en-US')} nm</strong> tracked</span>
                      <span><strong className="mono">{session.maxAglFt.toLocaleString('en-US')} ft</strong> max AGL</span>
                      {session.bounces > 0 && (
                        <span><strong className="mono">{session.bounces}</strong> bounce{session.bounces === 1 ? '' : 's'}</span>
                      )}
                    </div>
                  )}

                  <p className="telemetry-note">
                    <Info size={13} /> Manual entry is locked while MSFS telemetry is connected. TurnAround measures
                    touchdown rate, speed, centerline offset, roll and touchdown zone from the simulator.
                  </p>
                </>
              )}

              {session?.state === 'failed' && (
                <>
                  <button type="button" className="btn btn--ink btn--block" onClick={() => void onRestartTelemetry()}>
                    <RefreshCw size={15} /> Restart tracking
                  </button>
                  <button
                    type="button"
                    className="btn btn--outline btn--block"
                    style={{ marginTop: 8 }}
                    onClick={() => setManualOpen(true)}
                  >
                    <Flag size={15} /> Enter PIREP manually (unverified)
                  </button>
                </>
              )}
            </section>
          )}

          {!connected && !manualMode && (
            <section className="card pirep-card telemetry-card telemetry-card--offline" aria-live="polite">
              <div className="pirep-card__head">
                <div>
                  <div className="eyebrow"><span className="eyebrow__tick" /> MSFS telemetry</div>
                  <h2 className="pirep-card__title">{supported ? 'MSFS not detected' : 'Telemetry needs Windows'}</h2>
                  <p className="pirep-card__sub">
                    {supported
                      ? `Start MSFS 2024 and load a flight on the ground at ${active.origin}. Telemetry connects by itself and the PIREP imports after landing.`
                      : 'TurnAround reads MSFS telemetry only on Windows, where Microsoft Flight Simulator runs.'}
                  </p>
                </div>
                <span className="tag tag--outline"><WifiOff size={11} /> Offline</span>
              </div>

              {supported && telemetry?.error && (
                <p className="telemetry-error"><Info size={13} /> {telemetry.error}</p>
              )}

              {session?.state === 'failed' && (
                <div className="callout callout--bad" role="alert">
                  <AlertTriangle size={15} />
                  <span>{session.failure?.message ?? 'Telemetry could not verify this flight.'}</span>
                </div>
              )}

              {supported && session?.state !== 'failed' && (
                <ul className="telemetry-checks">
                  <li className="is-current">
                    <span className="telemetry-dot" />
                    <span>
                      <strong>Telemetry armed for {active.origin} → {active.destination}</strong>
                      <small>
                        {session
                          ? `Tracking session started ${hmmZ(session.armedAt)}. Waiting for MSFS to connect.`
                          : 'Preparing this sector for automatic import.'}
                      </small>
                    </span>
                  </li>
                </ul>
              )}

              <p className="telemetry-note">
                <Info size={13} /> Without telemetry you can still enter your landing data by hand. Manual PIREPs are marked
                unverified.
              </p>
              <button type="button" className="btn btn--outline btn--block" onClick={() => setManualOpen(true)}>
                <Flag size={15} /> Enter PIREP manually (unverified)
              </button>
            </section>
          )}

          {manualMode && (
          <form className="card pirep-card" onSubmit={handleSubmit} noValidate>
            <div className="pirep-card__head">
              <div>
                <div className="eyebrow"><span className="eyebrow__tick" /> Manual landing report</div>
                <h2 className="pirep-card__title">File manually</h2>
                <p className="pirep-card__sub">
                  {connected
                    ? 'Aircraft verification failed, so automatic filing is blocked. Enter the numbers from your landing; this PIREP is saved as unverified.'
                    : 'MSFS telemetry is offline. Enter the numbers from your landing; every metric is weighted into one score out of 100.'}
                </p>
              </div>
              <span className="pirep-card__vref">
                <small>Target Vref</small>
                <strong className="mono">{aircraft.vref} kt</strong>
              </span>
            </div>

            <div className="callout callout--warn" role="status">
              <AlertTriangle size={15} />
              <span>
                {connected
                  ? 'Aircraft verification failed. This PIREP is saved as '
                  : 'MSFS telemetry is not connected. This PIREP is saved as '}
                <strong>unverified</strong>: base sector pay only, no landing bonus, and the landing does not count toward
                your landing average or rank landing requirement.
                {windText && <> Arrival wind from dispatch: {windText}{active.flightCategory ? ` · ${active.flightCategory}` : ''}.</>}
              </span>
            </div>

            {canDivert && (
              <button type="button" className="btn btn--outline btn--block" style={{ marginBottom: 12 }} onClick={onDivertFlight}>
                <MapPin size={15} /> Divert to alternate {active.alternateIata} (80% pay)
              </button>
            )}

            <div className="pirep-form">
              <MetricField
                label="Touchdown rate"
                unit="fpm"
                value={form.fpm}
                onChange={(value) => update('fpm', value)}
                placeholder="e.g. 135"
                hint="Use the positive rate at touchdown."
                min="1"
                max="3000"
              />
              <MetricField
                label="Landing speed"
                unit="kt"
                value={form.speed}
                onChange={(value) => update('speed', value)}
                placeholder={`e.g. ${aircraft.vref}`}
                hint={`Aircraft Vref is ${aircraft.vref} kt.`}
                step="0.5"
                min="60"
                max="220"
              />
              <MetricField
                label="Centerline offset"
                unit="ft"
                value={form.centerline}
                onChange={(value) => update('centerline', value)}
                placeholder="e.g. 2.0"
                hint="0 = on the stripes."
                step="0.1"
                min="0"
                max="200"
              />
              <MetricField
                label="Landing roll"
                unit="ft"
                value={form.roll}
                onChange={(value) => update('roll', value)}
                placeholder={`e.g. ${aircraft.landingRollRef}`}
                hint={`${aircraft.code} baseline ${aircraft.landingRollRef.toLocaleString('en-US')} ft.`}
                step="10"
                min="500"
                max="12000"
              />
              <MetricField
                label="Touchdown zone"
                unit="ft from threshold"
                value={form.tdz}
                onChange={(value) => update('tdz', value)}
                placeholder="e.g. 1350"
                hint="Distance from the runway threshold to touchdown."
                step="10"
                min="0"
                max="10000"
              />
              <label className="field">
                <span className="field__label">Bounces <small>after touchdown</small></span>
                <select
                  className="input select"
                  value={form.bounces}
                  onChange={(event) => update('bounces', event.target.value)}
                >
                  <option value="0">0 — smooth</option>
                  <option value="1">1 — one skip</option>
                  <option value="2">2 — two skips</option>
                  <option value="3">3 — several skips</option>
                  <option value="4">4 — very bouncy</option>
                  <option value="5">5 — unstable</option>
                </select>
                <span className="field__hint">Each bounce costs 8 points, up to 30.</span>
              </label>
              <label className="field pirep-form__wide">
                <span className="field__label">Remarks <small>Optional</small></span>
                <textarea
                  className="input"
                  rows={3}
                  maxLength={400}
                  placeholder="How was the approach and arrival? Winds, runway, technique…"
                  value={form.remarks}
                  onChange={(event) => update('remarks', event.target.value)}
                />
              </label>
            </div>

            <div className={`pirep-preview ${preview ? `pirep-preview--${gradeClass(preview.overall)}` : ''}`} aria-live="polite">
              {preview ? (
                <>
                  <div className="pirep-preview__top">
                    <GradeBadge grade={preview.grade} overall={preview.overall} size="lg" />
                    <div className="pirep-preview__copy">
                      <span className="eyebrow eyebrow--plain">Live grade preview</span>
                      <strong>{preview.label} · {preview.overall}<small>/100</small></strong>
                      <p>{preview.summary}</p>
                    </div>
                  </div>
                  <div className="pirep-preview__bars">
                    {preview.subscores.map((subscore) => (
                      <div className="mini-bar" key={subscore.key}>
                        <span className="mini-bar__label">{subscore.label}</span>
                        <span className="mini-bar__track"><i style={{ width: `${subscore.score}%` }} /></span>
                        <span className="mini-bar__value mono">{subscore.score}</span>
                      </div>
                    ))}
                    {preview.bouncePenalty > 0 && (
                      <div className="mini-bar mini-bar--penalty">
                        <span className="mini-bar__label">Bounce penalty</span>
                        <span className="mini-bar__track"><i style={{ width: `${Math.min(100, preview.bouncePenalty * 2)}%` }} /></span>
                        <span className="mini-bar__value mono">-{preview.bouncePenalty}</span>
                      </div>
                    )}
                  </div>
                </>
              ) : (
                <div className="pirep-preview__empty">
                  <span className="pirep-preview__empty-icon"><Gauge size={22} /></span>
                  <div>
                    <strong>Your live grade appears here</strong>
                    <p>Fill in the five landing metrics to preview your score before you file.</p>
                  </div>
                </div>
              )}
            </div>

            {submitError && (
              <div className="callout callout--bad" role="alert">
                <AlertTriangle size={15} />
                <span>{submitError}</span>
              </div>
            )}

            <button type="submit" className="btn btn--primary btn--lg btn--block pirep-submit">
              <Flag size={17} /> Submit unverified PIREP
            </button>
            <p className="pirep-submit__hint">
              Unverified: base pay {formatMoney(basePay)} only, no landing bonus. Grades below 60 incur a {formatMoney(2000)}{' '}
              landing review fee.
            </p>
            <button type="button" className="btn btn--ghost btn--sm btn--block" onClick={() => setManualOpen(false)}>
              Back to automatic telemetry
            </button>
          </form>
          )}
        </aside>
      </div>

      <Modal
        open={abortOpen}
        onClose={() => setAbortOpen(false)}
        kicker="Active sector"
        title="Abort this sector?"
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--outline" onClick={() => setAbortOpen(false)}>
              Keep flying
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                setAbortOpen(false);
                clearPirepDraft(draftKey);
                onAbortFlight();
              }}
            >
              Abort sector
            </button>
          </>
        }
      >
        <p className="muted">
          Aborting {active.flightNo} ({active.origin} → {active.destination}) records no pay, hours or logbook entry. The
          sector stays on the Flight Board so you can start it again later.
        </p>
      </Modal>
    </>
  );
}

function Debrief({
  result,
  onFinishDebrief,
}: {
  result: CompleteFlightResult;
  onFinishDebrief: (view: 'overview' | 'logbook' | 'flights') => void;
}) {
  const { log, landing, pay, promotions, state } = result;
  const airline = getAirline(log.airlineId);
  const origin = getAirport(log.origin);
  const destination = getAirport(log.destination);
  const newRank = getRank(state.pilot.rankIndex);
  const aircraft = AIRCRAFT[log.aircraftCode];
  const bonusPct = Math.round(log.pay.landingBonusRate * 100);
  const hoursAdded = log.blockMinutes / 60;
  const landingTone = gradeClass(landing.overall);
  const totalCredited = pay.total + (log.perDiem ?? 0) + (log.payloadBonus ?? 0);
  const runwayLabel = log.landingContext?.runwayIdent ?? log.telemetry?.runway.ident ?? null;
  const windLabel = log.landingContext?.wind && log.landingContext.wind.speedKt !== null
    ? `${log.landingContext.wind.direction !== null ? `${String(log.landingContext.wind.direction).padStart(3, '0')}° at ` : ''}${log.landingContext.wind.speedKt} kt${log.landingContext.wind.gustKt ? ` G ${log.landingContext.wind.gustKt} kt` : ''}${log.landingContext.crosswindKt > 0 ? ` · xwind ${log.landingContext.crosswindKt} kt` : ''}`
    : null;
  const realism = log.realism ?? log.telemetry?.realism ?? null;

  return (
    <>
      <PageHeader
        kicker={`PIREP accepted · ${formatDate(log.date, true)}`}
        title="Sector complete."
        subtitle={
          <>
            {log.flightNo} · {origin?.name ?? log.origin} ({log.origin}) → {destination?.name ?? log.destination} ({log.destination}) ·{' '}
            {airline?.name ?? log.airlineId} · {aircraft.name}
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn--outline" onClick={() => onFinishDebrief('logbook')}>
              <BookOpen size={16} /> View logbook
            </button>
            <button type="button" className="btn btn--primary" onClick={() => onFinishDebrief('flights')}>
              Fly another sector <ArrowRight size={16} />
            </button>
          </>
        }
      />

      {promotions.length > 0 && (
        <section className="promo-banner">
          <span className="promo-banner__icon"><Award size={26} /></span>
          <div className="promo-banner__copy">
            <span className="eyebrow eyebrow--light"><span className="eyebrow__tick" /> Promotion</span>
            <h2>
              {promotions.length === 1
                ? `You have been promoted to ${promotions[0].name}.`
                : `You have been promoted to ${promotions[promotions.length - 1].name}.`}
            </h2>
            <p>
              {promotions.map((promo) => `${promo.name} (x${promo.payMultiplier.toFixed(2)} pay)`).join(' · ')}. Your new
              rank is active immediately and the promotion bonus is already in your balance.
            </p>
          </div>
          <div className="promo-banner__bonus">
            <span>Bonus credited</span>
            <strong>+{formatMoney(promotions.reduce((sum, promo) => sum + promo.promotionBonus, 0))}</strong>
          </div>
        </section>
      )}

      <section className={`debrief-grade card card--dark debrief-grade--${landingTone}`}>
        <div className="debrief-grade__pattern" aria-hidden="true" />
        <div className="debrief-grade__left">
          <div className="eyebrow eyebrow--light"><span className="eyebrow__tick" /> Landing report · {log.aircraftCode}</div>
          <div className="debrief-grade__headline">
            <GradeBadge grade={landing.grade} overall={landing.overall} size="lg" />
            <div>
              <h2>{landing.label}</h2>
              <p>{landing.summary}</p>
            </div>
          </div>
          <div className="debrief-grade__tags">
            <span className="tag tag--dark-glass">{log.cargo ? <Package size={11} /> : <Users size={11} />} {log.cargo ? 'Cargo' : 'Passenger'}</span>
            <span className="tag tag--dark-glass">{formatDuration(log.blockMinutes)} block</span>
            <span className="tag tag--dark-glass">{log.distanceNm.toLocaleString('en-US')} nm</span>
            {log.telemetry?.verified && (
              <span className="tag tag--dark-glass">
                <ShieldCheck size={11} /> MSFS telemetry verified{log.telemetry.runway ? ` · RWY ${log.telemetry.runway.ident}` : ''}
              </span>
            )}
            {log.unverified && (
              <span className="tag tag--dark-glass">
                <AlertTriangle size={11} /> Unverified landing
              </span>
            )}
            {log.simbriefUsed && <span className="tag tag--dark-glass"><CheckCircle size={11} /> SimBrief OFP used</span>}
            {realism && (
              <span className="tag tag--dark-glass">
                <ShieldCheck size={11} /> Realism {realism.score}/100 · {realism.label}
              </span>
            )}
            {log.weatherSource && <span className="tag tag--dark-glass"><CloudSun size={11} /> {log.weatherSource}</span>}
          </div>
        </div>
        <div className="debrief-grade__ring">
          <ProgressRing value={landing.overall} size={148} stroke={11} tone="brand" ariaLabel={`Landing score ${landing.overall} out of 100`}>
            <strong className="debrief-grade__score">{landing.overall}</strong>
            <span className="debrief-grade__of">out of 100</span>
          </ProgressRing>
        </div>
      </section>

      <div className="debrief-grid">
        <div className="debrief-main">
          <section className="card card--pad">
            <div className="section-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Score breakdown</div>
                <h3 className="section-title" style={{ marginTop: 8 }}>How the landing scored</h3>
              </div>
              <span className="tag tag--outline">Weighted average</span>
            </div>
            <div className="score-rows">
              {landing.subscores.map((subscore) => (
                <div className="score-row" key={subscore.key}>
                  <div className="score-row__head">
                    <div>
                      <strong>{subscore.label}</strong>
                      <span className="mono">{subscore.inputLabel}</span>
                    </div>
                    <div className="score-row__score">
                      <strong className="mono">{subscore.score}</strong>
                      <small>weight {subscore.weight}%</small>
                    </div>
                  </div>
                  <div className="score-row__bar">
                    <i
                      className={`score-row__fill score-row__fill--${subscore.score >= 85 ? 'good' : subscore.score >= 65 ? 'fair' : 'poor'}`}
                      style={{ width: `${subscore.score}%` }}
                    />
                  </div>
                  <p>{subscore.note}</p>
                </div>
              ))}
              {landing.bouncePenalty > 0 && (
                <div className="score-row score-row--penalty">
                  <div className="score-row__head">
                    <div>
                      <strong>Bounce penalty</strong>
                      <span className="mono">{log.metrics.bounces} bounce{log.metrics.bounces === 1 ? '' : 's'} after touchdown</span>
                    </div>
                    <div className="score-row__score">
                      <strong className="mono">-{landing.bouncePenalty}</strong>
                      <small>8 per bounce · max 30</small>
                    </div>
                  </div>
                </div>
              )}
              {(landing.windPenalty ?? 0) > 0 && (
                <div className="score-row score-row--penalty">
                  <div className="score-row__head">
                    <div>
                      <strong>Wind penalty</strong>
                      <span className="mono">{landing.windSummary}</span>
                    </div>
                    <div className="score-row__score">
                      <strong className="mono">-{landing.windPenalty}</strong>
                      <small>{runwayLabel ? `Runway ${runwayLabel}` : 'Runway wind'}</small>
                    </div>
                  </div>
                </div>
              )}
              {(landing.stabilityPenalty ?? 0) > 0 && (
                <div className="score-row score-row--penalty">
                  <div className="score-row__head">
                    <div>
                      <strong>Unstable approach penalty</strong>
                      <span className="mono">{landing.stabilitySummary}</span>
                    </div>
                    <div className="score-row__score">
                      <strong className="mono">-{landing.stabilityPenalty}</strong>
                      <small>Telemetry check</small>
                    </div>
                  </div>
                </div>
              )}
            </div>
            {(log.comfort || windLabel) && (
              <div className="debrief-conditions">
                <CloudSun size={15} />
                <span>
                  {log.comfort ? `Cabin comfort ${log.comfort.score}/100 · ${log.comfort.label}. ` : ''}
                  {windLabel ? `Arrival wind ${windLabel}${runwayLabel ? ` · Runway ${runwayLabel}` : ''}${landing.windSummary ? ` · ${landing.windSummary}` : ''}.` : ''}
                </span>
              </div>
            )}

            {log.remarks && (
              <div className="debrief-remarks">
                <span className="eyebrow eyebrow--plain">Pilot remarks</span>
                <p>“{log.remarks}”</p>
              </div>
            )}
            {log.conditions && (
              <div className="debrief-conditions">
                <CloudSun size={15} />
                <span>{log.conditions}</span>
              </div>
            )}
          </section>

          {realism && (
            <section className="card card--pad debrief-realism">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Realism report</div>
                  <h3 className="section-title" style={{ marginTop: 8 }}>How the sector was flown</h3>
                </div>
                <span className={`tag ${realism.score >= 85 ? 'tag--good' : realism.score >= 65 ? 'tag--warn' : 'tag--bad'}`}>
                  {realism.score}/100 · {realism.label}
                </span>
              </div>
              <p className="debrief-realism__lead">
                TurnAround checks lights, taxi speed and gear through every phase of the flight. Higher scores mean the
                switches and speeds matched standard practice for longer.
              </p>
              {realism.checks.length > 0 ? (
                <ul className="realism-report">
                  {realism.checks.map((check) => (
                    <li key={check.id} className="realism-report__row">
                      <div className="realism-report__head">
                        <strong>{check.label}</strong>
                        <span className="mono">{check.score}%</span>
                      </div>
                      <div className="realism-report__bar">
                        <i
                          className={check.score >= 85 ? 'is-good' : check.score >= 65 ? 'is-fair' : 'is-poor'}
                          style={{ width: `${check.score}%` }}
                        />
                      </div>
                      <small>
                        {check.flaggedSeconds > 0
                          ? `Flagged for ${check.flaggedSeconds}s of ${check.trackedSeconds}s checked`
                          : `No warnings across ${check.trackedSeconds}s checked`}
                      </small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="debrief-realism__empty">No realism checks were applicable on this sector.</p>
              )}
            </section>
          )}
        </div>

        <aside className="debrief-side">
          <section className="card card--pad debrief-pay">
            <div className="section-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Pay statement</div>
                <h3 className="section-title" style={{ marginTop: 8 }}>What you earned</h3>
              </div>
              <span className="debrief-pay__icon"><Wallet size={18} /></span>
            </div>
            <dl className="pay-rows">
              <div>
                <dt>Base sector pay</dt>
                <dd className="mono">{formatMoney(pay.basePay)}</dd>
              </div>
              <div>
                <dt>
                  Landing bonus{' '}
                  <span className="pay-rows__rate">
                    {log.unverified ? 'not paid (unverified)' : bonusPct > 0 ? `${bonusPct}%` : 'no bonus below 70'}
                  </span>
                </dt>
                <dd className={`mono ${pay.landingBonus > 0 ? 'text-good' : ''}`}>{formatSignedMoney(pay.landingBonus)}</dd>
              </div>
              {pay.reviewFee > 0 && (
                <div className="pay-rows__fee">
                  <dt>
                    Landing review fee <span className="pay-rows__rate">grade below 60</span>
                  </dt>
                  <dd className="mono text-bad">-{formatMoney(pay.reviewFee)}</dd>
                </div>
              )}
              {(log.perDiem ?? 0) > 0 && (
                <div>
                  <dt>Trip per diem <span className="pay-rows__rate">{formatDuration(log.blockMinutes)}</span></dt>
                  <dd className="mono text-good">+{formatMoney(log.perDiem ?? 0)}</dd>
                </div>
              )}
              {(log.payloadBonus ?? 0) > 0 && (
                <div>
                  <dt>Payload bonus <span className="pay-rows__rate">{Math.round((log.payloadFactor ?? 0) * 100)}% load</span></dt>
                  <dd className="mono text-good">+{formatMoney(log.payloadBonus ?? 0)}</dd>
                </div>
              )}
              <div className="pay-rows__total">
                <dt>Total credited</dt>
                <dd className="mono">{formatMoney(totalCredited)}</dd>
              </div>
              {promotions.length > 0 && (
                <div className="pay-rows__promo">
                  <dt>Promotion bonus{promotions.length > 1 ? 'es' : ''}</dt>
                  <dd className="mono text-good">
                    +{formatMoney(promotions.reduce((sum, promo) => sum + promo.promotionBonus, 0))}
                  </dd>
                </div>
              )}
            </dl>
            <div className="debrief-meta">
              <div><span>Balance after sector</span><strong className="mono">{formatMoney(state.pilot.balance)}</strong></div>
              <div><span>Rank</span><strong>{newRank.name}</strong></div>
              <div><span>XP earned</span><strong className="mono">+{log.xpEarned.toLocaleString('en-US')}</strong></div>
              <div><span>Hours added</span><strong className="mono">+{formatHours(hoursAdded, 1)}</strong></div>
              {log.comfort && <div><span>Cabin comfort</span><strong>{log.comfort.score}/100 · {log.comfort.label}</strong></div>}
              {log.flightTimes && <div><span>Airborne</span><strong className="mono">{formatDuration(Math.round((log.flightTimes.airborneMinutes ?? 0)))}</strong></div>}
              {log.flightTimes && <div><span>Gate to gate</span><strong className="mono">{formatDuration(Math.round(log.flightTimes.blockMinutes))}</strong></div>}
              {log.tailNumber && <div><span>Aircraft</span><strong className="mono">{log.tailNumber}</strong></div>}
            </div>
            {log.diversion && (
              <div className="callout callout--warn" style={{ marginTop: 16 }}>
                <MapPin size={15} />
                <span>
                  Diversion to {log.diversion.alternateIata} from {log.diversion.originalDestination}. Diversion pay is 80% of
                  sector pay and the landing is recorded as unverified.
                </span>
              </div>
            )}
            {log.telemetry?.verified && (
              <div className="callout callout--good" style={{ marginTop: 16 }}>
                <ShieldCheck size={15} />
                <span>
                  {log.telemetry.joinedInFlight
                    ? `Verified from MSFS telemetry: tracking joined in flight, runway ${log.telemetry.runway.ident} landing at ${log.telemetry.destination}, ${log.telemetry.pathNm.toLocaleString('en-US')} nm tracked in ${Math.max(1, Math.round(log.telemetry.flightMinutes))} min.`
                    : `Verified from MSFS telemetry: takeoff at ${log.telemetry.origin}, runway ${log.telemetry.runway.ident} landing at ${log.telemetry.destination}, ${log.telemetry.pathNm.toLocaleString('en-US')} nm tracked in ${Math.max(1, Math.round(log.telemetry.flightMinutes))} min.`}
                </span>
              </div>
            )}
            {log.unverified && (
              <div className="callout callout--warn" style={{ marginTop: 16 }}>
                <AlertTriangle size={15} />
                <span>
                  Filed without MSFS telemetry. No landing bonus was paid, and this landing is not included in your landing
                  average or rank landing requirement.
                </span>
              </div>
            )}
            <div className="callout callout--good" style={{ marginTop: 16 }}>
              <CheckCircle size={15} />
              <span>Saved to your logbook and ledger. Landing average is now {state.pilot.landingCount > 0 ? (state.pilot.landingSum / state.pilot.landingCount).toFixed(1) : '—'} across {state.pilot.landingCount} logged landings.</span>
            </div>
          </section>

          <div className="debrief-actions">
            <button type="button" className="btn btn--primary btn--lg btn--block" onClick={() => onFinishDebrief('flights')}>
              <PlaneTakeoff size={17} /> Fly another sector
            </button>
            <div className="debrief-actions__row">
              <button type="button" className="btn btn--outline" onClick={() => onFinishDebrief('logbook')}>
                <BookOpen size={15} /> View logbook
              </button>
              <button type="button" className="btn btn--outline" onClick={() => onFinishDebrief('overview')}>
                <Sparkles size={15} /> Overview
              </button>
            </div>
          </div>
        </aside>
      </div>

      <div className="debrief-footnote">
        <Info size={14} /> Keep this result for your records or open the Logbook to review the full breakdown at any time.
      </div>
    </>
  );
}

export default ActiveFlightView;
