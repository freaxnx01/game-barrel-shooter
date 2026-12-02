# Bridges (Tower Bridge, Golden Gate) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a "Bridges" target group with two targets: a stone Tower Bridge (46 blocks, counterweighted bascule leaves, high walkway) and a Golden Gate (45 orange steel pieces on short piers) whose deck hangs on 20 breakable rope joints under visual main cables that snap.

**Architecture:** One pure layout module `targets/bridges.js` (no THREE, no DOM) gives both layouts in base units plus the Golden Gate's hanger specs, cable curve and snap rules. The backend gains `addRopeJoint` (crashcat distance constraint, `minDistance 0`, spring-softened limit) and `jointForce` (from `distanceConstraint.getTotalLambda`). `index.html` builds the blocks through `addTargetBody`, ties the hangers and runs `updateBridges()` each frame: snap hangers over the force threshold, snap stretched spans, redraw cables and hangers as instanced cylinders. Two headless harnesses prove stability and collapse on the real backend.

**Tech Stack:** Vanilla ES modules, three.js 0.160 (import map in `index.html`), crashcat 0.0.5 via `physics/backend-crashcat.js`, `node --test`, headless Chromium + Playwright for the harnesses.

**Spec:** `docs/superpowers/specs/2026-12-02-issue-116-bridges-design.md`

## Global Constraints

