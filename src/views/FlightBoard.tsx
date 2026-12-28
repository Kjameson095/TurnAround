import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Calendar,
  Check,
  Clock,
  ExternalLink,
  FileText,
  Info,
  Lock,
  Package,
  Plane,
  PlaneTakeoff,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import type {
  CareerState,
  IntegrationSettings,
  SimBriefPlan,
  ViewId,
} from '../types';
import { getAirport } from '../data/airports';
import { getAirline } from '../data/airlines';
import { AIRCRAFT, RATINGS_BY_ID } from '../data/fleet';
import { getAirlineRoutes } from '../data/networks';
import type { RouteDef } from '../types';
import {
  formatAltitude,
  formatDuration,
  formatMoney,
  formatUtcClock,
  computePay,
  computeXp,
  getAlternateIata,
  pathwayPayMultiplier,
} from '../lib/aviation';
import { formatNumberAuto } from '../lib/locale';
import { t } from '../lib/i18n';
import { bidRoster, cancelReservation, getRank, reserveFlight, startFlight } from '../lib/career';
import { buildRoster, rosterWeekDates, rosterWeekStart } from '../lib/roster';
import { REMINDER_MINUTES_OPTIONS } from '../lib/storage';
import {
  buildTimetable,
  daylightLabel,
  isDaylightAt,
  isValidHhmm,
  isValidLocalDate,
  localDateAt,
  localTimeAt,
  nextTimetableDeparture,
  zonedDateTimeToUtc,
} from '../lib/timetable';
import { formatSimBriefWeight, planMatchesRoute, weatherConditions } from '../lib/weather';
import { buildSimBriefDispatchUrl } from '../lib/simbrief';
import { AirlineMark, EmptyState, PageHeader } from '../components/ui';
import { WeatherPanel, type WeatherSnapshot } from '../components/WeatherPanel';

interface SimBriefState {
  plan: SimBriefPlan | null;
  loading: boolean;
  error: string | null;
}

interface FlightBoardProps {
  career: CareerState;
  settings: IntegrationSettings;
  simbrief: SimBriefState;
  initialRouteId: string | null;
  onConsumeInitialRoute: () => void;
  onStartFlight: (state: CareerState) => void;
  onCareerChange: (state: CareerState) => void;
  onSettingsChange: (settings: IntegrationSettings) => void;
  onNavigate: (view: ViewId) => void;
  onRefreshSimbrief: () => void;
}

type StatusFilter = 'all' | 'ready' | 'locked';
type SortKey = 'recommended' | 'shortest' | 'longest' | 'pay';

interface EnrichedRoute {
  route: RouteDef;
  hasRating: boolean;
  ratingShort: string;
  ratingName: string;
  aircraftName: string;
  estPay: number;
}

