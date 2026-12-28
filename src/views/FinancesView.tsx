import { useMemo, useState } from 'react';
import {
  Award,
  GraduationCap,
  Info,
  Landmark,
  PlaneTakeoff,
  Receipt,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type { CareerState, LedgerEntry, LedgerType } from '../types';
import { getAirline } from '../data/airlines';
import { RANKS } from '../data/ranks';
import { REGIONAL_PATHWAY_BONUS, formatDate, formatMoney, formatSignedMoney, pathwayPayMultiplier } from '../lib/aviation';
import { claimMonthlySalary, getRank, nextSalaryAvailableAt } from '../lib/career';
import { monthlySalaryFor } from '../lib/aviation';
import { PageHeader } from '../components/ui';
import { formatNumberAuto } from '../lib/locale';
import { t } from '../lib/i18n';

interface FinancesViewProps {
  career: CareerState;
  onCareerChange: (state: CareerState) => void;
}

type LedgerFilter = 'all' | 'in' | 'out';

const LEDGER_META: Record<LedgerType, { labelKey: string; tone: 'neutral' | 'good' | 'warn' | 'brand' | 'bad' }> = {
  opening: { labelKey: 'fin.ledger.opening', tone: 'neutral' },
  flight: { labelKey: 'fin.ledger.flight', tone: 'good' },
  training: { labelKey: 'fin.ledger.training', tone: 'neutral' },
  signing: { labelKey: 'fin.ledger.signing', tone: 'brand' },
  promotion: { labelKey: 'fin.ledger.promotion', tone: 'brand' },
  fee: { labelKey: 'fin.ledger.fee', tone: 'bad' },
  salary: { labelKey: 'fin.ledger.salary', tone: 'good' },
  recurrent: { labelKey: 'fin.ledger.recurrent', tone: 'neutral' },
  other: { labelKey: 'fin.ledger.other', tone: 'neutral' },
};

interface BalanceRow {
  entry: LedgerEntry;
  balance: number;
}

function sumEntries(entries: LedgerEntry[], predicate: (entry: LedgerEntry) => boolean): number {
  return entries.filter(predicate).reduce((sum, entry) => sum + entry.amount, 0);
}

export function FinancesView({ career, onCareerChange }: FinancesViewProps) {
  const pilot = career.pilot;
  const airline = getAirline(pilot.employerId);
  const rank = getRank(pilot.rankIndex);
  const ledger = career.ledger;
  const [filter, setFilter] = useState<LedgerFilter>('all');
  const [visibleCount, setVisibleCount] = useState(12);
  const [salaryError, setSalaryError] = useState<string | null>(null);
  const nextSalaryAt = nextSalaryAvailableAt(career);
  const canClaimSalary = Boolean(airline) && (!nextSalaryAt || Date.now() >= Date.parse(nextSalaryAt) - 1000);
  const pathwayMultiplier = pathwayPayMultiplier(pilot);
  const salaryAmount = airline ? monthlySalaryFor(airline, rank, pathwayMultiplier) : 0;

  function handleClaimSalary() {
    try {
      setSalaryError(null);
      onCareerChange(claimMonthlySalary(career));
    } catch (error) {
      setSalaryError(error instanceof Error ? error.message : t('fin.error.claimSalary'));
    }
  }

  const totals = useMemo(() => {
    const opening = sumEntries(ledger, (entry) => entry.type === 'opening');
    const flightPay = sumEntries(ledger, (entry) => entry.type === 'flight');
    const signing = sumEntries(ledger, (entry) => entry.type === 'signing');
    const promotion = sumEntries(ledger, (entry) => entry.type === 'promotion');
    const salary = sumEntries(ledger, (entry) => entry.type === 'salary');
    const training = Math.abs(sumEntries(ledger, (entry) => entry.type === 'training'));
    const recurrent = Math.abs(sumEntries(ledger, (entry) => entry.type === 'recurrent'));
    const fees = Math.abs(sumEntries(ledger, (entry) => entry.type === 'fee'));
    const income = opening + flightPay + signing + promotion + salary;
    const spent = training + recurrent + fees;
    return { opening, flightPay, signing, promotion, salary, training, recurrent, fees, income, spent };
  }, [ledger]);

  const withBalance = useMemo<BalanceRow[]>(() => {
    const chronological = [...ledger].reverse();
    let running = 0;
    const rows = chronological.map((entry) => {
      running += entry.amount;
      return { entry, balance: running };
    });
    return rows.reverse();
  }, [ledger]);

  const filteredRows = useMemo(() => {
    return withBalance.filter((row) => {
      if (filter === 'in') return row.entry.amount > 0;
      if (filter === 'out') return row.entry.amount < 0;
      return true;
    });
  }, [withBalance, filter]);

  const visibleRows = filteredRows.slice(0, visibleCount);

  const averageSector = useMemo(() => {
    if (career.log.length === 0) return null;
    const count = career.log.length;
    const base = career.log.reduce((sum, log) => sum + log.pay.basePay, 0) / count;
    const bonus = career.log.reduce((sum, log) => sum + log.pay.landingBonus, 0) / count;
    const total = career.log.reduce((sum, log) => sum + log.pay.total, 0) / count;
    return { base, bonus, total };
  }, [career.log]);

  const incomeMax = Math.max(totals.opening, totals.flightPay, totals.signing, totals.promotion, totals.salary, 1);
  const expenseMax = Math.max(totals.training, totals.recurrent, totals.fees, 1);

  const incomeRows = [
    { label: t('fin.income.opening'), value: totals.opening, tone: 'neutral' as const },
    { label: t('fin.income.sectorPay'), value: totals.flightPay, tone: 'good' as const },
    { label: t('fin.income.salary'), value: totals.salary, tone: 'good' as const },
    { label: t('fin.income.signing'), value: totals.signing, tone: 'brand' as const },
    { label: t('fin.income.promotion'), value: totals.promotion, tone: 'gold' as const },
  ];
  const expenseRows = [
    { label: t('fin.expense.training'), value: totals.training, tone: 'neutral' as const },
    { label: t('fin.expense.recurrent'), value: totals.recurrent, tone: 'neutral' as const },
    { label: t('fin.expense.fees'), value: totals.fees, tone: 'bad' as const },
  ];

  return (
    <>
      <PageHeader kicker={t('fin.kicker')} title={t('fin.title')} subtitle={t('fin.subtitle')} />

      <div className="fin-top">
        <section className="card card--dark fin-balance">
          <div className="fin-balance__pattern" aria-hidden="true" />
          <div className="fin-balance__head">
            <div className="eyebrow eyebrow--light"><span className="eyebrow__tick" /> {t('fin.balance.available')}</div>
            <span className="tag tag--dark-glass"><Landmark size={11} /> {t('fin.balance.local')}</span>
          </div>
          <strong className="fin-balance__value">{formatMoney(pilot.balance)}</strong>
          <p className="fin-balance__sub">
            {rank.name}
            {airline ? ` · ${airline.name}` : ` · ${t('nav.freeAgent')}`} ·{' '}
            {t('fin.balance.rankMultiplier', { value: rank.payMultiplier.toFixed(2) })}
            {airline ? ` · ${t('fin.balance.airlineMultiplier', { value: airline.payMultiplier.toFixed(2) })}` : ''}
            {pathwayMultiplier > 1
              ? ` · ${t('fin.balance.pathwayBonus', { value: pathwayMultiplier.toFixed(2) })}`
              : ''}
          </p>
          <div className="fin-balance__foot">
            <div>
              <span>{t('fin.balance.totalIn')}</span>
              <strong className="mono">+{formatMoney(totals.income)}</strong>
            </div>
            <div>
              <span>{t('fin.balance.totalOut')}</span>
              <strong className="mono">-{formatMoney(totals.spent)}</strong>
            </div>
            <div>
              <span>{t('fin.balance.net')}</span>
              <strong className="mono">{formatSignedMoney(totals.income - totals.opening - totals.spent)}</strong>
            </div>
          </div>
        </section>

        <div className="fin-stats">
          <div className="card fin-stat">
            <span className="fin-stat__icon"><PlaneTakeoff size={17} /></span>
            <span className="fin-stat__label">{t('fin.stat.sectorPay')}</span>
            <strong>{formatMoney(totals.flightPay)}</strong>
            <small>{t('fin.stat.sectorPaySub')}</small>
          </div>
          <div className="card fin-stat">
            <span className="fin-stat__icon"><Award size={17} /></span>
            <span className="fin-stat__label">{t('fin.stat.bonuses')}</span>
            <strong>{formatMoney(totals.signing + totals.promotion)}</strong>
            <small>
              {t('fin.stat.bonusesSub', {
                signing: formatMoney(totals.signing),
                promotion: formatMoney(totals.promotion),
              })}
            </small>
          </div>
          <div className="card fin-stat">
            <span className="fin-stat__icon"><GraduationCap size={17} /></span>
            <span className="fin-stat__label">{t('fin.stat.training')}</span>
            <strong>{formatMoney(totals.training)}</strong>
            <small>
              {pilot.ratingIds.length === 1
                ? t('fin.stat.ratingsOne')
                : t('fin.stat.ratingsMany', { count: formatNumberAuto(pilot.ratingIds.length) })}
            </small>
          </div>
          <div className="card fin-stat">
            <span className="fin-stat__icon"><Receipt size={17} /></span>
            <span className="fin-stat__label">{t('fin.stat.fees')}</span>
            <strong>{formatMoney(totals.fees)}</strong>
            <small>
              {totals.fees === 0 ? t('fin.stat.noFees') : t('fin.stat.feePerGrade', { fee: formatMoney(2000) })}
            </small>
          </div>
          <div className="card fin-stat">
            <span className="fin-stat__icon"><Landmark size={17} /></span>
            <span className="fin-stat__label">{t('fin.stat.salary')}</span>
            <strong>{airline ? formatMoney(salaryAmount) : '—'}</strong>
            {airline ? (
              <button type="button" className="btn btn--sm btn--primary" disabled={!canClaimSalary} onClick={handleClaimSalary}>
                {canClaimSalary
                  ? t('fin.salary.collect', { amount: formatMoney(salaryAmount) })
                  : t('fin.salary.nextOn', { date: nextSalaryAt?.slice(0, 10) ?? '' })}
              </button>
            ) : (
              <small>{t('fin.salary.noEmployer')}</small>
            )}
            {salaryError && <small className="text-bad">{salaryError}</small>}
          </div>
        </div>
      </div>

      <div className="fin-grid">
        <section className="card card--pad fin-breakdown">
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('fin.cash.eyebrow')}</div>
              <h2 className="section-title" style={{ marginTop: 8 }}>{t('fin.cash.title')}</h2>
            </div>
          </div>
          <div className="fin-cols">
            <div>
              <h3 className="fin-col-title"><TrendingUp size={15} /> {t('fin.cash.income')} <span className="mono">{formatMoney(totals.income)}</span></h3>
              <div className="flow-list">
                {incomeRows.map((row) => (
                  <div className="flow-row" key={row.label}>
                    <div className="flow-row__head">
                      <span>{row.label}</span>
                      <strong className="mono">{formatMoney(row.value)}</strong>
                    </div>
                    <div className="flow-row__bar">
                      <i className={`flow-row__fill flow-row__fill--${row.tone}`} style={{ width: `${Math.round((row.value / incomeMax) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div>
              <h3 className="fin-col-title fin-col-title--out"><Receipt size={15} /> {t('fin.cash.expenses')} <span className="mono">{formatMoney(totals.spent)}</span></h3>
              <div className="flow-list">
                {expenseRows.map((row) => (
                  <div className="flow-row" key={row.label}>
                    <div className="flow-row__head">
                      <span>{row.label}</span>
                      <strong className="mono">-{formatMoney(row.value)}</strong>
                    </div>
                    <div className="flow-row__bar">
                      <i className={`flow-row__fill flow-row__fill--${row.tone}`} style={{ width: `${Math.round((row.value / expenseMax) * 100)}%` }} />
                    </div>
                  </div>
                ))}
              </div>
              <div className="fin-expense-note">
                <Info size={14} />
                <span>{t('fin.cash.note', { fee: formatMoney(2000) })}</span>
              </div>
            </div>
          </div>
        </section>

        <section className="card card--pad fin-rules">
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('fin.pay.eyebrow')}</div>
              <h2 className="section-title" style={{ marginTop: 8 }}>{t('fin.pay.title')}</h2>
            </div>
          </div>
          <div className="pay-formula">
            <span>{t('fin.pay.basePay')}</span>
            <code>({pilot.focus === 'cargo' ? '900 + nm × 5.2' : '700 + nm × 4.8'} × aircraft factor) × airline × rank</code>
          </div>
          <ul className="rule-list">
            <li>
              <span className="rule-list__icon"><PlaneTakeoff size={15} /></span>
              <div>
                <strong>{t('fin.rule.sectorPay')}</strong>
                <p>{t('fin.rule.sectorPayText')}</p>
              </div>
            </li>
            <li>
              <span className="rule-list__icon"><Award size={15} /></span>
              <div>
                <strong>{t('fin.rule.landingBonus')}</strong>
                <p>{t('fin.rule.landingBonusText')}</p>
              </div>
            </li>
            <li>
              <span className="rule-list__icon"><Receipt size={15} /></span>
              <div>
                <strong>{t('fin.rule.reviewFee')}</strong>
                <p>{t('fin.rule.reviewFeeText')}</p>
              </div>
            </li>
            <li>
              <span className="rule-list__icon"><Wallet size={15} /></span>
              <div>
                <strong>{t('fin.rule.perDiem')}</strong>
                <p>{t('fin.rule.perDiemText', { percent: Math.round(REGIONAL_PATHWAY_BONUS * 100) })}</p>
              </div>
            </li>
            <li>
              <span className="rule-list__icon"><TrendingUp size={15} /></span>
              <div>
                <strong>{t('fin.rule.rank')}</strong>
                <p>
                  {t('fin.rule.rankText', {
                    low: formatMoney(RANKS[1].promotionBonus),
                    high: formatMoney(RANKS[RANKS.length - 1].promotionBonus),
                  })}
                </p>
              </div>
            </li>
          </ul>
          <div className="fin-multipliers">
            <div>
              <span>{t('fin.mult.rank')}</span>
              <strong>x{rank.payMultiplier.toFixed(2)}</strong>
              <small>{rank.name}</small>
            </div>
            <div>
              <span>{t('fin.mult.airline')}</span>
              <strong>{airline ? `x${airline.payMultiplier.toFixed(2)}` : '—'}</strong>
              <small>{airline?.name ?? t('ov.rank.noEmployer')}</small>
            </div>
            {pathwayMultiplier > 1 && (
              <div>
                <span>{t('fin.mult.pathway')}</span>
                <strong>x{pathwayMultiplier.toFixed(2)}</strong>
                <small>{t('fin.mult.pathwayText', { percent: Math.round(REGIONAL_PATHWAY_BONUS * 100) })}</small>
              </div>
            )}
          </div>
          {averageSector ? (
            <div className="fin-averages">
              <div><span>{t('fin.avg.base')}</span><strong className="mono">{formatMoney(averageSector.base)}</strong></div>
              <div><span>{t('fin.avg.bonus')}</span><strong className="mono">{formatMoney(averageSector.bonus)}</strong></div>
              <div><span>{t('fin.avg.total')}</span><strong className="mono">{formatMoney(averageSector.total)}</strong></div>
            </div>
          ) : (
            <p className="fin-noavg">{t('fin.avg.empty')}</p>
          )}
        </section>
      </div>

      <section className="card fin-ledger">
        <div className="logbook-toolbar">
          <div className="logbook-toolbar__title">
            <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('fin.ledger.eyebrow')}</div>
            <h2 className="section-title" style={{ marginTop: 8 }}>{t('fin.ledger.title')}</h2>
          </div>
          <div className="logbook-toolbar__controls">
            <div className="seg seg--sm" role="group" aria-label={t('fin.ledger.filterLabel')}>
              {(
                [
                  ['all', t('fin.filter.all')],
                  ['in', t('fin.filter.in')],
                  ['out', t('fin.filter.out')],
                ] as [LedgerFilter, string][]
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  className={`seg__btn ${filter === value ? 'seg__btn--active' : ''}`}
                  aria-pressed={filter === value}
                  onClick={() => {
                    setFilter(value);
                    setVisibleCount(12);
                  }}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        </div>

        {filteredRows.length === 0 ? (
          <div className="empty-state">
            <span className="empty-state__icon"><Wallet size={22} /></span>
            <h3>{t('fin.empty.title')}</h3>
            <p>
              {t('fin.empty.text', { kind: t(filter === 'in' ? 'fin.empty.income' : 'fin.empty.expense') })}
            </p>
          </div>
        ) : (
          <>
            <div className="table-scroll">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>{t('fin.table.date')}</th>
                    <th>{t('fin.table.type')}</th>
                    <th>{t('fin.table.description')}</th>
                    <th className="is-right">{t('fin.table.amount')}</th>
                    <th className="is-right">{t('fin.table.balance')}</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map(({ entry, balance }) => {
                    const meta = LEDGER_META[entry.type] ?? LEDGER_META.other;
                    return (
                      <tr key={entry.id}>
                        <td data-label={t('fin.col.date')} className="mono ledger-table__date">{formatDate(entry.timestamp, true)}</td>
                        <td data-label={t('fin.table.type')}><span className={`tag tag--${meta.tone}`}>{t(meta.labelKey)}</span></td>
                        <td data-label={t('fin.table.description')} className="ledger-table__desc">{entry.description}</td>
                        <td data-label={t('fin.table.amount')} className={`mono is-right ledger-table__amount ${entry.amount >= 0 ? 'is-in' : 'is-out'}`}>
                          {formatSignedMoney(entry.amount)}
                        </td>
                        <td data-label={t('fin.table.balance')} className="mono is-right ledger-table__balance">{formatMoney(balance)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filteredRows.length > visibleCount && (
              <div className="logbook-more">
                <button type="button" className="btn btn--outline" onClick={() => setVisibleCount((value) => value + 15)}>
                  {t('fin.ledger.showMore', { remaining: formatNumberAuto(filteredRows.length - visibleCount) })}
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <p className="fin-footnote">
        <Info size={13} /> {t('fin.footnote')}
      </p>
    </>
  );
}

export default FinancesView;
