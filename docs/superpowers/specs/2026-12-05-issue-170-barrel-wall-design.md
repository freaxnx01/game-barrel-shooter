# Barrel Wall object (#170)

A new Barrel Blast object in the **Stacks** group: a **barrel wall** ("Fässerwand"), tall standing
columns of short steel drums packed side by side, every other level with a yellow-and-black hazard
band. It is not the Barrels pyramid: no pyramid, no platform, but slim columns that stand on the
ground, look solid and wobble over when hit, column by column.

The reference photo (`docs/ai-notes/ideas/assets/2026-12-05-objects/barrel-wall.jpg`, from another
game, only as an idea) shows 7 columns of about 12 short silver drums, the yellow-black band on every
other drum, the drums of one level side by side. Barrel Blast builds its own: its canvas-painted drum
style (sheen, grime streaks like the oil drums), its own proportions and count, original geometry.

## Decisions (decided 2026-12-05: the user chose the recommendation in every row)

1. **Size and count: 7 columns × 10 levels = 70 drums.** *(Recommended)* A wall 6.35 m wide and
   5.5 m tall. 70 bodies sit just under the Tyre Wall's 72 (known frame cost on the same machines),
   and the 90 % down rule (63 of 70) lets exactly one drum per column stay standing. That matters
   because the bottom drum of a column usually stays where it is.
   - Alt A: 7 × 12 = 84, as in the photo (6.6 m tall). 76 down needed, so 8 drums may stay: the
     bottom row and one more. Twenty percent more bodies.
   - Alt B: 6 × 8 = 48 (5.4 × 4.4 m): lighter, but it reads less like a wall.
2. **Drum shape: short hazard drums, Ø 0.90 m × 0.55 m** (the oil drum's diameter, half its
   height, like the drums in the photo). *(Recommended)* Each column is about 6 drums wide for every
   1 tall, so it looks tall and wobbly.
   - Alt A: full oil drums as in Barrels (Ø 0.9 × 1.1 m), 7 × 5 = 35 drums for the same height.
     The pieces are fewer and taller, and the wall looks like a fence of oil drums.
3. **Stripe pattern: the hazard band on every other level, the levels lined up across the wall**
   (bottom level striped), as in the photo. *(Recommended)* From the front it reads as yellow-black
   stripes across the whole wall.
   - Alt A: checkerboard. Each column starts one level offset, as the Tyre Wall alternates its colours.
   - Alt B: a band on every drum.
4. **Stability: the wall stands perfectly still until something hits it, also when woken.**
   *(Recommended, the house rule of every object)* Columns stand 8 mm apart, so a hit column does
   not wake its neighbours. It wobbles and falls, and its drums knock into the next columns.
   - Alt A: columns touching (gap 0). One hit drags the neighbours along, but the whole wall wakes
     on every hit, which costs more physics time and risks slow creeping.
5. **Sound: reuse the oil drums' `metal` clank.** *(Recommended)* It costs nothing and the material
   is the same steel.
   - Alt A: a new, lighter `drum` impact kind (a higher, hollow bong), so a collapse of 70 drums
     sounds less heavy.
