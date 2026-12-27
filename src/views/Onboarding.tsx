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
import { AirlineMark, BrandMark } from '../components/ui';

interface OnboardingProps {
  onStart: (input: OnboardingInput) => void;
  onDemo: () => void;
}

const STEPS = [
  { n: 1, label: 'Career path' },
  { n: 2, label: 'Starting licence' },
  { n: 3, label: 'Airlines' },
  { n: 4, label: 'Confirm' },
];

const PATH_ORDER: StartPath[] = ['regional', 'lcc', 'cargo'];

const PATH_CARDS: Record<
  StartPath,
  { icon: LucideIcon; kicker: string; title: string; text: string; bullets: string[]; disclaimer: string }
> = {
  regional: {
    icon: PlaneTakeoff,
    kicker: 'START AT THE REGIONALS · FIRST OFFICER',
    title: 'Begin at a regional',
    text: 'Fly turboprops and regional jets for a regional airline. After you build hours and ratings, move to a low-cost carrier or a legacy major.',
    bullets: [
      'Choose up to three regional airlines in one region',
      `Regional pathway pay bonus: +${Math.round(REGIONAL_PATHWAY_BONUS * 100)}% for your career`,
      'Next step: low-cost carrier or legacy major',
    ],
    disclaimer:
      'These starter aircraft are payware add-ons in our catalog. Choose this path only if you own one. If you do not, start at a low-cost carrier.',
  },
  lcc: {
    icon: Plane,
    kicker: 'START AT A LOW-COST CARRIER · FIRST OFFICER',
    title: 'Begin at a low-cost carrier',
    text: 'Fly narrowbody jets for a low-cost airline. After you build hours and ratings, move to a legacy major.',
    bullets: [
      'Choose up to three low-cost airlines in one region',
      'Freeware or included MSFS options for every starter family',
      'Next step: legacy major',
    ],
    disclaimer: 'These starter families have freeware or included MSFS options.',
  },
  cargo: {
    icon: Package,
    kicker: 'START IN CARGO · FEEDER PILOT',
    title: 'Begin in cargo',
    text: 'Start with the Cessna 208 Caravan or SkyCourier, the default cargo starter. If you own the ATR 42/72, you can start with that instead. Build time before moving up to cargo jets.',
    bullets: [
      'Cessna 208 is the default cargo starter',
      'Choose the ATR only if you have it in MSFS',
      'Choose up to three cargo airlines in one region',
    ],
    disclaimer: 'The Cessna 208 is the default cargo starter. Choose the ATR only if you own it in MSFS.',
  },
};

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

  const licenseIssue = !starterRatingId ? 'Select the starting licence you have for this path.' : null;
  const choiceIssue =
    starterRatingId && selectedChoices.length === 0
      ? `No ${STARTER_PATH_LABEL[path]} airlines in ${region} use the ${starterRating?.name ?? 'selected licence'} as their starter aircraft. Pick another region or go back to change your starting licence.`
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

  const displayName = name.trim() || 'Captain';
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
              Airline career simulator
            </div>
            <h1 className="onb-headline">
              From first officer
              <br />
              to <em>Captain.</em>
            </h1>
            <p className="onb-sub">
              Choose where your career starts, pick the licence you own, get hired by one of your top choices and build
              a career across the world's airlines. Every flight is graded. Every stripe is earned.
            </p>
            <dl className="onb-stats">
              <div>
                <dt>Real airlines</dt>
                <dd>{AIRLINES.length}</dd>
              </div>
              <div>
                <dt>Real routes</dt>
                <dd>{routeCount}</dd>
              </div>
              <div>
                <dt>Type ratings</dt>
                <dd>{TYPE_RATINGS.length}</dd>
              </div>
              <div>
                <dt>Ranks to earn</dt>
                <dd>{RANKS.length}</dd>
              </div>
            </dl>
          </div>

          <div className="onb-board" aria-hidden="true">
            <div className="onb-board__head">
              <span>DEPARTURES</span>
              <span className="onb-board__live">
                <span className="pulse-dot" /> LIVE CAREER
              </span>
            </div>
            <div className="onb-board__row">
              <span className="mono">TA 101</span>
              <span className="onb-board__route">JFK <i>→</i> LHR</span>
              <span className="onb-board__status">BOARDING</span>
            </div>
            <div className="onb-board__row">
              <span className="mono">TA 204</span>
              <span className="onb-board__route">LAX <i>→</i> NRT</span>
              <span className="onb-board__status onb-board__status--go">ON TIME</span>
            </div>
            <div className="onb-board__row">
              <span className="mono">TA 318</span>
              <span className="onb-board__route">FRA <i>→</i> SIN</span>
              <span className="onb-board__status">GATE B12</span>
            </div>
          </div>
        </div>
        <div className="onb-left__foot">
          <span>LOCAL-FIRST</span>
          <span>NO ACCOUNT REQUIRED</span>
          <span>WORKS WITH MSFS 2024</span>
        </div>
      </aside>

      <main className="onb-right">
        <div className="onb-topbar">
          <span className="onb-mobile-brand">
            <BrandMark light compact />
          </span>
          <button type="button" className="onb-demo" onClick={onDemo}>
            <Sparkles size={15} />
            Load demo career
          </button>
        </div>

        <div className="onb-panel">
          <ol className="onb-steps" aria-label="Setup steps">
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
                  <span className="eyebrow__tick" /> Step 01 · Career path
                </div>
                <h2 className="onb-title">Pick your runway.</h2>
                <p className="onb-lead">
                  Start at a regional, start at a low-cost carrier, or start in cargo. Pick the starting licence you own
                  on the next step. Every path can lead to the majors.
                </p>

                <label className="field onb-name">
                  <span className="field__label">
                    Pilot name <small>Optional</small>
                  </span>
                  <input
                    className="input"
                    type="text"
                    value={name}
                    maxLength={36}
                    placeholder="e.g. Alex Morgan"
                    autoComplete="name"
                    onChange={(event) => setName(event.target.value)}
                  />
                  <span className="field__hint">Appears on your licence, PIREP forms and logbook.</span>
                </label>

                <fieldset className="onb-fieldset">
                  <legend className="sr-only">Choose your career path</legend>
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
                  <span className="onb-actions__hint">Step 1 of 4 · about 30 seconds</span>
                  <button type="button" className="btn btn--primary btn--lg" onClick={() => setStep(2)}>
                    Continue <ArrowRight size={17} />
                  </button>
                </div>
              </>
            )}

            {(step === 2 || step === 3) && (
              <>
                <div className="eyebrow">
                  <span className="eyebrow__tick" /> Step 0{step} · {step === 2 ? 'Starting licence' : 'Airlines'}
                </div>
                <h2 className="onb-title">{step === 2 ? 'Choose your starting plane.' : 'Pick your airlines.'}</h2>
                <p className="onb-lead">
                  {step === 2
                    ? path === 'cargo'
                      ? 'Pick the cargo starter you own and can fly in MSFS. The Cessna 208 is the default. Pick the ATR only if you have it. You will choose your airline on the next step.'
                      : `Pick the ${STARTER_PATH_LABEL[path]} licence you own and can fly in MSFS. This type rating is included on day one and sets your starting plane. You will choose your airline on the next step.`
                    : `Your starting licence is ${starterRating?.name ?? 'selected'}. Only airlines whose starter aircraft uses this licence are shown. Pick your region and up to three airlines.`}
                </p>

                {step === 2 && (
                <>
                <fieldset className="onb-fieldset onb-fleet">
                  <legend className="sr-only">Starting licence</legend>
                  <div className="onb-starters__head">
                    <div>
                      <h3 className="onb-subtitle">
                        <Plane size={16} /> Licences you can get on this path
                      </h3>
                      <p className="onb-starters__sub">
                        Choose only an aircraft family you know you have in MSFS. The list shows every starter licence
                        used by {STARTER_PATH_LABEL[path]} airlines.
                      </p>
                    </div>
                    <span className="tag tag--outline">{starterRatingId ? '1 selected' : 'Choose one'}</span>
                  </div>
                  <div className="onb-fleet__grid" role="radiogroup" aria-label="Starting licence">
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
                              <span className="tag tag--good onb-fleet__tag">Default cargo starter</span>
                            ) : null}
                          </span>
                        </button>
                      );
                    })}
                  </div>
                  {path === 'regional' ? (
                    <div className="callout callout--warn onb-license-note">
                      <AlertTriangle size={15} />
                      <span>
                        Regional starter aircraft are payware add-ons in our catalog. Pick one only if you own it. If
                        you do not own any of them, go back and start at a low-cost carrier.
                      </span>
                    </div>
                  ) : path === 'lcc' ? (
                    <div className="callout callout--info onb-license-note">
                      <Info size={15} />
                      <span>Every low-cost starter family has a freeware or included MSFS option.</span>
                    </div>
                  ) : (
                    <div className="callout callout--info onb-license-note">
                      <Info size={15} />
                      <span>
                        The Cessna 208 is the default. Choose the ATR only if you have it in MSFS. After you build hours,
                        you can train for jet ratings and move up.
                      </span>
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
                        <Globe size={16} /> Where do you want to fly?
                      </h3>
                      <p className="onb-starters__sub">
                        Your top-choice airlines come from this region. Offers later stay in this region too. You can
                        change this later in the Airline office.
                      </p>
                    </div>
                  </div>
                  <div className="onb-region__grid" role="radiogroup" aria-label="Preferred flying region">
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
                          <span className="onb-region__name">{item}</span>
                          <small>{count} starter airlines</small>
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="onb-starters">
                  <div className="onb-starters__head">
                    <div>
                      <h3 className="onb-subtitle">Pick your top choices</h3>
                      <p className="onb-starters__sub">
                        Choose up to three {STARTER_PATH_LABEL[path]} airlines in {region}. On day one we select one of
                        your choices using the acceptance rates below. High acceptance is most likely; low acceptance is
                        a long shot.
                      </p>
                    </div>
                    <span className="tag tag--outline">{choiceIds.length} of 3 picked</span>
                  </div>
                  {!starterRatingId ? (
                    <div className="callout callout--info" role="status">
                      <Info size={15} />
                      <span>Select a starting licence above to see matching airlines.</span>
                    </div>
                  ) : regionChoices.length === 0 ? (
                    <div className="callout callout--warn" role="status">
                      <Plane size={15} />
                      <span>
                        No {STARTER_PATH_LABEL[path]} airlines in {region} use the {starterRating?.name ?? 'selected licence'} as
                        their starter aircraft. Pick another region or go back to change your starting licence.
                      </span>
                    </div>
                  ) : (
                    <div className="starter-grid" role="group" aria-label="Top airline choices">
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
                                <span className="tag tag--neutral">{airline.tier === 'lcc' ? 'Low-cost' : 'Regional'}</span>
                                {rating ? <span className="tag tag--neutral">{rating.name} rating</span> : null}
                              </span>
                              {fastTrackPartners(airline).length > 0 ? (
                                <span className="starter-card__fasttrack">
                                  <Star size={11} /> Partner fast-track:{' '}
                                  {fastTrackPartners(airline)
                                    .map((id) => AIRLINES.find((entry) => entry.id === id)?.name ?? id)
                                    .join(' · ')}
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
                      <span className="onb-choice-order__label">Your top choices</span>
                      <span className="onb-choice-order__list">
                        {selectedChoices.map((airline, index) => (
                          <span key={airline.id} className="onb-choice-order__item">
                            <b>{index + 1}</b> {airline.name}
                            <small>{acceptanceLabel(airline)}</small>
                          </span>
                        ))}
                      </span>
                      <p className="field__hint">
                        We pick one of your choices on day one using acceptance rates. High acceptance is most likely;
                        low acceptance is a long shot. You start with the {starterRating?.name ?? 'selected'} type
                        rating included.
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
                    <ArrowLeft size={16} /> Back
                  </button>
                  <div className="onb-actions__right">
                    {step === 2 ? (
                      <button type="button" className="btn btn--primary btn--lg" onClick={goToAirlinesStep}>
                        Continue to airlines <ArrowRight size={17} />
                      </button>
                    ) : (
                      <button type="button" className="btn btn--primary btn--lg" onClick={goToConfirmStep}>
                        Review career <ArrowRight size={17} />
                      </button>
                    )}
                  </div>
                </div>
              </>
            )}

            {step === 4 && (
              <>
                <div className="eyebrow">
                  <span className="eyebrow__tick" /> Step 04 · Confirm
                </div>
                <h2 className="onb-title">Ready for dispatch.</h2>
                <p className="onb-lead">
                  Check your starting circumstances. You cannot change your past, only where you fly next.
                </p>

                <div className="onb-summary">
                  <div className="onb-summary__top">
                    <div>
                      <span className="onb-summary__label">Pilot</span>
                      <span className="onb-summary__name">{displayName}</span>
                    </div>
                    <span className="tag tag--ink">{focus === 'cargo' ? 'Cargo track' : 'Passenger track'}</span>
                  </div>
                  <div className="onb-summary__grid">
                    <div>
                      <span className="onb-summary__label">Starting role</span>
                      <strong>First Officer</strong>
                      <small>
                        {path === 'regional'
                          ? 'Regional start'
                          : path === 'lcc'
                            ? 'Low-cost start'
                            : 'Cargo feeder start'}
                      </small>
                    </div>
                    <div>
                      <span className="onb-summary__label">Starting funds</span>
                      <strong>{formatMoney(REGIONAL_ADVANCE)}</strong>
                      <small>Joining advance</small>
                    </div>
                    <div>
                      <span className="onb-summary__label">Flight hours</span>
                      <strong>{REGIONAL_PRIOR_HOURS} h</strong>
                      <small>{REGIONAL_PRIOR_FLIGHTS} sectors credited</small>
                    </div>
                  </div>

                  {selectedChoices.length > 0 ? (
                    <div className="onb-summary__airline onb-summary__airline--choices">
                      <div className="onb-summary__choice-list">
                        <span className="onb-summary__label">Your top choices · {region}</span>
                        {selectedChoices.map((airline, index) => (
                          <div key={airline.id} className="onb-summary__choice">
                            <AirlineMark airline={airline} size="md" />
                            <div className="onb-summary__choice-copy">
                              <strong>{index + 1}. {airline.name}</strong>
                              <small>
                                {airline.tier === 'lcc' ? 'Low-cost carrier' : 'Regional'} · {acceptanceLabel(airline)} ·{' '}
                                {airline.hubs.join(' · ')}
                              </small>
                            </div>
                          </div>
                        ))}
                      </div>
                      <p className="field__hint onb-summary__choice-note">
                        On day one we select one of these choices using acceptance rates. You start as a First Officer
                        with the {starterRating?.name ?? 'selected starting'} type rating included.
                        {path === 'regional'
                          ? ` As a regional starter you also keep the +${Math.round(REGIONAL_PATHWAY_BONUS * 100)}% pathway pay bonus for your whole career.`
                          : path === 'lcc'
                            ? ' Low-cost starters progress to legacy carriers after building hours and ratings.'
                            : ' Cargo feeders move up to jet and heavy freighter ratings as they build hours.'}
                      </p>
                    </div>
                  ) : (
                    <div className="onb-summary__airline onb-summary__airline--free">
                      <span className="onb-summary__free-icon">
                        <CheckCircle size={22} />
                      </span>
                      <div className="onb-summary__airline-copy">
                        <span className="onb-summary__label">Your airline</span>
                        <strong>Choose your top choices</strong>
                        <small>Go back to step 2 to pick a starting licence and up to three airlines.</small>
                      </div>
                    </div>
                  )}
                </div>

                <div className="onb-next">
                  <h3 className="onb-subtitle">Your first three moves</h3>
                  <ol className="onb-next__list">
                    {path === 'regional' ? (
                      <>
                        <li>
                          <span className="onb-next__num">01</span>
                          <div>
                            <strong>Start at your regional</strong>
                            <span>
                              You begin as a First Officer with the {starterRating?.name ?? 'selected'} type rating and a
                              +{Math.round(REGIONAL_PATHWAY_BONUS * 100)}% regional pathway pay bonus.
                            </span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">02</span>
                          <div>
                            <strong>Brief, fly and file your PIREP</strong>
                            <span>Check live weather and ATC, attach SimBrief if you use it, then log your landing metrics for a grade and pay.</span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">03</span>
                          <div>
                            <strong>Move to low-cost or legacy</strong>
                            <span>
                              Earn another rating and build strong performance. Regionals can move to low-cost carriers
                              or straight to legacy carriers, depending on your ratings and pathway. Partner regionals
                              fast-track strong performers at one rank earlier.
                            </span>
                          </div>
                        </li>
                      </>
                    ) : path === 'lcc' ? (
                      <>
                        <li>
                          <span className="onb-next__num">01</span>
                          <div>
                            <strong>Start at your low-cost carrier</strong>
                            <span>You begin as a First Officer with the {starterRating?.name ?? 'selected'} type rating.</span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">02</span>
                          <div>
                            <strong>Brief, fly and file your PIREP</strong>
                            <span>Check live weather and ATC, attach SimBrief if you use it, then log your landing metrics for a grade and pay.</span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">03</span>
                          <div>
                            <strong>Move to a legacy carrier</strong>
                            <span>Build hours, landing quality and a second rating to meet legacy carrier offers.</span>
                          </div>
                        </li>
                      </>
                    ) : (
                      <>
                        <li>
                          <span className="onb-next__num">01</span>
                          <div>
                            <strong>Start as a cargo feeder pilot</strong>
                            <span>
                              You begin as a First Officer with the {starterRating?.name ?? 'Cessna 208'} type rating.
                              The Cessna 208 is the default cargo starter; ATR is optional if you own it.
                            </span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">02</span>
                          <div>
                            <strong>Build hours and train for jets</strong>
                            <span>Fly feeder sectors, then earn jet ratings in the Academy as your rank and balance grow.</span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">03</span>
                          <div>
                            <strong>Move up to heavy cargo</strong>
                            <span>Use your ratings and performance to earn offers from cargo jet and major cargo carriers.</span>
                          </div>
                        </li>
                      </>
                    )}
                  </ol>
                </div>

                <div className="onb-actions">
                  <button type="button" className="btn btn--ghost" onClick={() => setStep(3)}>
                    <ArrowLeft size={16} /> Back
                  </button>
                  <div className="onb-actions__right">
                    <button type="button" className="btn btn--primary btn--lg" onClick={launch}>
                      Start career <ArrowRight size={17} />
                    </button>
                  </div>
                </div>
                <p className="onb-disclaimer">
                  Your career is saved locally in this browser. No account, no cloud, no subscription.
                </p>
              </>
            )}
          </div>
        </div>
      </main>
    </div>
  );
}

export default Onboarding;
