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

function titleTokens(value) {
  return String(value)
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
}

function phraseScore(phrase, tokens) {
  const parts = titleTokens(phrase);
  if (parts.length === 0) return 0;
  for (const part of parts) {
    const matched = tokens.some((token) => token === part || (part.length >= 3 && token.startsWith(part)));
    if (!matched) return 0;
  }
  return parts.reduce((sum, part) => sum + part.length, 0) + parts.length * 10;
}

/** Normalise and match a title the same way as the app matcher. Extra livery words and word order do not matter. */
export function matchAircraftTitle(title) {
  if (typeof title !== 'string' || !title.trim()) return null;
  const tokens = titleTokens(title);
  if (tokens.length === 0) return null;
  let best = null;
  for (const rating of RATINGS) {
    for (const model of rating.simModels || []) {
      for (const phrase of model.match || []) {
        const score = phraseScore(phrase, tokens);
        if (score > 0 && (!best || score > best.score)) {
          best = { ratingId: rating.id, ratingName: rating.name, score };
        }
      }
    }
  }
  return best ? { ratingId: best.ratingId, ratingName: best.ratingName } : null;
}

/** Turn an MSFS ATC MODEL value into a readable identity, e.g. "ATCCOM.AC_MODEL A319.0.text" -> "A319". */
export function aircraftModelLabel(value) {
  const raw = typeof value === 'string' ? value.trim() : '';
  if (!raw) return '';
  const match = raw.match(/AC_MODEL[\s._-]*([A-Za-z0-9]+)/i);
  return (match ? match[1] : raw).slice(0, 160);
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
