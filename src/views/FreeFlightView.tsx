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

const LENGTH_OPTIONS: { value: LengthFilter; label: string }[] = [
  { value: 'all', label: 'Any length' },
  { value: 'under60', label: 'Under 1 h' },
  { value: '60to120', label: '1–2 h' },
  { value: '120to240', label: '2–4 h' },
  { value: 'over240', label: 'Over 4 h' },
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
      setStartError(error instanceof Error ? error.message : 'Could not start this free flight.');
    }
  }

  return (
    <>
      <PageHeader
        kicker={`Free flight · ${formatNumberAuto(ALL_ROUTES.length)} routes`}
        title="Free flight board"
        subtitle="Pick any airline, route and aircraft. Filter by area, origin, destination, flight type, length, airline or aircraft. Aircraft choices follow the airline fleet, route cargo type and range. No type rating or airline job is needed."
        actions={
          <div className="board-summary">
            <div>
              <strong>{formatNumberAuto(filtered.length)}</strong>
              <span>routes match</span>
            </div>
            <div>
              <strong>{formatHours(pilot.freeHours ?? 0, 1)}</strong>
              <span>free-flight hours</span>
            </div>
          </div>
        }
      />

      <section className="card card--pad freeflight-notice" aria-label="Free flight rules">
        <div className="callout callout--warn">
          <AlertTriangle size={16} />
          <div>
            <strong>Free flight tradeoffs.</strong> A free flight counts toward your total flight time and the logbook. It
            does not count toward airline seniority, rank, landing average, pay, XP, or offers from other airlines. Your
            contract, base, roster, reservation and balance do not change. Aircraft must be in the airline fleet and able
            to fly the route. Verified MSFS telemetry is required to finish a free flight; manual landing reports are not
            accepted.
          </div>
        </div>
        <div className="freeflight-notice__grid">
          <div>
            <span className="eyebrow eyebrow--plain">Counts</span>
            <ul>
              <li>Total flight time and the logbook</li>
              <li>Landing grade, debrief and MSFS telemetry checks</li>
            </ul>
          </div>
          <div>
            <span className="eyebrow eyebrow--plain">Does not count</span>
            <ul>
              <li>Airline seniority, rank requirements and offers</li>
              <li>Landing average, pay, XP and the ledger</li>
            </ul>
          </div>
        </div>
      </section>

      {hasActiveFlight && activeFlight && (
        <div className="callout callout--info" style={{ marginBottom: 16 }}>
          <Info size={16} />
          <div>
            <strong>
              {activeFlight.freeFlight ? 'Free flight in progress' : 'Sector in progress'}: {activeFlight.flightNo}
            </strong>{' '}
            ({activeFlight.origin} → {activeFlight.destination}). File its PIREP before you start another flight.
            <div style={{ marginTop: 9 }}>
              <button type="button" className="btn btn--sm btn--outline" onClick={() => onNavigate('active')}>
                Resume active sector <ArrowRight size={14} />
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
            placeholder="Search airport, city, airline, aircraft or flight…"
            aria-label="Search free flight routes"
            value={query}
            onChange={(event) => {
              setQuery(event.target.value);
              resetPaging();
            }}
          />
        </div>
        <div className="board-filters__row">
          <div className="seg seg--sm" role="group" aria-label="Filter by flight length">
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
                {option.label}
              </button>
            ))}
          </div>
          <div className="board-filters__selects">
            <label className="sr-only" htmlFor="free-area-filter">
              Filter by area, both airports in the area
            </label>
            <select
              id="free-area-filter"
              className="input select board-select"
              title="Area: both airports must be in the selected area"
              aria-label="Filter by area, both airports in the area"
              value={area}
              onChange={(event) => {
                setArea(event.target.value as AreaFilter);
                resetPaging();
              }}
            >
              <option value="all">All areas</option>
              {AIRPORT_REGIONS.map((region) => (
                <option key={region} value={region}>
                  {region}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="free-origin-filter">
              Filter by origin airport
            </label>
            <select
              id="free-origin-filter"
              className="input select board-select"
              title="Origin airport"
              value={originId}
              onChange={(event) => {
                setOriginId(event.target.value);
                resetPaging();
              }}
            >
              <option value="all">Any origin</option>
              {ROUTE_AIRPORTS.map((airport) => (
                <option key={airport.iata} value={airport.iata}>
                  From {airport.iata} · {airport.city}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="free-destination-filter">
              Filter by destination airport
            </label>
            <select
              id="free-destination-filter"
              className="input select board-select"
              title="Destination airport"
              value={destinationId}
              onChange={(event) => {
                setDestinationId(event.target.value);
                resetPaging();
              }}
            >
              <option value="all">Any destination</option>
              {ROUTE_AIRPORTS.map((airport) => (
                <option key={airport.iata} value={airport.iata}>
                  To {airport.iata} · {airport.city}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="free-type-filter">
              Filter by flight type
            </label>
            <select
              id="free-type-filter"
              className="input select board-select"
              title="Flight type"
              value={flightType}
              onChange={(event) => {
                setFlightType(event.target.value as FlightTypeFilter);
                resetPaging();
              }}
            >
              <option value="all">All flight types</option>
              <option value="passenger">Passenger</option>
              <option value="cargo">Cargo</option>
            </select>
            <label className="sr-only" htmlFor="free-airline-filter">
              Filter by airline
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
              <option value="all">All airlines</option>
              {FREE_AIRLINES.map((airline) => (
                <option key={airline.id} value={airline.id}>
                  {airline.name}
                </option>
              ))}
            </select>
            <label className="sr-only" htmlFor="free-aircraft-filter">
              Aircraft to fly
            </label>
            <select
              id="free-aircraft-filter"
              className="input select board-select"
              aria-label="Aircraft to fly"
              value={aircraftCode}
              onChange={(event) => {
                setAircraftCode(event.target.value);
                resetPaging();
              }}
            >
              <option value="route">Aircraft to fly: route default</option>
              {airlineAircraftOptions.map((aircraft) => (
                <option key={aircraft.code} value={aircraft.code}>
                  {aircraft.name} ({aircraft.code})
                </option>
              ))}
            </select>
            {filtersDirty && (
              <button type="button" className="btn btn--ghost btn--sm" onClick={clearFilters}>
                Clear filters
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="board-list-head">
        <span>
          <strong>{formatNumberAuto(filtered.length)}</strong> {filtered.length === 1 ? 'route' : 'routes'}
        </span>
        <span className="mono">FREE FLIGHT · TOTAL TIME ONLY</span>
      </div>

      {visible.length === 0 ? (
        <div className="card">
          <EmptyState
            icon={Search}
            title="No routes match"
            text="Try another area, origin, destination, airline, aircraft or flight type, change the flight length, or clear the search. Aircraft must be in the airline fleet and match the route cargo type and range."
            action={
              <button type="button" className="btn btn--outline" onClick={clearFilters}>
                Clear filters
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
                aria-label={`Fly ${route.flightNo} ${route.origin} to ${route.destination} free in a ${aircraft.name}`}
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
                      <Package size={11} /> Cargo
                    </span>
                  ) : (
                    <span className="tag tag--neutral">
                      <Users size={11} /> Passenger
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
                  <span><Clock size={12} /> {formatDuration(blockMinutes)} block</span>
                  <span>{formatNumberAuto(route.distanceNm)} nm</span>
                  <span>{formatAltitude(cruiseAltFt)}</span>
                  <span>{ratingName}</span>
                  <span>{aircraft.cargo ? `${aircraft.payloadT.toFixed(1)} t payload` : `${aircraft.seats} seats`}</span>
                  <span className="route-card__pay">
                    <strong>{hasActiveFlight ? 'Sector active' : 'Fly free flight'} {!hasActiveFlight && <ArrowRight size={12} />}</strong>
                    <small>No pay, XP or seniority</small>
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
          Show more routes ({filtered.length - visibleCount} remaining)
        </button>
      )}
    </>
  );
}

export default FreeFlightView;
