# Fortress built looser (#162)

The pair-fit measurement of #142 found that only the **Hurricane** brings the Fortress to 90 % down in
at most 10 tries on average (8, 6, 7). Random mode needs at least 3 fitting tools per object; the
test lists the Fortress in `THIN_OBJECTS` with this issue.

The user decided to **build the Fortress a bit looser** so its pieces hold each other less, keeping its
look (square curtain wall with a gate, battlements, four corner towers) and its "heavy object"
character. Target: **at least 4–5 fitting tools**, verified by re-measuring the Fortress against all
tools, and a harness row proving it still stands untouched for 10 s.

## Why it holds (probe, 2026-12-04)

A capped probe drove the real game (`index.html?dev=1&fit=1`, `__bsFit` + `__bsBridge.stats().moved`)
with the measurement's aim rule (the standing piece nearest to the centre of the standing pieces'
box), full power, one run per pair, a fixed 5 s per try, page responses rewritten in the browser (no
repo file touched). Pieces down out of 85 (90 % = 77):

| Variant | Dynamite | Remote | Timed | Disruptor | Anchor | Bowling | Bomb |
|---|---|---|---|---|---|---|---|
| today (6 tries) | 59 | 38 | 39 | – | – | 10 | – |
| friction 0.15 / ground 0.3 only (5 tries) | – | – | 42 | – | – | 10 | – |
| 0.3 m gaps + low friction (6 tries) | 69 | 49 | 58 | – | – | 8 | – |
| F 2.4 (80 % size), today's friction | down @5 | 71 | 72 | – | – | 29 | 55 |
| F 2.4 + low friction | down @4 | down @9 | down @10 | – | – | 58 | 52 |
| F 2.2 + low friction | down @4 | down @9 | down @9 | – | – | 37 | 47 |
| **F 2.4 + low friction + slim towers** | **down @3** | **down @7** | **down @8** | **down @9** | 73 (86 %) | 63 | 56 |
| F 2.4 + low friction + 3-block towers (81 pieces) | down @4 | down @10 | down @9 | 32 | 15 | 10 | 47 |

What locks it is less friction than **geometry**:

1. **The aim lands in the gate.** The piece nearest to the box centre is the gate lintel
   (aim (0, 3.79, −1.4) in every early try). A straight tool drops ≈ 2 m over the ≈ 27 m from the
   camera, so it passes under the lintel, through the gate opening, and hits the back wall's bottom
   course from inside: a cannonball moved only back-wall course-0 pieces (indices 2, 5, 8, 11) and
   left them standing; dynamite moved nothing in its first two tries.
2. **The corner towers never fall.** 20 of 85 pieces (24 %) are 3 × 2.16 × 3 m blocks of 25 kg at the
   far corners; the aim rule never targets them and explosions in the courtyard do not reach them.
   90 % down allows only 8 standing pieces, so the towers alone block the goal (in the 80 % size runs,
   bowling ball, bomb, lightning and beamer left 14–20 tower pieces standing).
3. Low friction alone does little (the hits miss), gaps alone do little; together with a **smaller
   footprint** (explosions and the gravity well reach across the courtyard) and **slimmer towers** that
   topple, four more tools reach 90 %.

## Decisions (made with the user, 2026-12-04)

- Build the Fortress looser: small gaps, lower friction or fewer pieces, chosen from the probe; keep
  its look and heavy character. Target ≥ 4–5 fitting tools.
- Verify by re-measuring the Fortress against all tools (one run for the whole PR, #163 plan Task 3)
  and a stability harness row (stands 10 s untouched).
- Update `THIN_OBJECTS` in `test/pair-fit.test.mjs` when it passes.
- One PR with #164 and #163, order 164, 162, 163.

## Design

- **Layout module** `targets/stone-layouts.js` (pure, like `targets/apk-layouts.js`):
  `FORTRESS = { F: 2.4, courses: 4, towerHalf: 1.0, towerMass: 50 }` and
  `fortressLayout(opts)` returning `{ hx, hy, hz, x, y, z, ry, mass }` boxes in base units, `z`
  including the object's `zC` (−8), in the same order as today's `setupFortress` (so the three stone
  colours still alternate the same way). `opts` override `F`, `towerHalf`, `towerMass`;
  `fortressLayout({ F: 3, towerHalf: 1.5, towerMass: 100 })` reproduces today's 85 boxes exactly (the
  refactor guard).
- **Smaller:** `F` 3 → 2.4 scales walls, gate, lintel and courtyard to 80 % (wall blocks
  2.64 × 1.2 × 1.0 m, courtyard 10.6 m instead of 13.2 m). Block masses stay (60, 90, 12, 30 before
  `MASONRY_MASS_SCALE`), so each piece is as heavy as before: still a heavy object, just smaller.
- **Slim towers:** tower blocks 3 × 2.16 × 3 m → **2 × 2.16 × 2 m**, mass 100 → 50; still 4 blocks +
  the turned cap per tower, standing 0.002 clear of the walls. The towers keep their height (≈ 10 m),
  so they read as towers, and topple when hit.
