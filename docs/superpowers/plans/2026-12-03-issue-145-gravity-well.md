# Gravity Well Tool Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the "Gravity well" tool (Powers group, key `.`): a click sets a glowing violet vortex above the aim point that for 3.5 s draws every piece nearby toward its centre, lifts them into a clump, then fades and drops them.

**Architecture:** A pure module `weapons/gravity-well.js` holds the constants, the ramp, the pull force (linear falloff, dead zone at the centre, mass-proportional) and the particle spiral (no THREE, no DOM, `node --test`). `index.html` spawns a well in `shootBall` (aim point like `disruptorBlast`), keeps running wells in `wells[]` and advances them in `updateWells(dt, now)` next to the hurricane loop (force + damping over `phys.bodies()`, ring spin, particle spiral, light, removal), and clears them on rebuild and reset. A headless harness proves gather, release and reach on the real backend.

**Tech Stack:** Vanilla ES modules, three.js 0.160 (import map in `index.html`), crashcat 0.0.5 via `physics/backend-crashcat.js`, WebAudio, `node --test`, headless Chromium + Playwright for the harness.

**Spec:** `docs/superpowers/specs/2026-12-03-issue-145-gravity-well-design.md`

## Global Constraints

- No new dependencies; no build step. `weapons/gravity-well.js` imports nothing from THREE or the DOM.
- Base units for lengths in the module (`radius`, `lift`, `inner`), `index.html` passes `TSCALE` as `S`; `accel` is m/s² in the world (the hurricane and Magneto also use world accelerations).
- Glossary words in everything a player sees (`docs/glossary.md`): tool, piece, throw, tries; no "shoot", "target", "weapon".
- Tool id `gravity`; button last in the Powers group (after `beamer` / `tractor` if merged first); `WEAPON_GROUPS.powers` matches the markup (drift test); `weapon.gravity` = Gravity well / Schwerkraft-Anomalie; `WEAPONS_ADDED.gravity` = the day the PR is opened.
- Docs in English; CHANGELOG under `## [Unreleased]` → `### Added`.
- Every commit ends with the repo's usual trailer lines if the session provides them.
- #143 and #144 edit the same `index.html` regions (Powers buttons, key handler, `shootBall`, `animate`, `reset`): if one is already merged, append after its lines, never reorder.

## Review Focus

- **Force, not impulse:** `wellPull` returns a force (N) applied with `phys.applyForce` every frame (frame-rate independent per the backend contract), not `applyImpulse · dt` like the hurricane; the harness `gather` row runs at 60 Hz steps.
- **Every dynamic body:** the loop goes over `phys.bodies()` with `mass > 0` (pieces of all materials, boards, shards, projectiles), not over `barrels[]`.
- **Dead zone and damping:** inside `inner·S` the force is 0 and the ×0.9 damping still applies, so the clump rests; without it pieces jitter through the centre.
- **Removal:** at `wellDone` the group leaves the scene and its geometries/materials are disposed; `clearWells()` runs from `buildTargets()` and `reset()`; `__bsBridge.stats().wells` is 0 after `R`.
- **Try counting:** always one try per click (like Lightning/Disruptor), also on a ground point.
- **Frame cost:** the 200-particle update writes one `Float32Array`; no per-frame allocation (reuse the `{ r, a, y }` records).

---

### Task 1: Pure module — constants, ramp, pull, spiral

**Files:**
- Create: `weapons/gravity-well.js`, `test/gravity-well.test.mjs`

**Interfaces:**
- Produces: `WELL`, `wellRamp(age)`, `wellDone(age)`, `wellPull(centre, pos, mass, S, ramp)`, `spawnParticle(rng, S)`, `spiralStep(p, dt, S, rng)`.

