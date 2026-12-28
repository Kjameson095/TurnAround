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
  formatShortDate,
  formatSignedMoney,
  gradeClass,
  hoursFlownFor,
  logbookTotals,
} from '../lib/aviation';
import { formatNumberAuto } from '../lib/locale';
import { t } from '../lib/i18n';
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
        log.freeFlight ? t('logbook.freeFlight') : '',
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
  const freeFlightCount = logs.filter((log) => log.freeFlight === true).length;

  if (logs.length === 0) {
    return (
      <>
        <PageHeader
          kicker={t('logbook.kickerEmpty')}
          title={t('logbook.title')}
          subtitle={t('logbook.subtitleEmpty')}
        />
        <div className="card">
          <EmptyState
            icon={BookOpen}
            tone="brand"
            title={t('logbook.emptyTitle')}
            text={pilot.employerId ? t('logbook.emptyTextEmployed') : t('logbook.emptyTextNoEmployer')}
            action={
              pilot.employerId ? (
                <button type="button" className="btn btn--primary" onClick={() => onNavigate('flights')}>
                  <PlaneTakeoff size={15} /> {t('logbook.openFlightBoard')}
                </button>
              ) : (
                <button type="button" className="btn btn--primary" onClick={() => onNavigate('training')}>
                  {t('logbook.openAcademy')} <ArrowRight size={15} />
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
        kicker={
          logs.length === 1
            ? t('logbook.kickerOne')
            : t('logbook.kickerMany', { count: formatNumberAuto(logs.length) })
        }
        title={t('logbook.title')}
        subtitle={t('logbook.subtitle')}
        actions={
          pilot.employerId ? (
            <button type="button" className="btn btn--primary" onClick={() => onNavigate('flights')}>
              {t('logbook.openFlightBoard')} <ArrowRight size={15} />
            </button>
          ) : undefined
        }
      />

      <div className="logbook-stats">
        <div className="logbook-stat card">
          <span className="logbook-stat__icon"><Gauge size={18} /></span>
          <span className="logbook-stat__label">{t('logbook.statAverage')}</span>
          <div className="logbook-stat__value-row">
            <strong className={`logbook-stat__value logbook-stat__value--${averageTone}`}>{avg.toFixed(1)}</strong>
            <span className="logbook-stat__of">/ 100</span>
          </div>
          <span className="logbook-stat__sub">{t('logbook.landingsGraded', { count: formatNumberAuto(pilot.landingCount) })}</span>
        </div>
        <div className="logbook-stat card">
          <span className="logbook-stat__icon"><Award size={18} /></span>
          <span className="logbook-stat__label">{t('logbook.statBest')}</span>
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
          <span className="logbook-stat__label">{t('logbook.statHours')}</span>
          <strong className="logbook-stat__value">{formatHours(pilot.hours, 1)}</strong>
          <span className="logbook-stat__sub">
            {t(freeFlightCount === 1 ? 'logbook.careerSectorsOne' : 'logbook.careerSectorsMany', {
              sectors: formatNumberAuto(pilot.flights),
              free: formatNumberAuto(freeFlightCount),
            })}
          </span>
        </div>
        <div className="logbook-stat card">
          <span className="logbook-stat__icon"><Wallet size={18} /></span>
          <span className="logbook-stat__label">{t('logbook.statEarnings')}</span>
          <strong className="logbook-stat__value">{formatMoney(sectorEarnings)}</strong>
          <span className="logbook-stat__sub">
            {worstLog
              ? t('logbook.lowestGrade', {
                  grade: worstLog.landing.grade,
                  origin: worstLog.origin,
                  destination: worstLog.destination,
                })
              : '—'}
          </span>
        </div>
      </div>

      <section className="card card--pad" style={{ marginBottom: 18 }}>
        <div className="section-head">
          <div>
            <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('logbook.totalsEyebrow')}</div>
            <h2 className="section-title" style={{ marginTop: 8 }}>{t('logbook.totalsTitle')}</h2>
          </div>
          <span className="tag tag--outline">{t('logbook.totalsTag')}</span>
        </div>
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 12 }}>
          {[
            [t('logbook.totalTime'), formatHours(totals.totalHours, 1)],
            [t('logbook.hoursFlown'), formatHours(totals.flownHours, 1)],
            [t('logbook.scheduledHours'), formatHours(totals.scheduledHours, 1)],
            [t('logbook.picTime'), formatHours(totals.picHours, 1)],
            [t('logbook.day'), formatHours(totals.dayHours, 1)],
            [t('logbook.night'), formatHours(totals.nightHours, 1)],
            [t('logbook.crosswindLandings'), formatNumberAuto(totals.crosswindLandings)],
            [t('logbook.instrumentApproaches'), formatNumberAuto(totals.instrumentApproaches)],
            [t('logbook.telemetryVerified'), formatNumberAuto(totals.verifiedLandings)],
            [t('logbook.manualUnverified'), formatNumberAuto(totals.manualLandings)],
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
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('logbook.performance')}</div>
              <h2 className="section-title" style={{ marginTop: 8 }}>{t('logbook.trendTitle')}</h2>
              <p className="section-head__sub">
                {trendLogs.length === 1
                  ? t('logbook.trendSubOne')
                  : t('logbook.trendSubMany', { count: formatNumberAuto(trendLogs.length) })}
              </p>
            </div>
            <span className="tag tag--outline"><TrendingUp size={11} /> {t('logbook.average', { value: formatNumberAuto(avg, 1) })}</span>
          </div>
          <ScoreTrend logs={trendLogs} />
        </section>

        <section className="card card--pad logbook-dist">
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('logbook.distribution')}</div>
              <h2 className="section-title" style={{ marginTop: 8 }}>{t('logbook.gradeMix')}</h2>
            </div>
          </div>
          <div className="dist-list">
            {(
              [
                ['a', t('logbook.gradeA'), t('logbook.gradeARange'), 'excellent'],
                ['b', t('logbook.gradeB'), t('logbook.gradeBRange'), 'good'],
                ['c', t('logbook.gradeC'), t('logbook.gradeCRange'), 'fair'],
                ['d', t('logbook.gradeD'), t('logbook.gradeDRange'), 'poor'],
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
              <span>{t('logbook.landingBonusRate')}</span>
              <strong>{t('logbook.landingBonusRule')}</strong>
            </div>
            <div>
              <span>{t('logbook.reviewFee')}</span>
              <strong>{t('logbook.reviewFeeRule', { amount: formatMoney(2000) })}</strong>
            </div>
          </div>
        </section>
      </div>

      <section className="card logbook-table-card">
        <div className="logbook-toolbar">
          <div className="logbook-toolbar__title">
            <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('logbook.pirepHistory')}</div>
            <h2 className="section-title" style={{ marginTop: 8 }}>{t('logbook.allLandings')}</h2>
          </div>
          <div className="logbook-toolbar__controls">
            <div className="logbook-search">
              <Search size={15} aria-hidden="true" />
              <input
                className="input"
                type="search"
                placeholder={t('logbook.searchPlaceholder')}
                aria-label={t('logbook.searchAria')}
                value={query}
                onChange={(event) => {
                  setQuery(event.target.value);
                  setVisibleCount(12);
                }}
              />
            </div>
            <div className="seg seg--sm" role="group" aria-label={t('logbook.filterAria')}>
              {(
                [
                  ['all', t('logbook.filterAll')],
                  ['a', t('logbook.gradeA')],
                  ['b', t('logbook.gradeB')],
                  ['low', t('logbook.filterLow')],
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
            <h3>{t('logbook.noMatchTitle')}</h3>
            <p>{t('logbook.noMatchText')}</p>
            <div className="empty-state__action">
              <button
                type="button"
                className="btn btn--outline btn--sm"
                onClick={() => {
                  setBand('all');
                  setQuery('');
                }}
              >
                {t('logbook.clearFilters')}
              </button>
            </div>
          </div>
        ) : (
          <>
            <div className="table-scroll">
              <table className="log-table">
                <thead>
                  <tr>
                    <th>{t('logbook.colDate')}</th>
                    <th>{t('logbook.colFlight')}</th>
                    <th>{t('logbook.colRoute')}</th>
                    <th>{t('logbook.colAircraft')}</th>
                    <th>{t('logbook.colHours')}</th>
                    <th>{t('logbook.colFpm')}</th>
                    <th>{t('logbook.colSpeed')}</th>
                    <th>{t('logbook.colCenter')}</th>
                    <th>{t('logbook.colRoll')}</th>
                    <th>{t('logbook.colGrade')}</th>
                    <th>{t('logbook.colPay')}</th>
                    <th><span className="sr-only">{t('logbook.colDetails')}</span></th>
                  </tr>
                </thead>
                <tbody>
                  {visible.map((log) => {
                    const airline = getAirline(log.airlineId);
                    const tone = gradeClass(log.landing.overall);
                    return (
                      <tr key={log.id} onClick={() => setSelectedLog(log)}>
                        <td data-label={t('logbook.dateLabel')} className="mono log-table__date">{formatDate(log.date)}</td>
                        <td data-label={t('logbook.colFlight')}>
                          <strong>{log.flightNo}</strong>
                          <small>
                            {airline?.iata || airline?.icao || ''} · {log.cargo ? t('logbook.cargo') : t('logbook.passenger')}
                            {log.freeFlight ? ` · ${t('logbook.freeFlight')}` : ''}
                            {log.telemetry?.verified
                              ? ` · ${t('logbook.telemetryVerified')}`
                              : log.unverified
                                ? ` · ${t('logbook.unverified')}`
                                : ''}
                          </small>
                        </td>
                        <td data-label={t('logbook.colRoute')}>
                          <strong>{log.origin} → {log.destination}</strong>
                          <small>
                            {t('logbook.cityPair', {
                              origin: getAirport(log.origin)?.city ?? log.origin,
                              destination: getAirport(log.destination)?.city ?? log.destination,
                            })}
                          </small>
                        </td>
                        <td data-label={t('logbook.colAircraft')} className="mono">{log.aircraftCode}</td>
                        <td data-label={t('logbook.hoursLabel')}>
                          <strong className="mono">{formatHours(hoursFlownFor(log), 1)}</strong>
                          <small className="mono">{t('logbook.scheduledOf', { hours: formatHours(log.blockMinutes / 60, 1) })}</small>
                        </td>
                        <td data-label={t('logbook.colFpm')} className="mono">{Math.round(log.metrics.fpm)}</td>
                        <td data-label={t('logbook.colSpeed')} className="mono">{log.metrics.speed} kt</td>
                        <td data-label={t('logbook.colCenter')} className="mono">{log.metrics.centerlineFt.toFixed(1)} ft</td>
                        <td data-label={t('logbook.colRoll')} className="mono">{formatNumberAuto(Math.round(log.metrics.rollFt))} ft</td>
                        <td data-label={t('logbook.colGrade')}>
                          <span className={`log-grade log-grade--${tone}`}>
                            <GradeBadge grade={log.landing.grade} overall={log.landing.overall} size="sm" />
                            <span className="mono">{log.landing.overall}</span>
                          </span>
                        </td>
                        <td data-label={t('logbook.colPay')} className="mono log-table__pay">{log.freeFlight ? '—' : formatMoney(log.pay.total)}</td>
                        <td className="log-table__chevron">
                          <button
                            type="button"
                            className="icon-btn"
                            aria-label={t('logbook.viewReportAria', {
                              flightNo: log.flightNo,
                              origin: log.origin,
                              destination: log.destination,
                            })}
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
                  {t('logbook.showMore', { remaining: formatNumberAuto(filtered.length - visibleCount) })}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <Modal
        open={Boolean(selectedLog)}
        onClose={() => setSelectedLog(null)}
        kicker={
          selectedLog
            ? t('logbook.reportKicker', { date: formatDate(selectedLog.date, true) })
            : t('logbook.reportKickerPlain')
        }
        title={selectedLog ? `${selectedLog.origin} → ${selectedLog.destination}` : ''}
        size="lg"
        footer={
          <button type="button" className="btn btn--primary" onClick={() => setSelectedLog(null)}>
            {t('logbook.closeReport')}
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
      <svg
        viewBox={`0 0 ${width} ${height}`}
        role="img"
        aria-label={t('logbook.trendAria', {
          points: logs
            .map((log) =>
              t('logbook.chartPoint', {
                origin: log.origin,
                destination: log.destination,
                score: log.landing.overall,
              }),
            )
            .join('. '),
        })}
      >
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
  return formatShortDate(iso);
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
          <span className="eyebrow eyebrow--plain">{t('logbook.overallScore')}</span>
          <h3>{log.landing.label} · {log.landing.overall}/100</h3>
          <p>{log.landing.summary}</p>
        </div>
      </div>

      <div className="landing-detail__meta">
        <div><span>{t('logbook.colFlight')}</span><strong>{airline?.name ?? '—'} {log.flightNo}</strong><small className="mono">{log.callsign}</small></div>
        <div><span>{t('logbook.colAircraft')}</span><strong>{aircraft?.name ?? log.aircraftCode}</strong><small className="mono">{log.aircraftCode} · Vref {log.metrics.vref} kt</small></div>
        <div><span>{t('logbook.colRoute')}</span><strong>{log.origin} → {log.destination}</strong><small>{formatDuration(log.blockMinutes)} · {formatNumberAuto(log.distanceNm)} nm</small></div>
        <div><span>{t('logbook.dateLabel')}</span><strong>{formatDate(log.date)}</strong><small className="mono">{new Date(log.date).toISOString().slice(11, 16)}z</small></div>
        {log.plannedDepartureLocal && (
          <div>
            <span>{t('logbook.plannedDeparture')}</span>
            <strong className="mono">{t('logbook.localTime', { time: log.plannedDepartureLocal })}</strong>
            <small>{log.plannedDate ?? ''}</small>
          </div>
        )}
        {log.tailNumber && <div><span>{t('logbook.tailNumber')}</span><strong className="mono">{log.tailNumber}</strong><small>{airline?.name ?? ''}</small></div>}
        {log.landingContext?.runwayIdent && <div><span>{t('logbook.landingRunway')}</span><strong className="mono">{log.landingContext.runwayIdent}</strong><small>{log.landingContext.flightCategory ?? '—'}</small></div>}
        {log.landingContext?.wind && log.landingContext.wind.speedKt !== null && (
          <div>
            <span>{t('logbook.arrivalWind')}</span>
            <strong className="mono">{log.landingContext.wind.direction !== null ? `${String(log.landingContext.wind.direction).padStart(3, '0')}° ` : ''}{log.landingContext.wind.speedKt} kt{log.landingContext.wind.gustKt ? ` G ${log.landingContext.wind.gustKt}` : ''}</strong>
            <small>
              {t('logbook.windDetail', {
                headwind: formatNumberAuto(log.landingContext.headwindKt),
                crosswind: formatNumberAuto(log.landingContext.crosswindKt),
              })}
            </small>
          </div>
        )}
        {log.comfort && <div><span>{t('logbook.cabinComfort')}</span><strong>{log.comfort.score}/100 · {log.comfort.label}</strong><small>{log.comfort.notes[0]}</small></div>}
        <div>
          <span>{t('logbook.hoursFlownScheduled')}</span>
          <strong className="mono">{formatHours(hoursFlownFor(log), 1)} / {formatHours(log.blockMinutes / 60, 1)}</strong>
          <small>
            {log.flightTimes
              ? t('logbook.flightTimes', {
                  airborne: formatDuration(Math.round(log.flightTimes.airborneMinutes ?? 0)),
                  total: formatDuration(Math.round(log.flightTimes.blockMinutes)),
                })
              : t('logbook.legacyPirep')}
          </small>
        </div>
        {log.approachType && <div><span>{t('logbook.approach')}</span><strong>{log.approachType}</strong><small>{log.landingContext?.flightCategory ?? t('logbook.weatherCategoryNotSaved')}</small></div>}
        {realism && <div><span>{t('logbook.realism')}</span><strong>{realism.score}/100 · {realism.label}</strong><small>{t('logbook.realismSub')}</small></div>}
      </div>
      <p className="landing-detail__route">{airportLabel}</p>

      <div className="landing-detail__grid">
        <div>
          <h4 className="landing-detail__heading">{t('logbook.metricBreakdown')}</h4>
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
                    <small>{t('logbook.weight', { weight: formatNumberAuto(subscore.weight) })}</small>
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
                  <strong>{t('logbook.bouncePenalty', { points: formatNumberAuto(log.landing.bouncePenalty) })}</strong>{' '}
                  {t(log.metrics.bounces === 1 ? 'logbook.bounceDetailOne' : 'logbook.bounceDetailMany', {
                    count: formatNumberAuto(log.metrics.bounces),
                  })}
                </span>
              </div>
            )}
            {(log.landing.timeAccelPenalty ?? 0) > 0 && (
              <div className="callout callout--warn">
                <Gauge size={15} />
                <span>
                  <strong>{t('logbook.timeAccelPenalty', { points: formatNumberAuto(log.landing.timeAccelPenalty ?? 0) })}</strong>{' '}
                  {t('logbook.timeAccelDetail', {
                    rate: log.landing.timeAccelMaxRate ?? log.telemetry?.maxSimRate ?? t('logbook.aboveOne'),
                  })}
                </span>
              </div>
            )}
          </div>
        </div>

        <div>
          <h4 className="landing-detail__heading">{t('logbook.sectorRecord')}</h4>
          <div className="landing-detail__panel">
            {log.freeFlight ? (
              <div className="callout callout--warn">
                <AlertTriangle size={15} />
                <span>{t('logbook.freeFlightNote')}</span>
              </div>
            ) : (
              <dl className="pay-rows pay-rows--compact">
                <div><dt>{t('logbook.baseSectorPay')}</dt><dd className="mono">{formatMoney(log.pay.basePay)}</dd></div>
                <div>
                  <dt>
                    {t('logbook.landingBonus')}{' '}
                    <span className="pay-rows__rate">
                      {log.unverified ? t('logbook.notPaidUnverified') : bonusPct > 0 ? `${bonusPct}%` : t('logbook.none')}
                    </span>
                  </dt>
                  <dd className={`mono ${log.pay.landingBonus > 0 ? 'text-good' : ''}`}>{formatSignedMoney(log.pay.landingBonus)}</dd>
                </div>
                {log.pay.reviewFee > 0 && (
                  <div className="pay-rows__fee"><dt>{t('logbook.landingReviewFee')}</dt><dd className="mono text-bad">-{formatMoney(log.pay.reviewFee)}</dd></div>
                )}
                {(log.perDiem ?? 0) > 0 && <div><dt>{t('logbook.tripPerDiem')}</dt><dd className="mono text-good">+{formatMoney(log.perDiem ?? 0)}</dd></div>}
                {(log.payloadBonus ?? 0) > 0 && <div><dt>{t('logbook.payloadBonus')}</dt><dd className="mono text-good">+{formatMoney(log.payloadBonus ?? 0)}</dd></div>}
                <div className="pay-rows__total"><dt>{t('logbook.totalPay')}</dt><dd className="mono">{formatMoney(log.pay.total + (log.perDiem ?? 0) + (log.payloadBonus ?? 0))}</dd></div>
              </dl>
            )}
            <div className="landing-detail__chips">
              {log.freeFlight ? (
                <span className="tag tag--brand">{t('logbook.freeFlight')}</span>
              ) : (
                <span className="tag tag--brand">+{formatNumberAuto(log.xpEarned)} XP</span>
              )}
              <span className="tag tag--neutral">{log.cargo ? t('logbook.cargo') : t('logbook.passenger')}</span>
              {log.telemetry?.verified && <span className="tag tag--good"><ShieldCheck size={11} /> {t('logbook.telemetryVerified')}</span>}
              {log.unverified && <span className="tag tag--bad"><AlertTriangle size={11} /> {t('logbook.unverified')}</span>}
              {log.simbriefUsed && <span className="tag tag--good">{t('logbook.simbriefUsed')}</span>}
              {log.weatherSource && <span className="tag tag--neutral"><CloudSun size={11} /> {log.weatherSource}</span>}
            </div>
            {log.unverified && (
              <div className="callout callout--warn" style={{ marginTop: 12 }}>
                <AlertTriangle size={15} />
                <span>{log.freeFlight ? t('logbook.unverifiedFreeFlightNote') : t('logbook.unverifiedNote')}</span>
              </div>
            )}
            {log.diversion && (
              <div className="callout callout--warn" style={{ marginTop: 12 }}>
                <AlertTriangle size={15} />
                <span>
                  {t('logbook.diversionNote', {
                    alternate: log.diversion.alternateIata,
                    original: log.diversion.originalDestination,
                  })}
                </span>
              </div>
            )}
            {(log.landing?.windPenalty ?? 0) > 0 && (
              <div className="callout callout--warn" style={{ marginTop: 12 }}>
                <CloudSun size={15} />
                <span>
                  {t('logbook.windPenalty', {
                    penalty: log.landing.windPenalty ?? 0,
                    summary: log.landing.windSummary ?? '',
                  })}
                </span>
              </div>
            )}
            {(log.landing?.stabilityPenalty ?? 0) > 0 && (
              <div className="callout callout--warn" style={{ marginTop: 12 }}>
                <AlertTriangle size={15} />
                <span>
                  {t('logbook.stabilityPenalty', {
                    penalty: log.landing.stabilityPenalty ?? 0,
                    summary: log.landing.stabilitySummary ?? '',
                  })}
                </span>
              </div>
            )}
            {realism && (
              <div className="log-realism">
                <div className="log-realism__head">
                  <span className="eyebrow eyebrow--plain">{t('logbook.realismReport')}</span>
                  <strong>{realism.score}/100 · {realism.label}</strong>
                </div>
                {realism.checks.length > 0 ? (
                  <ul className="log-realism__list">
                    {realism.checks.map((check) => (
                      <li key={check.id}>
                        <span>{check.label}</span>
                        <strong className="mono">{check.score}%</strong>
                        <small>
                          {check.flaggedSeconds > 0
                            ? t('logbook.flagged', { seconds: formatNumberAuto(check.flaggedSeconds, 1) })
                            : t('logbook.clean')}
                        </small>
                      </li>
                    ))}
                  </ul>
                ) : (
                  <p className="landing-detail__empty">{t('logbook.noRealismChecks')}</p>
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
                <span className="eyebrow eyebrow--plain">{t('logbook.pilotRemarks')}</span>
                <p>“{log.remarks}”</p>
              </div>
            )}
            {!log.remarks && (
              <p className="landing-detail__empty">{t('logbook.noRemarks')}</p>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}

export default LogbookView;