- **Dry-stone material** `drystone` (new in `physics/materials.js`): `drystone`/`drystone` friction
  0.15, `drystone`/`ground` 0.3, `drystone`/`ball` 0.4 r 0.2, `drystone`/`heavy` 0.5 r 0.05 (the
  `masonry` values for tools). Only the Fortress and the Pyramid (#163) use it; Colosseum and the APK
  buildings keep `masonry`. `addBlock` gets a trailing `material = 'masonry'` parameter.
- **Camera:** `camCfg.fortress` r 34 → 28, ty 5 → 4, so the 80 % fortress fills the view as before.
- Same piece count (85), same down rule, same aim rule.

## Testing

- `test/stone-layouts.test.mjs`: 85 boxes; today's parameters reproduce today's first box, lintel and
  tower cap; no overlaps (`overlappingPairs` from `test/layout-geometry.mjs`); towers clear of the walls.
- `test/materials.test.mjs`: the four `drystone` pairs; `CONTACT_PAIRS` 36 → 40.
- `test/harness/stone.html` (new, crashcat only, title `STONE PASS/FAIL`): `fortress-stable` builds
  `fortressLayout()` with `addBlock`'s body spec (S 1, mass × 0.25, `drystone`, damping 0.15/0.3,
  sleep 0.3/0.5), **wakes every body**, steps 10 s: max displacement < 0.02 m and 0 pieces down by the
  game's rule (moved > 0.45 m or `|q·q0| < 0.93`). Waking is stricter than "untouched": a body that
  is merely asleep would trivially stand.
- **Probe subset** before the PR's full run: the fit runner on Fortress × Dynamite, Remote charge,
  Timed charge, Disruptor, Anchor, Hurricane (≈ 5 min, 3 workers). Fewer than 5 fitting → the tuning
  ladder in the plan, one knob at a time.
- **Re-measurement:** Fortress × all 29 tools, `--objects fortress,pyramid --redo` in `--max-minutes 4`
  slices (#163 plan Task 3), ≈ 10–15 min of the PR's ≈ 1 h run. Then `THIN_OBJECTS` loses
  `fortress` if at least 4 tools fit.

## Consequences

- The Fortress looks 20 % smaller with slimmer towers; the camera moves in to compensate.
- Its row in `ui/pair-fit-data.js` changes; the contest template "Fortress + Hurricane" must still fit
  (`TEMPLATES_EveryPairFits` guards it).
- Random mode draws the Fortress with more tools; contest rounds with the Fortress get shorter.
- A new physics material: anything later built from `drystone` slides more easily than `masonry`.
- File overlap risk: `physics/materials.js` may also be touched by the `worktree-physics` branch
  another agent works on; rebase before the PR.

## Assumptions

- **A1 [high]** The lock is geometry (gate aim, towers), not friction alone. Rejected: lower friction
  only (bowling 10 → 10, timed 39 → 42 after 5–6 tries) and gaps only (no fit). Evidence: probe table
  above; aim on the lintel `setupFortress` `index.html:1242` (`lintelHalf`), down rule `index.html:6449-6455`.
- **A2 [high]** Keep 85 pieces and 4 courses; fewer tower blocks was rejected: with 3-block towers the
  box centre drops, the aim returns to the gate lintel and straight tools fly through the gate again
  (probe: bowling ball 10, laser 0, anchor 15).
- **A3 [med]** A new `drystone` material instead of lowering `masonry` for everyone. Rejected: change
  `masonry` (would shift every APK building's and the Colosseum's measured data). Evidence:
  `physics/materials.js:25-28`, `index.html:2023`.
- **A4 [med]** Camera r 34 → 28, ty 5 → 4 to keep the framing. Rejected: keep the camera (the object
  would look 20 % smaller). The probe ran at r 34; a closer camera only shortens the drop of straight
  tools, so it can add fits, not remove them.
- **A5 [med]** The probe's fixed 5 s per try and single runs approximate the runner's rule (settle
  detection, three runs for borderline pairs). Disruptor (9) and Timed charge (8) are borderline; the
  tuning ladder exists for that.
- **A6 [med]** Acceptance at ≥ 4 fitting tools (the low end of "4–5"). Below 4 after the ladder: the
  Fortress stays in `THIN_OBJECTS`, the PR says "Refs #162" instead of "Closes", and the numbers go
  into the issue.
- **A7 [low]** Slim towers (2 m instead of 3 m wide) still read as corner towers at the default
  view. Rejected: keep 3 m towers with lower mass (they still do not topple; the probe's 80 % size runs
  left them standing). Check with a before/after screenshot in the PR.

## Out of scope

- Changing the measurement rule (aim at the middle, full power) or aim compensation for straight tools.
- Making any tool stronger against the Fortress.
- The Colosseum (same `masonry`, not thin).
