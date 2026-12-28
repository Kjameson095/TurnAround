import type { AcceptanceBand, Airline, CareerFocus } from '../types';
import { t } from '../lib/i18n';
import { AIRCRAFT, RATINGS_BY_ID } from './fleet';
import { EXTRA_AIRLINES } from './airlines-extra';
import { WORLD_AIRLINES } from './airlines-world';
import { GAPFILL_AIRLINES } from './airlines-gapfill';
import { REGION_AIRLINES } from './airlines-regions';

const baseAirlineList: Airline[] = [
  // ───────────────────────────── Regional passenger ─────────────────────────────
  {
    id: 'skywest',
    name: 'SkyWest Airlines',
    iata: 'OO',
    icao: 'SKW',
    cargo: false,
    tier: 'regional',
    region: 'North America',
    country: 'US',
    hubs: ['SLC', 'DEN', 'SEA', 'ORD', 'DTW', 'LAX', 'PDX', 'MSP'],
    fleet: ['E75L', 'CRJ9'],
    starterAircraft: 'E75L',
    brand: '#1c5d99',
    accent: '#f2b705',
    brandInk: '#ffffff',
    tagline: 'The regional backbone of the U.S. sky.',
    description:
      'One of the largest regional airlines in the world, flying under long-standing partnerships with Delta, United, American and Alaska from hubs across the country.',
    payMultiplier: 0.84,
  },
  {
    id: 'republic',
    name: 'Republic Airways',
    iata: 'YX',
    icao: 'RPA',
    cargo: false,
    tier: 'regional',
    region: 'North America',
    country: 'US',
    hubs: ['IND', 'LGA', 'DCA', 'ORD', 'CMH'],
    fleet: ['E75L', 'E190'],
    starterAircraft: 'E75L',
    brand: '#17365d',
    accent: '#4cc9f0',
    brandInk: '#ffffff',
    tagline: 'Big-jet polish on a regional network.',
    description:
      'Indianapolis-based Republic operates an all-Embraer fleet on behalf of American, Delta and United, with a strong reputation for pilot training and career pathway programs.',
    payMultiplier: 0.82,
  },
  {
    id: 'horizon',
    name: 'Horizon Air',
    iata: 'QX',
    icao: 'QXE',
    cargo: false,
    tier: 'regional',
    region: 'North America',
    country: 'US',
    hubs: ['SEA', 'PDX'],
    fleet: ['E75L', 'DH8D'],
    starterAircraft: 'E75L',
    brand: '#007c89',
    accent: '#9be7df',
    brandInk: '#ffffff',
    tagline: 'The Alaska Airlines sister carrier of the Pacific Northwest.',
    description:
      'Seattle and Portland-based Horizon flies Embraer 175s throughout the western United States, Canada and Alaska under the Alaska Airlines brand.',
    payMultiplier: 0.83,
  },
  {
    id: 'jazz',
    name: 'Jazz Aviation',
    iata: 'QK',
    icao: 'JZA',
    cargo: false,
    tier: 'regional',
    region: 'North America',
    country: 'CA',
    hubs: ['YYZ', 'YUL', 'YVR'],
    fleet: ['CRJ9', 'DH8D'],
    starterAircraft: 'CRJ9',
    brand: '#c8102e',
    accent: '#f7d117',
    brandInk: '#ffffff',
    tagline: 'Coast-to-coast regional flying under the Air Canada banner.',
    description:
      'Jazz operates an extensive CRJ900 network from Toronto, Montreal and Vancouver, feeding Air Canada’s hubs across Canada and into the United States.',
    payMultiplier: 0.82,
  },
  {
    id: 'loganair',
    name: 'Loganair',
    iata: 'LM',
    icao: 'LOG',
    cargo: false,
    tier: 'regional',
    region: 'Europe',
    country: 'GB',
    hubs: ['GLA', 'EDI', 'ABZ', 'INV', 'SOU'],
    fleet: ['AT42', 'AT72'],
    starterAircraft: 'AT72',
    brand: '#0f3d5c',
    accent: '#f4a261',
    brandInk: '#ffffff',
    tagline: 'Scotland’s airline, connecting the Highlands and islands.',
    description:
      'The UK’s oldest airline brand, Loganair links Glasgow, Edinburgh, Aberdeen, Inverness and the islands with a versatile ATR fleet and a famously scenic route map.',
    payMultiplier: 0.78,
  },
  {
    id: 'airnostrum',
    name: 'Air Nostrum',
    iata: 'YW',
    icao: 'ANE',
    cargo: false,
    tier: 'regional',
    region: 'Europe',
    country: 'ES',
    hubs: ['MAD', 'BCN', 'VLC'],
    fleet: ['AT72', 'CRJ9'],
    starterAircraft: 'CRJ9',
    brand: '#00437a',
    accent: '#f4c430',
    brandInk: '#ffffff',
    tagline: 'Iberia Regional, linking Spain’s regions.',
    description:
      'Valencia-based Air Nostrum operates as Iberia Regional, serving regional and Balearic routes from Madrid, Barcelona and Valencia with turboprop equipment.',
    payMultiplier: 0.79,
  },
  {
    id: 'airlink',
    name: 'Airlink',
    iata: '4Z',
    icao: 'LNK',
    cargo: false,
    tier: 'regional',
    region: 'Africa',
    country: 'ZA',
    hubs: ['JNB', 'CPT'],
    fleet: ['E190'],
    starterAircraft: 'E190',
    brand: '#0c6b58',
    accent: '#f2c14e',
    brandInk: '#ffffff',
    tagline: 'Southern Africa’s connecting specialist.',
    description:
      'Johannesburg-based Airlink operates an extensive E-Jet network across Southern Africa, linking major hubs with safari destinations, coastal cities and neighbouring capital cities.',
    payMultiplier: 0.76,
  },
  // ───────────────────────────── Regional cargo ─────────────────────────────
  {
    id: 'empire',
    name: 'Empire Airlines',
    iata: 'EM',
    icao: 'CFS',
    cargo: true,
    tier: 'regional',
    region: 'North America',
    country: 'US',
    hubs: ['BOI', 'GEG', 'PDX', 'COE'],
    fleet: ['AT4F', 'AT7F', 'C208', 'C408'],
    starterAircraft: 'AT7F',
    brand: '#a51c30',
    accent: '#f4a261',
    brandInk: '#ffffff',
    tagline: 'Feeder freight across the Pacific Northwest.',
    description:
      'Idaho-based Empire Airlines flies ATR 42/72, Cessna 208 and Cessna 408 freighters on express feeder routes, keeping overnight parcels moving between mountain-west communities and major sorting hubs.',
    payMultiplier: 0.82,
  },
  {
    id: 'swiftair',
    name: 'Swiftair',
    iata: 'WT',
    icao: 'SWT',
    cargo: true,
    tier: 'regional',
    region: 'Europe',
    country: 'ES',
    hubs: ['MAD', 'BCN', 'VLC'],
    fleet: ['AT7F', 'B38F'],
    starterAircraft: 'B38F',
    brand: '#d62828',
    accent: '#f77f00',
    brandInk: '#ffffff',
    tagline: 'Europe’s overnight express specialist.',
    description:
      'Madrid-based Swiftair operates ATR and Boeing 737 freighters on express, postal and charter cargo services across Europe and the Mediterranean.',
    payMultiplier: 0.84,
  },
  // ───────────────────────────── Low-cost carriers ─────────────────────────────
  {
    id: 'southwest',
    name: 'Southwest Airlines',
    iata: 'WN',
    icao: 'SWA',
    cargo: false,
    tier: 'lcc',
    region: 'North America',
    country: 'US',
    hubs: ['DAL', 'HOU', 'MDW', 'BWI', 'DEN', 'LAS', 'PHX', 'MCO'],
    fleet: ['B738', 'B38M'],
    brand: '#304cb2',
    accent: '#ffbf27',
    brandInk: '#ffffff',
    tagline: 'Low fares, love and the point-to-point model.',
    description:
      'Dallas-based Southwest is the original low-cost carrier, flying an all-Boeing 737 fleet on a dense point-to-point network across the United States.',
    payMultiplier: 1.02,
  },
  {
    id: 'jetblue',
    name: 'JetBlue Airways',
    iata: 'B6',
    icao: 'JBU',
    cargo: false,
    tier: 'lcc',
    region: 'North America',
    country: 'US',
    hubs: ['JFK', 'BOS', 'FLL', 'MCO'],
    fleet: ['A223', 'A320', 'A21N'],
    brand: '#003876',
    accent: '#f9b612',
    brandInk: '#ffffff',
    tagline: 'New York’s Hometown Airline, with legs across the Atlantic.',
    description:
      'JetBlue combines low fares with a customer-friendly product from its New York and Boston focus cities, operating Airbus A220 and A320 family narrowbodies across the U.S., Caribbean and transatlantic routes.',
    payMultiplier: 0.98,
  },
  {
    id: 'breeze',
    name: 'Breeze Airways',
    iata: 'MX',
    icao: 'MXY',
    logoBleed: true,
    cargo: false,
    tier: 'lcc',
    region: 'North America',
    country: 'US',
    hubs: ['BOS', 'MCO', 'FLL'],
    fleet: ['A221', 'A223'],
    brand: '#0086ce',
    accent: '#f7d117',
    brandInk: '#ffffff',
    tagline: 'Nice, easy, breezy point-to-point flying.',
    description:
      'Breeze Airways connects cities that have few or no nonstop options, flying an all-Airbus A220 fleet on point-to-point routes across the United States.',
    payMultiplier: 0.92,
  },
  {
    id: 'easyjet',
    name: 'easyJet',
    iata: 'U2',
    icao: 'EZY',
    cargo: false,
    tier: 'lcc',
    region: 'Europe',
    country: 'GB',
    hubs: ['LGW', 'LTN', 'BRS', 'MAN', 'EDI', 'BFS'],
    fleet: ['A319', 'A20N', 'A21N'],
    brand: '#ff6600',
    accent: '#ffffff',
    brandInk: '#1c1c1c',
    tagline: 'Europe’s orange network, point to point.',
    description:
      'Luton-based easyJet links the UK and major European cities and leisure destinations with a large all-Airbus fleet and a strong presence at Gatwick.',
    payMultiplier: 0.94,
  },
  {
    id: 'ryanair',
    name: 'Ryanair',
    iata: 'FR',
    icao: 'RYR',
    cargo: false,
    tier: 'lcc',
    region: 'Europe',
    country: 'IE',
    hubs: ['DUB', 'STN', 'BGY', 'BCN', 'MAD'],
    fleet: ['B738', 'B38M'],
    brand: '#073590',
    accent: '#f1c933',
    brandInk: '#ffffff',
    tagline: 'Ultra-low-cost flying at scale.',
    description:
      'Dublin-based Ryanair operates one of Europe’s largest narrowbody fleets, connecting secondary airports and major cities with high-frequency, low-fare flights.',
    payMultiplier: 0.92,
  },
  {
    id: 'airasia',
    name: 'AirAsia',
    iata: 'AK',
    icao: 'AXM',
    cargo: false,
    tier: 'lcc',
    region: 'Asia',
    country: 'MY',
    hubs: ['KUL', 'PEN', 'BKI', 'KCH'],
    fleet: ['A20N', 'A21N'],
    brand: '#e51b23',
    accent: '#ffde00',
    brandInk: '#ffffff',
    tagline: 'Now everyone can fly.',
    description:
      'Kuala Lumpur-based AirAsia connects Malaysia with Southeast Asia and beyond, flying a modern Airbus A320 family fleet from its Malaysian bases.',
    payMultiplier: 0.9,
  },
  {
    id: 'indigo',
    name: 'IndiGo',
    iata: '6E',
    icao: 'IGO',
    cargo: false,
    tier: 'lcc',
    region: 'Asia',
    country: 'IN',
    hubs: ['DEL', 'BOM', 'BLR', 'HYD', 'MAA', 'CCU', 'COK'],
    fleet: ['A20N', 'A21N'],
    brand: '#1b3f94',
    accent: '#ff7f27',
    brandInk: '#ffffff',
    tagline: 'India’s largest airline by fleet and destinations.',
    description:
      'Gurugram-based IndiGo operates a vast domestic network and growing international routes with a large Airbus A320neo family fleet.',
    payMultiplier: 0.9,
  },
  {
    id: 'westjet',
    name: 'WestJet',
    iata: 'WS',
    icao: 'WJA',
    cargo: false,
    tier: 'lcc',
    region: 'North America',
    country: 'CA',
    hubs: ['YYC', 'YVR', 'YYZ', 'YEG'],
    fleet: ['B737', 'B738', 'B38M'],
    brand: '#0f6d8c',
    accent: '#f2b705',
    brandInk: '#ffffff',
    tagline: 'Canada’s friendly low-fare challenger.',
    description:
      'Calgary-based WestJet flies Boeing 737s across Canada, the United States, Mexico and the Caribbean, with a growing transpacific and transatlantic footprint.',
    payMultiplier: 0.96,
  },
  {
    id: 'gol',
    name: 'GOL Linhas Aéreas',
    iata: 'G3',
    icao: 'GLO',
    cargo: false,
    tier: 'lcc',
    region: 'South America',
    country: 'BR',
    hubs: ['GRU', 'GIG', 'BSB'],
    fleet: ['B737', 'B738', 'B38M'],
    brand: '#f37021',
    accent: '#0b3d91',
    brandInk: '#1a1a1a',
    tagline: 'Brazil’s low-cost connector.',
    description:
      'GOL operates a Boeing 737 fleet across Brazil and South America from São Paulo, Rio de Janeiro and Brasília, linking business capitals with leisure destinations.',
    payMultiplier: 0.92,
  },
  // ───────────────────────────── Major passenger ─────────────────────────────
  {
    id: 'delta',
    name: 'Delta Air Lines',
    iata: 'DL',
    icao: 'DAL',
    cargo: false,
    tier: 'major',
    region: 'North America',
    country: 'US',
    hubs: ['ATL', 'DTW', 'MSP', 'SLC', 'JFK', 'LAX', 'SEA', 'BOS'],
    fleet: ['A221', 'A223', 'A320', 'A21N', 'B738', 'B739', 'B752', 'B763', 'A333', 'A339', 'A359'],
    brand: '#0b2265',
    accent: '#c01933',
    brandInk: '#ffffff',
    tagline: 'Keep climbing.',
    description:
      'Atlanta-based Delta operates one of the world’s largest global networks, with a premium transatlantic joint venture, a huge domestic hub system and a modern Airbus and Boeing widebody fleet.',
    payMultiplier: 1.24,
  },
  {
    id: 'american',
    name: 'American Airlines',
    iata: 'AA',
    icao: 'AAL',
    cargo: false,
    tier: 'major',
    region: 'North America',
    country: 'US',
    hubs: ['DFW', 'CLT', 'ORD', 'MIA', 'JFK', 'LAX', 'PHL', 'DCA', 'PHX'],
    fleet: ['A320', 'A321', 'A21N', 'B738', 'B38M', 'B789', 'B77W', 'A332'],
    brand: '#0078d2',
    accent: '#c30019',
    brandInk: '#ffffff',
    tagline: 'The world’s largest airline by fleet and network.',
    description:
      'Fort Worth-based American flies to more destinations than any other carrier, anchoring its network on Dallas/Fort Worth, Charlotte, Chicago, Miami and its transatlantic and Pacific gateways.',
    payMultiplier: 1.22,
  },
  {
    id: 'united',
    name: 'United Airlines',
    iata: 'UA',
    icao: 'UAL',
    cargo: false,
    tier: 'major',
    region: 'North America',
    country: 'US',
    hubs: ['ORD', 'DEN', 'IAH', 'EWR', 'SFO', 'LAX', 'IAD'],
    fleet: ['A320', 'A321', 'A21N', 'B738', 'B38M', 'B753', 'B772', 'B78X', 'B789', 'B77W'],
    brand: '#0033a0',
    accent: '#00a3e0',
    brandInk: '#ffffff',
    tagline: 'Connecting people. Uniting the world.',
    description:
      'Chicago-based United runs a global network across the Pacific and Atlantic from its mainland hubs, with a large Boeing 787 and 777 long-haul fleet and the world’s most comprehensive route map.',
    payMultiplier: 1.23,
  },
  {
    id: 'britishairways',
    name: 'British Airways',
    iata: 'BA',
    icao: 'BAW',
    cargo: false,
    tier: 'major',
    region: 'Europe',
    country: 'GB',
    hubs: ['LHR', 'LGW'],
    fleet: ['A320', 'A321', 'B788', 'B789', 'B77W', 'A359', 'A35K', 'A388'],
    brand: '#075aaa',
    accent: '#eb2226',
    brandInk: '#ffffff',
    tagline: 'The world’s favourite airline, from Heathrow’s beats.',
    description:
      'The UK flag carrier operates a premium-heavy long-haul network from London Heathrow, alongside short-haul flights from Heathrow and Gatwick and a mixed Airbus and Boeing widebody fleet.',
    payMultiplier: 1.2,
  },
  {
    id: 'lufthansa',
    name: 'Lufthansa',
    iata: 'LH',
    icao: 'DLH',
    cargo: false,
    tier: 'major',
    region: 'Europe',
    country: 'DE',
    hubs: ['FRA', 'MUC'],
    fleet: ['A320', 'A321', 'A20N', 'A21N', 'A343', 'B789', 'A359', 'B748', 'A388'],
    brand: '#05164d',
    accent: '#f9ba00',
    brandInk: '#ffffff',
    tagline: 'The crane connects Germany to the world.',
    description:
      'Europe’s largest airline group flagship flies from Frankfurt and Munich hubs with a premium long-haul fleet that includes the A380, 747-8 and A350.',
    payMultiplier: 1.22,
  },
  {
    id: 'airfrance',
    name: 'Air France',
    iata: 'AF',
    icao: 'AFR',
    cargo: false,
    tier: 'major',
    region: 'Europe',
    country: 'FR',
    hubs: ['CDG', 'ORY'],
    fleet: ['A223', 'A320', 'A321', 'A333', 'A359', 'B77W', 'A388'],
    brand: '#002157',
    accent: '#e1000f',
    brandInk: '#ffffff',
    tagline: 'France is in the air.',
    description:
      'The French flag carrier links Paris Charles de Gaulle and Orly with Europe, Africa, the Americas and Asia, operating a stylish Airbus and Boeing widebody fleet.',
    payMultiplier: 1.18,
  },
  {
    id: 'klm',
    name: 'KLM Royal Dutch Airlines',
    iata: 'KL',
    icao: 'KLM',
    cargo: false,
    tier: 'major',
    region: 'Europe',
    country: 'NL',
    hubs: ['AMS'],
    fleet: ['B738', 'A21N', 'A333', 'B789', 'B77W'],
    brand: '#00a1de',
    accent: '#f5b335',
    brandInk: '#04264b',
    tagline: 'Journey of inspiration, from Schiphol.',
    description:
      'The world’s oldest airline still operating under its original name, KLM runs a powerful hub at Amsterdam Schiphol with a mixed Boeing and Airbus fleet and a global SkyTeam network.',
    payMultiplier: 1.17,
  },
  {
    id: 'emirates',
    name: 'Emirates',
    iata: 'EK',
    icao: 'UAE',
    cargo: false,
    tier: 'major',
    region: 'Middle East',
    country: 'AE',
    hubs: ['DXB'],
    fleet: ['A388', 'B77W'],
    brand: '#d71920',
    accent: '#f5c26b',
    brandInk: '#ffffff',
    tagline: 'Fly better, from the world’s crossroads.',
    description:
      'Dubai-based Emirates operates an all-widebody fleet of A380s and 777-300ERs, connecting six continents through one of the world’s busiest international hubs.',
    payMultiplier: 1.28,
  },
  {
    id: 'qatar',
    name: 'Qatar Airways',
    iata: 'QR',
    icao: 'QTR',
    cargo: false,
    tier: 'major',
    region: 'Middle East',
    country: 'QA',
    hubs: ['DOH'],
    fleet: ['A320', 'A321', 'A359', 'A35K', 'B77L', 'B789', 'B77W', 'A388'],
    brand: '#5c0632',
    accent: '#c7a26b',
    brandInk: '#ffffff',
    tagline: 'Going places together.',
    description:
      'Doha-based Qatar Airways has built one of the world’s most awarded networks, with an A350, 777 and A380 long-haul fleet serving more than 150 destinations.',
    payMultiplier: 1.27,
  },
  {
    id: 'singapore',
    name: 'Singapore Airlines',
    iata: 'SQ',
    icao: 'SIA',
    cargo: false,
    tier: 'major',
    region: 'Asia',
    country: 'SG',
    hubs: ['SIN'],
    fleet: ['B38M', 'A359', 'B789', 'B77W', 'A388'],
    brand: '#1f3f77',
    accent: '#f5b335',
    brandInk: '#ffffff',
    tagline: 'A great way to fly.',
    description:
      'Singapore’s flag carrier pairs an award-winning cabin with a modern Airbus and Boeing widebody fleet, including ultra-long-haul A350 services from Changi.',
    payMultiplier: 1.25,
  },
  {
    id: 'qantas',
    name: 'Qantas',
    iata: 'QF',
    icao: 'QFA',
    cargo: false,
    tier: 'major',
    region: 'Oceania',
    country: 'AU',
    hubs: ['SYD', 'MEL', 'BNE', 'PER'],
    fleet: ['B738', 'A333', 'B789'],
    brand: '#e0001b',
    accent: '#ffffff',
    brandInk: '#ffffff',
    tagline: 'The Spirit of Australia.',
    description:
      'The flying kangaroo connects Australia’s east and west coasts with Asia, the Americas, Africa and Europe through long-haul Boeing 787 and Airbus A330 services.',
    payMultiplier: 1.2,
  },
  {
    id: 'aircanada',
    name: 'Air Canada',
    iata: 'AC',
    icao: 'ACA',
    cargo: false,
    tier: 'major',
    region: 'North America',
    country: 'CA',
    hubs: ['YYZ', 'YVR', 'YUL', 'YYC'],
    fleet: ['A223', 'A320', 'A321', 'B38M', 'A333', 'B789', 'B77W'],
    brand: '#d0021b',
    accent: '#1c1c1c',
    brandInk: '#ffffff',
    tagline: 'The Maple Leaf, connecting Canada to six continents.',
    description:
      'Canada’s largest airline operates a transcontinental domestic network and global long-haul services from Toronto, Vancouver and Montreal with a mixed Airbus and Boeing fleet.',
    payMultiplier: 1.18,
  },
  {
    id: 'jal',
    name: 'Japan Airlines',
    iata: 'JL',
    icao: 'JAL',
    cargo: false,
    tier: 'major',
    region: 'Asia',
    country: 'JP',
    hubs: ['HND', 'NRT', 'ITM'],
    fleet: ['B738', 'B789', 'B77W', 'A359'],
    brand: '#b0122b',
    accent: '#111111',
    brandInk: '#ffffff',
    tagline: 'Dream Skyward.',
    description:
      'Japan’s flag carrier flies from Tokyo Haneda and Narita with a precise, service-focused operation and a modern fleet of 787s, A350s and 777s.',
    payMultiplier: 1.21,
  },
  {
    id: 'ana',
    name: 'All Nippon Airways',
    iata: 'NH',
    icao: 'ANA',
    cargo: false,
    tier: 'major',
    region: 'Asia',
    country: 'JP',
    hubs: ['HND', 'NRT', 'ITM', 'KIX'],
    fleet: ['B738', 'B789', 'B77W'],
    brand: '#13448f',
    accent: '#00a3e0',
    brandInk: '#ffffff',
    tagline: 'Inspiration of Japan.',
    description:
      'ANA operates Japan’s largest domestic network and a global long-haul system from Tokyo and Osaka, known for its 787 fleet and meticulous ground operations.',
    payMultiplier: 1.2,
  },
  {
    id: 'turkish',
    name: 'Turkish Airlines',
    iata: 'TK',
    icao: 'THY',
    cargo: false,
    tier: 'major',
    region: 'Europe',
    country: 'TR',
    hubs: ['IST'],
    fleet: ['A320', 'A321', 'A333', 'B789', 'A359', 'B77W'],
    brand: '#c8102e',
    accent: '#ffffff',
    brandInk: '#ffffff',
    tagline: 'Widen your world.',
    description:
      'Istanbul-based Turkish Airlines flies to more countries than any other airline, linking Europe, Asia, Africa and the Americas through its mega-hub at Istanbul Airport.',
    payMultiplier: 1.16,
  },
  // ───────────────────────────── Major cargo ─────────────────────────────
  {
    id: 'fedex',
    name: 'FedEx Express',
    iata: 'FX',
    icao: 'FDX',
    cargo: true,
    tier: 'major',
    region: 'North America',
    country: 'US',
    hubs: ['MEM', 'IND', 'ANC', 'OAK', 'ONT'],
    fleet: ['B76F', 'B77F', 'A30F', 'A31F', 'B75F', 'M11F'],
    brand: '#4d148c',
    accent: '#ff6600',
    brandInk: '#ffffff',
    tagline: 'The world on time.',
    description:
      'Memphis-based FedEx Express operates the world’s largest express cargo airline, with a global hub-and-spoke system built around overnight sorting and a large Boeing 767 and 777 freighter fleet.',
    payMultiplier: 1.3,
  },
  {
    id: 'ups',
    name: 'UPS Airlines',
    iata: '5X',
    icao: 'UPS',
    cargo: true,
    tier: 'major',
    region: 'North America',
    country: 'US',
    hubs: ['SDF', 'ANC', 'ONT', 'RFD'],
    fleet: ['B748F', 'B76F', 'A30F', 'B75F'],
    brand: '#351c15',
    accent: '#ffb500',
    brandInk: '#ffffff',
    tagline: 'Synchronizing the world of commerce.',
    description:
      'Louisville-based UPS Airlines runs one of the largest freight fleets on earth, with 747-8Fs and 767Fs moving packages through Worldport and its regional air hubs.',
    payMultiplier: 1.34,
  },
  {
    id: 'atlasair',
    name: 'Atlas Air',
    iata: '5Y',
    icao: 'GTI',
    cargo: true,
    tier: 'major',
    region: 'North America',
    country: 'US',
    hubs: ['CVG', 'ANC', 'MIA', 'JFK'],
    fleet: ['B76F', 'B77F', 'B748F', 'B744F'],
    brand: '#0c2340',
    accent: '#00a3e0',
    brandInk: '#ffffff',
    tagline: 'Heavy lift, worldwide.',
    description:
      'Atlas Air provides ACMI and charter cargo capacity with a fleet of 747-8Fs, 777Fs and 767Fs, flying for express giants, freight forwarders and charter customers around the globe.',
    payMultiplier: 1.28,
  },
  {
    id: 'cargolux',
    name: 'Cargolux',
    iata: 'CV',
    icao: 'CLX',
    cargo: true,
    tier: 'major',
    region: 'Europe',
    country: 'LU',
    hubs: ['LUX'],
    fleet: ['B748F', 'B77F', 'B744F'],
    brand: '#003da5',
    accent: '#e4002b',
    brandInk: '#ffffff',
    tagline: 'The all-cargo airline of choice.',
    description:
      'Luxembourg-based Cargolux is Europe’s largest all-cargo airline, operating a fleet of 747-8 freighters on scheduled services to more than 70 destinations worldwide.',
    payMultiplier: 1.3,
  },
  {
    id: 'emiratescargo',
    name: 'Emirates SkyCargo',
    iata: 'EK',
    icao: 'UAE',
    cargo: true,
    tier: 'major',
    region: 'Middle East',
    country: 'AE',
    hubs: ['DXB'],
    fleet: ['B77F'],
    brand: '#d71920',
    accent: '#f5c26b',
    brandInk: '#ffffff',
    tagline: 'Connecting cargo across six continents.',
    description:
      'Emirates SkyCargo combines a dedicated 777F freighter fleet with belly capacity on Emirates’ passenger network, linking Dubai with major manufacturing and consumer markets.',
    payMultiplier: 1.35,
  },
  {
    id: 'qatarcargo',
    name: 'Qatar Airways Cargo',
    iata: 'QR',
    icao: 'QTR',
    cargo: true,
    tier: 'major',
    region: 'Middle East',
    country: 'QA',
    hubs: ['DOH'],
    fleet: ['B77F'],
    brand: '#5c0632',
    accent: '#c7a26b',
    brandInk: '#ffffff',
    tagline: 'A world of cargo, from Doha.',
    description:
      'Qatar Airways Cargo operates a growing fleet of Boeing 777 freighters from Doha, serving pharmaceuticals, perishables, horses and general freight across a global network.',
    payMultiplier: 1.34,
  },
  {
    id: 'lufthansacargo',
    name: 'Lufthansa Cargo',
    iata: 'LH',
    icao: 'GEC',
    cargo: true,
    tier: 'major',
    region: 'Europe',
    country: 'DE',
    hubs: ['FRA'],
    fleet: ['B77F', 'A34F'],
    brand: '#05164d',
    accent: '#f9ba00',
    brandInk: '#ffffff',
    tagline: 'Lufthansa Cargo. Simply faster.',
    description:
      'Frankfurt-based Lufthansa Cargo operates one of Europe’s leading air freight networks, with Boeing 777 freighters linking Europe to Asia, North America and South America.',
    payMultiplier: 1.3,
  },
  {
    id: 'cathaycargo',
    name: 'Cathay Cargo',
    iata: 'CX',
    icao: 'CPA',
    cargo: true,
    tier: 'major',
    region: 'Asia',
    country: 'HK',
    hubs: ['HKG'],
    fleet: ['B748F', 'B77F'],
    brand: '#006564',
    accent: '#c7a26b',
    brandInk: '#ffffff',
    tagline: 'Hong Kong’s air freight gateway.',
    description:
      'Cathay Cargo operates a dedicated fleet of 747-8F and 777F freighters from Hong Kong International Airport, one of the world’s busiest cargo hubs.',
    payMultiplier: 1.3,
  },
  {
    id: 'koreanaircargo',
    name: 'Korean Air Cargo',
    iata: 'KE',
    icao: 'KAL',
    cargo: true,
    tier: 'major',
    region: 'Asia',
    country: 'KR',
    hubs: ['ICN'],
    fleet: ['B748F', 'B77F'],
    brand: '#0066b3',
    accent: '#d81e05',
    brandInk: '#ffffff',
    tagline: 'From Incheon to the world.',
    description:
      'Seoul-based Korean Air Cargo uses 747-8Fs and 777Fs to connect Incheon with North America, Europe, Southeast Asia and the Middle East, carrying high-value industrial freight.',
    payMultiplier: 1.28,
  },
  {
    id: 'turkishcargo',
    name: 'Turkish Cargo',
    iata: 'TK',
    icao: 'THY',
    cargo: true,
    tier: 'major',
    region: 'Europe',
    country: 'TR',
    hubs: ['IST'],
    fleet: ['A33F', 'B77F'],
    brand: '#c8102e',
    accent: '#ffffff',
    brandInk: '#ffffff',
    tagline: 'A bridge for global trade.',
    description:
      'Turkish Cargo has grown rapidly into a top global air freight carrier, using Airbus A330F and Boeing 777F freighters to link Istanbul with more than 80 cargo destinations.',
    payMultiplier: 1.24,
  },
];

