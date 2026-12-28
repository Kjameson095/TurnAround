export type CareerFocus = 'passenger' | 'cargo';
export type CareerPath = 'cadet' | 'regional' | 'lcc' | 'cargo';
export type StartPath = 'regional' | 'lcc' | 'cargo';
export type AirlineTier = 'regional' | 'lcc' | 'major';
export type WeatherSourceId = 'auto' | 'sayintentions' | 'beyondatc' | 'vatsim' | 'ivao';
export type CurrencyCode =
  | 'USD'
  | 'EUR'
  | 'GBP'
  | 'CAD'
  | 'AUD'
  | 'NZD'
  | 'JPY'
  | 'KRW'
  | 'CNY'
  | 'HKD'
  | 'SGD'
  | 'INR'
  | 'CHF'
  | 'SEK'
  | 'NOK'
  | 'DKK'
  | 'PLN'
  | 'CZK'
  | 'BRL'
  | 'MXN'
  | 'AED'
  | 'ZAR'
  | 'TRY';
export type LocaleCode =
  | 'en-US'
  | 'en-GB'
  | 'es-ES'
  | 'fr-FR'
  | 'de-DE'
  | 'it-IT'
  | 'pt-BR'
  | 'nl-NL'
  | 'pl-PL'
  | 'sv-SE'
  | 'da-DK'
  | 'nb-NO'
  | 'fi-FI'
  | 'tr-TR'
  | 'ja-JP'
  | 'zh-CN'
  | 'ko-KR';
export type ViewId =
  | 'overview'
  | 'flights'
  | 'freeflight'
  | 'career'
  | 'training'
  | 'logbook'
  | 'finances'
  | 'integrations'
  | 'active';

export type SimAircraftSource = 'freeware' | 'payware' | 'included' | 'any';

export interface SimAircraftModel {
  name: string;
  source: SimAircraftSource;
  /** Lower-case phrases matched against the MSFS aircraft title. */
  match: string[];
}

export interface TypeRating {
  id: string;
  name: string;
  short: string;
  cost: number;
  minRank: number;
  /** Widebody types are not flown at regional airlines. */
  widebody?: boolean;
  uses: CareerFocus[];
  covers: string[];
  description: string;
  durationWeeks: number;
  aircraftNote: string;
  /** Payware, included and freeware MSFS aircraft recognised for this rating. */
  simModels: SimAircraftModel[];
}

export interface Aircraft {
  code: string;
  name: string;
  manufacturer: string;
  ratingId: string;
  cargo: boolean;
  seats: number;
  payloadT: number;
  rangeNm: number;
  cruiseKt: number;
  vref: number;
  landingRollRef: number;
  payFactor: number;
  description: string;
}

export interface Airline {
  id: string;
  name: string;
  /** Published IATA designator, or an empty string when none is assigned. */
  iata: string;
  /** Published ICAO designator, or an empty string when none is assigned. */
  icao: string;
  /** Logo filename override for carriers without an ICAO code. */
  logo?: string;
  /** Logo image already fills its tile edge to edge, so drop the inner tile padding. */
  logoBleed?: boolean;
  cargo: boolean;
  tier: AirlineTier;
  region: string;
  country: string;
  hubs: string[];
  fleet: string[];
  starterAircraft?: string;
  brand: string;
  accent: string;
  brandInk: string;
  tagline: string;
  description: string;
  payMultiplier: number;
  /** Hiring acceptance band for entry-level applications. */
  acceptance?: AcceptanceBand;
  /** Legacy or major carriers that give this regional's strong performers a fast-track offer. */
  fastTrack?: string[];
}

export type AcceptanceBand = 'high' | 'medium' | 'low';

export interface AirlineApplication {
  airlineId: string;
  appliedAt: string;
  band: AcceptanceBand;
  status: 'offer' | 'denied' | 'hired';
}

export interface BaseAssignment {
  baseIata: string;
  at: string;
  kind: 'hire' | 'transfer';
  fromBaseIata?: string | null;
  preferenceRank?: number;
  juniorAssignment?: boolean;
  demand?: BaseDemandLevel;
}

export interface RouteDef {
  id: string;
  airlineId: string;
  origin: string;
  destination: string;
  aircraftCode: string;
  flightNo: string;
  callsign: string;
  cargo: boolean;
  distanceNm: number;
  blockMinutes: number;
  cruiseAltFt: number;
  xpBase: number;
}

