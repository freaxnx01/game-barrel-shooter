# Barrel Wall Object Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Barrel Wall" object ("Fässerwand") to Barrel Blast. It is 7 columns of 10 short steel drums standing side by side, every other level with a yellow-and-black hazard band. The wall stands still until hit, then wobbles over column by column. It is measured for the pair fit so random mode and the contest can draw it.

**Architecture:** A pure module `targets/barrel-wall.js` holds the layout, the drum lathe profile and the texture rows of the hazard band. It uses no THREE and no DOM, and `node --test` covers it. `index.html` builds one `barrel`-material cylinder per drum through `addTargetBody` (like the cones and tyres), with one shared lathe geometry and two shared canvas-textured materials, so each drum is one mesh. A headless harness proves on the real backend that the wall stands and falls. The pair fit runs on the offload host.

**Tech Stack:** Vanilla ES modules, three.js 0.160 (import map in `index.html`), crashcat 0.0.5 via `physics/backend-crashcat.js`, `node --test`, headless Chromium + Playwright (harness, `test/harness/pair-fit-run.py`).

**Spec:** `docs/superpowers/specs/2026-12-05-issue-170-barrel-wall-design.md`

## Delivery: one PR, two parts

The pipeline agent has a 30-minute wall clock, and the pair fit needs the offload host.

- **Part 1** (Tasks 1–3) is one pipeline run. It ships the object and its harness and opens the PR
  `feat(targets): barrel wall of tall drum columns (#170)` as a **draft**. The body says that the
  pair fit (Part 2) follows. After Task 2, `test/pair-fit.test.mjs` fails for `barrelwall` only.
  That failure is expected and nothing else may fail.
- **Part 2** (Task 4) is a maintainer session on the same branch. It runs the pair fit on
  `ssh agent-jobs`, commits the data module and marks the PR ready (`Closes #170`).
- Never start Part 2 in the Part 1 run.

## Global Constraints

- No new dependencies and no build step. `targets/barrel-wall.js` imports nothing from THREE or the DOM.
- Base units in the module. `index.html` multiplies by `TSCALE`, which is 2 for `barrelwall` (the default; do **not** add it to the TSCALE-1 list in `buildTargets`). World = ×2.
- Reuse the `barrel` contact material and the `metal` impact kind. `physics/materials.js` and `audio/impact-throttle.js` do not change.
- No `support: true` in `camCfg.barrelwall`. The barrel support helper is for the pyramids.
- Glossary words in everything a player sees (`docs/glossary.md`): object, tool, tries, down. No "shoot", "target", "destroyed", "weapon".
- Mode id `barrelwall`. The button goes right after Wooden Barrels in Stacks. `target.barrelwall` = Barrel Wall / Fässerwand. The counter reuses `hud.barrelsDown`. Add `TARGETS_ADDED.barrelwall` to `ui/whats-new.js`.
- Never hand-edit `ui/pair-fit-data.js` (`--write-only` only). Never lower `FIT` or the 90 % rule.
- #169 (crate wall) is enriched in parallel and touches the same shared files (`index.html`, `ui/strings.js`, `ui/whats-new.js`, README, CHANGELOG, pair-fit data). Insert at the places named here (after Wooden Barrels, not after Tyre Wall). If #169 merged first, rebase and keep both lines.
- Docs in English. CHANGELOG goes under `## [Unreleased]` → `### Added`.
- Every commit ends with the repo's usual trailer lines if the session provides them.

## Review Focus

- **Column stability:** ten flat cylinder faces per column with `penetrationSlop` 0.1. The harness `stable` and `no-creep` rows (Task 3) must pass. Tuning goes in the order of Task 3 Step 3, never by loosening the thresholds.
- **One mesh per drum:** a shared `barrelWallGeo` and two shared materials (`barrelWallMatls`), with no per-drum `new MeshStandardMaterial` (unlike `createBarrel`). That keeps 70 drums at 70 draw calls.
- **Texture rows:** the lathe maps v by profile point index. The hazard band must land on the side wall (`hazardBandV()` inside `sideV()`, unit test) and wrap without a seam (`texWidth % stripes === 0`).
- **Yaw per drum:** the golden-angle turn goes into the body quaternion (passed to `addTargetBody`), not the mesh. The frame loop copies the body quaternion onto the mesh every frame. `homeQ` holds the yaw, so the down check (`qd` against `homeQ`) is unaffected.
- **Frame cost:** the harness INFO row `step-cost` records mean and max step ms during a collapse. Compare it with `tyres.html` in the PR body.
- **Down rule:** 63 of 70 down. The bottom drum of each column usually stays, and that is the 7 the rule allows. The pair fit (Task 4) decides. A thin result goes into `THIN_OBJECTS` with an issue and never lowers a rule.
- **Portrait framing:** the wall is 6.35 m wide and 5.5 m tall. Check the 390×844 screenshot (Task 2 Step 8).

