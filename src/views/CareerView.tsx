import { useEffect, useMemo, useState } from 'react';
import {
  ArrowLeftRight,
  ArrowRight,
  Award,
  Briefcase,
  Check,
  CheckCircle,
  Circle,
  Crown,
  Globe,
  GraduationCap,
  Lock,
  MapPin,
  Package,
  PlaneTakeoff,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Timer,
  TrendingUp,
  Trophy,
  Users,
  Wallet,
  type LucideIcon,
} from 'lucide-react';
import type { Airline, CareerState, Offer, TrackOffer, ViewId } from '../types';
import { getAirport } from '../data/airports';
import { ACCEPTANCE_LABEL, FLYING_REGIONS, fastTrackPartners, getAirline } from '../data/airlines';
import { AIRCRAFT, RATINGS_BY_ID } from '../data/fleet';
import { RANKS, TIER_LABEL } from '../data/ranks';
import { careerStartLabel } from '../data/starting';
import {
  REGIONAL_PATHWAY_BONUS,
  formatDate,
  formatMoney,
  formatSignedMoney,
  pathwayPayMultiplier,
  tailNumberFor,
} from '../lib/aviation';
import {
  BASE_HIGH_SENIORITY,
  BASE_MEDIUM_SENIORITY,
  TRACK_OFFER_REFRESH_SECTORS,
  TRACK_SWITCH_COOLDOWN_SECTORS,
  acceptOffer,
  acceptTrackOffer,
  applyToAirlines,
  declineTrackOffer,
  baseDemandFor,
  baseDemandLabel,
  baseSeniorityRequirement,
  getApplicationChoices,
  getOffers,
  getRank,
  getTrackOffers,
  getRankRequirements,
  landingAverage,
  nextRankInfo,
  pilotPerformance,
  requestBaseTransfer,
  roleTitleFor,
  seniorityPoints,
  trackOfferRefreshIn,
  trackSwitchCooldownRemaining,
  updatePreferredRegions,
} from '../lib/career';
import { getAchievements, unlockedAchievementCount, type AchievementIcon } from '../lib/achievements';
import { regionLabel, t } from '../lib/i18n';
import { AirlineMark, EmptyState, Modal, PageHeader } from '../components/ui';

interface CareerViewProps {
  career: CareerState;
  onCareerChange: (state: CareerState) => void;
  tab: 'offers' | 'switch' | 'ranks' | 'achievements';
  onTabChange: (tab: 'offers' | 'switch' | 'ranks' | 'achievements') => void;
  onNavigate: (view: ViewId) => void;
  toast: (message: string, tone?: 'success' | 'error' | 'info') => void;
}

const ACHIEVEMENT_ICONS: Record<AchievementIcon, LucideIcon> = {
  license: GraduationCap,
  contract: Briefcase,
  plane: PlaneTakeoff,
  sectors: Award,
  hours: Timer,
  rank: TrendingUp,
  captain: Crown,
  landing: Sparkles,
  switch: ArrowLeftRight,
  pay: Wallet,
};