export interface Rank {
  id: string;
  name: string;
  short: string;
  minHours: number;
  minFlights: number;
  minLanding: number;
  minRatings: number;
  payMultiplier: number;
  promotionBonus: number;
  description: string;
}

export interface Pilot {
  name: string;
  focus: CareerFocus;
  path: CareerPath;
  /** Starting pathway for careers created with the regional, low-cost or cargo start flow. */
  startPath?: StartPath;
  employerId: string | null;
  baseIata: string;
  rankIndex: number;
  /** Total flight time, including free flights. */
  hours: number;
  /** The part of hours from free flights. It does not count for seniority, rank or offers. */
  freeHours?: number;
  /** Career sectors only. Free flights are in the logbook and freeHours, not here. */
  flights: number;
  priorHours: number;
  priorFlights: number;
  balance: number;
  xp: number;
  ratingIds: string[];
  landingSum: number;
  landingCount: number;
  createdAt: string;
  hiredAt: string | null;
  baseHistory?: BaseAssignment[];
  preferredRegions?: string[];
  applications?: AirlineApplication[];
  /** Last accepted track switch. New track offers wait for a sector cooldown after this. */
  lastTrackSwitch?: {
    airlineId: string;
    fromFocus: CareerFocus;
    toFocus: CareerFocus;
    at: string;
    flights: number;
  };
  /** Declined track offers. Hidden until the offer refresh window moves on. */
  declinedTrackOffers?: { airlineId: string; refreshIndex: number }[];
  /** Earned achievements, in the order they were unlocked. */
  achievements?: { id: string; at: string }[];
}

export type LedgerType =
  | 'opening'
  | 'flight'
  | 'training'
  | 'signing'
  | 'promotion'
  | 'fee'
  | 'salary'
  | 'recurrent'
  | 'other';

export interface LedgerEntry {
  id: string;
  timestamp: string;
  type: LedgerType;
  description: string;
  amount: number;
}

export interface LandingMetrics {
  fpm: number;
  speed: number;
  vref: number;
  centerlineFt: number;
  rollFt: number;
  touchdownZoneFt: number;
  bounces: number;
}

export interface LandingSubscore {
  key: 'fpm' | 'speed' | 'centerline' | 'roll' | 'touchdownZone';
  label: string;
  inputLabel: string;
  score: number;
  weight: number;
  note: string;
}

export interface LandingResult {
  overall: number;
  grade: string;
  label: string;
  subscores: LandingSubscore[];
  bouncePenalty: number;
  summary: string;
  windPenalty?: number;
  windSummary?: string;
  stabilityPenalty?: number;
  stabilitySummary?: string;
  timeAccelPenalty?: number;
  timeAccelMaxRate?: number;
}

export interface ApproachData {
  stable: boolean;
  gearDown: boolean;
  flapsPercent: number;
  spoilersPercent: number;
  landingLights: boolean;
  maxBankDeg: number;
  maxG: number;
}

export interface LandingWind {
  direction: number | null;
  speedKt: number | null;
  gustKt: number | null;
}

export interface RealismCheckSummary {
  id: string;
  label: string;
  score: number;
  trackedSeconds: number;
  flaggedSeconds: number;
}

export interface RealismSummary {
  score: number;
  label: string;
  checks: RealismCheckSummary[];
}

export interface LandingContext {
  runwayIdent: string | null;
  runwayHeading: number | null;
  runwayLengthFt: number | null;
  wind: LandingWind | null;
  crosswindKt: number;
  headwindKt: number;
  flightCategory: string | null;
}

export interface ComfortResult {
  score: number;
  label: string;
  notes: string[];
}

export interface FlightTimes {
  startedAt: string;
  takeoffAt: string | null;
  touchdownAt: string | null;
  rolloutAt: string | null;
  airborneMinutes: number | null;
  blockMinutes: number;
}

export interface Diversion {
  alternateIata: string;
  originalDestination: string;
  divertedAt: string;
}

export interface RosterSector {
  routeId: string;
  flightNo: string;
  origin: string;
  destination: string;
  blockMinutes: number;
  aircraftCode: string;
  reportTime: string;
}

export interface RosterDay {
  date: string;
  kind: 'flight' | 'reserve' | 'off';
  reportTime: string | null;
  sectors: RosterSector[];
  note: string;
}

export interface RosterBidLine {
  id: 'A' | 'B' | 'C';
  name: string;
  pattern: string;
  days: RosterDay[];
}

export interface RosterBid {
  weekStart: string;
  lineId: 'A' | 'B' | 'C';
  bidAt: string;
}

