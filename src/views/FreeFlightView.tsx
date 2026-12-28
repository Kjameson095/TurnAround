import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Clock,
  Info,
  Package,
  Plane,
  Search,
  Users,
} from 'lucide-react';
import type { CareerState, ViewId } from '../types';
import { AIRPORT_REGIONS, airportRegion, getAirport, type Airport, type AirportRegion } from '../data/airports';
import { getAirline } from '../data/airlines';
import { AIRCRAFT, RATINGS_BY_ID } from '../data/fleet';
import { ALL_ROUTES, blockMinutesFor, cruiseAltitudeFor } from '../data/networks';
import { formatAltitude, formatDuration, formatHours } from '../lib/aviation';
import { formatNumberAuto } from '../lib/locale';
import { regionLabel, t } from '../lib/i18n';
import { isAircraftAllowedForFreeRoute, startFreeFlight } from '../lib/career';
import { AirlineMark, EmptyState, PageHeader } from '../components/ui';

interface FreeFlightViewProps {
  career: CareerState;
  onStartFlight: (state: CareerState) => void;
  onNavigate: (view: ViewId) => void;
}

type LengthFilter = 'all' | 'under60' | '60to120' | '120to240' | 'over240';
type AreaFilter = 'all' | AirportRegion;
type FlightTypeFilter = 'all' | 'passenger' | 'cargo';

const LENGTH_OPTIONS: { value: LengthFilter; labelKey: string }[] = [
  { value: 'all', labelKey: 'ff.length.any' },
  { value: 'under60', labelKey: 'ff.length.under60' },
  { value: '60to120', labelKey: 'ff.length.60to120' },
  { value: '120to240', labelKey: 'ff.length.120to240' },
  { value: 'over240', labelKey: 'ff.length.over240' },
];

// These lists come from the route table, so every option has at least one route.
const FREE_AIRLINES = Array.from(new Set(ALL_ROUTES.map((route) => route.airlineId)))
  .map((id) => getAirline(id))
  .filter((airline): airline is NonNullable<typeof airline> => Boolean(airline))
  .sort((a, b) => a.name.localeCompare(b.name));

const ALL_AIRCRAFT = Object.values(AIRCRAFT).sort((a, b) => a.name.localeCompare(b.name));

const ROUTE_AIRPORTS = Array.from(new Set(ALL_ROUTES.flatMap((route) => [route.origin, route.destination])))
  .map((iata) => getAirport(iata))
  .filter((airport): airport is Airport => Boolean(airport))
  .sort((a, b) => a.city.localeCompare(b.city) || a.iata.localeCompare(b.iata));

function matchesLength(blockMinutes: number, filter: LengthFilter): boolean {
  if (filter === 'all') return true;
  if (filter === 'under60') return blockMinutes < 60;
  if (filter === '60to120') return blockMinutes >= 60 && blockMinutes <= 120;
  if (filter === '120to240') return blockMinutes > 120 && blockMinutes <= 240;
  return blockMinutes > 240;
}