const airlineList: Airline[] = [...baseAirlineList, ...EXTRA_AIRLINES, ...WORLD_AIRLINES, ...GAPFILL_AIRLINES, ...REGION_AIRLINES];

export const AIRLINES: Airline[] = airlineList;
export const AIRLINES_BY_ID: Record<string, Airline> = Object.fromEntries(
  airlineList.map((airline) => [airline.id, airline]),
);

export const REGIONAL_AIRLINES = airlineList.filter((a) => a.tier === 'regional' && a.starterAircraft);
export const CARGO_AIRLINES = airlineList.filter((a) => a.cargo);

export function getAirline(id: string | null | undefined): Airline | null {
  if (!id) return null;
  return AIRLINES_BY_ID[id] ?? null;
}

// Airline logos live in public/airlines and are named by the lowercase ICAO code.
// Cargo arms that share an ICAO code with their parent airline share its logo.
export function airlineLogoFile(airline: Pick<Airline, 'icao' | 'logo'>): string {
  return airline.logo ?? `${airline.icao.toLowerCase()}.png`;
}

export function airlineLogoPath(airline: Pick<Airline, 'icao' | 'logo'>): string {
  // Add the app version so a new release never reuses a cached logo file from the old build.
  const version = typeof __APP_VERSION__ === 'string' ? __APP_VERSION__ : '';
  const cacheKey = version ? `?v=${encodeURIComponent(version)}` : '';
  return `/airlines/${airlineLogoFile(airline)}${cacheKey}`;
}

