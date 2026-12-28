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
import { t } from '../lib/i18n';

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

function addonSourceLabel(source: string): string {
  if (source === 'freeware') return t('train.source.freeware');
  if (source === 'payware') return t('train.source.payware');
  if (source === 'included') return t('train.source.included');
  return t('train.source.addon');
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
      toast(t('train.toast.recurrent'), 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : t('train.error.recurrent'), 'error');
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
      toast(t('train.toast.ratingIssued', { name: rating.name }), 'success');
    } catch (error) {
      setEnrolError(error instanceof Error ? error.message : t('train.error.enroll'));
    }
  }

  const modalOpen = Boolean(reviewId || issued);

  return (
    <>
      <PageHeader
        kicker={t('train.kicker')}
        title={t('train.title')}
        subtitle={
          <>
            {t('train.subtitle.lead')}{' '}
            <strong>{ownedTracked}</strong>{' '}
            {ownedTracked === 1 ? t('train.subtitle.one') : t('train.subtitle.many')}
          </>
        }
        actions={
          <div className="training-wallet">
            <span className="training-wallet__icon"><Wallet size={18} /></span>
            <div>
              <span>{t('train.wallet.available')}</span>
              <strong>{formatMoney(pilot.balance)}</strong>
            </div>
            <button type="button" className="btn btn--outline btn--sm" onClick={onOpenCareerRanks}>
              {t('train.wallet.ranks')} <ArrowRight size={14} />
            </button>
          </div>
        }
      />

      {pilot.employerId && (
        <div className={`callout ${needsRecurrent ? 'callout--warn' : 'callout--info'} training-note`}>
          <ShieldCheck size={16} />
          <span>
            <strong>{needsRecurrent ? t('train.recurrent.lapsed') : t('train.recurrent.current')}</strong>{' '}
            {currency.detail}.{' '}
            {needsRecurrent
              ? t('train.recurrent.complete', { cost: formatMoney(RECURRENT_COST) })
              : t('train.recurrent.keep')}
            {needsRecurrent && (
              <span style={{ display: 'block', marginTop: 9 }}>
                <button
                  type="button"
                  className="btn btn--primary btn--sm"
                  disabled={pilot.balance < RECURRENT_COST}
                  onClick={handleRecurrent}
                >
                  {t('train.recurrent.button', { cost: formatMoney(RECURRENT_COST) })}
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
            <span>{t('train.stat.ratings')}</span>
            <strong>{ownedTracked}<small>{t('train.stat.total', { total: TYPE_RATINGS.length })}</small></strong>
          </div>
        </div>
        <div className="training-stat card">
          <span className="training-stat__icon"><GraduationCap size={18} /></span>
          <div>
            <span>{t('train.stat.open')}</span>
            <strong>
              {openCount}
              <small>
                {switchRequirements.size > 0
                  ? t('train.stat.inclSwitch')
                  : t('train.stat.onTrack', {
                      track: t(pilot.focus === 'cargo' ? 'train.trackLower.cargo' : 'train.trackLower.passenger'),
                    })}
              </small>
            </strong>
          </div>
        </div>
        <div className="training-stat card">
          <span className="training-stat__icon"><Award size={18} /></span>
          <div>
            <span>{t('train.stat.invested')}</span>
            <strong>{formatMoney(trainingSpend)}</strong>
          </div>
        </div>
        <div className="training-stat card">
          <span className="training-stat__icon"><ShieldCheck size={18} /></span>
          <div>
            <span>{t('train.stat.major')}</span>
            <strong>
              {ownedTracked >= 2 ? t('train.stat.met') : t('train.stat.moreNeeded', { count: nextMajorUnlock })}
            </strong>
          </div>
        </div>
      </div>

      {trackOffers.length > 0 && (
        <div className="callout callout--brand training-note">
          <GraduationCap size={16} />
          <span>
            <strong>
              {missingSwitchOffers.length > 0 ? t('train.offers.licencesNeeded') : t('train.offers.ready')}
            </strong>{' '}
            {missingSwitchOffers.length > 0
              ? t(trackOffers.length === 1 ? 'train.offers.buyOne' : 'train.offers.buyMany', {
                  licences: switchLicenseNames.join(', '),
                })
              : t(trackOffers.length === 1 ? 'train.offers.reviewOne' : 'train.offers.reviewMany')}{' '}
            {t('train.offers.saved')}{' '}
            <button type="button" className="text-link" onClick={() => onNavigate('career')}>
              {t('train.offers.view')}
            </button>
          </span>
        </div>
      )}

      {pilot.ratingIds.length === 0 ? (
        <div className="callout callout--brand training-note">
          <Sparkles size={16} />
          <span>
            <strong>{t('train.start.title')}</strong>{' '}
            {t('train.start.text', {
              balance: formatMoney(pilot.balance),
              track: t(pilot.focus === 'cargo' ? 'train.trackLower.cargo' : 'train.trackLower.passenger'),
            })}{' '}
            {cheapestEntry ? `${t('train.start.cheapest', { cost: formatMoney(cheapestEntry.cost) })} ` : ''}
            {t('train.start.allShown')}
          </span>
        </div>
      ) : (pilot.startPath || pilot.path === 'regional') && ownedTracked < 2 ? (
        <div className="callout callout--info training-note">
          <CheckCircle size={16} />
          <span>
            <strong>{t('train.first.title')}</strong> {t('train.first.text')}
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
                  <span className="tag tag--good"><BadgeCheck size={11} /> {t('train.card.onLicence')}</span>
                ) : eligibility.eligible ? (
                  <span className="tag tag--brand">{t('train.card.open')}</span>
                ) : (
                  <span className="tag tag--outline"><Lock size={11} /> {t('train.card.locked')}</span>
                )}
              </div>
              <h3 className="rating-card__name">{rating.name}</h3>
              {switchRequired && (
                <p className="rating-card__reason">
                  {t(offTrack ? 'train.card.switchRequired' : 'train.card.switchAlsoRequired', {
                    track: t(
                      switchOffer!.toFocus === 'cargo' ? 'train.trackLower.cargo' : 'train.trackLower.passenger',
                    ),
                  })}
                </p>
              )}
              <p className="rating-card__desc">{rating.description}</p>

              <div className="rating-card__covers">
                <span className="rating-card__label">{t('train.card.covers')}</span>
                <div className="rating-card__aircraft">
                  {covers.map((aircraft) => (
                    <span className="plane-chip" key={aircraft.code} title={aircraft.name}>
                      <Plane size={11} /> <strong className="mono">{aircraft.code}</strong> {aircraft.name}
                    </span>
                  ))}
                </div>
              </div>

              <div className="rating-card__covers">
                <span className="rating-card__label">{t('train.card.recognized')}</span>
                <div className="rating-card__aircraft">
                  {rating.simModels.map((model) => (
                    <span
                      className="plane-chip"
                      key={model.name}
                      title={t('train.card.modelTitle', { name: model.name, source: addonSourceLabel(model.source) })}
                    >
                      <Plane size={11} /> {model.name}{' '}
                      <small className="rating-card__addon-source">{addonSourceLabel(model.source)}</small>
                    </span>
                  ))}
                </div>
              </div>

              <div className="rating-card__meta">
                <span><Clock size={13} /> {t('train.card.duration', { weeks: rating.durationWeeks })}</span>
                <span>
                  <Plane size={13} />{' '}
                  {covers.length === 1
                    ? t('train.card.aircraftOne')
                    : t('train.card.aircraftMany', { count: covers.length })}
                </span>
                <span>
                  <Award size={13} />{' '}
                  {airlinesUsing === 1
                    ? t('train.card.airlineOne')
                    : t('train.card.airlineMany', { count: airlinesUsing })}
                </span>
              </div>

              <div className="rating-card__req">
                {rating.minRank > 0 ? (
                  <>
                    <Lock size={13} />
                    <span>
                      {t('train.card.requiresLead')}{' '}
                      <strong>{RANKS[rating.minRank]?.name ?? t('train.card.higherRank')}</strong>{' '}
                      {t('train.card.requiresTail')}
                    </span>
                  </>
                ) : (
                  <>
                    <CheckCircle size={13} />
                    <span>{t('train.card.noMinimum')}</span>
                  </>
                )}
              </div>

              {status === 'locked' && !eligibility.eligible && (
                <p className="rating-card__reason">{eligibility.reasons[0]}</p>
              )}

              <div className="rating-card__foot">
                <div className="rating-card__cost">
                  <span>{t('train.card.cost')}</span>
                  <strong>{owned ? t('train.card.paid') : formatMoney(rating.cost)}</strong>
                </div>
                {owned ? (
                  <button type="button" className="btn btn--outline btn--block" disabled>
                    <BadgeCheck size={15} /> {t('train.card.onLicence')}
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
                    {t('train.card.enroll', { cost: formatMoney(rating.cost) })} <ArrowRight size={15} />
                  </button>
                ) : (
                  <button type="button" className="btn btn--outline btn--block" disabled>
                    <Lock size={14} /> {t('train.card.notAvailable')}
                  </button>
                )}
              </div>
            </article>
          );
        })}
      </div>

      <p className="training-footnote">{t('train.footnote')}</p>

      <Modal
        open={modalOpen}
        onClose={closeModal}
        kicker={issued ? t('train.modal.kickerIssued') : t('train.modal.kickerEnroll')}
        title={
          issued
            ? t('train.modal.titleIssued')
            : reviewItem
              ? t('train.modal.titleEnroll', { rating: reviewItem.rating.name })
              : t('train.modal.titleEnrollment')
        }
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
                  {t('train.modal.viewRanks')}
                </button>
              )}
              <button type="button" className="btn btn--primary" onClick={closeModal}>
                {t('train.modal.done')}
              </button>
            </>
          ) : (
            <>
              <button type="button" className="btn btn--outline" onClick={closeModal}>
                {t('common.cancel')}
              </button>
              <button
                type="button"
                className="btn btn--primary"
                disabled={!reviewItem?.eligibility.eligible}
                onClick={() => reviewItem && handleEnrol(reviewItem.rating)}
              >
                {t('train.modal.enrollPay', { cost: reviewItem ? formatMoney(reviewItem.rating.cost) : '' })}{' '}
                <ArrowRight size={15} />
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
                <strong>{formatMoney(issued.rating.cost)}</strong> {t('train.issued.deductedFrom')}{' '}
                <strong>{formatMoney(career.pilot.balance)}</strong>
                {t('train.issued.licenceNote')}
              </span>
            </div>
            {issued.promotions.length > 0 && (
              <div className="issued__promo">
                <span className="issued__promo-icon"><Award size={22} /></span>
                <div>
                  <span className="eyebrow eyebrow--plain">{t('train.issued.promotion')}</span>
                  <strong>
                    {issued.promotions.map((promo) => promo.name).join(' → ')}
                  </strong>
                  <p>
                    {t('train.issued.promoText', {
                      amount: formatMoney(issued.promotions.reduce((sum, promo) => sum + promo.promotionBonus, 0)),
                    })}
                  </p>
                </div>
              </div>
            )}
            {!pilot.employerId && (
              <div className="issued__next">
                <p>
                  {t('train.issued.nextText', {
                    track: t(pilot.focus === 'cargo' ? 'train.trackLower.cargo' : 'train.trackLower.passenger'),
                  })}
                </p>
                <button
                  type="button"
                  className="btn btn--ink btn--sm"
                  onClick={() => {
                    closeModal();
                    onNavigate('career');
                  }}
                >
                  {t('train.issued.viewOffers')} <ArrowRight size={14} />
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
                <span>
                  {t('train.enrol.headMeta', {
                    note: reviewItem.rating.aircraftNote,
                    weeks: reviewItem.rating.durationWeeks,
                  })}
                </span>
              </div>
            </div>
            <p className="muted">{reviewItem.rating.description}</p>
            <div className="enrol__grid">
              <div>
                <span>{t('train.enrol.cost')}</span>
                <strong>{formatMoney(reviewItem.rating.cost)}</strong>
                <small>
                  {t('train.enrol.balanceAfter', { amount: formatMoney(pilot.balance - reviewItem.rating.cost) })}
                </small>
              </div>
              <div>
                <span>{t('train.enrol.rankAfter')}</span>
                <strong>{RANKS[pilot.rankIndex]?.name}</strong>
                <small>{t('train.enrol.promoNote')}</small>
              </div>
            </div>
            <ul className="enrol__reqs">
              {reviewItem.eligibility.eligible ? (
                <>
                  <li>
                    <CheckCircle size={15} /> {t('train.enrol.track')}{' '}
                    {reviewOffTrack
                      ? t('train.enrol.switchRating', {
                          track: t(
                            reviewSwitchOffer!.toFocus === 'cargo' ? 'train.track.cargo' : 'train.track.passenger',
                          ),
                        })
                      : t('train.enrol.ratingAccepted', {
                          track: t(pilot.focus === 'cargo' ? 'train.track.cargo' : 'train.track.passenger'),
                        })}
                  </li>
                  <li>
                    <CheckCircle size={15} /> {t('train.enrol.funds', { amount: formatMoney(pilot.balance) })}
                  </li>
                  <li>
                    <CheckCircle size={15} />{' '}
                    {t('train.enrol.rankMet', { rank: RANKS[pilot.rankIndex]?.name ?? '' })}
                  </li>
                </>
              ) : (
                reviewItem.eligibility.reasons.map((reason) => (
                  <li key={reason} className="is-missing"><Lock size={14} /> {reason}</li>
                ))
              )}
            </ul>
            <div className="callout callout--info">
              <ShieldCheck size={15} />
              <span>{t('train.enrol.info')}</span>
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
