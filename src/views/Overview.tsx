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
  formatUtcDate,
  pathwayPayMultiplier,
  xpProgressInLevel,
} from '../lib/aviation';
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
  if (hour < 5) return 'Good evening';
  if (hour < 12) return 'Good morning';
  if (hour < 18) return 'Good afternoon';
  return 'Good evening';
}

function hmmZ(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${date.toLocaleTimeString('en-GB', { hour: '2-digit', minute: '2-digit', timeZone: 'UTC' })}z`;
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

  const subtitle = activeFlight
    ? `${activeFlight.flightNo} from ${activeFlight.origin} to ${activeFlight.destination} is in progress. Resume it below when you land.`
    : airline
      ? `You are ${rank.name} at ${airline.name}, based at ${pilot.baseIata}. ${next.nextRank ? `Next stripe: ${next.nextRank.name}.` : 'You hold the top rank.'}`
      : hasRatings
        ? `Your ${RATINGS_BY_ID[pilot.ratingIds[0]]?.name ?? 'type'} rating is ready. Find an airline that flies your aircraft and sign your first contract.`
        : `You are a Cadet on the ${pilot.focus} track with ${formatMoney(pilot.balance)} in the bank. Start in the Academy to earn your first type rating.`;

  const primaryAction = activeFlight ? (
    <button type="button" className="btn btn--primary" onClick={() => onNavigate('active')}>
      <PlaneTakeoff size={16} /> Resume active sector
    </button>
  ) : airline ? (
    <button
      type="button"
      className="btn btn--primary"
      onClick={() => (suggested ? onBriefRoute(suggested.id) : onNavigate('flights'))}
    >
      <PlaneTakeoff size={16} /> Brief a sector
    </button>
  ) : hasRatings ? (
    <button type="button" className="btn btn--primary" onClick={() => onOpenCareerTab('offers')}>
      <Award size={16} /> Review airline offers
    </button>
  ) : (
    <button type="button" className="btn btn--primary" onClick={() => onNavigate('training')}>
      <GraduationCap size={16} /> Open Academy
    </button>
  );

  return (
    <>
      <PageHeader
        kicker={`Overview · ${formatUtcDate(new Date())}`}
        title={`${greeting()}, ${firstName}.`}
        subtitle={subtitle}
        actions={primaryAction}
      />

      {activeFlight && (
        <button type="button" className="resume-banner" onClick={() => onNavigate('active')}>
          <span className="resume-banner__icon"><PlaneTakeoff size={20} /></span>
          <span className="resume-banner__copy">
            <span className="resume-banner__kicker mono">Sector in progress · started {hmmZ(activeFlight.startedAt)}</span>
            <strong>
              {activeFlight.origin} → {activeFlight.destination} · {activeFlight.flightNo}
            </strong>
            <small>Land in MSFS 2024, then file your PIREP to get graded and paid.</small>
          </span>
          <span className="resume-banner__cta">
            Resume sector <ArrowRight size={16} />
          </span>
        </button>
      )}

      {!activeFlight && reservation && reservedRoute && (
        <div className="resume-banner">
          <span className="resume-banner__icon"><Clock size={20} /></span>
          <span className="resume-banner__copy">
            <span className="resume-banner__kicker mono">Reserved flight · {reservation.plannedDate}</span>
            <strong>
              {reservedRoute.flightNo} · {reservedRoute.origin} → {reservedRoute.destination}
            </strong>
            <small>
              Departs {reservation.plannedDepartureLocal} local ({reservedOrigin?.city ?? reservedRoute.origin})
              {reservedArrivalLocal ? ` · Arrives ${reservedArrivalLocal} local (${reservedDestination?.city ?? reservedRoute.destination})` : ''}.
              This is only a plan. You can fly any sector at any time.
            </small>
          </span>
          <span className="resume-banner__actions">
            <button type="button" className="btn btn--sm btn--primary" onClick={onStartReserved}>
              <PlaneTakeoff size={14} /> Start reserved sector
            </button>
            <button type="button" className="btn btn--sm resume-banner__brief" onClick={() => onBriefRoute(reservedRoute.id)}>
              Open briefing <ArrowRight size={14} />
            </button>
          </span>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 12, marginBottom: 18 }}>
        <section className="card card--pad">
          <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Duty and rest</div>
          <strong style={{ display: 'block', marginTop: 8 }}>
            {duty.dutyUsedMinutes > 0
              ? `Duty ${formatHoursMinutes(duty.dutyUsedMinutes / 60)} of ${duty.maxDutyMinutes / 60} h · ${duty.sectors}/${duty.maxSectors} sectors`
              : `Rest complete · max ${duty.maxDutyMinutes / 60} h duty`}
          </strong>
          <small className="mono">
            {duty.restUntil ? `Next duty period after ${formatDate(duty.restUntil, true)}` : 'Ready for a new duty period'}
            {baseDelay > 0 && activeFlight ? ` · Delay ${baseDelay} min` : ''}
          </small>
        </section>
        <section className="card card--pad">
          <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Landing currency</div>
          <strong style={{ display: 'block', marginTop: 8 }}>
            {currency.current ? 'Current' : 'Not current — recurrent training needed'}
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
                    <small>{pilot.baseIata ? `Base ${pilot.baseIata}` : ''} · {TIER_LABEL[airline.tier]}</small>
                  </div>
                </div>
              ) : (
                <div className="ov-rank__employer">
                  <span className="ov-rank__free"><GraduationCap size={18} /></span>
                  <div>
                    <span>Free agent</span>
                    <small>{pilot.focus === 'cargo' ? 'Cargo track' : 'Passenger track'} · No employer yet</small>
                  </div>
                </div>
              )}
              <span className="tag tag--dark-glass">
                <Sparkles size={11} /> Level {xpInfo.level}
              </span>
            </div>

            <div className="ov-rank__main">
              <div className="eyebrow eyebrow--light"><span className="eyebrow__tick" /> Current rank</div>
              <h2 className="ov-rank__name">{rank.name}</h2>
              <p className="ov-rank__desc">{rank.description}</p>
            </div>

            <div className="ov-rank__foot">
              <div className="ov-rank__xp">
                <div className="ov-rank__xp-row">
                  <span>Level {xpInfo.level} progress</span>
                  <span className="mono">{xpInfo.into.toLocaleString('en-US')} / {xpInfo.span.toLocaleString('en-US')} XP</span>
                </div>
                <div className="ov-rank__xp-bar"><i style={{ width: `${xpInfo.pct}%` }} /></div>
                <div className="ov-rank__xp-foot mono">Total XP {pilot.xp.toLocaleString('en-US')}</div>
              </div>
              <div className="ov-rank__actions">
                <button type="button" className="btn btn--light btn--sm" onClick={() => onOpenCareerTab('ranks')}>
                  <Award size={14} /> Rank ladder
                </button>
              </div>
            </div>
          </div>
        </section>

        <section className="card card--pad ov-next">
          <div className="ov-next__head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {next.nextRank ? 'Next rank' : 'Top of the ladder'}</div>
              <h3 className="ov-next__title">{next.nextRank ? next.nextRank.name : 'Fleet Commander'}</h3>
              <p className="ov-next__sub">
                {next.nextRank
                  ? `Pay x${next.nextRank.payMultiplier.toFixed(2)} · promotion bonus ${formatMoney(next.nextRank.promotionBonus)}`
                  : 'You have reached the highest rank in TurnAround.'}
              </p>
            </div>
            {next.nextRank ? (
              <ProgressRing value={next.progress} size={92} stroke={8} tone={next.ready ? 'good' : 'brand'} ariaLabel={`${next.progress}% of next rank requirements`}>
                <strong className="ov-next__ring-value">{next.progress}%</strong>
                <span className="ov-next__ring-label">ready</span>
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
            <p className="ov-next__done">Every rank, rating and landing bonus is open to you. Keep flying the line and set the standard for the fleet.</p>
          )}

          <div className="ov-next__foot">
            {!airline && !hasRatings ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => onNavigate('training')}>
                Earn your first type rating <ArrowRight size={14} />
              </button>
            ) : !airline ? (
              <button type="button" className="btn btn--primary btn--sm" onClick={() => onOpenCareerTab('offers')}>
                Review airline offers <ArrowRight size={14} />
              </button>
            ) : next.nextRank ? (
              <button
                type="button"
                className="btn btn--ink btn--sm"
                onClick={() => (suggested ? onBriefRoute(suggested.id) : onNavigate('flights'))}
              >
                Fly the next sector <ArrowRight size={14} />
              </button>
            ) : null}
            <button type="button" className="text-link" onClick={() => onOpenCareerTab('ranks')}>
              Full rank ladder <ArrowRight size={13} />
            </button>
          </div>
        </section>
      </div>

      <div className="stats-grid">
        <button type="button" className="stat-card card" onClick={() => onNavigate('finances')}>
          <span className="stat-card__icon"><Wallet size={18} /></span>
          <span className="stat-card__label">Balance</span>
          <strong className="stat-card__value">{formatMoney(pilot.balance)}</strong>
          <span className="stat-card__sub">Available funds · open finances</span>
        </button>
        <div className="stat-card card">
          <span className="stat-card__icon"><Clock size={18} /></span>
          <span className="stat-card__label">Flight hours</span>
          <strong className="stat-card__value">{formatHours(pilot.hours, 1)}</strong>
          <span className="stat-card__sub">
            {pilot.flights} career sectors · {career.log.filter((log) => log.freeFlight === true).length} free flight
            {career.log.filter((log) => log.freeFlight === true).length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="stat-card card">
          <span className="stat-card__icon"><Gauge size={18} /></span>
          <span className="stat-card__label">Landing average</span>
          <strong className="stat-card__value">
            {pilot.landingCount > 0 ? avg.toFixed(1) : '—'}
            {pilot.landingCount > 0 && <small>/100</small>}
          </strong>
          <span className="stat-card__sub">
            {pilot.landingCount > 0 ? `${pilot.landingCount} landings graded` : 'No landings graded yet'}
          </span>
        </div>
        <button type="button" className="stat-card card" onClick={() => onNavigate('training')}>
          <span className="stat-card__icon"><BadgeCheck size={18} /></span>
          <span className="stat-card__label">Type ratings</span>
          <strong className="stat-card__value">
            {pilot.ratingIds.length}
            <small> held</small>
          </strong>
          <span className="stat-card__sub">
            {pilot.ratingIds.length > 0
              ? pilot.ratingIds.map((id) => RATINGS_BY_ID[id]?.short ?? id).join(' · ')
              : 'Visit the Academy to start'}
          </span>
        </button>
      </div>

      <div className="ov-grid">
        <div className="ov-col">
          <section className="card ov-sector">
            <div className="ov-card-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Next sector</div>
                <h3 className="section-title" style={{ marginTop: 8 }}>
                  {airline ? (suggested?.origin === pilot.baseIata ? `Out of your base, ${pilot.baseIata}` : 'From the schedule') : 'Your first flight'}
                </h3>
              </div>
              {airline && (
                <button type="button" className="text-link" onClick={() => onNavigate('flights')}>
                  All routes <ArrowRight size={13} />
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
                title="No sector to brief yet"
                text={
                  hasRatings
                    ? 'Your type rating is ready. Sign with an airline in the Airline office to unlock its real route network and flight board.'
                    : 'Earn a type rating in the Academy to unlock real airline routes and offers.'
                }
                action={
                  <button
                    type="button"
                    className="btn btn--primary"
                    onClick={() => (hasRatings ? onOpenCareerTab('offers') : onNavigate('training'))}
                  >
                    {hasRatings ? 'View airline offers' : 'Open Academy'} <ArrowRight size={15} />
                  </button>
                }
              />
            )}
          </section>

          <section className="card ov-log">
            <div className="ov-card-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Logbook</div>
                <h3 className="section-title" style={{ marginTop: 8 }}>Recent landings</h3>
              </div>
              {recentLogs.length > 0 && (
                <button type="button" className="text-link" onClick={() => onNavigate('logbook')}>
                  Open logbook <ArrowRight size={13} />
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
                        {getAirline(log.airlineId)?.iata ?? ''} {log.flightNo} · {log.aircraftCode} · {log.cargo ? 'Cargo' : 'Passenger'}
                        {log.freeFlight ? ' · Free flight' : ''}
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
                title="Logbook empty"
                text={
                  airline
                    ? 'Your first PIREP will appear here with its landing grade, remarks and pay.'
                    : 'Once you sign with an airline and file your first sector, your landings will be logged here.'
                }
                action={
                  airline ? (
                    <button type="button" className="btn btn--outline" onClick={() => onNavigate('flights')}>
                      Open Flight board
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
                    <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Your airline</div>
                    <h3 className="ov-airline__name">{airline.name}</h3>
                    <p className="ov-airline__tagline">{airline.tagline}</p>
                  </div>
                </div>
                <p className="ov-airline__desc">{airline.description}</p>
                <div className="ov-airline__chips">
                  <span className="tag tag--brand">{TIER_LABEL[airline.tier]}</span>
                  <span className="tag tag--neutral">x{airline.payMultiplier.toFixed(2)} pay factor</span>
                  <span className="tag tag--neutral">{getAirlineRoutes(airline.id).length} routes</span>
                </div>
                <dl className="detail-list detail-list--compact">
                  <div>
                    <dt>Base</dt>
                    <dd>
                      <MapPin size={13} /> {pilot.baseIata} · {getAirport(pilot.baseIata)?.name ?? ''}
                    </dd>
                  </div>
                  <div>
                    <dt>Hubs</dt>
                    <dd>{airline.hubs.join(' · ')}</dd>
                  </div>
                  <div>
                    <dt>Fleet</dt>
                    <dd>{airlineFleetNames(airline).join(' · ')}</dd>
                  </div>
                </dl>
                <div className="ov-airline__actions">
                  <button type="button" className="btn btn--primary btn--sm" onClick={() => onNavigate('flights')}>
                    <PlaneTakeoff size={14} /> Open Flight board
                  </button>
                  <button type="button" className="btn btn--outline btn--sm" onClick={() => onOpenCareerTab('offers')}>
                    Airline office
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="ov-card-head">
                  <div>
                    <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Your airline</div>
                    <h3 className="section-title" style={{ marginTop: 8 }}>No employer yet</h3>
                  </div>
                  <Award size={20} className="muted" />
                </div>
                <p className="ov-airline__desc">
                  You are on the {pilot.focus === 'cargo' ? 'cargo' : 'passenger'} track. Airlines hire pilots who hold a type
                  rating for their fleet. Once you sign, their real routes and flight board open up.
                </p>
                <ol className="ov-steps">
                  <li className={hasRatings ? 'is-done' : 'is-current'}>
                    <span>{hasRatings ? <CheckCircle size={15} /> : '1'}</span>
                    <div>
                      <strong>Earn a type rating</strong>
                      <small>{hasRatings ? `${pilot.ratingIds.length} rating${pilot.ratingIds.length === 1 ? '' : 's'} on your licence` : 'Entry ratings open in the Academy'}</small>
                    </div>
                  </li>
                  <li className={hasRatings ? 'is-current' : ''}>
                    <span>2</span>
                    <div>
                      <strong>Sign with an airline</strong>
                      <small>Regional and low-cost carriers first, then the majors</small>
                    </div>
                  </li>
                  <li>
                    <span>3</span>
                    <div>
                      <strong>Fly their real routes</strong>
                      <small>Brief live weather, fly in MSFS 2024, file your PIREP</small>
                    </div>
                  </li>
                </ol>
                <div className="ov-airline__actions">
                  <button
                    type="button"
                    className="btn btn--primary btn--sm"
                    onClick={() => (hasRatings ? onOpenCareerTab('offers') : onNavigate('training'))}
                  >
                    {hasRatings ? 'View airline offers' : 'Open Academy'} <ArrowRight size={14} />
                  </button>
                  {hasRatings && (
                    <button type="button" className="btn btn--outline btn--sm" onClick={() => onNavigate('training')}>
                      Add a rating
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
                <h3 className="section-title" style={{ marginTop: 8 }}>Flight plans</h3>
              </div>
              <span className={`tag ${simbrief.plan ? 'tag--good' : simbrief.error ? 'tag--bad' : 'tag--outline'}`}>
                {simbrief.loading ? 'Syncing…' : simbrief.plan ? 'Linked' : simbrief.error ? 'Check link' : 'Not linked'}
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
                  <span><small>Flight</small><strong className="mono">{simbrief.plan.airlineIcao} {simbrief.plan.flightNumber || simbrief.plan.callsign}</strong></span>
                  <span><small>Aircraft</small><strong>{simbrief.plan.aircraft.name || simbrief.plan.aircraft.icao}</strong></span>
                  <span><small>Block</small><strong>{simbrief.plan.blockMinutes ? formatDuration(simbrief.plan.blockMinutes) : '—'}</strong></span>
                </div>
                <div className="ov-simbrief__actions">
                  {suggested && planMatchesRoute(simbrief.plan, suggested) ? (
                    <span className="tag tag--good"><CheckCircle size={11} /> Matches your next sector</span>
                  ) : (
                    <span className="small-muted">Latest OFP · {formatDate(simbrief.plan.generatedAt ?? simbrief.plan.fetchedAt)}</span>
                  )}
                  <div className="ov-simbrief__links">
                    {simbrief.plan.pdfUrl && (
                      <a className="text-link" href={simbrief.plan.pdfUrl} target="_blank" rel="noreferrer">
                        <FileText size={13} /> OFP PDF <ExternalLink size={12} />
                      </a>
                    )}
                    <button type="button" className="text-link" onClick={() => onNavigate('integrations')}>
                      Manage
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <>
                <p className="ov-airline__desc">
                  {simbrief.error
                    ? simbrief.error
                    : 'Plug in your SimBrief Pilot ID to pull your latest OFP into flight briefings. Matched plans attach to your PIREP.'}
                </p>
                <div className="ov-airline__actions">
                  <button type="button" className="btn btn--ink btn--sm" onClick={() => onNavigate('integrations')}>
                    {simbrief.error ? 'Check SimBrief link' : 'Connect SimBrief'} <ArrowRight size={14} />
                  </button>
                </div>
              </>
            )}
          </section>

          <section className="card card--pad ov-ratings">
            <div className="ov-card-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Licences</div>
                <h3 className="section-title" style={{ marginTop: 8 }}>Type ratings</h3>
              </div>
              <button type="button" className="text-link" onClick={() => onNavigate('training')}>
                Academy <ArrowRight size={13} />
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
                <p>No type ratings yet. Entry ratings unlock your first airline offers.</p>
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
        <span className="tag tag--neutral">{route.cargo ? 'Cargo' : 'Passenger'} · {route.cargo ? `${aircraft.payloadT.toFixed(1)} t` : `${aircraft.seats} seats`}</span>
        {hasRating ? <span className="tag tag--good"><CheckCircle size={11} /> In your rating</span> : <span className="tag tag--warn">{rating.short} rating needed</span>}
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
          <span className="mono">{route.distanceNm.toLocaleString('en-US')} nm · {formatAltitude(route.cruiseAltFt)}</span>
        </div>
        <div className="suggested__port suggested__port--right">
          <strong>{route.destination}</strong>
          <span>{destination?.city ?? ''}</span>
          <small className="mono">{destination?.icao}</small>
        </div>
      </div>
      <div className="suggested__foot">
        <div className="suggested__pay">
          <span>Est. sector pay</span>
          <strong>{formatMoney(pay.total)}</strong>
          <small>{rank.name} · includes typical landing bonus</small>
        </div>
        <div className="suggested__actions">
          {hasRating ? (
            <button type="button" className="btn btn--primary" onClick={onBrief}>
              Brief this sector <ArrowRight size={15} />
            </button>
          ) : (
            <>
              <button type="button" className="btn btn--outline" onClick={onOpenBoard}>
                View route
              </button>
              <button type="button" className="btn btn--ink" onClick={onOpenAcademy}>
                Get {rating.short} rating
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
