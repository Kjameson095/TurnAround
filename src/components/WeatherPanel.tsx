import { useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  AlertTriangle,
  ChevronDown,
  Cloud,
  Eye,
  Gauge,
  Info,
  MapPin,
  Radio,
  RefreshCw,
  Thermometer,
  Wind,
} from 'lucide-react';
import type {
  IntegrationSettings,
  NetworkSummary,
  WeatherAirport,
  WeatherResponse,
  WeatherSourceId,
} from '../types';
import { getAirport } from '../data/airports';
import { requestWeather } from '../lib/api';
import { formatUtcClock } from '../lib/aviation';
import { formatNumberAuto } from '../lib/locale';
import {
  WEATHER_SOURCE_OPTIONS,
  flightCategoryTone,
  formatAltimeter,
  formatClouds,
  formatTemperature,
  formatVisibility,
  formatWind,
} from '../lib/weather';

export interface WeatherSnapshot {
  response: WeatherResponse | null;
  arrival: WeatherAirport | null;
  loading: boolean;
  error: string | null;
  source: WeatherSourceId;
  routeKey: string;
}

interface WeatherPanelProps {
  originIata: string;
  destinationIata: string;
  alternateIata: string | null;
  settings: IntegrationSettings;
  onSnapshot?: (snapshot: WeatherSnapshot) => void;
  onOpenIntegrations?: () => void;
}

function hmmZ(iso: string | null): string {
  if (!iso) return '—';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return `${formatUtcClock(date)}z`;
}

function roleFor(icao: string, originIcao: string, destIcao: string, altIcao: string | null): string {
  if (icao === originIcao) return 'Departure';
  if (icao === destIcao) return 'Arrival';
  if (altIcao && icao === altIcao) return 'Alternate';
  return 'Airport';
}

