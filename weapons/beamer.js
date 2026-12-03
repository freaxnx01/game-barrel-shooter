// Beamer (#143): the clicked piece dissolves into sparks, hops above the object and re-forms,
// then falls. Pure timeline and landing rule; base units, index.html multiplies by TSCALE (S).
// Spec: docs/superpowers/specs/2026-12-03-issue-143-beamer-design.md
export const BEAMER = Object.freeze({
  dissolve: 0.35,   // s: mesh shrinks, sparks rise, the body no longer collides
  reform: 0.35,     // s: mesh grows at the landing point, sparks sink into it
  lift: 2.5,        // base units above the old spot
  clearance: 0.75,  // base units above the highest standing piece, at least
  jitter: 0.15,     // base units, x and z
  sparks: 48,
  sparkRise: 1.5,   // base units the sparks travel
  spin: 2,          // rad/s, random spin given at the drop
});

export function beamPhase(age) {
  if (age < BEAMER.dissolve) return 'dissolve';
  if (age < BEAMER.dissolve + BEAMER.reform) return 'reform';
  return 'done';
}

// 1 → 0 across the dissolve, 0 → 1 across the re-form, 1 after
export function beamScale(age) {
  const phase = beamPhase(age);
  if (phase === 'dissolve') return 1 - age / BEAMER.dissolve;
  if (phase === 'reform') return (age - BEAMER.dissolve) / BEAMER.reform;
  return 1;
}

// straight above the old spot, but above the object's top; rng() in [0, 1)
export function landingPoint(home, topY, S, rng) {
  const j = BEAMER.jitter * S;
  return {
    x: home.x + (rng() * 2 - 1) * j,
    y: Math.max(home.y + BEAMER.lift * S, topY + BEAMER.clearance * S),
    z: home.z + (rng() * 2 - 1) * j,
  };
}

// 1 at the start of each half, 0 at its end
export function sparkAlpha(age) {
  const phase = beamPhase(age);
  if (phase === 'dissolve') return 1 - age / BEAMER.dissolve;
  if (phase === 'reform') return 1 - (age - BEAMER.dissolve) / BEAMER.reform;
  return 0;
}
