import type { Airline, CareerFocus, Pilot, StartPath, TypeRating } from '../types';
import { RATINGS_BY_ID } from './fleet';
import { AIRCRAFT } from './fleet';
import { entryAirlines, starterAircraftCodeFor } from './airlines';
import { t } from '../lib/i18n';

/** Licences a player can choose as their starting type rating for each start path. */
export const STARTER_LICENSES: Record<StartPath, string[]> = {
  regional: ['e175', 'crj', 'atr72'],
  lcc: ['b737', 'a320'],
  cargo: ['c208', 'atr72'],
};

/** The default starting licence for a path, or null when the player must pick one. */
export const STARTER_DEFAULT_LICENSE: Record<StartPath, string | null> = {
  regional: null,
  lcc: null,
  cargo: 'c208',
};

export const STARTER_PATH_FOCUS: Record<StartPath, CareerFocus> = {
  regional: 'passenger',
  lcc: 'passenger',
  cargo: 'cargo',
};

export const STARTER_PATH_LABEL: Record<StartPath, string> = {
  get regional() {
    return t('start.path.regional');
  },
  get lcc() {
    return t('start.path.lcc');
  },
  get cargo() {
    return t('start.path.cargo');
  },
};

export function starterLicenseOptions(path: StartPath): TypeRating[] {
  return STARTER_LICENSES[path].map((id) => RATINGS_BY_ID[id]).filter((rating): rating is TypeRating => Boolean(rating));
}

export function aircraftAvailability(rating: TypeRating): { label: string; free: boolean } {
  const hasFreeOrIncluded = rating.simModels.some(
    (model) => model.source === 'included' || model.source === 'freeware',
  );
  const addOnOnly = rating.simModels.every((model) => model.source === 'any');
  return {
    label: hasFreeOrIncluded
      ? t('start.availability.free')
      : addOnOnly
        ? t('start.availability.addonRequired')
        : t('start.availability.paywareOnly'),
    free: hasFreeOrIncluded,
  };
}

export function airlineMatchesStarter(path: StartPath, airline: Airline, starterRatingId: string | null): boolean {
  if (!starterRatingId) return false;
  const focus = STARTER_PATH_FOCUS[path];
  if (airline.cargo !== (focus === 'cargo')) return false;
  if (path === 'regional' && airline.tier !== 'regional') return false;
  if (path === 'lcc' && airline.tier !== 'lcc') return false;
  if (path === 'cargo' && airline.tier !== 'regional') return false;
  const code = starterAircraftCodeFor(airline);
  return Boolean(code && AIRCRAFT[code]?.ratingId === starterRatingId);
}

/** Entry airlines in a region that use the selected starter licence as their starting aircraft. */
export function starterAirlinePool(path: StartPath, region: string, starterRatingId: string | null): Airline[] {
  if (!starterRatingId) return [];
  const focus = STARTER_PATH_FOCUS[path];
  return entryAirlines(focus, region).filter((airline) => airlineMatchesStarter(path, airline, starterRatingId));
}

export function careerStartLabel(pilot: Pick<Pilot, 'path' | 'startPath'>): string {
  const start = pilot.startPath ?? (pilot.path === 'cargo' ? 'cargo' : pilot.path === 'regional' ? 'regional' : null);
  if (start === 'regional') return t('start.career.regional');
  if (start === 'lcc') return t('start.career.lcc');
  if (start === 'cargo') return t('start.career.cargo');
  return t('start.career.scratch');
}
