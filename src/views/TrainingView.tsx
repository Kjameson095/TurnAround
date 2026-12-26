import { useMemo, useState } from 'react';
import {
  ArrowRight,
  Award,
  BadgeCheck,
  CheckCircle,
  Clock,
  GraduationCap,
  Lock,
  Plane,
  ShieldCheck,
  Sparkles,
  Wallet,
} from 'lucide-react';
import type { CareerState, Rank, TypeRating, ViewId } from '../types';
import { AIRLINES_BY_ID } from '../data/airlines';
import { AIRCRAFT, RATINGS_BY_ID, TYPE_RATINGS } from '../data/fleet';
import { RANKS } from '../data/ranks';
import { formatMoney } from '../lib/aviation';
import { RECURRENT_COST, completeRecurrentTraining, completeTypeRating, currencyStatus, getTrackOffers, ratingEligibility, type RatingEligibility } from '../lib/career';
import { Modal, PageHeader } from '../components/ui';

interface TrainingViewProps {
  career: CareerState;
  onCareerChange: (state: CareerState) => void;
  toast: (message: string, tone?: 'success' | 'error' | 'info') => void;
  onOpenCareerRanks: () => void;
  onNavigate: (view: ViewId) => void;
}

interface IssuedState {
  rating: TypeRating;
  promotions: Rank[];
}