export interface FlightReservation {
  routeId: string;
  plannedDate: string;
  plannedDepartureLocal: string;
  reservedAt: string;
}

export interface PayBreakdown {
  basePay: number;
  landingBonusRate: number;
  landingBonus: number;
  reviewFee: number;
  total: number;
}

export interface FlightLog {
  id: string;
  routeId: string;
  flightNo: string;
  callsign: string;
  airlineId: string;
  origin: string;
  destination: string;
  alternateIata: string | null;
  aircraftCode: string;
  cargo: boolean;
  distanceNm: number;
  blockMinutes: number;
  cruiseAltFt: number;
  date: string;
  metrics: LandingMetrics;
  landing: LandingResult;
  pay: PayBreakdown;
  xpEarned: number;
  remarks: string;
  weatherSource: string | null;
  conditions: string | null;
  simbriefUsed: boolean;
  simbriefPlan?: SimBriefPlan | null;
  telemetry?: TelemetryVerification | null;
  unverified?: boolean;
  landingContext?: LandingContext;
  comfort?: ComfortResult;
  flightTimes?: FlightTimes;
  tailNumber?: string;
  perDiem?: number;
  payloadBonus?: number;
  payloadFactor?: number;
  approachType?: string;
  diversion?: Diversion;
  plannedDate?: string | null;
  plannedDepartureLocal?: string | null;
  realism?: RealismSummary;
  /** True for a free flight. It counts for total hours and logbook only. */
  freeFlight?: boolean;
  /** Free-flight aircraft rule version. Version 2 limits aircraft to the airline fleet and route limits. */
  freeFlightRule?: number;
}

export interface ActiveFlight {
  id: string;
  routeId: string;
  flightNo: string;
  callsign: string;
  airlineId: string;
  origin: string;
  destination: string;
  alternateIata: string;
  aircraftCode: string;
  cargo: boolean;
  distanceNm: number;
  blockMinutes: number;
  cruiseAltFt: number;
  startedAt: string;
  weatherSource: string | null;
  conditions: string | null;
  simbriefUsed: boolean;
  simbriefPlan?: SimBriefPlan | null;
  tailNumber?: string;
  arrivalWind?: LandingWind | null;
  flightCategory?: string | null;
  payloadFactor?: number | null;
  delayMinutes?: number;
  delayReason?: string | null;
  diversion?: Diversion | null;
  plannedDate?: string | null;
  plannedDepartureLocal?: string | null;
  freeFlight?: boolean;
  freeFlightRule?: number;
}

export type BaseDemandLevel = 'high' | 'medium' | 'low';

export type PerformanceTier = 'elite' | 'strong' | 'steady' | 'developing';

export interface PilotPerformance {
  score: number;
  tier: PerformanceTier;
  label: string;
  note: string;
}

export interface CareerState {
  version: number;
  pilot: Pilot;
  log: FlightLog[];
  ledger: LedgerEntry[];
  activeFlight: ActiveFlight | null;
  roster?: RosterBid | null;
  reservation?: FlightReservation | null;
}

export interface IntegrationSettings {
  simbriefUserId: string;
  /** Display currency. Career amounts stay in USD; this only changes how they are shown. */
  currency: CurrencyCode;
  /** Display locale for money, numbers and dates. */
  locale: LocaleCode;
  defaultWeatherSource: WeatherSourceId;
  preferredDepartureTime: string;
  reservationReminderMinutes: number;
  reservationReminderNotify: boolean;
  sayIntentionsApiKey: string;
  sayIntentionsDevKey: string;
  ivaoApiKey: string;
}

export interface CareerBackupFile {
  app: 'TurnAround';
  kind: 'career-backup';
  version: number;
  exportedAt: string;
  telemetryKey?: string;
  career: CareerState;
  settings?: {
    simbriefUserId?: string;
    currency?: CurrencyCode;
    locale?: LocaleCode;
    defaultWeatherSource?: WeatherSourceId;
    preferredDepartureTime?: string;
    reservationReminderMinutes?: number;
    reservationReminderNotify?: boolean;
    note?: string;
  };
}

export interface DecodedMetar {
  observedAt: string | null;
  reportTime: string | null;
  station: string | null;
  windDir: number | null;
  windSpeed: number | null; // knots
  windGust: number | null; // knots
  variableFrom: number | null;
  variableTo: number | null;
  visibilitySm: number | null;
  visibilityM: number | null;
  clouds: { cover: string; baseFt: number | null; convective?: string | null }[];
  temperatureC: number | null;
  dewpointC: number | null;
  altimeterInHg: number | null;
  altimeterHpa: number | null;
  weather: string[];
  flightCategory: 'VFR' | 'MVFR' | 'IFR' | 'LIFR' | 'UNKNOWN';
  cavok: boolean;
}

