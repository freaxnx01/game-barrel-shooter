// Wave (#152): a faked water wall that rolls through the object centre along `dir`, breaks just past
// it and runs out flat. Lengths in base units (S = TSCALE in index.html), forces in N of the world.
// Pure: no THREE, no DOM. Spec: docs/superpowers/specs/2026-12-04-issue-152-wave-design.md
export const WAVE = Object.freeze({
  start: 16,       // base units behind the centre where the wall appears
  speed: 7,        // base units/s
  breakAt: 1,      // base units past the centre where it breaks
  runOut: 1.6,     // s: after the break the height sinks to 0
  heightMin: 2.5, heightMax: 5,   // base units at charge 0 / 1
  face: 2, body: 6, tail: 6,      // base units: rise to the crest, full height, sink to 0 behind
  draft: 1,        // base units under the surface = fully submerged
  drag: 6,         // 1/s toward the water speed per unit submersion
  buoyancy: 1.5,   // × g upward per unit submersion
  damping: 0.96,   // vertical velocity factor per frame while submerged
  foam: 240,
});
export const WET = Object.freeze({ duration: 4, roughness: 0.12 });

export function waveHeight(power) { return WAVE.heightMin + power * (WAVE.heightMax - WAVE.heightMin); }
export function breakTime() { return (WAVE.start + WAVE.breakAt) / WAVE.speed; }

// phase, the front's distance from the centre along dir, and the height factor
export function waveState(age) {
  const front = WAVE.speed * age - WAVE.start;
  const past = age - breakTime();
  if (past < 0) return { phase: 'roll', front, factor: 1 };
  if (past < WAVE.runOut) return { phase: 'out', front, factor: 1 - past / WAVE.runOut };
  return { phase: 'done', front, factor: 0 };
}

const smooth = (t) => t * t * (3 - 2 * t);
// water height u base units behind the front (u < 0 = ahead of it)
export function waveProfile(u, height) {
  if (u <= 0) return 0;
  if (u < WAVE.face) return height * smooth(u / WAVE.face);
  const back = u - WAVE.face - WAVE.body;
  if (back <= 0) return height;
  return back < WAVE.tail ? height * (1 - back / WAVE.tail) : 0;
}

export function submersion(y, water, S) {
  return Math.max(0, Math.min(1, (water - y) / (WAVE.draft * S)));
}

// u for a world point: how far behind the front it lies, in base units
function behind(pos, w, S) {
  const along = ((pos.x - w.centre.x) * w.dir.x + (pos.z - w.centre.z) * w.dir.z) / S;
  return w.front - along;
}

// force on a body: null when dry
export function wavePush(pos, vel, mass, w, S) {
  const water = waveProfile(behind(pos, w, S), w.height) * w.factor * S;
  const sub = submersion(pos.y, water, S);
  if (sub <= 0) return null;
  const speed = WAVE.speed * S * w.factor;
  const k = mass * WAVE.drag * sub;
  return {
    x: k * (w.dir.x * speed - vel.x),
    y: mass * 9.82 * WAVE.buoyancy * sub,
    z: k * (w.dir.z * speed - vel.z),
  };
}

// foam: { x across the crest, u behind the front, y } in base units; the crest is at u = 0, height h
export function foamSpawn(rng, w, S) {
  const h = w.phase === 'roll' ? w.height : 0;   // after the break the foam starts on the ground at the front
  return { x: (rng() * 2 - 1) * w.halfWidth, u: 0, y: h * w.factor };
}
export function foamStep(p, dt, w, S, rng) {
  if (p.y < 0) return foamSpawn(rng, w, S);
  return { x: p.x, u: p.u + WAVE.speed * 0.6 * dt, y: p.y - (2 + 4 * p.u) * dt };
}

export function wetRoughness(orig, age) {
  const wet = Math.min(orig, WET.roughness);
  const t = Math.max(0, Math.min(1, age / WET.duration));
  return wet + (orig - wet) * t;
}
