# Pair Fit Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Random mode (all `vary` variants, *New objects only*) and the contest's random rounds draw only object + tool pairs that fit: the tool brings the object to 90 % down in ≤ 10 tries on average, measured with the real game in a headless harness.

**Architecture:** A pure module `ui/pair-fit.js` decides fit from a generated, measured matrix `ui/pair-fit-data.js` (runs per pair, no levels). `nextPair()` gets an optional `fits(object, tool)` filter; `index.html` and `match/rounds.js` pass it. A dev-only fit mode in `index.html` (`?dev=1&fit=1`: virtual clock, no drawing, `window.__bsFit`) lets `test/harness/pair-fit.html` throw at the centre of an object at full power; `test/harness/pair-fit-run.py` screens all pairs in two stages and writes the results.

**Tech Stack:** Vanilla ES modules, three.js 0.160, crashcat 0.0.5, `node --test`, headless Chromium + Playwright (Python) for the harness.

**Spec:** `docs/superpowers/specs/2026-12-03-issue-142-pair-fit-design.md`

## Delivery: three parts

The pipeline agent has a 30-minute wall clock; the measurement takes hours.

- **Part 1** (Tasks 1–2, pipeline): rules and wiring with an empty data file, so nothing changes for players yet. PR `feat(modes): random pairs follow the fit data, part 1 (#142)`.
- **Part 2** (Tasks 3–4, pipeline): fit mode in `index.html`, harness page, runner, one smoke run. PR `test(harness): pair-fit measurement, part 2 (#142)`.
- **Part 3** (Tasks 5–6, **local maintainer session**, not the pipeline): the full measurement run in the background, then the data, the data tests, the template fixes and the docs. PR `feat(modes): measured pair fit, part 3 (#142)` with `Closes #142`.

Never start a later part in an earlier part's run. Parts 1 and 2 PR bodies say "Part 3 (the measurement) runs in a local session".

## Amendment 2026-12-04 (user decision): optimized measurement, one local session

The user changed the measurement before it was built. Where this section and the tasks below
disagree, **this section wins**; the spec's "Clock and fast-forward", "Screening … with an early
stop", "Time estimate" and "Where it runs" sections are updated to match.

- **Delivery:** all three parts in one local session and **one PR**
  `feat(modes): random mode only draws object and tool pairs that fit (#142)` (`Closes #142`),
  committed task by task. The measurement runs in that session in the foreground.
- **Task 3, clock:** the head script also makes `Date.now()` virtual and replaces `setTimeout`,
  `setInterval`, `clearTimeout`, `clearInterval` with virtual timers (run by the clock tick). It
  exposes `window.__fitClock = { tick(), now(), stopFrames() }`; in frame-locked mode the
  `requestAnimationFrame` wrapper ticks once per frame (dedupe on the timestamp), after
  `stopFrames()` it no longer ticks or calls callbacks.
