# Fortress Looser Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Rebuild the Fortress looser so at least 4–5 tools bring it to 90 % down in ≤ 10 tries: 80 % size (`F` 3 → 2.4), slim corner towers (2 m blocks, mass 50), and blocks of a new slippery `drystone` material; same 85 pieces, same look, still standing 10 s untouched.

**Architecture:** The Fortress layout moves from `setupFortress` in `index.html` into a pure module `targets/stone-layouts.js` (`FORTRESS`, `fortressLayout(opts)`), which reproduces today's layout with today's parameters (refactor guard). `physics/materials.js` gains `drystone`; `addBlock` takes a material. A crashcat harness `test/harness/stone.html` proves the new Fortress stands with every body awake. A runner probe on six tools decides whether the tuning ladder is needed.

**Tech Stack:** Vanilla ES modules, three.js 0.160, crashcat 0.0.5 via `physics/backend-crashcat.js`, `node --test`, headless Chromium + Playwright (harness and `test/harness/pair-fit-run.py`).

**Spec:** `docs/superpowers/specs/2026-12-04-issue-162-fortress-looser-design.md`

## Global Constraints

- One PR with #164 and #163; this plan runs **second** (after the catapult plan). The full re-measurement (Fortress × all tools, ≈ 10–15 min of the PR's ≈ 1 h run) and the `THIN_OBJECTS` update happen once in `docs/superpowers/plans/2026-12-04-issue-163-pyramid-looser.md`, Task 3.
- Never hand-edit `ui/pair-fit-data.js`; never lower `FIT` rules.
- Every measurement or harness run under `systemd-run --user --scope -q -p MemoryMax=2G -p MemorySwapMax=0` (the runner does this itself); foreground; stop servers by port.
- Colosseum and the APK buildings keep `masonry`; their code paths stay byte-identical.
- Docs in English; CHANGELOG under `## [Unreleased]` → `### Changed`.
- Every commit ends with the repo's usual trailer lines if the session provides them.

## Review Focus

