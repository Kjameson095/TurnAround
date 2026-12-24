// Match an MSFS aircraft title from SimConnect to a TurnAround type rating.
// Mirrors src/data/fleet.ts using the bundled server/career-data.json snapshot.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DATA_FILE = path.join(__dirname, 'career-data.json');
const DATA = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
const RATINGS = DATA.ratings || [];
const AIRCRAFT = DATA.aircraft || {};

/** Normalise an aircraft title the same way as the app matcher. */
export function matchAircraftTitle(title) {
  if (typeof title !== 'string' || !title.trim()) return null;
  const normalized = ` ${title.toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()} `;
  if (!normalized.trim()) return null;
  for (const rating of RATINGS) {
    for (const model of rating.simModels || []) {
      if ((model.match || []).some((phrase) => normalized.includes(` ${String(phrase).toLowerCase()} `))) {
        return {
          ratingId: rating.id,
          ratingName: rating.name,
        };
      }
    }
  }
  return null;
}

/** Type rating required for a TurnAround aircraft code (for example A320 -> a320). */
export function ratingIdForAircraftCode(code) {
  const key = typeof code === 'string' ? code.trim().toUpperCase() : '';
  const ratingId = key ? AIRCRAFT[key]?.ratingId : null;
  return typeof ratingId === 'string' && ratingId ? ratingId : null;
}

export function ratingNameForId(ratingId) {
  return RATINGS.find((rating) => rating.id === ratingId)?.name ?? String(ratingId || '').toUpperCase();
}