export interface NetworkController {
  callsign: string;
  position: string;
  frequency: string | null;
  facility: number | null;
}

export interface NetworkAtis {
  callsign: string;
  code: string | null;
  text: string;
  frequency: string | null;
}

export interface NetworkAirportStatus {
  controllers: NetworkController[];
  atis: NetworkAtis | null;
  atisCode: string | null;
  inbound: number;
  outbound: number;
}

export interface NetworkSummary {
  connected: boolean;
  updatedAt: string | null;
  pilotsOnline: number;
  totalControllers: number;
  airports: Record<string, NetworkAirportStatus>;
  error?: string;
}

export interface WeatherAirport {
  icao: string;
  available: boolean;
  sourceId: string;
  source: string;
  metar: string | null;
  taf: string | null;
  atis: string | null;
  atisCode: string | null;
  decoded: DecodedMetar | null;
  fetchedAt: string;
  note: string | null;
}

export interface WeatherResponse {
  requestedSource: WeatherSourceId;
  generatedAt: string;
  airports: WeatherAirport[];
  network: {
    vatsim: NetworkSummary | null;
    ivao: NetworkSummary | null;
  };
  notices: string[];
}

export interface SimBriefFix {
  ident: string;
  type: string;
  stage: string;
  airway: string;
  altitudeFt: number | null;
  lat: number | null;
  lon: number | null;
}

export interface SimBriefPlan {
  userId: string;
  fetchedAt: string;
  generatedAt: string | null;
  airlineIcao: string;
  flightNumber: string;
  callsign: string;
  origin: {
    icao: string;
    iata: string;
    name: string;
    runway: string;
    lat: number | null;
    lon: number | null;
    metar: string | null;
    taf: string | null;
  };
  destination: {
    icao: string;
    iata: string;
    name: string;
    runway: string;
    lat: number | null;
    lon: number | null;
    metar: string | null;
    taf: string | null;
  };
  alternate: {
    icao: string;
    iata: string;
    name: string;
    metar: string | null;
    taf: string | null;
  } | null;
  aircraft: {
    icao: string;
    name: string;
    registration: string;
  };
  route: string;
  sid: string;
  star: string;
  cruiseAltitudeFt: number | null;
  costIndex: string;
  distanceNm: number | null;
  blockMinutes: number | null;
  enrouteMinutes: number | null;
  passengers: number | null;
  cargoKg: number | null;
  payloadKg: number | null;
  fuelKg: number | null;
  units: string;
  navlog: SimBriefFix[];
  pdfUrl: string | null;
  airac: string | null;
}

export interface SimBriefResponse {
  plan: SimBriefPlan;
}

export interface Offer {
  airlineId: string;
  role: string;
  aircraftCode: string;
  baseIata: string;
  signingBonus: number;
  payMultiplier: number;
  tier: AirlineTier;
  eligible: boolean;
  blockers: string[];
  requirements: { label: string; met: boolean; detail: string }[];
  offerLabel?: string;
  performance?: PilotPerformance;
  baseOptions?: string[];
  fastTrack?: boolean;
}

/** A contract offer from an airline on the other career track. */
export interface TrackOffer {
  airlineId: string;
  fromFocus: CareerFocus;
  toFocus: CareerFocus;
  requiredRatingId: string;
  aircraftCode: string;
  baseIata: string;
  role: string;
  tier: AirlineTier;
  offerLabel: string;
  signingBonus: number;
  eligible: boolean;
  blockers: string[];
  requirements: { label: string; met: boolean; detail: string }[];
  currentMonthlyPay: number;
  newMonthlyPay: number;
  payDifference: number;
  payPercentChange: number | null;
}

export interface TelemetryLive {
  lat: number;
  lon: number;
  aglFt: number;
  iasKt: number;
  gsKt: number;
  vsFpm: number;
  heading: number;
  onGround: boolean;
  landingLights: boolean;
  taxiLights: boolean;
  strobeLights: boolean;
  beaconLights: boolean;
  navLights: boolean;
  gearDown: boolean;
  flapsPercent: number;
  spoilersPercent: number;
}