- [ ] **Step 1: Write the failing test** — `test/gravity-well.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WELL, wellRamp, wellDone, wellPull, spawnParticle, spiralStep } from '../weapons/gravity-well.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const C = { x: 0, y: 4, z: -6 };

test('WELL_Spec_Values', () => {
  assert.deepEqual(WELL, { radius: 5, lift: 1.2, inner: 0.5, accel: 28, duration: 3.5, rampIn: 0.4, rampOut: 0.6, damping: 0.9, particles: 200 });
});
test('wellRamp_InFullOutGone', () => {
  close(wellRamp(0), 0); close(wellRamp(0.2), 0.5); close(wellRamp(0.4), 1); close(wellRamp(2), 1);
  close(wellRamp(3.5 - 0.3), 0.5); close(wellRamp(3.5), 0); close(wellRamp(9), 0);
});
test('wellDone_AtDuration', () => { assert.equal(wellDone(3.49), false); assert.equal(wellDone(3.5), true); });
test('wellPull_PointsAtTheCentre_LinearFalloff_ScalesWithMass', () => {
  const f = wellPull(C, { x: 5, y: 4, z: -6 }, 2, 2, 1);   // 5 m out of 10: half strength
  close(f.x, -2 * WELL.accel * 0.5); close(f.y, 0); close(f.z, 0);
  const g = wellPull(C, { x: 5, y: 4, z: -6 }, 4, 2, 0.5);
  close(g.x, f.x);   // twice the mass at half the ramp
});
test('wellPull_NullOutsideTheRadius_ZeroInsideTheDeadZone', () => {
  assert.equal(wellPull(C, { x: 10.01, y: 4, z: -6 }, 1, 2, 1), null);
  assert.deepEqual(wellPull(C, { x: 0.5, y: 4, z: -6 }, 1, 2, 1), { x: 0, y: 0, z: 0 });
});
test('spawnParticle_OnTheOuterRim', () => {
  const p = spawnParticle(() => 0.25, 2);
  close(p.r, 0.8 * WELL.radius * 2); close(p.a, 0.25 * 2 * Math.PI); assert.ok(Math.abs(p.y) <= 2);
});
test('spiralStep_ShrinksAndTurns_RespawnsAtTheCore', () => {
  const p = spiralStep({ r: 4, a: 0, y: 1 }, 1 / 60, 2, () => 0);
  close(p.r, 4 * 0.985); close(p.a, 3 / 60); assert.ok(p.y < 1 && p.y > 0);
  const q = spiralStep({ r: 0.5, a: 1, y: 0 }, 1 / 60, 2, () => 0.5);
  close(q.r, 0.8 * WELL.radius * 2);
});
```

- [ ] **Step 2: Run** — `node --test test/gravity-well.test.mjs` → FAIL, module missing.

- [ ] **Step 3: Implement** — `weapons/gravity-well.js`:

```js
// Gravity well (#145): a vortex above the aim point that pulls every body in reach toward its
// centre for a few seconds, then lets go. Lengths in base units (S = TSCALE in index.html),
// accel in m/s² of the world. Pure: no THREE, no DOM.
// Spec: docs/superpowers/specs/2026-12-03-issue-145-gravity-well-design.md
export const WELL = Object.freeze({
  radius: 5,      // base units of reach
  lift: 1.2,      // base units the centre sits above the aim point
  inner: 0.5,     // base units: no pull inside, the clump rests
  accel: 28,      // m/s² at the centre edge, falling linearly to 0 at the radius
  duration: 3.5,  // s
  rampIn: 0.4,    // s
  rampOut: 0.6,   // s, the last part of the duration
  damping: 0.9,   // velocity factor per frame for bodies in reach
  particles: 200,
});

export function wellRamp(age) {
  if (age <= 0 || age >= WELL.duration) return 0;
  if (age < WELL.rampIn) return age / WELL.rampIn;
  const left = WELL.duration - age;
  return left < WELL.rampOut ? left / WELL.rampOut : 1;
}

export function wellDone(age) { return age >= WELL.duration; }

// force on a body of `mass` at `pos`: null when out of reach, zero in the dead zone
export function wellPull(centre, pos, mass, S, ramp) {
  const dx = centre.x - pos.x, dy = centre.y - pos.y, dz = centre.z - pos.z;
  const d = Math.hypot(dx, dy, dz), R = WELL.radius * S;
  if (d > R) return null;
  if (d < WELL.inner * S || d < 1e-6) return { x: 0, y: 0, z: 0 };
  const a = WELL.accel * (1 - d / R) * ramp * mass / d;
  return { x: dx * a, y: dy * a, z: dz * a };
}

// particles spiral in: { r, a, y } around the centre (y relative)
export function spawnParticle(rng, S) {
  return { r: 0.8 * WELL.radius * S, a: rng() * 2 * Math.PI, y: (rng() * 2 - 1) * S };
}
export function spiralStep(p, dt, S, rng) {
  if (p.r < 0.3 * S) return spawnParticle(rng, S);
  return { r: p.r * 0.985, a: p.a + 3 * dt, y: p.y * (1 - 2 * dt) };
}
```