---

## Part 1: object, game, harness

### Task 1: Layout and drum module

**Files:**
- Create: `targets/barrel-wall.js`
- Test: `test/barrel-wall.test.mjs`

**Interfaces:**
- Consumes: `overlappingPairs(boxes)` and `unsupported(boxes)` from `test/layout-geometry.mjs`.
- Produces: `DRUM`, `WALL`, `HAZARD`, `GOLDEN_ANGLE`, `drumPitch()`, `drumLook(level)`, `barrelWallLayout()` → `[{ index, column, level, x, y, z, yaw, look }]` (y = centre, base units), `wallSize()` → `{ width, height, depth }`, `drumProfile()` → `[[r, y], …]` around the drum centre, `sideV()` → `[v0, v1]`, `hazardBandV()` → `[v0, v1]`.

- [ ] **Step 1: Write the failing test.** Create `test/barrel-wall.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRUM, WALL, HAZARD, GOLDEN_ANGLE, drumPitch, drumLook, barrelWallLayout, wallSize, drumProfile, sideV, hazardBandV } from '../targets/barrel-wall.js';
import { overlappingPairs, unsupported } from './layout-geometry.mjs';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const wall = () => barrelWallLayout();
// a drum as the box of its cylinder, for the shared geometry helpers
const box = (d) => ({ x: d.x, y: d.y, z: d.z, ry: 0, hx: DRUM.radius, hy: DRUM.height / 2, hz: DRUM.radius });

test('barrelWallLayout_SevenColumnsTenLevels_70Drums', () => {
  assert.equal(wall().length, 70);
  assert.equal(new Set(wall().map(d => d.column)).size, 7);
  assert.equal(new Set(wall().map(d => d.level)).size, 10);
  wall().forEach((d, i) => assert.equal(d.index, i));
});
test('barrelWallLayout_ColumnsCentredOnX_OnePitchApart_AtZC', () => {
  const xs = [...new Set(wall().map(d => d.x))].sort((a, b) => a - b);
  assert.equal(xs.length, 7);
  close(xs.reduce((s, x) => s + x, 0), 0);
  for (let i = 1; i < xs.length; i++) close(xs[i] - xs[i - 1], drumPitch());
  close(drumPitch(), 0.454);
  assert.ok(WALL.gap > 0, 'columns stand apart, so a hit column does not wake its neighbours');
  for (const d of wall()) close(d.z, WALL.zC);
});
test('barrelWallLayout_EveryLevelOneDrumHigher_BottomOnTheGround', () => {
  for (const d of wall()) close(d.y, DRUM.height / 2 + d.level * DRUM.height);
});
test('barrelWallLayout_NoOverlaps_EverythingSupported', () => {
  const boxes = wall().map(box);
  assert.deepEqual(overlappingPairs(boxes), []);
  assert.deepEqual(unsupported(boxes), []);
});
test('barrelWallLayout_HazardBandOnEveryOtherLevel_LinedUpAcross', () => {
  assert.equal(drumLook(0), 'hazard');
  for (const d of wall()) assert.equal(d.look, d.level % 2 === 0 ? 'hazard' : 'plain');
});
test('barrelWallLayout_EachDrumTurnedByTheGoldenAngle', () => {
  close(GOLDEN_ANGLE, Math.PI * (3 - Math.sqrt(5)));
  for (const d of wall()) close(d.yaw, d.index * GOLDEN_ANGLE);
});
test('wallSize_635By550By090MetresInTheWorld', () => {
  const s = wallSize();
  close(s.width * 2, 6.348); close(s.height * 2, 5.5); close(s.depth * 2, 0.9);
});
test('drumProfile_ClosedLathe_RimsOutside_SideWallInside', () => {
  const p = drumProfile();
  assert.equal(p.length, 9 + DRUM.sideSteps);
  close(p[0][0], 0); close(p[p.length - 1][0], 0);
  close(p[0][1], -DRUM.height / 2); close(p[p.length - 1][1], DRUM.height / 2);
  for (let i = 1; i < p.length; i++) assert.ok(p[i][1] >= p[i - 1][1] - 1e-12, `profile goes down at ${i}`);
  close(Math.max(...p.map(([r]) => r)), DRUM.radius);
  const [v0, v1] = sideV(), n = p.length - 1;
  for (let j = Math.round(v0 * n); j <= Math.round(v1 * n); j++) close(p[j][0], DRUM.wallRadius);
  close(p[Math.round(v0 * n)][1], -DRUM.height / 2 + 2 * DRUM.rim);
  close(p[Math.round(v1 * n)][1], DRUM.height / 2 - 2 * DRUM.rim);
});
test('hazardBandV_InsideTheSideWall_StripesWrapWithoutASeam', () => {
  const [v0, v1] = sideV(), [b0, b1] = hazardBandV();
  close(v0, 0.25); close(v1, 0.75);
  close(b0, 0.4); close(b1, 0.6);
  assert.ok(v0 < b0 && b0 < b1 && b1 < v1);
  assert.equal(HAZARD.texWidth % HAZARD.stripes, 0);
});
```

