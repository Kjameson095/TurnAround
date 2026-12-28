import type { Aircraft, SimAircraftModel, TypeRating } from '../types';
import { EXTRA_AIRCRAFT, EXTRA_TYPE_RATINGS } from './fleet-extra';

const BASE_TYPE_RATINGS: TypeRating[] = [
  {
    id: 'atr72',
    name: 'ATR 42/72',
    short: 'AT4/7',
    cost: 9500,
    minRank: 0,
    uses: ['passenger', 'cargo'],
    covers: ['AT42', 'AT4F', 'AT72', 'AT7F'],
    description:
      'Twin-turboprop regional workhorse covering the ATR 42 and ATR 72. The most affordable first type rating and a strong entry into regional passenger or feeder cargo flying.',
    durationWeeks: 5,
    aircraftNote: 'ATR 42-600, 42-600F, 72-600 & 72-600F',
    simModels: [
      { name: 'Microsoft/S&H ATR 42/72', source: 'payware', match: ['microsoft atr', 'asobo atr', 'atr 42 600', 'atr 72 600'] },
    ],
  },
  {
    id: 'crj',
    name: 'Bombardier CRJ',
    short: 'CRJ',
    cost: 13500,
    minRank: 0,
    uses: ['passenger'],
    covers: ['CRJ2', 'CRJ7', 'CRJ9'],
    description:
      'Fast, slick regional jet family with firm landing characteristics. Opens the door to North American regional networks.',
    durationWeeks: 6,
    aircraftNote: 'CRJ-200/550/700 & CRJ-900',
    simModels: [
      { name: 'Aerosoft CRJ 550/700/900/1000', source: 'payware', match: ['aerosoft crj', 'crj 550', 'crj 700', 'crj 900', 'crj 1000'] },
    ],
  },
  {
    id: 'e175',
    name: 'Embraer E-Jet',
    short: 'E-JET',
    cost: 14500,
    minRank: 0,
    uses: ['passenger', 'cargo'],
    covers: ['E75L', 'E190', 'E19F'],
    description:
      'Comfortable 70 to 100 seat regional jet family, including the E190/E195 freighter. A favourite first jet rating for pilots aiming at legacy carriers.',
    durationWeeks: 6,
    aircraftNote: 'E175, E190 & E190F/E195F',
    simModels: [
      { name: 'FlightSim Studio E-Jets 190/195 Freighter', source: 'payware', match: ['fss e190 freighter', 'fss e195 freighter', 'fss e190f', 'fss e195f', 'flightsim studio e jets freighter', 'flightsim studio e190 freighter', 'flightsim studio e195 freighter'] },
      { name: 'FlightSim Studio E-Jets 170/175/190/195', source: 'payware', match: ['flightsim studio e jets', 'flightsim studio e170', 'flightsim studio e175', 'flightsim studio e190', 'flightsim studio e195', 'fss e170', 'fss e175', 'fss e190', 'fss e195'] },
      { name: 'Embraer E-Jet add-ons', source: 'any', match: ['e170', 'e175', 'e190', 'e195', 'e75l', 'e19f'] },
    ],
  },
  {
    id: 'b737',
    name: 'Boeing 737',
    short: 'B737',
    cost: 19500,
    minRank: 0,
    uses: ['passenger', 'cargo'],
    covers: ['B737', 'B738', 'B739', 'B38M', 'B73F', 'B38F'],
    description:
      'The world’s most-flown airliner family. Covers the 737-700, -800, -900, 737 MAX 8 and the 737-700BDSF and 737-800BCF freighters.',
    durationWeeks: 8,
    aircraftNote: '737-700/-800/-900, MAX 8, 737-700BDSF & 737-800BCF',
    simModels: [
      { name: 'PMDG 737', source: 'payware', match: ['pmdg 737'] },
      { name: 'iFly 737 MAX 8', source: 'payware', match: ['ifly 737'] },
      { name: 'Microsoft/Asobo 737 MAX 8', source: 'included', match: ['asobo 737', 'microsoft 737'] },
    ],
  },
  {
    id: 'a320',
    name: 'Airbus A320 family',
    short: 'A320',
    cost: 19500,
    minRank: 0,
    uses: ['passenger'],
    covers: ['A319', 'A320', 'A321', 'A20N', 'A21N'],
    description:
      'Fly-by-wire narrowbody family spanning the A319, A320, A321, A320neo and A321neo. Unlocks low-cost and legacy short-haul fleets.',
    durationWeeks: 8,
    aircraftNote: 'A319, A320, A321, A320neo & A321neo',
    simModels: [
      { name: 'FlyByWire A32NX', source: 'freeware', match: ['flybywire a32nx', 'fbw a32nx', 'a32nx'] },
      // "o1aewf" is the short title MSFS 2024 reports for the Fenix A320 in an encrypted package.
      { name: 'Fenix A319/A320/A321', source: 'payware', match: ['fenix a319', 'fenix a320', 'fenix a321', 'fenixa319', 'fenixa320', 'fenixa321', 'fnx a319', 'fnx a320', 'fnx a321', 'o1aewf'] },
      { name: 'Microsoft/iniBuilds A320neo', source: 'included', match: ['inibuilds a320', 'asobo a320', 'microsoft a320'] },
    ],
  },
  {
    id: 'a220',
    name: 'Airbus A220',
    short: 'A220',
    cost: 20500,
    minRank: 0,
    uses: ['passenger'],
    covers: ['A221', 'A223'],
    description:
      'Modern narrowbody regional jet with a spacious cabin and long range. Flies with JetBlue, Delta, Air Canada, Air France, Breeze and QantasLink on short and medium-haul routes.',
    durationWeeks: 8,
    aircraftNote: 'A220-100 & A220-300',
    simModels: [
      { name: 'Synaptic A220-300', source: 'payware', match: ['synaptic a220', 'synaptic simulations a220'] },
      { name: 'FlyByWire A220 (in development)', source: 'freeware', match: ['flybywire a220', 'fbw a220'] },
      { name: 'Airbus A220 add-ons', source: 'any', match: ['a220'] },
    ],
  },
  {
    id: 'b767f',
    name: 'Boeing 767',
    short: 'B767',
    cost: 24000,
    minRank: 2,
    widebody: true,
    uses: ['passenger', 'cargo'],
    covers: ['B763', 'B76F'],
    description:
      'Medium-widebody twin for transatlantic passenger routes and express freight. Covers the 767-300ER and 767-300F.',
    durationWeeks: 9,
    aircraftNote: '767-300ER & 767-300F',
    simModels: [
      { name: 'Captain Sim 767-300ER / 767 Freighter', source: 'payware', match: ['captain sim 767', 'cs 767', '767 300er', '767 freighter'] },
    ],
  },
  {
    id: 'a330',
    name: 'Airbus A330',
    short: 'A330',
    cost: 27000,
    minRank: 2,
    widebody: true,
    uses: ['passenger', 'cargo'],
    covers: ['A332', 'A333', 'A339', 'A33F'],
    description:
      'Widebody twinjet for transatlantic and medium-haul routes. Covers the A330-200, A330-300, A330-900neo and A330 freighter.',
    durationWeeks: 10,
    aircraftNote: 'A330-200, -300, -900neo & A330-200F',
    simModels: [
      { name: 'Microsoft/iniBuilds A330-200/-300/300P2F', source: 'included', match: ['inibuilds a330', 'asobo a330', 'microsoft a330'] },
      { name: 'Aerosoft A330neo', source: 'payware', match: ['aerosoft a330', 'a330 900'] },
      { name: 'Headwind A330-900', source: 'freeware', match: ['headwind a330'] },
    ],
  },
  {
    id: 'b787',
    name: 'Boeing 787',
    short: 'B787',
    cost: 30000,
    minRank: 3,
    widebody: true,
    uses: ['passenger'],
    covers: ['B788', 'B789', 'B78X'],
    description:
      'Modern composite long-haul twin. Efficient, quiet and key to opening intercontinental routes at network carriers.',
    durationWeeks: 11,
    aircraftNote: '787-8, 787-9 & 787-10',
    simModels: [
      { name: 'Microsoft/Asobo 787-10', source: 'included', match: ['asobo 787', 'microsoft 787', '787 10'] },
      { name: 'Horizon 787-9', source: 'freeware', match: ['horizon 787'] },
      { name: 'Kuro 787-8', source: 'freeware', match: ['kuro 787'] },
    ],
  },
  {
    id: 'b777',
    name: 'Boeing 777',
    short: 'B777',
    cost: 34000,
    minRank: 3,
    widebody: true,
    uses: ['passenger', 'cargo'],
    covers: ['B772', 'B77L', 'B77W', 'B77F'],
    description:
      'Flagship long-haul twinjet. Covers the 777-200ER, 777-200LR, 777-300ER and 777F, opening premium passenger and heavy cargo networks.',
    durationWeeks: 12,
    aircraftNote: '777-200ER, 777-200LR, 777-300ER & 777F',
    simModels: [
      { name: 'PMDG 777-200ER/-200LR/-300ER/777F', source: 'payware', match: ['pmdg 777'] },
      { name: 'Captain Sim 777', source: 'payware', match: ['captain sim 777'] },
    ],
  },
  {
    id: 'a350',
    name: 'Airbus A350',
    short: 'A350',
    cost: 36000,
    minRank: 3,
    widebody: true,
    uses: ['passenger'],
    covers: ['A359', 'A35K'],
    description:
      'Ultra-modern long-haul Airbus. Unlocks the longest routes in the network, including near-ultra-long-haul sectors.',
    durationWeeks: 12,
    aircraftNote: 'A350-900 & A350-1000',
    simModels: [
      { name: 'iniBuilds A350', source: 'payware', match: ['inibuilds a350'] },
    ],
  },
  {
    id: 'b747',
    name: 'Boeing 747',
    short: 'B747',
    cost: 40000,
    minRank: 4,
    widebody: true,
    uses: ['passenger', 'cargo'],
    covers: ['B744F', 'B748', 'B748F'],
    description:
      'The Queen of the Skies. Command the 747-400F, 747-8 Intercontinental and 747-8F on prestige passenger and heavy cargo routes.',
    durationWeeks: 13,
    aircraftNote: '747-400F, 747-8i & 747-8F',
    simModels: [
      { name: 'PMDG 747 (in development)', source: 'payware', match: ['pmdg 747'] },
      { name: 'iFly 747-8', source: 'payware', match: ['ifly 747'] },
      { name: 'Microsoft/Asobo 747-8', source: 'included', match: ['asobo 747', 'microsoft 747'] },
      { name: 'Salty 747-8', source: 'freeware', match: ['salty 747', 'salty simulations 747'] },
    ],
  },
  {
    id: 'a380',
    name: 'Airbus A380',
    short: 'A380',
    cost: 46000,
    minRank: 5,
    widebody: true,
    uses: ['passenger'],
    covers: ['A388'],
    description:
      'The flagship of flagship flying. Superjumbo command reserved for Senior Captains at selected global carriers.',
    durationWeeks: 14,
    aircraftNote: 'A380-800',
    simModels: [
      { name: 'iniBuilds A380', source: 'payware', match: ['inibuilds a380'] },
      { name: 'FlyByWire A380X', source: 'freeware', match: ['flybywire a380', 'fbw a380', 'a380x'] },
      { name: 'Airbus A380 add-ons', source: 'any', match: ['a380'] },
    ],
  },
  ...EXTRA_TYPE_RATINGS,
];

