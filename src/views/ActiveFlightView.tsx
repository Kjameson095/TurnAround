import { useState } from 'react';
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
  formatUtcClock,
  gradeClass,
  hoursFlownFor,
} from '../lib/aviation';
import { formatNumberAuto } from '../lib/locale';
import { t } from '../lib/i18n';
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
    return {
      text: t('active.simTime.syncError', { time: localTime, reason }),
      warn: true,
    };
  }
  if (sync?.appliedAt) {
    const clock = sync.simulatorClockUtc ? hmmZ(sync.simulatorClockUtc) : null;
    if (sync.clockMatches === true && clock) {
      return {
        text: t('active.simTime.setOk', {
          time: localTime,
          city: originCity,
          date: active.plannedDate,
          clock,
        }),
        warn: false,
      };
    }
    if (sync.clockMatches === false && clock) {
      return {
        text: t('active.simTime.mismatch', {
          time: localTime,
          city: originCity,
          date: active.plannedDate,
          clock,
        }),
        warn: true,
      };
    }
    return {
      text: t('active.simTime.sent', {
        time: localTime,
        city: originCity,
        date: active.plannedDate,
      }),
      warn: false,
    };
  }
  if (telemetry && !telemetry.supported) {
    return { text: t('active.simTime.unsupported', { time: localTime }), warn: true };
  }
  if (!telemetry) {
    return { text: t('active.simTime.unreachable', { time: localTime }), warn: true };
  }
  if (telemetry.connected) {
    return { text: t('active.simTime.setting', { time: localTime, city: originCity }), warn: false };
  }
  return { text: t('active.simTime.willSet', { time: localTime, city: originCity }), warn: false };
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
  onRestartTelemetry: () => void | Promise<void>;
  onAbortFlight: () => void;
  onFinishDebrief: (view: 'overview' | 'logbook' | 'flights' | 'freeflight') => void;
}

function hmmZ(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${formatUtcClock(date)}z`;
}

function aircraftReportUrl(title: string, expectedRating: string): string {
  const issueTitle = t('active.report.issueTitle', { title });
  const body = [
    t('active.report.titleLine', { title }),
    t('active.report.expectedLine', { rating: expectedRating }),
    '',
    t('active.report.request'),
  ].join('\n');
  return `https://github.com/Kjameson095/TurnAround/issues/new?title=${encodeURIComponent(issueTitle)}&body=${encodeURIComponent(body)}`;
}