- No new dependencies, no build step, no new contact material (both bridges use `'masonry'`). Pure modules import nothing from THREE or the DOM.
- Base units in `targets/bridges.js`; `index.html` multiplies by `TSCALE` (2 for every mode not in the TSCALE-1 list in `buildTargets`) and shifts z by `-6` base like `placeLayout`.
- Tower Bridge: masses `massFor(b) * MASONRY_MASS_SCALE`, sound `'stone'`; Golden Gate: masses from the layout (world kg), sound `'metal'`.
- Mode ids `towerbridge`, `goldengate`; group "Bridges"; label "Pieces down"; cameras `{ r: 20, ty: 2.0, tz: -6 }` and `{ r: 26, ty: 2.6, tz: -6 }`.
- Golden Gate tuning knobs live only in `GOLDEN_GATE.hanger` / `.cable`; the harness imports them, never copies the numbers.
- Part 1 (Tasks 1–3) is Tower Bridge, Part 2 (Tasks 4–8) Golden Gate; each part can ship on its own. CHANGELOG under `## [Unreleased]` → `### Added`.
- i18n (#113): at the start of Tasks 3 and 7 check `main` for a strings table (`i18n.js` or a `strings` object in `index.html`). If it exists, add en/de keys there instead of literal text: `Bridges`/`Brücken`, `Tower Bridge`/`Tower Bridge`, `Golden Gate`/`Golden Gate`, `Pieces down`/`Teile unten`; otherwise plain English like the other buttons.
- Every commit ends with the repo's usual trailer lines if the session provides them.

## Review Focus

- **The bascule leaf tips at rest**: its centre of mass is outside its support; only the tower load on its end holds it. Unit test `towerBridge_LeafCounterweightHoldsIt` (ratio > 1.2) and harness row `stable` (Task 2, tuning in Step 3).
- **Hangers snap at rest or on a gentle hang** (`goldengate.html` rows `stable`, `hang` must report 0 snapped) or **a shot does not snap anything** (row `snap`): tuning order in Task 6 Step 3, `hang` must keep passing.
- **Sleeping deck ignores a moving saddle**: if row `tower` shows the saddle gone and the deck untouched, wake each rope's deck while its saddle is awake (Task 6 Step 3 item 4).
- **Joints outlive their bodies**: `clearTargets()` removes bridge joints before the bodies (Task 7).
- **Portrait framing**: the Golden Gate is 29 m wide; `fitCamera()` pulls back — check the 390×844 screenshot (Task 8).

---

## Part 1: Tower Bridge

### Task 1: Tower Bridge layout

**Files:**
- Create: `targets/bridges.js`
- Test: `test/bridges.test.mjs`

**Interfaces:** consumes `overlappingPairs`, `unsupported` (`test/layout-geometry.mjs`), `massFor` (`targets/apk-layouts.js`, test only); produces `TOWER_BRIDGE`, `towerBridgeLayout()` → `[{ part, hx, hy, hz, x, y, z, ry: 0, spike? }]`, `part` ∈ `shaft | leaf | walkway | cap | turret | roof | pier | sidedeck | abutment`.

- [ ] **Step 1: Write the failing tests** — `test/bridges.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOWER_BRIDGE, towerBridgeLayout } from '../targets/bridges.js';
import { overlappingPairs, unsupported } from './layout-geometry.mjs';
import { massFor } from '../targets/apk-layouts.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const count = (boxes, part) => boxes.filter(b => b.part === part).length;
const top = (b) => b.y + b.hy, bottom = (b) => b.y - b.hy;

test('towerBridge_46BoxesByPart', () => {
  const b = towerBridgeLayout();
  assert.equal(b.length, 46);
  assert.deepEqual(['shaft', 'leaf', 'walkway', 'cap', 'turret', 'roof', 'pier', 'sidedeck', 'abutment'].map(p => count(b, p)), [24, 2, 2, 2, 8, 2, 2, 2, 2]);
});
test('towerBridge_NoOverlaps_EverythingSupported', () => {
  const b = towerBridgeLayout();
  assert.deepEqual(overlappingPairs(b), []);
  assert.deepEqual(unsupported(b), []);
});
const mirrored = (boxes) => boxes.every(a => boxes.some(o => o.part === a.part && Math.abs(o.x + a.x) < 1e-9 && Math.abs(o.y - a.y) < 1e-9 && Math.abs(o.z - a.z) < 1e-9 && Math.abs(o.hx - a.hx) < 1e-9));
test('towerBridge_MirrorSymmetricInX', () => assert.ok(mirrored(towerBridgeLayout())));
test('towerBridge_LeavesMeetAtTheCentreAtRoadLevel', () => {
  const leaves = towerBridgeLayout().filter(b => b.part === 'leaf').sort((p, q) => p.x - q.x);
  close(leaves[0].x + leaves[0].hx, -0.001); close(leaves[1].x - leaves[1].hx, 0.001);
  for (const l of leaves) { close(bottom(l), 2 * TOWER_BRIDGE.course); close(l.hy * 2, TOWER_BRIDGE.deckCourse); }
});
test('towerBridge_LeafCounterweightHoldsIt', () => {
  // the leaf tips about the inner tower face; the tower load on its end (each box's x-share over the
  // leaf end, at that overlap's centroid) holds it. The mass scale cancels.
  const b = towerBridgeLayout(), T = TOWER_BRIDGE;
  const leaf = b.find(o => o.part === 'leaf' && o.x > 0);
  const edge = T.towerX - T.half, end = T.towerX;       // leaf end rests on x ∈ [edge, end]
  const tipping = massFor(leaf) * (edge - leaf.x);
  let holding = 0;
  for (const o of b) {
    if (o === leaf || bottom(o) < top(leaf) - 1e-9 || o.x - o.hx >= end || o.x + o.hx <= edge) continue;
    const lo = Math.max(o.x - o.hx, edge), hi = Math.min(o.x + o.hx, end);
    holding += massFor(o) * ((hi - lo) / (2 * o.hx)) * ((lo + hi) / 2 - edge);
  }
  assert.ok(holding / tipping > 1.2, `holding/tipping = ${(holding / tipping).toFixed(2)}`);
});
test('towerBridge_WalkwaysSpanBothTowersUnderTheCaps', () => {
  const b = towerBridgeLayout(), T = TOWER_BRIDGE, walks = b.filter(o => o.part === 'walkway');
  for (const w of walks) { close(w.hx, T.towerX + T.half); close(Math.abs(w.z), T.walkwayZ); assert.ok(bottom(w) > 2.5); }
  for (const c of b.filter(o => o.part === 'cap')) close(bottom(c), top(walks[0]));
});
test('towerBridge_SpikesOnlyOnTurretsAndRoof_SideDeckClearOfTheTower', () => {
  const b = towerBridgeLayout(), T = TOWER_BRIDGE;
  const capTop = top(b.find(o => o.part === 'cap'));
  for (const o of b) {
    if (o.part === 'turret' || o.part === 'roof') { close(bottom(o), capTop); assert.ok(o.spike > 0); } else assert.equal(o.spike, undefined);
  }
  const deck = b.find(o => o.part === 'sidedeck' && o.x > 0), ab = b.find(o => o.part === 'abutment' && o.x > 0);
  assert.ok(deck.x - deck.hx > T.towerX + T.half && deck.x + deck.hx > ab.x - ab.hx);   // past the tower face, onto the abutment
});
```

- [ ] **Step 2: Run it to make sure it fails** — `node --test test/bridges.test.mjs` → FAIL, `Cannot find module '../targets/bridges.js'`.

- [ ] **Step 3: Implement** — `targets/bridges.js`:

```js
// Pure layout module for the bridge targets (#116): a stone Tower Bridge and a red Golden Gate, both
// running along x in front of the camera. No THREE, no DOM. Boxes { part, hx, hy, hz, x, y, z, ry, … }
// in base units, ground at y = 0, centred on x = z = 0; index.html scales by TSCALE 2 and shifts z by
// -6. Touching faces keep CLR apart (#9). Spec: docs/superpowers/specs/2026-12-02-issue-116-bridges-design.md

const CLR = 0.001;

function emitter(boxes) {
  return (part, hx, hy, hz, x, y, z, extra = {}) => boxes.push({ part, hx, hy, hz, x, y, z, ry: 0, ...extra });
}

// ---- Tower Bridge ------------------------------------------------------------
export const TOWER_BRIDGE = {
  towerX: 2.2, half: 0.6,          // tower centres ±towerX, footprint 1.2 × 1.2
  course: 0.5, deckCourse: 0.3,    // shaft course (two blocks, alternating bond); road-level course (leaf + outer block)
  walkwayHeight: 0.7, walkwayZ: 0.45, walkwayHalfDepth: 0.15,
  capHalf: 0.7, capHeight: 0.2,
  turret: { half: 0.15, height: 0.6, spike: 0.3, offset: 0.5 },
  roof: { half: 0.3, height: 0.6, spike: 0.5 },
  sidePierX: 3.0, sidePierHalf: 0.15,
  sideDeckEnd: 4.6, abutmentX: 4.6, abutmentHalf: 0.4,
};

export function towerBridgeLayout() {
  const T = TOWER_BRIDGE, boxes = [], emit = emitter(boxes);
  const c = T.course, d = T.deckCourse, h = T.half;
  const deckY = 2 * c, walkY = 5 * c + d, capY = walkY + T.walkwayHeight, topY = capY + T.capHeight;
  const courseBottoms = [0, c, deckY + d, deckY + d + c, deckY + d + 2 * c];   // c0 c1 c3 c4 c5
  for (const sgn of [-1, 1]) {
    const tx = sgn * T.towerX;
    courseBottoms.forEach((y0, i) => {
      for (const s of [-1, 1]) {
        if (i % 2 === 0) emit('shaft', h, c / 2, h / 2 - CLR, tx, y0 + c / 2, s * h / 2);          // two blocks along x
        else emit('shaft', h / 2 - CLR, c / 2, h, tx + s * h / 2, y0 + c / 2, 0);                  // two blocks along z
      }
    });
    // road level: the leaf reaches from the centre into the tower, the outer block fills the footprint
    emit('leaf', T.towerX / 2 - CLR, d / 2, h, sgn * T.towerX / 2, deckY + d / 2, 0);
    emit('shaft', h / 2 - CLR, d / 2, h, tx + sgn * h / 2, deckY + d / 2, 0);
    // walkway level: the middle block between the two walkways, then the cap, turrets and roof
    emit('shaft', h, T.walkwayHeight / 2, T.walkwayZ - T.walkwayHalfDepth - CLR, tx, walkY + T.walkwayHeight / 2, 0);
    emit('cap', T.capHalf, T.capHeight / 2, T.capHalf, tx, capY + T.capHeight / 2, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const t = T.turret;
      emit('turret', t.half, t.height / 2, t.half, tx + sx * t.offset, topY + t.height / 2, sz * t.offset, { spike: t.spike });
    }
    emit('roof', T.roof.half, T.roof.height / 2, T.roof.half, tx, topY + T.roof.height / 2, 0, { spike: T.roof.spike });
    // side span: pier just outside the tower, abutment, deck on both
    emit('pier', T.sidePierHalf, deckY / 2, h, sgn * T.sidePierX, deckY / 2, 0);
    emit('abutment', T.abutmentHalf, deckY / 2, h, sgn * T.abutmentX, deckY / 2, 0);
    const x0 = T.towerX + h + CLR, x1 = T.sideDeckEnd;
    emit('sidedeck', (x1 - x0) / 2, d / 2, h, sgn * (x0 + x1) / 2, deckY + d / 2, 0);
  }
  for (const s of [-1, 1]) emit('walkway', T.towerX + h, T.walkwayHeight / 2, T.walkwayHalfDepth, 0, walkY + T.walkwayHeight / 2, s * T.walkwayZ);
  return boxes;
}
```

- [ ] **Step 4: Run the tests** — `node --test test/bridges.test.mjs` → 7 pass; `node --test test/*.test.mjs` → all pass. If `unsupported` lists the leaf or `overlappingPairs` the outer block, check the CLR signs (leaf `0.001..2.199`, outer block `2.201..2.799`).

- [ ] **Step 5: Commit**

```bash
git add targets/bridges.js test/bridges.test.mjs
git commit -m "feat(targets): tower bridge layout (#116)"
```

### Task 2: Tower Bridge harness

**Files:**
- Create: `test/harness/towerbridge.html`

**Interfaces:** consumes `towerBridgeLayout()`, `massFor`; backend `addBody`, `step`, `wake`, `setVelocity`, `destroy`.

- [ ] **Step 1: Write the harness** — `test/harness/towerbridge.html` (same head/style/`row()` boilerplate as `test/harness/domino.html`, title `Tower Bridge`):

```html
<!-- Tower Bridge harness (#116): builds towerBridgeLayout() on the real crashcat backend with the
     body spec of addTargetBody in index.html (TSCALE 2, masonry, massFor × MASONRY_MASS_SCALE, zC −6)
     and checks that it stands (the counterweighted bascule leaves included) and that a cannonball
     into a tower brings pieces down. Title becomes TOWERBRIDGE PASS/FAIL. -->
<pre id="out">running…</pre>
<script type="module">
import { createCrashcatBackend } from '../../physics/backend-crashcat.js';
import { towerBridgeLayout, TOWER_BRIDGE } from '../../targets/bridges.js';
import { massFor } from '../../targets/apk-layouts.js';
// … out/lines/allPass/row() as in domino.html …
const DT = 1 / 60, S = 2, ZC = -6, MASONRY_MASS_SCALE = 0.25;
let cc;
async function fresh() {
  cc ??= await import('https://esm.sh/crashcat@0.0.5');
  const phys = createCrashcatBackend(cc);
  phys.addBody({ shape: { kind: 'ground' }, mass: 0, material: 'ground', position: { x: 0, y: 0, z: 0 }, isStatic: true });
  const pieces = towerBridgeLayout().map(b => {
    const home = { x: b.x * S, y: b.y * S, z: (b.z + ZC) * S };
    const body = phys.addBody({ shape: { kind: 'box', halfExtents: [b.hx * S, b.hy * S, b.hz * S] }, mass: massFor(b) * MASONRY_MASS_SCALE, material: 'masonry',
      startAsleep: true, position: home, linearDamping: 0.15, angularDamping: 0.3, sleepSpeedLimit: 0.3, sleepTimeLimit: 0.5 });   // as addTargetBody
    return { ...b, home, body };
  });
  return { phys, pieces };
}
function step(ctx, seconds) { for (let f = 0; f < seconds / DT; f++) ctx.phys.step(DT); }
const moved = (p) => { const q = p.body.position; return Math.hypot(q.x - p.home.x, q.y - p.home.y, q.z - p.home.z); };
const upright = (p) => { const q = p.body.quaternion; return Math.abs(q.w); };   // |dot| with the identity home quaternion
const down = (p) => upright(p) < 0.93 || moved(p) > 0.45;                        // index.html's knocked-over rule
function cannonball(ctx, pos, vel) {   // 9 kg like the game's cannonball
  const b = ctx.phys.addBody({ shape: { kind: 'sphere', radius: 0.29 }, mass: 9, material: 'heavy', position: pos, fast: true });
  ctx.phys.setVelocity(b, vel.x, vel.y, vel.z);
}
async function checkStable() {
  const ctx = await fresh();
  for (const p of ctx.pieces) ctx.phys.wake(p.body);
  step(ctx, 10);
  const worst = Math.max(...ctx.pieces.map(moved));
  const leaves = ctx.pieces.filter(p => p.part === 'leaf');
  row(worst < 0.02, 'stable', `max displacement after 10 s: ${worst.toFixed(4)} (< 0.02); leaves upright ${leaves.map(l => upright(l).toFixed(3)).join(' / ')}`);
  ctx.phys.destroy();
}
async function checkTowerHit() {
  const ctx = await fresh();
  const c4 = (2 * TOWER_BRIDGE.course + TOWER_BRIDGE.deckCourse + 1.5 * TOWER_BRIDGE.course) * S;   // course c4 centre
  cannonball(ctx, { x: -TOWER_BRIDGE.towerX * S, y: c4, z: (ZC + 3) * S }, { x: 0, y: 0, z: -30 });
  step(ctx, 10);
  const n = ctx.pieces.filter(down).length;
  const leaf = ctx.pieces.find(p => p.part === 'leaf' && p.x < 0);
  row(n >= 8, 'tower-hit', `cannonball 30 m/s into the left tower at c4: ${n}/46 pieces down (≥ 8)`);
  row(down(leaf), 'leaf', `left leaf tipped: upright ${upright(leaf).toFixed(3)} (information)`, false);
  ctx.phys.destroy();
}
async function main() { await checkStable(); await checkTowerHit(); out.innerHTML = lines.join('\n'); document.title = allPass ? 'TOWERBRIDGE PASS' : 'TOWERBRIDGE FAIL'; }
main().catch(e => { out.textContent = 'ERROR ' + e.stack; document.title = 'TOWERBRIDGE FAIL'; });
</script>
```

- [ ] **Step 2: Run it headless** — serve the repo (`python3 -m http.server 8771` in the background) and run the Playwright snippet from the domino plan (`docs/superpowers/plans/2026-12-01-issue-111-domino.md`, Task 3 Step 2) against `http://localhost:8771/test/harness/towerbridge.html`. Expected `TOWERBRIDGE PASS`: `stable` < 0.02, `tower-hit` ≥ 8. Stop the server by port afterwards (`ss -ltnp 'sport = :8771'`, kill that pid; never `pkill -f`). Without Playwright/Chromium, say so in the PR body and leave the step to the reviewer.

- [ ] **Step 3: Tune only if a row fails**, one knob at a time: `stable` fails on a leaf → `TOWER_BRIDGE.half` stays, but move the leaf's inner end deeper: make the leaf reach `towerX + 0.2` (hx `(towerX + 0.2) / 2 - CLR`, outer block narrower) and update `towerBridge_LeavesMeetAtTheCentreAtRoadLevel`; `stable` fails on turrets/roof → raise `turret.half` 0.15 → 0.2; `tower-hit` < 8 → raise the shot speed 30 → 40 (the game's cannonball reaches 45). Record the measured numbers in the harness header comment.

