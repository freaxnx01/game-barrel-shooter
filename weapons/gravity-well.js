// Gravity well (#145): a vortex above the aim point that pulls every body in reach toward its
// centre for a few seconds, then lets go. Lengths in base units (S = TSCALE in index.html),
// accel in m/s² of the world. Pure: no THREE, no DOM.
// Spec: docs/superpowers/specs/2026-12-03-issue-145-gravity-well-design.md
export const WELL = Object.freeze({
  radius: 5,      // base units of reach
  lift: 1.2,      // base units the centre sits above the aim point
  inner: 0.5,     // base units: no pull inside, the clump rests
  accel: 28,      // m/s² at the centre edge, falling linearly to 0 at the radius
  duration: 3.5,  // s
  rampIn: 0.4,    // s
  rampOut: 0.6,   // s, the last part of the duration
  damping: 0.9,   // velocity factor per frame for bodies in reach
  particles: 200,
});

export function wellRamp(age) {
  if (age <= 0 || age >= WELL.duration) return 0;
  if (age < WELL.rampIn) return age / WELL.rampIn;
  const left = WELL.duration - age;
  return left < WELL.rampOut ? left / WELL.rampOut : 1;
}

export function wellDone(age) { return age >= WELL.duration; }

// force on a body of `mass` at `pos`: null when out of reach, zero in the dead zone
export function wellPull(centre, pos, mass, S, ramp) {
  const dx = centre.x - pos.x, dy = centre.y - pos.y, dz = centre.z - pos.z;
  const d = Math.hypot(dx, dy, dz), R = WELL.radius * S;
  if (d > R) return null;
  if (d < WELL.inner * S || d < 1e-6) return { x: 0, y: 0, z: 0 };
  const a = WELL.accel * (1 - d / R) * ramp * mass / d;
  return { x: dx * a, y: dy * a, z: dz * a };
}

// particles spiral in: { r, a, y } around the centre (y relative). With `out` the result is
// written into it (it may be `p` itself), so the game loop allocates nothing per frame.
export function spawnParticle(rng, S, out = {}) {
  out.r = 0.8 * WELL.radius * S; out.a = rng() * 2 * Math.PI; out.y = (rng() * 2 - 1) * S;
  return out;
}
export function spiralStep(p, dt, S, rng, out = {}) {
  if (p.r < 0.3 * S) return spawnParticle(rng, S, out);
  const r = p.r * 0.985, a = p.a + 3 * dt, y = p.y * (1 - 2 * dt);
  out.r = r; out.a = a; out.y = y;
  return out;
}
