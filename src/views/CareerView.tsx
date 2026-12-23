import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  Briefcase,
  Check,
  CheckCircle,
  Circle,
  GraduationCap,
  Lock,
  MapPin,
  Package,
  PlaneTakeoff,
  ShieldCheck,
  Sparkles,
  TrendingUp,
  Users,
} from 'lucide-react';
import type { Airline, CareerState, Offer, ViewId } from '../types';
import { getAirport } from '../data/airports';
import { getAirline } from '../data/airlines';
import { AIRCRAFT } from '../data/fleet';
import { RANKS, TIER_LABEL } from '../data/ranks';
import { formatDate, formatMoney, tailNumberFor } from '../lib/aviation';
import {
  acceptOffer,
  getOffers,
  getRank,
  getRankRequirements,
  landingAverage,
  nextRankInfo,
  roleTitleFor,
} from '../lib/career';
import { AirlineMark, EmptyState, Modal, PageHeader } from '../components/ui';

interface CareerViewProps {
  career: CareerState;
  onCareerChange: (state: CareerState) => void;
  tab: 'offers' | 'ranks';
  onTabChange: (tab: 'offers' | 'ranks') => void;
  onNavigate: (view: ViewId) => void;
  toast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const TIER_STEPS: Record<'passenger' | 'cargo', { value: number; label: string; sub: string }[]> = {
  passenger: [
    { value: 1, label: 'Regional', sub: 'Build your first hours' },
    { value: 2, label: 'Low-cost carrier', sub: 'Narrowbody command' },
    { value: 3, label: 'Major airline', sub: 'Global network & widebodies' },
  ],
  cargo: [
    { value: 1, label: 'Regional cargo', sub: 'Feeder freight' },
    { value: 3, label: 'Major cargo', sub: 'Global heavy lift' },
  ],
};

export function CareerView({
  career,
  onCareerChange,
  tab,
  onTabChange,
  onNavigate,
  toast,
}: CareerViewProps) {
  const pilot = career.pilot;
  const currentAirline = getAirline(pilot.employerId);
  const rank = getRank(pilot.rankIndex);
  const next = nextRankInfo(pilot);
  const offers = useMemo(() => getOffers(career), [career]);
  const eligible = offers.filter((offer) => offer.eligible);
  const targets = offers.filter((offer) => !offer.eligible);

  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);
  const [signError, setSignError] = useState<string | null>(null);
  const [showAllEligible, setShowAllEligible] = useState(false);
  const [showAllTargets, setShowAllTargets] = useState(false);

  useEffect(() => {
    setSignError(null);
  }, [selectedOffer]);

  useEffect(() => {
    setShowAllEligible(false);
    setShowAllTargets(false);
  }, [pilot.employerId, pilot.focus]);

  const selectedAirline = selectedOffer ? getAirline(selectedOffer.airlineId) : null;
  const currentValue = currentAirline ? (currentAirline.tier === 'regional' ? 1 : currentAirline.tier === 'lcc' ? 2 : 3) : 0;
  const steps = TIER_STEPS[pilot.focus];

  function handleAccept() {
    if (!selectedOffer) return;
    try {
      const result = acceptOffer(career, selectedOffer.airlineId);
      const airline = getAirline(result.offer.airlineId);
      onCareerChange(result.state);
      toast(
        `Signed with ${airline?.name ?? 'your new airline'}. Signing bonus ${formatMoney(result.offer.signingBonus)} is in your balance.`,
        'success',
      );
      setSelectedOffer(null);
    } catch (error) {
      setSignError(error instanceof Error ? error.message : 'Could not accept this offer.');
    }
  }

  const shownEligible = showAllEligible ? eligible : eligible.slice(0, 6);
  const shownTargets = showAllTargets ? targets : targets.slice(0, 6);