- [ ] **Step 4: Commit**

```bash
git add test/harness/towerbridge.html
git commit -m "test(harness): tower bridge stands and crumbles (#116)"
```

### Task 3: Tower Bridge in the game

**Files:**
- Modify: `index.html` — imports, `#target` group, `setupTowerBridge()` after `setupDomino()`, `camCfg`, label in `buildTargets()`
- Modify: `README.md`, `CHANGELOG.md`

**Interfaces:** consumes `towerBridgeLayout()`; `addTargetBody(shapeSpec, mesh, mass, pos, quat, sound, material)`, `unitBoxGeo`, `massFor`, `MASONRY_MASS_SCALE`, `TSCALE`.

- [ ] **Step 1: Import** — after the `./targets/domino.js` import line add:

```js
import { TOWER_BRIDGE, towerBridgeLayout, GOLDEN_GATE, goldenGateLayout, goldenGateAnchors, hangerSpecs, spanEnds, spanOf, cablePoint, cableYAt, hangerSnaps, cableSnapped, isBridgeMode } from './targets/bridges.js';
```

(The Golden Gate names arrive in Task 4; until then import only the three Tower Bridge names and extend the line in Task 7.)

- [ ] **Step 2: Button group** — after the closing `</div>` of the Frames `target-group` add (i18n: see Global Constraints):

```html
  <div class="target-group">
    <div class="glabel">Bridges</div>
    <div class="btns">
      <button data-mode="towerbridge">Tower Bridge</button>
      <button data-mode="goldengate">Golden Gate</button>
    </div>
  </div>
```

(Add the Golden Gate button in Task 7 if Part 1 ships alone; a button without a `camCfg` entry would throw in `buildTargets`.)

- [ ] **Step 3: Build function** — after `setupDomino()`:

```js
// Tower Bridge (#116): light stone, blue steel leaves and walkways; turret and roof spikes are mesh-only pyramids on box bodies
const bridgeStoneMatls = ['#cfc5b2', '#c3b9a5', '#d8cfbd'].map(c => new THREE.MeshStandardMaterial({ color: c, roughness: 0.95, flatShading: true }));
const bridgeSteelMatl = new THREE.MeshStandardMaterial({ color: '#3f5f80', roughness: 0.6, metalness: 0.2 });
const bridgeSlateMatl = new THREE.MeshStandardMaterial({ color: '#6c7076', roughness: 0.8, flatShading: true });
const spikeGeo = new THREE.ConeGeometry(Math.SQRT2, 1, 4);   // unit pyramid: square base of half-width 1, height 1
function spikedMesh(b, S, matl) {
  const g = new THREE.Group();
  const box = new THREE.Mesh(unitBoxGeo, matl);
  box.scale.set(2 * b.hx * S, 2 * b.hy * S, 2 * b.hz * S);
  const spike = new THREE.Mesh(spikeGeo, bridgeSlateMatl);
  spike.scale.set(b.hx * S, b.spike * S, b.hz * S);
  spike.rotation.y = Math.PI / 4;
  spike.position.y = (b.hy + b.spike / 2) * S;
  box.castShadow = spike.castShadow = true;
  g.add(box, spike);
  return g;
}
function setupTowerBridge() {
  const S = TSCALE, zC = -6;
  let mi = 0;
  for (const b of towerBridgeLayout()) {
    const matl = b.part === 'leaf' || b.part === 'walkway' ? bridgeSteelMatl : b.part === 'cap' ? bridgeSlateMatl : bridgeStoneMatls[mi++ % bridgeStoneMatls.length];
    let mesh;
    if (b.spike) mesh = spikedMesh(b, S, matl);
    else { mesh = new THREE.Mesh(unitBoxGeo, matl); mesh.scale.set(2 * b.hx * S, 2 * b.hy * S, 2 * b.hz * S); }
    addTargetBody({ kind: 'box', halfExtents: [b.hx * S, b.hy * S, b.hz * S] }, mesh, massFor(b) * MASONRY_MASS_SCALE, [b.x * S, b.y * S, (b.z + zC) * S], null, 'stone', 'masonry');
  }
}
```

`addTargetBody` sets `castShadow` on the Group (harmless) and copies position/quaternion onto it, so the spike follows its box.

- [ ] **Step 4: Camera and label** — in `camCfg` after the `demolitionwide` line:

```js
  towerbridge: { r: 20, ty: 2.0, tz: -6, plat: false, build: setupTowerBridge },
```

