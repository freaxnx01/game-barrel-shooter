// Duel rules (#122): combinations, turn end, result order, points, standings. Pure: no DOM, no THREE.
// Spec: docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md
import { nextPair, isDestroyed } from '../ui/random-mode.js';
import { fits as pairFits } from '../ui/pair-fit.js';

export const MATCH = Object.freeze({
  minPairs: 5, maxPairs: 10, defaultCount: 7,
  shotLimit: 15,        // 'shots': the turn ends here once the pieces had settleMs to fall
  timeLimitMs: 120000,  // both scorings
  settleMs: 3000, countdownMs: 3000,
  graceMs: 10000,       // online: how long the host waits past the limit for a missing result
});
export const SCORINGS = Object.freeze(['shots', 'clock']);

// [targetMode, weaponType]; 'bridges' turns playable once #116's targets exist. #142: every pair fits
// (test/pair-fit.test.mjs); the pairs that did not were given a fitting tool in the template's theme
export const TEMPLATES = Object.freeze([
  { id: 'warmup', pairs: [['barrels', 'basketball'], ['woodbarrels', 'medball'], ['cards', 'soccerball'], ['bowling', 'bowlingball'], ['cones', 'football'], ['tyres', 'bomb'], ['domino', 'cannonball']] },
  { id: 'stone', pairs: [['fortress', 'hurricane'], ['colosseum', 'dynamite'], ['pyramid', 'disruptor'], ['gate', 'wrecking'], ['towergate', 'timedcharge'], ['castlegate', 'bomb']] },
  { id: 'demolition', pairs: [['demolition', 'disruptor'], ['demolitionwide', 'gravity'], ['chimney', 'dynamite'], ['bricktower', 'wrecking'], ['brickbox', 'anchor'], ['cylinder', 'timedcharge']] },
  { id: 'frames', pairs: [['frametower', 'f16'], ['frameblock', 'crt'], ['framehigh', 'laser'], ['framehall', 'disruptor'], ['spiraltower', 'lightning'], ['eiffel', 'slingshot'], ['crosses', 'spear'], ['spiral', 'hurricane']] },
  { id: 'bridges', pairs: [['towerbridge', 'remotecharge'], ['goldengate', 'dynamite'], ['towerbridge', 'gravity'], ['goldengate', 'hurricane'], ['towerbridge', 'sniper']] },
]);

export function playableTemplates(targetIds) {
  const have = new Set(targetIds);
  return TEMPLATES.filter((tpl) => tpl.pairs.every(([target]) => have.has(target)));
}

export function clampCount(n) {
  if (!Number.isInteger(n)) return MATCH.defaultCount;
  return Math.min(MATCH.maxPairs, Math.max(MATCH.minPairs, n));
}

// source: a template id or 'random' (pairs follow #115: no target or weapon twice in a row).
// #142: random pairs only fit (ui/pair-fit.js); templates are checked by test/pair-fit.test.mjs
export function buildRound({ source, count, targets, weapons, rng, fits = pairFits }) {
  if (source === 'random') return randomPairs(clampCount(count), targets, weapons, rng, fits);
  const tpl = TEMPLATES.find((x) => x.id === source);
  if (!tpl) throw new Error('duel: unknown combinations ' + source);
  return tpl.pairs.map(([target, weapon]) => ({ target, weapon }));
}

function randomPairs(count, targets, weapons, rng, fits) {
  const pairs = [];
  let last;
  for (let i = 0; i < count; i++) { last = nextPair({ targets, weapons, last, rng, fits }); pairs.push(last); }
  return pairs;
}

export function playEnd({ scoring, mode, shots, down, total, towerFell, elapsedMs, sinceShotMs }) {
  if (isDestroyed({ mode, down, total, towerFell })) return { destroyed: true };
  if (elapsedMs >= MATCH.timeLimitMs) return { destroyed: false };
  if (scoring === 'shots' && shots >= MATCH.shotLimit && sinceShotMs >= MATCH.settleMs) return { destroyed: false };
  return null;
}