- [ ] **Step 2: Run it and check that it fails.**

Run: `node --test test/barrel-wall.test.mjs`
Expected: FAIL with `Cannot find module '../targets/barrel-wall.js'`.

- [ ] **Step 3: Implement it.** Create `targets/barrel-wall.js`:

```js
// Pure layout module for the barrel wall (#170): 7 columns of 10 short steel drums standing side
// by side on the ground, every other level with a yellow-and-black hazard band. Base units, the
// ground at y = 0, every centre at z = zC; index.html scales by TSCALE 2 (a drum is then 0.9 m
// across and 0.55 m high, the oil drum's diameter at half its height).
// Body: an upright cylinder of the rim radius. Mesh: one lathe of drumProfile(); three.js maps the
// lathe's texture v by profile point (v = j / (n - 1)), so sideV() and hazardBandV() say which rows
// of the canvas texture land on the side wall and on the band.
// Spec: docs/superpowers/specs/2026-12-05-issue-170-barrel-wall-design.md

export const DRUM = {
  radius: 0.225,       // rim = body radius; 0.45 m in the world like BARREL_R
  wallRadius: 0.216,   // side wall between the rims
  height: 0.275,       // 0.55 m in the world
  rim: 0.012,          // rolled rim (chime) at top and bottom
  lidInset: 0.01,      // the lid meets the rim this far inside it
  sideSteps: 8,        // side wall in 8 equal rings, so the texture band is not squeezed
  mass: 4,
};
export const WALL = { columns: 7, levels: 10, gap: 0.004, zC: -6, looks: ['hazard', 'plain'] };
// band = share of the side wall height; stripes = black/yellow pairs around the drum
export const HAZARD = { band: [0.3, 0.7], stripes: 8, texWidth: 512 };
export const GOLDEN_ANGLE = Math.PI * (3 - Math.sqrt(5));

export function drumPitch() { return 2 * DRUM.radius + WALL.gap; }
export function drumLook(level) { return WALL.looks[level % WALL.looks.length]; }

export function barrelWallLayout() {
  const { columns, levels, zC } = WALL, pitch = drumPitch(), out = [];
  for (let column = 0; column < columns; column++) {
    for (let level = 0; level < levels; level++) {
      const index = out.length;
      out.push({ index, column, level, x: (column - (columns - 1) / 2) * pitch, y: DRUM.height / 2 + level * DRUM.height, z: zC, yaw: index * GOLDEN_ANGLE, look: drumLook(level) });
    }
  }
  return out;
}

export function wallSize() {
  return { width: (WALL.columns - 1) * drumPitch() + 2 * DRUM.radius, height: WALL.levels * DRUM.height, depth: 2 * DRUM.radius };
}

// [radius, y] around the drum centre: bottom lid, bottom rim, side wall, top rim, top lid
const SIDE_FIRST = 4;   // index of the first side wall point
export function drumProfile() {
  const { radius: R, wallRadius: W, height: H, rim, lidInset, sideSteps } = DRUM, h = H / 2;
  const lo = -h + 2 * rim, hi = h - 2 * rim;
  const side = Array.from({ length: sideSteps + 1 }, (_, i) => [W, lo + (i * (hi - lo)) / sideSteps]);
  return [[0, -h], [R - lidInset, -h], [R, -h + rim / 2], [R, -h + rim], ...side, [R, h - rim], [R, h - rim / 2], [R - lidInset, h], [0, h]];
}
export function sideV() {
  const n = 9 + DRUM.sideSteps - 1;
  return [SIDE_FIRST / n, (SIDE_FIRST + DRUM.sideSteps) / n];
}
export function hazardBandV() {
  const [v0, v1] = sideV();
  return HAZARD.band.map(f => v0 + f * (v1 - v0));
}
```