export function ActiveFlightView({
  career,
  simbrief,
  result,
  telemetry,
  onRestartTelemetry,
  onAbortFlight,
  onFinishDebrief,
}: ActiveFlightViewProps) {
  const active = career.activeFlight;
  const [abortOpen, setAbortOpen] = useState(false);
  const connected = Boolean(telemetry?.connected);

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
          <h3>{t('active.incomplete.title')}</h3>
          <p>{t('active.incomplete.text')}</p>
        </div>
      </div>
    );
  }

  const rank = getRank(career.pilot.rankIndex);
  const origin = getAirport(active.origin);
  const destination = getAirport(active.destination);
  const timeCallout = simulatorTimeCallout(active, telemetry, origin?.city ?? active.origin);
  const simAircraftTitle = telemetry?.simAircraftTitle || telemetry?.simAircraftAtcModel || '';
  const simAircraftMatch =
    matchSimAircraftTitle(telemetry?.simAircraftTitle) ?? matchSimAircraftTitle(telemetry?.simAircraftAtcModel);
  const ratingModels = TYPE_RATINGS.find((rating) => rating.id === aircraft.ratingId)?.simModels ?? [];
  const ratingName = TYPE_RATINGS.find((rating) => rating.id === aircraft.ratingId)?.name ?? aircraft.ratingId;
  const alternate = getAirport(active.alternateIata);
  const basePay = computePay(route, airline, aircraft, rank, 0, pathwayPayMultiplier(career.pilot)).basePay;
  // Prefer the OFP snapshot saved when the sector started. Older saves fall back to the live plan.
  const simPlan =
    active.simbriefPlan ??
    (active.simbriefUsed && planMatchesRoute(simbrief.plan, route) ? simbrief.plan : null);
  const supported = telemetry?.supported ?? false;
  const windText = active.arrivalWind && active.arrivalWind.speedKt !== null
    ? `${active.arrivalWind.direction !== null ? `${String(active.arrivalWind.direction).padStart(3, '0')}° at ` : ''}${active.arrivalWind.speedKt} kt${active.arrivalWind.gustKt ? ` G ${active.arrivalWind.gustKt} kt` : ''}`
    : null;
  const session = telemetry?.session && telemetry.session.flightId === active.id ? telemetry.session : null;
  const live = connected ? (telemetry?.live ?? null) : null;
  const telemetryTitle = !session
    ? t('active.telemetry.title.starting')
    : session.state === 'waiting'
      ? t('active.telemetry.title.waiting')
      : session.state === 'airborne'
        ? t('active.telemetry.title.airborne')
        : session.state === 'rollout'
          ? t('active.telemetry.title.rollout')
          : session.state === 'complete'
            ? t('active.telemetry.title.complete')
            : t('active.telemetry.title.failed');
  const telemetrySubtitle = !session
    ? t('active.telemetry.sub.starting', { flightNo: active.flightNo })
    : session.state === 'waiting'
      ? live
        ? t('active.telemetry.sub.waitingLive', { flightNo: active.flightNo, origin: active.origin })
        : t('active.telemetry.sub.waitingOffline', { sim: telemetry?.sim ?? 'MSFS' })
      : session.state === 'airborne'
        ? t('active.telemetry.sub.airborne', {
            flightNo: active.flightNo,
            destination: active.destination,
          })
        : session.state === 'rollout'
          ? t('active.telemetry.sub.rollout', { runway: session.runway?.ident ?? '—' })
          : session.state === 'complete'
            ? t('active.telemetry.sub.complete')
            : t('active.telemetry.sub.failed');
  const liveStatus = live ? liveFlightStatus(live, session, route) : null;
  const realism = live && liveStatus ? realismChecks(live, liveStatus.phase) : [];
  const realismWarnings = realism.filter((check) => check.tone === 'warn').length;
  const realismGood = realism.filter((check) => check.tone === 'good').length;

  return (
    <>
      <PageHeader
        kicker={
          active.freeFlight
            ? t('active.kicker.free', { time: hmmZ(active.startedAt) })
            : t('active.kicker.sector', { time: hmmZ(active.startedAt) })
        }
        title={`${active.origin} → ${active.destination}`}
        subtitle={
          <>
            <strong>{airline.name} {active.flightNo}</strong> · {aircraft.name} ·{' '}
            {t('active.header.block', { duration: formatDuration(active.blockMinutes) })} ·{' '}
            {active.cargo ? t('active.header.cargoFlight') : t('active.header.passengerFlight')}
          </>
        }
        actions={
          <>
            <span className="active-badge">
              <span className="pulse-dot" />{' '}
              {active.freeFlight ? t('active.badge.free') : t('active.badge.sector')}
            </span>
            <button type="button" className="btn btn--danger btn--sm" onClick={() => setAbortOpen(true)}>
              {t('active.abortButton')}
            </button>
          </>
        }
      />

      {(active.diversion || active.delayMinutes) && (
        <div className={`callout ${active.diversion ? 'callout--warn' : 'callout--info'}`} style={{ marginBottom: 16 }}>
          <Info size={15} />
          <span>
            {active.diversion
              ? t('active.diversion', {
                  original: active.diversion.originalDestination,
                  alternate: active.diversion.alternateIata,
                })
              : `${t('active.delay', {
                  minutes: active.delayMinutes ?? 0,
                  reason: active.delayReason ?? t('active.delay.reasonDefault'),
                })}${
                  windText
                    ? active.flightCategory
                      ? t('active.delay.windCategory', { wind: windText, category: active.flightCategory })
                      : t('active.delay.wind', { wind: windText })
                    : ''
                }`}
          </span>
        </div>
      )}

      <ol className="sector-steps" aria-label={t('active.steps.aria')}>
        <li className="sector-steps__item sector-steps__item--done">
          <span className="sector-steps__num"><CheckCircle size={15} /></span>
          <span>
            <strong>{t('active.steps.briefing')}</strong>
            <small>{t('active.steps.briefingSub')}</small>
          </span>
        </li>
        <li className="sector-steps__item sector-steps__item--current">
          <span className="sector-steps__num">2</span>
          <span>
            <strong>{t('active.steps.inFlight')}</strong>
            <small>{t('active.steps.inFlightSub')}</small>
          </span>
        </li>
        <li className="sector-steps__item">
          <span className="sector-steps__num">3</span>
          <span>
            <strong>{t('active.steps.pirep')}</strong>
            <small>{connected ? t('active.steps.pirepSubConnected') : t('active.steps.pirepSubOffline')}</small>
          </span>
        </li>
        <li className="sector-steps__item">
          <span className="sector-steps__num">4</span>
          <span>
            <strong>{t('active.steps.debrief')}</strong>
            <small>{active.freeFlight ? t('active.steps.debriefSubFree') : t('active.steps.debriefSubPaid')}</small>
          </span>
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
                {active.freeFlight && (
                  <>
                    <Plane size={11} /> {t('active.hero.freeFlight')} ·{' '}
                  </>
                )}
                {active.cargo ? <Package size={11} /> : <Users size={11} />}{' '}
                {active.cargo ? t('active.cargo') : t('active.passenger')}
              </span>
            </div>

            <div className="active-hero__route">
              <div className="active-hero__port">
                <span className="active-hero__kicker mono">{t('active.hero.kickerDeparture', { icao: origin?.icao ?? '' })}</span>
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
                <span className="active-hero__kicker mono">{t('active.hero.kickerArrival', { icao: destination?.icao ?? '' })}</span>
                <strong>{active.destination}</strong>
                <span>{destination?.name ?? ''}</span>
                <small>{destination?.city}, {destination?.country}</small>
              </div>
            </div>

            <div className="active-hero__facts">
              <div><span>{t('active.fact.aircraft')}</span><strong>{aircraft.name}</strong></div>
              <div><span>{t('active.fact.blockTime')}</span><strong>{formatDuration(active.blockMinutes)}</strong></div>
              <div><span>{t('active.fact.distance')}</span><strong>{formatNumberAuto(active.distanceNm)} nm</strong></div>
              <div><span>{t('active.fact.cruise')}</span><strong>{formatAltitude(active.cruiseAltFt)}</strong></div>
              <div><span>{t('active.fact.alternate')}</span><strong>{active.alternateIata}</strong></div>
              {active.plannedDepartureLocal && (
                <div>
                  <span>{t('active.fact.plannedDeparture')}</span>
                  <strong>{t('active.localTime', { time: active.plannedDepartureLocal })}</strong>
                </div>
              )}
              <div><span>{t('active.fact.started')}</span><strong>{hmmZ(active.startedAt)}</strong></div>
            </div>
          </section>

          <div className="active-cards">
            <section className="card card--pad active-card">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('active.briefing.eyebrow')}</div>
                  <h3 className="section-title" style={{ marginTop: 8 }}>{t('active.briefing.title')}</h3>
                </div>
                <span className="tag tag--outline">{t('active.briefing.snapshot')}</span>
              </div>
              <dl className="detail-list">
                <div>
                  <dt>{t('active.briefing.aircraftSpeed')}</dt>
                  <dd>
                    {aircraft.name} <span className="mono">({active.aircraftCode})</span> ·{' '}
                    {t('active.briefing.vref', { vref: aircraft.vref })}
                  </dd>
                </div>
                <div>
                  <dt>{t('active.briefing.alternate')}</dt>
                  <dd>{active.alternateIata}{alternate ? ` · ${alternate.name}` : ''}</dd>
                </div>
                {active.plannedDepartureLocal && (
                  <div>
                    <dt>{t('active.briefing.plannedDeparture')}</dt>
                    <dd>
                      <strong className="mono">{active.plannedDepartureLocal}</strong>{' '}
                      {t('active.briefing.localAtOrigin', { origin: active.origin })}
                      {active.plannedDate ? ` · ${active.plannedDate}` : ''}.{' '}
                      {active.plannedDate
                        ? t('active.briefing.setTimeNote')
                        : t('active.briefing.setTimeManual')}{' '}
                      {t('active.briefing.timetableGuide')}
                    </dd>
                  </div>
                )}
                {active.freeFlight ? (
                  <div>
                    <dt>{t('active.briefing.freeFlight')}</dt>
                    <dd>
                      {t('active.briefing.freeText', { hours: formatHours(active.blockMinutes / 60, 1) })}
                    </dd>
                  </div>
                ) : (
                  <>
                    <div>
                      <dt>{t('active.briefing.basePay')}</dt>
                      <dd>
                        <strong>{formatMoney(basePay)}</strong>{' '}
                        {t('active.briefing.basePayAfter', { rank: rank.name })}
                      </dd>
                    </div>
                    <div>
                      <dt>{t('active.briefing.landingBonus')}</dt>
                      <dd>{t('active.briefing.landingBonusDetail')}</dd>
                    </div>
                  </>
                )}
                <div>
                  <dt>{t('active.briefing.arrivalConditions')}</dt>
                  <dd>
                    {active.conditions ?? t('active.briefing.noWeather')}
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
                  {t('active.briefing.telemetryNote', {
                    origin: active.origin,
                    destination: active.destination,
                  })}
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
                  <Info size={13} />{' '}
                  {t('active.briefing.addons', {
                    rating: aircraft.ratingId.toUpperCase(),
                    list: ratingModels
                      .map(
                        (model) =>
                          `${model.name} (${t(
                            model.source === 'freeware'
                              ? 'active.addon.freeware'
                              : model.source === 'payware'
                                ? 'active.addon.payware'
                                : model.source === 'included'
                                  ? 'active.addon.included'
                                  : 'active.addon.other',
                          )})`,
                      )
                      .join(', '),
                  })}
                </p>
              )}
            </section>

            <section className="card card--pad active-card">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('active.simbrief.eyebrow')}</div>
                  <h3 className="section-title" style={{ marginTop: 8 }}>
                    {simPlan
                      ? t('active.simbrief.attachedPlan')
                      : active.simbriefUsed
                        ? t('active.simbrief.planMismatch')
                        : t('active.simbrief.noOfp')}
                  </h3>
                </div>
                {simPlan ? (
                  <span className="tag tag--good">{t('active.simbrief.attached')}</span>
                ) : (
                  <span className="tag tag--outline">
                    {active.simbriefUsed ? t('active.simbrief.changed') : t('active.simbrief.notUsed')}
                  </span>
                )}
              </div>
              {simPlan ? (
                <>
                  <div className="sb-grid sb-grid--active">
                    <div>
                      <span>{t('active.simbrief.callsign')}</span>
                      <strong className="mono">{simPlan.callsign || simPlan.flightNumber || '—'}</strong>
                    </div>
                    <div>
                      <span>{t('active.simbrief.registration')}</span>
                      <strong className="mono">{simPlan.aircraft.registration || '—'}</strong>
                    </div>
                    <div>
                      <span>{t('active.simbrief.cruise')}</span>
                      <strong>{simPlan.cruiseAltitudeFt ? formatAltitude(simPlan.cruiseAltitudeFt) : '—'}</strong>
                      <small>{t('active.simbrief.costIndex', { value: simPlan.costIndex || '—' })}</small>
                    </div>
                    <div>
                      <span>{t('active.simbrief.blockTime')}</span>
                      <strong>{simPlan.blockMinutes ? formatDuration(simPlan.blockMinutes) : '—'}</strong>
                      <small>{simPlan.distanceNm ? `${formatNumberAuto(simPlan.distanceNm)} nm` : '—'}</small>
                    </div>
                    <div>
                      <span>{t('active.simbrief.fuel')}</span>
                      <strong>{formatSimBriefWeight(simPlan.fuelKg, simPlan.units)}</strong>
                    </div>
                    <div>
                      <span>{t('active.simbrief.alternate')}</span>
                      <strong className="mono">{simPlan.alternate?.icao || '—'}</strong>
                    </div>
                  </div>
                  <div className="sb-route">
                    <span>{t('active.simbrief.route')}</span>
                    <code>{simPlan.route || t('active.simbrief.noRoute')}</code>
                  </div>
                  {simPlan.navlog.length > 0 && (
                    <div className="ofp-navlog">
                      <span className="ofp-navlog__label">{t('active.simbrief.navlog')}</span>
                      <div className="ofp-navlog__chips">
                        {simPlan.navlog.slice(0, 10).map((fix, index) => (
                          <span className="ofp-fix" key={`${fix.ident}-${index}`}>
                            <strong className="mono">{fix.ident}</strong>
                            {fix.altitudeFt ? <small className="mono">{formatAltitude(fix.altitudeFt)}</small> : null}
                          </span>
                        ))}
                        {simPlan.navlog.length > 10 && (
                          <span className="ofp-fix ofp-fix--more">
                            {t('active.simbrief.more', { count: simPlan.navlog.length - 10 })}
                          </span>
                        )}
                      </div>
                    </div>
                  )}
                  <div className="sb-foot">
                    <span className="mono">{t('active.simbrief.savedWithSector')}</span>
                    {simPlan.pdfUrl && (
                      <a className="text-link" href={simPlan.pdfUrl} target="_blank" rel="noreferrer">
                        <FileText size={13} /> {t('active.simbrief.openPdf')} <ExternalLink size={12} />
                      </a>
                    )}
                  </div>
                </>
              ) : (
                <p className="active-muted">
                  {active.simbriefUsed ? t('active.simbrief.mismatchText') : t('active.simbrief.noOfpText')}
                </p>
              )}
            </section>

            <section className="card card--pad active-card pirep-guide">
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('active.guide.eyebrow')}</div>
              <h3 className="section-title" style={{ marginTop: 8 }}>{t('active.guide.title')}</h3>
              <div className="pirep-guide__grid">
                <div>
                  <span className="pirep-guide__icon"><Gauge size={16} /></span>
                  <strong>{t('active.guide.touchdownTitle')}</strong>
                  <p>{t('active.guide.touchdownText')}</p>
                </div>
                <div>
                  <span className="pirep-guide__icon"><PlaneLanding size={16} /></span>
                  <strong>{t('active.guide.speedTitle')}</strong>
                  <p>{t('active.guide.speedText', { vref: aircraft.vref })}</p>
                </div>
                <div>
                  <span className="pirep-guide__icon"><MapPin size={16} /></span>
                  <strong>{t('active.guide.centerlineTitle')}</strong>
                  <p>{t('active.guide.centerlineText')}</p>
                </div>
                <div>
                  <span className="pirep-guide__icon"><Flag size={16} /></span>
                  <strong>{t('active.guide.rollTitle')}</strong>
                  <p>
                    {t('active.guide.rollText', {
                      aircraft: aircraft.code,
                      roll: formatNumberAuto(aircraft.landingRollRef),
                    })}
                  </p>
                </div>
              </div>
            </section>
          </div>
        </div>

        <aside className="active-side">
          {connected && (
            <section className="card pirep-card telemetry-card" aria-live="polite">
              <div className="pirep-card__head">
                <div>
                  <div className="eyebrow"><span className="eyebrow__tick" /> {t('active.telemetry.eyebrow')}</div>
                  <h2 className="pirep-card__title">{telemetryTitle}</h2>
                  <p className="pirep-card__sub">{telemetrySubtitle}</p>
                </div>
                <span className="tag tag--good telemetry-status">
                  <span className="pulse-dot" /> {t('active.telemetry.connected')}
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
                  <span>{session.failure?.message ?? t('active.telemetry.couldNotVerify')}</span>
                </div>
              ) : (
                <>
                  {live && (
                    <>
                      {liveStatus && (
                        <div className="live-status" aria-label={t('active.live.statusAria')}>
                          <div className="live-status__head">
                            <div>
                              <span className="live-status__label">{t('active.live.label')}</span>
                              <strong>{liveStatus.label}</strong>
                            </div>
                            {liveStatus.distanceToDestinationNm !== null && (
                              <div className="live-status__dest">
                                <strong className="mono">
                                  {formatNumberAuto(liveStatus.distanceToDestinationNm)} nm
                                </strong>
                                <span>
                                  {t('active.live.to', { destination: active.destination })}
                                  {liveStatus.eteMinutes !== null && !live.onGround
                                    ? t('active.live.ete', { duration: formatDuration(liveStatus.eteMinutes) })
                                    : ''}
                                </span>
                              </div>
                            )}
                          </div>
                          {liveStatus.progressPct !== null && (
                            <div
                              className="live-status__progress"
                              role="progressbar"
                              aria-label={t('active.live.progressAria')}
                              aria-valuemin={0}
                              aria-valuemax={100}
                              aria-valuenow={liveStatus.progressPct}
                            >
                              <span style={{ width: `${liveStatus.progressPct}%` }} />
                            </div>
                          )}
                        </div>
                      )}
                      <div className="telemetry-live" aria-label={t('active.live.telemetryAria')}>
                        <div><span>{t('active.live.ias')}</span><strong className="mono">{live.iasKt} kt</strong></div>
                        <div><span>{t('active.live.groundSpeed')}</span><strong className="mono">{live.gsKt} kt</strong></div>
                        <div><span>{t('active.live.altitudeAgl')}</span><strong className="mono">{formatNumberAuto(live.aglFt)} ft</strong></div>
                        <div><span>{t('active.live.verticalSpeed')}</span><strong className="mono">{live.vsFpm > 0 ? '+' : ''}{live.vsFpm} fpm</strong></div>
                        <div><span>{t('active.live.heading')}</span><strong className="mono">{String(live.heading).padStart(3, '0')}°</strong></div>
                        <div>
                          <span>{t('active.live.gearFlaps')}</span>
                          <strong className="mono">
                            {live.gearDown ? t('active.live.gearDown') : t('active.live.gearUp')} · {live.flapsPercent}%
                          </strong>
                        </div>
                      </div>
                      {liveStatus && realism.length > 0 && (
                        <div className="realism-panel" aria-label={t('active.realism.panelAria')}>
                          <div className="realism-panel__head">
                            <span className="eyebrow eyebrow--plain">{t('active.realism.eyebrow')}</span>
                            <span className={`tag ${realismWarnings > 0 ? 'tag--warn' : realismGood > 0 ? 'tag--good' : 'tag--outline'}`}>
                              {realismWarnings > 0
                                ? t('active.realism.toCheck', { count: realismWarnings })
                                : realismGood > 0
                                  ? t('active.realism.allOk')
                                  : t('active.realism.monitoring')}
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

                  {simAircraftTitle && (
                    <p className="telemetry-note telemetry-aircraft">
                      <Info size={13} /> {t('active.telemetry.msfsAircraft')} <strong>{simAircraftTitle}</strong>
                      {simAircraftMatch ? (
                        t('active.telemetry.recognized', {
                          rating: simAircraftMatch.ratingName,
                          model: simAircraftMatch.model.name,
                          source: t(
                            simAircraftMatch.model.source === 'freeware'
                              ? 'active.addon.freeware'
                              : simAircraftMatch.model.source === 'payware'
                                ? 'active.addon.payware'
                                : simAircraftMatch.model.source === 'included'
                                  ? 'active.addon.included'
                                  : 'active.addon.other',
                          ),
                        })
                      ) : (
                        <>
                          {t('active.telemetry.notRecognized')}{' '}
                          <a
                            className="text-link"
                            href={aircraftReportUrl(simAircraftTitle, ratingName)}
                            target="_blank"
                            rel="noreferrer"
                          >
                            {t('active.telemetry.reportAircraft')} <ExternalLink size={12} />
                          </a>
                        </>
                      )}
                    </p>
                  )}

                  <ul className="telemetry-checks">
                    <li className={session?.aircraftTitle ? 'is-done' : 'is-current'}>
                      {session?.aircraftTitle ? <CheckCircle size={15} /> : <span className="telemetry-dot" />}
                      <span>
                        <strong>{t('active.check.aircraftTitle')}</strong>
                        <small>
                          {session?.aircraftTitle
                            ? t('active.check.aircraftMatch', {
                                title: session.aircraftTitle,
                                rating: ratingName,
                              })
                            : t('active.check.aircraftNeed', { rating: ratingName })}
                        </small>
                      </span>
                    </li>
                    <li className={session?.takeoffAt ? 'is-done' : 'is-current'}>
                      {session?.takeoffAt ? <CheckCircle size={15} /> : <span className="telemetry-dot" />}
                      <span>
                        <strong>
                          {session?.joinedInFlight
                            ? t('active.check.trackingJoined')
                            : t('active.check.takeoffFrom', { origin: active.origin })}
                        </strong>
                        <small>
                          {session?.joinedInFlight && session.takeoffAt
                            ? t('active.check.joinedAt', { time: hmmZ(session.takeoffAt) })
                            : session?.takeoffAt
                              ? t('active.check.recordedAt', { time: hmmZ(session.takeoffAt) })
                              : t('active.check.startGround', { origin: active.origin })}
                        </small>
                      </span>
                    </li>
                    <li className={session?.touchdownAt ? 'is-done' : session?.state === 'airborne' ? 'is-current' : ''}>
                      {session?.touchdownAt ? <CheckCircle size={15} /> : <span className="telemetry-dot" />}
                      <span>
                        <strong>{t('active.check.runwayTitle', { destination: active.destination })}</strong>
                        <small>
                          {session?.touchdownAt
                            ? t('active.check.touchdownAt', {
                                runway: session.runway?.ident ?? '—',
                                time: hmmZ(session.touchdownAt),
                              })
                            : t('active.check.runwayAuto')}
                        </small>
                      </span>
                    </li>
                    <li className={session?.state === 'complete' ? 'is-done' : session?.state === 'rollout' ? 'is-current' : ''}>
                      {session?.state === 'complete' ? <CheckCircle size={15} /> : <span className="telemetry-dot" />}
                      <span>
                        <strong>{t('active.check.rolloutTitle')}</strong>
                        <small>
                          {session?.state === 'rollout'
                            ? t('active.check.rolloutSlowing')
                            : t('active.check.rolloutAuto')}
                        </small>
                      </span>
                    </li>
                  </ul>

                  {session?.takeoffAt && (
                    <div className="telemetry-meta">
                      <span>
                        <strong className="mono">{formatNumberAuto(session.pathNm)} nm</strong>{' '}
                        {t('active.telemetry.tracked')}
                      </span>
                      <span>
                        <strong className="mono">{formatNumberAuto(session.maxAglFt)} ft</strong>{' '}
                        {t('active.telemetry.maxAgl')}
                      </span>
                      {session.bounces > 0 && (
                        <span>
                          <strong className="mono">{session.bounces}</strong>{' '}
                          {session.bounces === 1
                            ? t('active.telemetry.bounceOne')
                            : t('active.telemetry.bounceMany')}
                        </span>
                      )}
                    </div>
                  )}

                  <p className="telemetry-note">
                    <Info size={13} /> {t('active.telemetry.note')}
                  </p>
                </>
              )}

              {session?.state === 'failed' && (
                <>
                  <p className="telemetry-note">
                    <Info size={13} /> {t('active.telemetry.failedNote')}
                  </p>
                  <button type="button" className="btn btn--ink btn--block" onClick={() => void onRestartTelemetry()}>
                    <RefreshCw size={15} /> {t('active.telemetry.restart')}
                  </button>
                </>
              )}
            </section>
          )}

          {!connected && (
            <section className="card pirep-card telemetry-card telemetry-card--offline" aria-live="polite">
              <div className="pirep-card__head">
                <div>
                  <div className="eyebrow"><span className="eyebrow__tick" /> {t('active.telemetry.eyebrow')}</div>
                  <h2 className="pirep-card__title">
                    {supported ? t('active.telemetry.offlineNotDetected') : t('active.telemetry.offlineWindows')}
                  </h2>
                  <p className="pirep-card__sub">
                    {supported
                      ? t('active.telemetry.offlineStart', { origin: active.origin })
                      : t('active.telemetry.offlineWindowsNote')}
                  </p>
                </div>
                <span className="tag tag--outline">
                  <WifiOff size={11} /> {t('active.telemetry.offline')}
                </span>
              </div>

              {supported && telemetry?.error && (
                <p className="telemetry-error"><Info size={13} /> {telemetry.error}</p>
              )}

              {session?.state === 'failed' && (
                <div className="callout callout--bad" role="alert">
                  <AlertTriangle size={15} />
                  <span>{session.failure?.message ?? t('active.telemetry.couldNotVerify')}</span>
                </div>
              )}

              {supported && session?.state !== 'failed' && (
                <ul className="telemetry-checks">
                  <li className="is-current">
                    <span className="telemetry-dot" />
                    <span>
                      <strong>
                        {t('active.telemetry.armed', { origin: active.origin, destination: active.destination })}
                      </strong>
                      <small>
                        {session
                          ? t('active.telemetry.sessionStarted', { time: hmmZ(session.armedAt) })
                          : t('active.telemetry.preparing')}
                      </small>
                    </span>
                  </li>
                </ul>
              )}

              <p className="telemetry-note">
                <Info size={13} /> {t('active.telemetry.requiredNote', { origin: active.origin })}
              </p>
            </section>
          )}

        </aside>
      </div>

      <Modal
        open={abortOpen}
        onClose={() => setAbortOpen(false)}
        kicker={t('active.modal.kicker')}
        title={t('active.modal.title')}
        size="sm"
        footer={
          <>
            <button type="button" className="btn btn--outline" onClick={() => setAbortOpen(false)}>
              {t('active.modal.keep')}
            </button>
            <button
              type="button"
              className="btn btn--danger"
              onClick={() => {
                setAbortOpen(false);
                onAbortFlight();
              }}
            >
              {t('active.abortButton')}
            </button>
          </>
        }
      >
        <p className="muted">
          {t('active.modal.body', {
            flightNo: active.flightNo,
            origin: active.origin,
            destination: active.destination,
          })}{' '}
          {active.freeFlight ? t('active.modal.freeTail') : t('active.modal.paidTail')}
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
  onFinishDebrief: (view: 'overview' | 'logbook' | 'flights' | 'freeflight') => void;
}) {
  const { log, landing, pay, promotions, state } = result;
  const isFree = log.freeFlight === true;
  const airline = getAirline(log.airlineId);
  const origin = getAirport(log.origin);
  const destination = getAirport(log.destination);
  const newRank = getRank(state.pilot.rankIndex);
  const aircraft = AIRCRAFT[log.aircraftCode];
  const bonusPct = Math.round(log.pay.landingBonusRate * 100);
  const hoursAdded = log.blockMinutes / 60;
  const hoursFlown = hoursFlownFor(log);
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
        kicker={
          isFree
            ? t('active.debrief.kickerFree', { date: formatDate(log.date, true) })
            : t('active.debrief.kickerPirep', { date: formatDate(log.date, true) })
        }
        title={isFree ? t('active.debrief.titleFree') : t('active.debrief.titlePirep')}
        subtitle={
          <>
            {log.flightNo} · {origin?.name ?? log.origin} ({log.origin}) → {destination?.name ?? log.destination} ({log.destination}) ·{' '}
            {airline?.name ?? log.airlineId} · {aircraft.name}
          </>
        }
        actions={
          <>
            <button type="button" className="btn btn--outline" onClick={() => onFinishDebrief('logbook')}>
              <BookOpen size={16} /> {t('active.debrief.viewLogbook')}
            </button>
            <button type="button" className="btn btn--primary" onClick={() => onFinishDebrief(isFree ? 'freeflight' : 'flights')}>
              {isFree ? t('active.debrief.flyAnotherFree') : t('active.debrief.flyAnotherSector')}{' '}
              <ArrowRight size={16} />
            </button>
          </>
        }
      />

      {promotions.length > 0 && (
        <section className="promo-banner">
          <span className="promo-banner__icon"><Award size={26} /></span>
          <div className="promo-banner__copy">
            <span className="eyebrow eyebrow--light"><span className="eyebrow__tick" /> {t('active.debrief.promotion')}</span>
            <h2>
              {t('active.debrief.promoted', {
                rank: promotions[promotions.length - 1].name,
              })}
            </h2>
            <p>
              {t('active.debrief.promoDetail', {
                list: promotions
                  .map((promo) =>
                    t('active.debrief.promoRate', {
                      name: promo.name,
                      factor: promo.payMultiplier.toFixed(2),
                    }),
                  )
                  .join(' · '),
              })}
            </p>
          </div>
          <div className="promo-banner__bonus">
            <span>{t('active.debrief.bonusCredited')}</span>
            <strong>+{formatMoney(promotions.reduce((sum, promo) => sum + promo.promotionBonus, 0))}</strong>
          </div>
        </section>
      )}

      <section className={`debrief-grade card card--dark debrief-grade--${landingTone}`}>
        <div className="debrief-grade__pattern" aria-hidden="true" />
        <div className="debrief-grade__left">
          <div className="eyebrow eyebrow--light">
            <span className="eyebrow__tick" /> {t('active.debrief.landingReport', { code: log.aircraftCode })}
          </div>
          <div className="debrief-grade__headline">
            <GradeBadge grade={landing.grade} overall={landing.overall} size="lg" />
            <div>
              <h2>{landing.label}</h2>
              <p>{landing.summary}</p>
            </div>
          </div>
          <div className="debrief-grade__tags">
            {isFree && (
              <span className="tag tag--dark-glass">
                <Plane size={11} /> {t('active.debrief.tagFree')}
              </span>
            )}
            <span className="tag tag--dark-glass">
              {log.cargo ? <Package size={11} /> : <Users size={11} />}{' '}
              {log.cargo ? t('active.cargo') : t('active.passenger')}
            </span>
            <span className="tag tag--dark-glass">
              {t('active.debrief.tagBlock', { duration: formatDuration(log.blockMinutes) })}
            </span>
            <span className="tag tag--dark-glass">{formatNumberAuto(log.distanceNm)} nm</span>
            {log.telemetry?.verified && (
              <span className="tag tag--dark-glass">
                <ShieldCheck size={11} />{' '}
                {log.telemetry.runway
                  ? t('active.debrief.tagVerifiedRunway', { runway: log.telemetry.runway.ident })
                  : t('active.debrief.tagVerified')}
              </span>
            )}
            {log.simbriefUsed && (
              <span className="tag tag--dark-glass">
                <CheckCircle size={11} /> {t('active.debrief.tagOfp')}
              </span>
            )}
            {realism && (
              <span className="tag tag--dark-glass">
                <ShieldCheck size={11} />{' '}
                {t('active.debrief.tagRealism', { score: realism.score, label: realism.label })}
              </span>
            )}
            {log.weatherSource && <span className="tag tag--dark-glass"><CloudSun size={11} /> {log.weatherSource}</span>}
          </div>
        </div>
        <div className="debrief-grade__ring">
          <ProgressRing
            value={landing.overall}
            size={148}
            stroke={11}
            tone="brand"
            ariaLabel={t('active.debrief.landingScoreAria', { score: landing.overall })}
          >
            <strong className="debrief-grade__score">{landing.overall}</strong>
            <span className="debrief-grade__of">{t('active.debrief.outOf100')}</span>
          </ProgressRing>
        </div>
      </section>

      <div className="debrief-grid">
        <div className="debrief-main">
          <section className="card card--pad">
            <div className="section-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('active.debrief.scoreBreakdown')}</div>
                <h3 className="section-title" style={{ marginTop: 8 }}>{t('active.debrief.howScored')}</h3>
              </div>
              <span className="tag tag--outline">{t('active.debrief.weightedAverage')}</span>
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
                      <small>{t('active.debrief.weight', { weight: subscore.weight })}</small>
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
                      <strong>{t('active.debrief.bouncePenalty')}</strong>
                      <span className="mono">
                        {log.metrics.bounces === 1
                          ? t('active.debrief.bounceAfterOne', { count: log.metrics.bounces })
                          : t('active.debrief.bounceAfterMany', { count: log.metrics.bounces })}
                      </span>
                    </div>
                    <div className="score-row__score">
                      <strong className="mono">-{landing.bouncePenalty}</strong>
                      <small>{t('active.debrief.bounceRule')}</small>
                    </div>
                  </div>
                </div>
              )}
              {(landing.windPenalty ?? 0) > 0 && (
                <div className="score-row score-row--penalty">
                  <div className="score-row__head">
                    <div>
                      <strong>{t('active.debrief.windPenalty')}</strong>
                      <span className="mono">{landing.windSummary}</span>
                    </div>
                    <div className="score-row__score">
                      <strong className="mono">-{landing.windPenalty}</strong>
                      <small>
                        {runwayLabel
                          ? t('active.debrief.runwayRef', { runway: runwayLabel })
                          : t('active.debrief.runwayWind')}
                      </small>
                    </div>
                  </div>
                </div>
              )}
              {(landing.stabilityPenalty ?? 0) > 0 && (
                <div className="score-row score-row--penalty">
                  <div className="score-row__head">
                    <div>
                      <strong>{t('active.debrief.stabilityPenalty')}</strong>
                      <span className="mono">{landing.stabilitySummary}</span>
                    </div>
                    <div className="score-row__score">
                      <strong className="mono">-{landing.stabilityPenalty}</strong>
                      <small>{t('active.debrief.telemetryCheck')}</small>
                    </div>
                  </div>
                </div>
              )}
              {(landing.timeAccelPenalty ?? 0) > 0 && (
                <div className="score-row score-row--penalty">
                  <div className="score-row__head">
                    <div>
                      <strong>{t('active.debrief.timeAccelPenalty')}</strong>
                      <span className="mono">
                        {t('active.debrief.peakRate', {
                          rate:
                            landing.timeAccelMaxRate ??
                            log.telemetry?.maxSimRate ??
                            t('active.debrief.rateAboveOne'),
                        })}
                      </span>
                    </div>
                    <div className="score-row__score">
                      <strong className="mono">-{landing.timeAccelPenalty}</strong>
                      <small>{t('active.debrief.stillVerified')}</small>
                    </div>
                  </div>
                </div>
              )}
            </div>
            {(log.comfort || windLabel) && (
              <div className="debrief-conditions">
                <CloudSun size={15} />
                <span>
                  {log.comfort
                    ? `${t('active.debrief.cabinComfort', {
                        score: log.comfort.score,
                        label: log.comfort.label,
                      })} `
                    : ''}
                  {windLabel
                    ? t('active.debrief.arrivalWindLine', {
                        wind: windLabel,
                        runway: runwayLabel
                          ? ` · ${t('active.debrief.runwayRef', { runway: runwayLabel })}`
                          : '',
                        summary: landing.windSummary ? ` · ${landing.windSummary}` : '',
                      })
                    : ''}
                </span>
              </div>
            )}

            {log.remarks && (
              <div className="debrief-remarks">
                <span className="eyebrow eyebrow--plain">{t('active.debrief.pilotRemarks')}</span>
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
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('active.debrief.realismReport')}</div>
                  <h3 className="section-title" style={{ marginTop: 8 }}>{t('active.debrief.howFlown')}</h3>
                </div>
                <span className={`tag ${realism.score >= 85 ? 'tag--good' : realism.score >= 65 ? 'tag--warn' : 'tag--bad'}`}>
                  {realism.score}/100 · {realism.label}
                </span>
              </div>
              <p className="debrief-realism__lead">{t('active.debrief.realismLead')}</p>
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
                          ? t('active.debrief.flagged', {
                              flagged: check.flaggedSeconds,
                              tracked: check.trackedSeconds,
                            })
                          : t('active.debrief.noWarnings', { tracked: check.trackedSeconds })}
                      </small>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="debrief-realism__empty">{t('active.debrief.realismEmpty')}</p>
              )}
            </section>
          )}
        </div>

        <aside className="debrief-side">
          {isFree ? (
            <section className="card card--pad debrief-pay">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('active.debrief.freeFlight')}</div>
                  <h3 className="section-title" style={{ marginTop: 8 }}>{t('active.debrief.timeAdded')}</h3>
                </div>
                <span className="debrief-pay__icon"><Plane size={18} /></span>
              </div>
              <dl className="pay-rows">
                <div>
                  <dt>{t('active.debrief.pay')} <span className="pay-rows__rate">{t('active.debrief.rateFree')}</span></dt>
                  <dd className="mono">{t('active.debrief.none')}</dd>
                </div>
                <div>
                  <dt>{t('active.debrief.xp')} <span className="pay-rows__rate">{t('active.debrief.notCounted')}</span></dt>
                  <dd className="mono">+0</dd>
                </div>
                <div className="pay-rows__total">
                  <dt>{t('active.debrief.hoursAddedTotal')}</dt>
                  <dd className="mono">+{formatHours(hoursAdded, 1)}</dd>
                </div>
                <div>
                  <dt>{t('active.debrief.hoursFlownScheduled')}</dt>
                  <dd className="mono">{formatHours(hoursFlown, 1)} / {formatHours(hoursAdded, 1)}</dd>
                </div>
              </dl>
              <div className="debrief-meta">
                <div><span>{t('active.debrief.totalFlightHours')}</span><strong className="mono">{formatHours(state.pilot.hours, 1)}</strong></div>
                <div><span>{t('active.debrief.freeHours')}</span><strong className="mono">{formatHours(state.pilot.freeHours ?? 0, 1)}</strong></div>
                <div><span>{t('active.debrief.rank')}</span><strong>{newRank.name} {t('active.debrief.unchanged')}</strong></div>
                {log.comfort && <div><span>{t('active.debrief.cabinComfortLabel')}</span><strong>{log.comfort.score}/100 · {log.comfort.label}</strong></div>}
                {log.flightTimes && <div><span>{t('active.debrief.airborne')}</span><strong className="mono">{formatDuration(Math.round((log.flightTimes.airborneMinutes ?? 0)))}</strong></div>}
                {log.flightTimes && <div><span>{t('active.debrief.gateToGate')}</span><strong className="mono">{formatDuration(Math.round(log.flightTimes.blockMinutes))}</strong></div>}
                {log.tailNumber && <div><span>{t('active.debrief.aircraft')}</span><strong className="mono">{log.tailNumber}</strong></div>}
              </div>
              {log.telemetry?.verified && (
                <div className="callout callout--good" style={{ marginTop: 16 }}>
                  <ShieldCheck size={15} />
                  <span>
                    {log.telemetry.joinedInFlight
                      ? t('active.debrief.verifiedJoined', {
                          runway: log.telemetry.runway.ident,
                          destination: log.telemetry.destination,
                          nm: formatNumberAuto(log.telemetry.pathNm),
                          minutes: Math.max(1, Math.round(log.telemetry.flightMinutes)),
                        })
                      : t('active.debrief.verifiedTakeoff', {
                          origin: log.telemetry.origin,
                          runway: log.telemetry.runway.ident,
                          destination: log.telemetry.destination,
                          nm: formatNumberAuto(log.telemetry.pathNm),
                          minutes: Math.max(1, Math.round(log.telemetry.flightMinutes)),
                        })}
                  </span>
                </div>
              )}
              <div className="callout callout--warn" style={{ marginTop: 16 }}>
                <Info size={15} />
                <span>{t('active.debrief.freeWarning')}</span>
              </div>
            </section>
          ) : (
          <section className="card card--pad debrief-pay">
            <div className="section-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('active.debrief.payStatement')}</div>
                <h3 className="section-title" style={{ marginTop: 8 }}>{t('active.debrief.whatEarned')}</h3>
              </div>
              <span className="debrief-pay__icon"><Wallet size={18} /></span>
            </div>
            <dl className="pay-rows">
              <div>
                <dt>{t('active.debrief.baseSectorPay')}</dt>
                <dd className="mono">{formatMoney(pay.basePay)}</dd>
              </div>
              <div>
                <dt>
                  {t('active.debrief.landingBonus')}{' '}
                  <span className="pay-rows__rate">
                    {bonusPct > 0 ? `${bonusPct}%` : t('active.debrief.noBonusBelow70')}
                  </span>
                </dt>
                <dd className={`mono ${pay.landingBonus > 0 ? 'text-good' : ''}`}>{formatSignedMoney(pay.landingBonus)}</dd>
              </div>
              {pay.reviewFee > 0 && (
                <div className="pay-rows__fee">
                  <dt>
                    {t('active.debrief.reviewFee')}{' '}
                    <span className="pay-rows__rate">{t('active.debrief.gradeBelow60')}</span>
                  </dt>
                  <dd className="mono text-bad">-{formatMoney(pay.reviewFee)}</dd>
                </div>
              )}
              {(log.perDiem ?? 0) > 0 && (
                <div>
                  <dt>
                    {t('active.debrief.perDiem')}{' '}
                    <span className="pay-rows__rate">{formatDuration(log.blockMinutes)}</span>
                  </dt>
                  <dd className="mono text-good">+{formatMoney(log.perDiem ?? 0)}</dd>
                </div>
              )}
              {(log.payloadBonus ?? 0) > 0 && (
                <div>
                  <dt>
                    {t('active.debrief.payloadBonus')}{' '}
                    <span className="pay-rows__rate">
                      {t('active.debrief.loadPct', {
                        percent: Math.round((log.payloadFactor ?? 0) * 100),
                      })}
                    </span>
                  </dt>
                  <dd className="mono text-good">+{formatMoney(log.payloadBonus ?? 0)}</dd>
                </div>
              )}
              <div className="pay-rows__total">
                <dt>{t('active.debrief.totalCredited')}</dt>
                <dd className="mono">{formatMoney(totalCredited)}</dd>
              </div>
              {promotions.length > 0 && (
                <div className="pay-rows__promo">
                  <dt>
                    {promotions.length > 1
                      ? t('active.debrief.promotionBonusPlural')
                      : t('active.debrief.promotionBonus')}
                  </dt>
                  <dd className="mono text-good">
                    +{formatMoney(promotions.reduce((sum, promo) => sum + promo.promotionBonus, 0))}
                  </dd>
                </div>
              )}
            </dl>
            <div className="debrief-meta">
              <div><span>{t('active.debrief.balanceAfter')}</span><strong className="mono">{formatMoney(state.pilot.balance)}</strong></div>
              <div><span>{t('active.debrief.rank')}</span><strong>{newRank.name}</strong></div>
              <div><span>{t('active.debrief.xpEarned')}</span><strong className="mono">+{formatNumberAuto(log.xpEarned)}</strong></div>
              <div><span>{t('active.debrief.hoursAdded')}</span><strong className="mono">+{formatHours(hoursAdded, 1)}</strong></div>
              <div><span>{t('active.debrief.hoursFlownScheduled')}</span><strong className="mono">{formatHours(hoursFlown, 1)} / {formatHours(hoursAdded, 1)}</strong></div>
              {log.comfort && <div><span>{t('active.debrief.cabinComfortLabel')}</span><strong>{log.comfort.score}/100 · {log.comfort.label}</strong></div>}
              {log.flightTimes && <div><span>{t('active.debrief.airborne')}</span><strong className="mono">{formatDuration(Math.round((log.flightTimes.airborneMinutes ?? 0)))}</strong></div>}
              {log.flightTimes && <div><span>{t('active.debrief.gateToGate')}</span><strong className="mono">{formatDuration(Math.round(log.flightTimes.blockMinutes))}</strong></div>}
              {log.tailNumber && <div><span>{t('active.debrief.aircraft')}</span><strong className="mono">{log.tailNumber}</strong></div>}
            </div>
            {log.diversion && (
              <div className="callout callout--warn" style={{ marginTop: 16 }}>
                <MapPin size={15} />
                <span>
                  {t('active.debrief.diversionNote', {
                    alternate: log.diversion.alternateIata,
                    original: log.diversion.originalDestination,
                  })}
                </span>
              </div>
            )}
            {log.telemetry?.verified && (
              <div className="callout callout--good" style={{ marginTop: 16 }}>
                <ShieldCheck size={15} />
                <span>
                  {log.telemetry.joinedInFlight
                    ? `Verified from MSFS telemetry: tracking joined in flight, runway ${log.telemetry.runway.ident} landing at ${log.telemetry.destination}, ${formatNumberAuto(log.telemetry.pathNm)} nm tracked in ${Math.max(1, Math.round(log.telemetry.flightMinutes))} min.`
                    : `Verified from MSFS telemetry: takeoff at ${log.telemetry.origin}, runway ${log.telemetry.runway.ident} landing at ${log.telemetry.destination}, ${formatNumberAuto(log.telemetry.pathNm)} nm tracked in ${Math.max(1, Math.round(log.telemetry.flightMinutes))} min.`}
                </span>
              </div>
            )}
            <div className="callout callout--good" style={{ marginTop: 16 }}>
              <CheckCircle size={15} />
              <span>
                {t('active.debrief.savedLogbook', {
                  average:
                    state.pilot.landingCount > 0
                      ? formatNumberAuto(state.pilot.landingSum / state.pilot.landingCount)
                      : '—',
                  count: state.pilot.landingCount,
                })}
              </span>
            </div>
          </section>
          )}

          <div className="debrief-actions">
            <button type="button" className="btn btn--primary btn--lg btn--block" onClick={() => onFinishDebrief(isFree ? 'freeflight' : 'flights')}>
              <PlaneTakeoff size={17} /> {isFree ? t('active.debrief.flyAnotherFree') : t('active.debrief.flyAnotherSector')}
            </button>
            <div className="debrief-actions__row">
              <button type="button" className="btn btn--outline" onClick={() => onFinishDebrief('logbook')}>
                <BookOpen size={15} /> {t('active.debrief.viewLogbook')}
              </button>
              <button type="button" className="btn btn--outline" onClick={() => onFinishDebrief('overview')}>
                <Sparkles size={15} /> {t('active.debrief.overview')}
              </button>
            </div>
          </div>
        </aside>
      </div>

      <div className="debrief-footnote">
        <Info size={14} /> {t('active.debrief.footnote')}
      </div>
    </>
  );
}

export default ActiveFlightView;