export const FLYING_REGIONS = ['North America', 'Caribbean', 'South America', 'Europe', 'Africa', 'Middle East', 'Asia', 'Oceania'] as const;

export const ACCEPTANCE_CHANCE: Record<AcceptanceBand, number> = { high: 100, medium: 25, low: 0 };
export const ACCEPTANCE_LABEL: Record<AcceptanceBand, string> = {
  get high() {
    return t('liba.acceptance.high');
  },
  get medium() {
    return t('liba.acceptance.medium');
  },
  get low() {
    return t('liba.acceptance.low');
  },
};

// Every entry-aircraft rating needs at least one high-acceptance airline, so a free
// agent who is denied by every other airline always has a sure next application.
const LEGACY_ACCEPTANCE: Record<string, AcceptanceBand> = {
  skywest: 'medium',
  republic: 'medium',
  horizon: 'low',
  jazz: 'high',
  loganair: 'high',
  airnostrum: 'high',
  airlink: 'medium',
  empire: 'high',
  swiftair: 'high',
  southwest: 'low',
  jetblue: 'low',
  breeze: 'high',
  easyjet: 'medium',
  ryanair: 'low',
  airasia: 'high',
  indigo: 'medium',
  westjet: 'medium',
  gol: 'high',
};

const LEGACY_FAST_TRACK: Record<string, string[]> = {
  skywest: ['delta', 'united', 'american'],
  republic: ['american', 'delta', 'united'],
  jazz: ['aircanada'],
  loganair: ['britishairways'],
  airlink: ['britishairways'],
  empire: ['fedex', 'ups'],
  swiftair: ['fedex', 'ups', 'atlasair'],
};

