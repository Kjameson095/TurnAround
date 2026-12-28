import type { CareerState } from '../types';
import { RANKS } from '../data/ranks';
import { careerHours } from './career';
import { t } from './i18n';

export type AchievementIcon =
  | 'license'
  | 'contract'
  | 'plane'
  | 'sectors'
  | 'hours'
  | 'rank'
  | 'captain'
  | 'landing'
  | 'switch'
  | 'pay';

export interface AchievementDef {
  id: string;
  title: string;
  description: string;
  icon: AchievementIcon;
  target: number;
  /** Current progress toward the target. Values above the target are capped when read. */
  progress: (state: CareerState) => number;
}

export interface AchievementStatus extends AchievementDef {
  current: number;
  unlocked: boolean;
  unlockedAt: string | null;
}

const CAPTAIN_RANK_INDEX = Math.max(0, RANKS.findIndex((rank) => rank.id === 'captain'));

export const ACHIEVEMENTS: AchievementDef[] = [
  {
    id: 'first-rating',
    get title() {
      return t('ach.first-rating.title');
    },
    get description() {
      return t('ach.first-rating.description');
    },
    icon: 'license',
    target: 1,
    progress: (state) => state.pilot.ratingIds.length,
  },
  {
    id: 'three-ratings',
    get title() {
      return t('ach.three-ratings.title');
    },
    get description() {
      return t('ach.three-ratings.description');
    },
    icon: 'license',
    target: 3,
    progress: (state) => state.pilot.ratingIds.length,
  },
  {
    id: 'first-contract',
    get title() {
      return t('ach.first-contract.title');
    },
    get description() {
      return t('ach.first-contract.description');
    },
    icon: 'contract',
    target: 1,
    progress: (state) => (state.pilot.employerId ? 1 : 0),
  },
  {
    id: 'first-sector',
    get title() {
      return t('ach.first-sector.title');
    },
    get description() {
      return t('ach.first-sector.description');
    },
    icon: 'plane',
    target: 1,
    progress: (state) => state.pilot.flights,
  },
  {
    id: 'ten-sectors',
    get title() {
      return t('ach.ten-sectors.title');
    },
    get description() {
      return t('ach.ten-sectors.description');
    },
    icon: 'sectors',
    target: 10,
    progress: (state) => state.pilot.flights,
  },
  {
    id: 'fifty-sectors',
    get title() {
      return t('ach.fifty-sectors.title');
    },
    get description() {
      return t('ach.fifty-sectors.description');
    },
    icon: 'sectors',
    target: 50,
    progress: (state) => state.pilot.flights,
  },
  {
    id: 'hundred-sectors',
    get title() {
      return t('ach.hundred-sectors.title');
    },
    get description() {
      return t('ach.hundred-sectors.description');
    },
    icon: 'sectors',
    target: 100,
    progress: (state) => state.pilot.flights,
  },
  {
    id: 'hundred-hours',
    get title() {
      return t('ach.hundred-hours.title');
    },
    get description() {
      return t('ach.hundred-hours.description');
    },
    icon: 'hours',
    target: 100,
    progress: (state) => Math.floor(careerHours(state.pilot)),
  },
  {
    id: 'five-hundred-hours',
    get title() {
      return t('ach.five-hundred-hours.title');
    },
    get description() {
      return t('ach.five-hundred-hours.description');
    },
    icon: 'hours',
    target: 500,
    progress: (state) => Math.floor(careerHours(state.pilot)),
  },
  {
    id: 'first-promotion',
    get title() {
      return t('ach.first-promotion.title');
    },
    get description() {
      return t('ach.first-promotion.description');
    },
    icon: 'rank',
    target: 1,
    progress: (state) => (state.pilot.rankIndex >= 1 ? 1 : 0),
  },
  {
    id: 'captain',
    get title() {
      return t('ach.captain.title');
    },
    get description() {
      return t('ach.captain.description');
    },
    icon: 'captain',
    target: 1,
    progress: (state) => (state.pilot.rankIndex >= CAPTAIN_RANK_INDEX ? 1 : 0),
  },
  {
    id: 'smooth-landing',
    get title() {
      return t('ach.smooth-landing.title');
    },
    get description() {
      return t('ach.smooth-landing.description');
    },
    icon: 'landing',
    target: 1,
    progress: (state) => (state.log.some((entry) => !entry.freeFlight && (entry.landing?.overall ?? 0) >= 95) ? 1 : 0),
  },
  {
    id: 'track-switch',
    get title() {
      return t('ach.track-switch.title');
    },
    get description() {
      return t('ach.track-switch.description');
    },
    icon: 'switch',
    target: 1,
    progress: (state) => (state.pilot.lastTrackSwitch ? 1 : 0),
  },
  {
    id: 'first-payday',
    get title() {
      return t('ach.first-payday.title');
    },
    get description() {
      return t('ach.first-payday.description');
    },
    icon: 'pay',
    target: 1,
    progress: (state) => (state.ledger.some((entry) => entry.type === 'salary') ? 1 : 0),
  },
];

/** All achievements with current progress and earned state. */
export function getAchievements(state: CareerState): AchievementStatus[] {
  const earned = new Map((state.pilot.achievements ?? []).map((entry) => [entry.id, entry.at]));
  return ACHIEVEMENTS.map((def) => {
    const current = Math.min(def.target, Math.max(0, Math.floor(def.progress(state))));
    return {
      ...def,
      current,
      unlocked: current >= def.target || earned.has(def.id),
      unlockedAt: earned.get(def.id) ?? null,
    };
  });
}

export function unlockedAchievementCount(state: CareerState): number {
  return getAchievements(state).filter((item) => item.unlocked).length;
}

/**
 * Record newly earned achievements on the pilot. Returns the same state object when nothing
 * is new, so callers can skip a save. Achievements give no pay, XP or rank.
 */
export function syncAchievements(
  state: CareerState,
  now = new Date().toISOString(),
): { state: CareerState; unlocked: AchievementStatus[] } {
  const existing = state.pilot.achievements ?? [];
  const known = new Set(existing.map((entry) => entry.id));
  const earned = getAchievements(state).filter((item) => item.unlocked && !known.has(item.id));
  if (earned.length === 0) return { state, unlocked: [] };
  const next = structuredClone(state);
  next.pilot.achievements = [...existing, ...earned.map((item) => ({ id: item.id, at: now }))];
  return { state: next, unlocked: earned.map((item) => ({ ...item, unlockedAt: now })) };
}