- [ ] **Step 4: Run** — `node --test test/*.test.mjs` → all pass.

- [ ] **Step 5: Commit**

```bash
git add weapons/gravity-well.js test/gravity-well.test.mjs
git commit -m "feat(tools): gravity well field and spiral module (#145)"
```

### Task 2: Game integration, strings, help, docs

**Files:**
- Modify: `index.html` — Powers button, import, `shootBall`, key handler, well code, `animate`, `buildTargets`, `reset`, drone, `__bsBridge.stats`
- Modify: `ui/weapon-visibility.js`, `ui/strings.js`, `ui/help.js`, `ui/whats-new.js`, `test/help.test.mjs`, `README.md`, `CHANGELOG.md`

**Interfaces:**
- Consumes: Task 1 exports; `raycaster`, `mouseNDC`, `camera`, `barrels[]`, `phys.bodies()/wake/applyForce/getVelocity/setVelocity`, `ctx()`, `shots`, `updateHud`, `TSCALE`.

- [ ] **Step 1: Module lists and strings** — `ui/weapon-visibility.js` `powers`: append `'gravity'`. `ui/whats-new.js` `WEAPONS_ADDED`: `gravity: '<YYYY-MM-DD>',`. `ui/strings.js`: after the last `weapon.*` key add `'weapon.gravity': ['Gravity well', 'Schwerkraft-Anomalie'],`; after `'help.in.holdBlockTouch'` add `'help.in.tapSpot': ['Tap a spot', 'Eine Stelle antippen'],`; after `'help.tx.jenga'` add `'help.tx.gravity': ['Gravity well: a vortex draws every piece nearby together for a few seconds, then drops them', 'Schwerkraft-Anomalie: ein Wirbel zieht ein paar Sekunden alle Teile in der Nähe zusammen und lässt sie dann fallen'],`. `ui/help.js`: `DESK` `special` after the `lit('P', 'help.tx.paint')` row add `lit('.', 'help.tx.gravity'),`; `TOUCH` `special` after the `act.boom` row add `gesture('help.in.tapSpot', 'help.tx.gravity'),`. `test/help.test.mjs` `helpRows_Desk_NamesTheKeys`: add `'.'`.

- [ ] **Step 2: Button, key, import, throw** — after the last Powers button add:

```html
    <button data-type="gravity"><span class="dot" style="background:#1a0f2e;border:2px solid #8a5cff;box-shadow:0 0 6px #8a5cff;box-sizing:border-box"></span><span class="nm" data-i18n="weapon.gravity">Gravity well</span> <span style="opacity:0.5">.</span></button>
```

Key handler after `if (k === 'n') pickAmmo('net');`: `if (k === '.') pickAmmo('gravity');`. Import after the `charges.js` line: `import { WELL, wellRamp, wellDone, wellPull, spawnParticle, spiralStep } from './weapons/gravity-well.js';`. In `shootBall` after the `disruptor` line: `if (type === 'gravity') { spawnGravityWell(); shots++; updateHud(); return; }`.

- [ ] **Step 3: Well code** — directly after `function spawnHurricane() { … }` add:

