# Gravity well tool (#145)

A new Barrel Blast tool in the **Powers** group: the **Gravity well** (DE:
**Schwerkraft-Anomalie**). A click sets a glowing violet vortex a little above the aim point; for
a few seconds it draws everything nearby toward its centre, pieces lift off and clump in the air,
then the well fades and drops them. Like Magneto's gather, but for every material, without
holding a button, and with a release at the end.

Generic sci-fi name and an original look (a dark core with two tilted light rings and a spiral
of particles, no franchise names). Words per `docs/glossary.md`: tool, piece, throw, tries.

## Decisions (made with the user, 2026-12-03)

- **Id `gravity`**, button after Spyglass at the end of the Powers group (after `beamer` /
  `tractor` if #143 / #144 are merged first), `weapon.gravity` = Gravity well /
  Schwerkraft-Anomalie, key **`.`** (free; `W` is taken by Jenga pull, #140). `WEAPONS_ADDED.gravity` in `ui/whats-new.js`.
- **One click, one well, one try** (like the Disruptor): the click (release) casts the aim ray;
  the centre is the hit point on a piece or the ground point, raised by `WELL.lift` 1.2 base
  units × `TSCALE`, so the pieces gather in the air and fall when it ends. Holding fills the
  power bar, the power is ignored. Several wells may run at once (each click adds one, like the
  hurricanes).
- **Duration** `WELL.duration` 3.5 s: ramp in over `WELL.rampIn` 0.4 s, full pull, ramp out
  over the last `WELL.rampOut` 0.6 s, then the well is removed and everything falls.
- **Field** (`weapons/gravity-well.js`, per frame, `phys.applyForce` with mass, so every body
  gets the same acceleration): radius `WELL.radius` 5 base × `TSCALE` (10 m on the big objects,
  5 m on the barrels); acceleration toward the centre `a(d) = WELL.accel · (1 − d/R) · ramp`,
  `WELL.accel` 28 m/s² (so even at half the radius the pull beats gravity and pieces lift); inside
  `WELL.inner` 0.5 base × `TSCALE` the pull fades to 0 so the clump does not jitter; velocity
  damping ×`WELL.damping` 0.9 per frame for every body in reach (like Magneto), so the pieces
  clump instead of orbiting. Applies to every dynamic body (`phys.bodies()`, mass > 0): pieces
  of any material, boards, shards, projectiles, like the hurricane.
- **Vases:** the well never shatters a vase itself (not in `BREAK.tools`); vases that knock
  together in the clump or fall at the end shatter by the speed rule.
- **Bridges:** deck segments are pulled; the hangers snap by the existing
  `hangerSnaps(jointForce)` rule. Jenga: works in 🎯 Throw mode; the tower falling ends the
  round.
- **Random mode: included** (one click brings an object down).
- `buildTargets()` and `reset()` remove running wells, like the hurricanes.

## Look and sound

- Group per well at the centre: a **core** sphere (`SphereGeometry 0.3·S`, `MeshBasicMaterial`
  black) inside a **rim** sphere (`0.36·S`, `#8a5cff`, additive, `BackSide`, opacity 0.5·ramp);
  two **rings** (`TorusGeometry` radii 1.2·S and 1.8·S, tube 0.04·S, `#c9b8ff`, additive,
  opacity 0.6·ramp) tilted 0.5 rad apart and spinning at 1.6 and −1.1 rad/s; a **spiral** of
  `WELL.particles` 200 points (`PointsMaterial` `#c9b8ff`, size 0.1·S, additive) that start at
  0.8·R, spiral inward (`spiralStep`: radius × 0.985 per frame, angle + 3 rad/s, height eases to
  0) and respawn at the rim when they reach the core; a violet `PointLight` (intensity 8·ramp,
  range 2·R). All geometry and materials are disposed when the well ends.
- Sound: `playGravityDrone(duration)`: a sine falling 110 → 38 Hz over the duration with a
  band-passed noise swell (like `playWind`, descending), gain following the ramps.

## Pure module `weapons/gravity-well.js`

```
WELL = { radius: 5, lift: 1.2, inner: 0.5, accel: 28, duration: 3.5, rampIn: 0.4, rampOut: 0.6, damping: 0.9, particles: 200 }
wellRamp(age)                          0 → 1 over rampIn, 1, 1 → 0 over the last rampOut, 0 after duration
wellDone(age)                          age ≥ duration
wellPull(centre, pos, mass, S, ramp)   { x, y, z } force or null outside radius·S; 0 inside inner·S
spiralStep(p, dt, S)                   { r, a, y } → next; r < 0.3·S respawns at 0.8·R with a new angle
spawnParticle(rng, S)                  { r, a, y }
```

No THREE, no DOM; `node --test test/gravity-well.test.mjs`.

## Game

- `index.html`: button, `w` key, `shootBall` branch `if (type === 'gravity') { spawnGravityWell(); shots++; updateHud(); return; }`,
  `spawnGravityWell()` (aim point like `disruptorBlast`, builds the group, pushes to `wells[]`,
  plays the drone), `updateWells(dt, now)` in `animate()` next to the hurricane loop (ramp, pull
  and damping over `phys.bodies()`, rings, spiral, light, removal), `clearWells()` from
  `buildTargets()` and `reset()`; `?dev=1` `__bsBridge.stats()` reports `wells`.
- `ui/weapon-visibility.js` `powers` gets `'gravity'`; `ui/strings.js` `weapon.gravity`,
  `help.tx.gravity`; `ui/help.js` a row in *Special tools* of both modes (desk: `.` literal;
  touch: the gesture `help.in.tapSpot`); `ui/whats-new.js` `WEAPONS_ADDED.gravity`.
- README key list, Powers line, harness list; CHANGELOG `[Unreleased] / Added`.

## Testing

- `node --test`: ramp at the boundaries, done, pull direction and falloff, null outside, zero
  inside, scales with mass, spiral shrinks and respawns, `WEAPON_GROUPS` drift, whats-new, help,
  glossary, strings.
- `test/harness/gravity-well.html` (real backend, title `GRAVITY PASS`/`FAIL`): eight 1 kg boxes
  on a ring 3 m from the centre on the ground, the game's `updateWells` bodies only (S = 2):
  **gather** (after 2 s every box is within 2 m of the raised centre, so lifted and drawn in),
  **release** (2 s after `duration` every box is back on the ground, y < 0.6), **reach** (a box at
  1.2·R·S stays put, moved < 0.05), **reset** (body count after clear and rebuild).
- Screenshot gate: 1280×720 on Domino with the clump in the air at ≈ 2 s, and one right after the
  release with tiles falling; headless Chromium needs the `performance.now` slowdown init script
  from the vases plan.

## Frame-rate cost

Per well per frame: one pass over `phys.bodies()` with a distance check (the hurricane already
does this for 6 s), 200 particle positions written to one `Float32Array`, four mesh transforms,
one light. Measured against the hurricane in the game check; noted in the PR.

## Consequences

- #142 (pair fit): the Gravity well needs a strength class once fit data exists; it is strong on
  flat and light objects (domino, cones, vases, cards) and on bridges.
- Shares `index.html` regions with #143 and #144 (Powers buttons, key handler, `shootBall`,
  `animate`, reset): implement the three sequentially.

## Out of scope

- A repelling mode, a held or steerable well, a well that follows the cursor, pulling the camera,
  different strength per material.