function hmmZ(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${formatUtcClock(date)}z`;
}

export function FlightBoard({
  career,
  settings,
  simbrief,
  initialRouteId,
  onConsumeInitialRoute,
  onStartFlight,
  onCareerChange,
  onSettingsChange,
  onNavigate,
  onRefreshSimbrief,
}: FlightBoardProps) {
  const pilot = career.pilot;
  const airline = getAirline(pilot.employerId);
  const rank = getRank(pilot.rankIndex);
  const pathwayMultiplier = pathwayPayMultiplier(pilot);
  const routes = useMemo(() => (airline ? getAirlineRoutes(airline.id) : []), [airline]);
  const weekStart = rosterWeekStart(new Date().toISOString());
  const weekDates = rosterWeekDates(weekStart);
  const rosterLines = useMemo(
    () => (airline ? buildRoster(airline, routes, pilot, weekStart) : []),
    [airline, routes, pilot, weekStart],
  );
  const activeBid = career.roster?.weekStart === weekStart ? career.roster : null;
  const selectedLine = activeBid ? rosterLines.find((line) => line.id === activeBid.lineId) ?? null : null;

  const enriched = useMemo<EnrichedRoute[]>(() => {
    if (!airline) return [];
    return routes.map((route) => {
      const aircraft = AIRCRAFT[route.aircraftCode];
      const rating = RATINGS_BY_ID[aircraft.ratingId];
      const hasRating = pilot.ratingIds.includes(aircraft.ratingId);
      const estimate = computePay(route, airline, aircraft, rank, 85, pathwayMultiplier);
      return {
        route,
        hasRating,
        ratingShort: rating.short,
        ratingName: rating.name,
        aircraftName: aircraft.name,
        // Base sector pay before the landing bonus, matching the briefing label.
        estPay: estimate.basePay,
      };
    });
  }, [airline, routes, pilot.ratingIds, rank, pathwayMultiplier]);

  const initialSelection = useMemo(() => {
    if (initialRouteId && routes.some((route) => route.id === initialRouteId)) return initialRouteId;
    if (career.reservation && routes.some((route) => route.id === career.reservation?.routeId)) return career.reservation.routeId;
    const ready = enriched.filter((item) => item.hasRating);
    const preferred =
      ready.find((item) => item.route.origin === pilot.baseIata) ?? ready[0] ?? enriched[0] ?? null;
    return preferred?.route.id ?? null;
    // Selection is intentionally computed once when the board opens.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const initialReservation =
    career.reservation && career.reservation.routeId === initialSelection ? career.reservation : null;

  const [selectedId, setSelectedId] = useState<string | null>(initialSelection);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');
  const [originFilter, setOriginFilter] = useState('all');
  const [sortKey, setSortKey] = useState<SortKey>('recommended');
  const [visibleCount, setVisibleCount] = useState(20);
  const [weatherSnap, setWeatherSnap] = useState<WeatherSnapshot | null>(null);
  const [startError, setStartError] = useState<string | null>(null);
  const [plannedTime, setPlannedTime] = useState(() =>
    initialReservation && isValidHhmm(initialReservation.plannedDepartureLocal)
      ? initialReservation.plannedDepartureLocal
      : isValidHhmm(settings.preferredDepartureTime)
        ? settings.preferredDepartureTime
        : '14:00',
  );
  const [plannedDateOverride, setPlannedDateOverride] = useState<string | null>(() =>
    initialReservation && isValidLocalDate(initialReservation.plannedDate) ? initialReservation.plannedDate : null,
  );
  const [reminderNote, setReminderNote] = useState<string | null>(null);
  const [simbriefPending, setSimbriefPending] = useState(false);
  const briefingRef = useRef<HTMLDivElement | null>(null);
  const consumedRef = useRef(false);
  const preferredTimeAppliedRef = useRef(false);
  const selectedRef = useRef(selectedId);

  useEffect(() => {
    if (!preferredTimeAppliedRef.current) {
      preferredTimeAppliedRef.current = true;
      return;
    }
    if (isValidHhmm(settings.preferredDepartureTime)) setPlannedTime(settings.preferredDepartureTime);
  }, [settings.preferredDepartureTime]);

  useEffect(() => {
    if (selectedRef.current === selectedId) return;
    selectedRef.current = selectedId;
    setPlannedDateOverride(null);
  }, [selectedId]);

  useEffect(() => {
    if (initialRouteId && !consumedRef.current) {
      consumedRef.current = true;
      onConsumeInitialRoute();
    }
  }, [initialRouteId, onConsumeInitialRoute]);

  useEffect(() => {
    if (!simbriefPending) return;
    const handleFocus = () => {
      setSimbriefPending(false);
      onRefreshSimbrief();
    };
    window.addEventListener('focus', handleFocus);
    return () => window.removeEventListener('focus', handleFocus);
  }, [simbriefPending, onRefreshSimbrief]);

  const origins = useMemo(() => {
    const map = new Map<string, string>();
    for (const route of routes) {
      const airport = getAirport(route.origin);
      map.set(route.origin, airport?.city ?? route.origin);
    }
    return Array.from(map.entries())
      .map(([iata, city]) => ({ iata, city }))
      .sort((a, b) => a.iata.localeCompare(b.iata));
  }, [routes]);

  const baseOrigin = useMemo(() => {
    const base = pilot.baseIata;
    return routes.find((route) => route.origin === base)?.origin ?? '';
  }, [routes, pilot.baseIata]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    const list = enriched.filter((item) => {
      const { route } = item;
      if (statusFilter === 'ready' && !item.hasRating) return false;
      if (statusFilter === 'locked' && item.hasRating) return false;
      if (originFilter !== 'all' && route.origin !== originFilter) return false;
      if (!query) return true;
      const haystack = [
        route.flightNo,
        route.callsign,
        route.origin,
        route.destination,
        route.aircraftCode,
        item.aircraftName,
        item.ratingShort,
        getAirport(route.origin)?.name,
        getAirport(route.origin)?.city,
        getAirport(route.destination)?.name,
        getAirport(route.destination)?.city,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(query);
    });
    const sorted = [...list];
    if (sortKey === 'shortest') sorted.sort((a, b) => a.route.blockMinutes - b.route.blockMinutes);
    else if (sortKey === 'longest') sorted.sort((a, b) => b.route.blockMinutes - a.route.blockMinutes);
    else if (sortKey === 'pay') sorted.sort((a, b) => b.estPay - a.estPay);
    else {
      sorted.sort((a, b) => {
        if (a.hasRating !== b.hasRating) return a.hasRating ? -1 : 1;
        const aBase = a.route.origin === baseOrigin ? 0 : 1;
        const bBase = b.route.origin === baseOrigin ? 0 : 1;
        if (aBase !== bBase) return aBase - bBase;
        return a.route.blockMinutes - b.route.blockMinutes;
      });
    }
    return sorted;
  }, [enriched, search, statusFilter, originFilter, sortKey, baseOrigin]);

  const visible = filtered.slice(0, visibleCount);
  const selectedEnriched = enriched.find((item) => item.route.id === selectedId) ?? null;
  const selectedRoute = selectedEnriched?.route ?? null;
  const flyableCount = enriched.filter((item) => item.hasRating).length;

  function resetPaging<T>(setter: (value: T) => void, value: T) {
    setter(value);
    setVisibleCount(20);
  }

  function handleSelect(routeId: string) {
    const reserved = career.reservation;
    if (reserved && reserved.routeId === routeId) {
      if (isValidLocalDate(reserved.plannedDate)) setPlannedDateOverride(reserved.plannedDate);
      if (isValidHhmm(reserved.plannedDepartureLocal)) setPlannedTime(reserved.plannedDepartureLocal);
    }
    setSelectedId(routeId);
    setStartError(null);
    setWeatherSnap(null);
    if (window.matchMedia('(max-width: 1050px)').matches) {
      window.setTimeout(() => {
        briefingRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' });
      }, 70);
    }
  }

  if (!airline) {
    return (
      <>
        <PageHeader
          kicker={t('nav.flights')}
          title={t('fb.title')}
          subtitle={t('fb.noAirline.subtitle')}
        />
        <div className="card">
          <EmptyState
            icon={PlaneTakeoff}
            tone="brand"
            title={t('fb.noAirline.title')}
            text={
              pilot.ratingIds.length === 0
                ? t('fb.noAirline.needRating')
                : t('fb.noAirline.hasRating')
            }
            action={
              <>
                {pilot.ratingIds.length === 0 && (
                  <button type="button" className="btn btn--primary" onClick={() => onNavigate('training')}>
                    {t('fb.openAcademy')} <ArrowRight size={16} />
                  </button>
                )}
                <button
                  type="button"
                  className={`btn ${pilot.ratingIds.length === 0 ? 'btn--outline' : 'btn--primary'}`}
                  onClick={() => onNavigate('career')}
                >
                  {t('fb.viewOffers')} <ArrowRight size={16} />
                </button>
              </>
            }
          />
        </div>
      </>
    );
  }

  const alternateIata = selectedRoute ? getAlternateIata(selectedRoute.destination) : null;
  const simMatch = selectedRoute ? planMatchesRoute(simbrief.plan, selectedRoute) : false;
  const reservation = career.reservation ?? null;
  const reservedRoute = reservation ? routes.find((route) => route.id === reservation.routeId) ?? null : null;
  const reservedOrigin = reservedRoute ? getAirport(reservedRoute.origin) : null;
  const reservedDestination = reservedRoute ? getAirport(reservedRoute.destination) : null;
  const reservedDepartureUtc =
    reservation && reservedRoute
      ? zonedDateTimeToUtc(reservation.plannedDate, reservation.plannedDepartureLocal, reservedOrigin?.tz || 'UTC')
      : null;
  const reservedArrivalLocal =
    reservedDepartureUtc && reservedRoute
      ? localTimeAt(
          new Date(reservedDepartureUtc.getTime() + reservedRoute.blockMinutes * 60000),
          reservedDestination?.tz || 'UTC',
        )
      : null;
  const plannedOrigin = selectedRoute ? getAirport(selectedRoute.origin) : null;
  const plannedDestination = selectedRoute ? getAirport(selectedRoute.destination) : null;
  const plannedOriginZone = plannedOrigin?.tz || 'UTC';
  const plannedDestinationZone = plannedDestination?.tz || 'UTC';
  const todayLocal = localDateAt(new Date(), plannedOriginZone);
  const plannedDate = plannedDateOverride && isValidLocalDate(plannedDateOverride) ? plannedDateOverride : todayLocal;
  const timetableSlots = selectedRoute ? buildTimetable(selectedRoute, plannedDate) : [];
  const plannedDepartureUtc =
    selectedRoute && isValidHhmm(plannedTime) ? zonedDateTimeToUtc(plannedDate, plannedTime, plannedOriginZone) : null;
  const plannedArrivalUtc =
    selectedRoute && plannedDepartureUtc
      ? new Date(plannedDepartureUtc.getTime() + selectedRoute.blockMinutes * 60000)
      : null;
  const plannedArrivalLocal = plannedArrivalUtc ? localTimeAt(plannedArrivalUtc, plannedDestinationZone) : null;
  const plannedArrivalDateLocal = plannedArrivalUtc ? localDateAt(plannedArrivalUtc, plannedDestinationZone) : null;
  const simbriefDispatchUrl =
    selectedRoute && plannedDepartureUtc && /^\d{1,7}$/.test(settings.simbriefUserId.trim())
      ? buildSimBriefDispatchUrl({
          pilotId: settings.simbriefUserId,
          airline,
          route: selectedRoute,
          departureUtc: plannedDepartureUtc,
          alternateIata,
        })
      : null;
  const plannedDepartureDaylight =
    plannedDepartureUtc && plannedOrigin ? isDaylightAt(plannedDepartureUtc, plannedOrigin) : null;
  const plannedArrivalDaylight =
    plannedArrivalUtc && plannedDestination ? isDaylightAt(plannedArrivalUtc, plannedDestination) : null;
  const plannedDaylightText =
    plannedDepartureDaylight === null || plannedArrivalDaylight === null
      ? null
      : plannedDepartureDaylight && plannedArrivalDaylight
        ? t('fb.daylight.day')
        : !plannedDepartureDaylight && !plannedArrivalDaylight
          ? t('fb.daylight.night')
          : t('fb.daylight.mixed');
  const isReservedHere = Boolean(
    reservation &&
      selectedRoute &&
      reservation.routeId === selectedRoute.id &&
      reservation.plannedDate === plannedDate &&
      reservation.plannedDepartureLocal === plannedTime,
  );
  const weatherRouteKey = selectedRoute
    ? [
        getAirport(selectedRoute.origin)?.icao ?? '',
        getAirport(selectedRoute.destination)?.icao ?? '',
        alternateIata ? getAirport(alternateIata)?.icao ?? '' : '',
      ].join(',')
    : '';
  const weatherReady = Boolean(weatherSnap && weatherSnap.routeKey === weatherRouteKey && !weatherSnap.loading);

  function handlePlannedTime(next: string) {
    if (!isValidHhmm(next)) return;
    setPlannedTime(next);
    onSettingsChange({ ...settings, preferredDepartureTime: next });
    setStartError(null);
  }

  function handleReserve() {
    if (!selectedRoute) return;
    try {
      setStartError(null);
      onCareerChange(reserveFlight(career, selectedRoute.id, plannedDate, plannedTime));
    } catch (error) {
      setStartError(error instanceof Error ? error.message : t('fb.error.reserve'));
    }
  }

  async function handleReminderNotify(enabled: boolean) {
    if (!enabled) {
      setReminderNote(null);
      onSettingsChange({ ...settings, reservationReminderNotify: false });
      return;
    }
    if (typeof Notification === 'undefined') {
      setReminderNote(t('fb.reminder.unsupported'));
      return;
    }
    let permission = Notification.permission;
    if (permission === 'default') permission = await Notification.requestPermission();
    if (permission === 'granted') {
      setReminderNote(null);
      onSettingsChange({ ...settings, reservationReminderNotify: true });
    } else {
      setReminderNote(t('fb.reminder.blocked'));
      onSettingsChange({ ...settings, reservationReminderNotify: false });
    }
  }

  function handleCancelReservation() {
    onCareerChange(cancelReservation(career));
  }

  function handleStart() {
    if (!selectedRoute || !weatherReady) return;
    try {
      setStartError(null);
      const arrival = weatherSnap?.arrival ?? null;
      const decoded = arrival?.decoded ?? null;
      const next = startFlight(career, selectedRoute.id, {
        weatherSource: arrival
          ? arrival.sourceId === 'awc'
            ? 'Aviation Weather Center'
            : arrival.source
          : null,
        conditions: arrival ? weatherConditions(arrival) : null,
        simbriefUsed: simMatch,
        simbriefPlan: simMatch && simbrief.plan ? simbrief.plan : null,
        arrivalWind: decoded
          ? { direction: decoded.windDir, speedKt: decoded.windSpeed, gustKt: decoded.windGust }
          : null,
        flightCategory: decoded?.flightCategory ?? null,
        plannedDate,
        plannedDepartureLocal: plannedTime,
      });
      onStartFlight(next);
    } catch (error) {
      setStartError(error instanceof Error ? error.message : t('fb.error.start'));
    }
  }

  return (
    <>
      <PageHeader
        kicker={t('fb.kickerAirline', { airline: airline.name })}
        title={t('fb.title')}
        subtitle={
          <>
            {t('fb.subtitle.before', { airline: airline.name })} <strong>{pilot.baseIata}</strong>{' '}
            {t('fb.subtitle.after', { rank: rank.name })}
          </>
        }
        actions={
          <div className="board-summary">
            <div>
              <strong>{flyableCount}</strong>
              <span>{t('fb.summary.ready')}</span>
            </div>
            <div>
              <strong>{routes.length}</strong>
              <span>{t('fb.summary.routes')}</span>
            </div>
          </div>
        }
      />

      {reservation && (
        <section className="card card--pad" style={{ marginBottom: 16 }}>
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('fb.reserved.eyebrow')}</div>
              {reservedRoute ? (
                <>
                  <h2 className="section-title" style={{ marginTop: 8 }}>
                    {reservedRoute.flightNo} · {reservedRoute.origin} → {reservedRoute.destination}
                  </h2>
                  <p className="section-head__sub">
                    {t('fb.reserved.departs', {
                      date: reservation.plannedDate,
                      time: reservation.plannedDepartureLocal,
                      city: reservedOrigin?.city ?? reservedRoute.origin,
                    })}
                    {reservedArrivalLocal
                      ? t('fb.reserved.arrives', {
                          time: reservedArrivalLocal,
                          city: reservedDestination?.city ?? reservedRoute.destination,
                        })
                      : ''}
                    {t('fb.reserved.planNote')}
                  </p>
                </>
              ) : (
                <p className="section-head__sub" style={{ marginTop: 8 }}>
                  {t('fb.reserved.notInSchedule')}
                </p>
              )}
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {reservedRoute && (
                <button type="button" className="btn btn--sm btn--primary" onClick={() => handleSelect(reservedRoute.id)}>
                  {t('nav.openBriefing')} <ArrowRight size={14} />
                </button>
              )}
              <button type="button" className="btn btn--sm btn--outline" onClick={handleCancelReservation}>
                {t('fb.reserved.cancel')}
              </button>
            </div>
          </div>
        </section>
      )}

      <div className="board-layout">
        <div className="board-main">
          <section className="card card--pad" style={{ marginBottom: 16 }}>
            <div className="section-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('fb.roster.eyebrow')}</div>
                <h2 className="section-title" style={{ marginTop: 8 }}>{t('fb.roster.title')}</h2>
                <p className="section-head__sub">
                  {t('fb.roster.sub', { week: weekStart, rank: rank.name })}
                </p>
              </div>
              <span className="tag tag--outline">{weekDates[0]} → {weekDates[6]}</span>
            </div>
            <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap' }}>
              {rosterLines.map((line) => (
                <button
                  key={line.id}
                  type="button"
                  className={`seg__btn ${activeBid?.lineId === line.id ? 'seg__btn--active' : ''}`}
                  aria-pressed={activeBid?.lineId === line.id}
                  onClick={() => onCareerChange(bidRoster(career, line.id))}
                  title={line.pattern}
                >
                  {line.name}
                </button>
              ))}
            </div>
            {selectedLine ? (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginTop: 14 }}>
                {selectedLine.days.map((day) => (
                  <div key={day.date} className="card" style={{ padding: 12 }}>
                    <div className="eyebrow eyebrow--plain" style={{ marginBottom: 4 }}>
                      {day.date.slice(5)} ·{' '}
                      {day.kind === 'flight'
                        ? t('fb.roster.flying')
                        : day.kind === 'reserve'
                          ? t('fb.roster.reserve')
                          : t('fb.roster.off')}
                    </div>
                    {day.reportTime && (
                      <strong className="mono">{t('fb.roster.report', { time: day.reportTime })}</strong>
                    )}
                    {day.sectors.length > 0 ? (
                      <div style={{ marginTop: 6 }}>
                        {day.sectors.map((sector) => (
                          <div key={`${sector.routeId}-${sector.reportTime}`}>
                            <strong>{sector.flightNo}</strong> <span className="mono">{sector.origin} → {sector.destination}</span>
                            <small style={{ display: 'block', opacity: 0.7 }}>{sector.reportTime} · {formatDuration(sector.blockMinutes)}</small>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <small style={{ display: 'block', marginTop: 6, opacity: 0.75 }}>{day.note}</small>
                    )}
                  </div>
                ))}
              </div>
            ) : (
              <p className="board-list-head" style={{ marginTop: 12 }}>{t('fb.roster.empty')}</p>
            )}
          </section>

          <div className="board-filters card">
            <div className="board-filters__search">
              <Search size={16} aria-hidden="true" />
              <input
                className="input"
                type="search"
                placeholder={t('fb.search.placeholder')}
                aria-label={t('fb.search.aria')}
                value={search}
                onChange={(event) => resetPaging(setSearch, event.target.value)}
              />
            </div>
            <div className="board-filters__row">
              <div className="seg seg--sm" role="group" aria-label={t('fb.filter.typeRating')}>
                {(
                  [
                    ['all', t('fb.filter.allRoutes')],
                    ['ready', t('fb.filter.ready')],
                    ['locked', t('fb.filter.locked')],
                  ] as [StatusFilter, string][]
                ).map(([value, label]) => (
                  <button
                    key={value}
                    type="button"
                    className={`seg__btn ${statusFilter === value ? 'seg__btn--active' : ''}`}
                    onClick={() => resetPaging(setStatusFilter, value)}
                    aria-pressed={statusFilter === value}
                  >
                    {label}
                  </button>
                ))}
              </div>
              <div className="board-filters__selects">
                <label className="sr-only" htmlFor="origin-filter">
                  {t('fb.filter.origin')}
                </label>
                <select
                  id="origin-filter"
                  className="input input--mono select board-select"
                  value={originFilter}
                  onChange={(event) => resetPaging(setOriginFilter, event.target.value)}
                >
                  <option value="all">{t('fb.filter.allOrigins')}</option>
                  {origins.map((origin) => (
                    <option key={origin.iata} value={origin.iata}>
                      {origin.iata} · {origin.city}
                    </option>
                  ))}
                </select>
                <label className="sr-only" htmlFor="sort-filter">
                  {t('fb.filter.sort')}
                </label>
                <select
                  id="sort-filter"
                  className="input select board-select"
                  value={sortKey}
                  onChange={(event) => resetPaging(setSortKey, event.target.value as SortKey)}
                >
                  <option value="recommended">{t('fb.sort.recommended')}</option>
                  <option value="shortest">{t('fb.sort.shortest')}</option>
                  <option value="longest">{t('fb.sort.longest')}</option>
                  <option value="pay">{t('fb.sort.pay')}</option>
                </select>
              </div>
            </div>
          </div>

          <div className="board-list-head">
            <span>
              <strong>{filtered.length}</strong>{' '}
              {filtered.length === 1 ? t('fb.count.sector') : t('fb.count.sectors')}
            </span>
            <span className="mono">
              {t('fb.list.network', {
                base: pilot.baseIata || '—',
                airline: airline.iata || airline.icao || 'AIRLINE',
              })}
            </span>
          </div>

          {visible.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={Search}
                title={t('fb.empty.title')}
                text={t('fb.empty.text')}
                action={
                  <button
                    type="button"
                    className="btn btn--outline"
                    onClick={() => {
                      setSearch('');
                      setStatusFilter('all');
                      setOriginFilter('all');
                      setVisibleCount(20);
                    }}
                  >
                    {t('fb.clearFilters')}
                  </button>
                }
              />
            </div>
          ) : (
            <div className="route-list">
              {visible.map((item) => {
                const { route, hasRating } = item;
                const origin = getAirport(route.origin);
                const destination = getAirport(route.destination);
                const aircraft = AIRCRAFT[route.aircraftCode];
                const nextDeparture = nextTimetableDeparture(route);
                const selected = route.id === selectedId;
                return (
                  <button
                    key={route.id}
                    type="button"
                    className={`route-card ${selected ? 'route-card--selected' : ''} ${hasRating ? '' : 'route-card--locked'}`}
                    aria-pressed={selected}
                    onClick={() => handleSelect(route.id)}
                  >
                    <span className="route-card__top">
                      <span className="route-card__flight mono">{route.flightNo}</span>
                      <span className="route-card__ac">
                        <Plane size={11} /> {aircraft.code} · {item.ratingShort}
                      </span>
                      {route.cargo ? (
                        <span className="tag tag--neutral">
                          <Package size={11} /> {t('fb.tag.cargo')}
                        </span>
                      ) : (
                        <span className="tag tag--neutral">
                          <Users size={11} /> {t('fb.tag.passenger')}
                        </span>
                      )}
                      <span className="route-card__top-spacer" />
                      {hasRating ? (
                        <span className="tag tag--good">
                          <Check size={11} /> {t('fb.tag.ready')}
                        </span>
                      ) : (
                        <span className="tag tag--warn">
                          <Lock size={11} /> {t('fb.tag.needsRating', { rating: item.ratingShort })}
                        </span>
                      )}
                    </span>

                    <span className="route-card__route">
                      <span className="route-card__port">
                        <strong>{route.origin}</strong>
                        <span>{origin?.city ?? '—'}</span>
                      </span>
                      <span className="route-card__path" aria-hidden="true">
                        <i />
                        <Plane size={14} />
                        <i />
                      </span>
                      <span className="route-card__port route-card__port--right">
                        <strong>{route.destination}</strong>
                        <span>{destination?.city ?? '—'}</span>
                      </span>
                    </span>

                    <span className="route-card__meta">
                      <span><Clock size={12} /> {formatDuration(route.blockMinutes)}</span>
                      <span title={t('fb.nextDepartureTitle', { city: origin?.city ?? route.origin })}>
                        <Calendar size={12} /> {t('fb.nextDeparture', { time: nextDeparture.departureLocal })}
                      </span>
                      <span>{formatNumberAuto(route.distanceNm)} nm</span>
                      <span>{formatAltitude(route.cruiseAltFt)}</span>
                      <span>
                        {route.cargo
                          ? t('fb.meta.payload', { value: aircraft.payloadT.toFixed(1) })
                          : t('fb.meta.seats', { count: formatNumberAuto(aircraft.seats) })}
                      </span>
                      <span className="route-card__pay">
                        <strong>{hasRating ? formatMoney(item.estPay) : t('fb.card.locked')}</strong>
                        <small>
                          {hasRating
                            ? t('fb.card.estPay')
                            : t('fb.card.ratingRequired', { rating: item.ratingName })}
                        </small>
                      </span>
                    </span>
                  </button>
                );
              })}
            </div>
          )}

          {filtered.length > visibleCount && (
            <button
              type="button"
              className="btn btn--outline btn--block board-more"
              onClick={() => setVisibleCount((value) => value + 20)}
            >
              {t('fb.showMore', { count: filtered.length - visibleCount })}
            </button>
          )}
        </div>

        <aside className="briefing" ref={briefingRef} aria-label={t('fb.briefing.aria')}>
          {selectedRoute && selectedEnriched ? (
            <div className="briefing__inner">
              <div className="card briefing-card">
                <div className="briefing-head">
                  <div className="briefing-head__airline">
                    <AirlineMark airline={airline} size="md" />
                    <div>
                      <span className="briefing-head__flight mono">{routeFlightLabel(selectedRoute)}</span>
                      <span className="briefing-head__callsign mono">{selectedRoute.callsign}</span>
                    </div>
                  </div>
                  <span className="tag tag--brand">{t('fb.briefing.dispatch')}</span>
                </div>

                <div className="briefing-route">
                  <div className="briefing-route__port">
                    <strong>{selectedRoute.origin}</strong>
                    <span>{getAirport(selectedRoute.origin)?.name ?? '—'}</span>
                    <small className="mono">{getAirport(selectedRoute.origin)?.icao} · {getAirport(selectedRoute.origin)?.city}</small>
                  </div>
                  <div className="briefing-route__mid" aria-hidden="true">
                    <span />
                    <PlaneTakeoff size={18} />
                    <span />
                  </div>
                  <div className="briefing-route__port briefing-route__port--right">
                    <strong>{selectedRoute.destination}</strong>
                    <span>{getAirport(selectedRoute.destination)?.name ?? '—'}</span>
                    <small className="mono">
                      {getAirport(selectedRoute.destination)?.icao} · {getAirport(selectedRoute.destination)?.city}
                    </small>
                  </div>
                </div>

                <div className="briefing-facts">
                  <div>
                    <span>{t('fb.fact.aircraft')}</span>
                    <strong>{AIRCRAFT[selectedRoute.aircraftCode].name}</strong>
                    <small className="mono">{selectedRoute.aircraftCode} · {selectedEnriched.ratingName}</small>
                  </div>
                  <div>
                    <span>{t('fb.fact.flightTime')}</span>
                    <strong>{formatDuration(selectedRoute.blockMinutes)}</strong>
                    <small>{formatNumberAuto(selectedRoute.distanceNm)} nm</small>
                  </div>
                  <div>
                    <span>{t('fb.fact.cruise')}</span>
                    <strong>{formatAltitude(selectedRoute.cruiseAltFt)}</strong>
                    <small>{selectedRoute.cargo ? t('fb.fact.cargoFlight') : t('fb.fact.passengerFlight')}</small>
                  </div>
                  <div>
                    <span>{selectedRoute.cargo ? t('fb.fact.payload') : t('fb.fact.seats')}</span>
                    <strong>
                      {selectedRoute.cargo
                        ? `${AIRCRAFT[selectedRoute.aircraftCode].payloadT.toFixed(1)} t`
                        : t('fb.fact.pax', { count: formatNumberAuto(AIRCRAFT[selectedRoute.aircraftCode].seats) })}
                    </strong>
                    <small>{selectedRoute.distanceNm > 3000 ? t('fb.fact.longHaul') : t('fb.fact.shortMedium')}</small>
                  </div>
                  <div>
                    <span>{t('fb.fact.alternate')}</span>
                    <strong>{alternateIata ?? '—'}</strong>
                    <small>{alternateIata ? getAirport(alternateIata)?.name ?? '' : ''}</small>
                  </div>
                  <div>
                    <span>{t('fb.fact.estPay')}</span>
                    <strong className="briefing-facts__pay">{formatMoney(selectedEnriched.estPay)}</strong>
                    <small>{t('fb.fact.beforeBonus', { rank: rank.name })}</small>
                  </div>
                </div>

                <div className="briefing-payline">
                  <span className="tag tag--neutral">
                    {t('fb.payline.xp', { xp: formatNumberAuto(computeXp(selectedRoute, 85)) })}
                  </span>
                  <span className="briefing-payline__note">
                    {t('fb.payline.note', {
                      base: formatMoney(
                        computePay(selectedRoute, airline, AIRCRAFT[selectedRoute.aircraftCode], rank, 60, pathwayMultiplier).basePay,
                      ),
                    })}
                  </span>
                </div>

                {!selectedEnriched.hasRating && (
                  <div className="callout callout--warn briefing-alert">
                    <Lock size={16} />
                    <div>
                      <strong>{t('fb.noRating.title')}</strong>{' '}
                      {t('fb.noRating.text', {
                        aircraft: AIRCRAFT[selectedRoute.aircraftCode].name,
                        rating: selectedEnriched.ratingName,
                      })}
                      <div style={{ marginTop: 9 }}>
                        <button type="button" className="btn btn--sm btn--ink" onClick={() => onNavigate('training')}>
                          {t('fb.openAcademy')} <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}

                {career.activeFlight && (
                  <div className="callout callout--info briefing-alert">
                    <Info size={16} />
                    <div>
                      <strong>{t('fb.active.title', { flightNo: career.activeFlight.flightNo })}</strong>{' '}
                      {t('fb.active.text', {
                        origin: career.activeFlight.origin,
                        destination: career.activeFlight.destination,
                      })}
                      <div style={{ marginTop: 9 }}>
                        <button type="button" className="btn btn--sm btn--outline" onClick={() => onNavigate('active')}>
                          {t('fb.resumeActive')} <ArrowRight size={14} />
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>

              <div className="card card--pad" style={{ marginTop: 16 }}>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('fb.timetable.eyebrow')}</div>
                <h4 style={{ margin: '8px 0 4px' }}>{t('fb.timetable.title')}</h4>
                <p className="section-sub" style={{ marginTop: 0 }}>
                  {t('fb.timetable.sub', { city: plannedOrigin?.city ?? selectedRoute.origin })}
                </p>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(132px, 1fr))', gap: 8, marginTop: 10 }}>
                  {timetableSlots.map((slot) => {
                    const active = plannedTime === slot.departureLocal;
                    const offset = slot.arrivalDayOffset > 0 ? ` +${slot.arrivalDayOffset}` : slot.arrivalDayOffset < 0 ? ` ${slot.arrivalDayOffset}` : '';
                    return (
                      <button
                        key={slot.id}
                        type="button"
                        className="card"
                        aria-pressed={active}
                        onClick={() => handlePlannedTime(slot.departureLocal)}
                        style={{
                          padding: 10,
                          textAlign: 'left',
                          cursor: 'pointer',
                          borderColor: active ? 'var(--brand)' : undefined,
                        }}
                      >
                        <span className="eyebrow eyebrow--plain">{slot.label}</span>
                        <strong className="mono" style={{ display: 'block', marginTop: 4 }}>
                          {slot.departureLocal} → {slot.arrivalLocal}{offset}
                        </strong>
                        <small style={{ opacity: 0.75 }}>{daylightLabel(slot.daylight)}</small>
                      </button>
                    );
                  })}
                </div>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 12 }}>
                  <label className="field" style={{ margin: 0 }}>
                    <span className="field__label">{t('fb.timetable.localDate', { origin: selectedRoute.origin })}</span>
                    <input
                      className="input"
                      type="date"
                      value={plannedDate}
                      min={todayLocal}
                      onChange={(event) => {
                        if (isValidLocalDate(event.target.value)) {
                          setPlannedDateOverride(event.target.value);
                          setStartError(null);
                        }
                      }}
                    />
                  </label>
                  <label className="field" style={{ margin: 0 }}>
                    <span className="field__label">{t('fb.timetable.departureLocal')}</span>
                    <input
                      className="input input--mono"
                      type="time"
                      value={plannedTime}
                      step={300}
                      onChange={(event) => handlePlannedTime(event.target.value)}
                    />
                  </label>
                </div>
                <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginTop: 10 }}>
                  {[
                    [t('fb.timetable.morning'), '08:00'],
                    [t('fb.timetable.afternoon'), '14:00'],
                    [t('fb.timetable.evening'), '18:30'],
                    [t('fb.timetable.night'), '21:30'],
                  ].map(([label, time]) => (
                    <button
                      key={label}
                      type="button"
                      className={`seg__btn ${plannedTime === time ? 'seg__btn--active' : ''}`}
                      aria-pressed={plannedTime === time}
                      onClick={() => handlePlannedTime(time)}
                    >
                      {label} · {time}
                    </button>
                  ))}
                </div>
                <p style={{ margin: '10px 0 0', fontSize: 13 }}>
                  {t('fb.departSummary.departs')} <strong className="mono">{plannedTime}</strong>{' '}
                  {t('fb.departSummary.arrives', { origin: selectedRoute.origin })}{' '}
                  <strong className="mono">{plannedArrivalLocal ?? '—'}</strong>{' '}
                  {t('fb.departSummary.end', {
                    destination: selectedRoute.destination,
                    extra: `${plannedArrivalDateLocal && plannedArrivalDateLocal !== plannedDate ? ` · ${plannedArrivalDateLocal}` : ''}${plannedDaylightText ? ` · ${plannedDaylightText}` : ''}`,
                  })}
                </p>
                <div style={{ display: 'flex', gap: 8, flexWrap: 'wrap', marginTop: 10 }}>
                  <button
                    type="button"
                    className={`btn btn--sm ${isReservedHere ? 'btn--outline' : 'btn--primary'}`}
                    onClick={handleReserve}
                    disabled={isReservedHere}
                  >
                    {isReservedHere ? (
                      <><Check size={14} /> {t('fb.timetable.reserved')}</>
                    ) : (
                      <><Calendar size={14} /> {t('fb.timetable.reserve')}</>
                    )}
                  </button>
                  {reservation && !isReservedHere && (
                    <button type="button" className="btn btn--sm btn--ghost" onClick={handleCancelReservation}>
                      {t('fb.timetable.cancelReservation')}
                    </button>
                  )}
                </div>
                <div style={{ display: 'flex', gap: 12, flexWrap: 'wrap', alignItems: 'flex-end', marginTop: 12 }}>
                  <label className="field" style={{ margin: 0, minWidth: 190 }}>
                    <span className="field__label">{t('fb.timetable.reminder')}</span>
                    <select
                      className="input select"
                      value={settings.reservationReminderMinutes}
                      onChange={(event) => {
                        setReminderNote(null);
                        onSettingsChange({ ...settings, reservationReminderMinutes: Number(event.target.value) });
                      }}
                    >
                      {REMINDER_MINUTES_OPTIONS.map((minutes) => (
                        <option key={minutes} value={minutes}>
                          {minutes === 0 ? t('fb.reminder.off') : t('fb.reminder.minutes', { minutes })}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, fontSize: 13, paddingBottom: 8 }}>
                    <input
                      type="checkbox"
                      checked={settings.reservationReminderNotify}
                      disabled={settings.reservationReminderMinutes === 0}
                      onChange={(event) => {
                        void handleReminderNotify(event.target.checked);
                      }}
                    />
                    <span>{t('fb.reminder.browser')}</span>
                  </label>
                </div>
                {reminderNote && <p className="small-muted" style={{ marginTop: 6 }}>{reminderNote}</p>}
                <p className="small-muted" style={{ marginTop: 8 }}>
                  {t('fb.timetable.note', { time: plannedTime, origin: selectedRoute.origin })}
                </p>
              </div>

              <div className="card briefing-simbrief">
                <div className="sb-head">
                  <div className="sb-head__brand">
                    <span className="sb-logo" aria-hidden="true">SB</span>
                    <div>
                      <span className="eyebrow eyebrow--plain">{t('fb.sb.eyebrow')}</span>
                      <h4>
                        {simbrief.plan
                          ? t('fb.sb.latest')
                          : settings.simbriefUserId
                            ? t('fb.sb.link')
                            : t('fb.sb.notConnected')}
                      </h4>
                    </div>
                  </div>
                  {settings.simbriefUserId && (
                    <button
                      type="button"
                      className="icon-btn"
                      onClick={onRefreshSimbrief}
                      disabled={simbrief.loading}
                      aria-label={t('fb.sb.refreshAria')}
                      title={t('fb.sb.refreshTitle')}
                    >
                      <RefreshCw size={16} className={simbrief.loading ? 'spin' : ''} />
                    </button>
                  )}
                </div>

                {!settings.simbriefUserId ? (
                  <div className="sb-empty">
                    <p>{t('fb.sb.empty')}</p>
                    <button type="button" className="btn btn--sm btn--ink" onClick={() => onNavigate('integrations')}>
                      {t('nav.chip.simbriefConnect')} <ArrowRight size={14} />
                    </button>
                  </div>
                ) : simbrief.loading && !simbrief.plan ? (
                  <div className="sb-loading" aria-busy="true" aria-label={t('fb.sb.loading')}>
                    <div className="skeleton" style={{ height: 14, width: '45%' }} />
                    <div className="skeleton" style={{ height: 36, width: '100%', marginTop: 10 }} />
                    <div className="skeleton" style={{ height: 14, width: '80%', marginTop: 10 }} />
                    <div className="skeleton" style={{ height: 14, width: '65%', marginTop: 8 }} />
                  </div>
                ) : simbrief.error && !simbrief.plan ? (
                  <div className="sb-error">
                    <AlertTriangle size={15} />
                    <div>
                      <p>{simbrief.error}</p>
                      <div className="sb-error__actions">
                        <button type="button" className="btn btn--sm btn--outline" onClick={onRefreshSimbrief}>
                          <RefreshCw size={13} /> {t('common.retry')}
                        </button>
                        <button type="button" className="btn btn--sm btn--ghost" onClick={() => onNavigate('integrations')}>
                          {t('fb.sb.checkId')}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : simbrief.plan ? (
                  <>
                    <div className={`sb-match ${simMatch ? 'sb-match--ok' : 'sb-match--off'}`}>
                      {simMatch ? (
                        <>
                          <Check size={14} /> {t('fb.sb.matched')}
                        </>
                      ) : (
                        <>
                          <Info size={14} />{' '}
                          {t('fb.sb.otherPlan', {
                            origin: simbrief.plan.origin.iata || simbrief.plan.origin.icao,
                            destination: simbrief.plan.destination.iata || simbrief.plan.destination.icao,
                          })}
                        </>
                      )}
                    </div>
                    <div className="sb-grid">
                      <div>
                        <span>{t('fb.sb.flight')}</span>
                        <strong className="mono">
                          {simbrief.plan.airlineIcao || simbrief.plan.callsign || 'OFP'}
                          {simbrief.plan.flightNumber ? ` ${simbrief.plan.flightNumber}` : ''}
                        </strong>
                      </div>
                      <div>
                        <span>{t('fb.sb.aircraft')}</span>
                        <strong>{simbrief.plan.aircraft.name || simbrief.plan.aircraft.icao || '—'}</strong>
                        <small className="mono">{simbrief.plan.aircraft.registration || simbrief.plan.aircraft.icao}</small>
                      </div>
                      <div>
                        <span>{t('fb.sb.route')}</span>
                        <strong className="mono">
                          {simbrief.plan.origin.iata || simbrief.plan.origin.icao} →{' '}
                          {simbrief.plan.destination.iata || simbrief.plan.destination.icao}
                        </strong>
                        <small>
                          {t('fb.sb.alt', {
                            alt: simbrief.plan.cruiseAltitudeFt ? formatAltitude(simbrief.plan.cruiseAltitudeFt) : '—',
                          })}
                        </small>
                      </div>
                      <div>
                        <span>{t('fb.sb.blockTime')}</span>
                        <strong>{simbrief.plan.blockMinutes ? formatDuration(simbrief.plan.blockMinutes) : '—'}</strong>
                        <small>{simbrief.plan.distanceNm ? `${formatNumberAuto(simbrief.plan.distanceNm)} nm` : '—'}</small>
                      </div>
                      <div>
                        <span>{t('fb.sb.fuel')}</span>
                        <strong>{formatSimBriefWeight(simbrief.plan.fuelKg, simbrief.plan.units)}</strong>
                      </div>
                      <div>
                        <span>
                          {simbrief.plan.cargoKg && simbrief.plan.cargoKg > 0 ? t('fb.sb.cargoLoad') : t('fb.sb.payload')}
                        </span>
                        <strong>
                          {formatSimBriefWeight(
                            simbrief.plan.cargoKg && simbrief.plan.cargoKg > 0 ? simbrief.plan.cargoKg : simbrief.plan.payloadKg,
                            simbrief.plan.units,
                          )}
                        </strong>
                      </div>
                    </div>
                    <div className="sb-route">
                      <span>{t('fb.sb.route')}</span>
                      <code>{simbrief.plan.route || t('settings.simbrief.noRoute')}</code>
                    </div>
                    <div className="sb-foot">
                      <span className="mono">
                        {t('fb.sb.ofpGenerated', {
                          value: simbrief.plan.generatedAt
                            ? `${hmmZ(simbrief.plan.generatedAt)} · ${simbrief.plan.generatedAt.slice(0, 10)}`
                            : t('fb.sb.generated'),
                        })}
                      </span>
                      {simbrief.plan.pdfUrl && (
                        <a className="text-link" href={simbrief.plan.pdfUrl} target="_blank" rel="noreferrer">
                          <FileText size={13} /> {t('fb.sb.openPdf')} <ExternalLink size={12} />
                        </a>
                      )}
                    </div>
                  </>
                ) : null}
                {simbriefDispatchUrl && (
                  <div className="sb-file">
                    <a
                      className="btn btn--sm btn--ink"
                      href={simbriefDispatchUrl}
                      target="_blank"
                      rel="noreferrer"
                      onClick={() => setSimbriefPending(true)}
                    >
                      <ExternalLink size={14} /> {t('fb.sb.file')}
                    </a>
                    <p className="sb-file__hint">{t('fb.sb.fileHint')}</p>
                  </div>
                )}
              </div>

              <div className="card briefing-weather">
                <WeatherPanel
                  originIata={selectedRoute.origin}
                  destinationIata={selectedRoute.destination}
                  alternateIata={alternateIata}
                  settings={settings}
                  onSnapshot={setWeatherSnap}
                  onOpenIntegrations={() => onNavigate('integrations')}
                />
              </div>

              <div className="briefing-actions">
                {startError && (
                  <div className="callout callout--bad" role="alert">
                    <AlertTriangle size={15} />
                    <span>{startError}</span>
                  </div>
                )}
                <button
                  type="button"
                  className="btn btn--primary btn--lg btn--block"
                  disabled={!selectedEnriched.hasRating || Boolean(career.activeFlight) || !weatherReady}
                  onClick={handleStart}
                >
                  <PlaneTakeoff size={18} />{' '}
                  {t('fb.start', { origin: selectedRoute.origin, destination: selectedRoute.destination })}
                </button>
                <p className="briefing-actions__hint">
                  {!selectedEnriched.hasRating
                    ? t('fb.startHint.needRating', { rating: selectedEnriched.ratingName })
                    : career.activeFlight
                      ? t('fb.startHint.active')
                      : !weatherReady
                        ? t('fb.startHint.weather')
                        : simMatch
                          ? t('fb.startHint.matched', { time: plannedTime })
                          : t('fb.startHint.default', { time: plannedTime })}
                </p>
              </div>
            </div>
          ) : (
            <div className="card">
              <EmptyState icon={Plane} title={t('fb.selectSector.title')} text={t('fb.selectSector.text')} />
            </div>
          )}
        </aside>
      </div>
    </>
  );
}

function routeFlightLabel(route: RouteDef): string {
  const airline = getAirline(route.airlineId);
  return `${airline?.name ?? route.airlineId} · ${route.flightNo}`;
}

export default FlightBoard;
