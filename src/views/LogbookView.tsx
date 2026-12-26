import { useId, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  Award,
  BookOpen,
  ChevronRight,
  Clock,
  CloudSun,
  Gauge,
  PlaneTakeoff,
  Search,
  ShieldCheck,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { CareerState, FlightLog, ViewId } from '../types';
import { getAirport } from '../data/airports';
import { getAirline } from '../data/airlines';
import { AIRCRAFT } from '../data/fleet';
import {
  clamp,
  formatDate,
  formatDuration,
  formatHours,
  formatMoney,
  formatSignedMoney,
  gradeClass,
  hoursFlownFor,
  logbookTotals,
} from '../lib/aviation';
import { landingAverage } from '../lib/career';
import { EmptyState, GradeBadge, Modal, PageHeader } from '../components/ui';

interface LogbookViewProps {
  career: CareerState;
  onNavigate: (view: ViewId) => void;
}

type BandFilter = 'all' | 'a' | 'b' | 'low';

// Group by grade letter so the buckets match the grade shown on each landing:
// A+/A/A- = 89+, B+/B/B- = 77-88, C+/C/C- = 65-76, D/F = below 65.
function bandOf(grade: string): 'a' | 'b' | 'c' | 'd' {
  const letter = grade.trim().charAt(0).toUpperCase();
  if (letter === 'A') return 'a';
  if (letter === 'B') return 'b';
  if (letter === 'C') return 'c';
  return 'd';
}

function matchesBand(log: FlightLog, filter: BandFilter): boolean {
  if (filter === 'all') return true;
  const band = bandOf(log.landing.grade);
  if (filter === 'a') return band === 'a';
  if (filter === 'b') return band === 'b';
  return band === 'c' || band === 'd';
}

export function LogbookView({ career, onNavigate }: LogbookViewProps) {
  const pilot = career.pilot;
  const logs = career.log;
  const [band, setBand] = useState<BandFilter>('all');
  const [query, setQuery] = useState('');
  const [selectedLog, setSelectedLog] = useState<FlightLog | null>(null);
  const [visibleCount, setVisibleCount] = useState(12);

  const avg = landingAverage(pilot);
  const totals = useMemo(() => logbookTotals(logs), [logs]);
  const bestLog = useMemo(() => {
    if (logs.length === 0) return null;
    return logs.reduce((best, log) => (log.landing.overall > best.landing.overall ? log : best), logs[0]);
  }, [logs]);
  const worstLog = useMemo(() => {
    if (logs.length === 0) return null;
    return logs.reduce((worst, log) => (log.landing.overall < worst.landing.overall ? log : worst), logs[0]);
  }, [logs]);
  const sectorEarnings = useMemo(
    () => career.ledger.filter((entry) => entry.type === 'flight').reduce((sum, entry) => sum + entry.amount, 0),
    [career.ledger],
  );

  const distribution = useMemo(() => {
    const buckets = { a: 0, b: 0, c: 0, d: 0 };
    for (const log of logs) buckets[bandOf(log.landing.grade)] += 1;
    return buckets;
  }, [logs]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return logs.filter((log) => {
      if (!matchesBand(log, band)) return false;
      if (!q) return true;
      const airline = getAirline(log.airlineId);
      const haystack = [
        log.flightNo,
        log.callsign,
        log.origin,
        log.destination,
        log.aircraftCode,
        airline?.name,
        airline?.iata || airline?.icao || '',
        log.landing.grade,
        log.landing.label,
        log.freeFlight ? 'free flight' : '',
        getAirport(log.origin)?.city,
        getAirport(log.destination)?.city,
      ]
        .filter(Boolean)
        .join(' ')
        .toLowerCase();
      return haystack.includes(q);
    });
  }, [logs, band, query]);

  const visible = filtered.slice(0, visibleCount);
  const trendLogs = useMemo(() => logs.slice(0, 12).reverse(), [logs]);

  if (logs.length === 0) {
    return (
      <>
        <PageHeader
          kicker="Logbook · PIREP history"
          title="Landing log"
          subtitle="Every sector you file is stored here with its landing grade, metric breakdown, weather snapshot and pay."
        />
        <div className="card">
          <EmptyState
            icon={BookOpen}
            tone="brand"
            title="No PIREPs yet"
            text={
              pilot.employerId
                ? 'Start a sector on the Flight Board, fly it in MSFS 2024, then file your landing report. Your grade and pay will appear here.'
                : 'Sign with an airline and fly your first sector. After you file a PIREP, every landing is graded and saved here.'
            }
            action={
              pilot.employerId ? (
                <button type="button" className="btn btn--primary" onClick={() => onNavigate('flights')}>
                  <PlaneTakeoff size={15} /> Open Flight board
                </button>
              ) : (
                <button type="button" className="btn btn--primary" onClick={() => onNavigate('training')}>
                  Open Academy <ArrowRight size={15} />
                </button>
              )
            }
          />
        </div>
      </>
    );
  }

  const averageTone = avg >= 85 ? 'excellent' : avg >= 77 ? 'good' : avg >= 65 ? 'fair' : 'poor';

  return (
    <>
      <PageHeader
        kicker={`Logbook · ${logs.length} PIREP${logs.length === 1 ? '' : 's'} on file`}
        title="Landing log"
        subtitle="Every arrival, graded. Open any row for the full metric breakdown, weather snapshot and pay statement."
        actions={
          pilot.employerId ? (
            <button type="button" className="btn btn--primary" onClick={() => onNavigate('flights')}>
              Open Flight board <ArrowRight size={15} />
            </button>
          ) : undefined
        }
      />

      <div className="logbook-stats">
        <div className="logbook-stat card">
          <span className="logbook-stat__icon"><Gauge size={18} /></span>
          <span className="logbook-stat__label">Landing average</span>
          <div className="logbook-stat__value-row">
            <strong className={`logbook-stat__value logbook-stat__value--${averageTone}`}>{avg.toFixed(1)}</strong>
            <span className="logbook-stat__of">/ 100</span>
          </div>
          <span className="logbook-stat__sub">{pilot.landingCount} landings graded</span>
        </div>
        <div className="logbook-stat card">
          <span className="logbook-stat__icon"><Award size={18} /></span>
          <span className="logbook-stat__label">Best landing</span>
          {bestLog && (
            <div className="logbook-stat__grade-row">
              <GradeBadge grade={bestLog.landing.grade} overall={bestLog.landing.overall} size="md" />
              <div>
                <strong className="logbook-stat__value">{bestLog.landing.overall}<small>/100</small></strong>
                <span className="logbook-stat__sub">{bestLog.origin} → {bestLog.destination} · {bestLog.landing.label}</span>
              </div>
            </div>
          )}
        </div>
        <div className="logbook-stat card">
          <span className="logbook-stat__icon"><Clock size={18} /></span>
          <span className="logbook-stat__label">Total flight hours</span>
          <strong className="logbook-stat__value">{formatHours(pilot.hours, 1)}</strong>
          <span className="logbook-stat__sub">
            {pilot.flights} career sectors · {logs.filter((log) => log.freeFlight === true).length} free flight
            {logs.filter((log) => log.freeFlight === true).length === 1 ? '' : 's'}
          </span>
        </div>
        <div className="logbook-stat card">
          <span className="logbook-stat__icon"><Wallet size={18} /></span>
          <span className="logbook-stat__label">Sector earnings</span>
          <strong className="logbook-stat__value">{formatMoney(sectorEarnings)}</strong>
          <span className="logbook-stat__sub">
            {worstLog ? `Lowest grade: ${worstLog.landing.grade} on ${worstLog.origin} → ${worstLog.destination}` : '—'}
          </span>
        </div>
      </div>

      <section className="card card--pad" style={{ marginBottom: 18 }}>
        <div className="section-head">
          <div>
            <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Pilot logbook totals</div>
            <h2 className="section-title" style={{ marginTop: 8 }}>Hours and experience</h2>
          </div>
          <span className="tag tag--outline">All sectors flown by you · pilot flying</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
          {[
            ['Total time', formatHours(totals.totalHours, 1)],
            ['Hours flown', formatHours(totals.flownHours, 1)],
            ['Scheduled hours', formatHours(totals.scheduledHours, 1)],
            ['PIC time', formatHours(totals.picHours, 1)],
            ['Day', formatHours(totals.dayHours, 1)],
            ['Night', formatHours(totals.nightHours, 1)],
            ['Crosswind landings', String(totals.crosswindLandings)],
            ['Instrument approaches', String(totals.instrumentApproaches)],
            ['Telemetry verified', String(totals.verifiedLandings)],
            ['Manual / unverified', String(totals.manualLandings)],
          ].map(([label, value]) => (
            <div key={label}>
              <span className="logbook-stat__label">{label}</span>
              <strong className="mono" style={{ display: 'block', fontSize: '1.15rem' }}>{value}</strong>
            </div>
          ))}
        </div>
      </section>

      <div className="logbook-charts">
        <section className="card card--pad logbook-chart">
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Performance</div>
              <h2 className="section-title" style={{ marginTop: 8 }}>Landing score trend</h2>
              <p className="section-head__sub">Your last {trendLogs.length} landing{trendLogs.length === 1 ? '' : 's'}, oldest to newest.</p>
            </div>
            <span className="tag tag--outline"><TrendingUp size={11} /> Average {avg.toFixed(1)}</span>
          </div>
          <ScoreTrend logs={trendLogs} />
        </section>

        <section className="card card--pad logbook-dist">
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Distribution</div>
              <h2 className="section-title" style={{ marginTop: 8 }}>Grade mix</h2>
            </div>
          </div>
          <div className="dist-list">
            {(
              [
                ['a', 'A grades', 'A+ to A- · 89+', 'excellent'],
                ['b', 'B grades', 'B+ to B- · 77–88', 'good'],
                ['c', 'C grades', 'C+ to C- · 65–76', 'fair'],
                ['d', 'D / F grades', 'Below 65', 'poor'],
              ] as const
            ).map(([key, label, range, tone]) => {
              const count = distribution[key];
              const pct = logs.length > 0 ? Math.round((count / logs.length) * 100) : 0;
              return (
                <div className="dist-row" key={key}>
                  <div className="dist-row__head">
                    <span className={`dist-row__dot dist-row__dot--${tone}`} />
                    <strong>{label}</strong>
                    <small className="mono">{range}</small>
                    <span className="dist-row__count mono">{count} · {pct}%</span>
                  </div>
                  <div className="dist-row__bar">
                    <i className={`dist-row__fill dist-row__fill--${tone}`} style={{ width: `${pct}%` }} />
                  </div>
                </div>
              );
            })}
          </div>
          <div className="dist-foot">
            <div>
              <span>Landing bonus rate</span>
              <strong>15% at 90+ · 8% at 80+ · 3% at 70+</strong>
            </div>
            <div>
              <span>Review fee</span>
              <strong>Below 60 costs {formatMoney(2000)}</strong>
            </div>
          </div>
        </section>
      </div>

      <section className="card logbook-table-card">
        <div className="logbook-toolbar">
          <div className="logbook-toolbar__title">
            <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> PIREP history</div>
            <h2 className="section-title" style={{ marginTop: 8 }}>All landings</h2>
          </div>
          <div className="logbook-toolbar__controls">
            <div className="logbook-search">
              <Search size={15} aria-hidden="true" />
              <input
                className="input"
                type="search"
                placeholder="Search flight, route, airline or grade…"
                aria-label="Search landings"
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisibleCount(12);
                }}
              />
            </div>
            <div className="seg seg--sm" role="group" aria-label="Filter by grade">
              {(
                [
                  ['all', 'All'],
                  ['a', 'A grades'],
                  ['b', 'B grades'],
                  ['low', 'C & below'],
                ] as [BandFilter, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`seg__btn ${band === value ? 'seg__btn--active' : ''}`}
                  aria-pressed={band === value}
                  onClick={() => {
                    setBand(value);
                    setVisibleCount(12);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filtered.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state__icon"><Search size={22} /></span>
            <h3>No landings match</h3>
            <p>Try another grade filter or clear the search.</p>
            <div className="empty-state__action">
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => {
                  setBand('all');
                  setQuery('');
                }}
              >
                Clear filters
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="table-scroll">
              <table className="log-table">
                <thead>
                  <tr>
                    <th>Date (UTC)</th>
                    <th>Flight</th>
                    <th>Route</th>
                    <th>Aircraft</th>
                    <th>Hours flown / sched</th>
                    <th>FPM</th>
                    <th>Speed</th>
                    <th>Center</th>
                    <th>Roll</th>
                    <th>Grade</th>
                    <th>Pay</th>
                    <th><span className="sr-only">Details</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((log) => {
                    const airline = getAirline(log.airlineId);
                    const tone = gradeClass(log.landing.overall);
                    return (
                      <tr key={log.id} onClick={() => setSelectedLog(log)}>
                        <td data-label="Date" className="mono log-table__date">{formatDate(log.date)}</td>
                        <td data-label="Flight">
                          <strong>{log.flightNo}</strong>
                          <small>
                            {airline?.iata || airline?.icao || ''} · {log.cargo ? 'Cargo' : 'Passenger'}
                            {log.freeFlight ? ' · Free flight' : ''}
                            {log.telemetry?.verified ? ' · Telemetry verified' : log.unverified ? ' · Unverified' : ''}
                          </small>
                        </td>
                        <td data-label="Route">
                          <strong>{log.origin} → {log.destination}</strong>
                          <small>{getAirport(log.origin)?.city} to {getAirport(log.destination)?.city}</small>
                        </td>
                        <td data-label="Aircraft" className="mono">{log.aircraftCode}</td>
                        <td data-label="Hours">
                          <strong className="mono">{formatHours(hoursFlownFor(log), 1)}</strong>
                          <small className="mono">of {formatHours(log.blockMinutes / 60, 1)} scheduled</small>
                        </td>
                        <td data-label="FPM" className="mono">{Math.round(log.metrics.fpm)}</td>
                        <td data-label="Speed" className="mono">{log.metrics.speed} kt</td>
                        <td data-label="Center" className="mono">{log.metrics.centerlineFt.toFixed(1)} ft</td>
                        <td data-label="Roll" className="mono">{Math.round(log.metrics.rollFt).toLocaleString('en-US')} ft</td>
                        <td data-label="Grade">
                          <span className={`log-grade log-grade--${tone}`}>
                            <GradeBadge grade={log.landing.grade} overall={log.landing.overall} size="sm" />
                            <span className="mono">{log.landing.overall}</span>
                          </span>
                        </td>
                        <td data-label="Pay" className="mono log-table__pay">{log.freeFlight ? '—' : formatMoney(log.pay.total)}</td>
                        <td className="log-table__chevron">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={`View landing report for ${log.flightNo} from ${log.origin} to ${log.destination}`}
                            onClick={(event) => {
                              event.stopPropagation();
                              setSelectedLog(log);
                            }}
                          >
                            <ChevronRight size={17} />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filtered.length > visibleCount && (
              <div className="logbook-more">
                <button type="button" className="btn btn--outline" onClick={() => setVisibleCount((value) => value + 12)}>
                  Show more landings ({filtered.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        kicker={selectedLog ? `Landing report · ${formatDate(selectedLog.date, true)}` : 'Landing report'}
        title={selectedLog ? `${selectedLog.origin} → ${selectedLog.destination}` : ''}
        size="lg"
        footer={
          <button type="button" className="btn btn--primary" onClick={() => setSelectedLog(null)}>
            Close report
          </button>
        }
      >
        {selectedLog && <LandingDetail log={selectedLog} />}
      </Modal>
    </>
  );
}

function ScoreTrend({ logs }: { logs: FlightLog[] }) {
  const gradientId = useId().replace(/[^a-zA-Z0-9_-]/g, '');
  const width = 720;
  const height = 224;
  const pad = { top: 18, right: 18, bottom: 34, left: 36 };
  const plotW = width - pad.left - pad.right;
  const plotH = height - pad.top - pad.bottom;
  const minScore = 40;
  const maxScore = 100;
  const xFor = (index: number) => {
    if (logs.length <= 1) return pad.left + plotW / 2;
    return pad.left + (index / (logs.length - 1)) * plotW;
  };
  const yFor = (score: number) => pad.top + ((maxScore - clamp(score, minScore, maxScore)) / (maxScore - minScore)) * plotH;
  const points = logs.map((log, index) => ({ x: xFor(index), y: yFor(log.landing.overall), log }));
  const linePath = points.map((point, index) => `${index === 0 ? 'M' : 'L'} ${point.x.toFixed(1)} ${point.y.toFixed(1)}`).join(' ');
  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${pad.top + plotH} L ${points[0].x.toFixed(1)} ${pad.top + plotH} Z`
      : '';
  const ticks = [100, 85, 70, 55, 40];
  const labelEvery = logs.length > 8 ? 2 : 1;

  return (
    <div className="trend">
      <svg viewBox={`0 0 ${width} ${height}`} role="img" aria-label={`Landing scores chart. ${logs.map((log) => `${log.origin} to ${log.destination}: ${log.landing.overall}`).join('. ')}`}>
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#ff5a36" stopOpacity="0.26" />
            <stop offset="100%" stopColor="#ff5a36" stopOpacity="0.02" />
          </linearGradient>
        </defs>
        {ticks.map((tick) => (
          <g key={tick}>
            <line
              x1={pad.left}
              x2={width - pad.right}
              y1={yFor(tick)}
              y2={yFor(tick)}
              stroke="rgba(12,26,37,0.09)"
              strokeDasharray={tick === 85 || tick === 70 ? '4 4' : undefined}
            />
            <text x={pad.left - 9} y={yFor(tick) + 4} textAnchor="end" className="trend__axis">
              {tick}
            </text>
          </g>
        ))}
        {points.length > 0 && <path d={areaPath} fill={`url(#${gradientId})`} />}
        {points.length > 1 && <path d={linePath} fill="none" stroke="#ff5a36" strokeWidth="2.6" strokeLinejoin="round" strokeLinecap="round" />}
        {points.map((point, index) => {
          const tone = gradeClass(point.log.landing.overall);
          const showLabel = index % labelEvery === 0 || index === points.length - 1;
          return (
            <g key={point.log.id}>
              <circle cx={point.x} cy={point.y} r="10" fill="transparent">
                <title>{`${point.log.origin} → ${point.log.destination}: ${point.log.landing.overall} (${point.log.landing.grade})`}</title>
              </circle>
              <circle cx={point.x} cy={point.y} r="5.2" className={`trend__dot trend__dot--${tone}`} />
              <text x={point.x} y={point.y - 12} textAnchor="middle" className="trend__value">
                {point.log.landing.overall}
              </text>
              {showLabel && (
                <text x={point.x} y={height - 12} textAnchor="middle" className="trend__axis">
                  {formatShortChartDate(point.log.date)}
                </text>
              )}
            </g>
          );
        })}
      </svg>
    </div>
  );
}

function formatShortChartDate(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '';
  return date.toLocaleDateString('en-GB', { day: '2-digit', month: 'short', timeZone: 'UTC' });
}

function LandingDetail({ log }: { log: FlightLog }) {
  const airline = getAirline(log.airlineId);
  const aircraft = AIRCRAFT[log.aircraftCode];
  const bonusPct = Math.round(log.pay.landingBonusRate * 100);
  const origin = getAirport(log.origin);
  const destination = getAirport(log.destination);
  const realism = log.realism ?? log.telemetry?.realism ?? null;
  const airportLabel = `${origin?.name ?? log.origin} (${log.origin}) → ${destination?.name ?? log.destination} (${log.destination})`;

  return (
    <div className="landing-detail">
      <div className={`landing-detail__hero landing-detail__hero--${gradeClass(log.landing.overall)}`}>
        <GradeBadge grade={log.landing.grade} overall={log.landing.overall} size="lg" />
        <div>
          <span className="eyebrow eyebrow--plain">Overall landing score</span>
          <h3>{log.landing.label} · {log.landing.overall}/100</h3>
          <p>{log.landing.summary}</p>
        </div>
      </div>

      <div className="landing-detail__meta">
        <div><span>Flight</span><strong>{airline?.name ?? '—'} {log.flightNo}</strong><small className="mono">{log.callsign}</small></div>
        <div><span>Aircraft</span><strong>{aircraft?.name ?? log.aircraftCode}</strong><small className="mono">{log.aircraftCode} · Vref {log.metrics.vref} kt</small></div>
        <div><span>Route</span><strong>{log.origin} → {log.destination}</strong><small>{formatDuration(log.blockMinutes)} · {log.distanceNm.toLocaleString('en-US')} nm</small></div>
        <div><span>Date</span><strong>{formatDate(log.date)}</strong><small className="mono">{new Date(log.date).toISOString().slice(11, 16)}z</small></div>
        {log.plannedDepartureLocal && (
          <div>
            <span>Planned departure</span>
            <strong className="mono">{log.plannedDepartureLocal} local</strong>
            <small>{log.plannedDate ?? ''}</small>
          </div>
        )}
        {log.tailNumber && <div><span>Tail number</span><strong className="mono">{log.tailNumber}</strong><small>{airline?.name ?? ''}</small></div>}
        {log.landingContext?.runwayIdent && <div><span>Landing runway</span><strong className="mono">{log.landingContext.runwayIdent}</strong><small>{log.landingContext.flightCategory ?? '—'}</small></div>}
        {log.landingContext?.wind && log.landingContext.wind.speedKt !== null && (
          <div>
            <span>Arrival wind</span>
            <strong className="mono">{log.landingContext.wind.direction !== null ? `${String(log.landingContext.wind.direction).padStart(3, '0')}° ` : ''}{log.landingContext.wind.speedKt} kt{log.landingContext.wind.gustKt ? ` G ${log.landingContext.wind.gustKt}` : ''}</strong>
            <small>Headwind {log.landingContext.headwindKt} kt · crosswind {log.landingContext.crosswindKt} kt</small>
          </div>
        )}
        {log.comfort && <div><span>Cabin comfort</span><strong>{log.comfort.score}/100 · {log.comfort.label}</strong><small>{log.comfort.notes[0]}</small></div>}
        <div>
          <span>Hours flown / scheduled</span>
          <strong className="mono">{formatHours(hoursFlownFor(log), 1)} / {formatHours(log.blockMinutes / 60, 1)}</strong>
          <small>
            {log.flightTimes
              ? `${formatDuration(Math.round(log.flightTimes.airborneMinutes ?? 0))} airborne · ${formatDuration(Math.round(log.flightTimes.blockMinutes))} gate to gate`
              : 'Flown time was not recorded on this legacy PIREP'}
          </small>
        </div>
        {log.approachType && <div><span>Approach</span><strong>{log.approachType}</strong><small>{log.landingContext?.flightCategory ?? 'Weather category not saved'}</small></div>}
        {realism && <div><span>Realism</span><strong>{realism.score}/100 · {realism.label}</strong><small>Lights, taxi speed &amp; gear</small></div>}
      </div>
      <p className="landing-detail__route">{airportLabel}</p>

      <div className="landing-detail__grid">
        <div>
          <h4 className="landing-detail__heading">Metric breakdown</h4>
          <div className="detail-scores">
            {log.landing.subscores.map((subscore) => (
              <div className="detail-score" key={subscore.key}>
                <div className="detail-score__head">
                  <div>
                    <strong>{subscore.label}</strong>
                    <span className="mono">{subscore.inputLabel}</span>
                  </div>
                  <div className="detail-score__value">
                    <strong className="mono">{subscore.score}</strong>
                    <small>weight {subscore.weight}%</small>
                  </div>
                </div>
                <div className="detail-score__bar">
                  <i
                    className={subscore.score >= 85 ? 'is-good' : subscore.score >= 65 ? 'is-fair' : 'is-poor'}
                    style={{ width: `${subscore.score}%` }}
                  />
                </div>
                <p>{subscore.note}</p>
              </div>
            ))}
            {log.landing.bouncePenalty > 0 && (
              <div className="callout callout--warn">
                <Gauge size={15} />
                <span>
                  <strong>Bounce penalty -{log.landing.bouncePenalty}.</strong> {log.metrics.bounces} bounce
                  {log.metrics.bounces === 1 ? '' : 's'} after touchdown (8 points each, maximum 30).
                </span>
              </div>
            )}
            {(log.landing.timeAccelPenalty ?? 0) > 0 && (
              <div className="callout callout--warn">
                <Gauge size={15} />
                <span>
                  <strong>Time acceleration penalty -{log.landing.timeAccelPenalty}.</strong> Peak simulator rate{' '}
                  {log.landing.timeAccelMaxRate ?? log.telemetry?.maxSimRate ?? 'above 1'}×. The flight is still verified and counts
                  toward your landing average and hours.
                </span>
              </div>
            )}
          </div>
        </div>

        <div>
          <h4 className="landing-detail__heading">Sector record</h4>
          <div className="landing-detail__panel">
            {log.freeFlight ? (
              <div className="callout callout--warn">
                <AlertTriangle size={15} />
                <span>
                  Free flight: this sector counts toward total flight time and the logbook only. It did not add pay, XP,
                  landing average, airline seniority, rank progress or offers from other airlines.
                </span>
              </div>
            ) : (
              <dl className="pay-rows pay-rows--compact">
                <div><dt>Base sector pay</dt><dd className="mono">{formatMoney(log.pay.basePay)}</dd></div>
                <div>
                  <dt>
                    Landing bonus{' '}
                    <span className="pay-rows__rate">
                      {log.unverified ? 'not paid (unverified)' : bonusPct > 0 ? `${bonusPct}%` : 'none'}
                    </span>
                  </dt>
                  <dd className={`mono ${log.pay.landingBonus > 0 ? 'text-good' : ''}`}>{formatSignedMoney(log.pay.landingBonus)}</dd>
                </div>
                {log.pay.reviewFee > 0 && (
                  <div className="pay-rows__fee"><dt>Landing review fee</dt><dd className="mono text-bad">-{formatMoney(log.pay.reviewFee)}</dd></div>
                )}
                {(log.perDiem ?? 0) > 0 && <div><dt>Trip per diem</dt><dd className="mono text-good">+{formatMoney(log.perDiem ?? 0)}</dd></div>}
                {(log.payloadBonus ?? 0) > 0 && <div><dt>Payload bonus</dt><dd className="mono text-good">+{formatMoney(log.payloadBonus ?? 0)}</dd></div>}
                <div className="pay-rows__total"><dt>Total pay</dt><dd className="mono">{formatMoney(log.pay.total + (log.perDiem ?? 0) + (log.payloadBonus ?? 0))}</dd></div>
              </dl>
            )}
            <div className="landing-detail__chips">
              {log.freeFlight ? (
                <span className="tag tag--brand">Free flight</span>
              ) : (
                <span className="tag tag--brand">+{log.xpEarned.toLocaleString('en-US')} XP</span>
              )}
              <span className="tag tag--neutral">{log.cargo ? 'Cargo' : 'Passenger'}</span>
              {log.telemetry?.verified && <span className="tag tag--good"><ShieldCheck size={11} /> Telemetry verified</span>}
              {log.unverified && <span className="tag tag--bad"><AlertTriangle size={11} /> Unverified</span>}
              {log.simbriefUsed && <span className="tag tag--good">SimBrief OFP used</span>}
              {log.weatherSource && <span className="tag tag--neutral"><CloudSun size={11} /> {log.weatherSource}</span>}
            </div>
            {log.unverified && (
              <div className="callout callout--warn" style={{ marginTop: 12 }}>
                <AlertTriangle size={15} />
                <span>
                  {log.freeFlight
                    ? 'Unverified PIREP: no MSFS telemetry. This landing is excluded from your landing average and rank landing requirement. The flight hours still count toward your total time.'
                    : 'Unverified PIREP: no landing bonus was paid, and this landing is excluded from your landing average and rank landing requirement.'}
                </span>
              </div>
            )}
            {log.diversion && (
              <div className="callout callout--warn" style={{ marginTop: 12 }}>
                <AlertTriangle size={15} />
                <span>Diversion to {log.diversion.alternateIata} from {log.diversion.originalDestination}. Pay is 80% of sector pay.</span>
              </div>
            )}
            {(log.landing?.windPenalty ?? 0) > 0 && (
              <div className="callout callout--warn" style={{ marginTop: 12 }}>
                <CloudSun size={15} />
                <span>Wind penalty -{log.landing.windPenalty}: {log.landing.windSummary}</span>
              </div>
            )}
            {(log.landing?.stabilityPenalty ?? 0) > 0 && (
              <div className="callout callout--warn" style={{ marginTop: 12 }}>
                <AlertTriangle size={15} />
                <span>Unstable approach penalty -{log.landing.stabilityPenalty}: {log.landing.stabilitySummary}</span>
              </div>
            )}
            {realism && (
              <div className="log-realism">
                <div className="log-realism__head">
                  <span className="eyebrow eyebrow--plain">Realism report</span>
                  <strong>{realism.score}/100 · {realism.label}</strong>
                </div>
                {realism.checks.length > 0 ? (
                  <ul className="log-realism__list">
                    {realism.checks.map((check) => (
                      <li key={check.id}>
                        <span>{check.label}</span>
                        <strong className="mono">{check.score}%</strong>
                        <small>{check.flaggedSeconds > 0 ? `${check.flaggedSeconds}s flagged` : 'Clean'}</small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="landing-detail__empty">No realism checks were applicable on this sector.</p>
                )}
              </div>
            )}
            {log.conditions && (
              <div className="landing-detail__conditions">
                <CloudSun size={14} />
                <span>{log.conditions}</span>
              </div>
            )}
            {log.remarks && (
              <div className="debrief-remarks debrief-remarks--compact">
                <span className="eyebrow eyebrow--plain">Pilot remarks</span>
                <p>“{log.remarks}”</p>
              </div>
            )}
            {!log.remarks && (
              <p className="landing-detail__empty">No pilot remarks were added to this PIREP.</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default LogbookView;
