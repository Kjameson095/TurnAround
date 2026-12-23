import { useMemo, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Briefcase,
  Check,
  CheckCircle,
  Circle,
  GraduationCap,
  MapPin,
  Package,
  PlaneTakeoff,
  Sparkles,
  Users,
} from 'lucide-react';
import type { CareerFocus, CareerPath } from '../types';
import { AIRCRAFT } from '../data/fleet';
import { getAirline, starterAirlines } from '../data/airlines';
import { CADET_FUNDS, REGIONAL_ADVANCE, REGIONAL_PRIOR_FLIGHTS, REGIONAL_PRIOR_HOURS } from '../lib/career';
import type { OnboardingInput } from '../lib/career';
import { formatMoney } from '../lib/aviation';
import { AirlineMark, BrandMark } from '../components/ui';

interface OnboardingProps {
  onStart: (input: OnboardingInput) => void;
  onDemo: () => void;
}

const STEPS = [
  { n: 1, label: 'Career path' },
  { n: 2, label: 'Mission' },
  { n: 3, label: 'Confirm' },
];

export function Onboarding({ onStart, onDemo }: OnboardingProps) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState('');
  const [path, setPath] = useState<CareerPath>('cadet');
  const [focus, setFocus] = useState<CareerFocus>('passenger');
  const [starterId, setStarterId] = useState<string>(() => starterAirlines('passenger')[0]?.id ?? '');
  const [touchedStep2, setTouchedStep2] = useState(false);

  const starters = useMemo(() => starterAirlines(focus), [focus]);
  const selectedStarter = getAirline(starterId);
  const starterIsValid = starters.some((airline) => airline.id === starterId);

  function chooseFocus(next: CareerFocus) {
    setFocus(next);
    const nextStarters = starterAirlines(next);
    if (!nextStarters.some((airline) => airline.id === starterId)) {
      setStarterId(nextStarters[0]?.id ?? '');
    }
  }

  function goToStep2() {
    setStep(2);
  }

  function goToStep3() {
    setTouchedStep2(true);
    if (path === 'regional' && !starterIsValid) return;
    setStep(3);
  }

  function launch() {
    const starterAirline = path === 'regional' && starterIsValid ? getAirline(starterId) : null;
    onStart({
      name,
      focus,
      path,
      starterAirlineId: starterAirline ? starterAirline.id : undefined,
    });
  }

  const displayName = name.trim() || 'Captain';
  const starterAircraft = selectedStarter?.starterAircraft ? AIRCRAFT[selectedStarter.starterAircraft] : null;
  const starterRating = selectedStarter?.starterAircraft ? AIRCRAFT[selectedStarter.starterAircraft]?.ratingId : null;

  return (
    <div className="onb">
      <aside className="onb-left">
        <div className="onb-left__glow" aria-hidden="true" />
        <div className="onb-left__grid" aria-hidden="true" />
        <div className="onb-left__inner">
          <BrandMark />
          <div className="onb-hero">
            <div className="eyebrow eyebrow--light">
              <span className="eyebrow__tick" aria-hidden="true" />
              MSFS 2024 · Airline career companion
            </div>
            <h1 className="onb-hero__title">
              Your airline.
              <br />
              Your rank.
              <br />
              <span>Your skies.</span>
            </h1>
            <p className="onb-hero__copy">
              A local-first career system for Microsoft Flight Simulator 2024. Earn type ratings, sign with real
              airlines, fly their routes, and land the left seat one greased arrival at a time.
            </p>
            <dl className="onb-stats">
              <div>
                <dt>Real airlines</dt>
                <dd>42</dd>
              </div>
              <div>
                <dt>Real routes</dt>
                <dd>2,280+</dd>
              </div>
              <div>
                <dt>Type ratings</dt>
                <dd>12</dd>
              </div>
              <div>
                <dt>Ranks to earn</dt>
                <dd>8</dd>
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
                  <span className="eyebrow__tick" />
                  Step 01 · Career path
                </div>
                <h2 className="onb-title">Pick your runway.</h2>
                <p className="onb-lead">
                  Start from zero and earn every stripe, or walk onto a regional flight deck with your first type rating
                  already in hand. Both paths lead to the majors.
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
                  <div className="onb-choice-grid">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={path === 'cadet'}
                      className={`choice-card ${path === 'cadet' ? 'choice-card--selected' : ''}`}
                      onClick={() => setPath('cadet')}
                    >
                      <span className="choice-card__top">
                        <span className="choice-card__icon">
                          <GraduationCap size={20} />
                        </span>
                        <span className="choice-card__radio">{path === 'cadet' ? <CheckCircle size={20} /> : <Circle size={20} />}</span>
                      </span>
                      <span className="choice-card__kicker">FROM SCRATCH · CADET</span>
                      <span className="choice-card__title">Start from zero</span>
                      <span className="choice-card__text">
                        A fresh commercial licence, {formatMoney(CADET_FUNDS)} training fund and the whole ladder ahead of
                        you. Earn a type rating, get hired and build your hours.
                      </span>
                      <span className="choice-card__list">
                        <span><Check size={13} /> Choose any entry-level type rating</span>
                        <span><Check size={13} /> Apply to regional and low-cost airlines</span>
                        <span><Check size={13} /> 0.0 flight hours on day one</span>
                      </span>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={path === 'regional'}
                      className={`choice-card ${path === 'regional' ? 'choice-card--selected' : ''}`}
                      onClick={() => setPath('regional')}
                    >
                      <span className="choice-card__top">
                        <span className="choice-card__icon">
                          <PlaneTakeoff size={20} />
                        </span>
                        <span className="choice-card__radio">{path === 'regional' ? <CheckCircle size={20} /> : <Circle size={20} />}</span>
                      </span>
                      <span className="choice-card__kicker">FAST TRACK · REGIONAL FIRST OFFICER</span>
                      <span className="choice-card__title">Start at the regionals</span>
                      <span className="choice-card__text">
                        Skip the job hunt. Join a regional partner as a First Officer with {REGIONAL_PRIOR_HOURS} hours,{' '}
                        {REGIONAL_PRIOR_FLIGHTS} sectors and one type rating already on your licence.
                      </span>
                      <span className="choice-card__list">
                        <span><Check size={13} /> Employed on day one at a regional airline</span>
                        <span><Check size={13} /> Type rating and {formatMoney(REGIONAL_ADVANCE)} advance included</span>
                        <span><Check size={13} /> Faster route to low-cost and major carriers</span>
                      </span>
                    </button>
                  </div>
                </fieldset>

                <div className="onb-actions">
                  <span className="onb-actions__hint">Step 1 of 3 · about 30 seconds</span>
                  <button type="button" className="btn btn--primary btn--lg" onClick={goToStep2}>
                    Continue <ArrowRight size={17} />
                  </button>
                </div>
              </>
            )}

            {step === 2 && (
              <>
                <div className="eyebrow">
                  <span className="eyebrow__tick" />
                  Step 02 · Mission
                </div>
                <h2 className="onb-title">Choose your mission.</h2>
                <p className="onb-lead">
                  Passenger flying means cabins and hub-to-hub schedules. Cargo flying means freighters, express feeders
                  and heavy night sorties. Your track shapes your ratings, airlines and routes.
                </p>

                <fieldset className="onb-fieldset">
                  <legend className="sr-only">Choose passenger or cargo flying</legend>
                  <div className="onb-choice-grid onb-choice-grid--focus">
                    <button
                      type="button"
                      role="radio"
                      aria-checked={focus === 'passenger'}
                      className={`choice-card choice-card--compact ${focus === 'passenger' ? 'choice-card--selected' : ''}`}
                      onClick={() => chooseFocus('passenger')}
                    >
                      <span className="choice-card__top">
                        <span className="choice-card__icon">
                          <Users size={20} />
                        </span>
                        <span className="choice-card__radio">{focus === 'passenger' ? <CheckCircle size={20} /> : <Circle size={20} />}</span>
                      </span>
                      <span className="choice-card__kicker">PASSENGER</span>
                      <span className="choice-card__title">Fly people</span>
                      <span className="choice-card__text">
                        Regionals, low-cost carriers and legacy majors. From the ATR 72 to the A380, with 30 airlines to
                        fly for.
                      </span>
                      <span className="choice-card__foot">Airbus · Boeing · Embraer · ATR</span>
                    </button>

                    <button
                      type="button"
                      role="radio"
                      aria-checked={focus === 'cargo'}
                      className={`choice-card choice-card--compact ${focus === 'cargo' ? 'choice-card--selected' : ''}`}
                      onClick={() => chooseFocus('cargo')}
                    >
                      <span className="choice-card__top">
                        <span className="choice-card__icon">
                          <Package size={20} />
                        </span>
                        <span className="choice-card__radio">{focus === 'cargo' ? <CheckCircle size={20} /> : <Circle size={20} />}</span>
                      </span>
                      <span className="choice-card__kicker">CARGO</span>
                      <span className="choice-card__title">Haul freight</span>
                      <span className="choice-card__text">
                        Feeder freight and global heavy lift. Higher sector pay and true long-haul flying across 12 cargo
                        airlines.
                      </span>
                      <span className="choice-card__foot">ATR Freighter · 737F · 767F · 777F · 747F</span>
                    </button>
                  </div>
                </fieldset>

                {path === 'regional' ? (
                  <div className="onb-starters">
                    <div className="onb-starters__head">
                      <div>
                        <h3 className="onb-subtitle">Pick your first employer</h3>
                        <p className="onb-starters__sub">You will start as a First Officer at this {focus} regional airline.</p>
                      </div>
                      <span className="tag tag--outline">
                        {starters.length} {focus} regional{starters.length === 1 ? '' : 's'}
                      </span>
                    </div>
                    <div className="starter-grid" role="radiogroup" aria-label="Starter airline">
                      {starters.map((airline) => {
                        const selected = starterId === airline.id;
                        return (
                          <button
                            key={airline.id}
                            type="button"
                            role="radio"
                            aria-checked={selected}
                            className={`starter-card ${selected ? 'starter-card--selected' : ''}`}
                            onClick={() => setStarterId(airline.id)}
                          >
                            <AirlineMark airline={airline} size="md" />
                            <span className="starter-card__body">
                              <span className="starter-card__name">{airline.name}</span>
                              <span className="starter-card__meta">
                                <MapPin size={12} /> {airline.hubs.join(' · ')}
                              </span>
                              <span className="starter-card__tag">{airline.tagline}</span>
                            </span>
                            <span className="starter-card__radio">
                              {selected ? <CheckCircle size={18} /> : <Circle size={18} />}
                            </span>
                          </button>
                        );
                      })}
                    </div>
                    {touchedStep2 && !starterIsValid && (
                      <p className="field__error" role="alert">Choose a regional airline to continue.</p>
                    )}
                  </div>
                ) : (
                  <div className="onb-cadet-note">
                    <span className="onb-cadet-note__icon">
                      <Briefcase size={20} />
                    </span>
                    <div>
                      <h3 className="onb-subtitle">What happens after you start</h3>
                      <p>
                        You begin as a Cadet with {formatMoney(CADET_FUNDS)}. In the Academy you will choose an entry-level{' '}
                        {focus} type rating:{' '}
                        {focus === 'cargo'
                          ? 'the ATR 72 family ($9,500, covers the ATR 72-600F) or the 737 family ($19,500, covers the 737-800BCF)'
                          : 'ATR 72, CRJ, E-Jet, 737 or A320, from $9,500 to $19,500'}
                        . Once it is issued, airlines on your track can offer you a job.
                      </p>
                    </div>
                  </div>
                )}

                <div className="onb-actions">
                  <button type="button" className="btn btn--ghost" onClick={() => setStep(1)}>
                    <ArrowLeft size={16} /> Back
                  </button>
                  <div className="onb-actions__right">
                    <button type="button" className="btn btn--primary btn--lg" onClick={goToStep3}>
                      Review career <ArrowRight size={17} />
                    </button>
                  </div>
                </div>
              </>
            )}

            {step === 3 && (
              <>
                <div className="eyebrow">
                  <span className="eyebrow__tick" />
                  Step 03 · Confirm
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
                      <strong>{path === 'regional' ? 'First Officer' : 'Cadet'}</strong>
                      <small>{path === 'regional' ? 'Regional fast track' : 'From scratch'}</small>
                    </div>
                    <div>
                      <span className="onb-summary__label">Starting funds</span>
                      <strong>{formatMoney(path === 'regional' ? REGIONAL_ADVANCE : CADET_FUNDS)}</strong>
                      <small>{path === 'regional' ? 'Joining advance' : 'Training fund'}</small>
                    </div>
                    <div>
                      <span className="onb-summary__label">Flight hours</span>
                      <strong>{path === 'regional' ? `${REGIONAL_PRIOR_HOURS} h` : '0.0 h'}</strong>
                      <small>{path === 'regional' ? `${REGIONAL_PRIOR_FLIGHTS} sectors credited` : 'Fresh logbook'}</small>
                    </div>
                  </div>

                  {path === 'regional' && selectedStarter && starterAircraft && starterIsValid ? (
                    <div className="onb-summary__airline">
                      <AirlineMark airline={selectedStarter} size="lg" />
                      <div className="onb-summary__airline-copy">
                        <span className="onb-summary__label">Your airline</span>
                        <strong>{selectedStarter.name}</strong>
                        <small>
                          Base {selectedStarter.hubs[0]} · {starterAircraft.name}
                          {starterRating ? ' type rating included' : ''}
                        </small>
                        <span className="onb-summary__tags">
                          <span className="tag tag--brand">Regional</span>
                          <span className="tag tag--neutral">{selectedStarter.region}</span>
                          <span className="tag tag--neutral">x{selectedStarter.payMultiplier.toFixed(2)} pay factor</span>
                        </span>
                      </div>
                    </div>
                  ) : (
                    <div className="onb-summary__airline onb-summary__airline--free">
                      <span className="onb-summary__free-icon">
                        <GraduationCap size={22} />
                      </span>
                      <div className="onb-summary__airline-copy">
                        <span className="onb-summary__label">Your airline</span>
                        <strong>Free agent · no employer yet</strong>
                        <small>Earn a type rating in the Academy, then accept an offer in the Airline office.</small>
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
                            <strong>Open the Flight Board</strong>
                            <span>
                              {selectedStarter?.name ?? 'Your airline'} routes are waiting. Only aircraft covered by your{' '}
                              {starterAircraft?.name ?? 'type rating'} rating are cleared to fly.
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
                            <strong>Climb the ladder</strong>
                            <span>Build hours and good landings to make Senior First Officer, Captain and a major airline offer.</span>
                          </div>
                        </li>
                      </>
                    ) : (
                      <>
                        <li>
                          <span className="onb-next__num">01</span>
                          <div>
                            <strong>Earn your first type rating</strong>
                            <span>The Academy opens entry-level ratings for your track. Your {formatMoney(CADET_FUNDS)} fund covers training and a buffer for airline fees.</span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">02</span>
                          <div>
                            <strong>Sign your first airline contract</strong>
                            <span>With a rating in hand, regional and low-cost airlines in the Airline office will make you an offer.</span>
                          </div>
                        </li>
                        <li>
                          <span className="onb-next__num">03</span>
                          <div>
                            <strong>Fly the line and build hours</strong>
                            <span>Every landing is graded for touchdown rate, speed, centerline, roll and touchdown zone. Land well to earn bonuses.</span>
                          </div>
                        </li>
                      </>
                    )}
                  </ol>
                </div>

                <div className="onb-actions">
                  <button type="button" className="btn btn--ghost" onClick={() => setStep(2)}>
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