and in `buildTargets()` change `targetMode === 'jenga' ? 'Blocks pulled' : 'Blocks down'` to `targetMode === 'jenga' ? 'Blocks pulled' : isBridgeMode(targetMode) ? 'Pieces down' : 'Blocks down'`. Until Task 4 exists, add to `targets/bridges.js`:

```js
export function isBridgeMode(mode) {
  return mode === 'towerbridge' || mode === 'goldengate';
}
```

with the test `isBridgeMode_BothBridges_NotDomino` (`true, true, false`).

- [ ] **Step 5: Docs**
  - `README.md` Switch-target row: append ` · *Bridges:* Tower Bridge / Golden Gate` (Golden Gate once Task 7 ships it).
  - `README.md` Targets paragraph, after the demolition block sentence: `a Tower Bridge of light stone blocks with pointed turrets, the high walkway between the tower tops and two counterweighted bascule leaves that tip into the river when the tower above them is shot away;`.
  - `README.md` harness list, after the `demolition.html` line: ``test/harness/towerbridge.html` checks the Tower Bridge: it stands with its counterweighted bascules, and a cannonball into a tower brings pieces down (title `TOWERBRIDGE PASS`/`FAIL`).``
  - `CHANGELOG.md`, first line under `## [Unreleased]` → `### Added`: `- Tower Bridge target (new Bridges group): two stone towers with pointed turrets, the high walkway between them, two bascule leaves held down only by the tower weight on their ends, and short side spans; shoot the upper tower away and the leaf tips into the river (#116)`.

- [ ] **Step 6: Run all tests and a visual check** — `node --test test/*.test.mjs` → all pass. Serve the repo, open `index.html`, click "Tower Bridge": screenshots at 1280×720 and 390×844 (whole bridge in view, turrets pointed, leaves meeting at the centre) plus one after a cannonball into a tower. For the shot, headless Chromium needs the init script `{const o=performance.now.bind(performance);performance.now=()=>o()/8;}` before the page loads (projectiles are culled after 12 s real time). Attach or describe the screenshots in the PR.

- [ ] **Step 7: Commit**

```bash
git add index.html README.md CHANGELOG.md targets/bridges.js test/bridges.test.mjs
git commit -m "feat(targets): tower bridge target in the new Bridges group (#116)"
```

---

## Part 2: Golden Gate

### Task 4: Golden Gate layout, hangers and cable rules

**Files:**
- Modify: `targets/bridges.js`
- Test: `test/bridges.test.mjs`

**Interfaces:** produces `GOLDEN_GATE`, `storeyPitch()`, `saddleY()`, `goldenGateLayout()` → boxes with `part` ∈ `leg | beam | deck | pier`, `mass`, `tower`/`storey` on legs and beams, `segment` on deck; `goldenGateAnchors()` → 2 static boxes; `saddlePoint(tower, side)`, `anchorPoint(tower, side)`; `hangerSpecs(boxes)` → `[{ deck, segment, side, tower, from, to, length }]`; `spanOf(x)` → 0|1|2; `spanEnds(span, side)` → `[a, b]`; `cablePoint(a, b, t, dip)`; `cableYAt(a, b, x, dip)`; `hangerSnaps(force)`; `cableSnapped(length, rest)`.

- [ ] **Step 1: Write the failing tests** — append to `test/bridges.test.mjs` (extend the import line with the new names):

```js
const gg = () => goldenGateLayout();
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('goldenGate_45BoxesByPart_WithMasses', () => {
  const b = gg();
  assert.equal(b.length, 45);
  assert.deepEqual(['leg', 'beam', 'deck', 'pier'].map(p => count(b, p)), [16, 8, 10, 11]);
  for (const o of b) assert.equal(o.mass, GOLDEN_GATE.mass[o.part]);
  assert.equal(goldenGateAnchors().length, 2);
});
test('goldenGate_NoOverlaps_EverythingSupported_AnchorsIncluded', () => {
  const all = [...gg(), ...goldenGateAnchors()];
  assert.deepEqual(overlappingPairs(all), []);
  assert.deepEqual(unsupported(all), []);
});
test('goldenGate_MirrorSymmetricInX', () => assert.ok(mirrored(gg())));
test('goldenGate_DeckBetweenTheLegs_UnderTheSaddle_OnTwoPiers_LowBeamBelowIt', () => {
  const b = gg();
  const legs = b.filter(o => o.part === 'leg'), piers = b.filter(o => o.part === 'pier');
  for (const d of b.filter(o => o.part === 'deck')) {
    for (const l of legs) assert.ok(Math.abs(l.z) - l.hz >= d.hz, 'leg inside the deck width');
    assert.ok(top(d) < saddleY());
    assert.equal(piers.filter(p => Math.abs(p.x - d.x) < d.hx + p.hx && Math.abs(top(p) - bottom(d)) < 1e-9).length, 2, `deck ${d.segment}`);
  }
  assert.ok(top(b.find(o => o.part === 'beam' && o.storey === 0)) < bottom(b.find(o => o.part === 'deck')));
});
test('hangerSpecs_TwoPerSegment_ToTheNearerSaddleTop_RestLengthIsTheDistance', () => {
  const b = gg(), hs = hangerSpecs(b), G = GOLDEN_GATE;
  assert.equal(hs.length, 20);
  for (const h of hs) {
    const d = b[h.deck], saddle = b.find(o => o.part === 'beam' && o.tower === h.tower && o.storey === G.storeys - 1);
    assert.equal(d.part, 'deck'); assert.equal(h.segment, d.segment); assert.equal(h.tower, d.x < 0 ? 0 : 1);
    close(h.from.y, top(d)); close(h.from.x, d.x); close(h.from.z, h.side * d.hz);
    assert.deepEqual(h.to, saddlePoint(h.tower, h.side));
    close(h.to.x, saddle.x); close(h.to.y, top(saddle)); close(h.to.y, saddleY()); close(h.to.z, h.side * G.legZ);
    close(h.length, dist(h.from, h.to));
  }
  for (const d of b.filter(o => o.part === 'deck')) assert.equal(hs.filter(h => h.segment === d.segment).length, 2);
});
test('spans_SideMainSide_AnchorToSaddleToSaddleToAnchor', () => {
  const G = GOLDEN_GATE;
  assert.deepEqual([spanOf(-G.towerX - 1), spanOf(-G.towerX), spanOf(0), spanOf(G.towerX + 0.1)], [0, 1, 1, 2]);
  for (const side of [-1, 1]) {
    assert.deepEqual(spanEnds(0, side), [anchorPoint(0, side), saddlePoint(0, side)]);
    assert.deepEqual(spanEnds(1, side), [saddlePoint(0, side), saddlePoint(1, side)]);
    assert.deepEqual(spanEnds(2, side), [saddlePoint(1, side), anchorPoint(1, side)]);
  }
  assert.ok(anchorPoint(1, 1).y < saddleY() && anchorPoint(1, 1).x > G.towerX);
});
test('cablePoint_EndsFixed_DipsInTheMiddle_ClearsTheDeck', () => {
  const [a, b] = spanEnds(1, 1), dip = GOLDEN_GATE.cable.dip;
  const closePt = (p, q) => { close(p.x, q.x); close(p.y, q.y); close(p.z, q.z); };
  closePt(cablePoint(a, b, 0, dip), a); closePt(cablePoint(a, b, 1, dip), b);
  close(cablePoint(a, b, 0.5, dip).y, a.y - dip); close(cablePoint(a, b, 0.5, 0).y, (a.y + b.y) / 2);
  close(cableYAt(a, b, 0, dip).y, saddleY() - dip); close(cableYAt(a, b, a.x, dip).y, a.y);
  assert.ok(cablePoint(a, b, 0.5, dip).y > top(gg().find(o => o.part === 'deck')) + 0.5);
});
test('snapRules_HangerAboveForce_CableAboveStretch', () => {
  const f = GOLDEN_GATE.hanger.snapForce;
  assert.deepEqual([hangerSnaps(0), hangerSnaps(f), hangerSnaps(f + 1)], [false, false, true]);
  assert.ok(GOLDEN_GATE.mass.deck * 9.82 / 2 < f / 5);   // a hanging segment loads a hanger far below the threshold
  assert.deepEqual([cableSnapped(10, 10), cableSnapped(11.4, 10), cableSnapped(11.6, 10)], [false, false, true]);
});
```