// Broad family names for common add-ons and default MSFS titles. The token matcher
// ignores livery words, prefixes and word order around these phrases.
const GENERIC_SIM_MODELS: Record<string, { name: string; match: string[] }> = {
  atr72: { name: 'ATR 42/72 family names', match: ['atr 42', 'atr 72', 'atr42', 'atr72'] },
  crj: { name: 'Bombardier CRJ family names', match: ['canadair crj', 'bombardier crj', 'crj 200', 'crj 550', 'crj 700', 'crj 900', 'crj 1000', 'crj2', 'crj7', 'crj9'] },
  e175: { name: 'Embraer E-Jet family names', match: ['embraer 170', 'embraer 175', 'embraer 190', 'embraer 195', 'embraer e170', 'embraer e175', 'embraer e190', 'embraer e195'] },
  b737: { name: 'Boeing 737 family names', match: ['boeing 737', '737 700', '737 800', '737 900', '737 max', 'b738', 'b739', 'b38m'] },
  // Bare type codes also match ATC MODEL values such as "ATCCOM.AC_MODEL A319.0.text".
  a320: { name: 'Airbus A320 family names', match: ['airbus a319', 'airbus a320', 'airbus a321', 'airbus a319neo', 'airbus a320neo', 'airbus a321neo', 'a319', 'a320', 'a321', 'a20n', 'a21n'] },
  a220: { name: 'Airbus A220 family names', match: ['airbus a220', 'a220 100', 'a220 300'] },
  b767f: { name: 'Boeing 767 family names', match: ['boeing 767', '767 300er', '767 300f', '767 300', '767 freighter'] },
  a330: { name: 'Airbus A330 family names', match: ['airbus a330', 'a330 200', 'a330 300', 'a330 900', 'a330 200f'] },
  b787: { name: 'Boeing 787 family names', match: ['boeing 787', '787 8', '787 9', '787 10'] },
  b777: { name: 'Boeing 777 family names', match: ['boeing 777', '777 200', '777 200er', '777 200lr', '777 300', '777 300er', '777f'] },
  a350: { name: 'Airbus A350 family names', match: ['airbus a350', 'a350 900', 'a350 1000'] },
  b747: { name: 'Boeing 747 family names', match: ['boeing 747', '747 400', '747 400f', '747 8', '747 8i', '747 8f'] },
  a380: { name: 'Airbus A380 family names', match: ['airbus a380', 'a380 800', 'a380x'] },
};