function NetworkBlock({ name, network, icaos }: { name: string; network: NetworkSummary | null; icaos: string[] }) {
  if (!network) {
    return (
      <div className="atc-net">
        <div className="atc-net__title">
          <strong>{name}</strong>
          <span className="atc-net__stats atc-net__stats--off">Feed unavailable</span>
        </div>
      </div>
    );
  }
  return (
    <div className="atc-net">
      <div className="atc-net__title">
        <strong>{name}</strong>
        {network.connected ? (
          <span className="atc-net__stats">
            <span className="atc-live-dot" aria-hidden="true" />
            {formatNumberAuto(network.pilotsOnline)} pilots · {formatNumberAuto(network.totalControllers)} controllers
            <span className="atc-net__updated">{hmmZ(network.updatedAt)}</span>
          </span>
        ) : (
          <span className="atc-net__stats atc-net__stats--off">{network.error ?? 'Feed unavailable'}</span>
        )}
      </div>
      {network.connected && (
        <div className="atc-net__stations">
          {icaos.map((icao) => {
            const station = network.airports?.[icao];
            const controllers = station?.controllers ?? [];
            const shown = controllers.slice(0, 4);
            const more = controllers.length - shown.length;
            const atis = station?.atis ?? null;
            return (
              <div className="atc-station" key={icao}>
                <span className="atc-station__code mono">{icao}</span>
                <div className="atc-station__body">
                  <div className="atc-chips">
                    {shown.map((controller) => (
                      <span className="atc-chip" key={controller.callsign} title={controller.callsign}>
                        <Radio size={10} />
                        {controller.position}
                        {controller.frequency ? ` · ${controller.frequency}` : ''}
                      </span>
                    ))}
                    {more > 0 && <span className="atc-chip atc-chip--more">+{more} more</span>}
                    {controllers.length === 0 && <span className="atc-none">No controllers online</span>}
                  </div>
                  {atis && (
                    <span className="atc-atis" title={atis.text}>
                      {atis.callsign} {atis.code ? `· INFO ${atis.code}` : ''}
                      {atis.frequency ? ` · ${atis.frequency}` : ''}
                    </span>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export function WeatherPanel({
  originIata,
  destinationIata,
  alternateIata,
  settings,
  onSnapshot,
  onOpenIntegrations,
}: WeatherPanelProps) {
  const [source, setSource] = useState<WeatherSourceId>(settings.defaultWeatherSource);
  const [response, setResponse] = useState<WeatherResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshTick, setRefreshTick] = useState(0);
  const requestId = useRef(0);
  const snapshotRef = useRef(onSnapshot);
  snapshotRef.current = onSnapshot;

  const origin = getAirport(originIata);
  const destination = getAirport(destinationIata);
  const alternate = alternateIata ? getAirport(alternateIata) : null;
  const originIcao = origin?.icao ?? '';
  const destIcao = destination?.icao ?? '';
  const altIcao = alternate?.icao ?? null;
  const codesKey = [originIcao, destIcao, altIcao ?? ''].join(',');
  const keyDeps = `${settings.sayIntentionsApiKey}|${settings.sayIntentionsDevKey}|${settings.ivaoApiKey}`;

  useEffect(() => {
    const codes = codesKey.split(',').filter(Boolean);
    const ticket = ++requestId.current;
    const emit = (snapshot: Omit<WeatherSnapshot, 'routeKey'>) => {
      snapshotRef.current?.({ ...snapshot, routeKey: codesKey });
    };
    if (codes.length < 2) {
      const message = 'Airport weather is unavailable for this sector.';
      setLoading(false);
      setError(message);
      setResponse(null);
      emit({ response: null, arrival: null, loading: false, error: message, source });
      return;
    }
    setLoading(true);
    setError(null);
    // Never show weather from the previous route or source while the new request runs.
    setResponse(null);
    emit({ response: null, arrival: null, loading: true, error: null, source });
    requestWeather(codes, source, settings)
      .then((result) => {
        if (ticket !== requestId.current) return;
        const arrival = result.airports.find((airport) => airport.icao === codes[1]) ?? null;
        setResponse(result);
        setLoading(false);
        setError(null);
        emit({ response: result, arrival, loading: false, error: null, source });
      })
      .catch((err: unknown) => {
        if (ticket !== requestId.current) return;
        const message = err instanceof Error ? err.message : 'Weather request failed.';
        setResponse(null);
        setLoading(false);
        setError(message);
        emit({ response: null, arrival: null, loading: false, error: message, source });
      });
    return () => {
      if (requestId.current === ticket) requestId.current += 1;
    };
    // keyDeps changes only when an API key changes; settings is intentionally read at request time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [codesKey, source, refreshTick, keyDeps]);

  const activeOption = WEATHER_SOURCE_OPTIONS.find((option) => option.id === source) ?? WEATHER_SOURCE_OPTIONS[0];
  const stations = [
    { iata: originIata, icao: originIcao, factual: 'origin' },
    { iata: destinationIata, icao: destIcao, factual: 'destination' },
  ].filter((station) => station.icao) as { iata: string; icao: string; factual: string }[];
  if (altIcao) stations.push({ iata: alternateIata ?? '', icao: altIcao, factual: 'alternate' });
  const atcIcaos = [originIcao, destIcao].filter(Boolean);

  return (
    <section className="wx" aria-label="Live weather and ATC">
      <div className="wx-head">
        <div>
          <div className="eyebrow eyebrow--plain">
            <span className="eyebrow__tick" />
            Weather &amp; ATC
          </div>
          <h3 className="wx-title">Live briefing</h3>
        </div>
        <button
          type="button"
          className="icon-btn"
          onClick={() => setRefreshTick((value) => value + 1)}
          disabled={loading}
          aria-label="Refresh weather"
          title="Refresh weather"
        >
          <RefreshCw size={17} className={loading ? 'spin' : ''} />
        </button>
      </div>

      <div className="wx-sources" role="tablist" aria-label="Weather source">
        {WEATHER_SOURCE_OPTIONS.map((option) => (
          <button
            key={option.id}
            type="button"
            role="tab"
            aria-selected={source === option.id}
            className={`wx-source-btn ${source === option.id ? 'wx-source-btn--active' : ''}`}
            onClick={() => setSource(option.id)}
            title={option.hint}
          >
            {option.label}
          </button>
        ))}
      </div>
      <p className="wx-hint">
        {activeOption.hint}
        {onOpenIntegrations && source !== 'vatsim' && source !== 'auto' && (
          <button type="button" className="wx-hint__link" onClick={onOpenIntegrations}>
            Set up
          </button>
        )}
      </p>

      {error && !loading && (
        <div className="callout callout--bad wx-error" role="alert">
          <AlertTriangle size={16} />
          <div>
            <strong>Weather request failed.</strong> {error}
            <div style={{ marginTop: 8 }}>
              <button type="button" className="btn btn--sm btn--outline" onClick={() => setRefreshTick((value) => value + 1)}>
                <RefreshCw size={13} /> Try again
              </button>
            </div>
          </div>
        </div>
      )}

      {loading && !response && (
        <div className="wx-loading" aria-live="polite" aria-busy="true">
          {[0, 1, 2].map((item) => (
            <div className="wx-skeleton" key={item}>
              <div className="skeleton" style={{ width: '42%', height: 18 }} />
              <div className="skeleton" style={{ width: '100%', height: 44, marginTop: 12 }} />
              <div className="skeleton" style={{ width: '80%', height: 34, marginTop: 10 }} />
            </div>
          ))}
          <span className="sr-only">Loading live weather…</span>
        </div>
      )}

      {response && (
        <div className={`wx-body ${loading ? 'wx-body--refreshing' : ''}`}>
          <div className="wx-cards">
            {response.airports.map((airport) => {
              const place = getAirport(stations.find((station) => station.icao === airport.icao)?.iata ?? '');
              const role = roleFor(airport.icao, originIcao, destIcao, altIcao);
              const decoded = airport.decoded;
              const tone = decoded ? flightCategoryTone(decoded.flightCategory) : 'unknown';
              return (
                <article className={`wx-card ${airport.available ? '' : 'wx-card--empty'}`} key={airport.icao}>
                  <div className="wx-card__head">
                    <div className="wx-card__place">
                      <span className={`wx-card__role wx-card__role--${role.toLowerCase()}`}>{role}</span>
                      <span className="wx-card__iata">{place?.iata ?? airport.icao}</span>
                      <span className="wx-card__icao mono">{airport.icao}</span>
                      <span className="wx-card__city">
                        {place ? `${place.city}, ${place.country}` : ''}
                      </span>
                    </div>
                    {airport.available && decoded ? (
                      <span className={`wx-cat wx-cat--${tone}`}>{decoded.flightCategory}</span>
                    ) : (
                      <span className="wx-cat wx-cat--none">NO DATA</span>
                    )}
                  </div>

                  {!airport.available ? (
                    <div className="wx-unavailable">
                      <AlertCircle size={15} />
                      <p>{airport.note ?? `${airport.source} weather is not available for ${airport.icao}.`}</p>
                    </div>
                  ) : (
                    decoded && (
                      <>
                        <div className="wx-metrics">
                          <div className="wx-metric">
                            <span className="wx-metric__icon"><Wind size={14} /></span>
                            <div>
                              <span className="wx-metric__label">Wind</span>
                              <span className="wx-metric__value">{formatWind(decoded)}</span>
                            </div>
                          </div>
                          <div className="wx-metric">
                            <span className="wx-metric__icon"><Eye size={14} /></span>
                            <div>
                              <span className="wx-metric__label">Visibility</span>
                              <span className="wx-metric__value">{formatVisibility(decoded)}</span>
                            </div>
                          </div>
                          <div className="wx-metric">
                            <span className="wx-metric__icon"><Cloud size={14} /></span>
                            <div>
                              <span className="wx-metric__label">Cloud</span>
                              <span className="wx-metric__value">{formatClouds(decoded)}</span>
                            </div>
                          </div>
                          <div className="wx-metric">
                            <span className="wx-metric__icon"><Thermometer size={14} /></span>
                            <div>
                              <span className="wx-metric__label">Temp / dewpoint</span>
                              <span className="wx-metric__value">{formatTemperature(decoded)}</span>
                            </div>
                          </div>
                          {formatAltimeter(decoded) && (
                            <div className="wx-metric">
                              <span className="wx-metric__icon"><Gauge size={14} /></span>
                              <div>
                                <span className="wx-metric__label">Altimeter</span>
                                <span className="wx-metric__value">
                                  {formatAltimeter(decoded)}
                                  {decoded.altimeterHpa !== null && decoded.altimeterInHg !== null
                                    ? ` · ${decoded.altimeterInHg.toFixed(2)} inHg`
                                    : ''}
                                </span>
                              </div>
                            </div>
                          )}
                          {decoded.weather.length > 0 && (
                            <div className="wx-metric">
                              <span className="wx-metric__icon"><Info size={14} /></span>
                              <div>
                                <span className="wx-metric__label">Weather</span>
                                <span className="wx-metric__value">{decoded.weather.join(', ')}</span>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="wx-raw">
                          <div className="wx-raw__head">
                            <span className="wx-raw__label">METAR</span>
                            <span className="wx-raw__source" title="Weather provider for this airport">
                              {airport.sourceId === 'awc' ? 'Aviation Weather Center' : airport.source}
                              {decoded.observedAt ? ` · ${decoded.observedAt}` : ''}
                            </span>
                          </div>
                          <code className="wx-raw__text">{airport.metar}</code>
                          {airport.note && (
                            <p className="wx-note">
                              <Info size={12} /> {airport.note}
                            </p>
                          )}
                          {(airport.taf || airport.atis) && (
                            <div className="wx-details">
                              {airport.taf && (
                                <details>
                                  <summary>
                                    <ChevronDown size={13} /> TAF
                                  </summary>
                                  <code className="wx-raw__text wx-raw__text--small">{airport.taf}</code>
                                </details>
                              )}
                              {airport.atis && (
                                <details>
                                  <summary>
                                    <ChevronDown size={13} /> ATIS {airport.atisCode ? `INFO ${airport.atisCode}` : ''}
                                  </summary>
                                  <p className="wx-atis">{airport.atis}</p>
                                </details>
                              )}
                            </div>
                          )}
                        </div>
                      </>
                    )
                  )}
                  {!airport.available && airport.atis && (
                    <details className="wx-details wx-details--solo">
                      <summary>
                        <ChevronDown size={13} /> ATIS {airport.atisCode ? `INFO ${airport.atisCode}` : ''}
                      </summary>
                      <p className="wx-atis">{airport.atis}</p>
                    </details>
                  )}
                </article>
              );
            })}
          </div>

          <div className="atc-card">
            <div className="atc-card__head">
              <div>
                <div className="eyebrow eyebrow--plain">
                  <MapPin size={12} /> Network ATC
                </div>
                <h4>Who is online at your airports</h4>
              </div>
              <span className="atc-card__stamp mono">Live network feeds</span>
            </div>
            <NetworkBlock name="VATSIM" network={response.network.vatsim} icaos={atcIcaos} />
            <NetworkBlock name="IVAO" network={response.network.ivao} icaos={atcIcaos} />
            <p className="atc-foot">
              Controller positions and ATIS come from the public VATSIM and IVAO network feeds. Weather data is from{' '}
              {Array.from(new Set(response.airports.map((airport) => (airport.sourceId === 'awc' ? 'Aviation Weather Center' : airport.source)))).join(', ')}.
            </p>
          </div>
        </div>
      )}
    </section>
  );
}