```js
// ---------- Gravity well (#145): a vortex above the aim point draws every body in reach together, then lets go ----------
const wells = [];
function aimPoint() {   // the hit on a piece, else where the aim ray meets the ground (as in disruptorBlast)
  raycaster.setFromCamera(mouseNDC, camera);
  const hit = raycaster.intersectObjects(barrels.map(b => b.mesh), true)[0];
  if (hit) return hit.point.clone();
  const r = raycaster.ray;
  const t = r.direction.y !== 0 ? -r.origin.y / r.direction.y : 30;
  return r.origin.clone().add(r.direction.clone().multiplyScalar(Math.max(t, 1)));
}
function additive(color, opacity, extra = {}) {
  return new THREE.MeshBasicMaterial({ color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, ...extra });
}
function spawnGravityWell() {
  const S = TSCALE, p = aimPoint();
  const centre = { x: p.x, y: p.y + WELL.lift * S, z: p.z };
  const group = new THREE.Group();
  group.position.set(centre.x, centre.y, centre.z);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.3 * S, 20, 14), new THREE.MeshBasicMaterial({ color: '#000000' }));
  const rim = new THREE.Mesh(new THREE.SphereGeometry(0.36 * S, 20, 14), additive('#8a5cff', 0, { side: THREE.BackSide }));
  const rings = [1.2, 1.8].map((r, i) => {
    const ring = new THREE.Mesh(new THREE.TorusGeometry(r * S, 0.04 * S, 8, 48), additive('#c9b8ff', 0));
    ring.rotation.x = 1.2 + i * 0.5;
    return ring;
  });
  const parts = Array.from({ length: WELL.particles }, () => spawnParticle(Math.random, S));
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(WELL.particles * 3), 3));
  const spiral = new THREE.Points(geo, new THREE.PointsMaterial({ color: '#c9b8ff', size: 0.1 * S, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
  spiral.frustumCulled = false;
  const light = new THREE.PointLight('#8a5cff', 0, 2 * WELL.radius * S);
  group.add(core, rim, ...rings, spiral, light);
  scene.add(group);
  wells.push({ group, rim, rings, spiral, parts, light, centre, age: 0, S });
  playGravityDrone(WELL.duration);
}
function pullIntoWell(w, ramp) {
  for (const body of phys.bodies()) {
    if (body.mass <= 0) continue;
    const f = wellPull(w.centre, body.position, body.mass, w.S, ramp);
    if (!f) continue;
    phys.wake(body);
    phys.applyForce(body, f.x, f.y, f.z);
    const v = phys.getVelocity(body);
    phys.setVelocity(body, v.x * WELL.damping, v.y * WELL.damping, v.z * WELL.damping);
  }
}
function drawWell(w, dt, ramp) {
  w.rim.material.opacity = 0.5 * ramp;
  w.rings[0].rotation.z += 1.6 * dt; w.rings[1].rotation.z -= 1.1 * dt;
  for (const r of w.rings) r.material.opacity = 0.6 * ramp;
  const a = w.spiral.geometry.attributes.position.array;
  w.parts.forEach((p, i) => {
    const n = spiralStep(p, dt, w.S, Math.random);
    p.r = n.r; p.a = n.a; p.y = n.y;
    a[i * 3] = Math.cos(p.a) * p.r; a[i * 3 + 1] = p.y; a[i * 3 + 2] = Math.sin(p.a) * p.r;
  });
  w.spiral.geometry.attributes.position.needsUpdate = true;
  w.spiral.material.opacity = ramp;
  w.light.intensity = 8 * ramp;
}
function removeWell(w) {
  scene.remove(w.group);
  w.group.traverse((o) => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); });
}
function updateWells(dt) {
  for (let i = wells.length - 1; i >= 0; i--) {
    const w = wells[i];
    w.age += dt;
    if (wellDone(w.age)) { removeWell(w); wells.splice(i, 1); continue; }
    const ramp = wellRamp(w.age);
    pullIntoWell(w, ramp);
    drawWell(w, dt, ramp);
  }
}
function clearWells() { for (const w of wells) removeWell(w); wells.length = 0; }
```

- [ ] **Step 4: Wiring** — `buildTargets()`: after `hurricanes.length = 0;` add `clearWells();`; `reset()`: the same after its `hurricanes.length = 0;`. In `animate()` directly before `// lightning bolts fade out` add `if (wells.length) updateWells(dt);`. `__bsBridge.stats()`: add `wells: wells.length,` after `shards:`.

- [ ] **Step 5: Drone** — after `function playWind(dur) { … }`:

