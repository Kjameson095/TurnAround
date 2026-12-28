import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle,
  Circle,
  Globe,
  Info,
  MapPin,
  Package,
  Plane,
  PlaneTakeoff,
  Sparkles,
  Star,
  type LucideIcon,
} from 'lucide-react';
import type { Airline, StartPath } from '../types';
import { AIRCRAFT, RATINGS_BY_ID, TYPE_RATINGS } from '../data/fleet';
import { ALL_ROUTES } from '../data/networks';
import { RANKS } from '../data/ranks';
import {
  AIRLINES,
  FLYING_REGIONS,
  acceptanceLabel,
  airlineAcceptanceBand,
  fastTrackPartners,
  starterAircraftCodeFor,
} from '../data/airlines';
import {
  STARTER_DEFAULT_LICENSE,
  STARTER_LICENSES,
  STARTER_PATH_FOCUS,
  STARTER_PATH_LABEL,
  aircraftAvailability,
  starterAirlinePool,
  starterLicenseOptions,
} from '../data/starting';
import {
  REGIONAL_ADVANCE,
  REGIONAL_PRIOR_FLIGHTS,
  REGIONAL_PRIOR_HOURS,
} from '../lib/career';
import type { OnboardingInput } from '../lib/career';
import { REGIONAL_PATHWAY_BONUS, formatMoney } from '../lib/aviation';
import { formatNumber } from '../lib/locale';
import { regionLabel, t } from '../lib/i18n';
import { AirlineMark, BrandMark } from '../components/ui';

interface OnboardingProps {
  onStart: (input: OnboardingInput) => void;
  onDemo: () => void;
}

function onboardingSteps() {
  return [
    { n: 1, label: t('onb.stepPath') },
    { n: 2, label: t('onb.stepLicence') },
    { n: 3, label: t('onb.stepAirlines') },
    { n: 4, label: t('onb.stepConfirm') },
  ];
}

const PATH_ORDER: StartPath[] = ['regional', 'lcc', 'cargo'];

function buildPathCards(): Record<
  StartPath,
  { icon: LucideIcon; kicker: string; title: string; text: string; bullets: string[]; disclaimer: string }
> {
  return {
    regional: {
      icon: PlaneTakeoff,
      kicker: t('onb.path.regional.kicker'),
      title: t('onb.path.regional.title'),
      text: t('onb.path.regional.text'),
      bullets: [
        t('onb.path.regional.bullet1'),
        t('onb.path.regional.bullet2', { bonus: Math.round(REGIONAL_PATHWAY_BONUS * 100) }),
        t('onb.path.regional.bullet3'),
      ],
      disclaimer: t('onb.path.regional.disclaimer'),
    },
    lcc: {
      icon: Plane,
      kicker: t('onb.path.lcc.kicker'),
      title: t('onb.path.lcc.title'),
      text: t('onb.path.lcc.text'),
      bullets: [
        t('onb.path.lcc.bullet1'),
        t('onb.path.lcc.bullet2'),
        t('onb.path.lcc.bullet3'),
      ],
      disclaimer: t('onb.path.lcc.disclaimer'),
    },
    cargo: {
      icon: Package,
      kicker: t('onb.path.cargo.kicker'),
      title: t('onb.path.cargo.title'),
      text: t('onb.path.cargo.text'),
      bullets: [
        t('onb.path.cargo.bullet1'),
        t('onb.path.cargo.bullet2'),
        t('onb.path.cargo.bullet3'),
      ],
      disclaimer: t('onb.path.cargo.disclaimer'),
    },
  };
}

function reconcileChoices(
  nextPath: StartPath,
  nextRegion: string,
  nextStarterRatingId: string | null,
  current: string[],
): string[] {
  const pool = starterAirlinePool(nextPath, nextRegion, nextStarterRatingId);
  const kept = current.filter((id) => pool.some((airline) => airline.id === id)).slice(0, 3);
  return kept.length > 0 ? kept : pool[0] ? [pool[0].id] : [];
}

