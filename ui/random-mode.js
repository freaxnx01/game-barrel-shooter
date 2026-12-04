// Random mode (#115): the game picks a random target and a random weapon; when the target counts
// as destroyed (90 % of the pieces down (#135), on Jenga the tower fallen or every block pulled) and the
// collapse has settled, the next random pair comes. #136: only one side may be random ('tool' keeps the
// target, 'object' keeps the weapon). #137: the target pool can be cut to the new targets.
// The random side never repeats twice in a row. Pure rules, no DOM, no THREE; index.html
// reads the pools from the buttons and passes Math.random as rng.
// Spec: docs/superpowers/specs/2026-12-02-issue-115-random-mode-design.md
import { isNew } from './whats-new.js';

export const RANDOM = {
  threshold: 0.9,    // share of the pieces down that counts as destroyed
  bannerMs: 1800,    // "Destroyed!" shows this long, then the next pair is set up
  pairMs: 1500,      // the "🎲 Target · Weapon" line
  // weapons that cannot knock a target down by being fired: paintball only paints, magneto needs
  // the button held, harpoon and heavy net need reeling in, the tractor beam needs the button held (#144)
  excludedWeapons: ['paintball', 'magneto', 'harpoon', 'net', 'tractor'],
};

// one item of the pool other than last (the pool's only item if it has just one)
export function pickOther(pool, last, rng) {
  if (!pool.length) throw new Error('random mode: empty pool');
  const options = pool.length > 1 ? pool.filter((item) => item !== last) : pool;
  return options[Math.floor(rng() * options.length)];
}

// the visible weapons without the excluded ones, in button order; only excluded ones visible → those
export function weaponPool(weapons, visible = weapons) {
  const shown = weapons.filter((w) => visible.includes(w));
  const playable = shown.filter((w) => !RANDOM.excludedWeapons.includes(w));
  return playable.length ? playable : shown;
}

// which side is random: both, only the tool (the object stays), only the object (the tool stays)
export const VARIES = Object.freeze(['both', 'tool', 'object']);

// the fixed side is last's (the current selection); the random side uses rng, target before weapon.
// #142: fits(target, weapon) keeps only pairs that fit; it wins over "no repeat" (one fitting tool
// may come again), and the whole pool is used only when nothing fits
const ALL_FIT = () => true;
const orAll = (some, all) => (some.length ? some : all);
export function nextPair({ targets, weapons, last, rng, vary = 'both', fits = ALL_FIT }) {
  if (!VARIES.includes(vary)) throw new Error('random mode: unknown vary ' + vary);
  let target = last?.target;
  if (vary === 'object') {
    target = pickOther(orAll(targets.filter((t) => fits(t, last.weapon)), targets), last.target, rng);
  } else if (vary === 'both') {
    const fitting = targets.filter((t) => weapons.some((w) => fits(t, w)));
    const fresh = fitting.filter((t) => weapons.some((w) => w !== last?.weapon && fits(t, w)));
    target = pickOther(orAll(fresh, orAll(fitting, targets)), last?.target, rng);
  }
  const weapon = vary === 'object' ? last.weapon : pickOther(orAll(weapons.filter((w) => fits(target, w)), weapons), last?.weapon, rng);
  return { target, weapon };
}

// side: 'target' | 'weapon'. Picking the random side by hand ends the mode; picking the fixed side
// only changes what stays fixed
export function manualPickEnds(vary, side) {
  if (vary === 'tool') return side === 'weapon';
  if (vary === 'object') return side === 'target';
  return true;
}

// #137: New objects only = the 30-day window of the NEW badge, whether tried or not (an empty seen set)
const NONE_SEEN = new Set();
const recent = (ids, today, added) => ids.filter((id) => isNew(added, id, today, NONE_SEEN));
export function hasNewObjects(targets, { today, added }) {
  return recent(targets, today, added).length > 0;
}
// no new target at all: the whole pool (the menu disables the switch then)
export function objectPool(targets, { newOnly, today, added }) {
  if (!newOnly) return targets;
  const fresh = recent(targets, today, added);
  return fresh.length ? fresh : targets;
}
export const NEW_ONLY_KEY = 'barrel-blast-random-new-only';
export function loadNewOnly(store) {
  if (!store) return false;
  try { return store.getItem(NEW_ONLY_KEY) === '1'; } catch (e) { return false; }
}
export function saveNewOnly(store, on) {
  if (!store) return;
  try { store.setItem(NEW_ONLY_KEY, on ? '1' : '0'); } catch (e) { /* storage blocked: the switch resets next visit */ }
}

// #135: after the threshold the collapse settles first: no piece newly down and every standing piece
// slower than restSpeed (m/s) for quietMs; capMs ends the wait anyway (a swinging cable never stops)
export const SETTLE = Object.freeze({ quietMs: 1000, restSpeed: 0.3, capMs: 6000 });
// the fastest standing piece: pieces already down (Jenga: pulled) may roll on, asleep ones are still,
// ones below y = -5 fell off the world; pieces: [{ down, asleep, y, speed }]
export function standingMaxSpeed(pieces) {
  let max = 0;
  for (const p of pieces) if (!p.down && !p.asleep && p.y >= -5) max = Math.max(max, p.speed);
  return max;
}
export function settleDone({ quietMs, waitedMs }) {
  return quietMs >= SETTLE.quietMs || waitedMs >= SETTLE.capMs;
}
export function startSettle(now, down) {
  return { startedAt: now, quietSince: now, down, done: false };
}
// one frame: down = pieces down now, maxSpeed = standingMaxSpeed() of the pieces
export function settleStep(state, { now, down, maxSpeed }) {
  const moving = down !== state.down || maxSpeed >= SETTLE.restSpeed;
  const quietSince = moving ? now : state.quietSince;
  return { ...state, down, quietSince, done: settleDone({ quietMs: now - quietSince, waitedMs: now - state.startedAt }) };
}

// pieces that must be down; the epsilon keeps 0.9 * 21 = 18.900000000000002 at 19 and 0.9 * 20 at 18
export function downNeeded(total) {
  return Math.ceil(RANDOM.threshold * total - 1e-9);
}

// Jenga counts pulled blocks as down, so there the round ends when the tower falls, or when every
// block is pulled (the tower can then no longer fall, and Auto-Play would wait forever)
export function isDestroyed({ mode, down, total, towerFell }) {
  if (mode === 'jenga') return Boolean(towerFell) || (total > 0 && down >= total);
  return total > 0 && down >= downNeeded(total);
}