export function TrainingView({
  career,
  onCareerChange,
  toast,
  onOpenCareerRanks,
  onNavigate,
}: TrainingViewProps) {
  const pilot = career.pilot;
  const [reviewId, setReviewId] = useState<string | null>(null);
  const [issued, setIssued] = useState<IssuedState | null>(null);
  const [enrolError, setEnrolError] = useState<string | null>(null);

  const trackOffers = useMemo(() => getTrackOffers(career), [career]);
  const switchRequirements = useMemo(
    () => new Map(trackOffers.map((offer) => [offer.requiredRatingId, offer])),
    [trackOffers],
  );
  const allTrackRatings = useMemo(
    () =>
      TYPE_RATINGS.filter(
        (rating) => rating.uses.includes(pilot.focus) || switchRequirements.has(rating.id),
      ),
    [pilot.focus, switchRequirements],
  );

  const trackRatings = useMemo(() => {
    const weights = { open: 0, owned: 1, locked: 2 } as const;
    const items = allTrackRatings.map((rating) => {
      const eligibility = ratingEligibility(career, rating.id);
      const owned = pilot.ratingIds.includes(rating.id);
      const status: keyof typeof weights = owned ? 'owned' : eligibility.eligible ? 'open' : 'locked';
      return { rating, eligibility, owned, status };
    });
    return items.sort((a, b) => {
      if (weights[a.status] !== weights[b.status]) return weights[a.status] - weights[b.status];
      return a.rating.cost - b.rating.cost;
    });
  }, [career, allTrackRatings, pilot.ratingIds]);

  const trainingSpend = career.ledger
    .filter((entry) => entry.type === 'training' && entry.amount < 0)
    .reduce((sum, entry) => sum + Math.abs(entry.amount), 0);
  const openCount = trackRatings.filter((item) => item.status === 'open').length;
  const missingSwitchOffers = trackOffers.filter((offer) => !offer.eligible);
  const switchLicenseNames = Array.from(
    new Set(
      missingSwitchOffers.map(
        (offer) => RATINGS_BY_ID[offer.requiredRatingId]?.name ?? offer.requiredRatingId,
      ),
    ),
  );
  const ownedTracked = pilot.ratingIds.length;
  const nextMajorUnlock = pilot.ratingIds.length < 2 ? 2 - pilot.ratingIds.length : 0;
  const cheapestEntry = [...TYPE_RATINGS]
    .filter((rating) => rating.uses.includes(pilot.focus) && rating.minRank === 0)
    .sort((a, b) => a.cost - b.cost)[0] ?? null;

  const reviewItem = trackRatings.find((item) => item.rating.id === reviewId) ?? null;
  const reviewSwitchOffer = reviewItem ? switchRequirements.get(reviewItem.rating.id) ?? null : null;
  const reviewOffTrack = Boolean(reviewItem && reviewSwitchOffer && !reviewItem.rating.uses.includes(pilot.focus));
  const currency = currencyStatus(career, new Date().toISOString());
  const needsRecurrent = Boolean(pilot.employerId) && !currency.current;

  function handleRecurrent() {
    try {
      const next = completeRecurrentTraining(career);
      onCareerChange(next);
      toast(`Recurrent training complete. You are landing current again and earned +200 XP.`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not complete recurrent training.', 'error');
    }
  }

  function closeModal() {
    setReviewId(null);
    setIssued(null);
    setEnrolError(null);
  }

  function handleEnrol(rating: TypeRating) {
    try {
      setEnrolError(null);
      const result = completeTypeRating(career, rating.id);
      onCareerChange(result.state);
      setIssued({ rating: result.rating, promotions: result.promotions });
      toast(`Type rating issued: ${rating.name}.`, 'success');
    } catch (error) {
      setEnrolError(error instanceof Error ? error.message : 'Enrollment failed.');
    }
  }

  const modalOpen = Boolean(reviewId || issued);

  return (
    <>
      <PageHeader
        kicker="Academy · Type ratings"
        title="Training"
        subtitle={
          <>
            Type ratings decide which aircraft you can fly and which airlines will hire you. You hold{' '}
            <strong>{ownedTracked}</strong> rating{ownedTracked === 1 ? '' : 's'}; entry ratings are open from Cadet rank,
            and widebody or freighter ratings need more experience. All ratings on your track are shown below.
          </>
        }
        actions={
          <div className="training-wallet">
            <span className="training-wallet__icon"><Wallet size={18} /></span>
            <div>
              <span>Available funds</span>
              <strong>{formatMoney(pilot.balance)}</strong>
            </div>
            <button type="button" className="btn btn--outline btn--sm" onClick={onOpenCareerRanks}>
              Rank requirements <ArrowRight size={14} />
            </button>
          </div>
        }
      />

      {pilot.employerId && (
        <div className={`callout ${needsRecurrent ? 'callout--warn' : 'callout--info'} training-note`}>
          <ShieldCheck size={16} />
          <span>
            <strong>{needsRecurrent ? 'Landing currency lapsed.' : 'Landing currency: current.'}</strong> {currency.detail}.{' '}
            {needsRecurrent
              ? `Complete a recurrent training line check for ${formatMoney(RECURRENT_COST)} to fly again.`
              : 'Keep at least 3 telemetry-verified landings in any 90-day window.'}
            {needsRecurrent && (
              <span style={{ display: 'block', marginTop: 9 }}>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  disabled={pilot.balance < RECURRENT_COST}
                  onClick={handleRecurrent}
                >
                  Complete recurrent line check · {formatMoney(RECURRENT_COST)}
                </button>
              </span>
            )}
          </span>
        </div>
      )}

      <div className="training-stats">
        <div className="training-stat card">
          <span className="training-stat__icon"><BadgeCheck size={18} /></span>
          <div>
            <span>Ratings on your licence</span>
            <strong>{ownedTracked}<small> / {TYPE_RATINGS.length} total</small></strong>
          </div>
        </div>
        <div className="training-stat card">
          <span className="training-stat__icon"><GraduationCap size={18} /></span>
          <div>
            <span>Open for enrollment</span>
            <strong>
              {openCount}
              <small>{switchRequirements.size > 0 ? ' incl. switch licences' : ` on your ${pilot.focus} track`}</small>
            </strong>
          </div>
        </div>
        <div className="training-stat card">
          <span className="training-stat__icon"><Award size={18} /></span>
          <div>
            <span>Invested in training</span>
            <strong>{formatMoney(trainingSpend)}</strong>
          </div>
        </div>
        <div className="training-stat card">
          <span className="training-stat__icon"><ShieldCheck size={18} /></span>
          <div>
            <span>Major carrier minimum</span>
            <strong>{ownedTracked >= 2 ? 'Met' : `${nextMajorUnlock} more needed`}</strong>
          </div>
        </div>
      </div>

      {trackOffers.length > 0 && (
        <div className="callout callout--brand training-note">
          <GraduationCap size={16} />
          <span>
            <strong>{missingSwitchOffers.length > 0 ? 'Track switch licences needed.' : 'Track switch offers ready.'}</strong>{' '}
            {missingSwitchOffers.length > 0
              ? `Buy ${switchLicenseNames.join(', ')} in the Academy to accept your cross-track offer${trackOffers.length === 1 ? '' : 's'} in the Airline office.`
              : `Your cross-track offer${trackOffers.length === 1 ? '' : 's'} can be reviewed in the Airline office.`}{' '}
            Your progress stays saved.{' '}
            <button type="button" className="text-link" onClick={() => onNavigate('career')}>
              View offers
            </button>
          </span>
        </div>
      )}

      {pilot.ratingIds.length === 0 ? (
        <div className="callout callout--brand training-note">
          <Sparkles size={16} />
          <span>
            <strong>Start here.</strong> You are a Cadet with {formatMoney(pilot.balance)} in your training fund. Enroll in an
            entry-level {pilot.focus} rating below; once it is issued, airlines in the Airline office can offer you a job.
            {cheapestEntry ? ` Entry courses start at ${formatMoney(cheapestEntry.cost)}.` : ''} All ratings on your
            track are shown.
          </span>
        </div>
      ) : (pilot.startPath || pilot.path === 'regional') && ownedTracked < 2 ? (
        <div className="callout callout--info training-note">
          <CheckCircle size={16} />
          <span>
            <strong>Your first rating is in hand.</strong> Add a second rating to meet the Captain requirement for major
            carriers, or train on a bigger type as you climb the ranks. Each new rating can unlock more routes at your airline.
          </span>
        </div>
      ) : null}

      <div className="rating-grid">
        {trackRatings.map(({ rating, eligibility, owned, status }) => {
          const covers = rating.covers.map((code) => AIRCRAFT[code]).filter(Boolean);
          const switchOffer = switchRequirements.get(rating.id) ?? null;
          const offTrack = Boolean(switchOffer && !rating.uses.includes(pilot.focus));
          const switchRequired = Boolean(switchOffer && !owned);
          const ratingTrack = offTrack ? switchOffer!.toFocus : pilot.focus;
          const airlinesUsing = Object.values(AIRLINES_BY_ID).filter(
            (airline) => airline.cargo === (ratingTrack === 'cargo') && airline.fleet.some((code) => rating.covers.includes(code)),
          ).length;
          return (
            <article className={`card rating-card rating-card--${status}`} key={rating.id}>
              <div className="rating-card__top">
                <span className="rating-card__code mono">{rating.short}</span>
                {owned ? (
                  <span className="tag tag--good"><BadgeCheck size={11} /> On your licence</span>
                ) : eligibility.eligible ? (
                  <span className="tag tag--brand">Open for enrollment</span>
                ) : (
                  <span className="tag tag--outline"><Lock size={11} /> Locked</span>
                )}
              </div>
              <h3 className="rating-card__name">{rating.name}</h3>
              {switchRequired && (
                <p className="rating-card__reason">
                  {offTrack ? 'Required' : 'Also required'} for your {switchOffer!.toFocus} track switch offer. Buy this
                  licence to accept it in the Airline office.
                </p>
              )}
              <p className="rating-card__desc">{rating.description}</p>

              <div className="rating-card__covers">
                <span className="rating-card__label">Covers aircraft</span>
                <div className="rating-card__aircraft">
                  {covers.map((aircraft) => (
                    <span className="plane-chip" key={aircraft.code} title={aircraft.name}>
                      <Plane size={11} /> <strong className="mono">{aircraft.code}</strong> {aircraft.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rating-card__covers">
                <span className="rating-card__label">Recognized MSFS aircraft</span>
                <div className="rating-card__aircraft">
                  {rating.simModels.map((model) => (
                    <span className="plane-chip" key={model.name} title={`${model.name} — ${model.source} MSFS aircraft`}>
                      <Plane size={11} /> {model.name}{' '}
                      <small className="rating-card__addon-source">
                        {model.source === 'freeware' ? 'Freeware' : model.source === 'payware' ? 'Payware' : model.source === 'included' ? 'Included' : 'Add-on'}
                      </small>
                    </span>
                  ))}
                </div>
              </div>

              <div className="rating-card__meta">
                <span><Clock size={13} /> {rating.durationWeeks}-week course</span>
                <span><Plane size={13} /> {covers.length} aircraft type{covers.length === 1 ? '' : 's'}</span>
                <span><Award size={13} /> {airlinesUsing} airline{airlinesUsing === 1 ? '' : 's'}</span>
              </div>

              <div className="rating-card__req">
                {rating.minRank > 0 ? (
                  <>
                    <Lock size={13} />
                    <span>Requires <strong>{RANKS[rating.minRank]?.name ?? 'higher rank'}</strong> rank</span>
                  </>
                ) : (
                  <>
                    <CheckCircle size={13} />
                    <span>No rank minimum · open to Cadets</span>
                  </>
                )}
              </div>

              {status === 'locked' && !eligibility.eligible && (
                <p className="rating-card__reason">{eligibility.reasons[0]}</p>
              )}

              <div className="rating-card__foot">
                <div className="rating-card__cost">
                  <span>Course cost</span>
                  <strong>{owned ? 'Paid' : formatMoney(rating.cost)}</strong>
                </div>
                {owned ? (
                  <button type="button" className="btn btn--outline btn--block" disabled>
                    <BadgeCheck size={15} /> On your licence
                  </button>
                ) : eligibility.eligible ? (
                  <button
                    type="button"
                    className="btn btn--primary btn--block"
                    onClick={() => {
                      setEnrolError(null);
                      setIssued(null);
                      setReviewId(rating.id);
                    }}
                  >
                    Enroll — {formatMoney(rating.cost)} <ArrowRight size={15} />
                  </button>
                ) : (
                  <button type="button" className="btn btn--outline btn--block" disabled>
                    <Lock size={14} /> Not available yet
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <p className="training-footnote">
        The Academy is simulated instantly: enrollment deducts the course cost, adds the rating to your licence and applies any
        promotion you have earned. Type ratings never expire.
      </p>

      <Modal
        open={modalOpen}
        onClose={closeModal}
        kicker={issued ? 'Academy · Graduation' : 'Academy · Enrollment'}
        title={issued ? 'Type rating issued' : reviewItem ? `Enroll in ${reviewItem.rating.name}?` : 'Enrollment'}
        size="md"
        footer={
          issued ? (
            <>
              {issued.promotions.length > 0 && (
                <button
                  type="button"
                  className="btn btn--outline"
                  onClick={() => {
                    closeModal();
                    onOpenCareerRanks();
                  }}
                >
                  View rank ladder
                </button>
              )}
              <button type="button" className="btn btn--primary" onClick={closeModal}>
                Done
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn--outline" onClick={closeModal}>
                Cancel
              </button>
              <button
                type="button"
                className="btn btn--primary"
                disabled={!reviewItem?.eligibility.eligible}
                onClick={() => reviewItem && handleEnrol(reviewItem.rating)}
              >
                Enroll &amp; pay {reviewItem ? formatMoney(reviewItem.rating.cost) : ''} <ArrowRight size={15} />
              </button>
            </>
          )
        }
      >
        {issued ? (
          <div className="issued">
            <div className="issued__badge">
              <GraduationCap size={30} />
            </div>
            <h3>{issued.rating.name}</h3>
            <p className="issued__covers">{issued.rating.aircraftNote}</p>
            <div className="issued__chips">
              {issued.rating.covers.map((code) => (
                <span className="plane-chip" key={code}>
                  <Plane size={11} /> <strong className="mono">{code}</strong> {AIRCRAFT[code]?.name ?? ''}
                </span>
              ))}
            </div>
            <div className="callout callout--good issued__cost">
              <CheckCircle size={15} />
              <span>
                <strong>{formatMoney(issued.rating.cost)}</strong> deducted from your balance. Remaining balance:{' '}
                <strong>{formatMoney(career.pilot.balance)}</strong>. The rating is now on your licence.
              </span>
            </div>
            {issued.promotions.length > 0 && (
              <div className="issued__promo">
                <span className="issued__promo-icon"><Award size={22} /></span>
                <div>
                  <span className="eyebrow eyebrow--plain">Promotion</span>
                  <strong>
                    {issued.promotions.map((promo) => promo.name).join(' → ')}
                  </strong>
                  <p>
                    Promotion bonus{' '}
                    {formatMoney(issued.promotions.reduce((sum, promo) => sum + promo.promotionBonus, 0))} has been paid. Your new
                    rank and pay multiplier are active.
                  </p>
                </div>
              </div>
            )}
            {!pilot.employerId && (
              <div className="issued__next">
                <p>
                  Your first type rating unlocks airline offers on the {pilot.focus} track. Head to the Airline office to sign
                  with a carrier.
                </p>
                <button
                  type="button"
                  className="btn btn--ink btn--sm"
                  onClick={() => {
                    closeModal();
                    onNavigate('career');
                  }}
                >
                  View airline offers <ArrowRight size={14} />
                </button>
              </div>
            )}
          </div>
        ) : reviewItem ? (
          <div className="enrol">
            <div className="enrol__head">
              <span className="rating-card__code mono">{reviewItem.rating.short}</span>
              <div>
                <strong>{reviewItem.rating.name}</strong>
                <span>{reviewItem.rating.aircraftNote} · {reviewItem.rating.durationWeeks}-week course</span>
              </div>
            </div>
            <p className="muted">{reviewItem.rating.description}</p>
            <div className="enrol__grid">
              <div>
                <span>Course cost</span>
                <strong>{formatMoney(reviewItem.rating.cost)}</strong>
                <small>Balance after: {formatMoney(pilot.balance - reviewItem.rating.cost)}</small>
              </div>
              <div>
                <span>Rank after course</span>
                <strong>{RANKS[pilot.rankIndex]?.name}</strong>
                <small>Any earned promotion applies at once</small>
              </div>
            </div>
            <ul className="enrol__reqs">
              {reviewItem.eligibility.eligible ? (
                <>
                  <li>
                    <CheckCircle size={15} /> Track:{' '}
                    {reviewOffTrack
                      ? `${reviewSwitchOffer!.toFocus === 'cargo' ? 'Cargo' : 'Passenger'} switch rating accepted`
                      : `${pilot.focus === 'cargo' ? 'Cargo' : 'Passenger'} rating accepted`}
                  </li>
                  <li><CheckCircle size={15} /> Sufficient funds ({formatMoney(pilot.balance)} available)</li>
                  <li><CheckCircle size={15} /> Rank requirement met ({RANKS[pilot.rankIndex]?.name})</li>
                </>
              ) : (
                reviewItem.eligibility.reasons.map((reason) => (
                  <li key={reason} className="is-missing"><Lock size={14} /> {reason}</li>
                ))
              )}
            </ul>
            <div className="callout callout--info">
              <ShieldCheck size={15} />
              <span>
                A rating adds the covered aircraft to your licence, unlocks them on your airline’s Flight board and can trigger a
                rank promotion if you now meet every requirement.
              </span>
            </div>
            {enrolError && (
              <div className="callout callout--bad" role="alert">
                <Lock size={15} /> {enrolError}
              </div>
            )}
          </div>
        ) : null}
      </Modal>

    </>
  );
}

export default TrainingView;