- [ ] **Step 4: Run the tests.** `node --test test/*.test.mjs` → all pass.

- [ ] **Step 5: Commit.**

```bash
git add targets/barrel-wall.js test/barrel-wall.test.mjs
git commit -m "feat(targets): barrel wall layout and hazard drum profile (#170)"
```

### Task 2: Game integration, strings, docs

**Files:**
- Modify: `index.html`. This covers the import, the Stacks button, `barrelWallGeo` / `makeBarrelWallTexture` / `barrelWallMatls` / `setupBarrelWall()` after `setupTyres()`, and `camCfg`.
- Modify: `ui/strings.js`, `ui/whats-new.js`, `README.md`, `CHANGELOG.md`

**Interfaces:**
- Consumes: Task 1 exports; `addTargetBody(shapeSpec, mesh, mass, pos, quat, sound, material)`, `TSCALE`, `tr`, `counterKey` (existing).

- [ ] **Step 1: Strings and what's new.**
  - In `ui/strings.js`, after `'target.woodbarrels'` add `'target.barrelwall': ['Barrel Wall', 'Fässerwand'],   // barrel wall (#170)`.
  - In `COUNTER_KEYS`, after `woodbarrels: 'hud.barrelsDown',` add `barrelwall: 'hud.barrelsDown',`.
  - In `ui/whats-new.js` `TARGETS_ADDED`, add `barrelwall: '<the day this PR is opened, YYYY-MM-DD>',` as the last entry. Whoever merges on a later day sets the merge day. `test/whats-new.test.mjs` fails until the line exists.

- [ ] **Step 2: Button.** After `<button data-mode="woodbarrels" data-i18n="target.woodbarrels">Wooden Barrels</button>` add:

```html
      <button data-mode="barrelwall" data-i18n="target.barrelwall">Barrel Wall</button>
```

- [ ] **Step 3: Import.** After the `TYRE` import line add:

```js
import { DRUM, HAZARD, barrelWallLayout, drumProfile, sideV, hazardBandV } from './targets/barrel-wall.js';
```

- [ ] **Step 4: Build function.** Add this directly after the closing `}` of `function setupTyres()`:

```js
// Barrel wall (#170): 7 columns of short steel drums, every other level with a hazard band. One
// lathe and two shared materials for all 70 drums, so each drum is one mesh (an oil drum of Barrels
// is seven). The yaw (golden angle × index) sits in the body quaternion, so grime and stripes
// differ from drum to drum and the frame loop's body→mesh copy keeps it.
const barrelWallGeo = new THREE.LatheGeometry(drumProfile().map(([r, y]) => new THREE.Vector2(r, y)), 24);
function makeBarrelWallTexture(look) {
  const W = HAZARD.texWidth, H = 256;
  const c = document.createElement('canvas');
  c.width = W; c.height = H;
  const g = c.getContext('2d');
  const yOf = (v) => (1 - v) * H;   // CanvasTexture flips Y: v 0 is the canvas bottom
  // galvanised steel: a soft sheen around the drum, grime streaks like the oil drums
  const sheen = g.createLinearGradient(0, 0, W, 0);
  for (const [s, col] of [[0, '#8f9aa6'], [0.25, '#d3d9df'], [0.5, '#9aa5b0'], [0.75, '#dbe0e5'], [1, '#8f9aa6']]) sheen.addColorStop(s, col);
  g.fillStyle = sheen; g.fillRect(0, 0, W, H);
  for (let i = 0; i < 50; i++) {
    g.fillStyle = `rgba(40,45,50,${Math.random() * 0.12})`;
    g.fillRect(Math.random() * W, Math.random() * H, 2 + Math.random() * 3, 30 + Math.random() * 120);
  }
  // rims and lids a shade darker than the side wall
  const [s0, s1] = sideV();
  g.fillStyle = 'rgba(30,34,40,0.45)';
  g.fillRect(0, 0, W, yOf(s1));
  g.fillRect(0, yOf(s0), W, H - yOf(s0));
  if (look === 'hazard') {
    const [v0, v1] = hazardBandV(), top = yOf(v1), band = yOf(v0) - top, w = W / HAZARD.stripes;
    g.fillStyle = '#f5c518'; g.fillRect(0, top, W, band);
    g.save(); g.beginPath(); g.rect(0, top, W, band); g.clip();
    g.fillStyle = '#1c1c1c';
    for (let x = -band - w; x < W + w; x += w) {   // the period divides W, so the band wraps without a seam
      g.beginPath();
      g.moveTo(x, top + band); g.lineTo(x + w / 2, top + band); g.lineTo(x + w / 2 + band, top); g.lineTo(x + band, top);
      g.closePath(); g.fill();
    }
    g.restore();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping; tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}
const barrelWallMatls = {
  hazard: new THREE.MeshStandardMaterial({ map: makeBarrelWallTexture('hazard'), roughness: 0.4, metalness: 0.6 }),
  plain: new THREE.MeshStandardMaterial({ map: makeBarrelWallTexture('plain'), roughness: 0.4, metalness: 0.6 }),
};

function setupBarrelWall() {
  const S = TSCALE;
  const shape = { kind: 'cylinder', radiusTop: DRUM.radius * S, radiusBottom: DRUM.radius * S, height: DRUM.height * S, segments: 12 };
  for (const d of barrelWallLayout()) {
    const mesh = new THREE.Mesh(barrelWallGeo, barrelWallMatls[d.look]);
    mesh.scale.setScalar(S);
    const quat = { x: 0, y: Math.sin(d.yaw / 2), z: 0, w: Math.cos(d.yaw / 2) };
    addTargetBody(shape, mesh, DRUM.mass, [d.x * S, d.y * S, d.z * S], quat, 'metal', 'barrel');
  }
}
```

