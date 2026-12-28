import type { Rank } from '../types';
import { t } from '../lib/i18n';

export const RANKS: Rank[] = [
  {
    id: 'cadet',
    get name() {
      return t('rank.cadet.name');
    },
    short: 'CAD',
    minHours: 0,
    minFlights: 0,
    minLanding: 0,
    minRatings: 0,
    payMultiplier: 0.8,
    promotionBonus: 0,
    get description() {
      return t('rank.cadet.description');
    },
  },
  {
    id: 'jfo',
    get name() {
      return t('rank.jfo.name');
    },
    short: 'JFO',
    minHours: 12,
    minFlights: 4,
    minLanding: 72,
    minRatings: 1,
    payMultiplier: 0.9,
    promotionBonus: 1200,
    get description() {
      return t('rank.jfo.description');
    },
  },
  {
    id: 'fo',
    get name() {
      return t('rank.fo.name');
    },
    short: 'FO',
    minHours: 40,
    minFlights: 14,
    minLanding: 78,
    minRatings: 1,
    payMultiplier: 1.0,
    promotionBonus: 2500,
    get description() {
      return t('rank.fo.description');
    },
  },
  {
    id: 'sfo',
    get name() {
      return t('rank.sfo.name');
    },
    short: 'SFO',
    minHours: 100,
    minFlights: 32,
    minLanding: 81,
    minRatings: 1,
    payMultiplier: 1.12,
    promotionBonus: 5000,
    get description() {
      return t('rank.sfo.description');
    },
  },
  {
    id: 'captain',
    get name() {
      return t('rank.captain.name');
    },
    short: 'CPT',
    minHours: 180,
    minFlights: 55,
    minLanding: 84,
    minRatings: 2,
    payMultiplier: 1.32,
    promotionBonus: 10000,
    get description() {
      return t('rank.captain.description');
    },
  },
  {
    id: 'senior_captain',
    get name() {
      return t('rank.senior_captain.name');
    },
    short: 'SCP',
    minHours: 300,
    minFlights: 90,
    minLanding: 86,
    minRatings: 2,
    payMultiplier: 1.5,
    promotionBonus: 16000,
    get description() {
      return t('rank.senior_captain.description');
    },
  },
  {
    id: 'training_captain',
    get name() {
      return t('rank.training_captain.name');
    },
    short: 'TCP',
    minHours: 500,
    minFlights: 140,
    minLanding: 88,
    minRatings: 3,
    payMultiplier: 1.72,
    promotionBonus: 25000,
    get description() {
      return t('rank.training_captain.description');
    },
  },
  {
    id: 'fleet_commander',
    get name() {
      return t('rank.fleet_commander.name');
    },
    short: 'FLC',
    minHours: 800,
    minFlights: 210,
    minLanding: 90,
    minRatings: 3,
    payMultiplier: 2.0,
    promotionBonus: 40000,
    get description() {
      return t('rank.fleet_commander.description');
    },
  },
];

export const TIER_VALUE: Record<string, number> = {
  regional: 1,
  lcc: 2,
  major: 3,
};

export const TIER_LABEL: Record<string, string> = {
  get regional() {
    return t('rank.tier.regional');
  },
  get lcc() {
    return t('rank.tier.lcc');
  },
  get major() {
    return t('rank.tier.major');
  },
};