export interface TelemetryRunway {
  airport: string;
  icao: string;
  ident: string;
  heading: number;
  lengthFt: number;
}

export interface TelemetryMetrics {
  fpm: number;
  speed: number;
  centerlineFt: number;
  rollFt: number;
  touchdownZoneFt: number;
  bounces: number;
}

export interface LandingContactData {
  tS: number;
  airBeforeS: number | null;
  rateFpm: number;
  rateSource: 'touchdown' | 'vs';
  g: number;
  accelYFps2: number;
  pitchDeg: number;
  bankDeg: number;
  crabDeg: number;
  iasKt: number;
  gsKt: number;
  headwindKt: number;
  crosswindKt: number;
  pastThresholdFt: number | null;
  centrelineOffsetFt: number | null;
}

export interface LandingData {
  peakG: number;
  rateSource: 'touchdown' | 'vs';
  contacts: LandingContactData[];
}

export interface TelemetryVerification {
  verified: true;
  source: 'simconnect';
  approach?: ApproachData;
  wind?: LandingWind;
  realism?: RealismSummary;
  /** Frame-accurate contact records signed in newer receipts (absent on legacy receipts). */
  landingData?: LandingData;
  sessionId: string;
  flightId: string;
  logId: string;
  issuedAt: string;
  claimedAt: string;
  metrics: TelemetryMetrics;
  receipt: string;
  armedAt: string;
  startedAt: string;
  takeoffAt: string;
  touchdownAt: string;
  rolloutAt: string;
  origin: string;
  destination: string;
  originIcao: string;
  destinationIcao: string;
  /** MSFS aircraft title captured at takeoff (signed in new receipts; absent on legacy receipts). */
  aircraftTitle?: string;
  /** Type rating matched from the takeoff aircraft title (signed in new receipts; absent on legacy receipts). */
  aircraftRatingId?: string;
  /** True when tracking started after takeoff and only the remaining flight was verified. */
  joinedInFlight?: boolean;
  /** Highest simulator time rate seen in flight. Absent on legacy receipts and 1 means normal speed. */
  maxSimRate?: number;
  runway: TelemetryRunway;
  pathNm: number;
  directNm: number;
  flightMinutes: number;
  maxAglFt: number;
  goArounds: number;
  linkLosses: number;
  touchdownLat: number;
  touchdownLon: number;
}

export type TelemetrySessionState = 'waiting' | 'airborne' | 'rollout' | 'complete' | 'failed';

export interface TelemetrySession {
  id: string;
  flightId: string;
  origin: string;
  destination: string;
  startedAt: string;
  armedAt: string;
  expectedRatingId?: string | null;
  aircraftTitle?: string | null;
  aircraftRatingId?: string | null;
  state: TelemetrySessionState;
  originSeen: boolean;
  joinedInFlight?: boolean;
  takeoffAt: string | null;
  touchdownAt: string | null;
  rolloutAt: string | null;
  completedAt: string | null;
  pathNm: number;
  maxAglFt: number;
  goArounds: number;
  bounces: number;
  linkLosses: number;
  maxSimRate?: number;
  runway: TelemetryRunway | null;
  metrics: TelemetryMetrics | null;
  verification: TelemetryVerification | null;
  filingToken: string | null;
  tokenIssuedAt: string | null;
  failure: { message: string; at: string } | null;
}

export interface TelemetryTimeSync {
  flightId: string;
  simulatorTimeUtc: string;
  appliedAt: string | null;
  attempts?: number;
  error: string | null;
  /** Simulator UTC clock read back from SimConnect, if available. */
  simulatorClockUtc?: string | null;
  clockCheckedAt?: string | null;
  /** True when the read-back clock matches the assigned time; false after the grace window. */
  clockMatches?: boolean | null;
}

export interface TelemetryStatus {
  supported: boolean;
  platform: string;
  phase: 'unsupported' | 'disconnected' | 'connecting' | 'connected';
  connected: boolean;
  sim: string | null;
  error: string | null;
  lastSampleAt: string | null;
  live: TelemetryLive | null;
  session: TelemetrySession | null;
  timeSync?: TelemetryTimeSync | null;
  /** Aircraft title reported by MSFS through SimConnect. */
  simAircraftTitle?: string | null;
  /** ATC model reported by MSFS through SimConnect, used when the title is a short code. */
  simAircraftAtcModel?: string | null;
}

export interface TelemetryClaimResult {
  logId: string;
  claimedAt: string;
  verification: TelemetryVerification;
  status: TelemetryStatus;
}