  return (
    <>
      <PageHeader
        kicker={`Airline office · ${rank.name}`}
        title="Your career"
        subtitle="Real airlines, real contracts. Sign with a carrier, fly its actual route network, then move up a tier when a bigger offer arrives."
        actions={
          currentAirline ? (
            <button type="button" className="btn btn--primary" onClick={() => onNavigate('flights')}>
              <PlaneTakeoff size={16} /> Open Flight board
            </button>
          ) : (
            <button type="button" className="btn btn--primary" onClick={() => onNavigate('training')}>
              <GraduationCap size={16} /> Open Academy
            </button>
          )
        }
      />

      <div className="career-top">
        <section className="card card--pad career-employer">
          {currentAirline ? (
            <>
              <div className="career-employer__head">
                <AirlineMark airline={currentAirline} size="lg" />
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Current employer</div>
                  <h2 className="career-employer__name">{currentAirline.name}</h2>
                  <p className="career-employer__tagline">{currentAirline.tagline}</p>
                </div>
              </div>
              <p className="career-employer__desc">{currentAirline.description}</p>
              <div className="career-employer__chips">
                <span className="tag tag--brand">{TIER_LABEL[currentAirline.tier]}</span>
                <span className="tag tag--neutral">{roleTitleFor(pilot)}</span>
                <span className="tag tag--neutral">x{currentAirline.payMultiplier.toFixed(2)} pay factor</span>
                {pilot.hiredAt && <span className="tag tag--outline">Hired {formatDate(pilot.hiredAt)}</span>}
              </div>
              <dl className="detail-list detail-list--compact">
                <div>
                  <dt>Base</dt>
                  <dd><MapPin size={13} /> {pilot.baseIata}{getAirport(pilot.baseIata) ? ` · ${getAirport(pilot.baseIata)?.name}` : ''}</dd>
                </div>
                <div>
                  <dt>Hubs</dt>
                  <dd>{currentAirline.hubs.join(' · ')}</dd>
                </div>
                <div>
                  <dt>Career track</dt>
                  <dd>{pilot.focus === 'cargo' ? 'Cargo' : 'Passenger'} · {pilot.path === 'regional' ? 'Started at the regionals' : 'Started from scratch'}</dd>
                </div>
              </dl>
            </>
          ) : (
            <>
              <div className="career-employer__head">
                <span className="career-employer__free"><Briefcase size={24} /></span>
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Current employer</div>
                  <h2 className="career-employer__name">Free agent</h2>
                  <p className="career-employer__tagline">
                    {pilot.focus === 'cargo' ? 'Cargo track' : 'Passenger track'} · {rank.name}
                  </p>
                </div>
              </div>
              <p className="career-employer__desc">
                {pilot.ratingIds.length === 0
                  ? 'You do not hold a type rating yet, so airlines cannot make you an offer. Complete an entry-level rating in the Academy first.'
                  : 'Your type rating is on your licence. Eligible airlines below are ready to offer you a contract. Sign one to unlock its real routes.'}
              </p>
              <div className="career-employer__actions">
                {pilot.ratingIds.length === 0 ? (
                  <button type="button" className="btn btn--primary btn--sm" onClick={() => onNavigate('training')}>
                    Earn a type rating <ArrowRight size={14} />
                  </button>
                ) : (
                  <span className="callout callout--good career-employer__ready">
                    <CheckCircle size={15} /> {eligible.length} offer{eligible.length === 1 ? '' : 's'} ready to sign below.
                  </span>
                )}
              </div>
            </>
          )}
        </section>

        <section className="card card--pad tier-card">
          <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Career ladder</div>
          <h3 className="tier-card__title">How you reach the majors</h3>
          <p className="tier-card__sub">
            {pilot.focus === 'cargo'
              ? 'Cargo pilots move from feeder freight to global heavy lift. Major cargo carriers require Captain rank, 180 hours and two type ratings.'
              : 'Passenger pilots climb from regionals to low-cost carriers, then to major airlines. Majors require Captain rank, 180 hours and two type ratings.'}
          </p>
          <ol className="tier-path">
            <li className={`tier-node ${currentValue === 0 ? 'tier-node--current' : 'tier-node--done'}`}>
              <span className="tier-node__dot">{currentValue === 0 ? <Sparkles size={14} /> : <Check size={15} />}</span>
              <div>
                <strong>Free agent</strong>
                <small>Academy &amp; first rating</small>
              </div>
            </li>
            {steps.map((step) => {
              const state = currentValue > step.value ? 'done' : currentValue === step.value ? 'current' : 'todo';
              return (
                <li key={step.value} className={`tier-node tier-node--${state}`}>
                  <span className="tier-node__dot">
                    {state === 'done' ? <Check size={15} /> : state === 'current' ? <Briefcase size={13} /> : step.value}
                  </span>
                  <div>
                    <strong>{step.label}</strong>
                    <small>{step.sub}</small>
                  </div>
                  {state === 'current' && <span className="tier-node__tag">You are here</span>}
                </li>
              );
            })}
          </ol>
          <div className="tier-card__foot">
            <div>
              <span className="mono">Current rank</span>
              <strong>{rank.name}</strong>
            </div>
            <div>
              <span className="mono">Pay multiplier</span>
              <strong>x{rank.payMultiplier.toFixed(2)}</strong>
            </div>
            <div>
              <span className="mono">Landing average</span>
              <strong>{pilot.landingCount > 0 ? landingAverage(pilot).toFixed(1) : '—'}</strong>
            </div>
          </div>
        </section>
      </div>

      {currentAirline && (
        <section className="card card--pad" style={{ marginBottom: 18 }}>
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Company fleet</div>
              <h2 className="section-title" style={{ marginTop: 8 }}>{currentAirline.name} aircraft and tails</h2>
              <p className="section-head__sub">
                Each sector is assigned a tail number from your airline’s fleet. Check your PIREP and debrief for the aircraft you flew.
              </p>
            </div>
            <span className="tag tag--outline">{currentAirline.fleet.length} type{currentAirline.fleet.length === 1 ? '' : 's'} on the line</span>
          </div>
          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10 }}>
            {currentAirline.fleet.map((code) => {
              const aircraft = AIRCRAFT[code];
              return (
                <div key={code} className="card" style={{ padding: 12 }}>
                  <span className="eyebrow eyebrow--plain">{code}</span>
                  <strong style={{ display: 'block', marginTop: 4 }}>{aircraft?.name ?? code}</strong>
                  <small className="mono" style={{ display: 'block', marginTop: 6 }}>
                    {tailNumberFor(currentAirline.country, `${currentAirline.id}|${code}|1`)} · {tailNumberFor(currentAirline.country, `${currentAirline.id}|${code}|2`)} · {tailNumberFor(currentAirline.country, `${currentAirline.id}|${code}|3`)}
                  </small>
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="career-tabs-row">
        <div className="seg" role="tablist" aria-label="Career sections">
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'offers'}
            className={`seg__btn ${tab === 'offers' ? 'seg__btn--active' : ''}`}
            onClick={() => onTabChange('offers')}
          >
            <Briefcase size={14} /> Offers &amp; contracts
            <span className="seg__count">{offers.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ranks'}
            className={`seg__btn ${tab === 'ranks' ? 'seg__btn--active' : ''}`}
            onClick={() => onTabChange('ranks')}
          >
            <TrendingUp size={14} /> Rank ladder
            <span className="seg__count">{rank.short} · {pilot.rankIndex + 1}/{RANKS.length}</span>
          </button>
        </div>
        {tab === 'offers' && (
          <span className="career-tabs-row__note">
            {eligible.length} ready · {targets.length} target{targets.length === 1 ? '' : 's'}
          </span>
        )}
      </div>

      {tab === 'offers' && (
        <div className="career-panel page-enter" role="tabpanel">
          {eligible.length > 0 && (
            <section className="career-section">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Offers on the table</div>
                  <h2 className="section-title" style={{ marginTop: 8 }}>Ready to sign</h2>
                  <p className="section-head__sub">You meet every requirement. Signing pays the bonus immediately and adds the airline’s real schedule to your Flight board.</p>
                </div>
              </div>
              <div className="offer-grid">
                {shownEligible.map((offer) => (
                  <OfferCard key={offer.airlineId} offer={offer} onReview={() => setSelectedOffer(offer)} />
                ))}
              </div>
              {eligible.length > 6 && (
                <button
                  type="button"
                  className="btn btn--outline btn--block career-more"
                  onClick={() => setShowAllEligible((value) => !value)}
                >
                  {showAllEligible ? 'Show fewer offers' : `Show all ${eligible.length} offers ready to sign`}
                </button>
              )}
            </section>
          )}

          {targets.length > 0 && (
            <section className="career-section">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Keep climbing</div>
                  <h2 className="section-title" style={{ marginTop: 8 }}>Next targets</h2>
                  <p className="section-head__sub">These airlines will make an offer once every requirement is met. Missing items are shown on each card.</p>
                </div>
              </div>
              <div className="target-grid">
                {shownTargets.map((offer) => (
                  <TargetCard key={offer.airlineId} offer={offer} />
                ))}
              </div>
              {targets.length > 6 && (
                <button
                  type="button"
                  className="btn btn--outline btn--block career-more"
                  onClick={() => setShowAllTargets((value) => !value)}
                >
                  {showAllTargets ? 'Show fewer targets' : `Show all ${targets.length} target airlines`}
                </button>
              )}
            </section>
          )}

          {offers.length === 0 && (
            <div className="card">
              <EmptyState
                icon={Award}
                tone="brand"
                title={currentAirline?.tier === 'major' ? 'You have reached the top tier' : 'No offers on your track'}
                text={
                  currentAirline?.tier === 'major'
                    ? `You already fly for ${currentAirline.name}, a major ${pilot.focus === 'cargo' ? 'cargo' : 'passenger'} carrier. There is no higher airline tier to move to. Focus on the rank ladder and your flagship fleet.`
                    : 'There are no higher-tier airlines open on your current track right now.'
                }
                action={
                  <>
                    {currentAirline && (
                      <button type="button" className="btn btn--primary" onClick={() => onNavigate('flights')}>
                        <PlaneTakeoff size={15} /> Open Flight board
                      </button>
                    )}
                    <button type="button" className="btn btn--outline" onClick={() => onTabChange('ranks')}>
                      View rank ladder
                    </button>
                  </>
                }
              />
            </div>
          )}
        </div>
      )}

      {tab === 'ranks' && (
        <div className="career-panel page-enter" role="tabpanel">
          <div className="callout callout--info rank-intro">
            <TrendingUp size={16} />
            <span>
              Promotions are automatic. When you meet every requirement for the next rank after filing a PIREP or completing a type
              rating, you move up and the promotion bonus is paid at once. Your rank sets your sector pay multiplier.
            </span>
          </div>
          <ol className="rank-ladder">
            {RANKS.map((item, index) => {
              const state = index < pilot.rankIndex ? 'done' : index === pilot.rankIndex ? 'current' : 'future';
              const reqs = index === 0 ? [] : getRankRequirements(pilot, index);
              const isNext = index === pilot.rankIndex + 1;
              return (
                <li className={`rank-item rank-item--${state}`} key={item.id}>
                  <div className="rank-item__marker" aria-hidden="true">
                    <span className="rank-item__dot">
                      {state === 'done' ? <Check size={16} /> : index === pilot.rankIndex ? item.short : index + 1}
                    </span>
                    {index < RANKS.length - 1 && <span className="rank-item__line" />}
                  </div>
                  <article className={`card rank-card ${state === 'current' ? 'rank-card--current' : ''}`}>
                    <div className="rank-card__head">
                      <div>
                        <div className="rank-card__kicker mono">
                          Rank {String(index + 1).padStart(2, '0')}
                          {state === 'current' && <span className="tag tag--brand">Current rank</span>}
                          {state === 'done' && <span className="tag tag--good">Achieved</span>}
                          {isNext && <span className="tag tag--ink">Next up</span>}
                          {state === 'future' && !isNext && <span className="tag tag--outline">Locked</span>}
                        </div>
                        <h3 className="rank-card__name">{item.name}</h3>
                        <p className="rank-card__desc">{item.description}</p>
                      </div>
                      <div className="rank-card__pay">
                        <div>
                          <span>Pay multiplier</span>
                          <strong>x{item.payMultiplier.toFixed(2)}</strong>
                        </div>
                        <div>
                          <span>Promotion bonus</span>
                          <strong>{item.promotionBonus > 0 ? formatMoney(item.promotionBonus) : '—'}</strong>
                        </div>
                      </div>
                    </div>

                    {index === 0 ? (
                      <p className="rank-card__entry">Entry rank — no minimum hours, sectors, landings or ratings. Every pilot starts here.</p>
                    ) : (
                      <div className="rank-reqs">
                        {reqs.map((req) => (
                          <div className={`rank-req ${req.met ? 'rank-req--met' : ''}`} key={req.key}>
                            <span className="rank-req__icon">
                              {req.met ? <CheckCircle size={15} /> : <Circle size={15} />}
                            </span>
                            <div>
                              <strong>{req.label}</strong>
                              <small className="mono">{req.detail}</small>
                            </div>
                          </div>
                        ))}
                      </div>
                    )}

                    {state === 'current' && next.nextRank && (
                      <div className="rank-card__progress">
                        <div className="rank-card__progress-row">
                          <span>Progress to {next.nextRank.name}</span>
                          <strong className="mono">{next.progress}%</strong>
                        </div>
                        <div className="rank-card__progress-bar">
                          <i style={{ width: `${next.progress}%` }} />
                        </div>
                      </div>
                    )}
                  </article>
                </li>
              );
            })}
          </ol>
        </div>
      )}

      <Modal
        open={Boolean(selectedOffer && selectedAirline)}
        onClose={() => setSelectedOffer(null)}
        kicker="Contract offer"
        title={selectedAirline ? `Sign with ${selectedAirline.name}` : 'Contract offer'}
        size="md"
        footer={
          <>
            <button type="button" className="btn btn--outline" onClick={() => setSelectedOffer(null)}>
              Not yet
            </button>
            <button type="button" className="btn btn--primary" onClick={handleAccept}>
              Accept &amp; sign <ArrowRight size={16} />
            </button>
          </>
        }
      >
        {selectedOffer && selectedAirline && (
          <div className="offer-modal">
            <div className="offer-modal__airline">
              <AirlineMark airline={selectedAirline} size="lg" />
              <div>
                <strong>{selectedAirline.name}</strong>
                <span>{selectedAirline.tagline}</span>
                <div className="offer-modal__tags">
                  <span className="tag tag--brand">{TIER_LABEL[selectedAirline.tier]}</span>
                  <span className="tag tag--neutral">{selectedAirline.cargo ? <Package size={11} /> : <Users size={11} />} {selectedAirline.cargo ? 'Cargo' : 'Passenger'}</span>
                  <span className="tag tag--neutral">{selectedAirline.region}</span>
                </div>
              </div>
            </div>

            <p className="offer-modal__desc">{selectedAirline.description}</p>

            <div className="offer-modal__grid">
              <div>
                <span>Role</span>
                <strong>{selectedOffer.role}</strong>
                <small>{getRank(pilot.rankIndex).name}</small>
              </div>
              <div>
                <span>Base</span>
                <strong>{selectedOffer.baseIata}</strong>
                <small>{getAirport(selectedOffer.baseIata)?.name ?? ''}</small>
              </div>
              <div>
                <span>Assigned aircraft</span>
                <strong>{AIRCRAFT[selectedOffer.aircraftCode]?.name ?? selectedOffer.aircraftCode}</strong>
                <small className="mono">{selectedOffer.aircraftCode}</small>
              </div>
              <div>
                <span>Pay factor</span>
                <strong>x{selectedOffer.payMultiplier.toFixed(2)}</strong>
                <small>Multiplies base sector pay</small>
              </div>
            </div>

            <div className="offer-modal__bonus">
              <span><ShieldCheck size={15} /> Signing bonus, paid immediately</span>
              <strong>+{formatMoney(selectedOffer.signingBonus)}</strong>
            </div>

            <ul className="offer-modal__reqs">
              {selectedOffer.requirements.map((req) => (
                <li key={req.label}>
                  <CheckCircle size={15} />
                  <div>
                    <strong>{req.label}</strong>
                    <small>{req.detail}</small>
                  </div>
                </li>
              ))}
            </ul>

            {currentAirline && (
              <div className="callout callout--warn">
                <Lock size={15} />
                <span>
                  Signing ends your time at <strong>{currentAirline.name}</strong>. Your base moves to {selectedOffer.baseIata}, your
                  schedule switches to {selectedAirline.name} routes, and your new {selectedOffer.role.toLowerCase()} contract starts
                  now. Hours, ratings, logbook and balance stay with you.
                </span>
              </div>
            )}
            {signError && (
              <div className="callout callout--bad" role="alert">
                <Circle size={15} />
                <span>{signError}</span>
              </div>
            )}
          </div>
        )}
      </Modal>
    </>
  );
}

function OfferCard({ offer, onReview }: { offer: Offer; onReview: () => void }) {
  const airline = getAirline(offer.airlineId);
  if (!airline) return null;
  return (
    <article className="card offer-card">
      <div className="offer-card__head">
        <AirlineMark airline={airline} size="lg" />
        <div className="offer-card__identity">
          <h3>{airline.name}</h3>
          <p>{airline.tagline}</p>
        </div>
        <span className="tag tag--brand">{TIER_LABEL[airline.tier]}</span>
      </div>
      <p className="offer-card__desc">{airline.description}</p>
      <div className="offer-card__tags">
        <span className="tag tag--neutral">{airline.cargo ? <Package size={11} /> : <Users size={11} />} {airline.cargo ? 'Cargo' : 'Passenger'}</span>
        <span className="tag tag--neutral">{airline.region}</span>
        <span className="tag tag--outline">x{airline.payMultiplier.toFixed(2)} pay factor</span>
      </div>
      <dl className="offer-facts">
        <div>
          <dt>Role</dt>
          <dd>{offer.role}</dd>
        </div>
        <div>
          <dt>Base</dt>
          <dd>{offer.baseIata} · {getAirport(offer.baseIata)?.city ?? ''}</dd>
        </div>
        <div>
          <dt>Assigned aircraft</dt>
          <dd>{AIRCRAFT[offer.aircraftCode]?.name ?? offer.aircraftCode}</dd>
        </div>
        <div>
          <dt>Hubs</dt>
          <dd>{airline.hubs.join(' · ')}</dd>
        </div>
      </dl>
      <div className="offer-card__bonus">
        <span>Signing bonus</span>
        <strong>+{formatMoney(offer.signingBonus)}</strong>
      </div>
      <button type="button" className="btn btn--primary btn--block offer-card__btn" onClick={onReview}>
        Review offer <ArrowRight size={15} />
      </button>
    </article>
  );
}

function TargetCard({ offer }: { offer: Offer }) {
  const airline: Airline | null = getAirline(offer.airlineId);
  if (!airline) return null;
  return (
    <article className="card target-card">
      <div className="target-card__head">
        <AirlineMark airline={airline} size="md" />
        <div>
          <h3>{airline.name}</h3>
          <p>{airline.tagline}</p>
        </div>
        <span className="tag tag--outline">{TIER_LABEL[airline.tier]}</span>
      </div>
      <ul className="target-card__reqs">
        {offer.requirements.map((req) => (
          <li key={req.label} className={req.met ? 'is-met' : 'is-missing'}>
            {req.met ? <CheckCircle size={15} /> : <Circle size={15} />}
            <div>
              <strong>{req.label}</strong>
              <small>{req.detail}</small>
            </div>
          </li>
        ))}
      </ul>
      <div className="target-card__foot">
        <span className="mono">x{airline.payMultiplier.toFixed(2)} pay factor</span>
        <span className="tag tag--neutral"><Lock size={11} /> {offer.blockers.length} requirement{offer.blockers.length === 1 ? '' : 's'} missing</span>
      </div>
    </article>
  );
}

export default CareerView;