export function Onboarding({ onStart, onDemo }: OnboardingProps) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [path, setPath] = useState<StartPath>('regional');
  const [starterRatingId, setStarterRatingId] = useState<string | null>(STARTER_DEFAULT_LICENSE.regional);
  const [region, setRegion] = useState<string>('North America');
  const [choiceIds, setChoiceIds] = useState<string[]>(() =>
    reconcileChoices('regional', 'North America', STARTER_DEFAULT_LICENSE.regional, []),
  );
  const [touchedLicense, setTouchedLicense] = useState(false);
  const [touchedChoices, setTouchedChoices] = useState(false);

  const STEPS = onboardingSteps();
  const PATH_CARDS = buildPathCards();
  const focus = STARTER_PATH_FOCUS[path];
  const licenseOptions = useMemo(() => starterLicenseOptions(path), [path]);
  const starterRating = starterRatingId ? RATINGS_BY_ID[starterRatingId] ?? null : null;
  const regionChoices = useMemo(
    () => starterAirlinePool(path, region, starterRatingId),
    [path, region, starterRatingId],
  );
  const selectedChoices = useMemo(
    () =>
      choiceIds
        .map((id) => regionChoices.find((airline) => airline.id === id))
        .filter((airline): airline is Airline => Boolean(airline)),
    [choiceIds, regionChoices],
  );

  function choosePath(next: StartPath) {
    setPath(next);
    const nextRating = STARTER_DEFAULT_LICENSE[next];
    setStarterRatingId(nextRating);
    setTouchedLicense(false);
    setTouchedChoices(false);
    setChoiceIds((prev) => reconcileChoices(next, region, nextRating, prev));
  }

  function chooseLicense(ratingId: string) {
    setStarterRatingId(ratingId);
    setTouchedLicense(false);
    setTouchedChoices(false);
    setChoiceIds((prev) => reconcileChoices(path, region, ratingId, prev));
  }

  function chooseRegion(next: string) {
    setRegion(next);
    setChoiceIds((prev) => reconcileChoices(path, next, starterRatingId, prev));
  }

  function toggleChoice(id: string) {
    setChoiceIds((prev) => {
      if (prev.includes(id)) {
        return prev.length === 1 ? prev : prev.filter((entry) => entry !== id);
      }
      if (prev.length >= 3) return [...prev.slice(0, 2), id];
      return [...prev, id];
    });
  }

  const licenseIssue = !starterRatingId ? t('onb.issue.license') : null;
  const choiceIssue =
    starterRatingId && selectedChoices.length === 0
      ? t('onb.issue.noAirlines', {
          path: STARTER_PATH_LABEL[path],
          region,
          rating: starterRating?.name ?? t('onb.fallback.selectedLicence'),
        })
      : null;

  function goToAirlinesStep() {
    setTouchedLicense(true);
    if (licenseIssue) return;
    setStep(3);
  }

  function goToConfirmStep() {
    setTouchedChoices(true);
    if (choiceIssue) return;
    setStep(4);
  }

  function launch() {
    onStart({
      name,
      focus,
      path,
      starterRatingId: starterRatingId ?? undefined,
      starterAirlineIds: selectedChoices.map((airline) => airline.id),
      preferredRegions: region ? [region] : undefined,
    });
  }

  const displayName = name.trim() || t('onb.defaultName');
  const routeCount = formatNumber(ALL_ROUTES.length);

  return (
    <div className="onb">
      <aside className="onb-left">
        <div className="onb-left__glow" aria-hidden="true" />
        <div className="onb-left__grid" aria-hidden="true" />
        <div className="onb-left__inner">
          <BrandMark light />
          <div className="onb-left__copy">
            <div className="eyebrow eyebrow--light">
              <span className="eyebrow__tick" />
              {t('onb.left.eyebrow')}
            </div>
            <h1 className="onb-headline">
              {t('onb.headlineFrom')}
              <br />
              {t('onb.headlineTo')} <em>{t('onb.headlineCaptain')}</em>
            </h1>
            <p className="onb-sub">{t('onb.left.sub')}</p>
            <dl className="onb-stats">
              <div>
                <dt>{t('onb.stats.airlines')}</dt>
                <dd>{formatNumber(AIRLINES.length)}</dd>
              </div>
              <div>
                <dt>{t('onb.stats.routes')}</dt>
                <dd>{routeCount}</dd>
              </div>
              <div>
                <dt>{t('onb.stats.ratings')}</dt>
                <dd>{formatNumber(TYPE_RATINGS.length)}</dd>
              </div>
              <div>
                <dt>{t('onb.stats.ranks')}</dt>
                <dd>{formatNumber(RANKS.length)}</dd>
              </div>
            </dl>
          </div>

          <div className="onb-board" aria-hidden="true">
            <div className="onb-board__head">
              <span>{t('onb.board.departures')}</span>
              <span className="onb-board__live">
                <span className="pulse-dot" /> {t('onb.board.live')}
              </span>
            </div>
            <div className="onb-board__row">
              <span className="mono">TA 101</span>
              <span className="onb-board__route">JFK <i>→</i> LHR</span>
              <span className="onb-board__status">{t('onb.board.boarding')}</span>
            </div>
            <div className="onb-board__row">
              <span className="mono">TA 204</span>
              <span className="onb-board__route">LAX <i>→</i> NRT</span>
              <span className="onb-board__status onb-board__status--go">{t('onb.board.onTime')}</span>
            </div>
            <div className="onb-board__row">
              <span className="mono">TA 318</span>
              <span className="onb-board__route">FRA <i>→</i> SIN</span>
              <span className="onb-board__status">{t('onb.board.gate', { gate: 'B12' })}</span>
            </div>
          </div>
        </div>
        <div className="onb-left__foot">
          <span>{t('onb.foot.localFirst')}</span>
          <span>{t('onb.foot.noAccount')}</span>
          <span>{t('onb.foot.msfs')}</span>
        </div>
      </aside>

      <main className="onb-right">
        <div className="onb-topbar">
          <span className="onb-mobile-brand">
            <BrandMark light compact />
          </span>
          <button type="button" className="onb-demo" onClick={onDemo}>
            <Sparkles size={15} />
            {t('onb.demo')}
          </button>
        </div>

        <div className="onb-panel">
          <ol className="onb-steps" aria-label={t('onb.stepsAria')}>
            {STEPS.map((item, index) => {
              const state = step === item.n ? 'current' : step > item.n ? 'done' : 'todo';
              return (
                <li key={item.n} className={`onb-step onb-step--${state}`} aria-current={state === 'current' ? 'step' : undefined}>
                  <span className="onb-step__num">{state === 'done' ? <Check size={13} strokeWidth={3} /> : `0${item.n}`}</span>
                  <span className="onb-step__label">{item.label}</span>
                  {index < STEPS.length - 1 && <span className="onb-step__line" aria-hidden="true" />}
                </li>
              );
            })}
          </ol>

          <div className="onb-content" key={step}>
            {step === 1 && (
              <>
                <div className="eyebrow">
                  <span className="eyebrow__tick" /> {t('onb.step1.eyebrow')}
                </div>
                <h2 className="onb-title">{t('onb.step1.title')}</h2>
                <p className="onb-lead">{t('onb.step1.lead')}</p>

                <label className="field onb-name">
                  <span className="field__label">
                    {t('onb.nameLabel')} <small>{t('onb.optional')}</small>
                  </span>
                  <input
                    className="input"
                    type="text"
                    value={name}
                    maxLength={36}
                    placeholder={t('onb.namePlaceholder')}
                    autoComplete="name"
                    onChange={(event) => setName(event.target.value)}
                  />
                  <span className="field__hint">{t('onb.nameHint')}</span>
                </label>

                <fieldset className="onb-fieldset">
                  <legend className="sr-only">{t('onb.choosePathLegend')}</legend>
                  <div className="onb-choice-grid onb-choice-grid--paths">
                    {PATH_ORDER.map((option) => {
                      const card = PATH_CARDS[option];
                      const Icon = card.icon;
                      const selected = path === option;
                      const licenses = STARTER_LICENSES[option]
                        .map((id) => RATINGS_BY_ID[id])
                        .filter(Boolean);
                      return (
                        <button
                          key={option}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`choice-card choice-card--path ${selected ? 'choice-card--selected' : ''}`}
                          onClick={() => choosePath(option)}
                        >
                          <span className="choice-card__top">
                            <span className="choice-card__icon">
                              <Icon size={20} />
                            </span>
                            <span className="choice-card__radio">{selected ? <CheckCircle size={20} /> : <Circle size={20} />}</span>
                          </span>
                          <span className="choice-card__kicker">{card.kicker}</span>
                          <span className="choice-card__title">{card.title}</span>
                          <span className="choice-card__text">{card.text}</span>
                          <span className="choice-card__list">
                            {licenses.map((rating) => {
                              const availability = aircraftAvailability(rating);
                              return (
                                <span key={rating.id} className="onb-path-license">
                                  <Check size={13} /> {rating.name}
                                  <small>{availability.label}</small>
                                </span>
                              );
                            })}
                            {card.bullets.map((bullet) => (
                              <span key={bullet}><Check size={13} /> {bullet}</span>
                            ))}
                          </span>
                          <span className="choice-card__disclaimer">{card.disclaimer}</span>
                        </button>
                      );
                    })}
                  </div>
                </fieldset>

                <div className="onb-actions">
                  <span className="onb-actions__hint">{t('onb.actions.step1Hint')}</span>
                  <button type="button" className="btn btn--primary btn--lg" onClick={() => setStep(2)}>
                    {t('onb.continue')} <ArrowRight size={17} />
                  </button>
                </div>
              </>
            )}

            {(step === 2 || step === 3) && (
              <>
                <div className="eyebrow">
                  <span className="eyebrow__tick" />{' '}
                  {t('onb.stepEyebrow', {
                    step,
                    label: step === 2 ? t('onb.stepLicence') : t('onb.stepAirlines'),
                  })}
                </div>
                <h2 className="onb-title">{step === 2 ? t('onb.step2.title') : t('onb.step3.title')}</h2>
                <p className="onb-lead">
                  {step === 2
                    ? path === 'cargo'
                      ? t('onb.step2.lead.cargo')
                      : t('onb.step2.lead.other', { path: STARTER_PATH_LABEL[path] })
                    : t('onb.step3.lead', { rating: starterRating?.name ?? t('onb.fallback.selected') })}
                </p>

                {step === 2 && (
                <>
                <fieldset className="onb-fieldset onb-fleet">
                  <legend className="sr-only">{t('onb.license.legend')}</legend>
                  <div className="onb-starters__head">
                    <div>
                      <h3 className="onb-subtitle">
                        <Plane size={16} /> {t('onb.license.heading')}
                      </h3>
                      <p className="onb-starters__sub">
                        {t('onb.license.sub', { path: STARTER_PATH_LABEL[path] })}
                      </p>
                    </div>
                    <span className="tag tag--outline">
                      {starterRatingId ? t('onb.license.selectedOne') : t('onb.license.chooseOne')}
                    </span>
                  </div>
                  <div className="onb-fleet__grid" role="radiogroup" aria-label={t('onb.license.legend')}>
                    {licenseOptions.map((rating) => {
                      const selected = starterRatingId === rating.id;
                      const availability = aircraftAvailability(rating);
                      return (
                        <button
                          key={rating.id}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`onb-fleet__choice ${selected ? 'onb-fleet__choice--selected' : ''}`}
                          onClick={() => chooseLicense(rating.id)}
                        >
                          <span className="onb-fleet__check">
                            {selected ? <CheckCircle size={18} /> : <Circle size={18} />}
                          </span>
                          <span className="onb-fleet__body">
                            <span className="onb-fleet__name">{rating.name}</span>
                            <small>{rating.aircraftNote}</small>
                            <span className={`tag ${availability.free ? 'tag--good' : 'tag--outline'} onb-fleet__tag`}>
                              {availability.label}
                            </span>
                            {path === 'cargo' && rating.id === 'c208' ? (
                              <span className="tag tag--good onb-fleet__tag">{t('onb.license.defaultCargo')}</span>
                            ) : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {path === 'regional' ? (
                    <div className="callout callout--warn onb-license-note">
                      <AlertTriangle size={15} />
                      <span>{t('onb.license.regionalNote')}</span>
                    </div>
                  ) : path === 'lcc' ? (
                    <div className="callout callout--info onb-license-note">
                      <Info size={15} />
                      <span>{t('onb.license.lccNote')}</span>
                    </div>
                  ) : (
                    <div className="callout callout--info onb-license-note">
                      <Info size={15} />
                      <span>{t('onb.license.cargoNote')}</span>
                    </div>
                  )}
                </fieldset>
                </>
                )}

                {step === 3 && (
                <>
                <div className="onb-region">
                  <div className="onb-starters__head">
                    <div>
                      <h3 className="onb-subtitle">
                        <Globe size={16} /> {t('onb.region.heading')}
                      </h3>
                      <p className="onb-starters__sub">{t('onb.region.sub')}</p>
                    </div>
                  </div>
                  <div className="onb-region__grid" role="radiogroup" aria-label={t('onb.region.radiogroup')}>
                    {FLYING_REGIONS.map((item) => {
                      const count = starterAirlinePool(path, item, starterRatingId).length;
                      const selected = region === item;
                      return (
                        <button
                          key={item}
                          type="button"
                          role="radio"
                          aria-checked={selected}
                          className={`onb-region__choice ${selected ? 'onb-region__choice--selected' : ''}`}
                          onClick={() => chooseRegion(item)}
                        >
                          <span className="onb-region__name">{regionLabel(item)}</span>
                          <small>{t('onb.region.starterAirlines', { count: formatNumber(count) })}</small>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="onb-starters">
                  <div className="onb-starters__head">
                    <div>
                      <h3 className="onb-subtitle">{t('onb.starters.heading')}</h3>
                      <p className="onb-starters__sub">
                        {t('onb.starters.sub', { path: STARTER_PATH_LABEL[path], region })}
                      </p>
                    </div>
                    <span className="tag tag--outline">
                      {t('onb.starters.picked', { count: formatNumber(choiceIds.length) })}
                    </span>
                  </div>
                  {!starterRatingId ? (
                    <div className="callout callout--info" role="status">
                      <Info size={15} />
                      <span>{t('onb.starters.noLicense')}</span>
                    </div>
                  ) : regionChoices.length === 0 ? (
                    <div className="callout callout--warn" role="status">
                      <Plane size={15} />
                      <span>
                        {t('onb.issue.noAirlines', {
                          path: STARTER_PATH_LABEL[path],
                          region,
                          rating: starterRating?.name ?? t('onb.fallback.selectedLicence'),
                        })}
                      </span>
                    </div>
                  ) : (
                    <div className="starter-grid" role="group" aria-label={t('onb.airlines.groupAria')}>
                      {regionChoices.map((airline) => {
                        const order = choiceIds.indexOf(airline.id);
                        const selected = order >= 0;
                        const ratingCode = starterAircraftCodeFor(airline);
                        const ratingId = ratingCode ? AIRCRAFT[ratingCode]?.ratingId : null;
                        const rating = ratingId ? RATINGS_BY_ID[ratingId] : null;
                        const band = airlineAcceptanceBand(airline);
                        return (
                          <button
                            key={airline.id}
                            type="button"
                            role="checkbox"
                            aria-checked={selected}
                            className={`starter-card starter-card--choice ${selected ? 'starter-card--selected' : ''}`}
                            onClick={() => toggleChoice(airline.id)}
                          >
                            <AirlineMark airline={airline} size="md" />
                            <span className="starter-card__body">
                              <span className="starter-card__name">{airline.name}</span>
                              <span className="starter-card__meta">
                                <MapPin size={12} /> {airline.hubs.join(' · ')}
                              </span>
                              <span className="starter-card__tag">{airline.tagline}</span>
                              <span className="starter-card__badges">
                                <span className={`tag tag--accept tag--accept-${band}`}>
                                  {acceptanceLabel(airline)}
                                </span>
                                <span className="tag tag--neutral">
                                  {airline.tier === 'lcc' ? t('onb.tier.lcc') : t('onb.tier.regional')}
                                </span>
                                {rating ? (
                                  <span className="tag tag--neutral">{t('onb.airline.rating', { rating: rating.name })}</span>
                                ) : null}
                              </span>
                              {fastTrackPartners(airline).length > 0 ? (
                                <span className="starter-card__fasttrack">
                                  <Star size={11} />{' '}
                                  {t('onb.airline.fastTrack', {
                                    partners: fastTrackPartners(airline)
                                      .map((id) => AIRLINES.find((entry) => entry.id === id)?.name ?? id)
                                      .join(' · '),
                                  })}
                                </span>
                              ) : null}
                            </span>
                            <span className="starter-card__radio starter-card__radio--order">
                              {selected ? (
                                <span className="starter-card__order">{order + 1}</span>
                              ) : (
                                <Circle size={18} />
                              )}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  )}
                  {selectedChoices.length > 0 && (
                    <div className="onb-choice-order">
                      <span className="onb-choice-order__label">{t('onb.choices.label')}</span>
                      <span className="onb-choice-order__list">
                        {selectedChoices.map((airline, index) => (
                          <span key={airline.id} className="onb-choice-order__item">
                            <b>{index + 1}</b> {airline.name}
                            <small>{acceptanceLabel(airline)}</small>
                          </span>
                        ))}
                      </span>
                      <p className="field__hint">
                        {t('onb.choices.hint', {
                          rating: starterRating?.name ?? t('onb.fallback.selected'),
                        })}
                      </p>
                    </div>
                  )}
                </div>
                </>
                )}

                {step === 2 && touchedLicense && licenseIssue && (
                  <p className="field__error" role="alert">{licenseIssue}</p>
                )}
                {step === 3 && touchedChoices && choiceIssue && (
                  <p className="field__error" role="alert">{choiceIssue}</p>
                )}

                <div className="onb-actions">
                  <button type="button" className="btn btn--ghost" onClick={() => setStep(step === 2 ? 1 : 2)}>
                    <ArrowLeft size={16} /> {t('onb.back')}
                  </button>
                  <div className="onb-actions__right">
                    {step === 2 ? (
                      <button type="button" className="btn btn--primary btn--lg" onClick={goToAirlinesStep}>
                        {t('onb.continueAirlines')} <ArrowRight size={17} />
                      </button>
                    ) : (
                      <button type="button" className="btn btn--primary btn--lg" onClick={goToConfirmStep}>
                        {t('onb.reviewCareer')} <ArrowRight size={17} />
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}

            {step === 4 && (
              <>
                <div className="eyebrow">
                  <span className="eyebrow__tick" /> {t('onb.step4.eyebrow')}
                </div>
                <h2 className="onb-title">{t('onb.step4.title')}</h2>
                <p className="onb-lead">{t('onb.step4.lead')}</p>

                <div className="onb-summary">
                  <div className="onb-summary__top">
                    <div>
                      <span className="onb-summary__label">{t('onb.summary.pilot')}</span>
                      <span className="onb-summary__name">{displayName}</span>
                    </div>
                    <span className="tag tag--ink">
                      {focus === 'cargo' ? t('nav.trackCargo') : t('nav.trackPassenger')}
                    </span>
                  </div>
                  <div className="onb-summary__grid">
                    <div>
                      <span className="onb-summary__label">{t('onb.summary.role')}</span>
                      <strong>{t('onb.summary.roleValue')}</strong>
                      <small>
                        {path === 'regional'
                          ? t('onb.summary.startRegional')
                          : path === 'lcc'
                            ? t('onb.summary.startLcc')
                            : t('onb.summary.startCargo')}
                      </small>
                    </div>
                    <div>
                      <span className="onb-summary__label">{t('onb.summary.funds')}</span>
                      <strong>{formatMoney(REGIONAL_ADVANCE)}</strong>
                      <small>{t('onb.summary.joiningAdvance')}</small>
                    </div>
                    <div>
                      <span className="onb-summary__label">{t('onb.summary.hours')}</span>
                      <strong>{formatNumber(REGIONAL_PRIOR_HOURS)} h</strong>
                      <small>
                        {t('onb.summary.sectorsCredited', { count: formatNumber(REGIONAL_PRIOR_FLIGHTS) })}
                      </small>
                    </div>
                  </div>

                  {selectedChoices.length > 0 ? (
                    <div className="onb-summary__airline onb-summary__airline--choices">
                      <div className="onb-summary__choice-list">
                        <span className="onb-summary__label">
                          {t('onb.summary.topChoices', { region })}
                        </span>
                        {selectedChoices.map((airline, index) => (
                          <div key={airline.id} className="onb-summary__choice">
                            <AirlineMark airline={airline} size="md" />
                            <div className="onb-summary__choice-copy">
                              <strong>{index + 1}. {airline.name}</strong>
                              <small>
                                {airline.tier === 'lcc' ? t('onb.summary.tierLcc') : t('onb.summary.tierRegional')} ·{' '}
                                {acceptanceLabel(airline)} · {airline.hubs.join(' · ')}
                              </small>
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="field__hint onb-summary__choice-note">
                        {t('onb.summary.choiceNote', {
                          rating: starterRating?.name ?? t('onb.fallback.selectedStarting'),
                        })}
                        {path === 'regional'
                          ? t('onb.summary.choiceNoteRegional', {
                              bonus: Math.round(REGIONAL_PATHWAY_BONUS * 100),
                            })
                          : path === 'lcc'
                            ? t('onb.summary.choiceNoteLcc')
                            : t('onb.summary.choiceNoteCargo')}
                      </p>
                    </div>
                  ) : (
                    <div className="onb-summary__airline onb-summary__airline--free">
                      <span className="onb-summary__free-icon">
                        <CheckCircle size={22} />
                      </span>
                      <div className="onb-summary__airline-copy">
                        <span className="onb-summary__label">{t('onb.summary.yourAirline')}</span>
                        <strong>{t('onb.summary.chooseChoices')}</strong>
                        <small>{t('onb.summary.chooseChoicesHint')}</small>
                      </div>
                    </div>
                  )}
                </div>

                <div className="onb-next">
                  <h3 className="onb-subtitle">{t('onb.next.heading')}</h3>
                  <ol className="onb-next__list">
                    {path === 'regional' ? (
                      <>
                        <li>
                          <span className="onb-next__num">01</span>
                          <div>
                            <strong>{t('onb.next.regional.startTitle')}</strong>
                            <span>
                              {t('onb.next.regional.startText', {
                                rating: starterRating?.name ?? t('onb.fallback.selected'),
                                bonus: Math.round(REGIONAL_PATHWAY_BONUS * 100),
                              })}
                            </span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">02</span>
                          <div>
                            <strong>{t('onb.next.briefTitle')}</strong>
                            <span>{t('onb.next.briefText')}</span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">03</span>
                          <div>
                            <strong>{t('onb.next.regional.moveTitle')}</strong>
                            <span>{t('onb.next.regional.moveText')}</span>
                          </div>
                        </li>
                      </>
                    ) : path === 'lcc' ? (
                      <>
                        <li>
                          <span className="onb-next__num">01</span>
                          <div>
                            <strong>{t('onb.next.lcc.startTitle')}</strong>
                            <span>
                              {t('onb.next.lcc.startText', { rating: starterRating?.name ?? t('onb.fallback.selected') })}
                            </span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">02</span>
                          <div>
                            <strong>{t('onb.next.briefTitle')}</strong>
                            <span>{t('onb.next.briefText')}</span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">03</span>
                          <div>
                            <strong>{t('onb.next.lcc.moveTitle')}</strong>
                            <span>{t('onb.next.lcc.moveText')}</span>
                          </div>
                        </li>
                      </>
                    ) : (
                      <>
                        <li>
                          <span className="onb-next__num">01</span>
                          <div>
                            <strong>{t('onb.next.cargo.startTitle')}</strong>
                            <span>
                              {t('onb.next.cargo.startText', { rating: starterRating?.name ?? 'Cessna 208' })}
                            </span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">02</span>
                          <div>
                            <strong>{t('onb.next.cargo.trainTitle')}</strong>
                            <span>{t('onb.next.cargo.trainText')}</span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">03</span>
                          <div>
                            <strong>{t('onb.next.cargo.moveTitle')}</strong>
                            <span>{t('onb.next.cargo.moveText')}</span>
                          </div>
                        </li>
                      </>
                    )}
                  </ol>
                </div>

                <div className="onb-actions">
                  <button type="button" className="btn btn--ghost" onClick={() => setStep(3)}>
                    <ArrowLeft size={16} /> {t('onb.back')}
                  </button>
                  <div className="onb-actions__right">
                    <button type="button" className="btn btn--primary btn--lg" onClick={launch}>
                      {t('onb.startCareer')} <ArrowRight size={17} />
                    </button>
                  </div>
                </div>
                <p className="onb-disclaimer">{t('onb.disclaimer')}</p>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default Onboarding;