// #135: the turn ends after the collapse settled; pieces that fell meanwhile count, so a turn that ran
// out of tries or time can still end destroyed
export function settledDestroyed({ destroyed, mode, down, total, towerFell }) {
  return destroyed || isDestroyed({ mode, down, total, towerFell });
}

const share = (r) => (r.total > 0 ? r.down / r.total : 0);

// < 0: a is better, > 0: b is better, 0: draw. Both not destroyed: only the share down counts (same share = draw)
export function compareResults(scoring, a, b) {
  if (a.destroyed !== b.destroyed) return a.destroyed ? -1 : 1;
  if (!a.destroyed) return share(b) - share(a);
  if (scoring === 'shots' && a.shots !== b.shots) return a.shots - b.shots;
  return a.ms - b.ms;
}

export function combinationWinner(scoring, [a, b]) {
  const c = compareResults(scoring, a, b);
  if (c === 0) return null;
  return c < 0 ? 0 : 1;
}

export function createDuel({ scoring, pairs }) {
  return { scoring, pairs, results: pairs.map(() => [null, null]) };
}

// a second result for the same slot, or a bad k / player, changes nothing
export function recordResult(duel, k, player, result) {
  if (!duel.results[k] || (player !== 0 && player !== 1) || duel.results[k][player]) return duel;
  const results = duel.results.map((row, i) => (i === k ? row.map((r, p) => (p === player ? { ...result } : r)) : row));
  return { ...duel, results };
}

export function bothDone(duel, k) {
  return Boolean(duel.results[k]?.every(Boolean));
}

export function nextStep(duel, k) {
  if (!bothDone(duel, k)) return null;
  return k + 1 < duel.pairs.length ? { go: k + 1 } : { final: true };
}
// online (#154): the board of pair k waits for both players; marks[p] = player p pressed Next there
export function boardStep(duel, k, marks) {
  return marks[0] && marks[1] ? nextStep(duel, k) : null;
}

// online: the host gives up waiting for a result this long after `go`
export function overdue(startedAt, now) { return now - startedAt > MATCH.timeLimitMs + MATCH.settleMs + MATCH.graceMs; }
// online: the result that stands in for one that never came
export function fallbackResult(last) {
  return { destroyed: false, shots: last?.shots ?? 0, down: last?.down ?? 0, total: last?.total ?? 1, ms: MATCH.timeLimitMs };
}
// online: a result as it goes over the wire (whole ms, tries capped at the codec's 999); both devices record this one
export function wireResult({ destroyed, shots, ms, down, total }) {
  return { destroyed, shots: Math.min(shots, 999), ms: Math.round(ms), down, total };
}

export function standings(duel) {
  const points = [0, 0], shots = [0, 0], ms = [0, 0];
  for (const row of duel.results) {
    if (!row.every(Boolean)) continue;
    const w = combinationWinner(duel.scoring, row);
    if (w !== null) points[w]++;
    row.forEach((r, p) => { shots[p] += r.shots; ms[p] += r.ms; });
  }
  return { points, shots, ms, winner: overallWinner(duel.scoring, points, shots, ms) };
}

function overallWinner(scoring, points, shots, ms) {
  if (points[0] !== points[1]) return points[0] > points[1] ? 0 : 1;
  if (scoring === 'shots' && shots[0] !== shots[1]) return shots[0] < shots[1] ? 0 : 1;
  if (ms[0] !== ms[1]) return ms[0] < ms[1] ? 0 : 1;
  return null;
}

export const starterOf = (k) => k % 2;   // local mode: who plays combination k first (0 = player 1)

// one decimal in the OS region's format (regional format is decoupled from the UI language)
export function formatSeconds(ms, locale) {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(ms / 1000);
}

// #166: the overlay over the play area. Local: "your turn" with Go; online: "You are done" while the
// other player still plays; a countdown in both. Nothing of it while the board is open: the board
// shows the same result and would cover the notice half.
export function turnOverlay({ online, phase, count }) {
  const waiting = phase === 'turn' && !online;   // online, `go` starts the countdown: no Go button
  const done = online && phase === 'wait';
  return { shown: waiting || done || Boolean(count), text: waiting ? 'turn' : done ? 'done' : null, go: waiting, count: Boolean(count) };
}