export function FreeFlightView({ career, onStartFlight, onNavigate }: FreeFlightViewProps) {
  const pilot = career.pilot;
  const [airlineId, setAirlineId] = useState('all');
  const [aircraftCode, setAircraftCode] = useState('route');
  const [originId, setOriginId] = useState('all');
  const [destinationId, setDestinationId] = useState('all');
  const [area, setArea] = useState<AreaFilter>('all');
  const [flightType, setFlightType] = useState<FlightTypeFilter>('all');
  const [length, setLength] = useState<LengthFilter>('all');
  const [query, setQuery] = useState('');
  const [visibleCount, setVisibleCount] = useState(25);
  const [startError, setStartError] = useState<string | null>(null);

  const hasActiveFlight = Boolean(career.activeFlight);
  const activeFlight = career.activeFlight;
  const selectedAircraft = aircraftCode === 'route' ? null : AIRCRAFT[aircraftCode] ?? null;
  const airlineAircraftOptions = useMemo(() => {
    if (airlineId === 'all') return ALL_AIRCRAFT;
    const airline = getAirline(airlineId);
    return airline ? ALL_AIRCRAFT.filter((aircraft) => airline.fleet.includes(aircraft.code)) : [];
  }, [airlineId]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return ALL_ROUTES.filter((route) => {
      if (airlineId !== 'all' && route.airlineId !== airlineId) return false;
      if (originId !== 'all' && route.origin !== originId) return false;
      if (destinationId !== 'all' && route.destination !== destinationId) return false;
      if (flightType !== 'all' && route.cargo !== (flightType === 'cargo')) return false;
      const originRegion = airportRegion(route.origin);
      const destinationRegion = airportRegion(route.destination);
      if (area !== 'all' && (originRegion !== area || destinationRegion !== area)) return false;
      const airline = getAirline(route.airlineId);
      if (selectedAircraft && (!airline || !isAircraftAllowedForFreeRoute(airline, route, selectedAircraft))) return false;
      const effectiveMinutes = selectedAircraft
        ? blockMinutesFor(route.distanceNm, selectedAircraft.cruiseKt)
        : route.blockMinutes;
      if (!matchesLength(effectiveMinutes, length)) return false;
      if (!q) return true;
      const originAirport = getAirport(route.origin);
      const destinationAirport = getAirport(route.destination);
      const aircraft = AIRCRAFT[route.aircraftCode];
      const haystack = [
        route.flightNo,
        route.callsign,
        route.origin,
        route.destination,
        originAirport?.name,
        originAirport?.city,
        originAirport?.country,
        originAirport?.icao,
        destinationAirport?.name,
        destinationAirport?.city,
        destinationAirport?.country,
        destinationAirport?.icao,
        originRegion,
        destinationRegion,
        airline?.name,
        airline?.iata,
        airline?.icao,
        aircraft?.name,
        aircraft?.code,
        selectedAircraft?.name,
        selectedAircraft?.code,
        route.cargo ? 'cargo' : 'passenger',
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [airlineId, selectedAircraft, originId, destinationId, area, flightType, length, query]);

  const visible = filtered.slice(0, visibleCount);
  const filtersDirty =
    airlineId !== 'all' ||
    aircraftCode !== 'route' ||
    originId !== 'all' ||
    destinationId !== 'all' ||
    area !== 'all' ||
    flightType !== 'all' ||
    length !== 'all' ||
    query.trim() !== '';

  function resetPaging() {
    setVisibleCount(25);
  }

  function clearFilters() {
    setAirlineId('all');
    setAircraftCode('route');
    setOriginId('all');
    setDestinationId('all');
    setArea('all');
    setFlightType('all');
    setLength('all');
    setQuery('');
    setVisibleCount(25);
    setStartError(null);
  }

  function handleFly(routeId: string) {
    if (hasActiveFlight) return;
    try {
      setStartError(null);
      onStartFlight(startFreeFlight(career, routeId, selectedAircraft?.code));
    } catch (error) {
      setStartError(error instanceof Error ? error.message : t('ff.error.start'));
    }
  }

  return (
    <>
      <PageHeader
        kicker={t('ff.kicker', { routes: formatNumberAuto(ALL_ROUTES.length) })}
        title={t('ff.title')}
        subtitle={t('ff.subtitle')}
        actions={
          <div className="board-summary">
            <div>
              <strong>{formatNumberAuto(filtered.length)}</strong>
              <span>{t('ff.summary.routes')}</span>
            </div>
            <div>
              <strong>{formatHours(pilot.freeHours ?? 0, 1)}</strong>
              <span>{t('ff.summary.hours')}</span>
            </div>
          </div>
        }
      />

      <section className="card card--pad freeflight-notice" aria-label={t('ff.rules.aria')}>
        <div className="callout callout--warn">
          <AlertTriangle size={16} />
          <div>
            <strong>{t('ff.rules.title')}</strong> {t('ff.rules.text')}
          </div>
        </div>
        <div className="freeflight-notice__grid">
          <div>
            <span className="eyebrow eyebrow--plain">{t('ff.rules.counts')}</span>
            <ul>
              <li>{t('ff.rules.counts1')}</li>
              <li>{t('ff.rules.counts2')}</li>
            </ul>
          </div>
          <div>
            <span className="eyebrow eyebrow--plain">{t('ff.rules.doesNotCount')}</span>
            <ul>
              <li>{t('ff.rules.not1')}</li>
              <li>{t('ff.rules.not2')}</li>
            </ul>
          </div>
        </div>
      </section>

      {hasActiveFlight && activeFlight && (
        <div className="callout callout--info" style={{ marginBottom: 16 }}>
          <Info size={16} />
          <div>
            <strong>
              {t(activeFlight.freeFlight ? 'ff.active.free' : 'ff.active.sector', { flightNo: activeFlight.flightNo })}
            </strong>{' '}
            {t('ff.active.text', { origin: activeFlight.origin, destination: activeFlight.destination })}
            <div style={{ marginTop: 9 }}>
              <button type="button" className="btn btn--sm btn--outline" onClick={() => onNavigate('active')}>
                {t('ff.resumeActive')} <ArrowRight size={14} />
              </button>
            </div>
          </div>
        </div>
      )}

      {startError && (
        <div className="callout callout--bad" role="alert" style={{ marginBottom: 16 }}>
          <AlertTriangle size={15} />
          <span>{startError}</span>
        </div>
      )}

      <div className="board-filters card">
        <div className="board-filters__search">
          <Search size={16} aria-hidden="true" />
          <input
            className="input"
            type="search"
            placeholder={t('ff.search.placeholder')}
            aria-label={t('ff.search.aria')}
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              resetPaging();
            }}
          />
        </div>
        <div className="board-filters__row">
          <div className="seg seg--sm" role="group" aria-label={t('ff.filter.length')}>
            {LENGTH_OPTIONS.map((option) => (
              <button
                key={option.value}
                type="button"
                className={`seg__btn ${length === option.value ? 'seg__btn--active' : ''}`}
                aria-pressed={length === option.value}
                onClick={() => {
                  setLength(option.value);
                  resetPaging();
                }}
              >
                {t(option.labelKey)}
              </button>
            ))}
          </div>
          <div className="board-filters__selects">
            <label className="sr-only" htmlFor="free-area-filter">
              {t('ff.filter.area')}
            </label>
            <select
              id="free-area-filter"
              className="input select board-select"
              title={t('ff.filter.areaTitle')}
              aria-label={t('ff.filter.area')}
              value={area}
              onChange={(event) => {
                setArea(event.target.value as AreaFilter);
                resetPaging();
              }}
            >
              <option value="all">{t('ff.filter.allAreas')}</option>
              {AIRPORT_REGIONS.map((region) => (
                <option key={region} value={region}>
                  {regionLabel(region)}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="free-origin-filter">
              {t('ff.filter.origin')}
            </label>
            <select
              id="free-origin-filter"
              className="input select board-select"
              title={t('ff.filter.originTitle')}
              value={originId}
              onChange={(event) => {
                setOriginId(event.target.value);
                resetPaging();
              }}
            >
              <option value="all">{t('ff.filter.anyOrigin')}</option>
              {ROUTE_AIRPORTS.map((airport) => (
                <option key={airport.iata} value={airport.iata}>
                  {t('ff.filter.from', { iata: airport.iata, city: airport.city })}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="free-destination-filter">
              {t('ff.filter.destination')}
            </label>
            <select
              id="free-destination-filter"
              className="input select board-select"
              title={t('ff.filter.destinationTitle')}
              value={destinationId}
              onChange={(event) => {
                setDestinationId(event.target.value);
                resetPaging();
              }}
            >
              <option value="all">{t('ff.filter.anyDestination')}</option>
              {ROUTE_AIRPORTS.map((airport) => (
                <option key={airport.iata} value={airport.iata}>
                  {t('ff.filter.to', { iata: airport.iata, city: airport.city })}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="free-type-filter">
              {t('ff.filter.type')}
            </label>
            <select
              id="free-type-filter"
              className="input select board-select"
              title={t('ff.filter.typeTitle')}
              value={flightType}
              onChange={(event) => {
                setFlightType(event.target.value as FlightTypeFilter);
                resetPaging();
              }}
            >
              <option value="all">{t('ff.filter.allTypes')}</option>
              <option value="passenger">{t('ff.type.passenger')}</option>
              <option value="cargo">{t('ff.type.cargo')}</option>
            </select>
            <label className="sr-only" htmlFor="free-airline-filter">
              {t('ff.filter.airline')}
            </label>
            <select
              id="free-airline-filter"
              className="input select board-select"
              value={airlineId}
              onChange={(event) => {
                const nextAirlineId = event.target.value;
                setAirlineId(nextAirlineId);
                if (nextAirlineId !== 'all' && aircraftCode !== 'route') {
                  const nextAirline = getAirline(nextAirlineId);
                  if (!nextAirline || !nextAirline.fleet.includes(aircraftCode)) setAircraftCode('route');
                }
                resetPaging();
              }}
            >
              <option value="all">{t('ff.filter.allAirlines')}</option>
              {FREE_AIRLINES.map((airline) => (
                <option key={airline.id} value={airline.id}>
                  {airline.name}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="free-aircraft-filter">
              {t('ff.filter.aircraft')}
            </label>
            <select
              id="free-aircraft-filter"
              className="input select board-select"
              aria-label={t('ff.filter.aircraft')}
              value={aircraftCode}
              onChange={(event) => {
                setAircraftCode(event.target.value);
                resetPaging();
              }}
            >
              <option value="route">{t('ff.filter.aircraftDefault')}</option>
              {airlineAircraftOptions.map((aircraft) => (
                <option key={aircraft.code} value={aircraft.code}>
                  {aircraft.name} ({aircraft.code})
                </option>
              ))}
            </select>
            {filtersDirty && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={clearFilters}>
                {t('ff.clearFilters')}
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="board-list-head">
        <span>
          <strong>{formatNumberAuto(filtered.length)}</strong>{' '}
          {filtered.length === 1 ? t('ff.count.route') : t('ff.count.routes')}
        </span>
        <span className="mono">{t('ff.list.mode')}</span>
      </div>

      {visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Search}
            title={t('ff.empty.title')}
            text={t('ff.empty.text')}
            action={
              <button type="button" className="btn btn--outline" onClick={clearFilters}>
                {t('ff.clearFilters')}
              </button>
            }
          />
        </div>
      ) : (
        <div className="route-list">
          {visible.map((route) => {
            const airline = getAirline(route.airlineId);
            const aircraft = selectedAircraft ?? AIRCRAFT[route.aircraftCode];
            const origin = getAirport(route.origin);
            const destination = getAirport(route.destination);
            if (!airline || !aircraft) return null;
            const ratingName = RATINGS_BY_ID[aircraft.ratingId]?.name ?? aircraft.ratingId;
            const blockMinutes = selectedAircraft
              ? blockMinutesFor(route.distanceNm, selectedAircraft.cruiseKt)
              : route.blockMinutes;
            const cruiseAltFt = selectedAircraft
              ? cruiseAltitudeFor(route.distanceNm, selectedAircraft.rangeNm, selectedAircraft.cruiseKt)
              : route.cruiseAltFt;
            return (
              <button
                key={route.id}
                type="button"
                className={`route-card freeflight-route ${hasActiveFlight ? 'route-card--locked' : ''}`}
                disabled={hasActiveFlight}
                onClick={() => handleFly(route.id)}
                aria-label={t('ff.card.aria', {
                  flightNo: route.flightNo,
                  origin: route.origin,
                  destination: route.destination,
                  aircraft: aircraft.name,
                })}
              >
                <span className="route-card__top">
                  <AirlineMark airline={airline} size="xs" />
                  <span className="route-card__ac">
                    <strong>{airline.name}</strong> · {route.flightNo}
                  </span>
                  <span className="route-card__ac">
                    <Plane size={11} /> {aircraft.name} ({aircraft.code})
                  </span>
                  {aircraft.cargo ? (
                    <span className="tag tag--neutral">
                      <Package size={11} /> {t('ff.tag.cargo')}
                    </span>
                  ) : (
                    <span className="tag tag--neutral">
                      <Users size={11} /> {t('ff.tag.passenger')}
                    </span>
                  )}
                  <span className="route-card__top-spacer" />
                  <span className="tag tag--outline">{formatDuration(blockMinutes)}</span>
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
                  <span><Clock size={12} /> {t('ff.meta.block', { duration: formatDuration(blockMinutes) })}</span>
                  <span>{formatNumberAuto(route.distanceNm)} nm</span>
                  <span>{formatAltitude(cruiseAltFt)}</span>
                  <span>{ratingName}</span>
                  <span>
                    {aircraft.cargo
                      ? t('ff.meta.payload', { value: aircraft.payloadT.toFixed(1) })
                      : t('ff.meta.seats', { count: formatNumberAuto(aircraft.seats) })}
                  </span>
                  <span className="route-card__pay">
                    <strong>{hasActiveFlight ? t('ff.card.sectorActive') : t('ff.card.fly')} {!hasActiveFlight && <ArrowRight size={12} />}</strong>
                    <small>{t('ff.card.noRewards')}</small>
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
          onClick={() => setVisibleCount((value) => value + 25)}
        >
          {t('ff.showMore', { count: filtered.length - visibleCount })}
        </button>
      )}
    </>
  );
}

export default FreeFlightView;