- [ ] **Step 2: Run it to make sure it fails** — `node --test test/bridges.test.mjs` → FAIL (missing exports).

- [ ] **Step 3: Implement** — append to `targets/bridges.js`:

```js
// ---- Golden Gate -------------------------------------------------------------
export const GOLDEN_GATE = {
  towerX: 3.25, legZ: 0.9, legHalf: 0.25, legHeight: 1.0, beamHeight: 0.3, storeys: 4,
  segments: 10, deckLength: 1.3, deckThickness: 0.12, deckHalfDepth: 0.6,
  pierHalf: 0.15, pierHeight: 1.4,
  anchorX: 7.0, anchorHalf: 0.25, anchorHeight: 0.8,
  mass: { leg: 20, beam: 20, deck: 30, pier: 40 },          // world kg, light steel
  hanger: { snapForce: 2500, frequency: 4, damping: 0.5 },  // snaps above snapForce (N); the spring spreads a catch over a few substeps
  cable: { dip: 2.9, stretch: 0.15, mainPieces: 12, sidePieces: 4 },   // main span sags by dip; a span stretched by more snaps
};

export function storeyPitch() { return GOLDEN_GATE.legHeight + GOLDEN_GATE.beamHeight; }
export function saddleY() { return GOLDEN_GATE.storeys * storeyPitch(); }

export function goldenGateLayout() {
  const G = GOLDEN_GATE, boxes = [], emit = emitter(boxes);
  for (const tower of [0, 1]) {
    const tx = (tower * 2 - 1) * G.towerX;
    for (let storey = 0; storey < G.storeys; storey++) {
      const base = storey * storeyPitch();
      for (const s of [-1, 1]) emit('leg', G.legHalf, G.legHeight / 2, G.legHalf, tx, base + G.legHeight / 2, s * G.legZ, { tower, storey, mass: G.mass.leg });
      emit('beam', G.legHalf, G.beamHeight / 2, G.legZ + G.legHalf, tx, base + G.legHeight + G.beamHeight / 2, 0, { tower, storey, mass: G.mass.beam });
    }
  }
  const n = G.segments, L = G.deckLength;
  for (let k = 0; k <= n; k++) emit('pier', G.pierHalf, G.pierHeight / 2, G.deckHalfDepth, (k - n / 2) * L, G.pierHeight / 2, 0, { mass: G.mass.pier });
  for (let k = 0; k < n; k++) emit('deck', L / 2 - CLR, G.deckThickness / 2, G.deckHalfDepth, (k - n / 2 + 0.5) * L, G.pierHeight + G.deckThickness / 2, 0, { segment: k, mass: G.mass.deck });
  return boxes;
}

// static concrete blocks the cables end on
export function goldenGateAnchors() {
  const G = GOLDEN_GATE;
  return [-1, 1].map(s => ({ part: 'anchor', hx: G.anchorHalf, hy: G.anchorHeight / 2, hz: G.legZ + G.legHalf, x: s * G.anchorX, y: G.anchorHeight / 2, z: 0, ry: 0 }));
}

export function saddlePoint(tower, side) {
  return { x: (tower * 2 - 1) * GOLDEN_GATE.towerX, y: saddleY(), z: side * GOLDEN_GATE.legZ };
}
export function anchorPoint(tower, side) {
  return { x: (tower * 2 - 1) * GOLDEN_GATE.anchorX, y: GOLDEN_GATE.anchorHeight, z: side * GOLDEN_GATE.legZ };
}

// two rope hangers per deck segment, from its top edges to the saddle of the nearer tower, taut
// but unloaded while the deck sits on its piers
export function hangerSpecs(boxes = goldenGateLayout()) {
  const out = [];
  boxes.forEach((b, deck) => {
    if (b.part !== 'deck') return;
    const tower = b.x < 0 ? 0 : 1;
    for (const side of [-1, 1]) {
      const from = { x: b.x, y: b.y + b.hy, z: side * b.hz }, to = saddlePoint(tower, side);
      out.push({ deck, segment: b.segment, side, tower, from, to, length: Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) });
    }
  });
  return out;
}

// cable spans: 0 left side span, 1 main span, 2 right side span
export function spanOf(x) {
  return x < -GOLDEN_GATE.towerX ? 0 : x <= GOLDEN_GATE.towerX ? 1 : 2;
}
export function spanEnds(span, side) {
  if (span === 0) return [anchorPoint(0, side), saddlePoint(0, side)];
  if (span === 1) return [saddlePoint(0, side), saddlePoint(1, side)];
  return [saddlePoint(1, side), anchorPoint(1, side)];
}
// point at parameter t of the cable from a to b with a parabolic dip (0 for a straight span)
export function cablePoint(a, b, t, dip) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - 4 * dip * t * (1 - t), z: a.z + (b.z - a.z) * t };
}
export function cableYAt(a, b, x, dip) {
  const t = Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x)));
  return cablePoint(a, b, t, dip);
}
export function hangerSnaps(force) { return force > GOLDEN_GATE.hanger.snapForce; }
export function cableSnapped(length, rest) { return length > rest * (1 + GOLDEN_GATE.cable.stretch); }
```

- [ ] **Step 4: Run the tests** — `node --test test/bridges.test.mjs` → 16 pass (8 Tower Bridge + `isBridgeMode` + 8 Golden Gate); `node --test test/*.test.mjs` → all pass.

- [ ] **Step 5: Commit**

```bash
git add targets/bridges.js test/bridges.test.mjs
git commit -m "feat(targets): golden gate layout, hangers and cable rules (#116)"
```

### Task 5: Rope joints in the backend

**Files:**
- Modify: `physics/backend-crashcat.js` (next to `addDistanceJoint`, and the returned object)
- Modify: `test/harness/contract.js` (case list and a new case after `distanceJointHoldsLength`)

**Interfaces:** produces `addRopeJoint(a, b, pointA, pointB, maxLength, spring?)` → joint `{ raw, kind: 'distance' }` (removable with `removeJoint`); `jointForce(joint)` → N, 0 when slack or not a distance joint. Evidence: crashcat 0.0.5 `distanceConstraint` exports `create, get, getTotalLambda, remove, setDistance`; with `minDistance < d < maxDistance` the constraint is inactive (lambda 0), at `d ≥ maxDistance` it only pulls; `springSettings = { mode, frequencyOrStiffness, damping }` with `cc.SpringMode.FREQUENCY_AND_DAMPING`; `getTotalLambda` is the impulse of the last `FIXED` substep.

- [ ] **Step 1: Write the failing contract case** — in `test/harness/contract.js` add `ropeJointSlackThenHolds,` after `distanceJointHoldsLength,` in the case list and the function:

```js
// a rope (#116): slack below its length, so a body under it falls freely with 0 N reported; taut
// at its length, it holds the body and reports its weight
function ropeJointSlackThenHolds(phys) {
  const anchor = phys.addBody({ shape: { kind: 'box', halfExtents: [0.1, 0.1, 0.1] }, mass: 0, material: 'stone', position: { x: 0, y: 4, z: 0 }, isStatic: true });
  const b = phys.addBody({ shape: { kind: 'sphere', radius: 0.3 }, mass: 1, material: 'ball', position: { x: 0, y: 3, z: 0 } });
  const j = phys.addRopeJoint(anchor, b, { x: 0, y: 4, z: 0 }, { x: 0, y: 3, z: 0 }, 2.5, { frequency: 4, damping: 0.5 });
  step(phys, 0.3);
  const slackForce = phys.jointForce(j), fallingVy = phys.getVelocity(b).y;   // 0.44 fallen, still slack
  step(phys, 3);
  const dy = anchor.position.y - b.position.y, force = phys.jointForce(j);
  phys.removeJoint(j);
  cleanup(phys, [anchor, b]);
  const pass = slackForce === 0 && fallingVy < -2.5 && Math.abs(dy - 2.5) < 0.1 && Math.abs(force - 9.82) < 3;
  return { name: 'ropeJointSlackThenHolds', pass, detail: `slack force=${slackForce} vy=${fallingVy.toFixed(2)}; hanging dy=${dy.toFixed(3)} (~2.5) force=${force.toFixed(1)} N (~9.8)` };
}
```

