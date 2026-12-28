/**
 * English source strings for the Airline office (CareerView) and the app shell messages.
 * Placeholders use {name} syntax and must stay unchanged in every translation.
 */
export const enPagesC = {
  // App shell messages
  'app.unknownError': 'Unknown error.',
  'app.saveLocalFailed': 'Could not save your career to the local file: {message} Your browser copy is kept.',
  'app.readLocalFailed': '{message} Your browser copy is kept.',
  'app.saveFileFailed': 'Could not save your career file: {message}',
  'app.achievementUnlocked': 'Achievement unlocked: {title}.',
  'app.pirepFiled': 'PIREP filed automatically: {flightNo} {origin} → {destination}, landing grade {grade}.',
  'app.pirepFailed': 'Automatic PIREP import failed: {message}',
  'app.simbriefLoadFailed': 'Could not load your SimBrief flight plan.',
  'app.noCareerToExport': 'There is no career to export.',
  'app.importFailed': 'Could not import the career backup.',
  'app.welcomeEmployer': 'Welcome aboard, {name}. You start as a First Officer at {employer}, based at {base}.',
  'app.allDeclinedOne':
    'Your fast-start application was declined, {name}. You keep your joining advance and can apply to other airlines in the Airline office.',
  'app.allDeclinedMany':
    'All {count} fast-start applications were declined, {name}. You keep your joining advance and can apply to other airlines in the Airline office.',
  'app.careerStarted': 'Career started. Welcome, {name}. Earn your first type rating in the Academy.',
  'app.demoLoaded': 'Demo career loaded: Captain Jordan Reyes at JetBlue, with 242.8 hours and 9 PIREPs.',
  'app.freeFlightStarted':
    'Free flight started: {flightNo} {origin} → {destination}. It counts toward total flight time and the logbook only.',
  'app.plannedDeparture': ' Planned departure {time} local.',
  'app.sectorStarted':
    'Sector started: {flightNo} {origin} → {destination}.{planned} Telemetry tracks the flight and files the PIREP after landing.',
  'app.activeSectorBlocks': 'Finish or abort your active sector before starting another.',
  'app.noReservation': 'There is no reserved flight to start.',
  'app.reservationNotInSchedule': 'Your reservation is not in your current airline schedule.',
  'app.reservedStartFailed': 'Could not start the reserved sector.',
  'app.telemetryRestarted': 'Telemetry tracking restarted for {flightNo}. Take off from {origin}.',
  'app.telemetryRestartFailed': 'Could not restart telemetry tracking.',
  'app.freeFlightAborted': 'Free flight aborted. No hours or logbook entry were recorded.',
  'app.sectorAborted': 'Sector aborted. No pay, hours or logbook entry were recorded.',
  'app.notificationTitle': 'TurnAround flight reminder',
  'app.notificationBody': '{flightNo} {origin} → {destination} departs in {minutes} min ({time} local{place}).',

  // Career: toasts and dialogs
  'career.regionSet': 'Flying region set to {region}. Applications and offers now follow this region.',
  'career.regionCleared': 'Flying region cleared. Applications and offers show every region.',
  'career.offersReceivedOne': 'Offer received from {airlines}. Review and sign below.',
  'career.offersReceivedMany': 'Offers received from {airlines}. Review and sign below.',
  'career.allDeclinedOne': 'Your application was declined. Other airlines remain open for your next round.',
  'career.allDeclinedMany': 'All {count} applications were declined. Other airlines remain open for your next round.',
  'career.applyFailed': 'Could not submit applications.',
  'career.signedWith': 'Signed with {airline}. {baseMessage} Signing bonus {bonus} is in your balance.',
  'career.newAirline': 'your new airline',
  'career.acceptFailed': 'Could not accept this offer.',
  'career.transferDone': '{message} Company seniority: {seniority} pts.',
  'career.transferFailed': 'Could not request a base transfer.',
  'career.switchSigned':
    'Signed with {airline}. You are now on the {focus} track. {baseMessage} Signing bonus {bonus} is in your balance. New track offers open after {sectors} sectors at your new airline.',
  'career.switchAcceptFailed': 'Could not accept this track offer.',
  'career.switchDeclineToast': 'Offer from {airline} declined. It stays hidden until offers refresh.',
  'career.thisAirline': 'this airline',
  'career.switchDeclineFailed': 'Could not decline this track offer.',

  // Career: page header and employer card
  'career.kicker': 'Airline office · {rank}',
  'career.title': 'Your career',
  'career.subtitle':
    'Real airlines, real contracts. Sign with a carrier, fly its actual route network, then move up a tier when a bigger offer arrives.',
  'career.openFlightBoard': 'Open Flight board',
  'career.openAcademy': 'Open Academy',
  'career.employerKicker': 'Current employer',
  'career.freeAgent': 'Free agent',
  'career.payFactor': 'x{factor} pay factor',
  'career.regionalPathwayPay': 'Regional pathway +{percent}% pay',
  'career.hired': 'Hired {date}',
  'career.base': 'Base',
  'career.transfer': 'Transfer',
  'career.assignedAtHire': 'Assigned at hire',
  'career.preferenceChoice': ' · choice {rank}',
  'career.juniorAssignment': ' · junior assignment',
  'career.companySeniority': 'Company seniority',
  'career.seniorityPts': '{points} pts',
  'career.seniorityNote': 'Grows with time at the airline, flight hours and rank',
  'career.hubs': 'Hubs',
  'career.careerTrack': 'Career track',
  'career.focusCargo': 'Cargo',
  'career.focusPassenger': 'Passenger',
  'career.focusLowerCargo': 'cargo',
  'career.focusLowerPassenger': 'passenger',
  'career.cargoTrack': 'Cargo track',
  'career.passengerTrack': 'Passenger track',
  'career.noRatingDesc':
    'You do not hold a type rating yet, so airlines cannot accept an application. Complete an entry-level rating in the Academy first.',
  'career.hasOffersDescOne':
    'You have 1 offer from your applications. Review and sign below, or keep applying to other airlines.',
  'career.hasOffersDescMany':
    'You have {count} offers from your applications. Review and sign below, or keep applying to other airlines.',
  'career.applyIntro':
    'Choose up to three regional or low-cost airlines below and submit your applications. Accepted offers appear here to sign.',
  'career.ratingIntro':
    'Your type rating is on your licence. Eligible airlines below are ready to offer you a contract. Sign one to unlock its real routes.',
  'career.earnRating': 'Earn a type rating',
  'career.offersReadyOne': '1 offer ready to sign below.',
  'career.offersReadyMany': '{count} offers ready to sign below.',
  'career.applicationsOpen': 'Applications are open below.',

  // Career: tier card
  'career.tierKicker': 'Career ladder',
  'career.tierTitle': 'How you reach the majors',
  'career.tierDescCargo':
    'Cargo pilots move from feeder freight to global heavy lift. Major cargo carriers normally require Captain rank, 180 hours and two type ratings; strong and high performers get a fast-track offer sooner.',
  'career.tierDescPassenger':
    'Passenger pilots climb from regionals to low-cost carriers, then to legacy majors. Legacy carriers normally require Captain rank, 180 hours and two type ratings; strong and high performers get a fast-track offer sooner.',
  'career.tier.regional.label': 'Regional',
  'career.tier.regional.sub': 'Build your first hours',
  'career.tier.lcc.label': 'Low-cost carrier',
  'career.tier.lcc.sub': 'Narrowbody command',
  'career.tier.major.label': 'Major airline',
  'career.tier.major.sub': 'Global network & widebodies',
  'career.tier.regionalCargo.label': 'Regional cargo',
  'career.tier.regionalCargo.sub': 'Feeder freight',
  'career.tier.majorCargo.label': 'Major cargo',
  'career.tier.majorCargo.sub': 'Global heavy lift',
  'career.tierFreeAgent': 'Free agent',
  'career.tierAcademy': 'Academy & first rating',
  'career.youAreHere': 'You are here',
  'career.currentRank': 'Current rank',
  'career.payMultiplier': 'Pay multiplier',
  'career.landingAverage': 'Landing average',
  'career.performance': 'Performance',
  'career.performanceScore': '{score}/100 · {label}',

  // Career: fleet and base transfer
  'career.fleetKicker': 'Company fleet',
  'career.fleetTitle': '{airline} aircraft and tails',
  'career.fleetDesc':
    'Each sector is assigned a tail number from your airline’s fleet. Check your PIREP and debrief for the aircraft you flew.',
  'career.fleetTypesOne': '1 type on the line',
  'career.fleetTypesMany': '{count} types on the line',
  'career.baseKicker': 'Home base & transfers',
  'career.baseTitle': 'Request a base transfer',
  'career.baseDesc':
    'Your company seniority is {seniority} points. High-demand bases need {high} points; medium-demand bases need {medium}. Seniority grows with time at {airline}, career flight hours and rank. Free-flight hours do not count.',
  'career.seniorityTag': '{points} pts seniority',
  'career.baseOpen': 'open',
  'career.basePts': '{points} pts',
  'career.currentBase': 'Current base',
  'career.requestTransfer': 'Request transfer',
  'career.needsPts': 'Needs {points} pts',

  // Career: tabs
  'career.tabsLabel': 'Career sections',
  'career.tabOffers': 'Offers & contracts',
  'career.tabSwitch': 'Track offers',
  'career.tabRanks': 'Rank ladder',
  'career.tabAchievements': 'Achievements',
  'career.noteOffersOne': '{ready} ready · {targets} target',
  'career.noteOffersMany': '{ready} ready · {targets} targets',
  'career.noteAchievements': '{unlocked} earned · {remaining} to go',
  'career.noteSwitchCooldownOne': 'Next offers in 1 sector',
  'career.noteSwitchCooldownMany': 'Next offers in {count} sectors',
  'career.noteSwitchReady': '{ready} ready · {locked} licence needed · refresh in {refresh}',

  // Career: offers tab
  'career.flyingRegion': 'Flying region',
  'career.regionNote': 'Applications and offers stay in {region}.',
  'career.regionNoteAll': 'Applications and offers show every region.',
  'career.preferredRegionLabel': 'Preferred flying region',
  'career.anyRegion': 'Any region',
  'career.fastTrackFrom': 'Partner fast-track from {airline}:',
  'career.fastTrackDesc':
    'Strong or elite performance (score 68+) unlocks a First Officer offer at those carriers with 90 hours (66 for elite) and two ratings — one rank earlier than the normal legacy path. Lower scores can still build time and apply normally.',
  'career.performanceLine': 'Performance: {score}/100 · {label}.',
  'career.performanceNote':
    'Your score uses your landing average, type ratings, flight hours and rank. Higher scores bring better offers and sooner legacy carrier offers; lower scores bring more regional and smaller-carrier offers.',
  'career.appsKicker': 'Airline applications',
  'career.appsTitle': 'Apply to airlines',
  'career.appsDesc':
    'Apply to up to three regional or low-cost airlines per round. Each airline has a high, medium or low acceptance rate. Declined airlines stay closed; every other open airline remains available for your next round.',
  'career.ratingNeeded': 'Type rating needed',
  'career.openCount': '{count} open',
  'career.ratingNeededNote':
    'You need an entry-level type rating before airlines will accept an application. Earn one in the Academy first.',
  'career.appHistory': 'Application history',
  'career.appSubmittedOne': '1 submitted',
  'career.appSubmittedMany': '{count} submitted',
  'career.offerReadySign': 'Offer ready to sign below',
  'career.statusOffer': 'Offer',
  'career.statusHired': 'Hired',
  'career.statusDeclined': 'Declined',
  'career.openAirlines': 'Open airlines · {scope}',
  'career.scopeOtherRegions': '{region} + other regions',
  'career.scopeAllRegions': 'All regions',
  'career.airlinesAvailableOne': '1 airline available. Choose up to three.',
  'career.airlinesAvailableMany': '{count} airlines available. Choose up to three.',
  'career.onlyRegion': 'Only {region}',
  'career.includeOtherRegions': 'Include other regions ({count})',
  'career.noInRegionLeft':
    'No un-applied airlines are left in {region}. Other regions are shown so you can relocate if you have to.',
  'career.noAirlinesOpen':
    'No airlines are open for applications with your current rating. Change your flying region or earn another type rating in the Academy.',
  'career.lowCost': 'Low-cost',
  'career.regional': 'Regional',
  'career.relocate': 'Relocate',
  'career.fastTrackTo': 'Fast-track to {airlines}',
  'career.selectUpToThree': 'Select up to three airlines.',
  'career.selectedOfThree': '{selected} of 3 selected',
  'career.submitApplicationOne': 'Submit application',
  'career.submitApplicationMany': 'Submit applications',
  'career.offersKicker': 'Offers on the table',
  'career.offersTitle': 'Ready to sign',
  'career.offersSub':
    'You meet every requirement. Signing pays the bonus immediately and adds the airline’s real schedule to your Flight board.',
  'career.showFewerOffers': 'Show fewer offers',
  'career.showAllOffers': 'Show all {count} offers ready to sign',
  'career.targetsKicker': 'Keep climbing',
  'career.targetsTitle': 'Next targets',
  'career.targetsSub':
    'These airlines will make an offer once every requirement is met. Missing items are shown on each card.',
  'career.showFewerTargets': 'Show fewer targets',
  'career.showAllTargets': 'Show all {count} target airlines',
  'career.topTierTitle': 'You have reached the top tier',
  'career.noOffersTitle': 'No offers on your track',
  'career.topTierDesc':
    'You already fly for {airline}, a major {focus} carrier. There is no higher airline tier to move to. Focus on the rank ladder and your flagship fleet.',
  'career.noOffersDesc': 'There are no higher-tier airlines open on your current track right now.',
  'career.viewRankLadder': 'View rank ladder',

  // Career: switch tab
  'career.switchIntroStrong': 'Switch tracks through an airline offer.',
  'career.switchIntroBody':
    'Regional pilots get offers from opposite-track regionals, including cargo feeders. Low-cost and legacy pilots get offers from opposite-track major carriers. You must buy the listed type rating licence in the Academy before you can accept an offer. Your rank, hours, ratings, logbook and balance stay with you. Company seniority starts again at the new airline. New offers are rolled every {refresh} career sectors, and each switch starts a {cooldown}-sector wait before new offers open.',
  'career.switch.emptyTitle': "You currently don't have any offers.",
  'career.switchCooldownDescOne':
    'You recently switched tracks. To stop quick switches back, new offers open after you fly 1 more sector.',
  'career.switchCooldownDescMany':
    'You recently switched tracks. To stop quick switches back, new offers open after you fly {count} more sectors.',
  'career.switchEmptyDescOne':
    'No airline on the other track has made you an offer yet. Offers refresh every {refresh} career sectors. Next refresh in 1 sector.',
  'career.switchEmptyDescMany':
    'No airline on the other track has made you an offer yet. Offers refresh every {refresh} career sectors. Next refresh in {remaining} sectors.',
  'career.viewContracts': 'View airline contracts',
  'career.crossTrackKicker': 'Cross-track offers',
  'career.switchSubOne':
    'Each offer moves you to the other track if you accept. Pay estimates show monthly salary plus 16 sectors at your current rank. Fresh offers arrive every {refresh} career sectors; next refresh in 1 sector. Decline an offer to hide it until the next refresh.',
  'career.switchSubMany':
    'Each offer moves you to the other track if you accept. Pay estimates show monthly salary plus 16 sectors at your current rank. Fresh offers arrive every {refresh} career sectors; next refresh in {remaining} sectors. Decline an offer to hide it until the next refresh.',

  // Career: achievements tab
  'career.achStrong': 'Little wins along the way.',
  'career.achBody':
    'Achievements unlock by themselves as your career grows. They give no pay, XP or rank. Only career sectors count; free flights do not count.',
  'career.milestones': 'Milestones',
  'career.unlockedOf': '{unlocked} of {total} unlocked',
  'career.unlockedSub':
    'Keep flying to fill the bars on locked achievements. Each new achievement shows a short message and stays on this list.',
  'career.unlockedTag': 'Unlocked',
  'career.lockedTag': 'Locked',

  // Career: ranks tab
  'career.ranksIntro':
    'Promotions are automatic. When you meet every requirement for the next rank after filing a PIREP or completing a type rating, you move up and the promotion bonus is paid at once. Your rank sets your sector pay multiplier.',
  'career.rankNumber': 'Rank {number}',
  'career.currentRankTag': 'Current rank',
  'career.achievedTag': 'Achieved',
  'career.nextUpTag': 'Next up',
  'career.promotionBonus': 'Promotion bonus',
  'career.entryRankNote':
    'Entry rank — no minimum hours, sectors, landings or ratings. Every pilot starts here.',
  'career.progressTo': 'Progress to {rank}',

  // Career: contract offer modal
  'career.contractKicker': 'Contract offer',
  'career.signWith': 'Sign with {airline}',
  'career.notYet': 'Not yet',
  'career.acceptSign': 'Accept & sign',
  'career.fastTrackOfferStrong': 'Partner fast-track offer.',
  'career.yourRegional': 'your regional',
  'career.fastTrackOfferBody':
    'Strong performance at {airline} unlocks this contract at {role} with reduced flight-hour requirements.',
  'career.role': 'Role',
  'career.highDemandBasesNeed': 'High-demand bases need {points} pts',
  'career.assignedAircraft': 'Assigned aircraft',
  'career.payFactorLabel': 'Pay factor',
  'career.multiplesBasePay': 'Multiplies base sector pay',
  'career.rankBasePrefsOne': 'Rank your top 1 home base',
  'career.rankBasePrefsMany': 'Rank your top {count} home bases',
  'career.seniorityPtsTag': '{points} seniority pts',
  'career.oneBaseDesc': '{airline} has one base, {base}. You are assigned there on hire.',
  'career.multiBaseDesc':
    'The airline awards the highest choice your seniority can hold. Popular bases need more seniority. If none are open to you yet, the airline assigns the least popular of your choices as a junior base.',
  'career.choiceN': 'Choice {n}',
  'career.baseOnly': 'only base · assigned on hire',
  'career.baseNeedsPts': 'needs {points} pts',
  'career.signingBonus': 'Signing bonus, paid immediately',
  'career.signingBonusShort': 'Signing bonus',
  'career.signEndsBefore': 'Signing ends your time at',
  'career.signEndsAfter':
    '. Your base is awarded from your choices above, your schedule switches to {airline} routes, and your new {role} contract starts now. Hours, ratings, logbook and balance stay with you.',

  // Career: track switch modal
  'career.switchKicker': 'Track switch offer',
  'career.switchTo': 'Switch to {airline}',
  'career.declineOffer': 'Decline offer',
  'career.notNow': 'Not now',
  'career.acceptSwitch': 'Accept & switch',
  'career.goToAcademy': 'Go to Academy',
  'career.switchMoves':
    'This offer moves your career from the {from} track to the {to} track. Your rank, hours, ratings, logbook and balance stay with you. Company seniority starts again at the new airline.',
  'career.currentMonthlyPay': 'Current monthly pay',
  'career.currentAirline': 'Current airline',
  'career.afterSwitch': 'After switch',
  'career.payDifference': 'Pay difference',
  'career.perMonth': '/ month',
  'career.perMonthShort': '/month',
  'career.payEstimateNote': 'Estimate: monthly salary plus 16 sectors on a typical route at your current rank.',
  'career.atCurrentRank': 'At your current rank',
  'career.homeBases': 'Home bases',
  'career.baseAwardSeniority': 'Base awarded using your seniority',
  'career.requiredLicence': 'Required licence',
  'career.onLicence': 'On your licence',
  'career.buyInAcademy': 'Buy in Academy · {price}',
  'career.licenceRequiredNote':
    'You cannot accept this offer until you buy the required licence in the Academy. Your progress stays saved while you train.',
  'career.acceptEndsBefore': 'Accepting ends your time at',
  'career.acceptEndsAfter':
    '. Your schedule switches to {airline} routes and your career track changes to {focus}. Hours, ratings, logbook and balance stay with you.',

  // Career: offer cards
  'career.partnerFastTrack': 'Partner fast-track',
  'career.baseAward': 'Base award',
  'career.oneBase': '1 base · {base}',
  'career.pickChoices': 'Pick {count} choices · seniority decides',
  'career.reviewOffer': 'Review offer',
  'career.reviewLockedOffer': 'Review locked offer',
  'career.licenceReady': 'Licence ready',
  'career.licenceNeeded': 'Licence needed',
  'career.currentPayEstimate': 'Current pay estimate',
  'career.ifYouSwitch': 'If you switch',
  'career.licenceBuyHint': 'Buy the {licence} licence in the Academy to accept this offer.',
  'career.missingReqsOne': '1 requirement missing',
  'career.missingReqsMany': '{count} requirements missing',
} as const;
