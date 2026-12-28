/** English source strings for career rules, roster, timetable and airline acceptance labels. */
export const enLibA = {
  // Rank requirements
  'liba.req.hours.label': 'Career flight hours',
  'liba.req.hours.detail': '{hours} / {target} h',
  'liba.req.flights.label': 'Sectors flown',
  'liba.req.flights.detail': '{count} / {target} sectors',
  'liba.req.landing.label': 'Landing average',
  'liba.req.landing.noMinimum': 'No minimum',
  'liba.req.landing.detail': '{avg} / {target} average',
  'liba.req.landing.notLogged': 'Log a telemetry-verified landing to set your average ({target} needed)',
  'liba.req.ratings.label': 'Type ratings',
  'liba.req.ratings.detail': '{count} / {target} held',

  // Role titles
  'liba.role.captain': 'Captain',
  'liba.role.firstOfficer': 'First Officer',
  'liba.role.cadetPilot': 'Cadet Pilot',

  // Base demand
  'liba.demand.high': 'High demand',
  'liba.demand.medium': 'Medium demand',
  'liba.demand.standard': 'Standard demand',

  // Bases and seniority
  'liba.base.noBases': '{airline} has no bases listed.',
  'liba.base.notBase': '{code} is not a base for {airline}.',
  'liba.base.different': 'Choose a different base for each preference.',
  'liba.base.maxThree': 'Choose up to three base preferences.',
  'liba.base.needContract': 'You need an airline contract before you can request a base transfer.',
  'liba.base.alreadyThere': 'You are already based at {code}.',
  'liba.base.transferInsufficient': '{code} is a {demand} base and needs {required} seniority points. You have {seniority}.',
  'liba.base.transferApproved': 'Base transfer approved: {from} → {to}.',
  'liba.base.awardSingle': '{airline} has one base. You are assigned to {base}.',
  'liba.base.awardJunior':
    '{airline} assigned {base} as a junior base (choice {choice} of {total}). It needs {required} seniority points; you have {seniority}.',
  'liba.base.awardFirst': '{airline} awarded {base}, your first choice ({seniority} seniority points).',
  'liba.base.awardOther':
    '{airline} awarded {base}, choice {choice} of {total}. Choice {previous} needs more seniority (you have {seniority} points).',

  // Performance bands
  'liba.perf.elite.label': 'High performer',
  'liba.perf.elite.note': 'Legacy carriers can fast-track you at Senior First Officer with 110 hours and two ratings.',
  'liba.perf.strong.label': 'Strong',
  'liba.perf.strong.note': 'Legacy carriers can offer you at Senior First Officer with 150 hours and two ratings.',
  'liba.perf.steady.label': 'Steady',
  'liba.perf.steady.note': 'Legacy carriers need Captain rank, 180 hours and two ratings.',
  'liba.perf.developing.label': 'Developing',
  'liba.perf.developing.note':
    'Legacy carriers need Captain rank, 200 hours and two ratings. Regional and smaller carriers will make more offers.',

  // Airline offers
  'liba.offer.fleetRating': 'Fleet type rating',
  'liba.offer.holdsRatings': 'Holds {ratings}',
  'liba.offer.needsOneOf': 'Needs one of: {ratings}',
  'liba.offer.rankLabel': '{rank} rank',
  'liba.offer.rankLabelPartner': '{rank} rank (partner fast-track)',
  'liba.offer.rankLabelPerformance': '{rank} rank (performance fast-track)',
  'liba.offer.trackPartner': 'partner',
  'liba.offer.rankDetailMet': '{rank} · {track} fast-track path',
  'liba.offer.rankDetailNeed': 'Reach {rank} (currently {current})',
  'liba.offer.hoursLabel': '{hours}+ flight hours',
  'liba.offer.hoursDetail': '{hours} / {target} h · {track} fast-track path',
  'liba.offer.twoRatings': 'Two type ratings',
  'liba.offer.ratingsHeld': '{count} ratings held',
  'liba.offer.ratingsOf': '{count} of {target} held',
  'liba.offer.perfLabel': 'Performance score 52+',
  'liba.offer.perfDetailMet': 'Score {score}/100 ({label})',
  'liba.offer.perfDetailNeed': 'Score {score}/100 — needs 52. Build your landing average, hours and ratings.',
  'liba.offer.regionalLateral': 'Regional lateral offer',
  'liba.offer.moveUp': 'Move up a tier',
  'liba.offer.lateralPerf': '{from} → {to} · offered on your current performance ({label})',
  'liba.offer.lateralNewType': '{from} → {to} · new type on your licence',
  'liba.offer.stepUp': '{from} → {to}',
  'liba.offer.alreadyTier': 'You already fly at this tier or higher. Finish your current chapter first.',
  'liba.offer.labelMajorCargo': 'Major cargo offer',
  'liba.offer.labelLegacy': 'Legacy carrier offer',
  'liba.offer.labelLcc': 'Low-cost carrier offer',
  'liba.offer.labelRegional': 'Regional offer',
  'liba.offer.labelPartnerFastTrack': 'Partner fast-track · {track}',
  'liba.offer.labelCargoFeeder': 'Cargo feeder offer',
  'liba.offer.labelPassengerRegional': 'Passenger regional offer',
  'liba.offer.labelCargoCarrier': 'Cargo carrier offer',
  'liba.offer.trackMajorCargo': 'Major cargo',
  'liba.offer.trackLegacy': 'Legacy carrier',

  // Track offers
  'liba.track.licenceLabel': '{name} licence',
  'liba.track.licenceHeld': '{name} is on your licence.',
  'liba.track.licenceBuy': 'Buy the {name} licence in the Academy for {cost}.',
  'liba.track.rankLabel': '{rank} rank',
  'liba.track.higher': 'Higher',
  'liba.track.higherLower': 'higher',
  'liba.track.rankDetail': 'Needs {rank} rank (you are {current}).',

  // Rating eligibility
  'liba.elig.unknownRating': 'Unknown type rating.',
  'liba.elig.notOnTrack': 'Not used on your career track.',
  'liba.elig.alreadyHeld': 'Already on your licence.',
  'liba.elig.needRank': 'Requires {rank} rank.',
  'liba.elig.needHigherRank': 'Requires a higher rank.',
  'liba.elig.widebodyEmployer':
    '{name} is a widebody type your airline does not fly. Unlock it at an airline that flies it, or meet every other requirement for a major offer that needs it.',
  'liba.elig.widebodyNoEmployer':
    '{name} is a widebody type. Get hired by an airline that flies it, or meet every other requirement for a major offer that needs it.',
  'liba.elig.insufficient': 'Insufficient funds — {amount} more needed.',

  // Applications and offers
  'liba.apply.alreadyEmployed': 'You already have an airline contract.',
  'liba.apply.chooseOne': 'Choose at least one airline to apply to.',
  'liba.apply.maxThree': 'Choose up to three airlines per application round.',
  'liba.apply.noAirline': 'That airline does not exist.',
  'liba.apply.wrongTrack': 'That airline is not on your career track.',
  'liba.apply.onlyEntry':
    'You can apply directly to regional and low-cost airlines. Legacy carriers make offers after you build time.',
  'liba.apply.noRating': '{airline} does not fly an aircraft on your licence.',
  'liba.apply.alreadyApplied': 'You already applied to {airline}.',
  'liba.accept.alreadyFly': 'You already fly for this airline.',
  'liba.accept.notEligible': 'You do not meet the requirements yet.',
  'liba.accept.trackUnavailable': 'That track offer is no longer available.',
  'liba.accept.finishActive': 'Finish or abort your active sector before accepting a new contract.',
  'liba.accept.needCurrentContract': 'You need a current airline contract to accept a track switch offer.',
  'liba.accept.buyLicence': 'You must purchase the required licence before you accept this offer.',

  // Duty, currency and delays
  'liba.duty.limitSectors':
    'Duty limit reached: {sectors} of {max} sectors flown in this duty period. Rest 10 hours before the next sector.',
  'liba.duty.limitHours':
    'Flight duty limit reached: this sector would make {hours} h of duty, above the {limit} h limit. Rest 10 hours before the next duty period.',
  'liba.duty.limitReached': 'Duty limit reached.',
  'liba.currency.grace': 'In initial currency grace until {date} ({landings} of {required} landings in 90 days)',
  'liba.currency.current': '{landings} landings in the last 90 days',
  'liba.currency.lapsed':
    'Landing currency lapsed: {landings} of {required} landings in 90 days. Complete recurrent training in the Academy.',
  'liba.currency.blocked': '{detail} You cannot start a sector until you are current again.',
  'liba.delay.weatherHolding': 'Weather holding',
  'liba.delay.flowControlArrival': 'Flow control into arrival',
  'liba.delay.lowVisibilitySpacing': 'Low visibility arrival spacing',
  'liba.delay.atcFlowControl': 'ATC flow control',
  'liba.delay.lateInbound': 'Late inbound aircraft',
  'liba.delay.gateHold': 'Gate hold',
  'liba.delay.holdingSpacing': 'Holding pattern for arrival spacing',

  // Flight lifecycle messages
  'liba.flight.noAirlineJob': 'You need an airline job before you can fly a line sector.',
  'liba.flight.otherAirline': 'This sector belongs to another airline.',
  'liba.flight.unknownAircraft': 'Unknown aircraft type.',
  'liba.flight.needsRating': 'Requires the {rating} type rating.',
  'liba.flight.finishActive': 'Finish or abort your active sector first.',
  'liba.flight.routeGone': 'That route is no longer in the schedule.',
  'liba.flight.cannotFly': 'You cannot fly this sector.',
  'liba.flight.finishBeforeAnother': 'Finish or abort your active sector before starting another.',
  'liba.flight.routeAircraftIncomplete': 'That route or aircraft is incomplete.',
  'liba.flight.freeNotAllowed':
    '{airline} cannot fly the {aircraft} on {origin} → {destination}. Pick an aircraft in the airline fleet that matches the route cargo type and range.',
  'liba.flight.noActiveToDivert': 'There is no active flight to divert.',
  'liba.flight.alreadyDiverting': 'This sector is already diverting.',
  'liba.flight.noAlternate': 'This sector has no alternate airport.',
  'liba.flight.invalidRosterLine': 'Choose a valid roster line.',
  'liba.flight.invalidReserveDate': 'Choose a valid local date for the reservation.',
  'liba.flight.invalidReserveTime': 'Choose a valid local departure time for the reservation.',
  'liba.flight.noActiveToFile': 'There is no active flight to file.',
  'liba.flight.activeIncomplete': 'The active flight data is incomplete.',
  'liba.flight.telemetryRequired':
    'Career sectors and free flights need verified MSFS telemetry. Manual PIREPs are not accepted.',
  'liba.flight.telemetryUnverified': 'Only verified MSFS telemetry can be attached to a PIREP.',
  'liba.flight.telemetryReceipt':
    'A verified PIREP needs a receipt issued by the local TurnAround server. Restart tracking and land again.',
  'liba.flight.telemetryRouteMismatch': 'Telemetry does not match the active sector route.',
  'liba.flight.telemetryAircraftMissing':
    'Verified telemetry is missing the MSFS aircraft check. Restart tracking and land again.',
  'liba.flight.telemetryAircraftUnknown':
    'MSFS reported "{title}", which is not a recognized aircraft. The verified PIREP is blocked.',
  'liba.flight.telemetryTitleMismatch':
    'The MSFS aircraft title does not match its verified type rating. The verified PIREP is blocked.',
  'liba.flight.telemetryTypeMismatch':
    'This sector needs the {expected}, but MSFS reported {reported} ("{title}"). The verified PIREP is blocked.',
  'liba.flight.metricsMismatch': 'Telemetry landing metrics do not match the filed PIREP.',

  // Training, salary and onboarding errors
  'liba.training.recurrentNoAirline':
    'Recurrent training is for line pilots with an airline. Earn a type rating and sign a contract first.',
  'liba.training.recurrentCost': 'Recurrent training costs {cost}; your balance is {balance}.',
  'liba.salary.noAirline': 'You need an airline contract to earn a monthly salary.',
  'liba.salary.nextAvailable': 'Your next monthly salary is available on {date}.',
  'liba.onb.chooseLicence': 'Choose a starting licence.',
  'liba.onb.licenceUnavailable': 'That starting licence is not available for this career path.',
  'liba.onb.chooseStartAirline': 'Choose at least one airline for your start.',
  'liba.onb.chooseAirlineFromList': 'Choose an airline from the list.',
  'liba.onb.airlineMismatch': 'Choose airlines that match your starting licence and career path.',
  'liba.onb.noStarterAircraft': 'No starter aircraft is available for the selected airline.',
  'liba.onb.noStarterAircraftFirst': 'No starter aircraft is available for your first airline choice.',
  'liba.onb.chooseRegionalPartner': 'Choose a regional partner airline to start your career.',
  'liba.onb.chooseRegionalFocus': 'Choose a regional airline that matches your career focus.',
  'liba.onb.chooseAirlineFocus': 'Choose an airline that matches your career focus.',
  'liba.onb.chooseRegionalOrLcc': 'Choose regional or low-cost airlines for your fast start.',

  // Ledger descriptions
  'liba.ledger.joiningAdvance': 'First officer joining advance — {airline}',
  'liba.ledger.cadetFund': 'Cadet training fund',
  'liba.ledger.openingBalance': 'Career opening balance',
  'liba.ledger.typeRating': 'Type rating — {name}',
  'liba.ledger.promotionBonus': 'Promotion bonus — {rank}',
  'liba.ledger.signingBonus': 'Signing bonus — {airline}',
  'liba.ledger.recurrentTraining': 'Recurrent training — Line check',
  'liba.ledger.monthlySalary': 'Monthly salary — {airline}',
  'liba.ledger.sectorPay': '{flightNo} · {origin} → {destination} · Sector pay',
  'liba.ledger.landingReview': 'Landing review — {flightNo}',
  'liba.ledger.landingReviewUnsatisfactory': 'Landing review — {flightNo} (unsatisfactory arrival)',

  // Roster
  'liba.roster.lineA.name': 'Line A · Early week',
  'liba.roster.lineA.pattern': '4 flying days, Friday reserve, weekend off',
  'liba.roster.lineB.name': 'Line B · Late week',
  'liba.roster.lineB.pattern': 'Monday off, Wednesday to Saturday flying, Sunday reserve',
  'liba.roster.lineC.name': 'Line C · Split week',
  'liba.roster.lineC.pattern': 'Wednesday reserve, Thursday to Sunday flying',
  'liba.roster.dayOff': 'Day off. Rest and recover.',
  'liba.roster.reserve':
    'Reserve / standby day. Stay within 2 hours of {base}; callout window 06:00–18:00 local.',
  'liba.roster.baseWord': 'base',
  'liba.roster.noSectors': 'No scheduled sectors for your ratings.',
  'liba.roster.sectorsScheduledOne': 'One sector scheduled.',
  'liba.roster.sectorsScheduledMany': '{count} sectors scheduled.',

  // Timetable
  'liba.timetable.morning': 'Morning',
  'liba.timetable.midday': 'Midday',
  'liba.timetable.afternoon': 'Afternoon',
  'liba.timetable.evening': 'Evening',
  'liba.timetable.daylight': 'Daylight',
  'liba.timetable.night': 'Night',
  'liba.timetable.mixed': 'Day / night',

  // Airline acceptance bands
  'liba.acceptance.high': 'High acceptance',
  'liba.acceptance.medium': 'Medium acceptance',
  'liba.acceptance.low': 'Low acceptance',
} as const;
