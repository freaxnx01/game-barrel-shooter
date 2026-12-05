# Crate Wall Object Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Crate Wall" object to Barrel Blast: six columns of six light wooden crates (0.8 m cubes, one deep) in the Stacks group, with a wooden knock, a stability harness and a pair-fit measurement against all tools so random mode draws it with many tools.

**Architecture:** A pure module `targets/crates.js` holds the layout (no THREE, no DOM, `node --test`); a `crate` contact material. `index.html` builds one box body per crate via `addTargetBody` (like the dominoes) with a canvas wood texture in three tints; the existing `wood` impact kind gives the sound. A headless harness proves the wall stands and that hits (also on the bottom row) knock crates down; the pair-fit runner measures Crate Wall × all tools on the offload host `agent-jobs`.

**Tech Stack:** Vanilla ES modules, three.js 0.160 (import map in `index.html`), crashcat 0.0.5 via `physics/backend-crashcat.js`, `node --test`, headless Chromium + Playwright for the harness and the pair-fit runner.

**Spec:** `docs/superpowers/specs/2026-12-05-issue-169-crate-wall-design.md`

## Global Constraints

- No new dependencies; no build step. `targets/crates.js` imports nothing from THREE or the DOM.
- Base units in the module; `index.html` multiplies by `TSCALE` (2 for `cratewall`, the default for modes not listed at `buildTargets`). World = ×2.
- Glossary words in everything a player sees (`docs/glossary.md`): object, tool, piece, tries, down; no "shoot", "target", "destroyed", "weapon".
- Mode id `cratewall` (the tests read ids with `[a-z]+`: no digits, no hyphen), button right after "Tyre Wall" in the Stacks group, `target.cratewall` = Crate Wall / Kistenwand, `hud.cratesDown` = Crates down / Kisten umgefallen, `TARGETS_ADDED.cratewall` in `ui/whats-new.js`.
- If the user picked other answers to the spec's Decisions (layout, size, look, sound, name), apply them to the constants and strings below; the task structure stays.
- Never edit `ui/pair-fit-data.js` by hand: it is written by `test/harness/pair-fit-run.py`.
- Memory: every headless job runs under a cap (`systemd-run --user --scope -q -p MemoryMax=2G -p MemorySwapMax=0`); the pair-fit measurement runs on `ssh agent-jobs`, not on agent-dev, when that host is reachable.
- Docs in English; CHANGELOG under `## [Unreleased]` → `### Added`.
- Every commit ends with the repo's usual trailer lines if the session provides them.

## Review Focus

