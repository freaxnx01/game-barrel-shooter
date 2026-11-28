// Sniper tracer round: tuning and pure helpers. No engine, no DOM.
// Numbers measured in docs/superpowers/specs/2026-11-13-sniper-bullet-design.md:
// mass 1.2 at 160-240 m/s matches the old 6 kg round (42-60 m/s) on a barrel in the stack, where the barrels behind take part of the impulse.

export const SNIPER = { mass: 1.2, radius: 0.1, speedBase: 160, speedPower: 80, cullDistance: 150, streakLength: 3 };

export function sniperSpeed(power) {
  const p = Math.min(Math.max(power, 0), 1);
  return SNIPER.speedBase + p * SNIPER.speedPower;
}

export function isOutOfRange(start, pos) {
  return Math.hypot(pos.x - start.x, pos.y - start.y, pos.z - start.z) >= SNIPER.cullDistance;
}

export function streakLength(flown) {
  return Math.min(SNIPER.streakLength, Math.max(flown, 0));
}

// The tracer starts low-right in view and flies dead straight to the aim point, so its streak is
// seen from the side (#36). Aim point: the crosshair ray's hit on a piece, else where it meets the
// ground (y = 0) within the cull distance, else the cull distance along the ray.
export function sniperAimPoint(origin, dir, hitPoint) {
  if (hitPoint) return { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z };
  let t = SNIPER.cullDistance;
  if (dir.y < 0) t = Math.min(t, -origin.y / dir.y);
  return { x: origin.x + dir.x * t, y: origin.y + dir.y * t, z: origin.z + dir.z * t };
}

export function sniperLaunchDir(muzzle, aim) {
  const dx = aim.x - muzzle.x, dy = aim.y - muzzle.y, dz = aim.z - muzzle.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-9) return { x: 0, y: 0, z: -1 };
  return { x: dx / len, y: dy / len, z: dz / len };
}