- **Refactor guard:** `fortressLayout({ F: 3, towerHalf: 1.5, towerMass: 100 })` equals the boxes today's `setupFortress` emits, in the same order (stone colours alternate as before).
- **Materials:** only Fortress (and Pyramid in #163) pass `'drystone'`; `addBlock`'s default stays `'masonry'`.
- **Stability:** the harness wakes every body before the 10 s; a pass with sleeping bodies proves nothing.
- **Tuning discipline:** at most the three ladder knobs, one at a time, each followed by the stability row and the six-tool probe.

---

### Task 1: Layout module and dry-stone material

**Files:**
- Create: `targets/stone-layouts.js`, `test/stone-layouts.test.mjs`
- Modify: `physics/materials.js`, `test/materials.test.mjs`

**Interfaces:**
- Produces: `FORTRESS`, `fortressLayout({ F, towerHalf, towerMass } = {})` → `[{ hx, hy, hz, x, y, z, ry, mass }]` (base units, `z` includes zC −8, `mass` before `MASONRY_MASS_SCALE`); material `'drystone'`.

- [ ] **Step 1: Write the failing tests** — `test/stone-layouts.test.mjs`:

```js
// Stone objects built from loose dry-stone blocks (#162 Fortress, #163 Pyramid).
// Spec: docs/superpowers/specs/2026-12-04-issue-162-fortress-looser-design.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { FORTRESS, fortressLayout } from '../targets/stone-layouts.js';
import { overlappingPairs } from './layout-geometry.mjs';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const TODAY = { F: 3, towerHalf: 1.5, towerMass: 100 };   // setupFortress before #162

test('FORTRESS_Spec_Values', () => {
  assert.deepEqual({ ...FORTRESS }, { F: 2.4, courses: 4, towerHalf: 1.0, towerMass: 50 });
});
test('fortressLayout_85Pieces_TodayAndNew', () => {
  assert.equal(fortressLayout(TODAY).length, 85);
  assert.equal(fortressLayout().length, 85);
});
test('fortressLayout_TodaysParameters_ReproduceSetupFortress', () => {
  const b = fortressLayout(TODAY);
  const f0 = b[0];   // front wall, course 0, left brick
  close(f0.hx, 1.65); close(f0.hy, 0.75); close(f0.hz, 0.63); close(f0.x, -4.95); close(f0.y, 0.75); close(f0.z, -1.4);
  assert.equal(f0.mass, 60); assert.equal(f0.ry, 0);
  const lintel = b[28];
  close(lintel.hx, 6.6); close(lintel.y, 0.75 + 2 * 1.52); close(lintel.z, -1.4); assert.equal(lintel.mass, 90);
  const cap = b[69];   // first tower's turned cap
  close(cap.hx, 0.78); close(cap.y, 4 * 2.18 + 0.81); close(cap.ry, Math.PI / 4); assert.equal(cap.mass, 30);
  const tower = b[65];
  close(tower.hx, 1.5); close(tower.x, -(6.6 + 0.63 + 1.5 + 0.002)); assert.equal(tower.mass, 100);
});
test('fortressLayout_New_SmallerSlimTowers', () => {
  const b = fortressLayout();
  close(b[0].hx, 1.32); close(b[0].hy, 0.6); close(b[0].z, -8 + 5.28);
  const tower = b[65];
  close(tower.hx, 1.0); close(tower.hz, 1.0); close(tower.hy, 1.08); assert.equal(tower.mass, 50);
});
test('fortressLayout_NoOverlaps', () => {
  assert.deepEqual(overlappingPairs(fortressLayout()), []);
  assert.deepEqual(overlappingPairs(fortressLayout(TODAY)), []);
});
```

In `test/materials.test.mjs` add

```js
test('contactFor_Drystone_SlipperierThanMasonry', () => {   // #162/#163: looser Fortress and Pyramid
  assert.deepEqual(contactFor('drystone', 'drystone'), { friction: 0.15, restitution: 0.0 });
  assert.deepEqual(contactFor('drystone', 'ground'), { friction: 0.3, restitution: 0.0 });
  assert.deepEqual(contactFor('drystone', 'ball'), contactFor('masonry', 'ball'));
  assert.deepEqual(contactFor('drystone', 'heavy'), contactFor('masonry', 'heavy'));
});
```

and change `CONTACT_PAIRS_HasThirtySixPairs` to `CONTACT_PAIRS_HasFortyPairs` with `40`.

- [ ] **Step 2: Run** — `node --test test/stone-layouts.test.mjs test/materials.test.mjs` → FAIL (module missing, pairs missing).

- [ ] **Step 3: Implement** — `targets/stone-layouts.js`:

```js
// Stone objects from loose dry-stone blocks (#162 Fortress, #163 Pyramid). Each layout returns
// { hx, hy, hz, x, y, z, ry, mass } boxes in base units, z including the object's zC; index.html scales
// them by TSCALE (addBlock) and applies MASONRY_MASS_SCALE to mass. Pure: no THREE, no DOM.
// Spec: docs/superpowers/specs/2026-12-04-issue-162-fortress-looser-design.md

// 80 % of the pre-#162 size (F 3) with slim towers: pieces fall instead of holding each other in
export const FORTRESS = Object.freeze({ F: 2.4, courses: 4, towerHalf: 1.0, towerMass: 50 });

export function fortressLayout({ F = FORTRESS.F, towerHalf = FORTRESS.towerHalf, towerMass = FORTRESS.towerMass } = {}) {
  const zC = -8, S = 2.2 * F, courses = FORTRESS.courses;
  const BL = 1.1 * F, BH = 0.5 * F, BD = 0.42 * F;
  const xs = [-1.65 * F, -0.55 * F, 0.55 * F, 1.65 * F];
  // nothing may overlap (#9): the gate lintel spans the whole course, side-wall bricks fit between the
  // front and back walls, the corner towers stand clear of the wall ends
  const sideBL = (2 * S - BD - 0.004) / 4;
  const lintelHalf = 2 * BL;
  const boxes = [];
  const emit = (hx, hy, hz, mass, x, y, z, ry = 0) => boxes.push({ hx, hy, hz, x, y, z, ry, mass });
  for (let c = 0; c < courses; c++) {
    const y = BH / 2 + c * (BH + 0.02);
    for (let j = 0; j < 4; j++) {   // front wall (+z) with the gate opening under the lintel
      if ((j === 1 || j === 2) && c < 3) continue;
      if (c === 2) continue;        // the lintel replaces course 2
      emit(BL / 2, BH / 2, BD / 2, 60, xs[j], y, zC + S);
    }
    if (c === 2) emit(lintelHalf, BH / 2, BD / 2, 90, 0, y, zC + S);
    for (let j = 0; j < 4; j++) {   // back, left, right walls
      const sideZ = (j - 1.5) * sideBL;
      emit(BL / 2, BH / 2, BD / 2, 60, xs[j], y, zC - S);
      emit(sideBL / 2, BH / 2, BD / 2, 60, -S, y, zC + sideZ, Math.PI / 2);
      emit(sideBL / 2, BH / 2, BD / 2, 60, S, y, zC + sideZ, Math.PI / 2);
    }
  }
  const topY = courses * (BH + 0.02) + 0.45 + 0.02;   // battlements: cubes on the wall tops, every other brick
  for (const p of [-1.65 * F, 0.55 * F]) {
    emit(0.45, 0.45, 0.45, 12, p, topY, zC + S);
    emit(0.45, 0.45, 0.45, 12, p, topY, zC - S);
    emit(0.45, 0.45, 0.45, 12, -S, topY, zC + p);
    emit(0.45, 0.45, 0.45, 12, S, topY, zC + p);
  }
  const T = S + BD / 2 + towerHalf + 0.002;           // corner towers: 4 blocks and a turned cap
  for (const [tx, tz] of [[-T, -T], [T, -T], [-T, T], [T, T]]) {
    for (let k = 0; k < 4; k++) emit(towerHalf, 1.08, towerHalf, towerMass, tx, 1.08 + k * (2.16 + 0.02), zC + tz);
    emit(0.78, 0.78, 0.78, 30, tx, 4 * (2.16 + 0.02) + 0.78 + 0.03, zC + tz, Math.PI / 4);
  }
  return boxes;
}
```

`physics/materials.js`: append `'drystone'` to `MATERIALS`; after the four `masonry` pairs add

```js
  // dry-stone blocks (#162/#163): Fortress and Pyramid pieces slide off each other instead of holding
  // each other in; tools meet them like masonry
  ['drystone', 'drystone', { friction: 0.15, restitution: 0.0 }],
  ['drystone', 'ground', { friction: 0.3, restitution: 0.0 }],
  ['drystone', 'ball', { friction: 0.4, restitution: 0.2 }],
  ['drystone', 'heavy', { friction: 0.5, restitution: 0.05 }],
```

- [ ] **Step 4: Run** — `node --test test/*.test.mjs` → all pass.

- [ ] **Step 5: Commit**

```bash
git add targets/stone-layouts.js test/stone-layouts.test.mjs physics/materials.js test/materials.test.mjs
git commit -m "feat(targets): fortress layout module and dry-stone material (#162)"
```

### Task 2: Game wiring and stability harness

**Files:**
- Modify: `index.html` (import, `addBlock`, `setupFortress`, `camCfg.fortress`), `README.md`, `CHANGELOG.md`
- Create: `test/harness/stone.html`

**Interfaces:**
- Consumes: Task 1 exports; `addBlock`, `stoneMatls`, `MASONRY_MASS_SCALE`.
- Produces: `test/harness/stone.html` with `buildStone(ctx, boxes, S)` and `checkStable(name, boxes, S)` for #163 to reuse.

- [ ] **Step 1: addBlock material** — `index.html:1195`: signature `function addBlock(hx, hy, hz, matl3, mass, x, y, z, ry, rz, geo = unitBoxGeo, material = 'masonry')`, and `material: 'masonry',` in its `phys.addBody` → `material,`.

- [ ] **Step 2: setupFortress** — import after the `apk-layouts.js` import: `import { fortressLayout } from './targets/stone-layouts.js';`. Replace the body of `setupFortress()` with

```js
function setupFortress() {   // layout in targets/stone-layouts.js; dry-stone so the walls do not hold each other in (#162)
  let mi = 0;
  const m = () => stoneMatls[mi++ % stoneMatls.length];
  for (const b of fortressLayout()) addBlock(b.hx, b.hy, b.hz, m(), b.mass, b.x, b.y, b.z, b.ry, 0, unitBoxGeo, 'drystone');
}
```

`camCfg.fortress`: `r: 34, ty: 5` → `r: 28, ty: 4` (keep the other fields). Run `node --test test/*.test.mjs` → all pass.

- [ ] **Step 3: Harness** — `test/harness/stone.html` (head, styles and `row()` from `test/harness/cones.html`, title `Stone`; header comment: builds the dry-stone objects with `addBlock`'s body spec on crashcat, wakes every body and checks they stand 10 s; title `STONE PASS/FAIL`; leave a line for the measured numbers):

```js
import { createCrashcatBackend } from '../../physics/backend-crashcat.js';
import { fortressLayout } from '../../targets/stone-layouts.js';

const DT = 1 / 60, MASONRY_MASS_SCALE = 0.25;   // index.html addBlock
let cc;
async function fresh() {
  cc ??= await import('https://esm.sh/crashcat@0.0.5');
  const phys = createCrashcatBackend(cc);
  phys.addBody({ shape: { kind: 'ground' }, mass: 0, material: 'ground', position: { x: 0, y: 0, z: 0 }, isStatic: true });
  return { phys, pieces: [] };
}
function buildStone(ctx, boxes, S) {   // addBlock's body spec, scaled like TSCALE
  for (const b of boxes) {
    const home = { x: b.x * S, y: b.y * S, z: b.z * S };
    const q = { x: 0, y: Math.sin(b.ry / 2), z: 0, w: Math.cos(b.ry / 2) };
    const body = ctx.phys.addBody({
      shape: { kind: 'box', halfExtents: [b.hx * S, b.hy * S, b.hz * S] }, mass: b.mass * MASONRY_MASS_SCALE,
      startAsleep: true, material: 'drystone', position: home, quaternion: q,
      linearDamping: 0.15, angularDamping: 0.3, sleepSpeedLimit: 0.3, sleepTimeLimit: 0.5,
    });
    ctx.pieces.push({ body, home, q });
  }
}
const moved = (p) => { const b = p.body.position; return Math.hypot(b.x - p.home.x, b.y - p.home.y, b.z - p.home.z); };
const isDown = (p) => {   // the game's rule (index.html, animate)
  const q = p.body.quaternion;
  return moved(p) > 0.45 || Math.abs(q.x * p.q.x + q.y * p.q.y + q.z * p.q.z + q.w * p.q.w) < 0.93;
};
async function checkStable(name, boxes, S) {
  const ctx = await fresh();
  buildStone(ctx, boxes, S);
  for (const p of ctx.pieces) ctx.phys.wake(p.body);
  for (let f = 0; f < 10 / DT; f++) ctx.phys.step(DT);
  const worst = Math.max(...ctx.pieces.map(moved)), down = ctx.pieces.filter(isDown).length;
  row(worst < 0.02 && down === 0, `${name}-stable`, `${ctx.pieces.length} pieces, all woken: max displacement after 10 s ${worst.toFixed(4)} (< 0.02), down ${down} (0)`);
  ctx.phys.destroy();
}
async function main() {
  await checkStable('fortress', fortressLayout(), 1);
  out.innerHTML = lines.join('\n');
  document.title = allPass ? 'STONE PASS' : 'STONE FAIL';
}
main().catch(e => { out.textContent = 'ERROR ' + e.stack; document.title = 'STONE FAIL'; });
```

- [ ] **Step 4: Run it headless** — serve on 8774, the Playwright runner of the #164 plan (Task 3 Step 2) on `http://127.0.0.1:8774/test/harness/stone.html`, 120 s timeout, under the 2 GB cap. Expected `STONE PASS`, row `fortress-stable`. Stop the server by port. If it fails, do not tune here: Task 3's ladder knobs are the only allowed changes, and the stable row must pass with the chosen ones.

- [ ] **Step 5: Docs** — `README.md` harness list: `` `test/harness/stone.html` checks that the dry-stone objects (Fortress, Pyramid) stand still for 10 s with every block woken (title `STONE PASS`/`FAIL`). `` `CHANGELOG.md` `### Changed`: `- Fortress: built a little smaller from dry-stone blocks that slide off each other more easily, with slimmer corner towers, so more tools can bring it down (#162)`.

- [ ] **Step 6: Game check** — `index.html?dev=1`, Fortress: before/after screenshot at 1280×720 (default view) for the PR; it stands for 10 s; a dynamite throw at the gate leaves pieces tumbling.

- [ ] **Step 7: Commit**

```bash
git add index.html test/harness/stone.html README.md CHANGELOG.md
git commit -m "feat(targets): looser fortress, smaller with slim towers on dry-stone (#162)"
```

### Task 3: Probe the fit and tune if needed

**Files:**
- Modify (only if a ladder knob is used): `targets/stone-layouts.js`, `physics/materials.js`, `test/stone-layouts.test.mjs`, `test/materials.test.mjs`
- Results written by the runner: `test/harness/pair-fit-results.json` (do not commit from this task; Task 3 of #163 redoes these pairs)

**Interfaces:**
- Consumes: Task 2's game and harness; `test/harness/pair-fit-run.py`.

- [ ] **Step 1: Probe six tools** (≈ 5 min, 3 workers):

```bash
python3 test/harness/pair-fit-run.py --objects fortress --tools dynamite,remotecharge,timedcharge,disruptor,anchor,hurricane --redo --max-minutes 8
```

Count the fitting ones (mean tries ≤ 10, `meanTries` of `ui/pair-fit.js`) from the printed runs. Expected from the 2026-12-04 probe: Dynamite, Remote charge, Timed charge, Disruptor, Hurricane fit; Anchor near (86 % after 10).

- [ ] **Step 2: Tune only if fewer than 5 fit**, one knob at a time, each followed by `node --test test/*.test.mjs`, the `stone.html` row and Step 1 again (≈ 7 min per round, at most 3 rounds):
  1. `drystone`/`drystone` friction 0.15 → 0.1 (the walls slide apart sooner);
  2. `FORTRESS.F` 2.4 → 2.2 (probe: same fits as 2.4, explosions reach farther);
  3. `FORTRESS.towerMass` 50 → 35 (towers topple from a near blast).
  Update `FORTRESS_Spec_Values` / `contactFor_Drystone_*` to the chosen values and note the probe numbers of every round in the `stone.html` header. Never fewer tower blocks (the aim falls back to the gate lintel, spec A2).

- [ ] **Step 3: Commit** (only if a knob changed)

```bash
git add targets/stone-layouts.js physics/materials.js test/stone-layouts.test.mjs test/materials.test.mjs test/harness/stone.html
git commit -m "fix(targets): tune the looser fortress to the pair-fit probe (#162)"
```

Continue with `docs/superpowers/plans/2026-12-04-issue-163-pyramid-looser.md`; its Task 3 re-measures the Fortress against all tools and removes `fortress` from `THIN_OBJECTS` when at least 4 tools fit.