export const TYPE_RATINGS: TypeRating[] = BASE_TYPE_RATINGS.map((rating) => {
  const generic = GENERIC_SIM_MODELS[rating.id];
  if (!generic) return rating;
  return {
    ...rating,
    simModels: [...rating.simModels, { name: generic.name, source: 'any', match: generic.match }],
  };
});

export const RATINGS_BY_ID: Record<string, TypeRating> = Object.fromEntries(
  TYPE_RATINGS.map((rating) => [rating.id, rating]),
);

const BASE_AIRCRAFT: Record<string, Aircraft> = {
  AT72: {
    code: 'AT72',
    name: 'ATR 72-600',
    manufacturer: 'ATR',
    ratingId: 'atr72',
    cargo: false,
    seats: 70,
    payloadT: 7.5,
    rangeNm: 800,
    cruiseKt: 275,
    vref: 108,
    landingRollRef: 3100,
    payFactor: 0.55,
    description: 'Quiet, efficient regional turboprop for short sectors.',
  },
  AT7F: {
    code: 'AT7F',
    name: 'ATR 72-600F',
    manufacturer: 'ATR',
    ratingId: 'atr72',
    cargo: true,
    seats: 0,
    payloadT: 7.5,
    rangeNm: 800,
    cruiseKt: 275,
    vref: 108,
    landingRollRef: 2900,
    payFactor: 0.58,
    description: 'Purpose-built regional freighter with a large cargo door.',
  },
  E75L: {
    code: 'E75L',
    name: 'Embraer 175',
    manufacturer: 'Embraer',
    ratingId: 'e175',
    cargo: false,
    seats: 76,
    payloadT: 10.5,
    rangeNm: 2200,
    cruiseKt: 447,
    vref: 132,
    landingRollRef: 4200,
    payFactor: 0.72,
    description: 'Smooth, quiet regional jet with excellent short-field manners.',
  },
  E190: {
    code: 'E190',
    name: 'Embraer E190',
    manufacturer: 'Embraer',
    ratingId: 'e175',
    cargo: false,
    seats: 100,
    payloadT: 13.5,
    rangeNm: 2400,
    cruiseKt: 447,
    vref: 135,
    landingRollRef: 4600,
    payFactor: 0.8,
    description: 'Larger E-Jet variant for high-frequency regional trunks.',
  },
  CRJ9: {
    code: 'CRJ9',
    name: 'Bombardier CRJ-900',
    manufacturer: 'Bombardier',
    ratingId: 'crj',
    cargo: false,
    seats: 76,
    payloadT: 10.5,
    rangeNm: 1550,
    cruiseKt: 447,
    vref: 140,
    landingRollRef: 5000,
    payFactor: 0.7,
    description: 'Slick, fast regional jet that rewards a precise flare.',
  },
  A320: {
    code: 'A320',
    name: 'Airbus A320',
    manufacturer: 'Airbus',
    ratingId: 'a320',
    cargo: false,
    seats: 180,
    payloadT: 20,
    rangeNm: 3300,
    cruiseKt: 447,
    vref: 136,
    landingRollRef: 3900,
    payFactor: 1.0,
    description: 'The benchmark short-to-medium haul narrowbody.',
  },
  A321: {
    code: 'A321',
    name: 'Airbus A321',
    manufacturer: 'Airbus',
    ratingId: 'a320',
    cargo: false,
    seats: 220,
    payloadT: 24,
    rangeNm: 3200,
    cruiseKt: 447,
    vref: 140,
    landingRollRef: 4300,
    payFactor: 1.12,
    description: 'Stretched A320 with extra capacity on trunk routes.',
  },
  A20N: {
    code: 'A20N',
    name: 'Airbus A320neo',
    manufacturer: 'Airbus',
    ratingId: 'a320',
    cargo: false,
    seats: 186,
    payloadT: 20,
    rangeNm: 3400,
    cruiseKt: 447,
    vref: 134,
    landingRollRef: 3800,
    payFactor: 1.02,
    description: 'Re-engined A320 with lower fuel burn and more range.',
  },
  A21N: {
    code: 'A21N',
    name: 'Airbus A321neo',
    manufacturer: 'Airbus',
    ratingId: 'a320',
    cargo: false,
    seats: 220,
    payloadT: 24,
    rangeNm: 4000,
    cruiseKt: 450,
    vref: 140,
    landingRollRef: 4200,
    payFactor: 1.14,
    description: 'Long-legged A321neo for transcontinental and transatlantic routes.',
  },
  A221: {
    code: 'A221',
    name: 'Airbus A220-100',
    manufacturer: 'Airbus',
    ratingId: 'a220',
    cargo: false,
    seats: 110,
    payloadT: 15,
    rangeNm: 3400,
    cruiseKt: 447,
    vref: 128,
    landingRollRef: 4000,
    payFactor: 0.95,
    description: 'Modern small narrowbody with a quiet cabin and excellent short-field performance.',
  },
  A223: {
    code: 'A223',
    name: 'Airbus A220-300',
    manufacturer: 'Airbus',
    ratingId: 'a220',
    cargo: false,
    seats: 145,
    payloadT: 18.5,
    rangeNm: 3400,
    cruiseKt: 450,
    vref: 130,
    landingRollRef: 4100,
    payFactor: 1.02,
    description: 'Stretched A220 with long range for thin and medium-demand routes.',
  },
  B738: {
    code: 'B738',
    name: 'Boeing 737-800',
    manufacturer: 'Boeing',
    ratingId: 'b737',
    cargo: false,
    seats: 189,
    payloadT: 21,
    rangeNm: 3000,
    cruiseKt: 453,
    vref: 142,
    landingRollRef: 4100,
    payFactor: 1.0,
    description: 'The workhorse of short and medium-haul fleets worldwide.',
  },
  B38M: {
    code: 'B38M',
    name: 'Boeing 737 MAX 8',
    manufacturer: 'Boeing',
    ratingId: 'b737',
    cargo: false,
    seats: 178,
    payloadT: 21,
    rangeNm: 3500,
    cruiseKt: 453,
    vref: 142,
    landingRollRef: 4100,
    payFactor: 1.04,
    description: 'New-generation 737 with more range and lower noise.',
  },
  B38F: {
    code: 'B38F',
    name: 'Boeing 737-800BCF',
    manufacturer: 'Boeing',
    ratingId: 'b737',
    cargo: true,
    seats: 0,
    payloadT: 22,
    rangeNm: 2000,
    cruiseKt: 453,
    vref: 143,
    landingRollRef: 4300,
    payFactor: 1.06,
    description: 'Converted freighter for express and regional cargo networks.',
  },
  B76F: {
    code: 'B76F',
    name: 'Boeing 767-300F',
    manufacturer: 'Boeing',
    ratingId: 'b767f',
    cargo: true,
    seats: 0,
    payloadT: 52,
    rangeNm: 4200,
    cruiseKt: 470,
    vref: 140,
    landingRollRef: 5200,
    payFactor: 1.3,
    description: 'Medium-widebody freighter built for express parcel networks.',
  },
  B77F: {
    code: 'B77F',
    name: 'Boeing 777F',
    manufacturer: 'Boeing',
    ratingId: 'b777',
    cargo: true,
    seats: 0,
    payloadT: 102,
    rangeNm: 5500,
    cruiseKt: 490,
    vref: 145,
    landingRollRef: 5600,
    payFactor: 1.65,
    description: 'Twin-engine heavy freighter with outstanding economics.',
  },
  B748F: {
    code: 'B748F',
    name: 'Boeing 747-8F',
    manufacturer: 'Boeing',
    ratingId: 'b747',
    cargo: true,
    seats: 0,
    payloadT: 134,
    rangeNm: 7200,
    cruiseKt: 495,
    vref: 150,
    landingRollRef: 6000,
    payFactor: 1.85,
    description: 'The largest purpose-built Boeing freighter, with nose-door loading.',
  },
  A333: {
    code: 'A333',
    name: 'Airbus A330-300',
    manufacturer: 'Airbus',
    ratingId: 'a330',
    cargo: false,
    seats: 277,
    payloadT: 26,
    rangeNm: 6300,
    cruiseKt: 470,
    vref: 140,
    landingRollRef: 5000,
    payFactor: 1.35,
    description: 'Comfortable widebody twin for transatlantic and medium-long haul.',
  },
  A33F: {
    code: 'A33F',
    name: 'Airbus A330-200F',
    manufacturer: 'Airbus',
    ratingId: 'a330',
    cargo: true,
    seats: 0,
    payloadT: 65,
    rangeNm: 4200,
    cruiseKt: 470,
    vref: 138,
    landingRollRef: 5200,
    payFactor: 1.4,
    description: 'Widebody freighter with excellent range flexibility.',
  },
  B789: {
    code: 'B789',
    name: 'Boeing 787-9 Dreamliner',
    manufacturer: 'Boeing',
    ratingId: 'b787',
    cargo: false,
    seats: 296,
    payloadT: 28,
    rangeNm: 8000,
    cruiseKt: 488,
    vref: 142,
    landingRollRef: 5100,
    payFactor: 1.45,
    description: 'Composite long-haul twin with large windows and high cruise efficiency.',
  },
  B77W: {
    code: 'B77W',
    name: 'Boeing 777-300ER',
    manufacturer: 'Boeing',
    ratingId: 'b777',
    cargo: false,
    seats: 368,
    payloadT: 32,
    rangeNm: 7300,
    cruiseKt: 490,
    vref: 147,
    landingRollRef: 5500,
    payFactor: 1.6,
    description: 'Premium long-haul flagship with exceptional payload and range.',
  },
  A359: {
    code: 'A359',
    name: 'Airbus A350-900',
    manufacturer: 'Airbus',
    ratingId: 'a350',
    cargo: false,
    seats: 315,
    payloadT: 30,
    rangeNm: 9600,
    cruiseKt: 488,
    vref: 141,
    landingRollRef: 5200,
    payFactor: 1.55,
    description: 'Modern long-haul Airbus with a quiet carbon-fibre airframe.',
  },
  A388: {
    code: 'A388',
    name: 'Airbus A380-800',
    manufacturer: 'Airbus',
    ratingId: 'a380',
    cargo: false,
    seats: 517,
    payloadT: 40,
    rangeNm: 8000,
    cruiseKt: 490,
    vref: 142,
    landingRollRef: 5700,
    payFactor: 1.85,
    description: 'Full-length double-deck superjumbo for the highest-demand routes.',
  },
  B748: {
    code: 'B748',
    name: 'Boeing 747-8i',
    manufacturer: 'Boeing',
    ratingId: 'b747',
    cargo: false,
    seats: 364,
    payloadT: 34,
    rangeNm: 7800,
    cruiseKt: 495,
    vref: 148,
    landingRollRef: 5800,
    payFactor: 1.75,
    description: 'Elegant stretched jumbo with four engines and immense presence.',
  },
};