```js
function playGravityDrone(dur) {   // a sinking sine with a swell of filtered noise, in and out with the well's ramps
  const ac = ctx(), t = ac.currentTime;
  const o = ac.createOscillator(); o.type = 'sine';
  o.frequency.setValueAtTime(110, t); o.frequency.exponentialRampToValueAtTime(38, t + dur);
  const og = ac.createGain();
  og.gain.setValueAtTime(0.0001, t); og.gain.exponentialRampToValueAtTime(0.5, t + WELL.rampIn);
  og.gain.setValueAtTime(0.5, t + dur - WELL.rampOut); og.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(og).connect(ac.sfxOut); o.start(t); o.stop(t + dur + 0.05);
  const buf = ac.createBuffer(1, ac.sampleRate * dur, ac.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const src = ac.createBufferSource(); src.buffer = buf;
  const f = ac.createBiquadFilter(); f.type = 'bandpass'; f.Q.value = 1.2;
  f.frequency.setValueAtTime(900, t); f.frequency.exponentialRampToValueAtTime(140, t + dur);
  const g = ac.createGain();
  g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.25, t + WELL.rampIn);
  g.gain.setValueAtTime(0.25, t + dur - WELL.rampOut); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  src.connect(f).connect(g).connect(ac.sfxOut); src.start(t);
}
```

- [ ] **Step 6: Docs** — `README.md` "Switch tool" row: after `` `N` (heavy net) `` add `` , `.` (gravity well) ``. Powers line: append `, gravity well (key W: a violet vortex above the aim point draws every piece within reach together for 3.5 s, lifts them into a clump and drops them when it fades)`. Harness list after `goldengate.html`: `` `test/harness/gravity-well.html` checks the gravity well: boxes on a ring are drawn into the air around the centre, fall back when it ends, and a box out of reach stays put (title `GRAVITY PASS`/`FAIL`). `` `CHANGELOG.md` first line under `### Added`: `- Gravity well tool (Powers group, key W): a click sets a glowing violet vortex above the aim point that draws every piece nearby toward its centre for a few seconds, lifts them into a clump and lets them fall when it fades; works on every material, also on vases, domino tiles and bridge decks (#145)`.

- [ ] **Step 7: Run all tests and the visual check** — `node --test test/*.test.mjs` → all pass. Serve the repo, open `index.html?dev=1` with the `performance.now` slowdown init script, pick Domino and the Gravity well (`w`), click the middle of the snake: screenshots at 1280×720 at ≈ 2 s (tiles clumped in the air) and right after the release (tiles falling); `window.__bsBridge.stats().wells` 1 during, 0 after `R`. Note the frame time next to a hurricane in the PR body (DevTools performance, one sentence).

- [ ] **Step 8: Commit**

```bash
git add index.html ui/weapon-visibility.js ui/strings.js ui/help.js ui/whats-new.js test/help.test.mjs README.md CHANGELOG.md
git commit -m "feat(tools): gravity well draws every piece nearby together, then drops them (#145)"
```

### Task 3: Harness — gather, release, reach, reset

**Files:**
- Create: `test/harness/gravity-well.html`
- Modify (only if tuning is needed): `weapons/gravity-well.js` (`accel`, `damping`, `inner`) and `test/gravity-well.test.mjs`

**Interfaces:**
- Consumes: Task 1 exports; backend `addBody`, `step`, `bodies`, `applyForce`, `getVelocity`, `setVelocity`, `wake`, `bodyCount`, `removeBody`, `destroy`.