- [ ] **Step 5: Camera.** In `camCfg`, after the `woodbarrels:` line add:

```js
  barrelwall: { r: 13,  ty: 1.4, tz: -6, plat: false, build: setupBarrelWall },   // #170, no support helper: columns stand squarely
```

`clearTargets()` already removes every `barrels[]` body and mesh. The geometry and the materials are shared and stay.

- [ ] **Step 6: Docs.**
  - `README.md` "Switch object" row: `*Stacks:* Barrels / Wooden Barrels / Barrel Wall / Cards / …`.
  - `README.md` objects paragraph, after `barrel pyramid on a platform;`: `a barrel wall of seven tall columns of short steel drums, every other level with a yellow-and-black hazard band, that wobble over column by column;`.
  - `README.md` harness list, after the `tyres.html` line: ``test/harness/barrelwall.html` checks the barrel wall: it settles by a few millimetres when woken and then rests, a basketball into the middle knocks drums off, an iron ball high on an end column brings that column down, and it records the physics step cost of the collapse (title `BARRELWALL PASS`/`FAIL`).`` (Task 3 creates the file.)
  - `CHANGELOG.md`, first line under `## [Unreleased]` → `### Added`: `- Barrel Wall object (Stacks group): seven tall columns of ten short steel drums side by side, every other level with a yellow-and-black hazard band; it stands still until hit and then wobbles over column by column, the drums clanking like the oil drums (#170)`.

- [ ] **Step 7: Run the tests.** `node --test test/*.test.mjs`. Everything passes (`strings`, `strings-markup`, `whats-new`, `glossary`, `barrel-wall` included) **except** `test/pair-fit.test.mjs`. Its `data_EveryObjectAndToolMeasured_…` and `data_EveryObject_…FittingTools` fail for `barrelwall` only, and Task 4 fixes them. Any other failure is a bug in this task.

- [ ] **Step 8: Visual check.** Serve the repo (`python3 -m http.server 8772 --bind 127.0.0.1`), open `index.html?dev=1` and click "Barrel Wall". Take screenshots at 1280×720 and 390×844: the whole wall in view, the hazard bands lined up across every other level, with no stretched or seamed stripes. Throw a basketball into the middle: `window.__bsAudio.impacts` logs `metal`, and the counter reads "Barrels down n / 70". Take one screenshot after the hit. Stop the server by port (`fuser -k 8772/tcp`). Attach or describe the screenshots in the PR.

- [ ] **Step 9: Commit.**

```bash
git add index.html ui/strings.js ui/whats-new.js README.md CHANGELOG.md
git commit -m "feat(targets): barrel wall object in the Stacks group (#170)"
```