- **Not too stable** (the #162/#163 lesson): the `hit-bottom` harness row (Task 3) and the probe subset (Task 4) must show that ground-row crates can be pushed off their spot; the full measurement (Task 5) must reach ≥ 15 fitting tools (aim 18).
- **Stands when woken**: 36 boxes on `penetrationSlop` 0.1; `stable` (< 0.02 m) and `no-creep` (< 0.002 m) rows, Task 3.
- **Pieces count right**: every crate is a `barrels[]` entry via `addTargetBody`, nothing else is built, so the counter reads "Crates down n / 36" and `clearTargets` removes everything (no extra list to clear).
- **Pair-fit data is generated**: `test/harness/pair-fit-results.json` and `ui/pair-fit-data.js` come from the runner (Task 5), `measured` date updated, no hand edits; `node --test test/pair-fit.test.mjs` passes.
- **Collision with #170 (barrel wall)**: same lines in `index.html` (Stacks buttons, `camCfg`, imports), `ui/strings.js`, `ui/whats-new.js`, `physics/materials.js` pair count and the pair-fit files. Whichever lands second rebases and re-runs `--write-only`.
- **Portrait framing**: 4.84 m wide, 4.8 m tall; check the 390×844 screenshot (Task 2).

---

### Task 1: Layout module and crate material

**Files:**
- Create: `targets/crates.js`
- Test: `test/crates.test.mjs`
- Modify: `physics/materials.js` (`MATERIALS`, end of `CONTACT_PAIRS`)
- Test: `test/materials.test.mjs` (`CONTACT_PAIRS_HasFortyPairs`)

**Interfaces:**
- Consumes: `overlappingPairs(boxes)`, `unsupported(boxes)` from `test/layout-geometry.mjs`.
- Produces: `CRATE`, `cratePitch()`, `crateWallSize()` → `{ width, height, depth }`, `crateWallLayout()` → `[{ index, col, row, x, y, z, hx, hy, hz, ry, look, brace }]` (base units, y = centre); material `'crate'`.

- [ ] **Step 1: Write the failing test** — `test/crates.test.mjs`:

```js
// Crate wall layout (#169). Spec: docs/superpowers/specs/2026-12-05-issue-169-crate-wall-design.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRATE, cratePitch, crateWallSize, crateWallLayout } from '../targets/crates.js';
import { overlappingPairs, unsupported } from './layout-geometry.mjs';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const wall = () => crateWallLayout();
const at = (col, row) => wall().find(c => c.col === col && c.row === row);

test('CRATE_Spec_SixBySixOneDeep', () => {
  assert.equal(CRATE.edge, 0.4); assert.equal(CRATE.cols, 6); assert.equal(CRATE.rows, 6);
  assert.equal(CRATE.mass, 1.5); assert.equal(CRATE.zC, -6);
  assert.deepEqual(CRATE.looks, ['pine', 'honey', 'weathered']);
});
test('crateWallLayout_36Crates_BottomRowFirst_LeftToRight', () => {
  assert.equal(wall().length, 36);
  wall().forEach((c, i) => { assert.equal(c.index, i); assert.equal(c.row, Math.floor(i / 6)); assert.equal(c.col, i % 6); });
});
test('crateWallLayout_BottomRowOnTheGround_EachRowOneEdgeUp', () => {
  for (const c of wall()) close(c.y - CRATE.edge / 2, c.row * CRATE.edge);
});
test('crateWallLayout_CentredOnX_AtZC_ColumnsOnePitchApart', () => {
  for (let row = 0; row < 6; row++) close(wall().filter(c => c.row === row).reduce((s, c) => s + c.x, 0), 0);
  for (const c of wall()) close(c.z, CRATE.zC);
  close(cratePitch(), CRATE.edge + CRATE.gap);
  for (let col = 1; col < 6; col++) close(at(col, 0).x - at(col - 1, 0).x, cratePitch());
  for (const c of wall()) { close(c.hx, CRATE.edge / 2); close(c.hy, CRATE.edge / 2); close(c.hz, CRATE.edge / 2); close(c.ry, 0); }
});
test('crateWallLayout_NoOverlaps_EverythingSupported', () => {
  assert.deepEqual(overlappingPairs(wall()), []);
  assert.deepEqual(unsupported(wall()), []);
});
test('crateWallSize_4p84By4p8By0p8MetresInTheWorld', () => {
  const s = crateWallSize();
  close(s.width, 2.42); close(s.height, 2.4); close(s.depth, 0.4);
});
test('crateWallLayout_NoTwoTouchingCratesShareALook', () => {
  for (const c of wall()) {
    for (const [dc, dr] of [[1, 0], [0, 1]]) {
      const n = at(c.col + dc, c.row + dr);
      if (n) assert.notEqual(n.look, c.look, `${c.col}/${c.row} and ${n.col}/${n.row}`);
    }
  }
  assert.equal(at(0, 0).look, 'pine');
});
test('crateWallLayout_BraceDirectionAlternatesLikeACheckerboard', () => {
  for (const c of wall()) assert.equal(c.brace, (c.col + c.row) % 2);
});
```

In `test/materials.test.mjs` replace `test('CONTACT_PAIRS_HasFortyPairs', …)` with:

```js
test('contactFor_Crate_DryWoodThatSlides', () => {
  assert.deepEqual(contactFor('crate', 'crate'), { friction: 0.4, restitution: 0 });
  assert.deepEqual(contactFor('crate', 'ground'), { friction: 0.4, restitution: 0 });
  assert.deepEqual(contactFor('ball', 'crate'), { friction: 0.4, restitution: 0.2 });
  assert.deepEqual(contactFor('heavy', 'crate'), { friction: 0.5, restitution: 0.05 });
});
test('CONTACT_PAIRS_HasFortyFourPairs', () => assert.equal(CONTACT_PAIRS.length, 44));
```

(If #170 landed first and changed the count, add 4 to whatever the count is then.)

- [ ] **Step 2: Run them to make sure they fail**

Run: `node --test test/crates.test.mjs test/materials.test.mjs`
Expected: FAIL — `Cannot find module '../targets/crates.js'`; the crate pairs fall back to `DEFAULT_CONTACT`; 40 pairs.

- [ ] **Step 3: Implement** — `targets/crates.js`:

```js
// Pure layout module for the crate wall object (#169): six columns of six wooden crates, one
// crate deep, stacked crate on crate; the columns stand a hair apart so woken neighbours do not
// push each other. Base units, the ground at y = 0, every centre at z = zC; index.html scales by
// TSCALE 2 (a crate is a 0.8 m cube in the world). No THREE, no DOM.
// Spec: docs/superpowers/specs/2026-12-05-issue-169-crate-wall-design.md

export const CRATE = {
  edge: 0.4,          // cube edge, 0.8 m in the world
  gap: 0.004,         // between neighbouring columns (the tyre stacks' gap)
  cols: 6,
  rows: 6,
  mass: 1.5,          // light, so a ball pushes a crate out of its column
  zC: -6,
  looks: ['pine', 'honey', 'weathered'],
};

export function cratePitch() { return CRATE.edge + CRATE.gap; }

export function crateWallSize() {
  const { edge, gap, cols, rows } = CRATE;
  return { width: cols * edge + (cols - 1) * gap, height: rows * edge, depth: edge };
}

// index = row * cols + col, bottom row first; look (col + 2 row) % 3 so no two touching crates
// share a tint; brace 0 = rising to the right, 1 = falling, a checkerboard
export function crateWallLayout() {
  const { edge, cols, rows, zC, looks } = CRATE;
  const h = edge / 2, out = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      out.push({
        index: out.length, col, row,
        x: (col - (cols - 1) / 2) * cratePitch(), y: h + row * edge, z: zC,
        hx: h, hy: h, hz: h, ry: 0,
        look: looks[(col + 2 * row) % looks.length],
        brace: (col + row) % 2,
      });
    }
  }
  return out;
}
```

`physics/materials.js`: add `'crate'` to the end of `MATERIALS` and append at the end of `CONTACT_PAIRS`:

```js
  // wooden crates (#169): dry planed wood, so a hit crate slides out of its column and a ground-row
  // crate can be pushed off its spot (the wall must not be "too stable", #162/#163)
  ['crate', 'crate', { friction: 0.4, restitution: 0.0 }],
  ['crate', 'ground', { friction: 0.4, restitution: 0.0 }],
  ['crate', 'ball', { friction: 0.4, restitution: 0.2 }],
  ['crate', 'heavy', { friction: 0.5, restitution: 0.05 }],
```

- [ ] **Step 4: Run the tests** — `node --test test/*.test.mjs` → all pass.

- [ ] **Step 5: Commit**

```bash
git add targets/crates.js test/crates.test.mjs physics/materials.js test/materials.test.mjs
git commit -m "feat(targets): crate wall layout and crate material (#169)"
```

### Task 2: Game integration, texture, strings, docs

**Files:**
- Modify: `index.html` — import, Stacks button after Tyre Wall, crate texture/materials and `setupCrateWall()` after `setupTyres()`, `camCfg`
- Modify: `ui/strings.js`, `ui/whats-new.js`, `README.md`, `CHANGELOG.md`

**Interfaces:**
- Consumes: `CRATE`, `crateWallLayout` (Task 1); `addTargetBody(shapeSpec, mesh, mass, pos, quat, sound, material)`, `tr`, `counterKey` (existing); the `wood` impact voice (`playWoodKnock`) already in `IMPACT_VOICES`.

- [ ] **Step 1: Strings and what's new** — `ui/strings.js`: after `'hud.tyresDown'` add `'hud.cratesDown': ['Crates down', 'Kisten umgefallen'],   // crate wall (#169)`; after `'target.tyres'` add `'target.cratewall': ['Crate Wall', 'Kistenwand'],   // crate wall (#169)`; in `COUNTER_KEYS` add `cratewall: 'hud.cratesDown',` after `tyres: 'hud.tyresDown',`. `ui/whats-new.js` `TARGETS_ADDED`: add `cratewall: '<the day this PR is opened, YYYY-MM-DD>',` after `vases` (whoever merges on a later day sets the merge day; `test/whats-new.test.mjs` fails until the line exists).

- [ ] **Step 2: Button** — after `<button data-mode="tyres" data-i18n="target.tyres">Tyre Wall</button>` add:

```html
      <button data-mode="cratewall" data-i18n="target.cratewall">Crate Wall</button>
```

- [ ] **Step 3: Import** — after the `TYRE` import line add:

```js
import { CRATE, crateWallLayout } from './targets/crates.js';
```

- [ ] **Step 4: Build function** — directly after the closing `}` of `function setupTyres()`:

```js
// Crate wall (#169): six columns of six wooden crates, one box body per crate; a canvas texture
// per tint and brace direction (planks, a frame of battens, one diagonal brace, nail heads), the
// same on every face. The crates use the existing hollow 'wood' knock.
const CRATE_TINTS = {
  pine: { plank: '#d8b07a', frame: '#b98a4e', seam: '#6b4a26' },
  honey: { plank: '#c48a45', frame: '#9c6a30', seam: '#55361a' },
  weathered: { plank: '#9a7a58', frame: '#7a5c3e', seam: '#3f2d1c' },
};
function makeCrateTexture(tint, brace) {
  const W = 128, F = 14, c = document.createElement('canvas');
  c.width = W; c.height = W;
  const g = c.getContext('2d');
  g.fillStyle = tint.plank; g.fillRect(0, 0, W, W);
  g.fillStyle = tint.seam;   // five planks
  for (let i = 1; i < 5; i++) g.fillRect(0, (i * W) / 5 - 1, W, 2);
  g.strokeStyle = tint.seam; g.globalAlpha = 0.25; g.lineWidth = 1;   // faint grain
  for (let k = 0; k < 16; k++) {
    const y = ((k * 37) % W) + 0.5;
    g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(W / 3, y - 2, (2 * W) / 3, y + 2, W, y); g.stroke();
  }
  g.globalAlpha = 1;
  g.fillStyle = tint.frame;   // frame battens
  g.fillRect(0, 0, W, F); g.fillRect(0, W - F, W, F); g.fillRect(0, 0, F, W); g.fillRect(W - F, 0, F, W);
  g.save();   // one diagonal brace inside the frame
  g.beginPath(); g.rect(F, F, W - 2 * F, W - 2 * F); g.clip();
  g.translate(W / 2, W / 2); g.rotate(brace ? Math.PI / 4 : -Math.PI / 4);
  g.fillRect(-W * 0.75, -F / 2, W * 1.5, F);
  g.strokeStyle = tint.seam; g.lineWidth = 1.5; g.strokeRect(-W * 0.75, -F / 2, W * 1.5, F);
  g.restore();
  g.strokeStyle = tint.seam; g.lineWidth = 2;   // edges of the frame
  g.strokeRect(1, 1, W - 2, W - 2); g.strokeRect(F, F, W - 2 * F, W - 2 * F);
  g.fillStyle = '#2b2118';   // nail heads
  for (const x of [F / 2, W - F / 2]) for (const y of [F / 2, W - F / 2]) { g.beginPath(); g.arc(x, y, 2, 0, Math.PI * 2); g.fill(); }
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const crateGeo = new THREE.BoxGeometry(CRATE.edge, CRATE.edge, CRATE.edge);
const crateMatls = new Map();
function crateMatl(look, brace) {
  const key = look + brace;
  if (!crateMatls.has(key)) crateMatls.set(key, new THREE.MeshStandardMaterial({ map: makeCrateTexture(CRATE_TINTS[look], brace), roughness: 0.85, metalness: 0 }));
  return crateMatls.get(key);
}
function setupCrateWall() {
  const S = TSCALE;
  for (const c of crateWallLayout()) {
    const mesh = new THREE.Mesh(crateGeo, crateMatl(c.look, c.brace));
    mesh.scale.setScalar(S);
    addTargetBody({ kind: 'box', halfExtents: [c.hx * S, c.hy * S, c.hz * S] }, mesh, CRATE.mass, [c.x * S, c.y * S, c.z * S], null, 'wood', 'crate');
  }
}
```

- [ ] **Step 5: Camera** — in `camCfg` after the `tyres:` line add:

```js
  cratewall: { r: 9,    ty: 1.2, tz: -6, plat: false, build: setupCrateWall },
```

- [ ] **Step 6: Docs**
  - `README.md` "Switch object" row: `… / Tyre Wall / Crate Wall / Domino / Vases ·`.
  - `README.md` objects paragraph, after the tyre wall entry: `a wall of 36 wooden crates in six columns, six high, with plank faces and diagonal braces in three wood tints, that knock hollow when they tumble;`.
  - `README.md` harness list, after the `tyres.html` line: ``test/harness/cratewall.html` checks the crate wall: it stands still when woken and does not creep, a basketball into the middle knocks the crates above out, and a ground-row crate can be pushed off its spot (title `CRATEWALL PASS`/`FAIL`).`` (Task 3 creates it.)
  - `CHANGELOG.md`, first line under `## [Unreleased]` → `### Added`: `- Crate Wall object (Stacks group): six columns of six wooden crates with planks and a diagonal brace in three wood tints; a hit pushes a crate out and the column above tumbles with a hollow knock (#169)`.

- [ ] **Step 7: Run all tests** — `node --test test/*.test.mjs` → all pass **except** `data_EveryObjectAndToolMeasured_RunPairFitRunForNewIds` in `test/pair-fit.test.mjs`, which fails for `cratewall + <tool>` until Task 5 measures it. That is expected; nothing else may fail (`strings-markup`, `whats-new`, `glossary` included).

- [ ] **Step 8: Visual check** — serve the repo (`python3 -m http.server 8772` in the background), open `index.html?dev=1` in headless Chromium under the memory cap, click "Crate Wall": screenshots at 1280×720 and 390×844 with the whole wall in view and the three tints and both brace directions visible; a basketball into it must log `wood` impacts in `window.__bsAudio.impacts`, and the HUD must read "Crates down 0 / 36" before the throw. Stop the server by port (`ss -ltnp 'sport = :8772'` → kill that pid; never `pkill -f`). Attach or describe the screenshots in the PR.

- [ ] **Step 9: Commit**

```bash
git add index.html ui/strings.js ui/whats-new.js README.md CHANGELOG.md
git commit -m "feat(targets): crate wall object in the Stacks group (#169)"
```

### Task 3: Physics harness — the wall stands and falls

**Files:**
- Create: `test/harness/cratewall.html`
- Modify (only if tuning is needed): `targets/crates.js` (`CRATE.gap`, `CRATE.mass`), `physics/materials.js` crate pairs — and the unit tests that pin them

**Interfaces:**
- Consumes: Task 1 exports; backend `createCrashcatBackend(cc)` with `addBody`, `step`, `wake`, `setVelocity`, `destroy`.

- [ ] **Step 1: Write the harness** — `test/harness/cratewall.html` (same head, styles and `row()` helper as `test/harness/tyres.html`, `<title>Crate wall</title>`; header comment: builds `crateWallLayout()` on the real crashcat backend with the body spec of `addTargetBody`/`setupCrateWall` (TSCALE 2, `crate`, boxes), checks the wall stands still when woken without creeping, that a basketball into the middle knocks the crates above down and that a ground-row crate can be pushed off its spot; title `CRATEWALL PASS/FAIL`). The script:

```js
import { createCrashcatBackend } from '../../physics/backend-crashcat.js';
import { CRATE, crateWallLayout } from '../../targets/crates.js';

const DT = 1 / 60, S = 2;
let cc;
const REST = { linearDamping: 0.15, angularDamping: 0.3, sleepSpeedLimit: 0.3, sleepTimeLimit: 0.5 };
async function fresh(filter = () => true) {
  cc ??= await import('https://esm.sh/crashcat@0.0.5');
  const phys = createCrashcatBackend(cc);
  phys.addBody({ shape: { kind: 'ground' }, mass: 0, material: 'ground', position: { x: 0, y: 0, z: 0 }, isStatic: true });
  const crates = crateWallLayout().filter(filter).map(c => {
    const home = { x: c.x * S, y: c.y * S, z: c.z * S };
    const body = phys.addBody({ shape: { kind: 'box', halfExtents: [c.hx * S, c.hy * S, c.hz * S] }, mass: CRATE.mass, material: 'crate',
      startAsleep: true, position: home, quaternion: { x: 0, y: 0, z: 0, w: 1 }, ...REST });
    return { ...c, home, body };
  });
  return { phys, crates };
}
function step(ctx, seconds) { for (let f = 0; f < seconds / DT; f++) ctx.phys.step(DT); }
const moved = (c) => { const p = c.body.position; return Math.hypot(p.x - c.home.x, p.y - c.home.y, p.z - c.home.z); };
// the game's down rule (index.html): moved > 0.45 or turned so far that |q·q0| < 0.93 (q0 = identity)
const isDown = (c) => moved(c) > 0.45 || Math.abs(c.body.quaternion.w) < 0.93;
function ball(ctx, target) {   // a 2.4 kg basketball at 25 m/s from 2 m in front of the crate's centre
  const b = ctx.phys.addBody({ shape: { kind: 'sphere', radius: 0.32 }, mass: 2.4, material: 'ball',
    position: { x: target.home.x, y: target.home.y, z: target.home.z + 2 } });
  ctx.phys.setVelocity(b, 0, 0, -25);
}

async function checkStable() {
  const ctx = await fresh();
  for (const c of ctx.crates) ctx.phys.wake(c.body);
  step(ctx, 10);
  const at10 = ctx.crates.map(moved);
  const worst = Math.max(...at10), down = ctx.crates.filter(isDown).length;
  step(ctx, 10);
  const creep = Math.max(...ctx.crates.map((c, i) => moved(c) - at10[i]));
  row(worst < 0.02 && down === 0, 'stable', `max displacement after 10 s (all woken): ${worst.toFixed(4)} (< 0.02), down ${down} (0)`);
  row(creep < 0.002, 'no-creep', `largest change between 10 s and 20 s: ${creep.toFixed(4)} (< 0.002)`);
  ctx.phys.destroy();
}
async function checkHitMiddle() {
  const ctx = await fresh();
  ball(ctx, ctx.crates.find(c => c.col === 2 && c.row === 3));
  step(ctx, 5);
  const down = ctx.crates.filter(isDown).length;
  row(down >= 4, 'hit-middle', `basketball at 25 m/s into column 2, row 3: ${down} crates down (>= 4)`);
  ctx.phys.destroy();
}
// the bottom row is the risk for 90 % down: 6 of 36 stand on the ground and only 3 may stay
async function checkHitBottom() {
  const ctx = await fresh(c => c.row === 0);
  const target = ctx.crates.find(c => c.col === 2);
  ball(ctx, target);
  step(ctx, 4);
  row(isDown(target), 'hit-bottom', `bottom row only, basketball into column 2: moved ${moved(target).toFixed(2)} m, down ${isDown(target)} (true)`);
  ctx.phys.destroy();
}
async function main() {
  await checkStable();
  await checkHitMiddle();
  await checkHitBottom();
  out.innerHTML = lines.join('\n');
  document.title = allPass ? 'CRATEWALL PASS' : 'CRATEWALL FAIL';
}
main().catch(e => { out.textContent = 'ERROR ' + e.stack; document.title = 'CRATEWALL FAIL'; });
```

- [ ] **Step 2: Run it headless** — `python3 -m http.server 8771` in the background from the repo root, then the Playwright runner from `docs/superpowers/plans/2026-12-01-issue-111-domino.md` Task 3 Step 2 (`harness_run.py`, swiftshader flags, waits for PASS/FAIL in the title) on `http://localhost:8771/test/harness/cratewall.html`, under `systemd-run --user --scope -q -p MemoryMax=2G -p MemorySwapMax=0`.

Expected: `CRATEWALL PASS`, rows `stable`, `no-creep`, `hit-middle`, `hit-bottom`. Stop the server by port (`ss -ltnp 'sport = :8771'` → kill that pid; never `pkill -f`). If Playwright/Chromium is unavailable, say so in the PR body and leave the step to the reviewer — do not mark it done.

- [ ] **Step 3: Tune only if a row fails**, one knob at a time, and record the measured numbers in the harness header:
  1. `stable`/`no-creep` fails (columns drift apart): `CRATE.gap` 0.004 → 0.008; then crate/crate friction 0.4 → 0.5.
  2. `hit-bottom` fails: crate/ground friction 0.4 → 0.3; then `CRATE.mass` 1.5 → 1.0.
  3. `hit-middle` fails: `CRATE.mass` 1.5 → 1.0.
  Update the unit tests that pin a changed constant (`CRATE_Spec_SixBySixOneDeep`, `contactFor_Crate_DryWoodThatSlides`).

- [ ] **Step 4: Commit**

```bash
git add test/harness/cratewall.html
git commit -m "test(harness): crate wall stands and falls (#169)"
```

### Task 4: Probe subset on agent-jobs, tuning ladder

**Files:**
- Modify (only if tuning is needed): `targets/crates.js`, `physics/materials.js`, the unit tests that pin them; `test/harness/pair-fit-results.json` (written by the runner, on agent-jobs)

**Interfaces:**
- Consumes: Tasks 1–3 committed and the branch pushed (the offload host clones it over https).

The pair-fit runner drives the real game in headless Chromium for every pair, so it runs on the offload host **`agent-jobs`** (LXC CT 130, user `agent`, Playwright venv `~/.venv`, no GitHub token: clone the public repo over https; bring results back with `scp` and commit/push from agent-dev). If the session has no `ssh agent-jobs` (for example the pipeline runner), run the same commands locally from the repo root in `--max-minutes 4` slices; the runner caps every worker at 2 GB itself.

- [ ] **Step 1: Push the branch and clone it on agent-jobs** (from agent-dev):

```bash
git push -u origin HEAD
BR=$(git branch --show-current)
ssh agent-jobs "rm -rf ~/bb-169 && git clone --depth 1 --branch $BR https://github.com/freaxnx01/game-barrel-shooter.git ~/bb-169"
```

- [ ] **Step 2: Probe** — Crate Wall × 7 tools across the range (≈ 3–5 min):

```bash
ssh agent-jobs "cd ~/bb-169 && ~/.venv/bin/python test/harness/pair-fit-run.py --objects cratewall --tools basketball,soccerball,bowlingball,hammer,wrecking,dynamite,anchor --workers 3 --max-minutes 4"   # repeat until "done"
```

If a slice fails because `systemd-run --user` is not available on agent-jobs, add `--no-cap` there (agent-jobs only; never on agent-dev). Exit 137 → `--workers 2`.

- [ ] **Step 3: Read the probe** — `ssh agent-jobs "cd ~/bb-169 && python3 test/harness/pair-fit-run.py --write-only && node -e \"import('./ui/pair-fit-data.js').then(({PAIR_FIT_DATA}) => console.log(PAIR_FIT_DATA.objects.cratewall))\""`. A tool fits when its mean tries ≤ 10 (`runTries`: a negative run −n counts n + 1).
  - **≥ 5 of 7 fit** → go to Task 5 (the probed pairs are kept; Task 5 adds the other 23 tools).
  - **< 5 fit** → the ladder, one knob per round, each round: change the constant and its unit test locally, run `node --test test/*.test.mjs` and the harness (Task 3 Step 2), commit (`fix(targets): crate wall looser, <knob> (#169)`), push, `ssh agent-jobs "cd ~/bb-169 && git pull --ff-only"`, re-probe with the same command plus `--redo` on its first slice:
    1. crate/ground friction 0.4 → 0.3;
    2. `CRATE.mass` 1.5 → 1.0;
    3. `CRATE.rows` 6 → 5 (30 crates): this changes the look (spec Decision 1 Alt A) — only with the user's OK; in an unattended run stop here and write the probe numbers into the PR body instead.
  Record each round's numbers (pieces down per tool) for the PR body.

### Task 5: Pair-fit measurement against all tools

**Files:**
- Modify: `test/harness/pair-fit-results.json`, `ui/pair-fit-data.js` (both written by the runner), `test/harness/pair-fit.html` (header log), `test/pair-fit.test.mjs` (only if the crate wall is thin), `CHANGELOG.md`

**Interfaces:**
- Consumes: the tuned crate wall from Task 4 on the branch and in `~/bb-169` on agent-jobs.

- [ ] **Step 1: Make sure agent-jobs has the branch head** — `ssh agent-jobs "cd ~/bb-169 && git pull --ff-only && git log -1 --oneline"` must show the same commit as `git log -1 --oneline` locally.

- [ ] **Step 2: Crate Wall × all 30 tools** (≈ 5–15 min with 3 workers), in foreground slices until the runner prints `done`:

```bash
ssh agent-jobs "cd ~/bb-169 && ~/.venv/bin/python test/harness/pair-fit-run.py --objects cratewall --workers 3 --max-minutes 4"   # repeat until "done"
ssh agent-jobs "cd ~/bb-169 && python3 test/harness/pair-fit-run.py --write-only"
```

Note the wall minutes (the runner prints them and logs `runsLog`). Same `--no-cap` / `--workers 2` rules as Task 4 Step 2.

- [ ] **Step 3: Copy the results back** (from agent-dev, repo root):

```bash
scp agent-jobs:bb-169/test/harness/pair-fit-results.json test/harness/pair-fit-results.json
python3 test/harness/pair-fit-run.py --write-only   # regenerate ui/pair-fit-data.js locally from the copied results
git diff --stat test/harness/pair-fit-results.json ui/pair-fit-data.js
```

The diff must only add the `cratewall` entries (and the runner's log/date fields); if other objects' rows changed, the branch was behind `main` on agent-jobs — rebase, re-clone, and measure again (the runner skips pairs already in the file).

- [ ] **Step 4: Read the result** — `node -e "import('./ui/pair-fit.js').then(async ({ fittingTools }) => { const html = (await import('node:fs')).readFileSync('index.html', 'utf8'); const { RANDOM } = await import('./ui/random-mode.js'); const tools = [...html.matchAll(/<button data-type=\"([a-z0-9]+)\"/g)].map(m => m[1]).filter(t => !RANDOM.excludedWeapons.includes(t)); const fit = fittingTools('cratewall', tools); console.log(fit.length, fit); })"`.
  - ≥ 18 fitting tools: the aim; ≥ 15: accepted.
  - 3–14: accepted for the tests, but the PR names the number and the missing tools, and a follow-up issue `fix(targets): crate wall fits only <n> tools` is proposed in the PR body (not opened by the run).
  - < 3: add `cratewall: '#<follow-up>'` to `THIN_OBJECTS` in `test/pair-fit.test.mjs` only after the user decided; in an unattended run, leave the test failing and say so in the PR.

- [ ] **Step 5: Run all tests** — `node --test test/*.test.mjs` → all pass (now including `data_EveryObjectAndToolMeasured_RunPairFitRunForNewIds`).

- [ ] **Step 6: Log and changelog** — `test/harness/pair-fit.html` header, after the last re-measure paragraph: `Crate Wall (<date>, #169, agent-jobs, 3 workers): × 30 tools <n> min, <k> fitting tools.` `CHANGELOG.md`: extend the #169 line with `; random mode and the contest draw it with the <k> tools that bring it down in at most 10 tries`.

- [ ] **Step 7: Commit and clean up**

```bash
git add test/harness/pair-fit-results.json ui/pair-fit-data.js test/harness/pair-fit.html CHANGELOG.md
git commit -m "test(pair-fit): measure the crate wall against all tools (#169)"
ssh agent-jobs "rm -rf ~/bb-169"
```

Run `node --test test/*.test.mjs` once more, open the PR `feat(targets): crate wall object (#169)` with `Closes #169`, the screenshots (Task 2 Step 8 plus one after a Basketball hit), the harness title, the probe numbers and the fitting-tool count, stop.
