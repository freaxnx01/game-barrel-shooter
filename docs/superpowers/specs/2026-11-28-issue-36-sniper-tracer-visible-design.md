# Sniper tracer visible from the player's view (#36)

## Goal

The sniper tracer (#30) is seen from the side instead of end-on, and a short spark marks where
it hits. The round still flies dead straight and lands where the crosshair (scope centre, #91)
points.

## Decisions (user, 2026-11-28)

- **Muzzle low-right + impact spark.** Rejected: offset only; offset plus muzzle flash; impact
  flash only.

## Design

### Muzzle and flight line

- The round starts at `launcherPoint()` (camera space `(0.6, −0.55, −1.4)`, the harpoon/net rope
  start, low-right in view) instead of `camera + 1.2 × dir`.
- It flies dead straight from there to the **aim point**, the point the crosshair ray hits:
  - Ray: from `camera.position` along the `dir` passed to `shootBall` (the mouse ray for a
    shot, the barrel direction for autoplay).
  - Aim point: the first hit of that ray on a target piece (`barrels` meshes, recursive);
    else, if the ray points down, where it meets the ground plane y = 0 within
    `SNIPER.cullDistance`; else the point `SNIPER.cullDistance` along the ray.
  - Launch direction: unit vector muzzle → aim point. Speed, gravity-free flight, the 150 m
    cull and the first-contact gravity stay as they are (#30).
- So the streak crosses the view from low-right and converges on the crosshair: visible from
  the side over most of its flight, and on target at the aim point. `rec.muzzle` is the new
  start, so the range check and streak length work unchanged.

### Impact spark

- On the round's first contact (the existing `type === 'sniper' && !rec.hit` branch of
  `onCollide`), `sniperSpark(p)` adds a small spark at the round's position: a pale-yellow
  flash sphere of radius 0.12 and 14 orange points flung 3–6 m/s. It reuses the `explosions`
  list, so the existing loop grows, fades and removes it (flash gone after about 0.4 s,
  points after 1 s). No camera shake, no sound, no force.

## Pure helpers (`weapons/sniper.js`)

- `sniperAimPoint(origin, dir, hitPoint)` → `{x, y, z}` as above (`hitPoint` null if no hit).
- `sniperLaunchDir(muzzle, aim)` → unit vector; falls back to `{0, 0, −1}` if the two coincide.

## Testing

`test/sniper.test.mjs`: aim point with a hit, on the ground, level ray (cull distance),
ground point past the cull distance; launch direction is unit length and points at the aim;
degenerate case. Visual check: a before/after screenshot of a shot in flight (screenshot gate).

## Consequences

- Very close targets (a few metres) are hit at a steeper angle from low-right.
- A ray that misses all pieces but passes over a platform aims at the ground behind it; the
  round meets the platform a few centimetres off the crosshair.
