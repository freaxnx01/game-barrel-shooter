// Suggested player names for the same-device contest (#148). Pure rules, no DOM: index.html reads the
// two fields and the pool, calls these with Math.random and writes the result back.
// A field counts as "mine to change" while it is empty or still holds the suggestion made for it.
import { funnyName } from '../net/netnames.js';

const norm = (s) => String(s).trim().toLowerCase();
const without = (pool, taken) => {
  const free = pool.filter((n) => !taken.some((t) => norm(t) === norm(n)));
  return free.length ? free : pool;
};

// rollName(pool, avoid, rng) — a pool name that is none of `avoid` (the old name, the other field), when the pool has one
export const rollName = (pool, avoid, rng = Math.random) => funnyName(without(pool, avoid), rng);

// suggestPair(pool, rng) — two different pool names
export function suggestPair(pool, rng = Math.random) {
  const first = funnyName(pool, rng);
  return [first, rollName(pool, [first], rng)];
}

const isMine = (value, sug) => norm(value) === '' || (sug !== '' && value === sug);

// suggest(values, sug, pool, rng, replaceable) — fills every field `replaceable` says is open; the typed ones stay
function suggest(values, sug, pool, rng, replaceable) {
  const open = values.map((v, i) => replaceable(v, sug[i]));
  const out = [...values], now = [...sug];
  const give = (i, name) => { out[i] = name; now[i] = name; };
  if (open[0] && open[1]) suggestPair(pool, rng).forEach((n, i) => give(i, n));
  else if (open[0]) give(0, rollName(pool, [values[1]], rng));
  else if (open[1]) give(1, rollName(pool, [values[0]], rng));
  // a field that stopped being a suggestion no longer remembers one
  values.forEach((_, i) => { if (!open[i]) now[i] = isMine(values[i], sug[i]) ? now[i] : ''; });
  return { values: out, sug: now };
}

// fillEmpty — on opening the form: only empty fields get a name, an earlier suggestion stays
export const fillEmpty = (values, sug, pool, rng = Math.random) =>
  suggest(values, sug, pool, rng, (v) => norm(v) === '');

// resuggest — on a language switch: empty fields and unchanged suggestions get a name from the new pool
export const resuggest = (values, sug, pool, rng = Math.random) =>
  suggest(values, sug, pool, rng, isMine);