- **Task 3, hook:** `__bsFit` gains `fastForward()` (stops the game's rAF loop: `animate()` no
  longer reschedules itself, `__fitClock.stopFrames()`) and `advance(n)` (n × { `__fitClock.tick()`,
  `animate()` }). `state().busy` also covers `wells` (gravity well, #145) and `transits` (beamer,
  #143). Wiring tests: `index_Animate_NoRescheduleInFastForward`
  (`if (!fitFastForward) requestAnimationFrame(animate);`) and the clock test also checks
  `Date.now` and `setTimeout`.
- **Task 4, harness:** `pair-fit.html?…&drive=ff|raf` (default `ff`). In `ff` the waits are frame
  loops (`advance(1)`, check, yield every ~50 ms real); in `raf` they poll the virtual clock as in
  the original plan. The early stop is `stopEarly({ object, tries, share })` from a new pure module
  `test/harness/pair-fit-rules.js` (`EARLY_STOP = { afterTries: 3, belowShare: 0.1 }`, Jenga
  exempt), unit-tested in `test/pair-fit.test.mjs`; a stopped run reports `tries: -cap` and
  `stoppedAfter: n`.
- **Task 4, runner:** `pair-fit-run.py` starts one static server (`--port`, default 8795) and up to
  `--workers 3` worker processes, each `XDG_RUNTIME_DIR=/run/user/1000 systemd-run --user --scope
  -q -p MemoryMax=2G -p MemorySwapMax=0 python3 test/harness/pair-fit-run.py --page …` (one
  Chromium, one page, one object × a chunk of tools, JSON on stdout). `--no-cap` runs workers
  without systemd-run. New flag `--equiv`: 3 pairs × 3 runs with `drive=raf` and `drive=ff`,
  prints both and the verdicts; the result goes into the harness header.
- **Task 5:** calibrate first (`--calibrate --workers 3`). If the extrapolation for all pairs is
  more than 2 h, **stop and report** instead of measuring; target < 1 h. Then the full run in the
  **foreground** (not `nohup`, no background monitor).
- **Tools:** all tools of the random pool on `main` (29 with Beamer and Gravity well; Tractor is
  excluded like Paintball, Magneto, Harpoon and Heavy net). The Wave (#152) does not exist yet.

## Global Constraints

- No new dependencies, no build step. `ui/pair-fit.js` and `ui/random-mode.js` import nothing from THREE or the DOM; `ui/random-mode.js` does **not** import `ui/pair-fit.js` (the filter is passed in).
- `ui/pair-fit-data.js` is generated by the runner only; never edit it by hand (also not to make a test pass).
- The fit mode is dev-only: everything in it sits behind `?dev=1&fit=1`; without both parameters the game behaves exactly as before.
- Glossary words (`docs/glossary.md`) in everything a player sees and in PR/issue text: object, tool, tries, down, pair; no "shoot", "weapon", "target", "destroyed". Code identifiers (`weapon`, `targetMode`, `shots`) stay.
- Memory: every browser run on agent-dev under `XDG_RUNTIME_DIR=/run/user/1000 systemd-run --user --scope -q -p MemoryMax=2G -p MemorySwapMax=0` (one scope per worker); without a user bus run directly with one worker. Exit 137 → fewer workers, never a higher cap.
- Servers are stopped by their process handle or by port (`ss -ltnp 'sport = :8771'` → kill that pid), never with `pkill -f`.
- Docs in English; CHANGELOG under `## [Unreleased]` → `### Added`. Every commit ends with the session's trailer lines if it provides them.

## Review Focus

- **Fit wins over no-repeat**: when only one tool fits, `vary: 'tool'` may draw it again; the whole pool is used only when nothing fits (Task 1).
- **Unmeasured = fits** at runtime; the coverage test (Task 6) is what forces a measurement.
- **Virtual clock**: one animation frame = exactly 1/30 s of game time; the dedupe on the rAF timestamp must keep several callbacks in one frame from advancing it twice (Task 3).
- **No drawing still raycasts**: `scene.updateMatrixWorld()` replaces the render in fit mode, or Lightning / Spyglass miss (Task 3).
- **Aim**: the standing piece nearest to the centre of the standing pieces' box, at power 1, `mouseNDC` set for the beam and area tools (Task 3).
- **Honest data**: the runner's stage rules match the spec; known bad pairs and templates are checked, never patched in the data.

---

## Part 1 — rules and wiring

### Task 1: Fit rules and the `fits` filter in `nextPair`

**Files:**
- Create: `ui/pair-fit.js`, `ui/pair-fit-data.js`
- Create: `test/pair-fit.test.mjs`
- Modify: `ui/random-mode.js` (`nextPair`), `test/random-mode.test.mjs`

**Interfaces:**
- Produces: `FIT = { maxMeanTries: 10, minToolsPerObject: 3 }`, `runTries(r)`, `meanTries(runs)`, `isMeasured(object, tool, data)`, `fits(object, tool, data = PAIR_FIT_DATA)`, `fittingTools(object, tools, data)`, `fittingObjects(tool, objects, data)`; `PAIR_FIT_DATA = { measured, objects: { [object]: { [tool]: number[] } } }`; `nextPair({ …, fits })`.

- [ ] **Step 1: Write the failing tests** — `test/pair-fit.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FIT, runTries, meanTries, isMeasured, fits, fittingTools, fittingObjects } from '../ui/pair-fit.js';
import { PAIR_FIT_DATA } from '../ui/pair-fit-data.js';

// fixture: o1+t1 easy, o1+t2 never down in 10, o1+t3 borderline that misses, o2+t1 exactly 10
const DATA = { measured: '2026-12-04', objects: { o1: { t1: [3], t2: [-10], t3: [8, 12, -15] }, o2: { t1: [10, 10, 10], t2: [5] } } };

test('FIT_Spec_TenTriesThreeTools', () => { assert.deepEqual({ ...FIT }, { maxMeanTries: 10, minToolsPerObject: 3 }); });
test('runTries_DownAfterN_N', () => { assert.equal(runTries(4), 4); });
test('runTries_NotDownAfterN_CountsNPlusOne', () => { assert.equal(runTries(-10), 11); assert.equal(runTries(-15), 16); });
test('meanTries_MixedRuns_Average', () => { assert.equal(meanTries([8, 12, -15]), 12); assert.equal(meanTries([3]), 3); });
test('fits_MeanAtMostTen_True', () => {
  assert.equal(fits('o1', 't1', DATA), true);
  assert.equal(fits('o2', 't1', DATA), true);   // exactly 10 on average still fits
});
test('fits_MeanAboveTen_False', () => {
  assert.equal(fits('o1', 't2', DATA), false);
  assert.equal(fits('o1', 't3', DATA), false);
});
test('fits_Unmeasured_True', () => {
  assert.equal(fits('o1', 't9', DATA), true);
  assert.equal(fits('o9', 't1', DATA), true);
  assert.equal(isMeasured('o1', 't9', DATA), false);
  assert.equal(isMeasured('o1', 't1', DATA), true);
});
test('fittingTools_KeepsPoolOrder_DropsMisses', () => {
  assert.deepEqual(fittingTools('o1', ['t3', 't9', 't2', 't1'], DATA), ['t9', 't1']);
});
test('fittingObjects_KeepsPoolOrder_DropsMisses', () => {
  assert.deepEqual(fittingObjects('t2', ['o1', 'o2', 'o9'], DATA), ['o2', 'o9']);
});
test('PAIR_FIT_DATA_Shape_EveryRunANonZeroInteger', () => {
  for (const [o, tools] of Object.entries(PAIR_FIT_DATA.objects)) {
    for (const [t, runs] of Object.entries(tools)) {
      assert.ok(Array.isArray(runs) && runs.length >= 1, `${o}+${t}`);
      for (const r of runs) assert.ok(Number.isInteger(r) && r !== 0, `${o}+${t}: ${r}`);
    }
  }
});
```

Append to `test/random-mode.test.mjs` (it already has `seeded`, `fixed`):

```js
// #142: fixture fit, a: x y, b: z, c: nothing
const FITS = { a: ['x', 'y'], b: ['z'], c: [] };
const fitsFx = (t, w) => FITS[t].includes(w);
const ABC = ['a', 'b', 'c'], XYZ = ['x', 'y', 'z'];

test('nextPair_FitsBoth_500Rounds_OnlyFittingPairsNoRepeats', () => {
  const rng = seeded(11);
  let last = nextPair({ targets: ABC, weapons: XYZ, last: undefined, rng, fits: fitsFx });
  for (let i = 0; i < 500; i++) {
    const next = nextPair({ targets: ABC, weapons: XYZ, last, rng, fits: fitsFx });
    assert.ok(fitsFx(next.target, next.weapon), `round ${i}: ${next.target}+${next.weapon}`);
    assert.notEqual(next.target, last.target, `round ${i}`);
    assert.notEqual(next.weapon, last.weapon, `round ${i}`);
    last = next;
  }
});
test('nextPair_FitsTool_OnlyToolsThatFitTheObject', () => {
  for (const v of [0, 0.5, 0.999]) {
    assert.equal(nextPair({ targets: ABC, weapons: XYZ, last: { target: 'a', weapon: 'x' }, rng: fixed(v), vary: 'tool', fits: fitsFx }).weapon, 'y');
  }
});
test('nextPair_FitsToolOnlyOneFits_RepeatsTheFittingTool', () => {
  assert.deepEqual(nextPair({ targets: ABC, weapons: XYZ, last: { target: 'b', weapon: 'z' }, rng: fixed(0), vary: 'tool', fits: fitsFx }), { target: 'b', weapon: 'z' });
});
test('nextPair_FitsToolNothingFits_WholePool', () => {
  assert.equal(nextPair({ targets: ABC, weapons: XYZ, last: { target: 'c', weapon: 'x' }, rng: fixed(0), vary: 'tool', fits: fitsFx }).weapon, 'y');
});
test('nextPair_FitsObject_OnlyObjectsTheToolFits', () => {
  assert.deepEqual(nextPair({ targets: ABC, weapons: XYZ, last: { target: 'b', weapon: 'x' }, rng: fixed(0.999), vary: 'object', fits: fitsFx }), { target: 'a', weapon: 'x' });
});
test('nextPair_FitsBothNoObjectFits_WholePool', () => {
  const none = () => false;
  const pair = nextPair({ targets: ABC, weapons: XYZ, last: { target: 'a', weapon: 'x' }, rng: fixed(0), fits: none });
  assert.deepEqual(pair, { target: 'b', weapon: 'y' });
});
test('nextPair_NoFits_SameAsBefore', () => {
  const a = nextPair({ targets: ABC, weapons: XYZ, last: { target: 'a', weapon: 'x' }, rng: sequence(0.4, 0.7) });
  const b = nextPair({ targets: ABC, weapons: XYZ, last: { target: 'a', weapon: 'x' }, rng: sequence(0.4, 0.7), fits: () => true });
  assert.deepEqual(a, { target: 'b', weapon: 'z' });
  assert.deepEqual(b, a);
});
```

- [ ] **Step 2: Run** — `node --test test/pair-fit.test.mjs test/random-mode.test.mjs` → FAIL (`ui/pair-fit.js` missing; the fit tests draw non-fitting pairs).

- [ ] **Step 3: Implement** — `ui/pair-fit-data.js` (placeholder until Task 5 generates it):

```js
// Generated by test/harness/pair-fit-run.py from test/harness/pair-fit-results.json (#142). Do not edit.
// A run: n > 0 = 90 % down after n tries; -n = not down after n tries (counts as n + 1).
export const PAIR_FIT_DATA = Object.freeze({
  measured: null,
  objects: {},
});
```

`ui/pair-fit.js`:

```js
// Pair fit (#142): which tool can bring which object to 90 % down in at most 10 tries on average,
// from the measured matrix in pair-fit-data.js (generated by test/harness/pair-fit-run.py).
// Pure: no DOM, no THREE. Spec: docs/superpowers/specs/2026-12-03-issue-142-pair-fit-design.md
import { PAIR_FIT_DATA } from './pair-fit-data.js';

export const FIT = Object.freeze({ maxMeanTries: 10, minToolsPerObject: 3 });

// a run: n > 0 down after n tries; -n not down after n tries, counts as n + 1
export const runTries = (r) => (r > 0 ? r : 1 - r);
export function meanTries(runs) {
  return runs.reduce((sum, r) => sum + runTries(r), 0) / runs.length;
}
export function isMeasured(object, tool, data = PAIR_FIT_DATA) {
  return Boolean(data.objects[object]?.[tool]?.length);
}
// an unmeasured pair fits: a new object or tool is never locked out (test/pair-fit.test.mjs makes
// sure it gets measured before merge)
export function fits(object, tool, data = PAIR_FIT_DATA) {
  if (!isMeasured(object, tool, data)) return true;
  return meanTries(data.objects[object][tool]) <= FIT.maxMeanTries;
}
export function fittingTools(object, tools, data = PAIR_FIT_DATA) {
  return tools.filter((t) => fits(object, t, data));
}
export function fittingObjects(tool, objects, data = PAIR_FIT_DATA) {
  return objects.filter((o) => fits(o, tool, data));
}
```

In `ui/random-mode.js` replace `nextPair` (and extend the comment above it):

```js
// the fixed side is last's (the current selection); the random side uses rng, target before weapon.
// #142: fits(target, weapon) keeps only pairs that fit; it wins over "no repeat" (one fitting tool
// may come again), and the whole pool is used only when nothing fits
const ALL_FIT = () => true;
const orAll = (some, all) => (some.length ? some : all);
export function nextPair({ targets, weapons, last, rng, vary = 'both', fits = ALL_FIT }) {
  if (!VARIES.includes(vary)) throw new Error('random mode: unknown vary ' + vary);
  let target = last?.target;
  if (vary === 'object') {
    target = pickOther(orAll(targets.filter((t) => fits(t, last.weapon)), targets), last.target, rng);
  } else if (vary === 'both') {
    const fitting = targets.filter((t) => weapons.some((w) => fits(t, w)));
    const fresh = fitting.filter((t) => weapons.some((w) => w !== last?.weapon && fits(t, w)));
    target = pickOther(orAll(fresh, orAll(fitting, targets)), last?.target, rng);
  }
  const weapon = vary === 'object' ? last.weapon : pickOther(orAll(weapons.filter((w) => fits(target, w)), weapons), last?.weapon, rng);
  return { target, weapon };
}
```

- [ ] **Step 4: Run** — `node --test test/*.test.mjs` → all pass (the old `nextPair_*` tests unchanged).

- [ ] **Step 5: Commit**

```bash
git add ui/pair-fit.js ui/pair-fit-data.js ui/random-mode.js test/pair-fit.test.mjs test/random-mode.test.mjs
git commit -m "feat(modes): pair fit rules and a fit filter for random pairs (#142)"
```

### Task 2: Random mode and contest rounds use the filter

**Files:**
- Modify: `index.html` (import, `nextRandomPair()`), `match/rounds.js` (`buildRound`, `randomPairs`)
- Test: `test/rounds.test.mjs`, `test/pair-fit.test.mjs` (wiring)

**Interfaces:**
- Consumes: `fits` (Task 1).
- Produces: `buildRound({ source, count, targets, weapons, rng, fits })` (`fits` optional, default `fits` from `ui/pair-fit.js`).

- [ ] **Step 1: Failing tests** — append to `test/rounds.test.mjs`:

```js
test('buildRound_RandomWithFits_OnlyFittingPairs', () => {
  const ok = { a: ['x'], b: ['y'], c: ['x', 'y'] };
  const fits = (t, w) => ok[t].includes(w);
  const pairs = buildRound({ source: 'random', count: 10, targets: ['a', 'b', 'c'], weapons: ['x', 'y'], rng: seeded(5), fits });
  for (const p of pairs) assert.ok(fits(p.target, p.weapon), `${p.target}+${p.weapon}`);
});
test('buildRound_TemplateWithFits_Unfiltered', () => {
  assert.deepEqual(buildRound({ source: 'warmup', fits: () => false })[0], { target: 'barrels', weapon: 'basketball' });
});
test('rounds_ImportsPairFit', () => {
  assert.match(readFileSync(new URL('../match/rounds.js', import.meta.url), 'utf8'), /import \{ fits as pairFits \} from '\.\.\/ui\/pair-fit\.js';/);
});
```

Append to `test/pair-fit.test.mjs` (add `import { readFileSync } from 'node:fs';` at the top):

```js
// ---- wiring in index.html (text checks, like test/whats-new.test.mjs) ----
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('index_ImportsFits', () => {
  assert.match(html, /import \{ fits as pairFits \} from '\.\/ui\/pair-fit\.js';/);
});
test('index_NextRandomPair_PassesFits', () => {
  assert.match(html, /function nextRandomPair\(\) \{[\s\S]*?nextPair\(\{[^}]*fits: pairFits[^}]*\}\)/);
});
```

- [ ] **Step 2: Run** — `node --test test/rounds.test.mjs test/pair-fit.test.mjs` → FAIL.

- [ ] **Step 3: Implement**
  - `match/rounds.js`: after the `random-mode.js` import add `import { fits as pairFits } from '../ui/pair-fit.js';`. Change `buildRound` to `export function buildRound({ source, count, targets, weapons, rng, fits = pairFits })`, call `randomPairs(clampCount(count), targets, weapons, rng, fits)`, and in `randomPairs(count, targets, weapons, rng, fits)` pass `fits` to `nextPair({ targets, weapons, last, rng, fits })`. Extend the comment over `buildRound`: `#142: random pairs only fit (ui/pair-fit.js); templates are checked by test/pair-fit.test.mjs`.
  - `index.html`: after the line `import { RANDOM, nextPair, … } from './ui/random-mode.js';` add `import { fits as pairFits } from './ui/pair-fit.js';`. In `nextRandomPair()` change the `nextPair` call to `nextPair({ targets, weapons: weaponPool(allWeapons(), shownWeapons()), last, rng: Math.random, vary: randomVary, fits: pairFits })`. Add `#142: only pairs that fit (ui/pair-fit.js).` to the comment block above `let randomMode`.
  - The contest call (`buildRound({ source, count, targets: shownTargets(), … })`) needs no change: the default `fits` applies.

- [ ] **Step 4: Run** — `node --test test/*.test.mjs` → all pass. Open `index.html` in a browser (or headless): 🎲 → Both random three times, Next pair twice: no console error (the data is still empty, so every pair fits).

- [ ] **Step 5: Commit**

```bash
git add index.html match/rounds.js test/rounds.test.mjs test/pair-fit.test.mjs
git commit -m "feat(modes): random mode and contest rounds draw fitting pairs (#142)"
```

---

## Part 2 — measurement tooling

### Task 3: Fit mode in `index.html` (virtual clock, no drawing, `__bsFit`)

**Files:**
- Modify: `index.html` (top of `<head>`, before `function animate()`, the render call in `animate()`, after the `window.__bsRandom` line)
- Test: `test/pair-fit.test.mjs` (wiring)

**Interfaces:**
- Consumes: `setAmmo`, `selectTarget`, `jengaShoot`, `syncJengaToggle`, `stopRandomMode`, `stopAutoPlay`, `barrels`, `balls`, `hurricanes`, `jengaOver`, `shots`, `camera`, `mouseNDC`, `shootBall`, `detonateRemoteCharges`, `piecesMaxSpeed`, `isDestroyed`, `targetMode`, `devAudio` (all existing).
- Produces: `window.__bsFit = { pick(object, tool), aimPoint(), throwAt(), boom(), render(on), state() }` with `state()` → `{ shots, down, total, destroyed, maxSpeed, busy }`; with `?dev=1&fit=1`, `performance.now()` is game time (1000/30 ms per frame).

- [ ] **Step 1: Failing wiring tests** — append to `test/pair-fit.test.mjs`:

```js
test('index_FitClock_FirstInHead_OnlyWithDevAndFit', () => {
  const head = html.slice(html.indexOf('<head>'), html.indexOf('<link rel="icon"'));
  assert.match(head, /<script>[\s\S]*fit=1[\s\S]*dev=1[\s\S]*performance\.now = \(\) => v;[\s\S]*v \+= 1000 \/ 30;[\s\S]*<\/script>/);
});
test('index_FitHook_DevOnly', () => {
  assert.match(html, /if \(devAudio && \/\[\?&\]fit=1\\b\/\.test\(location\.search\)\) window\.__bsFit = \{/);
});
test('index_Animate_SkipsRenderInFitMode', () => {
  assert.match(html, /if \(fitNoRender\) scene\.updateMatrixWorld\(\);\s*else renderer\.render\(scene, camera\);/);
});
```

- [ ] **Step 2: Run** — `node --test test/pair-fit.test.mjs` → FAIL.

- [ ] **Step 3: Virtual clock** — directly after `<head>` (before `<link rel="icon" …>`) add:

```html
<script>
// ?dev=1&fit=1 (#142): the pair-fit harness runs the game on a virtual clock. Every animation frame
// is exactly 1/30 s of game time, so throws, fuses, the hurricane, the 12 s projectile cull and the
// settle waits run in simulated time at any headless frame rate. Callbacks of one frame share its
// timestamp, so the clock advances once per frame.
if (/[?&]fit=1\b/.test(location.search) && /[?&]dev=1\b/.test(location.search)) {
  let v = 0, lastT = -1;
  const raf = window.requestAnimationFrame.bind(window);
  performance.now = () => v;
  window.requestAnimationFrame = (cb) => raf((t) => { if (t !== lastT) { lastT = t; v += 1000 / 30; } cb(v); });
}
</script>
```

- [ ] **Step 4: No drawing** — directly before `function animate() {` add `let fitNoRender = false;   // ?dev=1&fit=1 (#142): __bsFit.render(false) skips drawing`. In `animate()` replace `  renderer.render(scene, camera);` with:

```js
  if (fitNoRender) scene.updateMatrixWorld();   // raycasts (Lightning, Spyglass …) still need the matrices
  else renderer.render(scene, camera);
```

- [ ] **Step 5: The hook** — after the `if (devAudio) window.__bsRandom = …` line add:

```js
// ?dev=1&fit=1 (#142): test/harness/pair-fit.html measures which tool fits which object through this.
// One try = aim at the standing piece nearest to the centre of the standing pieces, full power.
if (devAudio && /[?&]fit=1\b/.test(location.search)) window.__bsFit = {
  pick(object, tool) {
    if (!targetEl.querySelector(`button[data-mode="${object}"]`)) throw new Error('pair-fit: unknown object ' + object);
    if (!ammoEl.querySelector(`button[data-type="${tool}"]`)) throw new Error('pair-fit: unknown tool ' + tool);
    stopRandomMode(); stopAutoPlay();
    setAmmo(tool);
    selectTarget(object);   // resets: fresh object, shots 0
    if (object === 'jenga') { jengaShoot = true; syncJengaToggle(); }   // throw, not push, like random mode
  },
  aimPoint() {
    const up = barrels.filter((b) => !b.down);
    const pts = (up.length ? up : barrels).map((b) => new THREE.Vector3(b.body.position.x, b.body.position.y, b.body.position.z));
    const centre = new THREE.Box3().setFromPoints(pts).getCenter(new THREE.Vector3());
    return pts.reduce((best, p) => (p.distanceTo(centre) < best.distanceTo(centre) ? p : best));
  },
  throwAt() {
    const p = window.__bsFit.aimPoint();
    const ndc = p.clone().project(camera);
    mouseNDC.set(ndc.x, ndc.y);   // Lightning, Hurricane, Laser and Disruptor aim with the mouse ray
    shootBall(p.clone().sub(camera.position).normalize(), 1);
  },
  boom: () => detonateRemoteCharges(),
  render(on) { fitNoRender = !on; },
  state() {
    const down = barrels.filter((b) => b.down).length;
    return {
      shots, down, total: barrels.length,
      destroyed: isDestroyed({ mode: targetMode, down, total: barrels.length, towerFell: jengaOver }),
      maxSpeed: piecesMaxSpeed(),
      busy: hurricanes.length > 0 || balls.some((b) => (b.type === 'grenade' || b.type === 'timedcharge') && !b.exploded),
    };
  },
};
```

- [ ] **Step 6: Run** — `node --test test/*.test.mjs` → all pass. Quick browser check (Playwright, swiftshader flags as in Task 4): open `index.html?dev=1&fit=1`, wait for `window.__bsFit`, read `performance.now()` twice 2 s apart: it grows by about frames × 33.3 ms; `__bsFit.pick('barrels','cannonball'); __bsFit.throwAt();` then after 3 s game time `state().down > 0`. Then `index.html` without the parameters: `window.__bsFit` is undefined and `performance.now` is native.

- [ ] **Step 7: Commit**

```bash
git add index.html test/pair-fit.test.mjs
git commit -m "test(harness): dev fit mode with virtual clock and throw hook (#142)"
```

### Task 4: Harness page and runner, smoke run

**Files:**
- Create: `test/harness/pair-fit.html`, `test/harness/pair-fit-run.py`

**Interfaces:**
- Consumes: `window.__bsFit` (Task 3), `SETTLE` (`ui/random-mode.js`), `isRemoteType` (`weapons/charges.js`).
- Produces: `pair-fit.html?object=<id>&tools=<a,b>&runs=<n>&cap=<n>` → title `PAIR-FIT PASS` / `PAIR-FIT FAIL`, `window.__fitResults = { object, fps, runs, cap, results: { [tool]: [{ tries, down, total, share, simS }] } }`; runner CLI `--objects`, `--tools`, `--workers`, `--chunk`, `--port`, `--redo`, `--calibrate`, `--write-module`, `--write-only` (regenerate `ui/pair-fit-data.js`, measure nothing).

- [ ] **Step 1: Harness page** — `test/harness/pair-fit.html`, same `<head>`, styles and `#out` as `test/harness/vases.html`, title `Pair fit`, plus an `<iframe id="game" width="1280" height="720"></iframe>` after `#out` (1280×720 = the desktop camera framing). Header comment: what one try is (spec "What one try is"), the stage rules live in the runner, the title, and later the calibration numbers (Task 5). Script:

```js
import { SETTLE } from '../../ui/random-mode.js';
import { isRemoteType } from '../../weapons/charges.js';

const q = new URLSearchParams(location.search);
const object = q.get('object'), tools = (q.get('tools') || '').split(',').filter(Boolean);
const runs = Number(q.get('runs') || 1), cap = Number(q.get('cap') || 10);
const out = document.getElementById('out'), frame = document.getElementById('game');
const realWait = (ms) => new Promise((r) => setTimeout(r, ms));
let fw, fit;
const simNow = () => fw.performance.now() / 1000;   // the game's virtual clock = simulated seconds
async function simWait(sec, done = () => false) {
  const t0 = simNow();
  while (simNow() - t0 < sec && !done()) await realWait(20);
}
async function load() {
  const ready = new Promise((r) => frame.addEventListener('load', r, { once: true }));
  frame.src = '../../index.html?dev=1&fit=1';
  await ready;
  fw = frame.contentWindow;
  const t0 = performance.now();
  while (!fw.__bsFit) {
    if (performance.now() - t0 > 60000) throw new Error('no __bsFit after 60 s');
    await realWait(100);
  }
  fit = fw.__bsFit;
  fit.render(false);
}
// one try: throw, Boom 1 s later for remote charges, then until down, or still for 0.5 s
// (at least 0.8 s after the throw), at most 6 s
async function oneTry(tool) {
  fit.throwAt();
  const t0 = simNow();
  if (isRemoteType(tool)) { await simWait(1); fit.boom(); }
  let lastDown = fit.state().down, quietSince = simNow();
  while (simNow() - t0 < 6) {
    const s = fit.state();
    if (s.destroyed) return;
    if (s.down !== lastDown || s.busy || s.maxSpeed >= SETTLE.restSpeed) { lastDown = s.down; quietSince = simNow(); }
    else if (simNow() - t0 >= 0.8 && simNow() - quietSince >= 0.5) return;
    await realWait(20);
  }
}
async function oneRun(tool) {
  fit.pick(object, tool);
  await simWait(1);   // the fresh object settles
  const t0 = simNow();
  let tries = 0;
  while (tries < cap && !fit.state().destroyed) { tries++; await oneTry(tool); }
  if (!fit.state().destroyed) await simWait(3, () => fit.state().destroyed);   // pieces still falling count
  const s = fit.state();
  return { tries: s.destroyed ? tries : -tries, down: s.down, total: s.total, share: +(s.down / s.total).toFixed(3), simS: +(simNow() - t0).toFixed(1) };
}
try {
  if (!object || !tools.length) throw new Error('usage: ?object=<id>&tools=<a,b>&runs=<n>&cap=<n>');
  await load();
  const r0 = performance.now(), s0 = simNow();
  const results = {};
  for (const tool of tools) {
    results[tool] = [];
    for (let i = 0; i < runs; i++) results[tool].push(await oneRun(tool));
    out.textContent = JSON.stringify(results, null, 1);
  }
  const fps = +(((simNow() - s0) * 30) / ((performance.now() - r0) / 1000)).toFixed(1);
  window.__fitResults = { object, fps, runs, cap, results };
  out.textContent = JSON.stringify(window.__fitResults, null, 1);
  document.title = 'PAIR-FIT PASS';
} catch (e) {
  out.textContent = 'ERROR ' + (e?.stack || e);
  document.title = 'PAIR-FIT FAIL';
}
```

- [ ] **Step 2: Runner** — `test/harness/pair-fit-run.py`:

```python
#!/usr/bin/env python3
"""Measure which tools fit which objects (#142); spec docs/superpowers/specs/2026-12-03-issue-142-pair-fit-design.md.

From the repo root, under a memory cap on agent-dev:
  systemd-run --user --scope -q -p MemoryMax=2G -p MemorySwapMax=0 python3 test/harness/pair-fit-run.py --workers 2
Stage 1: one run, at most 10 tries. Down in <= 5 -> done (fits); not down and < 50 % down -> done (no fit);
else stage 2: two more runs of at most 15 tries. Resumable: results are saved after every page; pairs
already done are skipped (--redo measures the selected pairs again). --write-module regenerates
ui/pair-fit-data.js from the results after the run; --write-only does just that.
"""
import argparse, asyncio, datetime, json, re, subprocess, sys, time
from pathlib import Path
from playwright.async_api import async_playwright

ROOT = Path(__file__).resolve().parents[2]
RESULTS = ROOT / 'test/harness/pair-fit-results.json'
MODULE = ROOT / 'ui/pair-fit-data.js'
RULE = {'maxMeanTries': 10, 'stage1Cap': 10, 'stage2Cap': 15, 'stage2Runs': 2, 'clearFit': 5, 'clearMissShare': 0.5}
FLAGS = ['--use-gl=swiftshader', '--enable-unsafe-swiftshader', '--disable-background-timer-throttling',
         '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows']

def ids():
    html = (ROOT / 'index.html').read_text()
    rm = (ROOT / 'ui/random-mode.js').read_text()
    excluded = re.findall(r"'([a-z0-9]+)'", re.search(r'excludedWeapons:\s*\[([^\]]*)\]', rm).group(1))
    objects = re.findall(r'<button data-mode="([a-z]+)"', html)
    tools = [t for t in re.findall(r'<button data-type="([a-z0-9]+)"', html) if t not in excluded]
    return objects, tools

def stage_of(entry):
    """None = not measured, 2 = needs stage 2, 'done'"""
    if not entry or not entry['runs']: return None
    runs = entry['runs']
    if len(runs) >= 1 + RULE['stage2Runs']: return 'done'
    first = runs[0]
    if 0 < first['tries'] <= RULE['clearFit']: return 'done'
    if first['tries'] < 0 and first['share'] < RULE['clearMissShare']: return 'done'
    return 2

def load():
    if RESULTS.exists(): return json.loads(RESULTS.read_text())
    return {'version': 1, 'rule': RULE, 'pages': [], 'pairs': {}}

def save(data):
    RESULTS.write_text(json.dumps(data, indent=1, sort_keys=True) + '\n')

def write_module(data):
    objects, tools = ids()
    lines = ['// Generated by test/harness/pair-fit-run.py from test/harness/pair-fit-results.json (#142). Do not edit.',
             '// A run: n > 0 = 90 % down after n tries; -n = not down after n tries (counts as n + 1).',
             'export const PAIR_FIT_DATA = Object.freeze({', f"  measured: '{data.get('measured')}',", '  objects: {']
    for o in objects:
        pairs = data['pairs'].get(o, {})
        cells = [f"{t}: [{', '.join(str(r['tries']) for r in pairs[t]['runs'])}]" for t in tools if stage_of(pairs.get(t)) == 'done']
        if cells: lines.append(f"    {o}: {{ {', '.join(cells)} }},")
    lines += ['  },', '});', '']
    MODULE.write_text('\n'.join(lines))
    print('wrote', MODULE)

async def page_run(browser, port, obj, tools, runs, cap, timeout_s):
    page = await browser.new_page(viewport={'width': 1300, 'height': 800})
    try:
        url = f'http://127.0.0.1:{port}/test/harness/pair-fit.html?object={obj}&tools={",".join(tools)}&runs={runs}&cap={cap}'
        await page.goto(url)
        await page.wait_for_function("document.title.includes('PASS')||document.title.includes('FAIL')", timeout=timeout_s * 1000)
        if 'FAIL' in await page.title(): raise RuntimeError(await page.inner_text('#out'))
        return await page.evaluate('window.__fitResults')
    finally:
        await page.close()

async def main(a):
    if a.write_only:
        write_module(load()); return
    objects, tools = ids()
    if a.calibrate: objects, tools = ['barrels', 'chimney', 'goldengate'], ['basketball', 'cannonball', 'lightning']
    if a.objects: objects = a.objects.split(',')
    if a.tools: tools = a.tools.split(',')
    data = load()
    if a.redo:
        for o in objects:
            for t in tools: data['pairs'].get(o, {}).pop(t, None)
    jobs = asyncio.Queue()
    for o in objects: jobs.put_nowait(o)
    started = time.time()
    server = subprocess.Popen([sys.executable, '-m', 'http.server', str(a.port), '--bind', '127.0.0.1'], cwd=ROOT,
                              stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    try:
        time.sleep(1)
        async with async_playwright() as p:
            browser = await p.chromium.launch(args=FLAGS)
            async def worker():
                while not jobs.empty():
                    o = jobs.get_nowait()
                    for stage, runs, cap in ((None, 1, RULE['stage1Cap']), (2, RULE['stage2Runs'], RULE['stage2Cap'])):
                        todo = [t for t in tools if stage_of(data['pairs'].get(o, {}).get(t)) == stage]
                        for i in range(0, len(todo), a.chunk):
                            chunk, t0 = todo[i:i + a.chunk], time.time()
                            res = await page_run(browser, a.port, o, chunk, runs, cap, a.timeout)
                            for t in chunk:
                                entry = data['pairs'].setdefault(o, {}).setdefault(t, {'runs': []})
                                entry['runs'] += res['results'][t]
                            data['pages'].append({'object': o, 'tools': chunk, 'runs': runs, 'cap': cap, 'fps': res['fps'],
                                                  'realS': round(time.time() - t0, 1)})
                            data['measured'] = datetime.date.today().isoformat()
                            save(data)
                            print(f"{o} {chunk} stage {stage or 1}: {[res['results'][t] for t in chunk]} fps {res['fps']} "
                                  f"{time.time() - t0:.0f}s", flush=True)
            await asyncio.gather(*(worker() for _ in range(a.workers)))
            await browser.close()
    finally:
        server.terminate(); server.wait()
    pages = [pg for pg in data['pages'] if pg['object'] in objects]
    pairs_done = sum(len(pg['tools']) for pg in pages if pg['runs'] == 1)
    if pairs_done:
        per_pair = sum(pg['realS'] for pg in pages) / pairs_done
        allo, allt = ids()
        print(f'{per_pair:.0f} s per pair (one page at a time) -> all {len(allo) * len(allt)} pairs: '
              f'{per_pair * len(allo) * len(allt) / 3600 / a.workers:.1f} h with {a.workers} workers', flush=True)
    print(f'done in {(time.time() - started) / 60:.0f} min')
    if a.write_module: write_module(data)

if __name__ == '__main__':
    ap = argparse.ArgumentParser()
    ap.add_argument('--objects'); ap.add_argument('--tools')
    ap.add_argument('--workers', type=int, default=2); ap.add_argument('--chunk', type=int, default=4)
    ap.add_argument('--port', type=int, default=8771); ap.add_argument('--timeout', type=int, default=7200)
    ap.add_argument('--redo', action='store_true'); ap.add_argument('--calibrate', action='store_true')
    ap.add_argument('--write-module', action='store_true'); ap.add_argument('--write-only', action='store_true')
    asyncio.run(main(ap.parse_args()))
```

  The per-pair extrapolation divides by workers; with 2 workers on 4 cores the real speed-up is below 2, so treat it as a lower bound.

- [ ] **Step 3: Smoke run** — from the repo root:

```bash
systemd-run --user --scope -q -p MemoryMax=2G -p MemorySwapMax=0 \
  python3 test/harness/pair-fit-run.py --objects barrels,chimney --tools basketball,slingshot --workers 1 \
  || python3 test/harness/pair-fit-run.py --objects barrels,chimney --tools basketball,slingshot --workers 1
```

  (Use the fallback only when `systemd-run` reports no user bus; a 137 is a real cap hit.) Expected: four lines, `barrels` + `basketball` down in a few tries, `chimney` + `slingshot` not down after 10 (negative). Both pages report an `fps`. Then **delete** `test/harness/pair-fit-results.json` again (smoke data is not the measurement). If Playwright/Chromium is unavailable, say so in the PR body and leave the step to the reviewer; do not mark it done.

- [ ] **Step 4: Commit**

```bash
git add test/harness/pair-fit.html test/harness/pair-fit-run.py
git commit -m "test(harness): pair-fit measurement page and runner (#142)"
```

---

## Part 3 — measurement and data (local session)

### Task 5: Calibrate, measure all pairs, generate the data

**Files:**
- Create (generated): `test/harness/pair-fit-results.json`, `ui/pair-fit-data.js` (overwrites the placeholder)
- Modify: `test/harness/pair-fit.html` (header comment: calibration and run numbers)

Runs on agent-dev in the background (hours). Not in the pipeline.

- [ ] **Step 1: Calibrate** — `systemd-run --user --scope -q -p MemoryMax=2G -p MemorySwapMax=0 python3 test/harness/pair-fit-run.py --calibrate --workers 1`. It measures 3 objects (light, heavy, the heaviest bridge) × 3 tools and prints seconds per pair and the extrapolation. Record fps per object and the estimate in the harness header. The spec expects ≈ 55 s per pair (≈ 15 h on one page, 7–8 h with 2 workers).
  - Estimate ≤ 16 h with 2 workers: go on with Step 2.
  - Above: run in object waves over several nights (`--objects` lists of about 12), the run resumes; do **not** loosen the stage rules to save time.
  - Swiftshader frames still slow with `render(false)`: check in a page that `fitNoRender` is true (a drawn frame per tick means the hook was not reached).

- [ ] **Step 2: Full run in the background** — from the repo root:

```bash
nohup systemd-run --user --scope -q -p MemoryMax=2G -p MemorySwapMax=0 \
  python3 test/harness/pair-fit-run.py --workers 2 > "$TMPDIR/pair-fit-run.log" 2>&1 &
```

  (`$TMPDIR` or the session scratchpad.) Arm a monitor on the log instead of watching. On exit 137 restart with `--workers 1`; on a page FAIL read the error in the log, fix the harness, and restart (finished pairs are kept). Check `free -g` once at the start: do not start it while the box has less than 3 GB available.

- [ ] **Step 3: Review the results** — when the run is done, print a summary (a short Python one-off reading the JSON): per object the fitting tools (mean ≤ 10), per tool the objects it fits, and the stage-2 pairs. Check:
  1. `chimney` + `slingshot` and `gate` + `soccerball` do not fit. If one does, re-run that pair with `--objects chimney --tools slingshot --redo` once; if it still fits, **stop** and report it (the harness then does not reflect play; do not edit the data).
  2. Objects with fewer than 3 fitting tools and tools that fit no object: note them for Task 6.
  3. Pairs with `share` 0 on every run for a tool that otherwise fits most objects: the throw probably misses (aim). Check one in a headful browser before accepting.

- [ ] **Step 4: Generate the module** — `python3 test/harness/pair-fit-run.py --write-only` (no browser, no cap needed). Then `node --test test/*.test.mjs` → all pass (the shape test checks the generated file).

- [ ] **Step 5: Commit**

```bash
git add test/harness/pair-fit-results.json ui/pair-fit-data.js test/harness/pair-fit.html
git commit -m "feat(modes): measured pair-fit data for all objects and tools (#142)"
```

### Task 6: Data tests, templates, docs

**Files:**
- Modify: `test/pair-fit.test.mjs`, `match/rounds.js` (`TEMPLATES`, only failing pairs), `ui/strings.js` (`help.tx.random`, `random.title`), `README.md`, `CHANGELOG.md`, `AGENT-NOTES.md`

**Interfaces:**
- Consumes: `PAIR_FIT_DATA` (Task 5), `RANDOM.excludedWeapons`, `TEMPLATES`.

- [ ] **Step 1: Data tests** — append to `test/pair-fit.test.mjs` (add the imports `RANDOM` from `../ui/random-mode.js` and `TEMPLATES` from `../match/rounds.js`):

```js
// ---- the measured data (#142): index.html is the source of truth for which ids exist ----
const modes = [...html.matchAll(/<button data-mode="([a-z]+)"/g)].map((m) => m[1]);
const types = [...html.matchAll(/<button data-type="([a-z0-9]+)"/g)].map((m) => m[1]);
const measuredTools = types.filter((t) => !RANDOM.excludedWeapons.includes(t));
const objs = PAIR_FIT_DATA.objects;
// objects or tools the measurement left thin, each with its follow-up issue (keep empty if none)
const THIN_OBJECTS = {};   // e.g. { chimney: '#150' }
const UNFIT_TOOLS = {};

test('data_EveryObjectAndToolMeasured_RunPairFitRunForNewIds', () => {
  for (const o of modes) {
    for (const t of measuredTools) {
      assert.ok(isMeasured(o, t), `${o} + ${t} has no measurement: python3 test/harness/pair-fit-run.py --objects ${o} --tools ${t} --write-module`);
    }
  }
});
test('data_NoStaleIds', () => {
  for (const o of Object.keys(objs)) {
    assert.ok(modes.includes(o), `${o} is no data-mode`);
    for (const t of Object.keys(objs[o])) assert.ok(measuredTools.includes(t), `${o}: ${t} is no measured data-type`);
  }
});
test('data_EveryObject_AtLeastThreeFittingTools', () => {
  for (const o of modes) {
    const n = fittingTools(o, measuredTools).length;
    if (THIN_OBJECTS[o]) assert.ok(n >= 1, `${o} (${THIN_OBJECTS[o]}): ${n}`);
    else assert.ok(n >= FIT.minToolsPerObject, `${o}: only ${n} fitting tools`);
  }
});
test('data_EveryTool_FitsAtLeastOneObject', () => {
  for (const t of measuredTools) {
    if (!UNFIT_TOOLS[t]) assert.ok(fittingObjects(t, modes).length >= 1, `${t} fits no object`);
  }
});
test('data_KnownBadPairs_DoNotFit', () => {
  assert.equal(fits('chimney', 'slingshot'), false);   // Kamin + Steinschleuder (issue #142)
  assert.equal(fits('gate', 'soccerball'), false);     // Tor + Fussball (issue #142 comment)
});
test('TEMPLATES_EveryPairFits', () => {
  for (const tpl of TEMPLATES) {
    for (const [o, t] of tpl.pairs) assert.ok(fits(o, t), `template ${tpl.id}: ${o} + ${t} does not fit (mean ${objs[o]?.[t] ? meanTries(objs[o][t]).toFixed(1) : '?'})`);
  }
});
```

- [ ] **Step 2: Run** — `node --test test/pair-fit.test.mjs`. Expected: coverage, stale and known-bad pass; the template test lists the template pairs that do not fit.

- [ ] **Step 3: Fix what the data shows**
  - **Templates:** for each failing pair keep the object and replace the tool with one that fits it (`fittingTools(o, measuredTools)`), suits the template's theme (`warmup` balls, `stone` heavy, `demolition` blasting, `frames` mixed, `bridges` heavy) and is not already in that template. List every change in the PR body.
  - **Thin objects / unfit tools:** do not lower `FIT.minToolsPerObject` and do not edit data. Open one issue per object or tool (`fix(targets): <object> has only n fitting tools (#142 measurement)`), add it to `THIN_OBJECTS` / `UNFIT_TOOLS` with the issue number, and name them in the PR body.
  - Rerun → all pass.

- [ ] **Step 4: Words and docs**
  - `ui/strings.js`: `help.tx.random` append `; only pairs that fit` / `; nur Paare, die passen` before the closing quote of each; `random.title` EN `Random mode: choose what comes at random, only pairs that fit; the next pair when 90 % is down and everything is still`, DE `Zufallsmodus: wählen, was zufällig kommt, nur Paare, die passen; das nächste Paar, wenn 90 % umgefallen sind und alles ruhig ist`.
  - `README.md` Random mode row: after "Paintball, Magneto, Harpoon and Heavy net are left out." add "Only pairs that fit come up: the tool must bring the object to 90 % down in at most 10 tries on average, measured for every pair (`test/harness/pair-fit-run.py`)." Contest row: "Random rounds only use pairs that fit."
  - `CHANGELOG.md` `### Added`: `- Random mode and the contest's random rounds only draw pairs that fit: every object and tool pair was measured in a headless run with the real physics (aimed at the middle, full power), and a pair fits when the tool brings the object to 90 % down in at most 10 tries on average, so Chimney + Slingshot or Gate + Soccerball no longer come up; Next pair rolls under the same rule (#142)`. Name changed template pairs in the same entry.
  - `AGENT-NOTES.md`: a section `## New objects and tools: measure the pair fit` — a new `data-mode` or `data-type` fails `test/pair-fit.test.mjs` until `python3 test/harness/pair-fit-run.py --objects <id> --write-module` (or `--tools <id>`) has run under the memory cap; a new object takes about 25 min (one page at a time), a new tool about 17 min with 2 workers; commit the results JSON and `ui/pair-fit-data.js`.
  - `node --test test/*.test.mjs` → all pass (including `test/glossary.test.mjs` and `test/strings.test.mjs`).

- [ ] **Step 5: Game check** — serve the repo, open `index.html` (1280×720): 🎲 → Both random, press Next pair 10 times and note the pairs: none is a pair the data says does not fit (check with `node -e` and `fits`). 🎲 → Random tool on Chimney: 10 × Next pair, only fitting tools. Contest → Random, start: the pairs on the board fit.

- [ ] **Step 6: Commit**

```bash
git add test/pair-fit.test.mjs match/rounds.js ui/strings.js README.md CHANGELOG.md AGENT-NOTES.md
git commit -m "feat(modes): random pairs fit, templates checked against the measurement (#142)"
```
