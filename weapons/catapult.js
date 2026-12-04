// Catapult (#164): the rock lands where you aim; the power sets how high the arc goes, not how far.
// A real parabola under the world's gravity: only the launch velocity is solved. Lengths in base
// units × S (TSCALE). Pure: no THREE, no DOM.
// Spec: docs/superpowers/specs/2026-12-04-issue-164-catapult-aimed-design.md
export const CATAPULT = Object.freeze({
  liftMin: 1.5,    // apex above the higher of launch point and target at power 0 (base units)
  liftMax: 8,      // … at power 1
  maxRange: 60,    // base units of horizontal distance; farther aims land here on the ground
  g: 9.82,         // physics/backend-crashcat.js gravity
});

export function catapultLift(power, S) {
  return S * (CATAPULT.liftMin + power * (CATAPULT.liftMax - CATAPULT.liftMin));
}

// the hit on a piece; else where the ray meets the ground; never farther than maxRange · S
export function catapultTarget(origin, dir, hitPoint, S) {
  const max = CATAPULT.maxRange * S;
  const hx = dir.x, hz = dir.z, hl = Math.hypot(hx, hz) || 1;
  const atMax = { x: origin.x + (hx / hl) * max, y: 0, z: origin.z + (hz / hl) * max };
  let p = hitPoint ? { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z } : null;
  if (!p) {
    if (dir.y >= 0) return atMax;
    const t = -origin.y / dir.y;
    p = { x: origin.x + dir.x * t, y: 0, z: origin.z + dir.z * t };
  }
  return Math.hypot(p.x - origin.x, p.z - origin.z) > max ? atMax : p;
}

export function catapultLaunch(start, target, power, S) {
  const g = CATAPULT.g;
  const apexY = Math.max(start.y, target.y) + catapultLift(power, S);
  const vy = Math.sqrt(2 * g * (apexY - start.y));
  const time = vy / g + Math.sqrt((2 * (apexY - target.y)) / g);
  return { velocity: { x: (target.x - start.x) / time, y: vy, z: (target.z - start.z) / time }, time, apexY };
}