export const AIRCRAFT: Record<string, Aircraft> = { ...BASE_AIRCRAFT, ...EXTRA_AIRCRAFT };

export interface SimAircraftMatch {
  ratingId: string;
  ratingName: string;
  model: SimAircraftModel;
}

function titleTokens(value: string): string[] {
  return value
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

/** Score a phrase against a title. Extra words such as liveries are ignored, and word order does not matter. */
function phraseScore(phrase: string, tokens: string[]): number {
  const parts = titleTokens(phrase);
  if (parts.length === 0) return 0;
  for (const part of parts) {
    const matched = tokens.some((token) => token === part || (part.length >= 3 && token.startsWith(part)));
    if (!matched) return 0;
  }
  return parts.reduce((sum, part) => sum + part.length, 0) + parts.length * 10;
}

/** Match an MSFS aircraft title to a TurnAround type rating, including freeware add-ons. */
export function matchSimAircraftTitle(title: string | null | undefined): SimAircraftMatch | null {
  if (!title) return null;
  const tokens = titleTokens(title);
  if (tokens.length === 0) return null;
  let best: { match: SimAircraftMatch; score: number } | null = null;
  for (const rating of TYPE_RATINGS) {
    for (const model of rating.simModels) {
      for (const phrase of model.match) {
        const score = phraseScore(phrase, tokens);
        if (score > 0 && (!best || score > best.score)) {
          best = { match: { ratingId: rating.id, ratingName: rating.name, model }, score };
        }
      }
    }
  }
  return best ? best.match : null;
}

export const PASSENGER_RATINGS = TYPE_RATINGS.filter((r) => r.uses.includes('passenger'));
export const CARGO_RATINGS = TYPE_RATINGS.filter((r) => r.uses.includes('cargo'));