### Task 3: Physics harness: the wall stands and falls

**Files:**
- Create: `test/harness/barrelwall.html`
- Modify (only if tuning is needed): `targets/barrel-wall.js` (`WALL.gap`, `WALL.levels`), `index.html` `setupBarrelWall` (shape), and the unit tests that pin a changed constant

**Interfaces:**
- Consumes: Task 1 exports; backend `createCrashcatBackend(cc)` with `addBody`, `step`, `wake`, `setVelocity`, `bodyCount`, `destroy`.

- [ ] **Step 1: Write the harness.** Create `test/harness/barrelwall.html` with the same head, styles and `row()` helper as `test/harness/tyres.html`, and the title `Barrel Wall`. Header comment: it builds `barrelWallLayout()` on the real crashcat backend with the body spec of `addTargetBody`/`setupBarrelWall` (TSCALE 2, `barrel`, cylinders, yawed). It checks that the wall rests when woken, that a basketball into the middle knocks drums off, and that an iron ball high on an end column topples that column. It records the step cost. The title becomes `BARRELWALL PASS`/`FAIL`. The script:

```js
import { createCrashcatBackend } from '../../physics/backend-crashcat.js';
import { DRUM, WALL, barrelWallLayout } from '../../targets/barrel-wall.js';

const DT = 1 / 60, S = 2;
let cc;
async function fresh() {
  cc ??= await import('https://esm.sh/crashcat@0.0.5');
  const phys = createCrashcatBackend(cc);
  phys.addBody({ shape: { kind: 'ground' }, mass: 0, material: 'ground', position: { x: 0, y: 0, z: 0 }, isStatic: true });
  const shape = { kind: 'cylinder', radiusTop: DRUM.radius * S, radiusBottom: DRUM.radius * S, height: DRUM.height * S, segments: 12 };
  const drums = barrelWallLayout().map(d => {
    const home = { x: d.x * S, y: d.y * S, z: d.z * S };
    const homeQ = { x: 0, y: Math.sin(d.yaw / 2), z: 0, w: Math.cos(d.yaw / 2) };
    return { ...d, home, homeQ, body: phys.addBody({
      shape, mass: DRUM.mass, material: 'barrel', startAsleep: true, position: home, quaternion: homeQ,
      linearDamping: 0.15, angularDamping: 0.3, sleepSpeedLimit: 0.3, sleepTimeLimit: 0.5,
    }) };
  });
  return { phys, drums };
}
function step(ctx, seconds) { for (let f = 0; f < seconds / DT; f++) ctx.phys.step(DT); }
const moved = (d) => { const p = d.body.position; return Math.hypot(p.x - d.home.x, p.y - d.home.y, p.z - d.home.z); };
// the game's down rule (index.html animate): tilted from home or moved more than 0.45
const down = (d) => {
  const q = d.body.quaternion, h = d.homeQ;
  return Math.abs(q.x * h.x + q.y * h.y + q.z * h.z + q.w * h.w) < 0.93 || moved(d) > 0.45;
};
const drumAt = (ctx, column, level) => ctx.drums.find(d => d.column === column && d.level === level);
function throwBall(ctx, at, r, mass, speed, material) {
  const b = ctx.phys.addBody({ shape: { kind: 'sphere', radius: r }, mass, material, position: { x: at.home.x, y: at.home.y, z: at.home.z + 2 } });
  ctx.phys.setVelocity(b, 0, 0, -speed);
}

// ten drums per column sink a few millimetres into each other when woken (contact penetration),
// then the wall must rest: the second 10 s may add almost nothing
async function checkStable() {
  const ctx = await fresh();
  for (const d of ctx.drums) ctx.phys.wake(d.body);
  step(ctx, 10);
  const at10 = ctx.drums.map(moved);
  step(ctx, 10);
  const worst = Math.max(...ctx.drums.map(moved));
  const creep = Math.max(...ctx.drums.map((d, i) => moved(d) - at10[i]));
  row(worst < 0.03, 'stable', `max displacement after 20 s (all 70 woken): ${worst.toFixed(4)} (< 0.03), down ${ctx.drums.filter(down).length} (0)`);
  row(creep < 0.002, 'no-creep', `largest change between 10 s and 20 s: ${creep.toFixed(4)} (< 0.002)`);
  ctx.phys.destroy();
}

async function checkHitMiddle() {
  const ctx = await fresh();
  throwBall(ctx, drumAt(ctx, 3, 5), 0.32, 2.4, 25, 'ball');
  step(ctx, 5);
  const off = ctx.drums.filter(d => moved(d) > 0.45).length;
  row(off >= 3, 'hit-middle', `2.4 kg basketball at 25 m/s into column 3, level 5: ${off} drums moved > 0.45 (>= 3)`);
  const far = ctx.drums.filter(d => d.column >= 5 && moved(d) > 0.05).length;
  row(false, 'neighbours', `drums of columns 5 and 6 moved > 0.05 after that hit: ${far} (recorded)`, false);
  ctx.phys.destroy();
}

async function checkTopple() {
  const ctx = await fresh();
  throwBall(ctx, drumAt(ctx, 0, 7), 0.288, 9, 30, 'heavy');
  const t0 = performance.now();
  let worstMs = 0;
  for (let f = 0; f < 3 / DT; f++) {
    const s = performance.now();
    ctx.phys.step(DT);
    worstMs = Math.max(worstMs, performance.now() - s);
  }
  const meanMs = (performance.now() - t0) / (3 / DT);
  step(ctx, 3);
  const col0 = ctx.drums.filter(d => d.column === 0 && down(d)).length;
  row(col0 >= 5, 'topple', `9 kg iron ball at 30 m/s into column 0, level 7: ${col0} of its ${WALL.levels} drums down (>= 5)`);
  row(false, 'step-cost', `first 3 s after the hit: mean ${meanMs.toFixed(2)} ms, max ${worstMs.toFixed(2)} ms per step, ${ctx.phys.bodyCount()} bodies, ${ctx.drums.filter(down).length} drums down (recorded)`, false);
  ctx.phys.destroy();
}

async function main() {
  await checkStable();
  await checkHitMiddle();
  await checkTopple();
  out.innerHTML = lines.join('\n');
  document.title = allPass ? 'BARRELWALL PASS' : 'BARRELWALL FAIL';
}
main().catch(e => { out.textContent = 'ERROR ' + e.stack; document.title = 'BARRELWALL FAIL'; });
```