- [ ] **Step 2: Run it to make sure it fails** — `test/harness/physics-contract.html` headless → `CONTRACT FAIL`, `phys.addRopeJoint is not a function`.

- [ ] **Step 3: Implement** — in `physics/backend-crashcat.js` after `addDistanceJoint`:

```js
  // A rope between two world points (#116): slack below maxLength, pulls above it. The optional
  // spring { frequency, damping } softens the limit so a catch is spread over a few substeps
  // instead of one impulse spike (the bridge hangers break on that force).
  function addRopeJoint(a, b, pointA, pointB, maxLength, spring) {
    const j = cc.distanceConstraint.create(world, {
      bodyIdA: a.raw.id, bodyIdB: b.raw.id,
      pointA: [pointA.x, pointA.y, pointA.z], pointB: [pointB.x, pointB.y, pointB.z],
      minDistance: 0, maxDistance: maxLength,
      space: cc.ConstraintSpace.WORLD,
      springSettings: spring ? { mode: cc.SpringMode.FREQUENCY_AND_DAMPING, frequencyOrStiffness: spring.frequency, damping: spring.damping } : undefined,
    });
    const joint = { raw: j, kind: 'distance' };
    joints.add(joint);
    return joint;
  }
  // Tension of a distance joint in the last substep, in N: crashcat's total lambda is the impulse
  // applied over one FIXED step; 0 while the rope is slack.
  function jointForce(j) {
    if (!j || j.kind !== 'distance' || !joints.has(j)) return 0;
    return Math.abs(cc.distanceConstraint.getTotalLambda(j.raw)) / FIXED;
  }
```

and add `addRopeJoint, jointForce,` to the returned object after `addDistanceJoint, addFixedJoint, removeJoint,`.

- [ ] **Step 4: Run the contract** — `CONTRACT PASS` with the new case. If `force` reads far from 9.8 while `dy` is right, lambda is not per `FIXED` (check whether `phys.step` ran a different substep count): print `getTotalLambda` for one step and adjust the divisor to the real substep length, then update the comment.

- [ ] **Step 5: Commit**

```bash
git add physics/backend-crashcat.js test/harness/contract.js
git commit -m "feat(physics): rope joints with tension readout (#116)"
```

### Task 6: Golden Gate harness

**Files:**
- Create: `test/harness/goldengate.html`
- Modify (only if tuning is needed): `GOLDEN_GATE.hanger`, `GOLDEN_GATE.cable`, `GOLDEN_GATE.mass` in `targets/bridges.js` and the unit tests that pin them

**Interfaces:** consumes Task 4 exports; `addRopeJoint`, `jointForce`, `removeJoint` (Task 5); `addBody`, `step`, `wake`, `setVelocity`, `stopColliding`, `setGravityFactor`, `setPosition`, `destroy`.

- [ ] **Step 1: Write the harness** — `test/harness/goldengate.html` (boilerplate as before, title `Golden Gate`):

```html
<!-- Golden Gate harness (#116): goldenGateLayout() + anchors on the real crashcat backend with the
     body spec of addTargetBody (TSCALE 2, masonry, layout masses, zC −6), the 20 rope hangers via
     addRopeJoint, and the two rules of updateBridges() every step (hanger snaps above
     GOLDEN_GATE.hanger.snapForce; a span stretched by GOLDEN_GATE.cable.stretch snaps and drops its
     hangers). Title becomes GOLDENGATE PASS/FAIL. -->
<pre id="out">running…</pre>
<script type="module">
import { createCrashcatBackend } from '../../physics/backend-crashcat.js';
import { GOLDEN_GATE, goldenGateLayout, goldenGateAnchors, hangerSpecs, spanOf, spanEnds, hangerSnaps, cableSnapped } from '../../targets/bridges.js';
// … out/lines/allPass/row() …
const DT = 1 / 60, S = 2, ZC = -6;
const W = (p) => ({ x: p.x * S, y: p.y * S, z: (p.z + ZC) * S });   // base → world
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
let cc;
async function fresh() {
  cc ??= await import('https://esm.sh/crashcat@0.0.5');
  const phys = createCrashcatBackend(cc);
  phys.addBody({ shape: { kind: 'ground' }, mass: 0, material: 'ground', position: { x: 0, y: 0, z: 0 }, isStatic: true });
  const boxes = goldenGateLayout();
  const pieces = boxes.map(b => ({ ...b, home: W(b), body: phys.addBody({ /* as towerbridge.html, but */ mass: b.mass, position: W(b) /* … */ }) }));
  for (const a of goldenGateAnchors()) phys.addBody({ shape: { kind: 'box', halfExtents: [a.hx * S, a.hy * S, a.hz * S] }, mass: 0, material: 'masonry', position: W(a), isStatic: true });
  const saddles = [0, 1].map(t => pieces.find(p => p.part === 'beam' && p.tower === t && p.storey === GOLDEN_GATE.storeys - 1));
  const ropes = hangerSpecs(boxes).map(h => ({ ...h, joint: phys.addRopeJoint(pieces[h.deck].body, saddles[h.tower].body, W(h.from), W(h.to), h.length * S, GOLDEN_GATE.hanger), snapped: false }));
  const spans = [];
  for (const side of [-1, 1]) for (const span of [0, 1, 2]) {
    const [a, b] = spanEnds(span, side);
    spans.push({ side, span, ends: [a, b], rest: dist(W(a), W(b)), snapped: false });
  }
  return { phys, pieces, saddles, ropes, spans };
}
function endPoint(ctx, p) {   // live span end: anchors are static, saddles follow their beam (rotation ignored: enough for the stretch rule)
  if (Math.abs(p.x) > GOLDEN_GATE.towerX + 1e-9) return W(p);
  const s = ctx.saddles[p.x < 0 ? 0 : 1], q = s.body.position;
  return { x: q.x + (p.x - s.x) * S, y: q.y + (p.y - s.y) * S, z: q.z + (p.z - s.z) * S };
}
function snapRope(ctx, r) { if (r.snapped) return; ctx.phys.removeJoint(r.joint); r.joint = null; r.snapped = true; }
function applyRules(ctx) {
  for (const r of ctx.ropes) if (!r.snapped && hangerSnaps(ctx.phys.jointForce(r.joint))) snapRope(ctx, r);
  for (const sp of ctx.spans) {
    if (sp.snapped || !cableSnapped(dist(endPoint(ctx, sp.ends[0]), endPoint(ctx, sp.ends[1])), sp.rest)) continue;
    sp.snapped = true;
    for (const r of ctx.ropes) if (r.side === sp.side && spanOf(r.from.x) === sp.span) snapRope(ctx, r);
  }
}
function step(ctx, seconds) { for (let f = 0; f < seconds / DT; f++) { ctx.phys.step(DT); applyRules(ctx); } }
const moved = (p) => dist(p.body.position, p.home);
const snappedCount = (ctx) => ctx.ropes.filter(r => r.snapped).length;
// cannonball(ctx, pos, vel) as in towerbridge.html
function removePier(ctx, x) {
  const p = ctx.pieces.find(o => o.part === 'pier' && Math.abs(o.x - x) < 1e-9);
  ctx.phys.stopColliding(p.body); ctx.phys.setGravityFactor(p.body, 0); ctx.phys.setPosition(p.body, p.home.x, -50, p.home.z);
  for (const o of ctx.pieces) ctx.phys.wake(o.body);
}
async function checkStable() {
  const ctx = await fresh();
  for (const p of ctx.pieces) ctx.phys.wake(p.body);
  step(ctx, 10);
  const worst = Math.max(...ctx.pieces.map(moved));
  row(worst < 0.02 && snappedCount(ctx) === 0, 'stable', `max displacement after 10 s: ${worst.toFixed(4)} (< 0.02), snapped ${snappedCount(ctx)} (0)`);
  ctx.phys.destroy();
}
async function checkHang() {
  const ctx = await fresh();
  removePier(ctx, GOLDEN_GATE.deckLength);          // the pier at x 1.3 goes: segments at 0.65 and 1.95 keep one pier and their hangers
  step(ctx, 10);
  const decks = ctx.pieces.filter(p => p.part === 'deck' && Math.abs(p.x - GOLDEN_GATE.deckLength) < GOLDEN_GATE.deckLength);
  const low = Math.min(...decks.map(d => d.body.position.y));
  row(low > 2.0 && snappedCount(ctx) === 0, 'hang', `pier at x 1.3 removed: lowest segment y ${low.toFixed(2)} (> 2.0; pier tops 2.8), snapped ${snappedCount(ctx)} (0)`);
  ctx.phys.destroy();
}
async function checkSnap() {
  const ctx = await fresh();
  const seg = ctx.pieces.find(p => p.part === 'deck' && Math.abs(p.x + 0.65) < 1e-9);
  cannonball(ctx, { x: seg.home.x, y: seg.home.y, z: (ZC + 3) * S }, { x: 0, y: 0, z: -35 });   // from the camera side into the deck edge
  step(ctx, 10);
  const mine = ctx.ropes.filter(r => r.segment === seg.segment && r.snapped).length;
  row(mine >= 1 && seg.body.position.y < 0.5, 'snap', `cannonball 35 m/s into the segment at x −0.65: hangers snapped ${mine}/2 (≥ 1), segment y ${seg.body.position.y.toFixed(2)} (< 0.5)`);
  ctx.phys.destroy();
}
async function checkTower() {
  const ctx = await fresh();
  const leg = ctx.pieces.find(p => p.part === 'leg' && p.tower === 0 && p.storey === 1 && p.z > 0);
  const saddleY0 = ctx.saddles[0].body.position.y;
  cannonball(ctx, { x: leg.home.x, y: leg.home.y, z: (ZC + 0.9 + 3) * S }, { x: 0, y: 0, z: -40 });
  step(ctx, 15);
  const drop = saddleY0 - ctx.saddles[0].body.position.y;
  const spans = ctx.spans.filter(sp => sp.span <= 1 && sp.snapped).length;
  const fallen = ctx.pieces.filter(p => p.part === 'deck' && p.body.position.y < 2.0).length;
  row(drop > 2 && spans === 4, 'tower', `cannonball 40 m/s into the left storey-1 leg: saddle dropped ${drop.toFixed(2)} (> 2), spans snapped there ${spans}/4 (4)`);
  row(fallen > 0, 'tower-deck', `deck segments below 2.0: ${fallen}/10 (information)`, false);
  ctx.phys.destroy();
}
async function main() { await checkStable(); await checkHang(); await checkSnap(); await checkTower(); out.innerHTML = lines.join('\n'); document.title = allPass ? 'GOLDENGATE PASS' : 'GOLDENGATE FAIL'; }
main().catch(e => { out.textContent = 'ERROR ' + e.stack; document.title = 'GOLDENGATE FAIL'; });
</script>
```

