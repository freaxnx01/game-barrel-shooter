// Which targets and weapons are new (#120). Pure: no DOM, no THREE; the store and "today" are passed in.
// CONVENTION: every new target (data-mode) or weapon (data-type) adds ONE line below with the day it
// was merged (YYYY-MM-DD). test/whats-new.test.mjs fails for a button that is neither listed here nor in
// its frozen list of old ids. Lines may stay after the 30 days; they simply stop counting.
// Spec: docs/superpowers/specs/2026-12-02-issue-120-new-badge-design.md
export const NEW_DAYS = 30;
export const STORAGE_KEYS = Object.freeze({
  targets: 'barrel-blast-seen-targets',
  weapons: 'barrel-blast-seen-weapons',
});

// target mode -> day added
export const TARGETS_ADDED = Object.freeze({
  jenga: '2026-11-15',
  chimney: '2026-11-24',
  demolition: '2026-11-26',
  demolitionwide: '2026-11-26',
  cones: '2026-11-30',
  tyres: '2026-11-30',
  domino: '2026-12-01',
  towerbridge: '2026-12-02',
  goldengate: '2026-12-02',
  vases: '2026-12-03',
  cratewall: '2026-12-05',
  barrelwall: '2026-12-05',
});

// weapon type -> day added
export const WEAPONS_ADDED = Object.freeze({
  remotecharge: '2026-11-24',
  timedcharge: '2026-11-24',
  net: '2026-11-24',
  cutcharge: '2026-11-26',
  beamer: '2026-12-03',
  tractor: '2026-12-03',
  gravity: '2026-12-03',
  wave: '2026-12-04',
});

// 'YYYY-MM-DD' -> whole UTC days since the epoch; NaN for anything else
function dayNumber(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
  return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : NaN;
}

// The player's local calendar day as 'YYYY-MM-DD'.
export function todayIso(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// New = listed in `added`, not in `seen`, and 0..NEW_DAYS days old. A future or malformed date is never new.
export function isNew(added, id, today, seen) {
  if (seen.has(id)) return false;
  const age = dayNumber(today) - dayNumber(added[id]);   // NaN when either date is missing or malformed
  return age >= 0 && age <= NEW_DAYS;
}

export function newIds(added, ids, today, seen) {
  return ids.filter((id) => isNew(added, id, today, seen));
}

export function withSeen(seen, id) {
  return new Set(seen).add(id);
}

// Tolerant: anything unusable means "nothing seen yet".
export function parseSeen(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return new Set(); }
  return Array.isArray(data) ? new Set(data.filter((id) => typeof id === 'string')) : new Set();
}

export function loadSeen(store, key) {
  if (!store) return new Set();
  try { return parseSeen(store.getItem(key)); } catch (e) { return new Set(); }
}

export function saveSeen(store, key, seen) {
  if (!store) return;
  try { store.setItem(key, JSON.stringify([...seen])); } catch (e) { /* storage blocked or full: the badge returns next visit */ }
}