6. **Name and place: "Barrel Wall" / "Fässerwand", button right after "Wooden Barrels"** in the
   Stacks group, next to the other barrel objects. The crate wall (#169) goes after "Tyre Wall", so
   the two PRs do not touch the same menu line. *(Recommended)*
   - Alt A: at the end of Stacks (after Vases).
   - Alt B: "Drum Wall" / "Fasswand".

Object buttons carry no icon or emoji (only the 💥 tool list has icons), so the barrel wall gets a
text button like every other object. The HUD counter reuses "Barrels down" / "Fässer umgefallen".

## Geometry (base units; the game scales by TSCALE 2, world = ×2)

| | base | world |
|---|---|---|
| drum radius (rim, = body radius) / side wall radius | 0.225 / 0.216 | 0.45 / 0.432 m |
| drum height / rim height (top and bottom) | 0.275 / 0.012 | 0.55 / 0.024 m |
| gap between columns / pitch | 0.004 / 0.454 | 0.008 / 0.908 m |
| wall width (7 columns) / height (10 levels) / depth | 3.174 / 2.75 / 0.45 | 6.35 / 5.5 / 0.9 m |
| drum mass | 4 | 4 kg (70 drums = 280 kg) |
| column centres x | −1.362 … +1.362 (pitch 0.454) | −2.724 … +2.724 m |
| level centres y | 0.1375 + level · 0.275 | 0.275 + level · 0.55 m |
| centre line z (`WALL.zC`) | −6 | −12 m |

The drum radius equals the Barrels' oil drums (`BARREL_R` 0.45 m in the world), so the two barrel
objects look like the same family next to each other.

FRONT VIEW (x across, y up; unit: metres in the world; each `[==]` is a drum, `[//]` one with the
hazard band):

```
 y 5.50 ┌────┬────┬────┬────┬────┬────┬────┐
        │ == │ == │ == │ == │ == │ == │ == │  level 9  plain        y 4.95–5.50
        │ // │ // │ // │ // │ // │ // │ // │  level 8  hazard band
        │ == │ == │ == │ == │ == │ == │ == │  level 7
        │ // │ // │ // │ // │ // │ // │ // │  level 6
        │ == │ == │ == │ == │ == │ == │ == │  level 5
        │ // │ // │ // │ // │ // │ // │ // │  level 4
        │ == │ == │ == │ == │ == │ == │ == │  level 3
        │ // │ // │ // │ // │ // │ // │ // │  level 2
        │ == │ == │ == │ == │ == │ == │ == │  level 1
        │ // │ // │ // │ // │ // │ // │ // │  level 0  hazard band   y 0.00–0.55
 y 0 ━━━┷━━━━┷━━━━┷━━━━┷━━━━┷━━━━┷━━━━┷━━━━┷━━━ ground
      x −3.17  −2.72 −1.82 −0.91  0  +0.91 +1.82 +2.72  +3.17
             (column centres, pitch 0.908, gap 0.008 between drums)
        col 0  col 1  col 2  col 3  col 4  col 5  col 6
```

TOP VIEW (x across, z toward the camera is down; unit: metres in the world; one ring of drums,
every column one drum deep):

```
        z −12.45 ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
                  ( ○ )( ○ )( ○ )( ○ )( ○ )( ○ )( ○ )     Ø 0.90 each, 8 mm apart
        z −11.55 ┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄┄
                 x −3.17                              x +3.17
                                  ▼ camera (orbit target y 2.8, z −12)
```

Drum profile (one lathe, base units, around the drum centre; the body is a plain cylinder of the
rim radius):

```
   ┌──────────┐   lid           r 0     → 0.215 @ y +0.1375
   │▌        ▐│   top rim       r 0.225 @ y +0.1255 … +0.1315
   │          │   side wall     r 0.216 @ y −0.1135 … +0.1135 (8 equal steps)
   │▓▓▓▓▓▓▓▓▓▓│   hazard band   30–70 % of the side wall height (looks 'hazard' only)
   │          │
   │▌        ▐│   bottom rim    r 0.225
   └──────────┘   bottom lid    r 0.215 → 0 @ y −0.1375
```

## Look

- One `LatheGeometry` per drum shape (`drumProfile()`, 24 segments), created once; one
  `MeshStandardMaterial` per look (`hazard`, `plain`), created once and shared by all 70 drums. So
  each drum is **one mesh, one draw call** (the oil drums of Barrels are 7 meshes and one material
  each; 70 of those would be 490 meshes).
- Canvas texture 512 × 256 (like `makeDrumTexture`): galvanised steel with a soft sheen around the
  drum, grime streaks; rims and lids darker. On `hazard` drums a band of 8 yellow (`#f5c518`) and
  black (`#1c1c1c`) diagonal stripes around the drum. 512 / 8 = 64 px per stripe pair, so the band
  wraps without a seam. The lathe maps texture v by profile point (`v = j / (n − 1)`), so the pure
  module hands out `sideV()` and `hazardBandV()`, and the painter draws the band into exactly those
  rows.
- Every drum is turned about its axis by the golden angle × index (a yaw in its body quaternion), so
  the grime and the stripe phase differ from drum to drum.

## Physics

- One body per drum: `{ kind: 'cylinder', radiusTop: r, radiusBottom: r, height: h, segments: 12 }`
  through `addTargetBody`, mass 4, material **`barrel`** (the existing contact pairs; the harpoon bites
  into it, balls clank on it), impact sound kind **`metal`**. `startAsleep` like every object.
- **No barrel support helper:** `camCfg.barrelwall` has no `support` flag. `createBarrelSupport`
  tips over pyramid barrels that lost their footing, but a column drum always stands squarely on the
  one below it.
- **Body count and frame cost:** 70 cylinders (Tyre Wall: 72 ring compounds of boxes, Pyramid: 86
  boxes, Barrels: 21 cylinders). The columns stand 8 mm apart, so an untouched column stays asleep,
  and only the hit column and what its drums fall into are simulated. The harness records the step
  cost of a full collapse (INFO row) so a regression is visible.
- **Stability:** ten flat drum faces stacked in a column, `penetrationSlop` 0.1 in the backend. Like
  the tyres, the stack may settle a few millimetres when woken. The harness allows < 0.03 m after
  20 s and no creep (< 0.002 m between 10 s and 20 s). The plan has a tuning ladder in this order:
  gap 0.004 → 0.01, the cylinder → a 16-sided hull prism (flat contact manifolds), levels 10 → 8.

## Down rule (random mode and the contest)

Unchanged: a drum is down when it is tilted (`qd < 0.93`) or moved more than 0.45 m from home, and
the object is down at `downNeeded(70)` = 63 drums (90 %, #135). A column that topples usually leaves
its bottom drum in place, and with 7 columns that is exactly the 7 drums the rule allows. The pair
fit measurement (#142) says which tools bring it down in ≤ 10 tries. If fewer than 3 tools fit, the
object goes into `THIN_OBJECTS` with a follow-up issue. The rule is never lowered (AGENT-NOTES).

## Game

- Mode id `barrelwall`; button
  `<button data-mode="barrelwall" data-i18n="target.barrelwall">Barrel Wall</button>` right after the
  Wooden Barrels button; `target.barrelwall` = Barrel Wall / Fässerwand;
  `COUNTER_KEYS.barrelwall = 'hud.barrelsDown'` (Barrels down / Fässer umgefallen);
  `TARGETS_ADDED.barrelwall` in `ui/whats-new.js` (the day the PR is opened; whoever merges on a later
  day sets the merge day).
- TSCALE 2 (the default; `barrelwall` is not added to the TSCALE-1 list), on the ground (`plat: false`).
- Camera `camCfg.barrelwall = { r: 13, ty: 1.4, tz: -6, plat: false, build: setupBarrelWall }`
  (orbit radius 19.5 m, looking at the wall's middle at 2.8 m); `fitCamera()` fits the width in
  portrait.
- `ui/help.js` lists controls, not objects: no change.
- Words: object, tool, tries, down. No martial words (`docs/glossary.md`).

## Testing

- `node --test`: `test/barrel-wall.test.mjs`. 70 drums in 7 columns × 10 levels; columns centred on
  x at `zC`; pitch with a gap; every level stands on the one below (bottom on the ground); no overlaps
  and everything supported (`test/layout-geometry.mjs`); looks alternate from `hazard` at level 0;
  profile closed, radius bounds, y spans ± h/2; `hazardBandV()` inside `sideV()`; stripes divide the
  texture width. The existing `strings`, `strings-markup`, `whats-new`, `glossary` tests cover the new
  key, button and date.
- `test/harness/barrelwall.html` (headless, real crashcat backend, title `BARRELWALL PASS`/`FAIL`):
  **stable** (all 70 woken, 20 s: max displacement < 0.03, creep 10→20 s < 0.002), **hit-middle**
  (2.4 kg basketball at 25 m/s into column 3 at level 5: ≥ 3 drums moved > 0.45), **topple** (9 kg
  iron ball at 30 m/s into column 0 at level 7: ≥ 5 of column 0's drums down), **neighbours**
  (INFO: drums of columns 5 and 6 moved after the hit-middle row), **step-cost** (INFO: mean and
  max ms per `phys.step` over the 3 s after the topple hit, and the body count).
- **Pair fit:** `test/harness/pair-fit-run.py --objects barrelwall` against all tools, then
  `--write-only` regenerates `ui/pair-fit-data.js`. With 70 drums it is a heavy object (≈ 10–25 min with 3 workers: the Tyre Wall
  runs at 3–15 game frames per second in headless Chromium once awake; Fortress + Pyramid × 29 tools
  took 12 min on 2026-12-04), so it runs on the offload host `ssh agent-jobs` (user `agent`, Playwright in
  `~/.venv`, a clone over https, no GitHub token there); `pair-fit-results.json` comes back with `scp`.
- Screenshot gate before merge: the standing wall at 1280×720 and 390×844, and the wall after a
  basketball into the middle (one column fallen, the drums lying in front).

## Docs

- README: "Switch object" Stacks list (after Wooden Barrels), objects paragraph, harness line.
  CHANGELOG `[Unreleased] / Added`. `test/harness/pair-fit.html` header logs the measurement.

## Assumptions

- **A1 [high]** TSCALE 2 with base units, like every object since the cones. Rejected: TSCALE 1
  with the oil drum's world constants (tools would act at half reach on it, unlike the other new
  objects).
- **A2 [high]** Reuse the `barrel` material and the `metal` sound. No new contact pairs, so
  `CONTACT_PAIRS` does not change. Rejected: a new `drum` material (not needed unless the stability
  ladder runs out).
- **A3 [med]** 8 mm gaps keep the columns separate islands (asleep until touched). The tyres use
  0.8 cm for the same reason.
- **A4 [med]** Mass 4 kg per drum (the 8 kg oil drum at half the height). Lighter drums fly
  further; heavier ones would make the wall harder to bring down for the balls.
- **A5 [med]** One mesh per drum is cheap enough (70 draw calls plus shadows, under the Pyramid's
  86 blocks). Rejected: `InstancedMesh` (the body→mesh sync loop works on `rec.mesh` for every piece,
  so instancing would need a second sync path).
- **A6 [low]** The 10–25 min pair fit estimate comes from AGENT-NOTES and the `pair-fit.html` run log. If
  `ssh agent-jobs` is not reachable, it runs locally in `--max-minutes 4` slices under the runner's
  2 GB caps.

## Delivery

One PR, two parts:

- **Part 1** (plan Tasks 1–3, one pipeline run): module, game, harness. In this part
  `test/pair-fit.test.mjs` fails for `barrelwall` only (no measurement yet), so the PR stays a draft.
- **Part 2** (plan Task 4, a maintainer session on the same branch): the pair fit on `agent-jobs`,
  the data module, then the PR is ready.

## Out of scope

- Other layouts (pyramid of drums, two rows), drums rolling on their side at the start, liquid or
  explosive drums, a separate break or dent effect, the Barrels / Wooden Barrels objects.
