// Tractor beam (#144): a spring from the piece to the beam end (a point on the aim ray), with
// gravity compensation and an absolute force cap, so light pieces float to the end and heavy
// ones are only dragged. World units (m, kg, N). Pure: no THREE, no DOM.
// Spec: docs/superpowers/specs/2026-12-03-issue-144-tractor-beam-design.md
export const TRACTOR = Object.freeze({
  stiffness: 30,   // 1/s²: force per metre of offset per kg
  maxForce: 600,   // N: ≈ 60 kg is the most the beam lifts
  damping: 0.85,   // velocity factor per frame while held
  reelSpeed: 4,    // m/s the grab distance shortens while Space / Pull is held
  minDist: 2.5,    // m from the camera, the nearest the piece comes
  maxDist: 40,
  g: 9.82,
});

export function grabDistance(origin, hit) {
  const d = Math.hypot(hit.x - origin.x, hit.y - origin.y, hit.z - origin.z);
  return Math.min(Math.max(d, TRACTOR.minDist), TRACTOR.maxDist);
}

export function beamEnd(origin, dir, dist) {
  return { x: origin.x + dir.x * dist, y: origin.y + dir.y * dist, z: origin.z + dir.z * dist };
}

export function reelDistance(dist, dt, reeling) {
  if (!reeling) return dist;
  return Math.max(dist - TRACTOR.reelSpeed * dt, TRACTOR.minDist);
}

// spring toward the end plus the piece's weight, capped; strain says how much of the cap it needs
export function tractorForce(end, pos, mass) {
  const k = TRACTOR.stiffness * mass;
  let x = (end.x - pos.x) * k, y = (end.y - pos.y) * k + TRACTOR.g * mass, z = (end.z - pos.z) * k;
  const needed = Math.hypot(x, y, z), strain = needed / TRACTOR.maxForce;
  if (strain > 1) { x /= strain; y /= strain; z /= strain; }
  return { x, y, z, strain };
}

export function beamOpacity(strain, t) {
  return 0.35 * (1 - 0.5 * Math.min(strain, 1)) + 0.08 * Math.sin(2 * Math.PI * 6 * t);
}
