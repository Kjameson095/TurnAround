export type CareerFocus = 'passenger' | 'cargo';
export type CareerPath = 'cadet' | 'regional';
export type AirlineTier = 'regional' | 'lcc' | 'major';
export type WeatherSourceId = 'auto' | 'sayintentions' | 'beyondatc' | 'vatsim' | 'ivao';
export type ViewId =
  | 'overview'
  | 'flights'
  | 'career'
  | 'training'
  | 'logbook'
  | 'finances'
  | 'integrations'
  | 'active';

export interface TypeRating {
  id: string;
  name: string;
  short: string;
  cost: number;
  minRank: number;
  uses: CareerFocus[];
  covers: string[];
  description: string;
  durationWeeks: number;
  aircraftNote: string;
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
  iata: string;
  icao: string;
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
  employerId: string | null;
  baseIata: string;
  rankIndex: number;
  hours: number;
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
  defaultWeatherSource: WeatherSourceId;
  preferredDepartureTime: string;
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
    defaultWeatherSource?: WeatherSourceId;
    preferredDepartureTime?: string;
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

export interface TelemetryVerification {
  verified: true;
  source: 'simconnect';
  approach?: ApproachData;
  wind?: LandingWind;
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
  state: TelemetrySessionState;
  originSeen: boolean;
  takeoffAt: string | null;
  touchdownAt: string | null;
  rolloutAt: string | null;
  completedAt: string | null;
  pathNm: number;
  maxAglFt: number;
  goArounds: number;
  bounces: number;
  linkLosses: number;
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
  error: string | null;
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
}

export interface TelemetryClaimResult {
  logId: string;
  claimedAt: string;
  verification: TelemetryVerification;
  status: TelemetryStatus;
}
