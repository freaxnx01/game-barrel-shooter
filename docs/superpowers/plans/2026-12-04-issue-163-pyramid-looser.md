# Pyramid Looser and Pair-Fit Re-measurement Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the Pyramid looser (6 levels instead of 8 = 86 instead of 174 blocks, dry-stone) so at least 4–5 tools bring it to 90 % down in ≤ 10 tries, still standing 10 s untouched; then run the PR's single pair-fit re-measurement (Fortress and Pyramid × all tools, Catapult × all objects), regenerate `ui/pair-fit-data.js` and empty `THIN_OBJECTS` / `UNFIT_TOOLS` where the entries pass.

**Architecture:** `pyramidLayout(opts)` joins `fortressLayout` in `targets/stone-layouts.js` (#162) and reproduces today's layout with `levels: 8` (refactor guard). `setupPyramid` builds it with `'drystone'`. `test/harness/stone.html` gets a `pyramid-stable` row. A six-tool runner probe decides whether the tuning ladder is needed; then `test/harness/pair-fit-run.py` re-measures in resumable foreground slices.

**Tech Stack:** Vanilla ES modules, three.js 0.160, crashcat 0.0.5, `node --test`, headless Chromium + Playwright (`test/harness/pair-fit-run.py`, harness pages).

**Spec:** `docs/superpowers/specs/2026-12-04-issue-163-pyramid-looser-design.md` (with `…-issue-162-fortress-looser-design.md` and `…-issue-164-catapult-aimed-design.md` for Task 3)

## Global Constraints

- One PR with #164 and #162; this plan runs **last**, after both of their plans are done (Task 3 measures their changes too).
- Never hand-edit `ui/pair-fit-data.js` (`--write-module` / `--write-only` only); never lower `FIT` or the stage rules.
- The runner caps every worker at 2 GB itself; run it in the **foreground** in `--max-minutes 4` slices (it resumes); exit 137 → fewer `--workers`, never a higher cap. Harness servers are stopped by port.
- Docs in English; CHANGELOG under `## [Unreleased]` → `### Changed`.
- Every commit ends with the repo's usual trailer lines if the session provides them.

## Review Focus

- **Refactor guard:** `pyramidLayout({ levels: 8 })` equals today's `setupPyramid` boxes in order.
- **Stability:** `pyramid-stable` wakes every body at S = 2; `fortress-stable` still passes.
- **Measurement hygiene:** `--redo` only on the first slice of each step; `pair-fit-results.json` and `ui/pair-fit-data.js` committed together; `THIN_OBJECTS` / `UNFIT_TOOLS` entries removed only when the measured data passes (≥ 4 fitting tools for the objects per spec A6, ≥ 1 object for the catapult).
- **Templates:** `TEMPLATES_EveryPairFits` still passes; a swapped template pair is named in the PR.

---

### Task 1: Pyramid layout, wiring, stability row

**Files:**
- Modify: `targets/stone-layouts.js`, `test/stone-layouts.test.mjs`, `index.html` (`setupPyramid`, `camCfg.pyramid`, import), `test/harness/stone.html`, `CHANGELOG.md`

**Interfaces:**
- Consumes: `fortressLayout`, `drystone`, `addBlock(…, geo, material)`, `checkStable(name, boxes, S)` in `stone.html` (#162).
- Produces: `PYRAMID`, `pyramidLayout({ levels } = {})` → `[{ hx, hy, hz, x, y, z, ry, mass }]` (base units, z includes zC −6).

- [ ] **Step 1: Write the failing tests** — append to `test/stone-layouts.test.mjs` (extend the import with `PYRAMID, pyramidLayout`):

```js
test('PYRAMID_Spec_Values', () => {
  assert.deepEqual({ ...PYRAMID }, { levels: 6, b: 1.1, gap: 0.02, rings: 2, mass: 45 });
});
test('pyramidLayout_Counts_6Levels86_8Levels174', () => {
  assert.equal(pyramidLayout().length, 86);                 // 32 + 24 + 16 + 9 + 4 + 1
  assert.equal(pyramidLayout({ levels: 8 }).length, 174);  // setupPyramid before #163
});
test('pyramidLayout_EightLevels_ReproduceSetupPyramid', () => {
  const b = pyramidLayout({ levels: 8 });
  close(b[0].hx, 0.55); close(b[0].x, -3.5 * 1.12); close(b[0].y, 0.55); close(b[0].z, -6 - 3.5 * 1.12);
  assert.equal(b[0].mass, 45); assert.equal(b[0].ry, 0);
  const top = b[173];
  close(top.x, 0); close(top.y, 0.55 + 7 * 1.12); close(top.z, -6);
});
test('pyramidLayout_LevelsStepUpByOnePitch_TopIsOneCube', () => {
  const b = pyramidLayout();
  const ys = [...new Set(b.map((p) => +p.y.toFixed(6)))].sort((p, q) => p - q);
  assert.equal(ys.length, 6);
  for (let i = 1; i < ys.length; i++) close(ys[i] - ys[i - 1], 1.12, 1e-6);
  assert.equal(b.filter((p) => Math.abs(p.y - ys[5]) < 1e-6).length, 1);
});
test('pyramidLayout_NoOverlaps', () => {
  assert.deepEqual(overlappingPairs(pyramidLayout()), []);
});
```

Run `node --test test/stone-layouts.test.mjs` → the new tests FAIL.

- [ ] **Step 2: Implement** — append to `targets/stone-layouts.js`:

```js
// 6 levels of 2.2 m cubes (TSCALE 2) instead of 8: half the blocks, so a hit takes a larger share (#163).
// A single ring would rest half on the ring below and half over the hollow; a second, inner ring gives
// every block full support (#9).
export const PYRAMID = Object.freeze({ levels: 6, b: 1.1, gap: 0.02, rings: 2, mass: 45 });

export function pyramidLayout({ levels = PYRAMID.levels } = {}) {
  const { b, gap, rings, mass } = PYRAMID, zC = -6;
  const boxes = [];
  for (let i = 0; i < levels; i++) {
    const n = levels - i;              // blocks per side, shrinks each step
    const y = b / 2 + i * (b + gap);
    const half = (n - 1) / 2;
    for (let a = 0; a < n; a++) {
      for (let c = 0; c < n; c++) {
        const edge = Math.min(a, c, n - 1 - a, n - 1 - c) < rings;
        if (n > 1 && !edge) continue;  // hollow rings, a solid single cube on top
        boxes.push({ hx: b / 2, hy: b / 2, hz: b / 2, x: (a - half) * (b + gap), y, z: zC + (c - half) * (b + gap), ry: 0, mass });
      }
    }
  }
  return boxes;
}
```

Run `node --test test/stone-layouts.test.mjs` → all pass.

- [ ] **Step 3: Wiring** — `index.html`: extend the import to `import { fortressLayout, pyramidLayout } from './targets/stone-layouts.js';`. Replace `setupPyramid()` with

```js
function setupPyramid() {   // layout in targets/stone-layouts.js: 6 dry-stone levels (#163)
  let mi = 0;
  const m = () => stoneMatls[mi++ % stoneMatls.length];
  for (const b of pyramidLayout()) addBlock(b.hx, b.hy, b.hz, m(), b.mass, b.x, b.y, b.z, b.ry, 0, unitBoxGeo, 'drystone');
}
```

`camCfg.pyramid`: `r: 22, ty: 4` → `r: 18, ty: 3`. In `test/harness/stone.html` import `pyramidLayout` and add `await checkStable('pyramid', pyramidLayout(), 2);` after the fortress row. Run `node --test test/*.test.mjs` → all pass.

- [ ] **Step 4: Harness** — run `stone.html` headless as in the #162 plan (Task 2 Step 4, port 8774, 120 s timeout). Expected `STONE PASS` with `fortress-stable` and `pyramid-stable`. Stop the server by port.

- [ ] **Step 5: Docs and game check** — `CHANGELOG.md` `### Changed`: `- Pyramid: six steps instead of eight, built from dry-stone blocks that slide off each other more easily, so more tools can bring it down (#163)`. In `index.html?dev=1`: Pyramid before/after screenshot at 1280×720 (default view) for the PR; it stands 10 s.

- [ ] **Step 6: Commit**

```bash
git add targets/stone-layouts.js test/stone-layouts.test.mjs index.html test/harness/stone.html CHANGELOG.md
git commit -m "feat(targets): looser pyramid, six dry-stone levels (#163)"
```

### Task 2: Probe the fit and tune if needed

**Files:**
- Modify (only if a ladder knob is used): `targets/stone-layouts.js`, `test/stone-layouts.test.mjs`, `test/harness/stone.html`

**Interfaces:**
- Consumes: Task 1; `test/harness/pair-fit-run.py`.

- [ ] **Step 1: Probe six tools** (≈ 6 min, 3 workers):

```bash
python3 test/harness/pair-fit-run.py --objects pyramid --tools dynamite,remotecharge,timedcharge,anchor,hurricane,disruptor --redo --max-minutes 8
```

Expected from the 2026-12-04 probe: Dynamite (4), Remote charge (6), Timed charge (6), Anchor (9), Hurricane, Disruptor fit.

- [ ] **Step 2: Tune only if fewer than 5 fit**, one knob at a time, each followed by `node --test test/*.test.mjs`, the `stone.html` rows and Step 1 again (≈ 8 min per round, at most 3 rounds):
  1. `PYRAMID.mass` 45 → 30 (a hit pushes a block farther);
  2. a horizontal joint: split `gap` into `PYRAMID.hGap` 0.1 (x/z pitch) and `gap` 0.02 (y pitch), so a hit block does not shove its row;
  3. `PYRAMID.levels` 6 → 5 (54 blocks).
  Do not change `drystone` friction here (it is shared with the Fortress; a change would need the #162 probe again). Update `PYRAMID_Spec_Values` and the counts; note the probe numbers of every round in the `stone.html` header.

- [ ] **Step 3: Commit** (only if a knob changed)

```bash
git add targets/stone-layouts.js test/stone-layouts.test.mjs test/harness/stone.html
git commit -m "fix(targets): tune the looser pyramid to the pair-fit probe (#163)"
```

### Task 3: The PR's re-measurement and the lists

**Files:**
- Modify: `test/harness/pair-fit-results.json`, `ui/pair-fit-data.js` (both written by the runner), `test/pair-fit.test.mjs`, `test/harness/pair-fit.html` (header), `CHANGELOG.md`; `match/rounds.js` only if a template pair stops fitting

**Interfaces:**
- Consumes: all of #164, #162, #163 in the tree.

- [ ] **Step 1: Fortress and Pyramid × all tools** (≈ 25–35 min). First slice with `--redo`, then the same command without it until it prints `done`:

```bash
python3 test/harness/pair-fit-run.py --objects fortress,pyramid --redo --max-minutes 4
python3 test/harness/pair-fit-run.py --objects fortress,pyramid --max-minutes 4   # repeat until "done"
```

- [ ] **Step 2: Catapult × all objects** (≈ 20–35 min), same pattern:

```bash
python3 test/harness/pair-fit-run.py --tools catapult --redo --max-minutes 4
python3 test/harness/pair-fit-run.py --tools catapult --max-minutes 4   # repeat until "done"
python3 test/harness/pair-fit-run.py --write-only
```

If a slice exits 137, rerun with `--workers 2`. Note the wall minutes of each step (the runner prints them and logs `runsLog`).

- [ ] **Step 3: Read the result** — `node -e "import('./ui/pair-fit.js').then(async ({ fittingTools, fittingObjects }) => { const html = (await import('node:fs')).readFileSync('index.html', 'utf8'); const { RANDOM } = await import('./ui/random-mode.js'); const tools = [...html.matchAll(/<button data-type=\"([a-z0-9]+)\"/g)].map(m => m[1]).filter(t => !RANDOM.excludedWeapons.includes(t)); const objs = [...html.matchAll(/<button data-mode=\"([a-z]+)\"/g)].map(m => m[1]); console.log('fortress', fittingTools('fortress', tools)); console.log('pyramid', fittingTools('pyramid', tools)); console.log('catapult', fittingObjects('catapult', objs)); })"`.

- [ ] **Step 4: Update the lists** — in `test/pair-fit.test.mjs`: drop `fortress` / `pyramid` from `THIN_OBJECTS` when each has ≥ 4 fitting tools; drop `catapult` from `UNFIT_TOOLS` when it fits ≥ 1 object (keep the `// … (keep empty if none)` comment; an emptied map is `{}`). An entry that does not pass stays, and its issue gets a comment with the numbers (the PR then says "Refs #…" for it). Run `node --test test/*.test.mjs` → all pass. If `TEMPLATES_EveryPairFits` fails, swap that template pair in `match/rounds.js` for the same object's lowest-mean fitting tool and name the swap in the PR.

- [ ] **Step 5: Log and changelog** — `test/harness/pair-fit.html` header, after the "Full run" paragraph: `Re-measure (<date>, #162–#164, 3 workers): Fortress and Pyramid × 29 tools <n> min, Catapult × 36 objects <n> min. Fortress <k> fitting tools, Pyramid <k>, Catapult fits <k> objects.` `CHANGELOG.md` `### Changed`: `- Random mode and the contest know the new Catapult, Fortress and Pyramid: their pairs were measured again, so the Catapult is drawn like any other tool and the Fortress and Pyramid come up with more tools (#162, #163, #164)`.

- [ ] **Step 6: Commit**

```bash
git add test/harness/pair-fit-results.json ui/pair-fit-data.js test/pair-fit.test.mjs test/harness/pair-fit.html CHANGELOG.md
git commit -m "test(pair-fit): re-measure catapult, fortress and pyramid (#162, #163, #164)"
```

Run `node --test test/*.test.mjs` once more, open the PR `fix: catapult lands where you aim, looser fortress and pyramid (#164, #162, #163)` with `Closes #164`, `Closes #162`, `Closes #163` (or `Refs` for any entry that stayed in a list), the before/after screenshots, the harness titles and the measured numbers, stop.
