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
  const steps = TIER_STEPS[pilot.focus];

  function handleRegion(region: string) {
    const next = updatePreferredRegions(career, region ? [region] : []);
    onCareerChange(next);
    toast(
      region
        ? `Flying region set to ${region}. Applications and offers now follow this region.`
        : 'Flying region cleared. Applications and offers show every region.',
      'success',
    );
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
          `Offer${accepted.length === 1 ? '' : 's'} received from ${accepted.join(', ')}. Review and sign below.`,
          'success',
        );
      } else {
        toast(
          `All ${result.results.length} application${result.results.length === 1 ? '' : 's'} were declined. Other airlines remain open for your next round.`,
          'info',
        );
      }
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not submit applications.', 'error');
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
        `Signed with ${airline?.name ?? 'your new airline'}. ${result.baseAward.message} Signing bonus ${formatMoney(result.offer.signingBonus)} is in your balance.`,
        'success',
      );
      setSelectedOffer(null);
    } catch (error) {
      setSignError(error instanceof Error ? error.message : 'Could not accept this offer.');
    }
  }

  function handleTransfer(code: string) {
    try {
      const result = requestBaseTransfer(career, code);
      onCareerChange(result.state);
      toast(`${result.message} Company seniority: ${result.seniority} pts.`, 'success');
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Could not request a base transfer.', 'error');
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
        `Signed with ${airline?.name ?? 'your new airline'}. You are now on the ${result.state.pilot.focus} track. ${result.baseAward.message} Signing bonus ${formatMoney(result.offer.signingBonus)} is in your balance. New track offers open after ${TRACK_SWITCH_COOLDOWN_SECTORS} sectors at your new airline.`,
        'success',
      );
      setSelectedSwitch(null);
    } catch (error) {
      setSwitchError(error instanceof Error ? error.message : 'Could not accept this track offer.');
    }
  }

  function handleDeclineSwitch() {
    if (!selectedSwitch) return;
    try {
      const airline = getAirline(selectedSwitch.airlineId);
      const next = declineTrackOffer(career, selectedSwitch.airlineId);
      onCareerChange(next);
      toast(
        `Offer from ${airline?.name ?? 'this airline'} declined. It stays hidden until offers refresh.`,
        'info',
      );
      setSelectedSwitch(null);
    } catch (error) {
      setSwitchError(error instanceof Error ? error.message : 'Could not decline this track offer.');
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
                {pathwayPayMultiplier(pilot) > 1 && (
                  <span className="tag tag--good">Regional pathway +{Math.round(REGIONAL_PATHWAY_BONUS * 100)}% pay</span>
                )}
                {pilot.hiredAt && <span className="tag tag--outline">Hired {formatDate(pilot.hiredAt)}</span>}
              </div>
              <dl className="detail-list detail-list--compact">
                <div>
                  <dt>Base</dt>
                  <dd>
                    <MapPin size={13} /> {pilot.baseIata}{getAirport(pilot.baseIata) ? ` · ${getAirport(pilot.baseIata)?.name}` : ''}
                    {lastBaseAssignment && (
                      <small className="career-base__note">
                        {lastBaseAssignment.kind === 'transfer' ? 'Transfer' : 'Assigned at hire'}
                        {lastBaseAssignment.preferenceRank ? ` · choice ${lastBaseAssignment.preferenceRank}` : ''}
                        {lastBaseAssignment.juniorAssignment ? ' · junior assignment' : ''} · {formatDate(lastBaseAssignment.at)}
                      </small>
                    )}
                  </dd>
                </div>
                <div>
                  <dt>Company seniority</dt>
                  <dd>
                    {seniority} pts
                    <small className="career-base__note">Grows with time at the airline, flight hours and rank</small>
                  </dd>
                </div>
                <div>
                  <dt>Hubs</dt>
                  <dd>{currentAirline.hubs.join(' · ')}</dd>
                </div>
                <div>
                  <dt>Career track</dt>
                  <dd>{pilot.focus === 'cargo' ? 'Cargo' : 'Passenger'} · {careerStartLabel(pilot)}</dd>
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
                  ? 'You do not hold a type rating yet, so airlines cannot accept an application. Complete an entry-level rating in the Academy first.'
                  : applications
                    ? eligible.length > 0
                      ? `You have ${eligible.length} offer${eligible.length === 1 ? '' : 's'} from your applications. Review and sign below, or keep applying to other airlines.`
                      : 'Choose up to three regional or low-cost airlines below and submit your applications. Accepted offers appear here to sign.'
                    : 'Your type rating is on your licence. Eligible airlines below are ready to offer you a contract. Sign one to unlock its real routes.'}
              </p>
              <div className="career-employer__actions">
                {pilot.ratingIds.length === 0 ? (
                  <button type="button" className="btn btn--primary btn--sm" onClick={() => onNavigate('training')}>
                    Earn a type rating <ArrowRight size={14} />
                  </button>
                ) : eligible.length > 0 ? (
                  <span className="callout callout--good career-employer__ready">
                    <CheckCircle size={15} /> {eligible.length} offer{eligible.length === 1 ? '' : 's'} ready to sign below.
                  </span>
                ) : (
                  <span className="callout callout--info career-employer__ready">
                    <Briefcase size={15} /> Applications are open below.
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
              ? 'Cargo pilots move from feeder freight to global heavy lift. Major cargo carriers normally require Captain rank, 180 hours and two type ratings; strong and high performers get a fast-track offer sooner.'
              : 'Passenger pilots climb from regionals to low-cost carriers, then to legacy majors. Legacy carriers normally require Captain rank, 180 hours and two type ratings; strong and high performers get a fast-track offer sooner.'}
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
            <div>
              <span className="mono">Performance</span>
              <strong>{performance.score}/100 · {performance.label}</strong>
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

      {currentAirline && (
        <section className="card card--pad base-transfer" style={{ marginBottom: 18 }}>
          <div className="section-head">
            <div>
              <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Home base &amp; transfers</div>
              <h2 className="section-title" style={{ marginTop: 8 }}>Request a base transfer</h2>
              <p className="section-head__sub">
                Your company seniority is {seniority} points. High-demand bases need {BASE_HIGH_SENIORITY} points; medium-demand
                bases need {BASE_MEDIUM_SENIORITY}. Seniority grows with time at {currentAirline.name}, career flight hours and rank.
                Free-flight hours do not count.
              </p>
            </div>
            <span className="tag tag--outline"><MapPin size={11} /> {seniority} pts seniority</span>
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
                    <small>{getAirport(code)?.city ?? ''} · {baseDemandLabel(demand)} · {required === 0 ? 'open' : `${required} pts`}</small>
                  </div>
                  {isCurrent ? (
                    <span className="tag tag--good">Current base</span>
                  ) : canHold ? (
                    <button type="button" className="btn btn--outline btn--sm" onClick={() => handleTransfer(code)}>
                      Request transfer
                    </button>
                  ) : (
                    <span className="tag tag--neutral"><Lock size={10} /> Needs {required} pts</span>
                  )}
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
            aria-selected={tab === 'switch'}
            className={`seg__btn ${tab === 'switch' ? 'seg__btn--active' : ''}`}
            onClick={() => onTabChange('switch')}
          >
            <ArrowLeftRight size={14} /> Track offers
            <span className="seg__count">{trackOffers.length}</span>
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
          <button
            type="button"
            role="tab"
            aria-selected={tab === 'achievements'}
            className={`seg__btn ${tab === 'achievements' ? 'seg__btn--active' : ''}`}
            onClick={() => onTabChange('achievements')}
          >
            <Trophy size={14} /> Achievements
            <span className="seg__count">{unlockedAchievements}/{achievements.length}</span>
          </button>
        </div>
        {tab === 'offers' && (
          <span className="career-tabs-row__note">
            {eligible.length} ready · {targets.length} target{targets.length === 1 ? '' : 's'}
          </span>
        )}
        {tab === 'achievements' && (
          <span className="career-tabs-row__note">
            {unlockedAchievements} earned · {achievements.length - unlockedAchievements} to go
          </span>
        )}
        {tab === 'switch' && (
          <span className="career-tabs-row__note">
            {switchCooldown > 0
              ? `Next offers in ${switchCooldown} sector${switchCooldown === 1 ? '' : 's'}`
              : `${trackOffers.filter((offer) => offer.eligible).length} ready · ${trackOffers.filter((offer) => !offer.eligible).length} licence needed · refresh in ${refreshIn}`}
          </span>
        )}
      </div>

      {tab === 'offers' && (
        <div className="career-panel page-enter" role="tabpanel">
          <div className="region-bar">
            <div className="region-bar__head">
              <span className="region-bar__title"><Globe size={14} /> Flying region</span>
              <span className="region-bar__note">
                {preferredRegion
                  ? `Applications and offers stay in ${preferredRegion}.`
                  : 'Applications and offers show every region.'}
              </span>
            </div>
            <div className="region-bar__grid" role="radiogroup" aria-label="Preferred flying region">
              <button
                type="button"
                role="radio"
                aria-checked={!preferredRegion}
                className={`region-chip ${!preferredRegion ? 'region-chip--active' : ''}`}
                onClick={() => handleRegion('')}
              >
                Any region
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
                  {region}
                </button>
              ))}
            </div>
          </div>
          {fastTrackPartners(currentAirline).length > 0 && (
            <div className="callout callout--info fasttrack-note">
              <Star size={16} />
              <span>
                <strong>Partner fast-track from {currentAirline?.name}:</strong>{' '}
                {fastTrackPartners(currentAirline).map((id) => getAirline(id)?.name ?? id).join(', ')}. Strong or elite performance
                (score 68+) unlocks a First Officer offer at those carriers with 90 hours (66 for elite) and two ratings — one
                rank earlier than the normal legacy path. Lower scores can still build time and apply normally.
              </span>
            </div>
          )}
          <div className="callout callout--info performance-note">
            <TrendingUp size={16} />
            <span>
              <strong>Performance: {performance.score}/100 · {performance.label}.</strong> {performance.note} Your score uses your
              landing average, type ratings, flight hours and rank. Higher scores bring better offers and sooner legacy carrier
              offers; lower scores bring more regional and smaller-carrier offers.
            </span>
          </div>
          {applications && !currentAirline && (
            <section className="career-section application-panel">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Airline applications</div>
                  <h2 className="section-title" style={{ marginTop: 8 }}>Apply to airlines</h2>
                  <p className="section-head__sub">
                    Apply to up to three regional or low-cost airlines per round. Each airline has a high, medium or low
                    acceptance rate. Declined airlines stay closed; every other open airline remains available for your next round.
                  </p>
                </div>
                <span className="tag tag--outline">{pilot.ratingIds.length === 0 ? 'Type rating needed' : `${applicationChoices.length} open`}</span>
              </div>
              {pilot.ratingIds.length === 0 ? (
                <div className="callout callout--info">
                  <GraduationCap size={16} />
                  <span>You need an entry-level type rating before airlines will accept an application. Earn one in the Academy first.</span>
                </div>
              ) : (
                <>
                  {applications.length > 0 && (
                    <div className="application-history">
                      <div className="application-history__head">
                        <strong>Application history</strong>
                        <span>{applications.length} submitted</span>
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
                                    ? 'Offer ready to sign below'
                                    : entry.status === 'hired'
                                      ? 'Hired'
                                      : 'Declined'}
                                </small>
                              </div>
                              <span className={`tag ${entry.status === 'denied' ? 'tag--neutral' : 'tag--good'}`}>
                                {entry.status === 'offer' ? 'Offer' : entry.status === 'hired' ? 'Hired' : 'Declined'}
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
                          Open airlines · {usingOutside ? (preferredRegion ? `${preferredRegion} + other regions` : 'All regions') : preferredRegion}
                        </strong>
                        <small>{applicationChoices.length} airline{applicationChoices.length === 1 ? '' : 's'} available. Choose up to three.</small>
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
                          {showOutsideRegion ? `Only ${preferredRegion}` : `Include other regions (${outsideChoicesCount})`}
                        </button>
                      )}
                    </div>
                    {preferredRegion && !hasInRegionRemaining && outsideChoicesCount > 0 && (
                      <p className="field__hint">
                        No un-applied airlines are left in {preferredRegion}. Other regions are shown so you can relocate if you have to.
                      </p>
                    )}
                    {applicationChoices.length === 0 ? (
                      <div className="callout callout--info">
                        <Briefcase size={16} />
                        <span>No airlines are open for applications with your current rating. Change your flying region or earn another type rating in the Academy.</span>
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
                                  <span className="tag tag--neutral">{airline.tier === 'lcc' ? 'Low-cost' : 'Regional'}</span>
                                  <span className="tag tag--neutral">{airline.region}</span>
                                  {!inPreferredRegion && <span className="tag tag--outline">Relocate</span>}
                                </span>
                                {fastTrackPartners(airline).length > 0 ? (
                                  <span className="application-card__fasttrack">
                                    <Star size={11} /> Fast-track to{' '}
                                    {fastTrackPartners(airline).map((id) => getAirline(id)?.name ?? id).join(' · ')}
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
                          ? 'Select up to three airlines.'
                          : `${appSelection.length} of 3 selected`}
                      </span>
                      <button
                        type="button"
                        className="btn btn--primary"
                        onClick={handleApply}
                        disabled={appSelection.length === 0}
                      >
                        <Send size={15} /> Submit application{appSelection.length === 1 ? '' : 's'}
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

          {offers.length === 0 && !(applications && !currentAirline) && (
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

      {tab === 'switch' && (
        <div className="career-panel page-enter" role="tabpanel">
          <div className="callout callout--info rank-intro">
            <ArrowLeftRight size={16} />
            <span>
              <strong>Switch tracks through an airline offer.</strong> Regional pilots get offers from opposite-track
              regionals, including cargo feeders. Low-cost and legacy pilots get offers from opposite-track major carriers.
              You must buy the listed type rating licence in the Academy before you can accept an offer. Your rank, hours,
              ratings, logbook and balance stay with you. Company seniority starts again at the new airline. New offers
              are rolled every {TRACK_OFFER_REFRESH_SECTORS} career sectors, and each switch starts a{' '}
              {TRACK_SWITCH_COOLDOWN_SECTORS}-sector wait before new offers open.
            </span>
          </div>
          {trackOffers.length === 0 ? (
            <div className="card">
              <EmptyState
                icon={Award}
                tone="brand"
                title="You currently don't have any offers."
                text={
                  switchCooldown > 0
                    ? `You recently switched tracks. To stop quick switches back, new offers open after you fly ${switchCooldown} more sector${switchCooldown === 1 ? '' : 's'}.`
                    : `No airline on the other track has made you an offer yet. Offers refresh every ${TRACK_OFFER_REFRESH_SECTORS} career sectors. Next refresh in ${refreshIn} sector${refreshIn === 1 ? '' : 's'}.`
                }
                action={
                  <button type="button" className="btn btn--outline" onClick={() => onTabChange('offers')}>
                    View airline contracts
                  </button>
                }
              />
            </div>
          ) : (
            <section className="career-section">
              <div className="section-head">
                <div>
                  <div className="eyebrow eyebrow--plain">
                    <span className="eyebrow__tick" /> Cross-track offers
                  </div>
                  <h2 className="section-title" style={{ marginTop: 8 }}>
                    Passenger{' '}
                    <ArrowLeftRight size={18} style={{ verticalAlign: 'middle' }} /> Cargo
                  </h2>
                  <p className="section-head__sub">
                    Each offer moves you to the other track if you accept. Pay estimates show monthly salary plus 16
                    sectors at your current rank. Fresh offers arrive every {TRACK_OFFER_REFRESH_SECTORS} career sectors;
                    next refresh in {refreshIn} sector{refreshIn === 1 ? '' : 's'}. Decline an offer to hide it until the
                    next refresh.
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
              <strong>Little wins along the way.</strong> Achievements unlock by themselves as your career grows. They
              give no pay, XP or rank. Only career sectors count; free flights do not count.
            </span>
          </div>
          <section className="career-section">
            <div className="section-head">
              <div>
                <div className="eyebrow eyebrow--plain"><span className="eyebrow__tick" /> Milestones</div>
                <h2 className="section-title" style={{ marginTop: 8 }}>
                  {unlockedAchievements} of {achievements.length} unlocked
                </h2>
                <p className="section-head__sub">
                  Keep flying to fill the bars on locked achievements. Each new achievement shows a short message and
                  stays on this list.
                </p>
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
                          <span className="tag tag--good"><Check size={11} /> Unlocked</span>
                        ) : item.target > 1 ? (
                          <span className="tag tag--neutral mono">{item.current}/{item.target}</span>
                        ) : (
                          <span className="tag tag--neutral"><Lock size={10} /> Locked</span>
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

            {selectedOffer.fastTrack && (
              <div className="callout callout--info fasttrack-note">
                <Star size={15} />
                <span>
                  <strong>Partner fast-track offer.</strong> Strong performance at {currentAirline?.name ?? 'your regional'}{' '}
                  unlocks this contract at {selectedOffer.role} with reduced flight-hour requirements.
                </span>
              </div>
            )}

            <div className="offer-modal__grid">
              <div>
                <span>Role</span>
                <strong>{selectedOffer.role}</strong>
                <small>{getRank(pilot.rankIndex).name}</small>
              </div>
              <div>
                <span>Company seniority</span>
                <strong>{seniority} pts</strong>
                <small>High-demand bases need {BASE_HIGH_SENIORITY} pts</small>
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

            {selectedAirline.hubs.length > 0 && (
              <div className="offer-base-prefs">
                <div className="offer-base-prefs__head">
                  <strong>Rank your top {modalBaseSlots.length} home base{modalBaseSlots.length === 1 ? '' : 's'}</strong>
                  <span className="tag tag--outline"><MapPin size={11} /> {seniority} seniority pts</span>
                </div>
                <p className="offer-base-prefs__sub">
                  {modalBaseSlots.length === 1
                    ? `${selectedAirline.name} has one base, ${selectedAirline.hubs[0]}. You are assigned there on hire.`
                    : 'The airline awards the highest choice your seniority can hold. Popular bases need more seniority. If none are open to you yet, the airline assigns the least popular of your choices as a junior base.'}
                </p>
                <div className="offer-base-prefs__grid">
                  {modalBaseSlots.map((_, slot) => (
                    <label className="field" key={slot}>
                      <span className="field__label">Choice {slot + 1}</span>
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
                              {required === 0 ? 'open' : `${required} pts`}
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
                          {onlyBase ? 'only base · assigned on hire' : required === 0 ? 'open' : `needs ${required} pts`}
                        </span>
                        {canHold ? <CheckCircle size={13} /> : <Lock size={12} />}
                      </li>
                    );
                  })}
                </ul>
              </div>
            )}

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
                  Signing ends your time at <strong>{currentAirline.name}</strong>. Your base is awarded from your choices above,
                  your schedule switches to {selectedAirline.name} routes, and your new {selectedOffer.role.toLowerCase()} contract
                  starts now. Hours, ratings, logbook and balance stay with you.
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
        kicker="Track switch offer"
        title={selectedSwitchAirline ? `Switch to ${selectedSwitchAirline.name}` : 'Track switch offer'}
        size="md"
        footer={
          <>
            <button
              type="button"
              className="btn btn--ghost"
              style={{ marginRight: 'auto' }}
              onClick={handleDeclineSwitch}
            >
              Decline offer
            </button>
            <button type="button" className="btn btn--outline" onClick={() => setSelectedSwitch(null)}>
              Not now
            </button>
            {selectedSwitch?.eligible ? (
              <button type="button" className="btn btn--primary" onClick={handleAcceptSwitch}>
                Accept &amp; switch <ArrowRight size={16} />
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
                Go to Academy <GraduationCap size={16} />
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
                    {selectedSwitchAirline.cargo ? 'Cargo' : 'Passenger'} track
                  </span>
                  <span className="tag tag--neutral">{selectedSwitchAirline.region}</span>
                  <span className="tag tag--brand">{selectedSwitch.offerLabel}</span>
                </div>
              </div>
            </div>

            <p className="offer-modal__desc">{selectedSwitchAirline.description}</p>

            <div className="callout callout--info">
              <ArrowLeftRight size={15} />
              <span>
                This offer moves your career from the <strong>{selectedSwitch.fromFocus}</strong> track to the{' '}
                <strong>{selectedSwitch.toFocus}</strong> track. Your rank, hours, ratings, logbook and balance stay with you.
                Company seniority starts again at the new airline.
              </span>
            </div>

            <div className="track-offer__pay">
              <div>
                <span>Current monthly pay</span>
                <strong>{formatMoney(selectedSwitch.currentMonthlyPay)}</strong>
                <small>{currentAirline?.name ?? 'Current airline'}</small>
              </div>
              <div>
                <span>After switch</span>
                <strong>{formatMoney(selectedSwitch.newMonthlyPay)}</strong>
                <small>{selectedSwitchAirline.name}</small>
              </div>
              <div className={`track-offer__delta ${selectedSwitch.payDifference >= 0 ? 'is-up' : 'is-down'}`}>
                <span>Pay difference</span>
                <strong>{formatSignedMoney(selectedSwitch.payDifference)} / month</strong>
                <small>
                  {selectedSwitch.payPercentChange === null
                    ? '—'
                    : `${selectedSwitch.payPercentChange > 0 ? '+' : ''}${selectedSwitch.payPercentChange}%`}
                </small>
              </div>
            </div>
            <p className="field__hint">
              Estimate: monthly salary plus 16 sectors on a typical route at your current rank.
            </p>

            <div className="offer-modal__grid">
              <div>
                <span>Role</span>
                <strong>{selectedSwitch.role}</strong>
                <small>At your current rank</small>
              </div>
              <div>
                <span>Home bases</span>
                <strong>{selectedSwitchAirline.hubs.slice(0, 3).join(' · ')}</strong>
                <small>Base awarded using your seniority</small>
              </div>
              <div>
                <span>Assigned aircraft</span>
                <strong>{AIRCRAFT[selectedSwitch.aircraftCode]?.name ?? selectedSwitch.aircraftCode}</strong>
                <small className="mono">{selectedSwitch.aircraftCode}</small>
              </div>
              <div>
                <span>Required licence</span>
                <strong>{RATINGS_BY_ID[selectedSwitch.requiredRatingId]?.name ?? selectedSwitch.requiredRatingId}</strong>
                <small>
                  {selectedSwitch.eligible
                    ? 'On your licence'
                    : `Buy in Academy · ${formatMoney(RATINGS_BY_ID[selectedSwitch.requiredRatingId]?.cost ?? 0)}`}
                </small>
              </div>
            </div>

            <div className="offer-modal__bonus">
              <span><ShieldCheck size={15} /> Signing bonus, paid immediately</span>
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
                <span>
                  You cannot accept this offer until you buy the required licence in the Academy. Your progress stays
                  saved while you train.
                </span>
              </div>
            )}

            {currentAirline && (
              <div className="callout callout--warn">
                <Lock size={15} />
                <span>
                  Accepting ends your time at <strong>{currentAirline.name}</strong>. Your schedule switches to{' '}
                  {selectedSwitchAirline.name} routes and your career track changes to {selectedSwitch.toFocus}. Hours,
                  ratings, logbook and balance stay with you.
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
        <span className="tag tag--neutral">{airline.cargo ? <Package size={11} /> : <Users size={11} />} {airline.cargo ? 'Cargo' : 'Passenger'}</span>
        <span className="tag tag--neutral">{airline.region}</span>
        <span className="tag tag--outline">x{airline.payMultiplier.toFixed(2)} pay factor</span>
        {offer.offerLabel && <span className="tag tag--brand">{offer.offerLabel}</span>}
        {offer.fastTrack && (
          <span className="tag tag--accept tag--accept-high"><Star size={11} /> Partner fast-track</span>
        )}
      </div>
      <dl className="offer-facts">
        <div>
          <dt>Role</dt>
          <dd>{offer.role}</dd>
        </div>
        <div>
          <dt>Home bases</dt>
          <dd>{airline.hubs.join(' · ')}</dd>
        </div>
        <div>
          <dt>Base award</dt>
          <dd>
            {airline.hubs.length === 1
              ? `1 base · ${airline.hubs[0]}`
              : `Pick ${Math.min(3, airline.hubs.length)} choice${Math.min(3, airline.hubs.length) === 1 ? '' : 's'} · seniority decides`}
          </dd>
        </div>
        <div>
          <dt>Assigned aircraft</dt>
          <dd>{AIRCRAFT[offer.aircraftCode]?.name ?? offer.aircraftCode}</dd>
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
          {airline.cargo ? <Package size={11} /> : <Users size={11} />}
          {airline.cargo ? 'Cargo' : 'Passenger'} track
        </span>
        <span className="tag tag--neutral">{airline.region}</span>
        <span className="tag tag--brand">{offer.offerLabel}</span>
        {offer.eligible ? (
          <span className="tag tag--good"><CheckCircle size={11} /> Licence ready</span>
        ) : (
          <span className="tag tag--outline"><Lock size={11} /> Licence needed</span>
        )}
      </div>
      <dl className="offer-facts">
        <div>
          <dt>Role</dt>
          <dd>{offer.role}</dd>
        </div>
        <div>
          <dt>Home bases</dt>
          <dd>{airline.hubs.join(' · ')}</dd>
        </div>
        <div>
          <dt>Required licence</dt>
          <dd>{rating?.name ?? offer.requiredRatingId}</dd>
        </div>
        <div>
          <dt>Assigned aircraft</dt>
          <dd>{AIRCRAFT[offer.aircraftCode]?.name ?? offer.aircraftCode}</dd>
        </div>
      </dl>
      <div className="track-offer__pay">
        <div>
          <span>Current pay estimate</span>
          <strong>{formatMoney(offer.currentMonthlyPay)}<small>/month</small></strong>
        </div>
        <div>
          <span>If you switch</span>
          <strong>{formatMoney(offer.newMonthlyPay)}<small>/month</small></strong>
        </div>
        <div className={`track-offer__delta ${offer.payDifference >= 0 ? 'is-up' : 'is-down'}`}>
          <span>Pay difference</span>
          <strong>{formatSignedMoney(offer.payDifference)}<small>/month</small></strong>
          <small>{percentLabel}</small>
        </div>
      </div>
      <p className="field__hint">Estimate: monthly salary plus 16 sectors on a typical route at your current rank.</p>
      <div className="offer-card__bonus">
        <span>Signing bonus</span>
        <strong>+{formatMoney(offer.signingBonus)}</strong>
      </div>
      {!offer.eligible && (
        <p className="track-offer-card__hint">
          Buy the {rating?.name ?? offer.requiredRatingId} licence in the Academy to accept this offer.
        </p>
      )}
      <button
        type="button"
        className={`btn ${offer.eligible ? 'btn--primary' : 'btn--outline'} btn--block offer-card__btn`}
        onClick={onReview}
      >
        {offer.eligible ? 'Review offer' : <><Lock size={14} /> Review locked offer</>} {offer.eligible && <ArrowRight size={15} />}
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
        <span className="mono">x{airline.payMultiplier.toFixed(2)} pay factor</span>
        <span className="tag tag--neutral"><Lock size={11} /> {offer.blockers.length} requirement{offer.blockers.length === 1 ? '' : 's'} missing</span>
      </div>
    </article>
  );
}

export default CareerView;