(`row(false, …, false)` prints an INFO line without failing, as in `tyres.html`.)

- [ ] **Step 2: Run it headless.** Serve on 8773 (`python3 -m http.server 8773 --bind 127.0.0.1` from the repo root). Then run a short Playwright script, as in `test/harness/pair-fit-run.py` `page_main`: Chromium with the `FLAGS`, `goto`, `wait_for_function` on the title containing `PASS` or `FAIL`, a 120 s timeout, then print `#out`. Run it on `http://127.0.0.1:8773/test/harness/barrelwall.html` under `systemd-run --user --scope -q -p MemoryMax=2G -p MemorySwapMax=0`.
Expected: `BARRELWALL PASS` with rows `stable`, `no-creep`, `hit-middle`, `topple` and the INFO rows `neighbours`, `step-cost`. Also run `tyres.html` the same way and note its timing next to `step-cost` in the PR body. Stop the server by port (`fuser -k 8773/tcp`, never `pkill -f`). If Playwright or Chromium is not available, say so in the PR body and do not mark the step done.

- [ ] **Step 3: Tune only if a row fails.** Change one knob at a time, in this order:
  1. `stable` or `no-creep` fails, or a column tips over on its own: set `WALL.gap` from 0.004 to 0.01.
  2. If that still fails, replace the cylinder with a 16-sided hull prism. Add a pure `drumHullPoints()` to the module: two 16-point rings at ± h/2 of the rim radius, plus a unit test. Use `{ kind: 'hull', points, halfExtents }` in `setupBarrelWall` and the harness. Flat contact manifolds rest better than the rounded cylinder contact.
  3. If that still fails, set `WALL.levels` from 10 to 8 (56 drums). Update the spec's sketch.
  4. `topple` fails (the column only loses its top drums): this is INFO for the reviewer, not a reason to make the drums lighter. Record the count and leave the row required. The reviewer decides in the PR.

  Update the unit tests that pin a changed constant, and record the measured numbers in the harness header.

- [ ] **Step 4: Commit.**

```bash
git add test/harness/barrelwall.html
git commit -m "test(harness): barrel wall stands, falls and records its step cost (#170)"
```

**End of Part 1.** Run `node --test test/*.test.mjs` once more (only the `barrelwall` pair-fit lines fail). Push and open the PR as a **draft** with the screenshots, the harness titles and the `step-cost` numbers. The body says "Pair fit (Part 2) follows; `Closes #170` then". Stop.