- [ ] **Step 1: Write the harness** — `test/harness/gravity-well.html` (head and `row()` from `test/harness/vases.html`, title `Gravity Well`; header: eight boxes on a ring, the game's `updateWells` bodies only, S = 2; `GRAVITY PASS/FAIL`):

```js
import { createCrashcatBackend } from '../../physics/backend-crashcat.js';
import { WELL, wellRamp, wellDone, wellPull } from '../../weapons/gravity-well.js';

const DT = 1 / 60, S = 2, RING = 3, N = 8;
const CENTRE = { x: 0, y: WELL.lift * S, z: 0 };
let cc;
async function fresh() {
  cc ??= await import('https://esm.sh/crashcat@0.0.5');
  const phys = createCrashcatBackend(cc);
  phys.addBody({ shape: { kind: 'ground' }, mass: 0, material: 'ground', position: { x: 0, y: 0, z: 0 }, isStatic: true });
  return { phys, boxes: [], far: null };
}
function addBox(ctx, x, z) {
  const home = { x, y: 0.25, z };
  const body = ctx.phys.addBody({ shape: { kind: 'box', halfExtents: [0.25, 0.25, 0.25] }, mass: 1, material: 'stone', startAsleep: true, position: home, linearDamping: 0.15, angularDamping: 0.3, sleepSpeedLimit: 0.3, sleepTimeLimit: 0.5 });
  return { home, body };
}
function build(ctx) {
  for (let i = 0; i < N; i++) { const a = i / N * 2 * Math.PI; ctx.boxes.push(addBox(ctx, Math.cos(a) * RING, Math.sin(a) * RING)); }
  ctx.far = addBox(ctx, 1.2 * WELL.radius * S, 0);
}
function step(ctx, seconds, well) {   // the game's updateWells, bodies only
  for (let f = 0; f < seconds / DT; f++) {
    if (well && !wellDone(well.age)) {
      const ramp = wellRamp(well.age);
      for (const body of ctx.phys.bodies()) {
        if (body.mass <= 0) continue;
        const force = wellPull(CENTRE, body.position, body.mass, S, ramp);
        if (!force) continue;
        ctx.phys.wake(body); ctx.phys.applyForce(body, force.x, force.y, force.z);
        const v = ctx.phys.getVelocity(body);
        ctx.phys.setVelocity(body, v.x * WELL.damping, v.y * WELL.damping, v.z * WELL.damping);
      }
      well.age += DT;
    }
    ctx.phys.step(DT);
  }
}
const dist = (b) => { const p = b.body.position; return Math.hypot(p.x - CENTRE.x, p.y - CENTRE.y, p.z - CENTRE.z); };
const moved = (b) => { const p = b.body.position; return Math.hypot(p.x - b.home.x, p.y - b.home.y, p.z - b.home.z); };

async function checkWell() {
  const ctx = await fresh(); build(ctx);
  const well = { age: 0 };
  step(ctx, 2, well);
  const worst = Math.max(...ctx.boxes.map(dist));
  row(worst < 2, 'gather', `after 2 s the farthest ring box is ${worst.toFixed(2)} m from the centre (< 2, centre ${CENTRE.y.toFixed(1)} m up)`);
  step(ctx, WELL.duration - 2 + 2, well);
  const highest = Math.max(...ctx.boxes.map(b => b.body.position.y));
  row(highest < 0.6, 'release', `2 s after the well ended the highest box is at y ${highest.toFixed(2)} (< 0.6)`);
  row(moved(ctx.far) < 0.05, 'reach', `the box at 1.2 × radius moved ${moved(ctx.far).toFixed(3)} (< 0.05)`);
  ctx.phys.destroy();
}
async function checkReset() {
  const ctx = await fresh(); build(ctx);
  const n0 = ctx.phys.bodyCount();
  step(ctx, 1, { age: 0 });
  for (const b of [...ctx.boxes, ctx.far]) ctx.phys.removeBody(b.body);
  ctx.boxes.length = 0; build(ctx);
  row(ctx.phys.bodyCount() === n0, 'reset', `bodies ${n0} → ${ctx.phys.bodyCount()} after clear during a well and rebuild`);
  ctx.phys.destroy();
}
async function main() {
  await checkWell();
  await checkReset();
  out.innerHTML = lines.join('\n');
  document.title = allPass ? 'GRAVITY PASS' : 'GRAVITY FAIL';
}
main().catch(e => { out.textContent = 'ERROR ' + e.stack; document.title = 'GRAVITY FAIL'; });
```

- [ ] **Step 2: Run it headless** — serve on 8771, Playwright runner (domino plan Task 3 Step 2) on `http://localhost:8771/test/harness/gravity-well.html`. Expected `GRAVITY PASS` with `gather`, `release`, `reach`, `reset`. Stop the server by port. If Playwright/Chromium is unavailable, say so in the PR body and leave the step to the reviewer — do not mark it done.

- [ ] **Step 3: Tune only if a row fails**, one knob at a time: `gather` too slow (boxes still sliding) → `accel` 28 → 36; boxes orbit or overshoot → `damping` 0.9 → 0.85; the clump jitters (boxes popping through the centre) → `inner` 0.5 → 0.8; `release` fails because boxes still hover → check the ramp reaches 0 before `wellDone`. Update `WELL_Spec_Values` and record the measured numbers in the harness header.

- [ ] **Step 4: Commit**

```bash
git add test/harness/gravity-well.html
git commit -m "test(harness): gravity well gathers, releases and respects its reach (#145)"
```

Run `node --test test/*.test.mjs` once more, open the PR (`feat(tools): gravity well (#145)`, `Closes #145`) with the screenshots, stop.
