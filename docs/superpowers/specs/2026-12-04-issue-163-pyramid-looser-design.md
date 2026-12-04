# Pyramid built looser (#163)

The pair-fit measurement of #142 found that only the **Hurricane** (2 tries) and the **Disruptor**
(5 tries) bring the Pyramid to 90 % down in at most 10 tries on average. Random mode needs at least 3
fitting tools per object; the test lists the Pyramid in `THIN_OBJECTS` with this issue.

The user decided to **build the Pyramid a bit looser** so its blocks hold each other less, keeping
its look (a stepped, hollow stone pyramid) and its "heavy object" character. Target: **at least 4–5
fitting tools**, verified by re-measuring the Pyramid against all tools, and a harness row proving it
still stands untouched for 10 s. This spec also owns the PR's one re-measurement run (catapult ×
all objects for #164, Fortress and Pyramid × all tools for #162/#163).

## Why it holds (probe, 2026-12-04)

Same probe as #162 (real game in fit mode, the measurement's aim rule, full power, one run, a fixed
5 s per try, page responses rewritten in the browser, no repo file touched). Today's Pyramid has
**174** blocks (8 levels of 2.2 m cubes at TSCALE 2, two rings per level so every block is fully
supported, #9); 90 % down needs 157.

| Variant | Dynamite | Remote | Timed | Anchor | Laser | Lightning | Bowling | Gravity well |
|---|---|---|---|---|---|---|---|---|
| today (5 tries) | – | – | 60 | – | – | – | 40 | 69 |
| friction 0.15 / ground 0.3, 174 pieces (10 tries) | down @8 | 118 | 126 | – | 121 | 85 | 98 | 116 |
| **6 levels + low friction, 86 pieces (10 tries)** | **down @4** | **down @6** | **down @6** | **down @9** | 70 | 68 | 35 | 58 |

(6 levels: 90 % = 78 of 86. Wrecking ball 67, Bomb 61, Cannonball 29. Hurricane and Disruptor were
not re-probed; they fit today in 2 and 5 tries.)

What holds it: **the stepped mass**. Every try knocks 3–8 % of 174 blocks off the outer face; the
inner ring and the upper levels behind it stay. Lower friction alone roughly doubles what slides off
(bowling ball 40 → 86 down after 5 tries) but leaves the deep core; with two fewer levels the same
hits take a twice larger share, and four more tools reach 90 %.

## Decisions (made with the user, 2026-12-04)

- Build the Pyramid looser: small gaps, lower friction or fewer pieces, chosen from the probe; keep
  its look and heavy character. Target ≥ 4–5 fitting tools.
- Verify by re-measuring the Pyramid against all tools and a stability harness row (stands 10 s
  untouched). Update `THIN_OBJECTS` when it passes.
- One PR with #164 and #162, order 164, 162, 163; **one re-measurement run at the end** covering the
  catapult × all objects plus Fortress and Pyramid × all tools.

## Design

- **Layout module:** `targets/stone-layouts.js` (created by #162) gains
  `PYRAMID = { levels: 6, b: 1.1, gap: 0.02, rings: 2, mass: 45 }` and `pyramidLayout(opts)` with the
  same formulas as today's `setupPyramid` (`index.html:1336`), `z` including zC −6.
  `pyramidLayout({ levels: 8 })` reproduces today's 174 boxes exactly (refactor guard).
- **Fewer pieces:** 8 → **6 levels**, still two rings per level, still hollow below and a single
  cube on top: 32 + 24 + 16 + 9 + 4 + 1 = **86** blocks, the same 2.2 m cubes, the same mass (45 before
  `MASONRY_MASS_SCALE`). A 13.4 m stepped pyramid instead of 17.9 m.
- **Dry-stone:** the blocks use `drystone` (friction 0.15 among themselves, 0.3 on the ground, #162).
- **Camera:** `camCfg.pyramid` r 22 → 18, ty 4 → 3, so the smaller pyramid fills the view as before.
- Same down rule and aim rule.

## Testing

- `test/stone-layouts.test.mjs`: 86 blocks; `levels: 8` reproduces today's first block and the top
  cube; no overlaps; every level rests on the one below (y pitch b + gap).
- `test/harness/stone.html`: a `pyramid-stable` row (S = 2, every body woken, 10 s, max displacement
  < 0.02 m, 0 down), next to #162's `fortress-stable`.
- **Probe subset:** the fit runner on Pyramid × Dynamite, Remote charge, Timed charge, Anchor,
  Hurricane, Disruptor (≈ 6 min). Fewer than 5 fitting → the tuning ladder in the plan.
- **The PR's re-measurement** (plan Task 3), in `--max-minutes 4` foreground slices, 3 workers, each
  worker under its 2 GB cap:
  1. Fortress and Pyramid × all 29 tools: `--objects fortress,pyramid --redo`, ≈ 25–35 min (heavy
     objects with many stage-2 pairs; the Pyramid probe ran ≈ 17 s per 10-try run on one worker).
  2. Catapult × all 36 objects: `--tools catapult --redo`, ≈ 20–35 min (a new tool took ≈ 20 min;
     a fitting lob gets more stage-2 runs and 2–4 s flights).
  3. `--write-only` regenerates `ui/pair-fit-data.js`.
  Total **≈ 45–70 min**, call it one hour. Then `THIN_OBJECTS` and `UNFIT_TOOLS` lose the entries that
  pass, and the run is logged in the `test/harness/pair-fit.html` header.

## Consequences

- The Pyramid looks smaller (6 steps instead of 8); the camera moves in to compensate.
- Its row in `ui/pair-fit-data.js` changes; the contest template "Pyramid + Disruptor" must still fit
  (`TEMPLATES_EveryPairFits` guards it).
- The re-measurement also changes the catapult column (all 36 objects) and the Fortress row; other
  pairs keep their data (the runner only redoes the selected pairs).
- `test/harness/pair-fit-results.json` grows by the new pages; commit it with the data module.

## Assumptions

- **A1 [high]** Fewer levels (6) plus dry-stone, not dry-stone alone. Rejected: friction only (only
  Dynamite fits, at 8 tries; Remote 118/157, Timed 126/157). Evidence: probe table above.
- **A2 [high]** Keep the two-ring hollow construction. Rejected: one ring (fewer pieces, but a block
  would rest half over the hollow, `index.html:1339-1340`, the #9 fix).
- **A3 [med]** Keep the 2.2 m blocks and accept a smaller pyramid. Rejected: bigger blocks (b 1.1 →
  1.45) to keep 17.9 m: fewer blocks per blast radius, not probed, so it could lose the fits.
- **A4 [med]** Camera r 22 → 18, ty 4 → 3. Rejected: keep it (a smaller object at the same distance).
  The probe ran at r 22; closer only shortens the straight tools' drop.
- **A5 [med]** Hurricane and Disruptor still fit the smaller, looser pyramid (they fit the bigger one in
  2 and 5 tries). The probe subset includes them to confirm.
- **A6 [med]** Acceptance at ≥ 4 fitting tools, as for the Fortress (#162 A6); below 4 after the
  ladder the Pyramid stays in `THIN_OBJECTS` and the PR says "Refs #163".
- **A7 [med]** The re-measurement does the objects first, then the catapult. `--redo` on the catapult
  step re-measures Fortress/Pyramid × Catapult a second time (2 pairs, < 1 min); accepted for two
  simple commands. `--redo` goes on the first slice of each step only (it drops the selected pairs on
  every call, `test/harness/pair-fit-run.py:184-186`).
- **A8 [low]** If a contest template pair (Fortress + Hurricane, Pyramid + Disruptor) stops fitting,
  swap it for the same object's lowest-mean fitting tool and say so in the PR. Rejected: keep a
  non-fitting template (the test forbids it).
- **A9 [low]** The 45–70 min estimate comes from the #142 run log and this probe, not from a calibrate
  run; if the first two slices extrapolate past 90 min, keep going in slices anyway (it is resumable)
  and say so in the PR.

## Out of scope

- Changing the measurement rule, `FIT` thresholds or any tool's strength.
- The barrel pyramids (Barrels, Wooden Barrels), which share the word but not the code.
