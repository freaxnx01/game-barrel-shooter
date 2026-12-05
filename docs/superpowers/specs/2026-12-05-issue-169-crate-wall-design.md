# Crate wall object (#169)

A new Barrel Blast object in the **Stacks** group: a **wall of stacked wooden crates**, six columns
side by side, six crates high, one crate deep. Every crate is a light wooden box with plank faces, a
frame of battens and one diagonal brace, in three warm wood tints. A hit pushes a crate out of its
column, the crates above drop, and the column falls apart with a hollow wooden knock.

The reference photo (`docs/ai-notes/ideas/assets/2026-12-05-objects/crate-wall.jpg`, from another
game, only an idea) shows a tall, tightly packed wall of about 6 × 6 dark crates with a diagonal
brace on each face. Barrel Blast builds its own: brighter wood, original texture, its own size and
physics, tuned so that **most tools can knock it down** (pair fit, #142).

## Decisions (decided 2026-12-05: the user chose the recommendation in every row)

1. **Layout: 6 columns × 6 crates, one crate deep (36 crates).** *(Recommended)* Matches the
   reference; a single-depth wall falls column by column, and 90 % down needs 33 of 36.
   - Alt A: 6 × 5, one deep (30 crates, 4 m tall): quicker to clear, fewer tries per tool.
   - Alt B: 6 × 6, two deep (72 crates, like the Tyre Wall): rejected as the default, the
     two-row Tyre Wall fits only 15 of 30 tools (balls, hammer, javelin miss).
2. **Crate size: 0.8 m cube** (0.4 base units at TSCALE 2), mass 1.5 per crate. *(Recommended)*
   A 4.84 m wide, 4.8 m tall wall, about as wide as the Tyre Wall is long.
   - Alt A: 1.0 m crates (a 6 m wall, the camera further back, heavier hits needed).
   - Alt B: 0.6 m crates (a 3.6 m wall, toy-like, lighter still).
3. **Look: three warm wood tints** (pine, honey, weathered brown), plank faces with a darker frame
   and one diagonal brace whose direction alternates like a checkerboard; no two touching crates
   share a tint. Canvas texture made in code, like the vases. *(Recommended)*
   - Alt A: one dark, weathered brown for every crate, close to the reference photo.
   - Alt B: painted toy crates (natural wood with red, blue or green frames), louder colours like
     the Tyre Wall's blue and yellow.
4. **Sound: the existing `wood` impact kind** (`playWoodKnock`, the hollow knock of the wooden
   barrels and Jenga). *(Recommended)* No new code, a crate is hollow wood too.
   - Alt A: a new `crate` impact kind: a lower box thud (~70 Hz) with a short plank rattle.
5. **Name and place: "Crate Wall" / "Kistenwand", button right after "Tyre Wall"** in the Stacks
   group, so the two walls sit together. *(Recommended)* Counter "Crates down" / "Kisten umgefallen".
   - Alt A: "Crates" / "Holzkisten", button at the end of Stacks (after Vases).
   - Alt B: "Wooden Crate Wall" / "Holzkistenwand" (the issue's word; long for a phone button).
6. **Crates stay whole.** *(Recommended)* Breaking is out of scope.
   - Alt A: a follow-up issue: a crate hit hard bursts into planks, like the vases' shards (#127).

The menu buttons for objects carry no icon or emoji (only the 💥 tool list has icons), so the crate
wall gets a text button like every other object.

## Geometry (base units; the game scales by TSCALE 2, world = ×2)

| | base | world |
|---|---|---|
| crate edge (cube) | 0.40 | 0.80 m |
| gap between columns | 0.004 | 0.008 m |
| column pitch (centre to centre) | 0.404 | 0.808 m |
| wall width × height × depth | 2.42 × 2.40 × 0.40 | 4.84 × 4.80 × 0.80 m |
| column centres x | ±0.202, ±0.606, ±1.010 | ±0.404, ±1.212, ±2.020 m |
| row bottoms (row 0..5) | 0, 0.4 … 2.0 | 0, 0.8 … 4.0 m |
| wall centre z (`zC`) | −6 | −12 m |
| crate mass | 1.5 | 36 crates = 54 |

Crates in a column touch (stacked, no vertical gap, like the tyre stacks). Columns stand 0.008 m
apart, like the tyre stacks' 0.004 base gap, so woken neighbours do not push each other apart; the
seam between them is drawn by the texture's dark frame edge.

**Front view** (x across, y up, metres in the world; ╱ ╲ = the brace direction of each crate):

```
 y (m)
 4.8 ┌──────┬──────┬──────┬──────┬──────┬──────┐
     │  ╲   │   ╱  │  ╲   │   ╱  │  ╲   │   ╱  │  row 5   y 4.0–4.8
 4.0 ├──────┼──────┼──────┼──────┼──────┼──────┤
     │   ╱  │  ╲   │   ╱  │  ╲   │   ╱  │  ╲   │  row 4   y 3.2–4.0
 3.2 ├──────┼──────┼──────┼──────┼──────┼──────┤
     │  ╲   │   ╱  │  ╲   │   ╱  │  ╲   │   ╱  │  row 3   y 2.4–3.2
 2.4 ├──────┼──────┼──────┼──────┼──────┼──────┤
     │   ╱  │  ╲   │   ╱  │  ╲   │   ╱  │  ╲   │  row 2   y 1.6–2.4
 1.6 ├──────┼──────┼──────┼──────┼──────┼──────┤
     │  ╲   │   ╱  │  ╲   │   ╱  │  ╲   │   ╱  │  row 1   y 0.8–1.6
 0.8 ├──────┼──────┼──────┼──────┼──────┼──────┤
     │   ╱  │  ╲   │   ╱  │  ╲   │   ╱  │  ╲   │  row 0   y 0.0–0.8 (on the ground)
 0.0 ┷━━━━━━┷━━━━━━┷━━━━━━┷━━━━━━┷━━━━━━┷━━━━━━┷━━ ground
   x −2.42  −1.61  −0.81   0.0  +0.81  +1.61  +2.42
      col 0  col 1  col 2  col 3  col 4  col 5      (each 0.8 m wide, 0.008 m seams)
```

**Top view** (x across, z toward the camera is down, metres in the world):

```
            x −2.42                                         +2.42
  z −12.4   ┌───────┬───────┬───────┬───────┬───────┬───────┐   back face
            │ col 0 │ col 1 │ col 2 │ col 3 │ col 4 │ col 5 │   one crate deep: 0.8 m
  z −11.6   └───────┴───────┴───────┴───────┴───────┴───────┘   front face
                                    ▼ camera (orbit target z −12, looking −z)
```

- Crate `index = row · 6 + col` (bottom row first, left to right); centre
  `x = (col − 2.5) · pitch`, `y = edge / 2 + row · edge`, `z = zC`.
- Look `CRATE.looks[(col + 2 · row) % 3]`: horizontal neighbours differ by 1 and vertical ones by 2
  (mod 3), so no two touching crates share a tint. Brace `(col + row) % 2` (0 = ╱, 1 = ╲).
- Every crate rests: `test/layout-geometry.mjs` `overlappingPairs` is empty and `unsupported` is
  empty for the 36 boxes.

## Physics

- One box body per crate through `addTargetBody` (the crates are `barrels[]` entries and count),
  `startAsleep`, the usual damping and sleep values, impact sound `wood`, material `crate`.
- New material **`crate`** (dry, planed wood that slides when pushed):

  | pair | friction | restitution | why |
  |---|---|---|---|
  | crate / crate | 0.4 | 0 | a hit crate slides out of its column; stacked boxes need no friction to stand |
  | crate / ground | 0.4 | 0 | a bottom-row crate can be pushed off its spot (drystone 0.3, masonry 0.45) |
  | crate / ball | 0.4 | 0.2 | like masonry/drystone |
  | crate / heavy | 0.5 | 0.05 | like masonry/drystone |

  `CONTACT_PAIRS` 40 → 44.
- Down rule unchanged (moved > 0.45 m or `|q·q0| < 0.93`), random-mode goal unchanged: 90 % down =
  **33 of 36**. A crate pushed out by half its width counts as down; crates above a removed crate drop
  0.8 m and count.
- 36 light boxes are well inside `physics/backend-crashcat.js`'s comfort zone (Jenga stacks 54
  boxes 18 high on the same `penetrationSlop` 0.1); no new backend code.

## Why it should not be "too stable" (lessons from #162 / #163)

The Fortress and the Pyramid fitted only one or two tools because **geometry** held them: the aim
point landed in a gate opening, heavy corner towers never fell, and a deep stepped core stayed after
the outer face slid off. The crate wall is built against each of those:

- **No hollow, no opening:** the measurement aims at the standing piece nearest to the centre of
  the standing pieces' box. For a flat wall that is always a crate in the middle, hit face-on; after
  the upper rows fall the centre drops and the aim moves to the remaining low crates.
- **No core:** one crate deep, so every crate is on the front face and every hit reaches it.
- **No heavy anchors:** all pieces are equal and light (1.5); a 2.4 kg basketball at ~25 m/s
  pushes a crate well past 0.45 m.
- **The bottom row is the risk.** Six ground crates are 17 % of the pieces and 90 % lets only 3
  stand, so at least 3 of them must be pushed off their spot by direct hits. Low crate/ground
  friction (0.4) and the light mass are there for this; the harness proves it (`hit-bottom`), and
  the probe subset checks it before the full measurement.

**Target:** at least **18 of the 30 measured tools fit** (the Domino and Frame objects' level);
**acceptance ≥ 15** (the Tyre Wall's level). A tuning ladder (plan Task 4) runs one knob at a time
before the full measurement: crate/ground friction 0.4 → 0.3, mass 1.5 → 1.0, then 6 → 5 rows
(Decision 1 Alt A, needs the user's OK).

## Game

- Mode id `cratewall`; button `<button data-mode="cratewall" data-i18n="target.cratewall">Crate Wall</button>`
  right after the Tyre Wall button; `target.cratewall` = Crate Wall / Kistenwand;
  `hud.cratesDown` = Crates down / Kisten umgefallen; `COUNTER_KEYS.cratewall = 'hud.cratesDown'`;
  `TARGETS_ADDED.cratewall` in `ui/whats-new.js` (the day the PR is opened; whoever merges on a later
  day sets the merge day).
- Camera `camCfg.cratewall = { r: 9, ty: 1.2, tz: -6, plat: false, build: setupCrateWall }`
  (base, TSCALE 2 like the tyres; `fitCamera()` fits the width in portrait).
- `ui/help.js` lists controls only: no change. `ui/random-mode.js`, `match/rounds.js`: no change.
- Look: one shared `BoxGeometry(edge)` scaled by S; six `MeshStandardMaterial`s (3 tints × 2 brace
  directions, roughness 0.85, metalness 0), each with a 128 px canvas texture: five horizontal planks
  with dark seams and faint grain lines, a frame of four battens (14 px), one diagonal brace clipped
  inside the frame, nail heads at the frame corners. The same texture on all six faces (a crate has
  braces on every side). Tints (plank / frame / seam):

  | look | plank | frame | seam |
  |---|---|---|---|
  | `pine` | `#d8b07a` | `#b98a4e` | `#6b4a26` |
  | `honey` | `#c48a45` | `#9c6a30` | `#55361a` |
  | `weathered` | `#9a7a58` | `#7a5c3e` | `#3f2d1c` |

## Testing

- `node --test`: `test/crates.test.mjs` — 36 crates in 6 columns × 6 rows, index order, bottom row
  on the ground and each row one edge higher, centred on x, all at `zC`, pitch = edge + gap, no
  overlaps, everything supported, wall size, no two touching crates share a look, brace checkerboard;
  `test/materials.test.mjs` — the four `crate` pairs, `CONTACT_PAIRS` 44; existing tests cover the
  wiring (`strings-markup`, `whats-new`, `glossary`, `pair-fit`).
- `test/harness/cratewall.html` (headless, real crashcat backend, title `CRATEWALL PASS`/`FAIL`):
  **stable** (all woken, 10 s, max displacement < 0.02 m, 0 down by the game's rule),
  **no-creep** (the next 10 s add < 0.002 m), **hit-middle** (a 2.4 kg basketball at 25 m/s into
  the crate at column 2, row 3: ≥ 4 crates down within 5 s), **hit-bottom** (only the bottom row
  built, the same ball into a middle ground crate: that crate down).
- **Probe subset** (plan Task 4): Crate Wall × Basketball, Soccer ball, Bowling ball, Hammer,
  Wrecking ball, Dynamite, Anchor — fewer than 5 of these 7 fit → the tuning ladder.
- **Pair-fit measurement** (plan Task 5): Crate Wall × all 30 tools with
  `pair-fit-run.py --objects cratewall`, then `--write-only` regenerates `ui/pair-fit-data.js`.
  It runs on the offload host **`ssh agent-jobs`** (user `agent`, `~/.venv` Playwright, public clone
  over https, no GitHub token there); the results come back to agent-dev with `scp`. A light object
  of 36 pieces: ≈ 5–15 min with 3 workers.
- Screenshot gate before merge: the standing wall at 1280×720 and 390×844, and one after a
  Basketball hit (a column falling).

## Docs

- README: Stacks list in the "Switch object" row, the objects paragraph (after the tyre wall), the
  harness line for `cratewall.html`. CHANGELOG `[Unreleased] / Added`.
- Hub card on freax.games (freaxnx01.github.io) names the new object: a separate step for the main
  session after merge, not part of this PR.

## Consequences

- One more object in random mode and the contest's random rounds (after measurement).
- `CONTACT_PAIRS` grows to 44; `test/materials.test.mjs` pins the count.
- File overlap with #170 (barrel wall, enriched in parallel): both touch the Stacks buttons in
  `index.html`, `ui/strings.js`, `ui/whats-new.js`, `COUNTER_KEYS`, probably `physics/materials.js`
  (pair count) and `test/harness/pair-fit-results.json` / `ui/pair-fit-data.js`. Do not run the two
  pipelines at the same time; the second rebases and re-runs `--write-only`.

## Assumptions

- **A1 [high]** One crate deep with equal light crates avoids the Fortress/Pyramid locks (gate aim,
  heavy towers, deep core). Evidence: #162/#163 probes; the single-row Domino (19 tools) and the
  Cards (23) against the two-row, grippy Tyre Wall (15).
- **A2 [med]** Bottom-row crates are knockable with crate/ground friction 0.4 and mass 1.5; the
  `hit-bottom` harness row and the probe subset check it before the full run.
- **A3 [med]** A new `crate` material instead of reusing `jenga` (0.03 among blocks: a 6-high column
  would slide apart when woken) or `stone` (0.7/0.8: too grippy, the Tyre Wall problem).
- **A4 [med]** Reusing the `wood` impact kind is good enough for a hollow crate (`minSpeed` 1.6
  keeps the settling silent, as for Jenga).
- **A5 [low]** 5–15 min for the measurement, from "a light object takes a few minutes"
  (AGENT-NOTES) and 36 pieces; no calibrate run.

## Out of scope

- Breaking crates into planks, other layouts (pyramid of crates, staggered bond), crates with
  contents, a crate-specific sound, changing the measurement rule or any tool's strength.
