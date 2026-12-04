# Catapult lands where you aim (#164)

The pair-fit measurement of #142 found that the **Catapult fits no object**: `shootBall` lobs it along
the aim direction plus 0.65 up at 13 + 12 × power m/s, so at full power (the measurement's rule) the
rock flies about 60 m and lands far behind every object. A player has to aim low or throw soft to hit
anything, and the power bar works against the aim.

New behaviour: the Catapult **lands at the point you aim at** (the piece under the crosshair, else the
ground point). The power bar sets **how high the arc goes** (higher = steeper lob that falls almost
straight down), not how far. The launch velocity is solved from honest ballistics (the game's gravity,
no hidden forces), so the rock flies a real parabola through the chosen apex.

Words per `docs/glossary.md`: tool, piece, throw, tries.

## Decisions (made with the user, 2026-12-04)

- **The rock lands at the click point.** Aim point = the first piece the aim ray hits, else where the
  ray meets the ground (y = 0). The launch velocity is solved for that point.
- **Power = arc height, not range.** Power 0 = a flat lob just over the higher of launch point and
  target; power 1 = a high lob.
- **Physics stays honest:** gravity 9.82 m/s² (the crashcat world's value), a real parabola; the solver
  only picks the launch velocity.
- **Max range is sane:** a target farther than `CATAPULT.maxRange` (or an aim into the sky) lands at
  that range on the ground along the aim heading.
- **Re-measure the Catapult against all objects** with the fit runner and regenerate
  `ui/pair-fit-data.js` (done once for the whole PR, see the #163 plan, Task 3).
- **Help text:** change it only where it mentions range. No help row does (`ui/strings.js` 110–151:
  `help.tx.charge` is "Charge the power"), so the help panel stays; README and CHANGELOG change.
- One PR with #162 and #163, in the order 164, 162, 163.

## Arc model (`weapons/catapult.js`, pure)

```js
export const CATAPULT = Object.freeze({ liftMin: 1.5, liftMax: 8, maxRange: 60, g: 9.82 });
```

Lengths in base units; `index.html` passes `TSCALE` as `S` (1 on Barrels/Fortress, 2 on the big
objects). With start `s` (the rock's spawn point), target `t` and power `p` in 0..1:

```
apexY = max(s.y, t.y) + S · (liftMin + p · (liftMax − liftMin))
vy    = √(2 g (apexY − s.y))            tUp   = vy / g
tDown = √(2 (apexY − t.y) / g)          T     = tUp + tDown
vx    = (t.x − s.x) / T                 vz    = (t.z − s.z) / T
```

`catapultLaunch(start, target, power, S)` returns `{ velocity: {x, y, z}, time: T, apexY }`. Because
`apexY ≥ max(s.y, t.y)` both square roots are real, also for a target above the launch point.

Example (Barrels view, S = 1): start (0, 6.5, 9), target (0, 2, −6). Power 1: apex 14.5 m, vy 12.53,
T 2.87 s, vz −5.22 m/s. Power 0: apex 8.0 m, vy 5.43, T 1.66 s, vz −9.05 m/s. The rock (10 kg)
arrives at 13–16 m/s, mostly downward, instead of 25 m/s flat.

`catapultTarget(origin, dir, hitPoint, S)`: the hit point if there is one; else the ray's ground point
(`dir.y < 0`); else (ray at or above the horizon) the ground point `maxRange · S` along the aim heading.
Any point whose horizontal distance from `origin` exceeds `maxRange · S` is replaced by the ground
point at `maxRange · S` along the same heading. 60 m covers the Fortress back wall (≈ 40 m from the
camera) with room for the portrait push-back; 120 m at S = 2.

## Game wiring (`index.html`)

- `shootBall`, `type === 'catapult'`: raycast `catapultRay` from `camera.position` along `dir`
  against `barrels[].mesh` (the sniper pattern), `p = catapultTarget(camera.position, dir, hit?.point,
  TSCALE)`, `launch = catapultLaunch(start, p, power, TSCALE)`, `vdir` and `speed` from
  `launch.velocity`. Every caller passes a direction toward a point (click via `aimDir()`, autoplay
  toward the nearest piece, the fit hook toward its aim point), so all three land on that point.
- The catapult body gets `linearDamping: 0`: crashcat damps linear velocity by default (Jolt's 0.05),
  which would make a 3 s lob fall a few metres short.
- The rock record gets `rec.hit = true` on its first contact (next to the football line in the
  collide handler).
- Fit mode (`?dev=1&fit=1`): a catapult rock counts as **in flight until its first contact**
  (`rec.hit`), not until it lost 30 % of its launch speed: a lob slows down near its apex, so the old
  rule would end the try in mid-air. Other tools keep the 30 % rule.
- README launcher line: "catapult (lobs a rock that lands where you aim; the power sets how high it
  flies)". CHANGELOG `### Changed`.

## Testing

- `test/catapult.test.mjs` (node): the parabola passes through the target at `T` (1e-9); apex height;
  power 1 flies higher and longer than power 0; a target above the start still lands; the four
  `catapultTarget` cases (hit, ground, sky, beyond range).
- `test/pair-fit.test.mjs`: a text check that the fit hook keeps a catapult rock in flight until
  `hit`.
- `test/harness/catapult.html` (crashcat only, title `CATAPULT PASS/FAIL`): the game's rock (sphere
  r 0.4, 10 kg, `heavy`, `fast`, `linearDamping: 0`) launched with `catapultLaunch` at power 0, 0.5,
  1 to a ground point 15 m and 40 m away (S = 1) and 50 m away (S = 2): the first ground contact lies
  within 0.5 · S m of the target.
- **Re-measurement:** `python3 test/harness/pair-fit-run.py --tools catapult --redo --write-module`,
  run in `--max-minutes 4` slices (only the first slice with `--redo`). About 20–35 min with 3
  workers (a new tool took ≈ 20 min for 36 objects; a fitting tool gets more stage-2 runs, and a lob
  takes 2–4 s per try). Then `UNFIT_TOOLS` in `test/pair-fit.test.mjs` loses `catapult`.

## Consequences

- The Catapult stops being "power = distance"; a player who learned to throw soft now gets a flatter
  lob onto the same point. The power bar fill is unchanged.
- The rock now hits the top or the face of what is under the crosshair; it can no longer be dropped
  behind an object by over-powering.
- Random mode can draw the Catapult like any other tool once it fits an object; the "only when no
  other pair fits" fallback for it ends.
- `ui/pair-fit-data.js` changes in the catapult column (and in the fortress and pyramid rows from
  #162/#163); contest templates do not use the Catapult, so `TEMPLATES` stay.

## Assumptions

- **A1 [high]** Raycast along the passed `dir` instead of re-reading `mouseNDC`. Rejected: `aimPoint()`
  (reads `mouseNDC`), because autoplay and the fit hook call `shootBall(dir, 1)` without moving the
  mouse. Evidence: `index.html:4900` (autoplay), `index.html:5133` (fit hook), sniper pattern
  `index.html:2838-2841`.
- **A2 [med]** `liftMin` 1.5 / `liftMax` 8 base units. Rejected: a lift proportional to the distance
  (a fixed launch angle); the user asked for "higher = steeper", which a fixed lift gives directly.
  Evidence: camera height above the object is 3.7 m (Barrels, `orbit.phi` 0.24 at r 15.5,
  `index.html:4299`) to ≈ 8 m (Fortress r 34), so 1.5 m is a visible arc and 8 m a clear lob.
- **A3 [med]** crashcat applies a default linear damping when none is given, so the rock needs
  `linearDamping: 0`. Evidence: `physics/backend-crashcat.js:75` only forwards a given value. The
  harness row (landing within 0.5 · S m) confirms either way.
- **A4 [med]** End a catapult "flight" in fit mode at first contact. Rejected: keep the 30 % speed rule
  (ends at the apex, `index.html:5104-5109`), or a timer from `launch.time` (breaks when the rock hits a
  piece early). The other 28 tools keep their rule, so their data stays valid.
- **A5 [med]** `maxRange` 60 base units. Rejected: tie it to `orbit.radius` (zoom would change the
  range). Evidence: the farthest piece is the Fortress back wall at ≈ 40 m (`camCfg.fortress` r 34,
  `index.html:2203`; wall at zC − S).
- **A6 [low]** No new help row for the Catapult. Rejected: a `help.tx.catapult` row in the throw group;
  the user asked only to fix range wording, and no row mentions range (`ui/strings.js:134-136`). The
  README line explains power = height.
- **A7 [low]** Expectation, not a gate: the steep lob fits at least the light objects (Cards, Vases,
  Eiffel, Jenga, Bowling). If it fits none, `UNFIT_TOOLS` keeps `catapult` with a new follow-up issue
  instead of tuning `liftMax` in this PR.

## Out of scope

- Aim compensation for the other straight tools (they also drop ≈ 2 m over 30 m, see #162's spec).
- A visible arc preview or landing marker.
- Changing the measurement rule (aim, full power) for any tool.
