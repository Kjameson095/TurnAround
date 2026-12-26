import type { CareerState } from '../types';
import { RANKS } from '../data/ranks';
import { careerHours } from './career';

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
    title: 'Type rated',
    description: 'Hold your first type rating.',
    icon: 'license',
    target: 1,
    progress: (state) => state.pilot.ratingIds.length,
  },
  {
    id: 'three-ratings',
    title: 'Fleet collector',
    description: 'Hold three type ratings.',
    icon: 'license',
    target: 3,
    progress: (state) => state.pilot.ratingIds.length,
  },
  {
    id: 'first-contract',
    title: 'Hired',
    description: 'Sign your first airline contract.',
    icon: 'contract',
    target: 1,
    progress: (state) => (state.pilot.employerId ? 1 : 0),
  },
  {
    id: 'first-sector',
    title: 'First sector',
    description: 'File your first career sector.',
    icon: 'plane',
    target: 1,
    progress: (state) => state.pilot.flights,
  },
  {
    id: 'ten-sectors',
    title: 'Ten sectors',
    description: 'Fly 10 career sectors.',
    icon: 'sectors',
    target: 10,
    progress: (state) => state.pilot.flights,
  },
  {
    id: 'fifty-sectors',
    title: 'Fifty sectors',
    description: 'Fly 50 career sectors.',
    icon: 'sectors',
    target: 50,
    progress: (state) => state.pilot.flights,
  },
  {
    id: 'hundred-sectors',
    title: 'Century of sectors',
    description: 'Fly 100 career sectors.',
    icon: 'sectors',
    target: 100,
    progress: (state) => state.pilot.flights,
  },
  {
    id: 'hundred-hours',
    title: '100 hours',
    description: 'Log 100 career flight hours.',
    icon: 'hours',
    target: 100,
    progress: (state) => Math.floor(careerHours(state.pilot)),
  },
  {
    id: 'five-hundred-hours',
    title: '500 hours',
    description: 'Log 500 career flight hours.',
    icon: 'hours',
    target: 500,
    progress: (state) => Math.floor(careerHours(state.pilot)),
  },
  {
    id: 'first-promotion',
    title: 'First stripe',
    description: 'Promote to Junior First Officer.',
    icon: 'rank',
    target: 1,
    progress: (state) => (state.pilot.rankIndex >= 1 ? 1 : 0),
  },
  {
    id: 'captain',
    title: 'Left seat',
    description: 'Promote to Captain.',
    icon: 'captain',
    target: 1,
    progress: (state) => (state.pilot.rankIndex >= CAPTAIN_RANK_INDEX ? 1 : 0),
  },
  {
    id: 'smooth-landing',
    title: 'Silk smooth',
    description: 'Land a career sector with a score of 95 or more.',
    icon: 'landing',
    target: 1,
    progress: (state) => (state.log.some((entry) => !entry.freeFlight && (entry.landing?.overall ?? 0) >= 95) ? 1 : 0),
  },
  {
    id: 'track-switch',
    title: 'Track switcher',
    description: 'Switch between passenger and cargo through a track offer.',
    icon: 'switch',
    target: 1,
    progress: (state) => (state.pilot.lastTrackSwitch ? 1 : 0),
  },
  {
    id: 'first-payday',
    title: 'First payday',
    description: 'Claim your first monthly salary.',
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