function tierSteps(focus: 'passenger' | 'cargo'): { value: number; label: string; sub: string }[] {
  if (focus === 'cargo') {
    return [
      { value: 1, label: t('career.tier.regionalCargo.label'), sub: t('career.tier.regionalCargo.sub') },
      { value: 3, label: t('career.tier.majorCargo.label'), sub: t('career.tier.majorCargo.sub') },
    ];
  }
  return [
    { value: 1, label: t('career.tier.regional.label'), sub: t('career.tier.regional.sub') },
    { value: 2, label: t('career.tier.lcc.label'), sub: t('career.tier.lcc.sub') },
    { value: 3, label: t('career.tier.major.label'), sub: t('career.tier.major.sub') },
  ];
}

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
  const trackOffers = useMemo(() => getTrackOffers(career), [career]);
  const achievements = useMemo(() => getAchievements(career), [career]);
  const unlockedAchievements = useMemo(() => unlockedAchievementCount(career), [career]);
  const switchCooldown = trackSwitchCooldownRemaining(pilot);
  const refreshIn = trackOfferRefreshIn(pilot);
  const eligible = offers.filter((offer) => offer.eligible);
  const targets = offers.filter((offer) => !offer.eligible);
  const performance = useMemo(() => pilotPerformance(pilot), [pilot]);
  const seniority = seniorityPoints(pilot);
  const lastBaseAssignment = [...(pilot.baseHistory ?? [])].reverse().find((entry) => entry.baseIata === pilot.baseIata) ?? null;

  const [selectedOffer, setSelectedOffer] = useState<Offer | null>(null);
  const [signError, setSignError] = useState<string | null>(null);
  const [selectedSwitch, setSelectedSwitch] = useState<TrackOffer | null>(null);
  const [switchError, setSwitchError] = useState<string | null>(null);
  const [basePrefs, setBasePrefs] = useState<string[]>([]);
  const [showAllEligible, setShowAllEligible] = useState(false);
  const [showAllTargets, setShowAllTargets] = useState(false);
  const [appSelection, setAppSelection] = useState<string[]>([]);
  const [showOutsideRegion, setShowOutsideRegion] = useState(false);
  const applications = Array.isArray(pilot.applications) ? pilot.applications : null;
  const preferredRegion = pilot.preferredRegions?.[0] ?? '';
  const applicationsInRegion = useMemo(() => getApplicationChoices(career), [career]);
  const allApplicationChoices = useMemo(
    () => getApplicationChoices(career, { includeOutsideRegion: true }),
    [career],
  );
  const hasInRegionRemaining = applicationsInRegion.length > 0;
  const usingOutside = showOutsideRegion || !hasInRegionRemaining;
  const applicationChoices = usingOutside ? allApplicationChoices : applicationsInRegion;
  const outsideChoicesCount = allApplicationChoices.filter((choice) => !choice.inPreferredRegion).length;

  useEffect(() => {
    setSignError(null);
    if (!selectedOffer) {
      setBasePrefs([]);
      return;
    }
    const airline = getAirline(selectedOffer.airlineId);
    setBasePrefs((airline?.hubs ?? []).slice(0, 3));
  }, [selectedOffer]);

  useEffect(() => {
    setShowAllEligible(false);
    setShowAllTargets(false);
    setAppSelection([]);
    setShowOutsideRegion(false);
    setSelectedSwitch(null);
    setSwitchError(null);
  }, [pilot.employerId, pilot.focus, pilot.preferredRegions?.join(',')]);

  const selectedAirline = selectedOffer ? getAirline(selectedOffer.airlineId) : null;
  const selectedSwitchAirline = selectedSwitch ? getAirline(selectedSwitch.airlineId) : null;
  const modalBaseSlots = selectedAirline ? selectedAirline.hubs.slice(0, Math.min(3, selectedAirline.hubs.length)) : [];
  const currentValue = currentAirline ? (currentAirline.tier === 'regional' ? 1 : currentAirline.tier === 'lcc' ? 2 : 3) : 0;
  const steps = tierSteps(pilot.focus);

  function handleRegion(region: string) {
    const next = updatePreferredRegions(career, region ? [region] : []);
    onCareerChange(next);
    toast(region ? t('career.regionSet', { region }) : t('career.regionCleared'), 'success');
  }

  function toggleApplication(id: string) {
    setAppSelection((prev) => {
      if (prev.includes(id)) return prev.filter((entry) => entry !== id);
      if (prev.length >= 3) return prev;
      return [...prev, id];
    });
  }

  function handleApply() {
    const ids = appSelection.filter((id) => applicationChoices.some((choice) => choice.airline.id === id));
    if (ids.length === 0) return;
    try {
      const result = applyToAirlines(career, ids);
      onCareerChange(result.state);
      setAppSelection([]);
      const accepted = result.results
        .filter((entry) => entry.accepted)
        .map((entry) => getAirline(entry.airlineId)?.name ?? entry.airlineId);
      if (accepted.length > 0) {
        toast(
          accepted.length === 1
            ? t('career.offersReceivedOne', { airlines: accepted.join(', ') })
            : t('career.offersReceivedMany', { airlines: accepted.join(', ') }),
          'success',
        );
      } else {
        toast(
          result.results.length === 1
            ? t('career.allDeclinedOne')
            : t('career.allDeclinedMany', { count: result.results.length }),
          'info',
        );
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : t('career.applyFailed'), 'error');
    }
  }

  function handleAccept() {
    if (!selectedOffer) return;
    try {
      const preferences = basePrefs.slice(0, modalBaseSlots.length).filter(Boolean);
      const result = acceptOffer(career, selectedOffer.airlineId, preferences);
      const airline = getAirline(result.offer.airlineId);
      onCareerChange(result.state);
      toast(
        t('career.signedWith', {
          airline: airline?.name ?? t('career.newAirline'),
          baseMessage: result.baseAward.message,
          bonus: formatMoney(result.offer.signingBonus),
        }),
        'success',
      );
      setSelectedOffer(null);
    } catch (error) {
      setSignError(error instanceof Error ? error.message : t('career.acceptFailed'));
    }
  }

  function handleTransfer(code: string) {
    try {
      const result = requestBaseTransfer(career, code);
      onCareerChange(result.state);
      toast(t('career.transferDone', { message: result.message, seniority: result.seniority }), 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : t('career.transferFailed'), 'error');
    }
  }

  function handleSwitchOpen(offer: TrackOffer) {
    setSwitchError(null);
    setSelectedSwitch(offer);
  }

  function handleAcceptSwitch() {
    if (!selectedSwitch) return;
    try {
      const airline = getAirline(selectedSwitch.airlineId);
      const result = acceptTrackOffer(career, selectedSwitch.airlineId);
      onCareerChange(result.state);
      toast(
        t('career.switchSigned', {
          airline: airline?.name ?? t('career.newAirline'),
          focus: t(
            result.state.pilot.focus === 'cargo' ? 'career.focusLowerCargo' : 'career.focusLowerPassenger',
          ),
          baseMessage: result.baseAward.message,
          bonus: formatMoney(result.offer.signingBonus),
          sectors: TRACK_SWITCH_COOLDOWN_SECTORS,
        }),
        'success',
      );
      setSelectedSwitch(null);
    } catch (error) {
      setSwitchError(error instanceof Error ? error.message : t('career.switchAcceptFailed'));
    }
  }

  function handleDeclineSwitch() {
    if (!selectedSwitch) return;
    try {
      const airline = getAirline(selectedSwitch.airlineId);
      const next = declineTrackOffer(career, selectedSwitch.airlineId);
      onCareerChange(next);
      toast(t('career.switchDeclineToast', { airline: airline?.name ?? t('career.thisAirline') }), 'info');
      setSelectedSwitch(null);
    } catch (error) {
      setSwitchError(error instanceof Error ? error.message : t('career.switchDeclineFailed'));
    }
  }

  const shownEligible = showAllEligible ? eligible : eligible.slice(0, 6);
  const shownTargets = showAllTargets ? targets : targets.slice(0, 6);

  return (
    <>
      <PageHeader
        kicker={t('career.kicker', { rank: rank.name })}
        title={t('career.title')}
        subtitle={t('career.subtitle')}
        actions={
          currentAirline ? (
            <button type="button" className="btn btn--primary" onClick={() => onNavigate('flights')}>
              <PlaneTakeoff size={16} /> {t('career.openFlightBoard')}
            </button>
          ) : (
            <button type="button" className="btn btn--primary" onClick={() => onNavigate('training')}>
              <GraduationCap size={16} /> {t('career.openAcademy')}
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
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('career.employerKicker')}</div>
                  <h2 className="career-employer__name">{currentAirline.name}</h2>
                  <p className="career-employer__tagline">{currentAirline.tagline}</p>
                </div>
              </div>
              <p className="career-employer__desc">{currentAirline.description}</p>
              <div className="career-employer__chips">
                <span className="tag tag--brand">{TIER_LABEL[currentAirline.tier]}</span>
                <span className="tag tag--neutral">{roleTitleFor(pilot)}</span>
                <span className="tag tag--neutral">
                  {t('career.payFactor', { factor: currentAirline.payMultiplier.toFixed(2) })}
                </span>
                {pathwayPayMultiplier(pilot) > 1 && (
                  <span className="tag tag--good">
                    {t('career.regionalPathwayPay', { percent: Math.round(REGIONAL_PATHWAY_BONUS * 100) })}
                  </span>
                )}
                {pilot.hiredAt && (
                  <span className="tag tag--outline">{t('career.hired', { date: formatDate(pilot.hiredAt) })}</span>
                )}
              </div>
              <dl className="detail-list detail-list--compact">
                <div>
                  <dt>{t('career.base')}</dt>
                  <dd>
                    <MapPin size={13} /> {pilot.baseIata}{getAirport(pilot.baseIata) ? ` · ${getAirport(pilot.baseIata)?.name}` : ''}
                    {lastBaseAssignment && (
                      <small className="career-base__note">
                        {lastBaseAssignment.kind === 'transfer' ? t('career.transfer') : t('career.assignedAtHire')}
                        {lastBaseAssignment.preferenceRank
                          ? t('career.preferenceChoice', { rank: lastBaseAssignment.preferenceRank })
                          : ''}
                        {lastBaseAssignment.juniorAssignment ? t('career.juniorAssignment') : ''} ·{' '}
                        {formatDate(lastBaseAssignment.at)}
                      </small>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>{t('career.companySeniority')}</dt>
                  <dd>
                    {t('career.seniorityPts', { points: seniority })}
                    <small className="career-base__note">{t('career.seniorityNote')}</small>
                  </dd>
                </div>
                <div>
                  <dt>{t('career.hubs')}</dt>
                  <dd>{currentAirline.hubs.join(' · ')}</dd>
                </div>
                <div>
                  <dt>{t('career.careerTrack')}</dt>
                  <dd>
                    {t(pilot.focus === 'cargo' ? 'career.focusCargo' : 'career.focusPassenger')} ·{' '}
                    {careerStartLabel(pilot)}
                  </dd>
                </div>
              </dl>
            </>
          ) : (
            <>
              <div className="career-employer__head">
                <span className="career-employer__free"><Briefcase size={24} /></span>
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('career.employerKicker')}</div>
                  <h2 className="career-employer__name">{t('career.freeAgent')}</h2>
                  <p className="career-employer__tagline">
                    {t(pilot.focus === 'cargo' ? 'career.cargoTrack' : 'career.passengerTrack')} · {rank.name}
                  </p>
                </div>
              </div>
              <p className="career-employer__desc">
                {pilot.ratingIds.length === 0
                  ? t('career.noRatingDesc')
                  : applications
                    ? eligible.length > 0
                      ? eligible.length === 1
                        ? t('career.hasOffersDescOne')
                        : t('career.hasOffersDescMany', { count: eligible.length })
                      : t('career.applyIntro')
                    : t('career.ratingIntro')}
              </p>
              <div className="career-employer__actions">
                {pilot.ratingIds.length === 0 ? (
                  <button type="button" className="btn btn--primary btn--sm" onClick={() => onNavigate('training')}>
                    {t('career.earnRating')} <ArrowRight size={14} />
                  </button>
                ) : eligible.length > 0 ? (
                  <span className="callout callout--good career-employer__ready">
                    <CheckCircle size={15} />{' '}
                    {eligible.length === 1
                      ? t('career.offersReadyOne')
                      : t('career.offersReadyMany', { count: eligible.length })}
                  </span>
                ) : (
                  <span className="callout callout--info career-employer__ready">
                    <Briefcase size={15} /> {t('career.applicationsOpen')}
                  </span>
                )}
              </div>
            </>
          )}
        </section>

        <section className="card card--pad tier-card">
          <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('career.tierKicker')}</div>
          <h3 className="tier-card__title">{t('career.tierTitle')}</h3>
          <p className="tier-card__sub">
            {pilot.focus === 'cargo' ? t('career.tierDescCargo') : t('career.tierDescPassenger')}
          </p>
          <ol className="tier-path">
            <li className={`tier-node ${currentValue === 0 ? 'tier-node--current' : 'tier-node--done'}`}>
              <span className="tier-node__dot">{currentValue === 0 ? <Sparkles size={14} /> : <Check size={15} />}</span>
              <div>
                <strong>{t('career.tierFreeAgent')}</strong>
                <small>{t('career.tierAcademy')}</small>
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
                  {state === 'current' && <span className="tier-node__tag">{t('career.youAreHere')}</span>}
                </li>
              );
            })}
          </ol>
          <div className="tier-card__foot">
            <div>
              <span className="mono">{t('career.currentRank')}</span>
              <strong>{rank.name}</strong>
            </div>
            <div>
              <span className="mono">{t('career.payMultiplier')}</span>
              <strong>x{rank.payMultiplier.toFixed(2)}</strong>
            </div>
            <div>
              <span className="mono">{t('career.landingAverage')}</span>
              <strong>{pilot.landingCount > 0 ? landingAverage(pilot).toFixed(1) : '—'}</strong>
            </div>
            <div>
              <span className="mono">{t('career.performance')}</span>
              <strong>{t('career.performanceScore', { score: performance.score, label: performance.label })}</strong>
            </div>
          </div>
        </section>
      </div>

      {currentAirline && (
        <section className="card card--pad" style={{ marginBottom: 18 }}>
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('career.fleetKicker')}</div>
              <h2 className="section-title" style={{ marginTop: 8 }}>
                {t('career.fleetTitle', { airline: currentAirline.name })}
              </h2>
              <p className="section-head__sub">{t('career.fleetDesc')}</p>
            </div>
            <span className="tag tag--outline">
              {currentAirline.fleet.length === 1
                ? t('career.fleetTypesOne')
                : t('career.fleetTypesMany', { count: currentAirline.fleet.length })}
            </span>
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

      {currentAirline && (
        <section className="card card--pad base-transfer" style={{ marginBottom: 18 }}>
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('career.baseKicker')}</div>
              <h2 className="section-title" style={{ marginTop: 8 }}>{t('career.baseTitle')}</h2>
              <p className="section-head__sub">
                {t('career.baseDesc', {
                  seniority,
                  high: BASE_HIGH_SENIORITY,
                  medium: BASE_MEDIUM_SENIORITY,
                  airline: currentAirline.name,
                })}
              </p>
            </div>
            <span className="tag tag--outline">
              <MapPin size={11} /> {t('career.seniorityTag', { points: seniority })}
            </span>
          </div>
          <div className="base-transfer__grid">
            {currentAirline.hubs.map((code) => {
              const demand = baseDemandFor(currentAirline, code);
              const required = baseSeniorityRequirement(currentAirline, code);
              const isCurrent = pilot.baseIata === code;
              const canHold = seniority >= required;
              return (
                <div key={code} className={`base-option ${isCurrent ? 'base-option--current' : ''}`}>
                  <div className="base-option__copy">
                    <strong>{code}</strong>
                    <small>
                      {getAirport(code)?.city ?? ''} · {baseDemandLabel(demand)} ·{' '}
                      {required === 0 ? t('career.baseOpen') : t('career.basePts', { points: required })}
                    </small>
                  </div>
                  {isCurrent ? (
                    <span className="tag tag--good">{t('career.currentBase')}</span>
                  ) : canHold ? (
                    <button type="button" className="btn btn--outline btn--sm" onClick={() => handleTransfer(code)}>
                      {t('career.requestTransfer')}
                    </button>
                  ) : (
                    <span className="tag tag--neutral">
                      <Lock size={10} /> {t('career.needsPts', { points: required })}
                    </span>
                  )}
                </div>
              );
            })}
          </div>
        </section>
      )}

      <div className="career-tabs-row">
        <div className="seg" role="tablist" aria-label={t('career.tabsLabel')}>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'offers'}
            className={`seg__btn ${tab === 'offers' ? 'seg__btn--active' : ''}`}
            onClick={() => onTabChange('offers')}
          >
            <Briefcase size={14} /> {t('career.tabOffers')}
            <span className="seg__count">{offers.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'switch'}
            className={`seg__btn ${tab === 'switch' ? 'seg__btn--active' : ''}`}
            onClick={() => onTabChange('switch')}
          >
            <ArrowLeftRight size={14} /> {t('career.tabSwitch')}
            <span className="seg__count">{trackOffers.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'ranks'}
            className={`seg__btn ${tab === 'ranks' ? 'seg__btn--active' : ''}`}
            onClick={() => onTabChange('ranks')}
          >
            <TrendingUp size={14} /> {t('career.tabRanks')}
            <span className="seg__count">{rank.short} · {pilot.rankIndex + 1}/{RANKS.length}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'achievements'}
            className={`seg__btn ${tab === 'achievements' ? 'seg__btn--active' : ''}`}
            onClick={() => onTabChange('achievements')}
          >
            <Trophy size={14} /> {t('career.tabAchievements')}
            <span className="seg__count">{unlockedAchievements}/{achievements.length}</span>
          </button>
        </div>
        {tab === 'offers' && (
          <span className="career-tabs-row__note">
            {targets.length === 1
              ? t('career.noteOffersOne', { ready: eligible.length, targets: targets.length })
              : t('career.noteOffersMany', { ready: eligible.length, targets: targets.length })}
          </span>
        )}
        {tab === 'achievements' && (
          <span className="career-tabs-row__note">
            {t('career.noteAchievements', {
              unlocked: unlockedAchievements,
              remaining: achievements.length - unlockedAchievements,
            })}
          </span>
        )}
        {tab === 'switch' && (
          <span className="career-tabs-row__note">
            {switchCooldown > 0
              ? switchCooldown === 1
                ? t('career.noteSwitchCooldownOne')
                : t('career.noteSwitchCooldownMany', { count: switchCooldown })
              : t('career.noteSwitchReady', {
                  ready: trackOffers.filter((offer) => offer.eligible).length,
                  locked: trackOffers.filter((offer) => !offer.eligible).length,
                  refresh: refreshIn,
                })}
          </span>
        )}
      </div>

      {tab === 'offers' && (
        <div className="career-panel page-enter" role="tabpanel">
          <div className="region-bar">
            <div className="region-bar__head">
              <span className="region-bar__title"><Globe size={14} /> {t('career.flyingRegion')}</span>
              <span className="region-bar__note">
                {preferredRegion ? t('career.regionNote', { region: preferredRegion }) : t('career.regionNoteAll')}
              </span>
            </div>
            <div className="region-bar__grid" role="radiogroup" aria-label={t('career.preferredRegionLabel')}>
              <button
                type="button"
                role="radio"
                aria-checked={!preferredRegion}
                className={`region-chip ${!preferredRegion ? 'region-chip--active' : ''}`}
                onClick={() => handleRegion('')}
              >
                {t('career.anyRegion')}
              </button>
              {FLYING_REGIONS.map((region) => (
                <button
                  key={region}
                  type="button"
                  role="radio"
                  aria-checked={preferredRegion === region}
                  className={`region-chip ${preferredRegion === region ? 'region-chip--active' : ''}`}
                  onClick={() => handleRegion(region)}
                >
                  {regionLabel(region)}
                </button>
              ))}
            </div>
          </div>
          {fastTrackPartners(currentAirline).length > 0 && (
            <div className="callout callout--info fasttrack-note">
              <Star size={16} />
              <span>
                <strong>{t('career.fastTrackFrom', { airline: currentAirline?.name ?? '' })}</strong>{' '}
                {fastTrackPartners(currentAirline).map((id) => getAirline(id)?.name ?? id).join(', ')}.{' '}
                {t('career.fastTrackDesc')}
              </span>
            </div>
          )}
          <div className="callout callout--info performance-note">
            <TrendingUp size={16} />
            <span>
              <strong>{t('career.performanceLine', { score: performance.score, label: performance.label })}</strong>{' '}
              {performance.note} {t('career.performanceNote')}
            </span>
          </div>
          {applications && !currentAirline && (
            <section className="career-section application-panel">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('career.appsKicker')}</div>
                  <h2 className="section-title" style={{ marginTop: 8 }}>{t('career.appsTitle')}</h2>
                  <p className="section-head__sub">{t('career.appsDesc')}</p>
                </div>
                <span className="tag tag--outline">
                  {pilot.ratingIds.length === 0
                    ? t('career.ratingNeeded')
                    : t('career.openCount', { count: applicationChoices.length })}
                </span>
              </div>
              {pilot.ratingIds.length === 0 ? (
                <div className="callout callout--info">
                  <GraduationCap size={16} />
                  <span>{t('career.ratingNeededNote')}</span>
                </div>
              ) : (
                <>
                  {applications.length > 0 && (
                    <div className="application-history">
                      <div className="application-history__head">
                        <strong>{t('career.appHistory')}</strong>
                        <span>
                          {applications.length === 1
                            ? t('career.appSubmittedOne')
                            : t('career.appSubmittedMany', { count: applications.length })}
                        </span>
                      </div>
                      <ul>
                        {applications.map((entry, index) => {
                          const airline = getAirline(entry.airlineId);
                          return (
                            <li key={`${entry.airlineId}-${index}`} className={`application-history__item application-history__item--${entry.status}`}>
                              <div>
                                <strong>{airline?.name ?? entry.airlineId}</strong>
                                <small>
                                  {ACCEPTANCE_LABEL[entry.band]} ·{' '}
                                  {entry.status === 'offer'
                                    ? t('career.offerReadySign')
                                    : entry.status === 'hired'
                                      ? t('career.statusHired')
                                      : t('career.statusDeclined')}
                                </small>
                              </div>
                              <span className={`tag ${entry.status === 'denied' ? 'tag--neutral' : 'tag--good'}`}>
                                {entry.status === 'offer'
                                  ? t('career.statusOffer')
                                  : entry.status === 'hired'
                                    ? t('career.statusHired')
                                    : t('career.statusDeclined')}
                              </span>
                            </li>
                          );
                        })}
                      </ul>
                    </div>
                  )}
                  <div className="application-round">
                    <div className="application-round__head">
                      <div>
                        <strong>
                          {t('career.openAirlines', {
                            scope: usingOutside
                              ? preferredRegion
                                ? t('career.scopeOtherRegions', { region: preferredRegion })
                                : t('career.scopeAllRegions')
                              : preferredRegion,
                          })}
                        </strong>
                        <small>
                          {applicationChoices.length === 1
                            ? t('career.airlinesAvailableOne')
                            : t('career.airlinesAvailableMany', { count: applicationChoices.length })}
                        </small>
                      </div>
                      {preferredRegion && hasInRegionRemaining && outsideChoicesCount > 0 && (
                        <button
                          type="button"
                          className="btn btn--outline btn--sm"
                          onClick={() => {
                            setShowOutsideRegion((value) => !value);
                            setAppSelection([]);
                          }}
                        >
                          {showOutsideRegion
                            ? t('career.onlyRegion', { region: preferredRegion })
                            : t('career.includeOtherRegions', { count: outsideChoicesCount })}
                        </button>
                      )}
                    </div>
                    {preferredRegion && !hasInRegionRemaining && outsideChoicesCount > 0 && (
                      <p className="field__hint">{t('career.noInRegionLeft', { region: preferredRegion })}</p>
                    )}
                    {applicationChoices.length === 0 ? (
                      <div className="callout callout--info">
                        <Briefcase size={16} />
                        <span>{t('career.noAirlinesOpen')}</span>
                      </div>
                    ) : (
                      <div className="application-grid">
                        {applicationChoices.map((choice) => {
                          const { airline, band, inPreferredRegion } = choice;
                          const selected = appSelection.includes(airline.id);
                          const order = appSelection.indexOf(airline.id);
                          return (
                            <button
                              key={airline.id}
                              type="button"
                              role="checkbox"
                              aria-checked={selected}
                              className={`application-card ${selected ? 'application-card--selected' : ''}`}
                              onClick={() => toggleApplication(airline.id)}
                            >
                              <AirlineMark airline={airline} size="md" />
                              <span className="application-card__body">
                                <span className="application-card__name">{airline.name}</span>
                                <span className="application-card__meta">
                                  <MapPin size={12} /> {airline.hubs.join(' · ')}
                                </span>
                                <span className="application-card__tags">
                                  <span className={`tag tag--accept tag--accept-${band}`}>
                                    {ACCEPTANCE_LABEL[band]}
                                  </span>
                                  <span className="tag tag--neutral">
                                    {airline.tier === 'lcc' ? t('career.lowCost') : t('career.regional')}
                                  </span>
                                  <span className="tag tag--neutral">{regionLabel(airline.region)}</span>
                                  {!inPreferredRegion && <span className="tag tag--outline">{t('career.relocate')}</span>}
                                </span>
                                {fastTrackPartners(airline).length > 0 ? (
                                  <span className="application-card__fasttrack">
                                    <Star size={11} />{' '}
                                    {t('career.fastTrackTo', {
                                      airlines: fastTrackPartners(airline)
                                        .map((id) => getAirline(id)?.name ?? id)
                                        .join(' · '),
                                    })}
                                  </span>
                                ) : null}
                              </span>
                              <span className="application-card__radio">
                                {selected ? <span className="application-card__order">{order + 1}</span> : <Circle size={18} />}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    )}
                    <div className="application-actions">
                      <span className="application-actions__hint">
                        {appSelection.length === 0
                          ? t('career.selectUpToThree')
                          : t('career.selectedOfThree', { selected: appSelection.length })}
                      </span>
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={handleApply}
                        disabled={appSelection.length === 0}
                      >
                        <Send size={15} />{' '}
                        {appSelection.length === 1
                          ? t('career.submitApplicationOne')
                          : t('career.submitApplicationMany')}
                      </button>
                    </div>
                  </div>
                </>
              )}
            </section>
          )}

          {eligible.length > 0 && (
            <section className="career-section">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('career.offersKicker')}</div>
                  <h2 className="section-title" style={{ marginTop: 8 }}>{t('career.offersTitle')}</h2>
                  <p className="section-head__sub">{t('career.offersSub')}</p>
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
                  {showAllEligible
                    ? t('career.showFewerOffers')
                    : t('career.showAllOffers', { count: eligible.length })}
                </button>
              )}
            </section>
          )}

          {targets.length > 0 && (
            <section className="career-section">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('career.targetsKicker')}</div>
                  <h2 className="section-title" style={{ marginTop: 8 }}>{t('career.targetsTitle')}</h2>
                  <p className="section-head__sub">{t('career.targetsSub')}</p>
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
                  {showAllTargets
                    ? t('career.showFewerTargets')
                    : t('career.showAllTargets', { count: targets.length })}
                </button>
              )}
            </section>
          )}

          {offers.length === 0 && !(applications && !currentAirline) && (
            <div className="card">
              <EmptyState
                icon={Award}
                tone="brand"
                title={
                  currentAirline?.tier === 'major' ? t('career.topTierTitle') : t('career.noOffersTitle')
                }
                text={
                  currentAirline?.tier === 'major'
                    ? t('career.topTierDesc', {
                        airline: currentAirline.name,
                        focus: t(pilot.focus === 'cargo' ? 'career.focusLowerCargo' : 'career.focusLowerPassenger'),
                      })
                    : t('career.noOffersDesc')
                }
                action={
                  <>
                    {currentAirline && (
                      <button type="button" className="btn btn--primary" onClick={() => onNavigate('flights')}>
                        <PlaneTakeoff size={15} /> {t('career.openFlightBoard')}
                      </button>
                    )}
                    <button type="button" className="btn btn--outline" onClick={() => onTabChange('ranks')}>
                      {t('career.viewRankLadder')}
                    </button>
                  </>
                }
              />
            </div>
          )}
        </div>
      )}

      {tab === 'switch' && (
        <div className="career-panel page-enter" role="tabpanel">
          <div className="callout callout--info rank-intro">
            <ArrowLeftRight size={16} />
            <span>
              <strong>{t('career.switchIntroStrong')}</strong>{' '}
              {t('career.switchIntroBody', {
                refresh: TRACK_OFFER_REFRESH_SECTORS,
                cooldown: TRACK_SWITCH_COOLDOWN_SECTORS,
              })}
            </span>
          </div>
          {trackOffers.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={Award}
                tone="brand"
                title={t('career.switch.emptyTitle')}
                text={
                  switchCooldown > 0
                    ? switchCooldown === 1
                      ? t('career.switchCooldownDescOne')
                      : t('career.switchCooldownDescMany', { count: switchCooldown })
                    : refreshIn === 1
                      ? t('career.switchEmptyDescOne', { refresh: TRACK_OFFER_REFRESH_SECTORS })
                      : t('career.switchEmptyDescMany', {
                          refresh: TRACK_OFFER_REFRESH_SECTORS,
                          remaining: refreshIn,
                        })
                }
                action={
                  <button type="button" className="btn btn--outline" onClick={() => onTabChange('offers')}>
                    {t('career.viewContracts')}
                  </button>
                }
              />
            </div>
          ) : (
            <section className="career-section">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain">
                    <span className="eyebrow__tick" /> {t('career.crossTrackKicker')}
                  </div>
                  <h2 className="section-title" style={{ marginTop: 8 }}>
                    {t('career.focusPassenger')}{' '}
                    <ArrowLeftRight size={18} style={{ verticalAlign: 'middle' }} /> {t('career.focusCargo')}
                  </h2>
                  <p className="section-head__sub">
                    {refreshIn === 1
                      ? t('career.switchSubOne', { refresh: TRACK_OFFER_REFRESH_SECTORS })
                      : t('career.switchSubMany', {
                          refresh: TRACK_OFFER_REFRESH_SECTORS,
                          remaining: refreshIn,
                        })}
                  </p>
                </div>
              </div>
              <div className="offer-grid">
                {trackOffers.map((offer) => (
                  <TrackOfferCard
                    key={offer.airlineId}
                    offer={offer}
                    onReview={() => handleSwitchOpen(offer)}
                  />
                ))}
              </div>
            </section>
          )}
        </div>
      )}

      {tab === 'achievements' && (
        <div className="career-panel page-enter" role="tabpanel">
          <div className="callout callout--info rank-intro">
            <Trophy size={16} />
            <span>
              <strong>{t('career.achStrong')}</strong> {t('career.achBody')}
            </span>
          </div>
          <section className="career-section">
            <div className="section-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> {t('career.milestones')}</div>
                <h2 className="section-title" style={{ marginTop: 8 }}>
                  {t('career.unlockedOf', { unlocked: unlockedAchievements, total: achievements.length })}
                </h2>
                <p className="section-head__sub">{t('career.unlockedSub')}</p>
              </div>
            </div>
            <div className="achievement-grid">
              {achievements.map((item) => {
                const Icon = ACHIEVEMENT_ICONS[item.icon];
                const pct = Math.round((item.current / item.target) * 100);
                return (
                  <article
                    key={item.id}
                    className={`card achievement-card ${item.unlocked ? 'achievement-card--unlocked' : ''}`}
                  >
                    <span className="achievement-card__icon"><Icon size={18} /></span>
                    <div className="achievement-card__body">
                      <div className="achievement-card__head">
                        <h3>{item.title}</h3>
                        {item.unlocked ? (
                          <span className="tag tag--good"><Check size={11} /> {t('career.unlockedTag')}</span>
                        ) : item.target > 1 ? (
                          <span className="tag tag--neutral mono">{item.current}/{item.target}</span>
                        ) : (
                          <span className="tag tag--neutral"><Lock size={10} /> {t('career.lockedTag')}</span>
                        )}
                      </div>
                      <p>{item.description}</p>
                      {item.target > 1 && (
                        <div
                          className="achievement-card__progress"
                          role="progressbar"
                          aria-label={item.title}
                          aria-valuemin={0}
                          aria-valuemax={item.target}
                          aria-valuenow={item.current}
                        >
                          <i style={{ width: `${pct}%` }} />
                        </div>
                      )}
                    </div>
                  </article>
                );
              })}
            </div>
          </section>
        </div>
      )}

      {tab === 'ranks' && (
        <div className="career-panel page-enter" role="tabpanel">
          <div className="callout callout--info rank-intro">
            <TrendingUp size={16} />
            <span>{t('career.ranksIntro')}</span>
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
                          {t('career.rankNumber', { number: String(index + 1).padStart(2, '0') })}
                          {state === 'current' && (
                            <span className="tag tag--brand">{t('career.currentRankTag')}</span>
                          )}
                          {state === 'done' && <span className="tag tag--good">{t('career.achievedTag')}</span>}
                          {isNext && <span className="tag tag--ink">{t('career.nextUpTag')}</span>}
                          {state === 'future' && !isNext && (
                            <span className="tag tag--outline">{t('career.lockedTag')}</span>
                          )}
                        </div>
                        <h3 className="rank-card__name">{item.name}</h3>
                        <p className="rank-card__desc">{item.description}</p>
                      </div>
                      <div className="rank-card__pay">
                        <div>
                          <span>{t('career.payMultiplier')}</span>
                          <strong>x{item.payMultiplier.toFixed(2)}</strong>
                        </div>
                        <div>
                          <span>{t('career.promotionBonus')}</span>
                          <strong>{item.promotionBonus > 0 ? formatMoney(item.promotionBonus) : '—'}</strong>
                        </div>
                      </div>
                    </div>

                    {index === 0 ? (
                      <p className="rank-card__entry">{t('career.entryRankNote')}</p>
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
                          <span>{t('career.progressTo', { rank: next.nextRank.name })}</span>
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
        kicker={t('career.contractKicker')}
        title={
          selectedAirline ? t('career.signWith', { airline: selectedAirline.name }) : t('career.contractKicker')
        }
        size="md"
        footer={
          <>
            <button type="button" className="btn btn--outline" onClick={() => setSelectedOffer(null)}>
              {t('career.notYet')}
            </button>
            <button type="button" className="btn btn--primary" onClick={handleAccept}>
              {t('career.acceptSign')} <ArrowRight size={16} />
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
                  <span className="tag tag--neutral">
                    {selectedAirline.cargo ? <Package size={11} /> : <Users size={11} />}{' '}
                    {selectedAirline.cargo ? t('career.focusCargo') : t('career.focusPassenger')}
                  </span>
                  <span className="tag tag--neutral">{regionLabel(selectedAirline.region)}</span>
                </div>
              </div>
            </div>

            <p className="offer-modal__desc">{selectedAirline.description}</p>

            {selectedOffer.fastTrack && (
              <div className="callout callout--info fasttrack-note">
                <Star size={15} />
                <span>
                  <strong>{t('career.fastTrackOfferStrong')}</strong>{' '}
                  {t('career.fastTrackOfferBody', {
                    airline: currentAirline?.name ?? t('career.yourRegional'),
                    role: selectedOffer.role,
                  })}
                </span>
              </div>
            )}

            <div className="offer-modal__grid">
              <div>
                <span>{t('career.role')}</span>
                <strong>{selectedOffer.role}</strong>
                <small>{getRank(pilot.rankIndex).name}</small>
              </div>
              <div>
                <span>{t('career.companySeniority')}</span>
                <strong>{t('career.seniorityPts', { points: seniority })}</strong>
                <small>{t('career.highDemandBasesNeed', { points: BASE_HIGH_SENIORITY })}</small>
              </div>
              <div>
                <span>{t('career.assignedAircraft')}</span>
                <strong>{AIRCRAFT[selectedOffer.aircraftCode]?.name ?? selectedOffer.aircraftCode}</strong>
                <small className="mono">{selectedOffer.aircraftCode}</small>
              </div>
              <div>
                <span>{t('career.payFactorLabel')}</span>
                <strong>x{selectedOffer.payMultiplier.toFixed(2)}</strong>
                <small>{t('career.multiplesBasePay')}</small>
              </div>
            </div>

            {selectedAirline.hubs.length > 0 && (
              <div className="offer-base-prefs">
                <div className="offer-base-prefs__head">
                  <strong>
                    {modalBaseSlots.length === 1
                      ? t('career.rankBasePrefsOne')
                      : t('career.rankBasePrefsMany', { count: modalBaseSlots.length })}
                  </strong>
                  <span className="tag tag--outline">
                    <MapPin size={11} /> {t('career.seniorityPtsTag', { points: seniority })}
                  </span>
                </div>
                <p className="offer-base-prefs__sub">
                  {modalBaseSlots.length === 1
                    ? t('career.oneBaseDesc', {
                        airline: selectedAirline.name,
                        base: selectedAirline.hubs[0],
                      })
                    : t('career.multiBaseDesc')}
                </p>
                <div className="offer-base-prefs__grid">
                  {modalBaseSlots.map((_, slot) => (
                    <label className="field" key={slot}>
                      <span className="field__label">{t('career.choiceN', { n: slot + 1 })}</span>
                      <select
                        className="input"
                        value={basePrefs[slot] ?? ''}
                        onChange={(event) => {
                          const value = event.target.value;
                          setBasePrefs((prev) => {
                            const next = modalBaseSlots.map((_, index) => prev[index] ?? '');
                            next[slot] = value;
                            return next;
                          });
                        }}
                      >
                        {selectedAirline.hubs.map((code) => {
                          const usedByOther = basePrefs.some((pref, index) => index !== slot && pref === code);
                          const required = baseSeniorityRequirement(selectedAirline, code);
                          return (
                            <option key={code} value={code} disabled={usedByOther}>
                              {code} · {baseDemandLabel(baseDemandFor(selectedAirline, code))} ·{' '}
                              {required === 0 ? t('career.baseOpen') : t('career.basePts', { points: required })}
                            </option>
                          );
                        })}
                      </select>
                    </label>
                  ))}
                </div>
                <ul className="offer-base-prefs__hubs">
                  {selectedAirline.hubs.map((code) => {
                    const required = baseSeniorityRequirement(selectedAirline, code);
                    const onlyBase = selectedAirline.hubs.length === 1;
                    const canHold = onlyBase || seniority >= required;
                    return (
                      <li key={code} className={canHold ? 'is-open' : ''}>
                        <MapPin size={12} />
                        <span>
                          <strong>{code}</strong> {getAirport(code)?.city ?? ''} · {baseDemandLabel(baseDemandFor(selectedAirline, code))} ·{' '}
                          {onlyBase
                            ? t('career.baseOnly')
                            : required === 0
                              ? t('career.baseOpen')
                              : t('career.baseNeedsPts', { points: required })}
                        </span>
                        {canHold ? <CheckCircle size={13} /> : <Lock size={12} />}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

            <div className="offer-modal__bonus">
              <span><ShieldCheck size={15} /> {t('career.signingBonus')}</span>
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
                  {t('career.signEndsBefore')} <strong>{currentAirline.name}</strong>
                  {t('career.signEndsAfter', {
                    airline: selectedAirline.name,
                    role: selectedOffer.role.toLowerCase(),
                  })}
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

      <Modal
        open={Boolean(selectedSwitch && selectedSwitchAirline)}
        onClose={() => setSelectedSwitch(null)}
        kicker={t('career.switchKicker')}
        title={
          selectedSwitchAirline
            ? t('career.switchTo', { airline: selectedSwitchAirline.name })
            : t('career.switchKicker')
        }
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn--ghost"
              style={{ marginRight: 'auto' }}
              onClick={handleDeclineSwitch}
            >
              {t('career.declineOffer')}
            </button>
            <button type="button" className="btn btn--outline" onClick={() => setSelectedSwitch(null)}>
              {t('career.notNow')}
            </button>
            {selectedSwitch?.eligible ? (
              <button type="button" className="btn btn--primary" onClick={handleAcceptSwitch}>
                {t('career.acceptSwitch')} <ArrowRight size={16} />
              </button>
            ) : (
              <button
                type="button"
                className="btn btn--primary"
                onClick={() => {
                  setSelectedSwitch(null);
                  onNavigate('training');
                }}
              >
                {t('career.goToAcademy')} <GraduationCap size={16} />
              </button>
            )}
          </>
        }
      >
        {selectedSwitch && selectedSwitchAirline && (
          <div className="offer-modal">
            <div className="offer-modal__airline">
              <AirlineMark airline={selectedSwitchAirline} size="lg" />
              <div>
                <strong>{selectedSwitchAirline.name}</strong>
                <span>{selectedSwitchAirline.tagline}</span>
                <div className="offer-modal__tags">
                  <span className="tag tag--brand">{TIER_LABEL[selectedSwitchAirline.tier]}</span>
                  <span className="tag tag--neutral">
                    {selectedSwitchAirline.cargo ? <Package size={11} /> : <Users size={11} />}{' '}
                    {selectedSwitchAirline.cargo ? t('career.cargoTrack') : t('career.passengerTrack')}
                  </span>
                  <span className="tag tag--neutral">{regionLabel(selectedSwitchAirline.region)}</span>
                  <span className="tag tag--brand">{selectedSwitch.offerLabel}</span>
                </div>
              </div>
            </div>

            <p className="offer-modal__desc">{selectedSwitchAirline.description}</p>

            <div className="callout callout--info">
              <ArrowLeftRight size={15} />
              <span>
                {t('career.switchMoves', {
                  from: t(
                    selectedSwitch.fromFocus === 'cargo' ? 'career.focusLowerCargo' : 'career.focusLowerPassenger',
                  ),
                  to: t(selectedSwitch.toFocus === 'cargo' ? 'career.focusLowerCargo' : 'career.focusLowerPassenger'),
                })}
              </span>
            </div>

            <div className="track-offer__pay">
              <div>
                <span>{t('career.currentMonthlyPay')}</span>
                <strong>{formatMoney(selectedSwitch.currentMonthlyPay)}</strong>
                <small>{currentAirline?.name ?? t('career.currentAirline')}</small>
              </div>
              <div>
                <span>{t('career.afterSwitch')}</span>
                <strong>{formatMoney(selectedSwitch.newMonthlyPay)}</strong>
                <small>{selectedSwitchAirline.name}</small>
              </div>
              <div className={`track-offer__delta ${selectedSwitch.payDifference >= 0 ? 'is-up' : 'is-down'}`}>
                <span>{t('career.payDifference')}</span>
                <strong>{formatSignedMoney(selectedSwitch.payDifference)} {t('career.perMonth')}</strong>
                <small>
                  {selectedSwitch.payPercentChange === null
                    ? '—'
                    : `${selectedSwitch.payPercentChange > 0 ? '+' : ''}${selectedSwitch.payPercentChange}%`}
                </small>
              </div>
            </div>
            <p className="field__hint">{t('career.payEstimateNote')}</p>

            <div className="offer-modal__grid">
              <div>
                <span>{t('career.role')}</span>
                <strong>{selectedSwitch.role}</strong>
                <small>{t('career.atCurrentRank')}</small>
              </div>
              <div>
                <span>{t('career.homeBases')}</span>
                <strong>{selectedSwitchAirline.hubs.slice(0, 3).join(' · ')}</strong>
                <small>{t('career.baseAwardSeniority')}</small>
              </div>
              <div>
                <span>{t('career.assignedAircraft')}</span>
                <strong>{AIRCRAFT[selectedSwitch.aircraftCode]?.name ?? selectedSwitch.aircraftCode}</strong>
                <small className="mono">{selectedSwitch.aircraftCode}</small>
              </div>
              <div>
                <span>{t('career.requiredLicence')}</span>
                <strong>{RATINGS_BY_ID[selectedSwitch.requiredRatingId]?.name ?? selectedSwitch.requiredRatingId}</strong>
                <small>
                  {selectedSwitch.eligible
                    ? t('career.onLicence')
                    : t('career.buyInAcademy', {
                        price: formatMoney(RATINGS_BY_ID[selectedSwitch.requiredRatingId]?.cost ?? 0),
                      })}
                </small>
              </div>
            </div>

            <div className="offer-modal__bonus">
              <span><ShieldCheck size={15} /> {t('career.signingBonus')}</span>
              <strong>+{formatMoney(selectedSwitch.signingBonus)}</strong>
            </div>

            <ul className="offer-modal__reqs">
              {selectedSwitch.requirements.map((req) => (
                <li key={req.label} className={req.met ? '' : 'is-missing'}>
                  {req.met ? <CheckCircle size={15} /> : <Lock size={15} />}
                  <div>
                    <strong>{req.label}</strong>
                    <small>{req.detail}</small>
                  </div>
                </li>
              ))}
            </ul>

            {!selectedSwitch.eligible && (
              <div className="callout callout--warn">
                <Lock size={15} />
                <span>{t('career.licenceRequiredNote')}</span>
              </div>
            )}

            {currentAirline && (
              <div className="callout callout--warn">
                <Lock size={15} />
                <span>
                  {t('career.acceptEndsBefore')} <strong>{currentAirline.name}</strong>
                  {t('career.acceptEndsAfter', {
                    airline: selectedSwitchAirline.name,
                    focus: t(
                      selectedSwitch.toFocus === 'cargo' ? 'career.focusLowerCargo' : 'career.focusLowerPassenger',
                    ),
                  })}
                </span>
              </div>
            )}
            {switchError && (
              <div className="callout callout--bad" role="alert">
                <Circle size={15} />
                <span>{switchError}</span>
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
        <span className="tag tag--neutral">
          {airline.cargo ? <Package size={11} /> : <Users size={11} />}{' '}
          {airline.cargo ? t('career.focusCargo') : t('career.focusPassenger')}
        </span>
        <span className="tag tag--neutral">{regionLabel(airline.region)}</span>
        <span className="tag tag--outline">
          {t('career.payFactor', { factor: airline.payMultiplier.toFixed(2) })}
        </span>
        {offer.offerLabel && <span className="tag tag--brand">{offer.offerLabel}</span>}
        {offer.fastTrack && (
          <span className="tag tag--accept tag--accept-high">
            <Star size={11} /> {t('career.partnerFastTrack')}
          </span>
        )}
      </div>
      <dl className="offer-facts">
        <div>
          <dt>{t('career.role')}</dt>
          <dd>{offer.role}</dd>
        </div>
        <div>
          <dt>{t('career.homeBases')}</dt>
          <dd>{airline.hubs.join(' · ')}</dd>
        </div>
        <div>
          <dt>{t('career.baseAward')}</dt>
          <dd>
            {airline.hubs.length === 1
              ? t('career.oneBase', { base: airline.hubs[0] })
              : t('career.pickChoices', { count: Math.min(3, airline.hubs.length) })}
          </dd>
        </div>
        <div>
          <dt>{t('career.assignedAircraft')}</dt>
          <dd>{AIRCRAFT[offer.aircraftCode]?.name ?? offer.aircraftCode}</dd>
        </div>
      </dl>
      <div className="offer-card__bonus">
        <span>{t('career.signingBonusShort')}</span>
        <strong>+{formatMoney(offer.signingBonus)}</strong>
      </div>
      <button type="button" className="btn btn--primary btn--block offer-card__btn" onClick={onReview}>
        {t('career.reviewOffer')} <ArrowRight size={15} />
      </button>
    </article>
  );
}

function TrackOfferCard({
  offer,
  onReview,
}: {
  offer: TrackOffer;
  onReview: () => void;
}) {
  const airline = getAirline(offer.airlineId);
  if (!airline) return null;
  const rating = RATINGS_BY_ID[offer.requiredRatingId];
  const percentLabel =
    offer.payPercentChange === null ? '—' : `${offer.payPercentChange > 0 ? '+' : ''}${offer.payPercentChange}%`;
  return (
    <article className={`card offer-card track-offer-card ${offer.eligible ? '' : 'track-offer-card--locked'}`}>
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
        <span className="tag tag--neutral">
          {airline.cargo ? <Package size={11} /> : <Users size={11} />}{' '}
          {airline.cargo ? t('career.cargoTrack') : t('career.passengerTrack')}
        </span>
        <span className="tag tag--neutral">{regionLabel(airline.region)}</span>
        <span className="tag tag--brand">{offer.offerLabel}</span>
        {offer.eligible ? (
          <span className="tag tag--good"><CheckCircle size={11} /> {t('career.licenceReady')}</span>
        ) : (
          <span className="tag tag--outline"><Lock size={11} /> {t('career.licenceNeeded')}</span>
        )}
      </div>
      <dl className="offer-facts">
        <div>
          <dt>{t('career.role')}</dt>
          <dd>{offer.role}</dd>
        </div>
        <div>
          <dt>{t('career.homeBases')}</dt>
          <dd>{airline.hubs.join(' · ')}</dd>
        </div>
        <div>
          <dt>{t('career.requiredLicence')}</dt>
          <dd>{rating?.name ?? offer.requiredRatingId}</dd>
        </div>
        <div>
          <dt>{t('career.assignedAircraft')}</dt>
          <dd>{AIRCRAFT[offer.aircraftCode]?.name ?? offer.aircraftCode}</dd>
        </div>
      </dl>
      <div className="track-offer__pay">
        <div>
          <span>{t('career.currentPayEstimate')}</span>
          <strong>{formatMoney(offer.currentMonthlyPay)}<small>{t('career.perMonthShort')}</small></strong>
        </div>
        <div>
          <span>{t('career.ifYouSwitch')}</span>
          <strong>{formatMoney(offer.newMonthlyPay)}<small>{t('career.perMonthShort')}</small></strong>
        </div>
        <div className={`track-offer__delta ${offer.payDifference >= 0 ? 'is-up' : 'is-down'}`}>
          <span>{t('career.payDifference')}</span>
          <strong>{formatSignedMoney(offer.payDifference)}<small>{t('career.perMonthShort')}</small></strong>
          <small>{percentLabel}</small>
        </div>
      </div>
      <p className="field__hint">{t('career.payEstimateNote')}</p>
      <div className="offer-card__bonus">
        <span>{t('career.signingBonusShort')}</span>
        <strong>+{formatMoney(offer.signingBonus)}</strong>
      </div>
      {!offer.eligible && (
        <p className="track-offer-card__hint">
          {t('career.licenceBuyHint', { licence: rating?.name ?? offer.requiredRatingId })}
        </p>
      )}
      <button
        type="button"
        className={`btn ${offer.eligible ? 'btn--primary' : 'btn--outline'} btn--block offer-card__btn`}
        onClick={onReview}
      >
        {offer.eligible ? (
          t('career.reviewOffer')
        ) : (
          <>
            <Lock size={14} /> {t('career.reviewLockedOffer')}
          </>
        )}{' '}
        {offer.eligible && <ArrowRight size={15} />}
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
        <span className="tag tag--outline">{offer.offerLabel ?? TIER_LABEL[airline.tier]}</span>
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
        <span className="mono">{t('career.payFactor', { factor: airline.payMultiplier.toFixed(2) })}</span>
        <span className="tag tag--neutral">
          <Lock size={11} />{' '}
          {offer.blockers.length === 1
            ? t('career.missingReqsOne')
            : t('career.missingReqsMany', { count: offer.blockers.length })}
        </span>
      </div>
    </article>
  );
}

export default CareerView;