- [ ] **Step 2: Run it headless** — as in Task 2. Expected `GOLDENGATE PASS`: `stable` < 0.02 / 0 snapped, `hang` > 2.0 / 0 snapped, `snap` ≥ 1 and on the ground, `tower` drop > 2 and 4 spans.

- [ ] **Step 3: Tune only if a row fails**, one knob at a time, rerunning all rows after each:
  1. `stable` or `hang` snap hangers: raise `hanger.frequency` 4 → 6 (softer catch per substep), then `hanger.snapForce` 2500 → 3500.
  2. `snap` leaves the segment swinging: lower `snapForce` 2500 → 1500 (keep `hang` passing), then raise the shot speed 35 → 45.
  3. `snap` segment never leaves its piers (the ball glanced off the thin edge): aim 0.1 world higher (`seg.home.y + 0.1`).
  4. `tower` saddle falls but the deck never moves although ropes should pull: crashcat did not wake the sleeping deck through the constraint; in `applyRules` add `if (!r.snapped && !ctx.phys.isSleeping(ctx.saddles[r.tower].body)) ctx.phys.wake(ctx.pieces[r.deck].body);` and the same line in `updateBridges()` (Task 7).
  5. `tower` spans do not snap although the tower is down: lower `cable.stretch` 0.15 → 0.1.
  Record the measured numbers in the harness header comment.

- [ ] **Step 4: Commit**

```bash
git add test/harness/goldengate.html targets/bridges.js test/bridges.test.mjs
git commit -m "test(harness): golden gate hangs, snaps and collapses (#116)"
```

### Task 7: Golden Gate in the game

**Files:**
- Modify: `index.html` — import line (Task 3 Step 1 full form), Golden Gate button (if not yet added), `setupGoldenGate()` + `updateBridges()` + `clearBridge()` after `setupTowerBridge()`, `camCfg`, `clearTargets()`, `animate()`
- Modify: `README.md`, `CHANGELOG.md`

**Interfaces:** consumes Task 4 exports; `phys.addRopeJoint`, `jointForce`, `removeJoint`, `removeBody`; `addTargetBody`, `unitBoxGeo`, `barrels`; the `InstancedMesh` + `compose` pattern of the net cloth (`netSegGeo`).

- [ ] **Step 1: Build, update and clear** — after `setupTowerBridge()`:

