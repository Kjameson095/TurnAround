import { useMemo } from 'react';
import {
  ArrowRight,
  Award,
  BadgeCheck,
  BookOpen,
  CheckCircle,
  Circle,
  Clock,
  ExternalLink,
  FileText,
  Gauge,
  GraduationCap,
  MapPin,
  PlaneTakeoff,
  Sparkles,
  Target,
  Wallet,
} from 'lucide-react';
import type { CareerState, SimBriefPlan, ViewId } from '../types';
import { getAirport } from '../data/airports';
import { airlineFleetNames, getAirline } from '../data/airlines';
import { AIRCRAFT, RATINGS_BY_ID } from '../data/fleet';
import { getAirlineRoutes, getRoute } from '../data/networks';
import { RANKS, TIER_LABEL } from '../data/ranks';
import {
  computePay,
  formatAltitude,
  formatDate,
  formatDuration,
  formatHours,
  formatHoursMinutes,
  formatMoney,
  formatShortDate,
  formatUtcClock,
  formatUtcDate,
  pathwayPayMultiplier,
  xpProgressInLevel,
} from '../lib/aviation';
import { formatNumberAuto } from '../lib/locale';
import { t } from '../lib/i18n';
import { currencyStatus, dutyStatus, getRank, landingAverage, nextRankInfo } from '../lib/career';
import { localTimeAt, zonedDateTimeToUtc } from '../lib/timetable';
import { planMatchesRoute } from '../lib/weather';
import { AirlineMark, EmptyState, GradeBadge, PageHeader, ProgressRing } from '../components/ui';

interface OverviewProps {
  career: CareerState;
  simbrief: { plan: SimBriefPlan | null; loading: boolean; error: string | null };
  onNavigate: (view: ViewId) => void;
  onBriefRoute: (routeId: string) => void;
  onStartReserved: () => void;
  onOpenCareerTab: (tab: 'offers' | 'ranks') => void;
}

function greeting(): string {
  const hour = new Date().getHours();
  if (hour < 5) return t('ov.greeting.evening');
  if (hour < 12) return t('ov.greeting.morning');
  if (hour < 18) return t('ov.greeting.afternoon');
  return t('ov.greeting.evening');
}

