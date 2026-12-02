// Random mode (#115): the game picks a random target and a random weapon; when the target counts
// as destroyed (80 % of the pieces down, on Jenga the tower fallen or every block pulled) the next random pair comes.
// The same target or weapon never comes twice in a row. Pure rules, no DOM, no THREE; index.html
// reads the pools from the buttons and passes Math.random as rng.
// Spec: docs/superpowers/specs/2026-12-02-issue-115-random-mode-design.md

export const RANDOM = {
  threshold: 0.8,    // share of the pieces down that counts as destroyed
  bannerMs: 1800,    // "Destroyed!" shows this long, then the next pair is set up
  pairMs: 1500,      // the "🎲 Target · Weapon" line
  // weapons that cannot knock a target down by being fired: paintball only paints, magneto needs
  // the button held, harpoon and heavy net need reeling in
  excludedWeapons: ['paintball', 'magneto', 'harpoon', 'net'],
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

export function nextPair({ targets, weapons, last, rng }) {
  const target = pickOther(targets, last?.target, rng);
  const weapon = pickOther(weapons, last?.weapon, rng);
  return { target, weapon };
}

// pieces that must be down; the epsilon keeps 0.8 * 35 = 28.000000000000004 at 28
export function downNeeded(total) {
  return Math.ceil(RANDOM.threshold * total - 1e-9);
}

// Jenga counts pulled blocks as down, so there the round ends when the tower falls, or when every
// block is pulled (the tower can then no longer fall, and Auto-Play would wait forever)
export function isDestroyed({ mode, down, total, towerFell }) {
  if (mode === 'jenga') return Boolean(towerFell) || (total > 0 && down >= total);
  return total > 0 && down >= downNeeded(total);
}