```js
// Golden Gate (#116): orange steel on short piers; each deck segment hangs on two rope joints to the
// saddle (top beam) of the nearer tower, which snap above GOLDEN_GATE.hanger.snapForce. Cables and
// hangers are instanced cylinders through live body points; a span stretched by cable.stretch snaps.
const orangeMatl = new THREE.MeshStandardMaterial({ color: '#c0442a', roughness: 0.55, metalness: 0.2 });
const cableMatl = new THREE.MeshStandardMaterial({ color: '#7a3a2a', roughness: 0.8 });
const cableGeo = new THREE.CylinderGeometry(1, 1, 1, 6);   // unit rod along +Y; scaled per instance
let bridge = null;

function setupGoldenGate() {
  const S = TSCALE, zC = -6, G = GOLDEN_GATE;
  const W = (p) => ({ x: p.x * S, y: p.y * S, z: (p.z + zC) * S });
  const boxes = goldenGateLayout();
  const pieces = boxes.map(b => {
    const mesh = new THREE.Mesh(unitBoxGeo, orangeMatl);
    mesh.scale.set(2 * b.hx * S, 2 * b.hy * S, 2 * b.hz * S);
    const w = W(b);
    addTargetBody({ kind: 'box', halfExtents: [b.hx * S, b.hy * S, b.hz * S] }, mesh, b.mass, [w.x, w.y, w.z], null, 'metal', 'masonry');
    return barrels[barrels.length - 1];
  });
  const anchors = goldenGateAnchors().map(a => {   // static, not in barrels: they never count as down
    const body = phys.addBody({ shape: { kind: 'box', halfExtents: [a.hx * S, a.hy * S, a.hz * S] }, mass: 0, material: 'masonry', position: W(a), isStatic: true });
    const mesh = new THREE.Mesh(unitBoxGeo, bridgeSlateMatl);
    mesh.scale.set(2 * a.hx * S, 2 * a.hy * S, 2 * a.hz * S);
    mesh.position.copy(body.position); mesh.receiveShadow = true; scene.add(mesh);
    return { body, mesh };
  });
  const saddles = [0, 1].map(t => pieces[boxes.findIndex(b => b.part === 'beam' && b.tower === t && b.storey === G.storeys - 1)]);
  const ropes = hangerSpecs(boxes).map(h => ({
    ...h, snapped: false,
    deckPiece: pieces[h.deck], saddle: saddles[h.tower],
    joint: phys.addRopeJoint(pieces[h.deck].body, saddles[h.tower].body, W(h.from), W(h.to), h.length * S, G.hanger),
  }));
  const spans = [];
  for (const side of [-1, 1]) for (const span of [0, 1, 2]) {
    const [a, b] = spanEnds(span, side);
    const pieceCount = span === 1 ? G.cable.mainPieces : G.cable.sidePieces;
    spans.push({ side, span, ends: [a, b], pieceCount, first: spans.reduce((n, s) => n + s.pieceCount, 0), snapped: false, rest: 0 });
  }
  const cableMesh = new THREE.InstancedMesh(cableGeo, cableMatl, spans.reduce((n, s) => n + s.pieceCount, 0));
  const hangerMesh = new THREE.InstancedMesh(cableGeo, cableMatl, ropes.length);
  for (const m of [cableMesh, hangerMesh]) { m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = true; scene.add(m); }
  bridge = { S, W, boxes, pieces, anchors, saddles, ropes, spans, cableMesh, hangerMesh };
  for (const sp of spans) sp.rest = dist3(spanEnd(sp.ends[0]), spanEnd(sp.ends[1]));
  drawBridge();
}
const dist3 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
// live world point of a cable end or deck edge: its base-unit offset from the box centre, rotated with the body
const bridgeV = new THREE.Vector3(), bridgeQ = new THREE.Quaternion();
function bodyPoint(piece, box, p) {
  const S = bridge.S, c = piece.body.position;
  bridgeV.set((p.x - box.x) * S, (p.y - box.y) * S, (p.z - box.z) * S).applyQuaternion(bridgeQ.copy(piece.body.quaternion));
  return { x: c.x + bridgeV.x, y: c.y + bridgeV.y, z: c.z + bridgeV.z };
}
function spanEnd(p) {
  if (Math.abs(p.x) > GOLDEN_GATE.towerX + 1e-9) return bridge.W(p);          // anchor: static
  const tower = p.x < 0 ? 0 : 1;
  return bodyPoint(bridge.saddles[tower], bridge.boxes.find(b => b.part === 'beam' && b.tower === tower && b.storey === GOLDEN_GATE.storeys - 1), p);
}
function snapHanger(r) {
  if (r.snapped) return;
  phys.removeJoint(r.joint); r.joint = null; r.snapped = true;
}
function updateBridges() {
  if (!bridge) return;
  for (const r of bridge.ropes) if (!r.snapped && hangerSnaps(phys.jointForce(r.joint))) snapHanger(r);
  for (const sp of bridge.spans) {
    if (sp.snapped || !cableSnapped(dist3(spanEnd(sp.ends[0]), spanEnd(sp.ends[1])), sp.rest)) continue;
    sp.snapped = true;
    for (const r of bridge.ropes) if (r.side === sp.side && spanOf(r.from.x) === sp.span) snapHanger(r);
  }
  drawBridge();
}
const rodM = new THREE.Matrix4(), rodP = new THREE.Vector3(), rodQ = new THREE.Quaternion(), rodS = new THREE.Vector3(), rodD = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0);
// instance i of mesh becomes a rod of the given radius from a to b; a zero-length rod hides it
function setRod(mesh, i, a, b, radius) {
  rodD.set(b.x - a.x, b.y - a.y, b.z - a.z);
  const len = rodD.length();
  rodP.set((a.x + b.x) / 2, (a.y + b.y) / 2, (a.z + b.z) / 2);
  rodQ.setFromUnitVectors(UP, len > 1e-6 ? rodD.divideScalar(len) : UP);
  mesh.setMatrixAt(i, rodM.compose(rodP, rodQ, rodS.set(len > 0 ? radius : 0, len, len > 0 ? radius : 0)));
}
function drawBridge() {
  const { spans, ropes, cableMesh, hangerMesh, S } = bridge;
  const dipOf = (sp) => sp.span === 1 ? GOLDEN_GATE.cable.dip * S : 0;
  for (const sp of spans) {
    const a = spanEnd(sp.ends[0]), b = spanEnd(sp.ends[1]);
    for (let i = 0; i < sp.pieceCount; i++) {
      const p0 = cablePoint(a, b, i / sp.pieceCount, dipOf(sp));
      setRod(cableMesh, sp.first + i, p0, sp.snapped ? p0 : cablePoint(a, b, (i + 1) / sp.pieceCount, dipOf(sp)), 0.06);
    }
  }
  ropes.forEach((r, i) => {
    const sp = spans.find(s => s.side === r.side && s.span === spanOf(r.from.x));
    const foot = bodyPoint(r.deckPiece, bridge.boxes[r.deck], r.from);
    setRod(hangerMesh, i, foot, r.snapped ? foot : cableYAt(spanEnd(sp.ends[0]), spanEnd(sp.ends[1]), foot.x, dipOf(sp)), 0.025);
  });
  cableMesh.instanceMatrix.needsUpdate = hangerMesh.instanceMatrix.needsUpdate = true;
}
function clearBridge() {
  if (!bridge) return;
  for (const r of bridge.ropes) if (r.joint) phys.removeJoint(r.joint);
  for (const a of bridge.anchors) { phys.removeBody(a.body); scene.remove(a.mesh); }
  scene.remove(bridge.cableMesh, bridge.hangerMesh);
  bridge = null;
}
```

If Task 6 Step 3 item 4 was needed, add to `updateBridges()` before the snap loop: `for (const r of bridge.ropes) if (!r.snapped && !phys.isSleeping(r.saddle.body)) phys.wake(r.deckPiece.body);`.

- [ ] **Step 2: Wire it** —
  - `camCfg`: `goldengate: { r: 26, ty: 2.6, tz: -6, plat: false, build: setupGoldenGate },`
  - `clearTargets()`: first line `clearBridge();   // rope joints before the bodies they tie (#116)`.
  - `animate()`: after `if (isDemolitionMode(targetMode)) updateDemolition();` add `updateBridges();`.
  - Button `goldengate` in the Bridges group if Task 3 shipped without it; the `isBridgeMode` label already covers it.

- [ ] **Step 3: Docs**
  - `README.md` Switch-target row: `*Bridges:* Tower Bridge / Golden Gate`.
  - `README.md` Targets paragraph, after the Tower Bridge entry: `and a Golden Gate in international orange, its deck on short piers between two four-storey towers and hung from the main cables on rope hangers that snap when overloaded, so a shot into the deck drops a segment and a toppled tower snaps its cable spans;`.
  - `README.md` harness list, after the `towerbridge.html` line: ``test/harness/goldengate.html` checks the Golden Gate: it stands with slack hangers, a segment that loses a pier hangs on them, a cannonball into the deck snaps them and drops it, a toppled tower snaps its cable spans (title `GOLDENGATE PASS`/`FAIL`).``
  - `CHANGELOG.md` under `### Added`, after the Tower Bridge line: `- Golden Gate target (Bridges group): two orange steel towers and a deck on short piers, hung from the main cables by rope hangers that really carry it and snap when overloaded; knock a pier out and the deck swings, shoot the deck and a segment tears loose, topple a tower and its cable spans snap (#116)`.

- [ ] **Step 4: Run everything** — `node --test test/*.test.mjs` → all pass; both harnesses and the contract harness `PASS`.

- [ ] **Step 5: Commit**

```bash
git add index.html README.md CHANGELOG.md
git commit -m "feat(targets): golden gate target with breakable cable hangers (#116)"
```

### Task 8: Visual check (screenshot gate)

**Files:** none (PR body only).

- [ ] **Step 1: Screenshots** — with the `performance.now` init script from Task 3 Step 6, load `index.html` headless at 1280×720 and 390×844 and click "Golden Gate": whole bridge in view, four-storey orange towers, two cables with the parabola over the main span, 20 vertical hangers reaching the cable, deck between the legs. Fire a cannonball into a main-span deck segment: it tears off, at least one hanger disappears, the rest stays. Compare with the spec sketches: cables end on the anchor tops, nothing passes through a leg or the deck, spikes are pointed. Fix only rendering here; a physics finding goes back to Task 6.

- [ ] **Step 2: PR body** — attach or describe the screenshots (both bridges), the measured harness numbers and any tuning knob that changed; open the PR against `main` with the repo's PR template.