function hmmZ(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${formatUtcClock(date)}z`;
}

export function Overview({ career, simbrief, onNavigate, onBriefRoute, onStartReserved, onOpenCareerTab }: OverviewProps) {
  const pilot = career.pilot;
  const rank = getRank(pilot.rankIndex);
  const airline = getAirline(pilot.employerId);
  const next = nextRankInfo(pilot);
  const avg = landingAverage(pilot);
  const activeFlight = career.activeFlight;
  const reservation = career.reservation ?? null;
  const reservedRouteRaw = reservation ? getRoute(reservation.routeId) : null;
  const reservedRoute = reservedRouteRaw && reservedRouteRaw.airlineId === pilot.employerId ? reservedRouteRaw : null;
  const reservedOrigin = reservedRoute ? getAirport(reservedRoute.origin) : null;
  const reservedDestination = reservedRoute ? getAirport(reservedRoute.destination) : null;
  const reservedArrivalLocal =
    reservation && reservedRoute
      ? localTimeAt(
          new Date(
            zonedDateTimeToUtc(reservation.plannedDate, reservation.plannedDepartureLocal, reservedOrigin?.tz || 'UTC').getTime() +
              reservedRoute.blockMinutes * 60000,
          ),
          reservedDestination?.tz || 'UTC',
        )
      : null;
  const firstName = pilot.name.trim().split(/\s+/)[0] || 'Captain';
  const xpInfo = xpProgressInLevel(pilot.xp);
  const hasRatings = pilot.ratingIds.length > 0;
  const nowIso = new Date().toISOString();
  const duty = dutyStatus(career.log, nowIso);
  const currency = currencyStatus(career, nowIso);
  const baseDelay = activeFlight?.delayMinutes ?? 0;

  const suggested = useMemo(() => {
    if (!airline) return null;
    const routes = getAirlineRoutes(airline.id);
    const ready = routes.filter((route) => pilot.ratingIds.includes(AIRCRAFT[route.aircraftCode]?.ratingId ?? ''));
    const pool = ready.length > 0 ? ready : routes;
    return pool.find((route) => route.origin === pilot.baseIata) ?? pool[0] ?? null;
  }, [airline, pilot.ratingIds, pilot.baseIata]);

  const recentLogs = career.log.slice(0, 4);

  const trackLower = t(pilot.focus === 'cargo' ? 'ov.track.cargo' : 'ov.track.passenger');
  const subtitle = activeFlight
    ? t('ov.subtitle.active', {
        flightNo: activeFlight.flightNo,
        origin: activeFlight.origin,
        destination: activeFlight.destination,
      })
    : airline
      ? next.nextRank
        ? t('ov.subtitle.airlineNext', {
            rank: rank.name,
            airline: airline.name,
            base: pilot.baseIata,
            nextRank: next.nextRank.name,
          })
        : t('ov.subtitle.airlineTop', { rank: rank.name, airline: airline.name, base: pilot.baseIata })
      : hasRatings
        ? t('ov.subtitle.rated', { rating: RATINGS_BY_ID[pilot.ratingIds[0]]?.name ?? 'type' })
        : t('ov.subtitle.cadet', { track: trackLower, balance: formatMoney(pilot.balance) });

  const primaryAction = activeFlight ? (
    <button type="button" className="btn btn--primary" onClick={() => onNavigate('active')}>
      <PlaneTakeoff size={16} /> {t('ov.action.resumeSector')}
    </button>
  ) : airline ? (
    <button
      type="button"
      className="btn btn--primary"
      onClick={() => (suggested ? onBriefRoute(suggested.id) : onNavigate('flights'))}
    >
      <PlaneTakeoff size={16} /> {t('ov.action.briefSector')}
    </button>
  ) : hasRatings ? (
    <button type="button" className="btn btn--primary" onClick={() => onOpenCareerTab('offers')}>
      <Award size={16} /> {t('ov.action.reviewOffers')}
    </button>
  ) : (
    <button type="button" className="btn btn--primary" onClick={() => onNavigate('training')}>
      <GraduationCap size={16} /> {t('ov.action.openAcademy')}
    </button>
  );

  return (
    <>
      <PageHeader
        kicker={t('ov.kicker', { date: formatUtcDate(new Date()) })}
        title={`${greeting()}, ${firstName}.`}
        subtitle={subtitle}
        actions={primaryAction}
      />

      {activeFlight && (
        <button type="button" className="resume-banner" onClick={() => onNavigate('active')}>
          <span className="resume-banner__icon"><PlaneTakeoff size={20} /></span>
          <span className="resume-banner__copy">
            <span className="resume-banner__kicker mono">{t('ov.resume.kicker', { time: hmmZ(activeFlight.startedAt) })}</span>
            <strong>
              {activeFlight.origin} → {activeFlight.destination} · {activeFlight.flightNo}
            </strong>
            <small>{t('ov.resume.text')}</small>
          </span>
          <span className="resume-banner__cta">
            {t('ov.resume.cta')} <ArrowRight size={16} />
          </span>
        </button>
      )}

      {!activeFlight && reservation && reservedRoute && (
        <div className="resume-banner">
          <span className="resume-banner__icon"><Clock size={20} /></span>
          <span className="resume-banner__copy">
            <span className="resume-banner__kicker mono">{t('ov.reserved.kicker', { date: reservation.plannedDate })}</span>
            <strong>
              {reservedRoute.flightNo} · {reservedRoute.origin} → {reservedRoute.destination}
            </strong>
            <small>
              {t('ov.reserved.text', {
                departure: reservation.plannedDepartureLocal,
                originCity: reservedOrigin?.city ?? reservedRoute.origin,
                arrival: reservedArrivalLocal
                  ? t('ov.reserved.arrival', {
                      time: reservedArrivalLocal,
                      city: reservedDestination?.city ?? reservedRoute.destination,
                    })
                  : '',
              })}
            </small>
          </span>
          <span className="resume-banner__actions">
            <button type="button" className="btn btn--sm btn--primary" onClick={onStartReserved}>
              <PlaneTakeoff size={14} /> {t('ov.action.startReserved')}
            </button>
            <button type="button" className="btn btn--sm resume-banner__brief" onClick={() => onBriefRoute(reservedRoute.id)}>
              {t('nav.openBriefing')} <ArrowRight size={14} />
            </button>
          </span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginBottom: 18 }}>
        <section className="card card--pad">
          <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('ov.duty.eyebrow')}</div>
          <strong style={{ display: 'block', marginTop: 8 }}>
            {duty.dutyUsedMinutes > 0
              ? t('ov.duty.used', {
                  used: formatHoursMinutes(duty.dutyUsedMinutes / 60),
                  max: duty.maxDutyMinutes / 60,
                  sectors: duty.sectors,
                  maxSectors: duty.maxSectors,
                })
              : t('ov.duty.restComplete', { max: duty.maxDutyMinutes / 60 })}
          </strong>
          <small className="mono">
            {duty.restUntil
              ? t('ov.duty.nextPeriod', { time: formatDate(duty.restUntil, true) })
              : t('ov.duty.ready')}
            {baseDelay > 0 && activeFlight ? t('ov.duty.delay', { minutes: baseDelay }) : ''}
          </small>
        </section>
        <section className="card card--pad">
          <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('ov.currency.eyebrow')}</div>
          <strong style={{ display: 'block', marginTop: 8 }}>
            {currency.current ? t('ov.currency.current') : t('ov.currency.notCurrent')}
          </strong>
          <small className="mono">{currency.detail}</small>
        </section>
      </div>

      <div className="ov-hero">
        <section className="card card--dark ov-rank">
          <div className="ov-rank__pattern" aria-hidden="true" />
          <span className="ov-rank__watermark" aria-hidden="true">{rank.short}</span>
          <div className="ov-rank__content">
            <div className="ov-rank__top">
              {airline ? (
                <div className="ov-rank__employer">
                  <AirlineMark airline={airline} size="sm" />
                  <div>
                    <span>{airline.name}</span>
                    <small>{pilot.baseIata ? `${t('nav.baseLabel', { code: pilot.baseIata })} · ` : ''}{TIER_LABEL[airline.tier]}</small>
                  </div>
                </div>
              ) : (
                <div className="ov-rank__employer">
                  <span className="ov-rank__free"><GraduationCap size={18} /></span>
                  <div>
                    <span>{t('ov.rank.freeAgent')}</span>
                    <small>
                      {t(pilot.focus === 'cargo' ? 'nav.trackCargo' : 'nav.trackPassenger')} · {t('ov.rank.noEmployer')}
                    </small>
                  </div>
                </div>
              )}
              <span className="tag tag--dark-glass">
                <Sparkles size={11} /> {t('ov.rank.level', { level: xpInfo.level })}
              </span>
            </div>

            <div className="ov-rank__main">
              <div className="eyebrow eyebrow--light"><span className="eyebrow__tick" /> {t('ov.rank.current')}</div>
              <h2 className="ov-rank__name">{rank.name}</h2>
              <p className="ov-rank__desc">{rank.description}</p>
            </div>

            <div className="ov-rank__foot">
              <div className="ov-rank__xp">
                <div className="ov-rank__xp-row">
                  <span>{t('ov.rank.levelProgress', { level: xpInfo.level })}</span>
                  <span className="mono">{formatNumberAuto(xpInfo.into)} / {formatNumberAuto(xpInfo.span)} XP</span>
                </div>
                <div className="ov-rank__xp-bar"><i style={{ width: `${xpInfo.pct}%` }} /></div>
                <div className="ov-rank__xp-foot mono">{t('ov.rank.totalXp', { xp: formatNumberAuto(pilot.xp) })}</div>
              </div>
              <div className="ov-rank__actions">
                <button type="button" className="btn btn--light btn--sm" onClick={() => onOpenCareerTab('ranks')}>
                  <Award size={14} /> {t('ov.rank.rankLadder')}
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="card card--pad ov-next">
          <div className="ov-next__head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {next.nextRank ? t('ov.next.eyebrow') : t('ov.next.topLadder')}</div>
              <h3 className="ov-next__title">{next.nextRank ? next.nextRank.name : t('ov.next.topRankName')}</h3>
              <p className="ov-next__sub">
                {next.nextRank
                  ? t('ov.next.pay', {
                      multiplier: next.nextRank.payMultiplier.toFixed(2),
                      bonus: formatMoney(next.nextRank.promotionBonus),
                    })
                  : t('ov.next.highest')}
              </p>
            </div>
            {next.nextRank ? (
              <ProgressRing
                value={next.progress}
                size={92}
                stroke={8}
                tone={next.ready ? 'good' : 'brand'}
                ariaLabel={t('ov.next.aria', { progress: next.progress })}
              >
                <strong className="ov-next__ring-value">{next.progress}%</strong>
                <span className="ov-next__ring-label">{t('ov.next.ready')}</span>
              </ProgressRing>
            ) : (
              <span className="ov-next__crown"><Award size={28} /></span>
            )}
          </div>

          {next.nextRank ? (
            <div className="req-list">
              {next.requirements.map((req) => (
                <div className="req-row" key={req.key}>
                  <span className={`req-row__icon ${req.met ? 'req-row__icon--met' : ''}`}>
                    {req.met ? <CheckCircle size={16} /> : <Circle size={16} />}
                  </span>
                  <div className="req-row__body">
                    <div className="req-row__line">
                      <strong>{req.label}</strong>
                      <span className="mono">{req.detail}</span>
                    </div>
                    <div className="req-row__bar">
                      <i className={req.met ? 'is-met' : ''} style={{ width: `${Math.round(req.ratio * 100)}%` }} />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="ov-next__done">{t('ov.next.done')}</p>
          )}

          <div className="ov-next__foot">
            {!airline && !hasRatings ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => onNavigate('training')}>
                {t('ov.action.earnFirstRating')} <ArrowRight size={14} />
              </button>
            ) : !airline ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => onOpenCareerTab('offers')}>
                {t('ov.action.reviewOffers')} <ArrowRight size={14} />
              </button>
            ) : next.nextRank ? (
              <button
                type="button"
                className="btn btn--ink btn--sm"
                onClick={() => (suggested ? onBriefRoute(suggested.id) : onNavigate('flights'))}
              >
                {t('ov.action.flyNextSector')} <ArrowRight size={14} />
              </button>
            ) : null}
            <button type="button" className="text-link" onClick={() => onOpenCareerTab('ranks')}>
              {t('ov.action.fullRankLadder')} <ArrowRight size={13} />
            </button>
          </div>
        </section>
      </div>

      <div className="stats-grid">
        <button type="button" className="stat-card card" onClick={() => onNavigate('finances')}>
          <span className="stat-card__icon"><Wallet size={18} /></span>
          <span className="stat-card__label">{t('ov.stat.balance')}</span>
          <strong className="stat-card__value">{formatMoney(pilot.balance)}</strong>
          <span className="stat-card__sub">{t('ov.stat.balanceSub')}</span>
        </button>
        <div className="stat-card card">
          <span className="stat-card__icon"><Clock size={18} /></span>
          <span className="stat-card__label">{t('ov.stat.hours')}</span>
          <strong className="stat-card__value">{formatHours(pilot.hours, 1)}</strong>
          <span className="stat-card__sub">
            {t('ov.stat.hoursSub', {
              sectors: formatNumberAuto(pilot.flights),
              freeFlights: formatNumberAuto(career.log.filter((log) => log.freeFlight === true).length),
            })}
          </span>
        </div>
        <div className="stat-card card">
          <span className="stat-card__icon"><Gauge size={18} /></span>
          <span className="stat-card__label">{t('ov.stat.landingAvg')}</span>
          <strong className="stat-card__value">
            {pilot.landingCount > 0 ? avg.toFixed(1) : '—'}
            {pilot.landingCount > 0 && <small>/100</small>}
          </strong>
          <span className="stat-card__sub">
            {pilot.landingCount > 0
              ? t('ov.stat.landingsGraded', { count: formatNumberAuto(pilot.landingCount) })
              : t('ov.stat.noLandings')}
          </span>
        </div>
        <button type="button" className="stat-card card" onClick={() => onNavigate('training')}>
          <span className="stat-card__icon"><BadgeCheck size={18} /></span>
          <span className="stat-card__label">{t('ov.stat.ratings')}</span>
          <strong className="stat-card__value">
            {pilot.ratingIds.length}
            <small> {t('ov.stat.held')}</small>
          </strong>
          <span className="stat-card__sub">
            {pilot.ratingIds.length > 0
              ? pilot.ratingIds.map((id) => RATINGS_BY_ID[id]?.short ?? id).join(' · ')
              : t('ov.stat.visitAcademy')}
          </span>
        </button>
      </div>

      <div className="ov-grid">
        <div className="ov-col">
          <section className="card ov-sector">
            <div className="ov-card-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('ov.sector.eyebrow')}</div>
                <h3 className="section-title" style={{ marginTop: 8 }}>
                  {airline
                    ? suggested?.origin === pilot.baseIata
                      ? t('ov.sector.outOfBase', { base: pilot.baseIata })
                      : t('ov.sector.fromSchedule')
                    : t('ov.sector.firstFlight')}
                </h3>
              </div>
              {airline && (
                <button type="button" className="text-link" onClick={() => onNavigate('flights')}>
                  {t('ov.action.allRoutes')} <ArrowRight size={13} />
                </button>
              )}
            </div>

            {airline && suggested ? (
              <SuggestedSector
                career={career}
                routeId={suggested.id}
                onBrief={() => onBriefRoute(suggested.id)}
                onOpenAcademy={() => onNavigate('training')}
                onOpenBoard={() => onNavigate('flights')}
              />
            ) : (
              <EmptyState
                icon={PlaneTakeoff}
                tone="brand"
                title={t('ov.sector.emptyTitle')}
                text={hasRatings ? t('ov.sector.emptyRated') : t('ov.sector.emptyCadet')}
                action={
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => (hasRatings ? onOpenCareerTab('offers') : onNavigate('training'))}
                  >
                    {hasRatings ? t('ov.action.reviewOffers') : t('ov.action.openAcademy')} <ArrowRight size={15} />
                  </button>
                }
              />
            )}
          </section>

          <section className="card ov-log">
            <div className="ov-card-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('ov.log.eyebrow')}</div>
                <h3 className="section-title" style={{ marginTop: 8 }}>{t('ov.log.recent')}</h3>
              </div>
              {recentLogs.length > 0 && (
                <button type="button" className="text-link" onClick={() => onNavigate('logbook')}>
                  {t('ov.action.openLogbook')} <ArrowRight size={13} />
                </button>
              )}
            </div>
            {recentLogs.length > 0 ? (
              <div className="recent-list">
                {recentLogs.map((log) => (
                  <button type="button" className="recent-row" key={log.id} onClick={() => onNavigate('logbook')}>
                    <span className="recent-row__date mono">{formatShortDate(log.date)}</span>
                    <span className="recent-row__flight">
                      <strong>{log.origin} → {log.destination}</strong>
                      <small>
                        {t('ov.log.rowMeta', {
                          airline: getAirline(log.airlineId)?.iata ?? '',
                          flightNo: log.flightNo,
                          aircraft: log.aircraftCode,
                          type: t(log.cargo ? 'ov.trackName.cargo' : 'ov.trackName.passenger'),
                        })}
                        {log.freeFlight ? t('ov.log.freeFlightSuffix') : ''}
                      </small>
                    </span>
                    <span className="recent-row__grade">
                      <GradeBadge grade={log.landing.grade} overall={log.landing.overall} size="sm" />
                      <span className="mono">{log.landing.overall}</span>
                    </span>
                    <span className="recent-row__pay mono">{log.freeFlight ? '—' : formatMoney(log.pay.total)}</span>
                  </button>
                ))}
              </div>
            ) : (
              <EmptyState
                icon={BookOpen}
                title={t('ov.log.emptyTitle')}
                text={airline ? t('ov.log.emptyAirline') : t('ov.log.emptyNoAirline')}
                action={
                  airline ? (
                    <button type="button" className="btn btn--outline" onClick={() => onNavigate('flights')}>
                      {t('ov.action.openFlightBoard')}
                    </button>
                  ) : undefined
                }
              />
            )}
          </section>
        </div>

        <div className="ov-col">
          <section className="card ov-airline">
            {airline ? (
              <>
                <div className="ov-airline__head">
                  <AirlineMark airline={airline} size="lg" />
                  <div>
                    <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('ov.airline.eyebrow')}</div>
                    <h3 className="ov-airline__name">{airline.name}</h3>
                    <p className="ov-airline__tagline">{airline.tagline}</p>
                  </div>
                </div>
                <p className="ov-airline__desc">{airline.description}</p>
                <div className="ov-airline__chips">
                  <span className="tag tag--brand">{TIER_LABEL[airline.tier]}</span>
                  <span className="tag tag--neutral">{t('ov.airline.payFactor', { multiplier: airline.payMultiplier.toFixed(2) })}</span>
                  <span className="tag tag--neutral">
                    {t('ov.airline.routes', { count: formatNumberAuto(getAirlineRoutes(airline.id).length) })}
                  </span>
                </div>
                <dl className="detail-list detail-list--compact">
                  <div>
                    <dt>{t('ov.airline.base')}</dt>
                    <dd>
                      <MapPin size={13} /> {pilot.baseIata} · {getAirport(pilot.baseIata)?.name ?? ''}
                    </dd>
                  </div>
                  <div>
                    <dt>{t('ov.airline.hubs')}</dt>
                    <dd>{airline.hubs.join(' · ')}</dd>
                  </div>
                  <div>
                    <dt>{t('ov.airline.fleet')}</dt>
                    <dd>{airlineFleetNames(airline).join(' · ')}</dd>
                  </div>
                </dl>
                <div className="ov-airline__actions">
                  <button type="button" className="btn btn--primary btn--sm" onClick={() => onNavigate('flights')}>
                    <PlaneTakeoff size={14} /> {t('ov.action.openFlightBoard')}
                  </button>
                  <button type="button" className="btn btn--outline btn--sm" onClick={() => onOpenCareerTab('offers')}>
                    {t('nav.career')}
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="ov-card-head">
                  <div>
                    <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('ov.airline.eyebrow')}</div>
                    <h3 className="section-title" style={{ marginTop: 8 }}>{t('ov.airline.noEmployer')}</h3>
                  </div>
                  <Award size={20} className="muted" />
                </div>
                <p className="ov-airline__desc">
                  {t('ov.airline.noEmployerText', { track: trackLower })}
                </p>
                <ol className="ov-steps">
                  <li className={hasRatings ? 'is-done' : 'is-current'}>
                    <span>{hasRatings ? <CheckCircle size={15} /> : '1'}</span>
                    <div>
                      <strong>{t('ov.steps.earn')}</strong>
                      <small>
                        {hasRatings
                          ? pilot.ratingIds.length === 1
                            ? t('ov.steps.earnOne')
                            : t('ov.steps.earnMany', { count: formatNumberAuto(pilot.ratingIds.length) })
                          : t('ov.steps.entryOpen')}
                      </small>
                    </div>
                  </li>
                  <li className={hasRatings ? 'is-current' : ''}>
                    <span>2</span>
                    <div>
                      <strong>{t('ov.steps.sign')}</strong>
                      <small>{t('ov.steps.signText')}</small>
                    </div>
                  </li>
                  <li>
                    <span>3</span>
                    <div>
                      <strong>{t('ov.steps.fly')}</strong>
                      <small>{t('ov.steps.flyText')}</small>
                    </div>
                  </li>
                </ol>
                <div className="ov-airline__actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => (hasRatings ? onOpenCareerTab('offers') : onNavigate('training'))}
                  >
                    {hasRatings ? t('ov.action.reviewOffers') : t('ov.action.openAcademy')} <ArrowRight size={14} />
                  </button>
                  {hasRatings && (
                    <button type="button" className="btn btn--outline btn--sm" onClick={() => onNavigate('training')}>
                      {t('ov.action.addRating')}
                    </button>
                  )}
                </div>
              </>
            )}
          </section>

          <section className="card card--pad ov-simbrief">
            <div className="ov-card-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> SimBrief</div>
                <h3 className="section-title" style={{ marginTop: 8 }}>{t('ov.sb.title')}</h3>
              </div>
              <span className={`tag ${simbrief.plan ? 'tag--good' : simbrief.error ? 'tag--bad' : 'tag--outline'}`}>
                {simbrief.loading
                  ? t('ov.sb.syncing')
                  : simbrief.plan
                    ? t('ov.sb.linked')
                    : simbrief.error
                      ? t('ov.sb.checkLink')
                      : t('ov.sb.notLinked')}
              </span>
            </div>
            {simbrief.plan ? (
              <>
                <div className="ov-sb-route">
                  <div>
                    <strong>{simbrief.plan.origin.iata || simbrief.plan.origin.icao}</strong>
                    <span>{simbrief.plan.origin.name || simbrief.plan.origin.icao}</span>
                  </div>
                  <span className="ov-sb-route__line" aria-hidden="true"><i /><PlaneTakeoff size={15} /><i /></span>
                  <div className="ov-sb-route__right">
                    <strong>{simbrief.plan.destination.iata || simbrief.plan.destination.icao}</strong>
                    <span>{simbrief.plan.destination.name || simbrief.plan.destination.icao}</span>
                  </div>
                </div>
                <div className="ov-sb-meta">
                  <span><small>{t('ov.sb.flight')}</small><strong className="mono">{simbrief.plan.airlineIcao} {simbrief.plan.flightNumber || simbrief.plan.callsign}</strong></span>
                  <span><small>{t('ov.sb.aircraft')}</small><strong>{simbrief.plan.aircraft.name || simbrief.plan.aircraft.icao}</strong></span>
                  <span><small>{t('ov.sb.block')}</small><strong>{simbrief.plan.blockMinutes ? formatDuration(simbrief.plan.blockMinutes) : '—'}</strong></span>
                </div>
                <div className="ov-simbrief__actions">
                  {suggested && planMatchesRoute(simbrief.plan, suggested) ? (
                    <span className="tag tag--good"><CheckCircle size={11} /> {t('ov.sb.matches')}</span>
                  ) : (
                    <span className="small-muted">
                      {t('ov.sb.latestOfp', { date: formatDate(simbrief.plan.generatedAt ?? simbrief.plan.fetchedAt) })}
                    </span>
                  )}
                  <div className="ov-simbrief__links">
                    {simbrief.plan.pdfUrl && (
                      <a className="text-link" href={simbrief.plan.pdfUrl} target="_blank" rel="noreferrer">
                        <FileText size={13} /> {t('ov.sb.ofpPdf')} <ExternalLink size={12} />
                      </a>
                    )}
                    <button type="button" className="text-link" onClick={() => onNavigate('integrations')}>
                      {t('ov.action.manage')}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="ov-airline__desc">
                  {simbrief.error ? simbrief.error : t('ov.sb.connectText')}
                </p>
                <div className="ov-airline__actions">
                  <button type="button" className="btn btn--ink btn--sm" onClick={() => onNavigate('integrations')}>
                    {simbrief.error ? t('ov.sb.checkLinkCta') : t('nav.chip.simbriefConnect')} <ArrowRight size={14} />
                  </button>
                </div>
              </>
            )}
          </section>

          <section className="card card--pad ov-ratings">
            <div className="ov-card-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('ov.ratings.eyebrow')}</div>
                <h3 className="section-title" style={{ marginTop: 8 }}>{t('ov.ratings.title')}</h3>
              </div>
              <button type="button" className="text-link" onClick={() => onNavigate('training')}>
                {t('nav.training')} <ArrowRight size={13} />
              </button>
            </div>
            {hasRatings ? (
              <div className="ov-ratings__list">
                {pilot.ratingIds.map((id) => {
                  const rating = RATINGS_BY_ID[id];
                  if (!rating) return null;
                  return (
                    <div className="ov-rating" key={id}>
                      <span className="ov-rating__badge mono">{rating.short}</span>
                      <div>
                        <strong>{rating.name}</strong>
                        <small>{rating.covers.map((code) => AIRCRAFT[code]?.code ?? code).join(' · ')}</small>
                      </div>
                      <BadgeCheck size={16} className="text-good" />
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="ov-ratings__empty">
                <span className="ov-ratings__empty-icon"><Target size={18} /></span>
                <p>{t('ov.ratings.empty')}</p>
              </div>
            )}
          </section>
        </div>
      </div>
    </>
  );
}

function SuggestedSector({
  career,
  routeId,
  onBrief,
  onOpenAcademy,
  onOpenBoard,
}: {
  career: CareerState;
  routeId: string;
  onBrief: () => void;
  onOpenAcademy: () => void;
  onOpenBoard: () => void;
}) {
  const pilot = career.pilot;
  const airline = getAirline(pilot.employerId);
  const routes = airline ? getAirlineRoutes(airline.id) : [];
  const route = routes.find((item) => item.id === routeId);
  if (!airline || !route) return null;
  const aircraft = AIRCRAFT[route.aircraftCode];
  const rating = RATINGS_BY_ID[aircraft.ratingId];
  const hasRating = pilot.ratingIds.includes(aircraft.ratingId);
  const rank = getRank(pilot.rankIndex);
  const pay = computePay(route, airline, aircraft, rank, 85, pathwayPayMultiplier(pilot));
  const origin = getAirport(route.origin);
  const destination = getAirport(route.destination);

  return (
    <div className="suggested">
      <div className="suggested__top">
        <span className="tag tag--neutral"><Clock size={11} /> {formatDuration(route.blockMinutes)}</span>
        <span className="tag tag--neutral">{route.aircraftCode} · {aircraft.name}</span>
        <span className="tag tag--neutral">
          {route.cargo
            ? t('ov.suggested.payload', {
                type: t('ov.trackName.cargo'),
                payload: aircraft.payloadT.toFixed(1),
              })
            : t('ov.suggested.seats', {
                type: t('ov.trackName.passenger'),
                seats: formatNumberAuto(aircraft.seats),
              })}
        </span>
        {hasRating ? (
          <span className="tag tag--good"><CheckCircle size={11} /> {t('ov.suggested.inRating')}</span>
        ) : (
          <span className="tag tag--warn">{t('ov.suggested.ratingNeeded', { rating: rating.short })}</span>
        )}
      </div>
      <div className="suggested__route">
        <div className="suggested__port">
          <strong>{route.origin}</strong>
          <span>{origin?.city ?? ''}</span>
          <small className="mono">{origin?.icao}</small>
        </div>
        <div className="suggested__mid">
          <span className="mono">{route.flightNo}</span>
          <div className="suggested__line" aria-hidden="true"><i /><PlaneTakeoff size={16} /><i /></div>
          <span className="mono">{formatNumberAuto(route.distanceNm)} nm · {formatAltitude(route.cruiseAltFt)}</span>
        </div>
        <div className="suggested__port suggested__port--right">
          <strong>{route.destination}</strong>
          <span>{destination?.city ?? ''}</span>
          <small className="mono">{destination?.icao}</small>
        </div>
      </div>
      <div className="suggested__foot">
        <div className="suggested__pay">
          <span>{t('ov.suggested.estPay')}</span>
          <strong>{formatMoney(pay.total)}</strong>
          <small>{t('ov.suggested.payNote', { rank: rank.name })}</small>
        </div>
        <div className="suggested__actions">
          {hasRating ? (
            <button type="button" className="btn btn--primary" onClick={onBrief}>
              {t('ov.suggested.brief')} <ArrowRight size={15} />
            </button>
          ) : (
            <>
              <button type="button" className="btn btn--outline" onClick={onOpenBoard}>
                {t('ov.suggested.viewRoute')}
              </button>
              <button type="button" className="btn btn--ink" onClick={onOpenAcademy}>
                {t('ov.suggested.getRating', { rating: rating.short })}
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