/** Legacy or major carriers that fast-track strong performers from this airline. */
export function fastTrackPartners(airline: Airline | null | undefined): string[] {
  if (!airline) return [];
  return airline.fastTrack ?? LEGACY_FAST_TRACK[airline.id] ?? [];
}

/** Hiring acceptance band for an airline's initial application. */
export function airlineAcceptanceBand(airline: Airline): AcceptanceBand {
  if (airline.acceptance) return airline.acceptance;
  return LEGACY_ACCEPTANCE[airline.id] ?? (airline.tier === 'regional' ? 'medium' : 'low');
}

export function acceptanceLabel(airline: Airline): string {
  return ACCEPTANCE_LABEL[airlineAcceptanceBand(airline)];
}

/** Regional and low-cost airlines open to entry-level applications. */
export function entryAirlines(focus: CareerFocus, region?: string): Airline[] {
  return AIRLINES.filter(
    (airline) =>
      airline.cargo === (focus === 'cargo') &&
      (airline.tier === 'regional' || airline.tier === 'lcc') &&
      (!region || airline.region === region),
  );
}

/** Aircraft and type rating given on a fast-start or application hire. */
export function starterAircraftCodeFor(airline: Airline): string | null {
  if (airline.starterAircraft && AIRCRAFT[airline.starterAircraft]) return airline.starterAircraft;
  const entry = airline.fleet.find((code) => {
    const aircraft = AIRCRAFT[code];
    const rating = aircraft ? RATINGS_BY_ID[aircraft.ratingId] : null;
    return Boolean(aircraft && rating && rating.minRank === 0);
  });
  return entry ?? airline.fleet[0] ?? null;
}

export function airlineRatingIds(airline: Airline): string[] {
  return Array.from(new Set(airline.fleet.map((code) => AIRCRAFT[code]?.ratingId).filter(Boolean)));
}

export function airlineFleetNames(airline: Airline): string[] {
  return airline.fleet.map((code) => AIRCRAFT[code]?.name ?? code);
}

export function ratingName(ratingId: string): string {
  return RATINGS_BY_ID[ratingId]?.name ?? ratingId;
}