---

## Part 2: pair fit (maintainer session, offload host)

### Task 4: Measure the barrel wall against every tool

**Files:**
- Modify: `test/harness/pair-fit-results.json` and `ui/pair-fit-data.js` (both written by the runner), `test/harness/pair-fit.html` (header log), `test/pair-fit.test.mjs` (`THIN_OBJECTS`, only if thin)

**Interfaces:**
- Consumes: Part 1 on the PR branch; `test/harness/pair-fit-run.py` (`--objects`, `--workers`, `--max-minutes`, `--no-cap`, `--write-only`); `fittingTools` from `ui/pair-fit.js`.

The measurement is heavy (70 drums, ≈ 10–25 min with 3 workers), so it runs on the offload host `agent-jobs` (user `agent`, Playwright in `~/.venv`). That host has **no GitHub token**: it clones the public repo over https, and the results come back with `scp`.

- [ ] **Step 1: Put the branch where agent-jobs can clone it.**

```bash
git push -u origin HEAD
BR=$(git branch --show-current); SHA=$(git rev-parse HEAD)
ssh agent-jobs "rm -rf ~/pf-170 && git clone -q --depth 1 -b $BR https://github.com/freaxnx01/game-barrel-shooter.git ~/pf-170 && git -C ~/pf-170 rev-parse HEAD"
```

Expected: the printed hash equals `$SHA`. If `ssh agent-jobs` is not reachable, run Step 2's command locally from the repo root instead (`python3`, the runner's default 2 GB caps, `--max-minutes 4` slices), and say so in the PR.

- [ ] **Step 2: Run the measurement in foreground slices.** Repeat the same command until it prints `done`:

```bash
ssh agent-jobs "cd ~/pf-170 && ~/.venv/bin/python test/harness/pair-fit-run.py --objects barrelwall --workers 3 --max-minutes 8"
```

If `systemd-run --user` is not available on agent-jobs (the runner's per-worker cap fails at start), add `--no-cap` there. Only the offload host may run without the cap, never agent-dev. If a slice exits 137, rerun with `--workers 2`. Note the wall minutes the runner prints.

- [ ] **Step 3: Bring the results back and regenerate the module.**

```bash
scp agent-jobs:pf-170/test/harness/pair-fit-results.json test/harness/pair-fit-results.json
git diff --stat test/harness/pair-fit-results.json     # only barrelwall pairs and the run log are new
python3 test/harness/pair-fit-run.py --write-only
git diff ui/pair-fit-data.js                           # one new `barrelwall: { … }` line, nothing else changed
ssh agent-jobs 'rm -rf ~/pf-170'
```

- [ ] **Step 4: Read the result.** Run `node -e "import('./ui/pair-fit.js').then(async ({ fittingTools }) => { const html = (await import('node:fs')).readFileSync('index.html', 'utf8'); const { RANDOM } = await import('./ui/random-mode.js'); const tools = [...html.matchAll(/<button data-type=\"([a-z0-9]+)\"/g)].map(m => m[1]).filter(t => !RANDOM.excludedWeapons.includes(t)); console.log('barrelwall', fittingTools('barrelwall', tools)); })"`.
Expected: at least 3 fitting tools (`FIT.minToolsPerObject`). From the Tyre Wall and Barrels rows, the likely fits are the bomb, dynamite, remote and timed charges, lightning, hurricane, disruptor, gravity well and wave.
If fewer than 3 fit, add `barrelwall: '#<new issue>'` to `THIN_OBJECTS` in `test/pair-fit.test.mjs`, after the maintainer files a `fix(targets): barrel wall too hard to bring down` issue with the numbers. Never lower a rule.

- [ ] **Step 5: Log and test.** In the `test/harness/pair-fit.html` header, after the last "Re-measure" paragraph, add: `New object (<date>, #170, 3 workers on agent-jobs): Barrel wall x <n> tools <m> min, <k> fitting tools.` Then run `node --test test/*.test.mjs`: all pass.

- [ ] **Step 6: Commit.**

```bash
git add test/harness/pair-fit-results.json ui/pair-fit-data.js test/harness/pair-fit.html test/pair-fit.test.mjs
git commit -m "test(pair-fit): measure the barrel wall against every tool (#170)"
```

Push, add `Closes #170` and the fitting tools to the PR body, and mark it ready for review. The screenshot gate (Task 2 Step 8 shots) applies before merge.
