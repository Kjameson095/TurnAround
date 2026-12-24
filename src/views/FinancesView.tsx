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

interface FinancesViewProps {
  career: CareerState;
  onCareerChange: (state: CareerState) => void;
}

type LedgerFilter = 'all' | 'in' | 'out';

const LEDGER_META: Record<LedgerType, { label: string; tone: 'neutral' | 'good' | 'warn' | 'brand' | 'bad' }> = {
  opening: { label: 'Opening', tone: 'neutral' },
  flight: { label: 'Sector pay', tone: 'good' },
  training: { label: 'Training', tone: 'neutral' },
  signing: { label: 'Signing bonus', tone: 'brand' },
  promotion: { label: 'Promotion', tone: 'brand' },
  fee: { label: 'Review fee', tone: 'bad' },
  salary: { label: 'Salary', tone: 'good' },
  recurrent: { label: 'Recurrent check', tone: 'neutral' },
  other: { label: 'Other', tone: 'neutral' },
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
      setSalaryError(error instanceof Error ? error.message : 'Could not claim salary.');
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
    { label: 'Opening funds & advances', value: totals.opening, tone: 'neutral' as const },
    { label: 'Sector pay, per diem & bonuses', value: totals.flightPay, tone: 'good' as const },
    { label: 'Monthly salary', value: totals.salary, tone: 'good' as const },
    { label: 'Signing bonuses', value: totals.signing, tone: 'brand' as const },
    { label: 'Promotion bonuses', value: totals.promotion, tone: 'gold' as const },
  ];
  const expenseRows = [
    { label: 'Type ratings & training', value: totals.training, tone: 'neutral' as const },
    { label: 'Recurrent line checks', value: totals.recurrent, tone: 'neutral' as const },
    { label: 'Landing review fees', value: totals.fees, tone: 'bad' as const },
  ];

  return (
    <>
      <PageHeader
        kicker="Finances · Ledger"
        title="Pilot economy"
        subtitle="Sector pay, landing bonuses, signing and promotion bonuses, training costs and review fees. Every movement is recorded in your ledger."
      />

      <div className="fin-top">
        <section className="card card--dark fin-balance">
          <div className="fin-balance__pattern" aria-hidden="true" />
          <div className="fin-balance__head">
            <div className="eyebrow eyebrow--light"><span className="eyebrow__tick" /> Available balance</div>
            <span className="tag tag--dark-glass"><Landmark size={11} /> Local simulation</span>
          </div>
          <strong className="fin-balance__value">{formatMoney(pilot.balance)}</strong>
          <p className="fin-balance__sub">
            {rank.name}{airline ? ` · ${airline.name}` : ' · Free agent'} · x{rank.payMultiplier.toFixed(2)} rank multiplier
            {airline ? ` · x${airline.payMultiplier.toFixed(2)} airline multiplier` : ''}
            {pathwayMultiplier > 1 ? ` · x${pathwayMultiplier.toFixed(2)} regional pathway bonus` : ''}
          </p>
          <div className="fin-balance__foot">
            <div>
              <span>Total in</span>
              <strong className="mono">+{formatMoney(totals.income)}</strong>
            </div>
            <div>
              <span>Total out</span>
              <strong className="mono">-{formatMoney(totals.spent)}</strong>
            </div>
            <div>
              <span>Net career earnings</span>
              <strong className="mono">{formatSignedMoney(totals.income - totals.opening - totals.spent)}</strong>
            </div>
          </div>
        </section>

        <div className="fin-stats">
          <div className="card fin-stat">
            <span className="fin-stat__icon"><PlaneTakeoff size={17} /></span>
            <span className="fin-stat__label">Sector pay earned</span>
            <strong>{formatMoney(totals.flightPay)}</strong>
            <small>Base pay plus landing bonuses</small>
          </div>
          <div className="card fin-stat">
            <span className="fin-stat__icon"><Award size={17} /></span>
            <span className="fin-stat__label">Signing &amp; promotion bonuses</span>
            <strong>{formatMoney(totals.signing + totals.promotion)}</strong>
            <small>{formatMoney(totals.signing)} signing · {formatMoney(totals.promotion)} promotion</small>
          </div>
          <div className="card fin-stat">
            <span className="fin-stat__icon"><GraduationCap size={17} /></span>
            <span className="fin-stat__label">Training invested</span>
            <strong>{formatMoney(totals.training)}</strong>
            <small>{pilot.ratingIds.length} type rating{pilot.ratingIds.length === 1 ? '' : 's'} on your licence</small>
          </div>
          <div className="card fin-stat">
            <span className="fin-stat__icon"><Receipt size={17} /></span>
            <span className="fin-stat__label">Landing review fees</span>
            <strong>{formatMoney(totals.fees)}</strong>
            <small>{totals.fees === 0 ? 'No unsatisfactory arrivals' : `${formatMoney(2000)} per grade below 60`}</small>
          </div>
          <div className="card fin-stat">
            <span className="fin-stat__icon"><Landmark size={17} /></span>
            <span className="fin-stat__label">Monthly salary</span>
            <strong>{airline ? formatMoney(salaryAmount) : '—'}</strong>
            {airline ? (
              <button type="button" className="btn btn--sm btn--primary" disabled={!canClaimSalary} onClick={handleClaimSalary}>
                {canClaimSalary ? `Collect ${formatMoney(salaryAmount)}` : `Next on ${nextSalaryAt?.slice(0, 10)}`}
              </button>
            ) : (
              <small>Sign an airline contract to earn a monthly salary</small>
            )}
            {salaryError && <small className="text-bad">{salaryError}</small>}
          </div>
        </div>
      </div>

      <div className="fin-grid">
        <section className="card card--pad fin-breakdown">
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Cash flow</div>
              <h2 className="section-title" style={{ marginTop: 8 }}>Where the money moves</h2>
            </div>
          </div>
          <div className="fin-cols">
            <div>
              <h3 className="fin-col-title"><TrendingUp size={15} /> Income <span className="mono">{formatMoney(totals.income)}</span></h3>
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
              <h3 className="fin-col-title fin-col-title--out"><Receipt size={15} /> Expenses <span className="mono">{formatMoney(totals.spent)}</span></h3>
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
                <span>
                  Type ratings are paid once from your balance. A landing grade below 60 costs a {formatMoney(2000)} review fee,
                  which is deducted from the same sector’s pay.
                </span>
              </div>
            </div>
          </div>
        </section>

        <section className="card card--pad fin-rules">
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Pay model</div>
              <h2 className="section-title" style={{ marginTop: 8 }}>How pay is worked out</h2>
            </div>
          </div>
          <div className="pay-formula">
            <span>Base pay</span>
            <code>({pilot.focus === 'cargo' ? '900 + nm × 5.2' : '700 + nm × 4.8'} × aircraft factor) × airline × rank</code>
          </div>
          <ul className="rule-list">
            <li>
              <span className="rule-list__icon"><PlaneTakeoff size={15} /></span>
              <div>
                <strong>Sector pay</strong>
                <p>
                  Passenger flights start at $700 and $4.8 per nautical mile; cargo flights start at $900 and $5.2 per nautical
                  mile. The aircraft pay factor, then airline and rank multipliers, scale the total.
                </p>
              </div>
            </li>
            <li>
              <span className="rule-list__icon"><Award size={15} /></span>
              <div>
                <strong>Landing bonus</strong>
                <p>15% of base pay for a landing score of 90+, 8% for 80+, and 3% for 70+. Below 70 earns no bonus.</p>
              </div>
            </li>
            <li>
              <span className="rule-list__icon"><Receipt size={15} /></span>
              <div>
                <strong>Review fee</strong>
                <p>Any landing graded below 60 triggers a $2,000 landing review fee, taken from the same sector’s pay.</p>
              </div>
            </li>
            <li>
              <span className="rule-list__icon"><Wallet size={15} /></span>
              <div>
                <strong>Per diem, payload &amp; salary</strong>
                <p>Trip per diem pays $65/h at regionals, $85/h at low-cost carriers and $110/h at majors (cargo adds 10%). Carrying a fuller SimBrief load adds up to 8% of base pay. Claim a monthly salary once every 30 days while employed. Pilots who started at a regional keep a +{Math.round(REGIONAL_PATHWAY_BONUS * 100)}% pathway bonus on sector pay and salary.</p>
              </div>
            </li>
            <li>
              <span className="rule-list__icon"><TrendingUp size={15} /></span>
              <div>
                <strong>Rank &amp; promotion</strong>
                <p>
                  Each rank raises your pay multiplier, from x0.80 at Cadet to x2.00 at Fleet Commander. Promotions also pay a
                  one-off bonus, from {formatMoney(RANKS[1].promotionBonus)} to {formatMoney(RANKS[RANKS.length - 1].promotionBonus)}.
                </p>
              </div>
            </li>
          </ul>
          <div className="fin-multipliers">
            <div>
              <span>Your rank multiplier</span>
              <strong>x{rank.payMultiplier.toFixed(2)}</strong>
              <small>{rank.name}</small>
            </div>
            <div>
              <span>Your airline multiplier</span>
              <strong>{airline ? `x${airline.payMultiplier.toFixed(2)}` : '—'}</strong>
              <small>{airline?.name ?? 'No employer yet'}</small>
            </div>
            {pathwayMultiplier > 1 && (
              <div>
                <span>Regional pathway bonus</span>
                <strong>x{pathwayMultiplier.toFixed(2)}</strong>
                <small>+{Math.round(REGIONAL_PATHWAY_BONUS * 100)}% sector pay and salary</small>
              </div>
            )}
          </div>
          {averageSector ? (
            <div className="fin-averages">
              <div><span>Avg base pay</span><strong className="mono">{formatMoney(averageSector.base)}</strong></div>
              <div><span>Avg landing bonus</span><strong className="mono">{formatMoney(averageSector.bonus)}</strong></div>
              <div><span>Avg total / sector</span><strong className="mono">{formatMoney(averageSector.total)}</strong></div>
            </div>
          ) : (
            <p className="fin-noavg">File your first sector to see your average pay here.</p>
          )}
        </section>
      </div>

      <section className="card fin-ledger">
        <div className="logbook-toolbar">
          <div className="logbook-toolbar__title">
            <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Transaction ledger</div>
            <h2 className="section-title" style={{ marginTop: 8 }}>Every movement</h2>
          </div>
          <div className="logbook-toolbar__controls">
            <div className="seg seg--sm" role="group" aria-label="Filter ledger">
              {(
                [
                  ['all', 'All entries'],
                  ['in', 'Income'],
                  ['out', 'Expenses'],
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
            <h3>No entries</h3>
            <p>There are no {filter === 'in' ? 'income' : 'expense'} entries in your ledger yet.</p>
          </div>
        ) : (
          <>
            <div className="table-scroll">
              <table className="ledger-table">
                <thead>
                  <tr>
                    <th>Date (UTC)</th>
                    <th>Type</th>
                    <th>Description</th>
                    <th className="is-right">Amount</th>
                    <th className="is-right">Balance</th>
                  </tr>
                </thead>
                <tbody>
                  {visibleRows.map(({ entry, balance }) => {
                    const meta = LEDGER_META[entry.type] ?? LEDGER_META.other;
                    return (
                      <tr key={entry.id}>
                        <td data-label="Date" className="mono ledger-table__date">{formatDate(entry.timestamp, true)}</td>
                        <td data-label="Type"><span className={`tag tag--${meta.tone}`}>{meta.label}</span></td>
                        <td data-label="Description" className="ledger-table__desc">{entry.description}</td>
                        <td data-label="Amount" className={`mono is-right ledger-table__amount ${entry.amount >= 0 ? 'is-in' : 'is-out'}`}>
                          {formatSignedMoney(entry.amount)}
                        </td>
                        <td data-label="Balance" className="mono is-right ledger-table__balance">{formatMoney(balance)}</td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
            {filteredRows.length > visibleCount && (
              <div className="logbook-more">
                <button type="button" className="btn btn--outline" onClick={() => setVisibleCount((value) => value + 15)}>
                  Show more entries ({filteredRows.length - visibleCount} remaining)
                </button>
              </div>
            )}
          </>
        )}
      </section>

      <p className="fin-footnote">
        <Info size={13} /> TurnAround is a single-player simulation. All amounts are virtual career currency and have no
        real-world value.
      </p>
    </>
  );
}

export default FinancesView;
