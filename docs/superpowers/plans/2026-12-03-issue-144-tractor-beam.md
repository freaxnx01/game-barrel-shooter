# Tractor Beam Tool Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add the "Tractor beam" tool (Powers group, key `I`): press on a piece to grab it with a beam of light, move the mouse to lift or carry it, hold Space / 🪝 Pull to draw it toward you, let go to drop it (it keeps its speed).

**Architecture:** A pure module `weapons/tractor.js` holds the spring force with gravity compensation and a force cap, the reel rule and the beam opacity; `audio/tractor-hum.js` the hum (built like `audio/magneto-hum.js`). `index.html` grabs on `pointerdown` (ray at the pieces, like Magneto takes the press), applies the force every frame in `updateTractor(dt)` (like `pullNetPiece`), draws one beam mesh from `launcherPoint()` to the piece (positioned like `drawRope`), and releases on `pointerup`, rebuild and reset. `ui/actions.js` shows the Pull button while a piece is held. A headless harness proves lift, carry, the mass limit and the drop on the real backend.

**Tech Stack:** Vanilla ES modules, three.js 0.160 (import map in `index.html`), crashcat 0.0.5 via `physics/backend-crashcat.js`, WebAudio, `node --test`, headless Chromium + Playwright for the harness.

**Spec:** `docs/superpowers/specs/2026-12-03-issue-144-tractor-beam-design.md`

## Global Constraints

- No new dependencies; no build step. `weapons/tractor.js` and `audio/tractor-hum.js` import nothing from THREE or the DOM.
- World units (metres, kg) in the module: the force is applied to world bodies, no `TSCALE`.
- Glossary words in everything a player sees (`docs/glossary.md`): tool, piece, tries; "grab", "hold", "lift", "drop" are fine; no "shoot", "target", "weapon".
- Tool id `tractor`; button last in the Powers group (after `beamer` if #143 is merged first); `WEAPON_GROUPS.powers` matches the markup (drift test); `weapon.tractor` = Tractor beam / Traktorstrahl; `WEAPONS_ADDED.tractor` = the day the PR is opened; `RANDOM.excludedWeapons` gets `'tractor'`.
- Docs in English; CHANGELOG under `## [Unreleased]` → `### Added`.
- Every commit ends with the repo's usual trailer lines if the session provides them.
- #143 and #145 edit the same `index.html` regions (Powers buttons, key handler, pointer handlers, `animate`, `reset`): if one is already merged, append after its lines, never reorder.

## Review Focus

- **The press is the grab:** the `pointerdown` branch sits before `charging = true` (like `ammoType === 'magneto'`), so no power bar and no throw on release; `pointerup` releases before the `charging` check. Jenga push mode still wins (`targetMode === 'jenga' && !jengaShoot` comes first).
- **Force cap is absolute (N):** `tractorForce` caps the whole vector at `maxForce`, so a 100 kg piece is not lifted; the harness `heavy` row proves it and `strain` > 1 dims the beam.
- **Release keeps the velocity:** `releaseTractor()` never calls `setVelocity`.
- **No leak, no stale link:** the beam mesh and light are created once and only added/removed; `releaseTractor()` runs from `buildTargets()` before the bodies go, from `reset()` and from `cancelCharge()` (a second finger).
- **Pull button:** `visibleActions` shows Pull for `held`, Cut only for `tethered`; `pulling` is cleared when neither applies (`if (!v.pull) pulling = false;` already exists).
- **Random mode:** `tractor` excluded; `test/random-mode.test.mjs` keeps checking that every excluded id is a button.

---

### Task 1: Pure modules — force, reel, opacity, hum; action bar rule

**Files:**
- Create: `weapons/tractor.js`, `test/tractor.test.mjs`, `audio/tractor-hum.js`
- Modify: `ui/actions.js` (`visibleActions`), `test/actions.test.mjs`

**Interfaces:**
- Produces: `TRACTOR`, `grabDistance(origin, hit)`, `beamEnd(origin, dir, dist)`, `reelDistance(dist, dt, reeling)`, `tractorForce(end, pos, mass)`, `beamOpacity(strain, t)`; `HUM`, `humStrain(strain)`, `createTractorHum(ac, out)`; `visibleActions({ tethered, armed, held })`.

- [ ] **Step 1: Write the failing tests** — `test/tractor.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACTOR, grabDistance, beamEnd, reelDistance, tractorForce, beamOpacity } from '../weapons/tractor.js';
import { HUM, humStrain } from '../audio/tractor-hum.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const len = (f) => Math.hypot(f.x, f.y, f.z);

test('TRACTOR_Spec_Values', () => {
  assert.deepEqual(TRACTOR, { stiffness: 30, maxForce: 600, damping: 0.85, reelSpeed: 4, minDist: 2.5, maxDist: 40, g: 9.82 });
});
test('grabDistance_ClampedToMinAndMax', () => {
  close(grabDistance({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -10 }), 10);
  close(grabDistance({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }), TRACTOR.minDist);
  close(grabDistance({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -99 }), TRACTOR.maxDist);
});
test('beamEnd_AlongTheRay', () => {
  assert.deepEqual(beamEnd({ x: 1, y: 2, z: 3 }, { x: 0, y: 0, z: -1 }, 5), { x: 1, y: 2, z: -2 });
});
test('reelDistance_ShortensWhileReeling_NeverBelowMin', () => {
  close(reelDistance(6, 0.5, true), 4); close(reelDistance(6, 0.5, false), 6);
  close(reelDistance(2.6, 1, true), TRACTOR.minDist); close(reelDistance(2.5, 1, true), TRACTOR.minDist);
});
test('tractorForce_AtTheEnd_HoldsAgainstGravityOnly', () => {
  const f = tractorForce({ x: 0, y: 3, z: 0 }, { x: 0, y: 3, z: 0 }, 2);
  close(f.x, 0); close(f.y, 2 * TRACTOR.g); close(f.z, 0); close(f.strain, 2 * TRACTOR.g / TRACTOR.maxForce);
});
test('tractorForce_BelowTheEnd_PullsUpProportionally', () => {
  const f = tractorForce({ x: 0, y: 3, z: 0 }, { x: 0, y: 2, z: 0 }, 2);
  close(f.y, 2 * TRACTOR.stiffness * 1 + 2 * TRACTOR.g);
});
test('tractorForce_HeavyPiece_CappedAtMaxForce_StrainAboveOne', () => {
  const f = tractorForce({ x: 0, y: 5, z: 0 }, { x: 0, y: 0.5, z: 0 }, 100);
  close(len(f), TRACTOR.maxForce); assert.ok(f.strain > 1); assert.ok(f.y < 100 * TRACTOR.g, 'cannot lift');
});
test('beamOpacity_DimsWithStrain_Pulses', () => {
  close(beamOpacity(0, 0), 0.35); close(beamOpacity(1, 0), 0.175); close(beamOpacity(5, 0), 0.175);
  close(beamOpacity(0, 1 / 24), 0.35 + 0.08);
});
test('humStrain_LouderAndHigherWithStrain_CappedAtOne', () => {
  assert.deepEqual(humStrain(0), { gain: HUM.baseGain, detune: 0 });
  assert.deepEqual(humStrain(1), { gain: HUM.baseGain + HUM.extraGain, detune: HUM.maxDetune });
  assert.deepEqual(humStrain(3), humStrain(1));
});
```

In `test/actions.test.mjs` add:

```js
test('visibleActions_HeldByTheTractorBeam_PullOnly', () => {
  assert.deepEqual(visibleActions({ tethered: false, armed: 0, held: true }), { quake: true, pull: true, cut: false, boom: false });
  assert.deepEqual(visibleActions({ tethered: false, armed: 0 }), { quake: true, pull: false, cut: false, boom: false });
});
```

(The random-mode exclusion comes with the button in Task 2: `RANDOM_ExcludedWeapons_AreRealWeaponButtons` requires the markup.)

- [ ] **Step 2: Run** — `node --test test/tractor.test.mjs test/actions.test.mjs` → FAIL (module missing; `pull` false for `held`).

- [ ] **Step 3: Implement** — `weapons/tractor.js`:

```js
// Tractor beam (#144): a spring from the piece to the beam end (a point on the aim ray), with
// gravity compensation and an absolute force cap, so light pieces float to the end and heavy
// ones are only dragged. World units (m, kg, N). Pure: no THREE, no DOM.
// Spec: docs/superpowers/specs/2026-12-03-issue-144-tractor-beam-design.md
export const TRACTOR = Object.freeze({
  stiffness: 30,   // 1/s²: force per metre of offset per kg
  maxForce: 600,   // N: ≈ 60 kg is the most the beam lifts
  damping: 0.85,   // velocity factor per frame while held
  reelSpeed: 4,    // m/s the grab distance shortens while Space / Pull is held
  minDist: 2.5,    // m from the camera, the nearest the piece comes
  maxDist: 40,
  g: 9.82,
});

export function grabDistance(origin, hit) {
  const d = Math.hypot(hit.x - origin.x, hit.y - origin.y, hit.z - origin.z);
  return Math.min(Math.max(d, TRACTOR.minDist), TRACTOR.maxDist);
}

export function beamEnd(origin, dir, dist) {
  return { x: origin.x + dir.x * dist, y: origin.y + dir.y * dist, z: origin.z + dir.z * dist };
}

export function reelDistance(dist, dt, reeling) {
  if (!reeling) return dist;
  return Math.max(dist - TRACTOR.reelSpeed * dt, TRACTOR.minDist);
}

// spring toward the end plus the piece's weight, capped; strain says how much of the cap it needs
export function tractorForce(end, pos, mass) {
  const k = TRACTOR.stiffness * mass;
  let x = (end.x - pos.x) * k, y = (end.y - pos.y) * k + TRACTOR.g * mass, z = (end.z - pos.z) * k;
  const needed = Math.hypot(x, y, z), strain = needed / TRACTOR.maxForce;
  if (strain > 1) { x /= strain; y /= strain; z /= strain; }
  return { x, y, z, strain };
}

export function beamOpacity(strain, t) {
  return 0.35 * (1 - 0.5 * Math.min(strain, 1)) + 0.08 * Math.sin(2 * Math.PI * 6 * t);
}
```

`audio/tractor-hum.js` (same shape as `audio/magneto-hum.js`):

```js
// Tractor beam hum (#144): two soft sines with a slow vibrato through a low-pass; louder and
// higher with strain. createTractorHum takes the AudioContext so an OfflineAudioContext can render it.
export const HUM = { baseGain: 0.08, extraGain: 0.1, maxDetune: 300, attackTau: 0.1, releaseTau: 0.06, vibratoHz: 3 };

export function humStrain(strain) {
  const f = Math.min(Math.max(strain, 0), 1);
  return { gain: HUM.baseGain + HUM.extraGain * f, detune: HUM.maxDetune * f };
}

export function createTractorHum(ac, destination) {
  const master = ac.createGain(); master.gain.value = 0;
  const low = ac.createBiquadFilter(); low.type = 'lowpass'; low.frequency.value = 900;
  low.connect(master).connect(destination);
  const tones = [160, 240].map((freq, i) => {
    const o = ac.createOscillator(); o.type = 'sine'; o.frequency.value = freq;
    const g = ac.createGain(); g.gain.value = i ? 0.4 : 0.6;
    o.connect(g).connect(low);
    return o;
  });
  const lfo = ac.createOscillator(); lfo.frequency.value = HUM.vibratoHz;
  const depth = ac.createGain(); depth.gain.value = 6;
  lfo.connect(depth);
  for (const o of tones) depth.connect(o.detune);
  const t0 = ac.currentTime;
  for (const s of [...tones, lfo]) s.start(t0);
  master.gain.setTargetAtTime(humStrain(0).gain, t0, HUM.attackTau);
  let stopped = false;
  return {
    setStrain(s) {
      if (stopped) return;
      const t = ac.currentTime, l = humStrain(s);
      master.gain.setTargetAtTime(l.gain, t, HUM.attackTau);
      for (const o of tones) o.detune.setTargetAtTime(l.detune, t, HUM.attackTau);
    },
    stop() {
      if (stopped) return;
      stopped = true;
      const t = ac.currentTime;
      master.gain.setTargetAtTime(0, t, HUM.releaseTau);
      for (const s of [...tones, lfo]) s.stop(t + HUM.releaseTau * 6);
    },
  };
}
```

`ui/actions.js`: `export function visibleActions({ tethered, armed, held })` with `pull: Boolean(tethered || held),` (comment: `held` = the tractor beam holds a piece (#144), no rope to cut).

- [ ] **Step 4: Run** — `node --test test/*.test.mjs` → all pass.

- [ ] **Step 5: Commit**

```bash
git add weapons/tractor.js test/tractor.test.mjs audio/tractor-hum.js ui/actions.js test/actions.test.mjs
git commit -m "feat(tools): tractor beam force, reel and hum modules; pull button while held (#144)"
```

### Task 2: Game integration, strings, help, docs

**Files:**
- Modify: `index.html` — Powers button, imports, key, pointer handlers, tractor code, `syncActionBar`, `animate`, `buildTargets`, `reset`, `cancelCharge`, `__bsBridge.stats`
- Modify: `ui/weapon-visibility.js`, `ui/random-mode.js`, `test/random-mode.test.mjs`, `ui/strings.js`, `ui/help.js`, `ui/whats-new.js`, `README.md`, `CHANGELOG.md`

**Interfaces:**
- Consumes: Task 1 exports; `pieceOf`, `raycaster`, `mouseNDC`, `camera`, `launcherPoint()`, `pulling`, `holdButton`, `phys.applyForce/getVelocity/setVelocity/wake`, `ctx()`, `shots`, `updateHud`, `syncActionBar`.

- [ ] **Step 1: Module lists and strings** — `ui/weapon-visibility.js` `powers`: append `'tractor'`. `ui/whats-new.js` `WEAPONS_ADDED`: `tractor: '<YYYY-MM-DD>',`. `ui/random-mode.js`: `excludedWeapons: ['paintball', 'magneto', 'harpoon', 'net', 'tractor'],` and extend its comment with "the tractor beam needs the button held"; in `test/random-mode.test.mjs` after `RANDOM_ExcludedWeapons_AreRealWeaponButtons` add:

```js
test('RANDOM_ExcludedWeapons_TractorBeamNeedsTheButtonHeld', () => {
  assert.deepEqual(RANDOM.excludedWeapons, ['paintball', 'magneto', 'harpoon', 'net', 'tractor']);
});
``` `ui/strings.js`: after `'weapon.sniper'` (or `'weapon.beamer'`) add `'weapon.tractor': ['Tractor beam', 'Traktorstrahl'],`; after `'help.in.holdBlockDesk'` add `'help.in.holdPiece': ['Hold click on a piece', 'Klick auf ein Teil halten'],`; after `'help.in.holdBlockTouch'` add `'help.in.holdPieceTouch': ['Hold a piece', 'Teil halten'],`; after `'help.tx.jenga'` add `'help.tx.tractor': ['Tractor beam: lift or carry the piece, Space draws it in, let go to drop it', 'Traktorstrahl: das Teil heben oder tragen, Leertaste zieht es heran, loslassen lässt es fallen'],` and `'help.tx.tractorTouch': ['Tractor beam: carry the piece, Pull draws it in, let go to drop it', 'Traktorstrahl: das Teil tragen, Ziehen holt es heran, loslassen lässt es fallen'],`; change `'act.pullTitle'` to `['Hold to reel the harpoon or net in, or draw the tractor beam in (Space)', 'Halten, um Harpune oder Netz einzuholen oder den Traktorstrahl heranzuziehen (Leertaste)']`; `'help.tx.pull'` → `['Harpoon and net: reel the catch in · tractor beam: draw the piece in', 'Harpune und Netz: den Fang einholen · Traktorstrahl: das Teil heranziehen']`. `ui/help.js`: `DESK` `special` after the Jenga row add `gesture('help.in.holdPiece', 'help.tx.tractor'),`; `TOUCH` `special` after its Jenga row add `gesture('help.in.holdPieceTouch', 'help.tx.tractorTouch'),`.

- [ ] **Step 2: Button, key, import** — after the last Powers button add:

```html
    <button data-type="tractor"><span class="dot" style="background:#9fe8ff;box-shadow:0 0 6px #9fe8ff;width:9px;height:14px;border-radius:2px"></span><span class="nm" data-i18n="weapon.tractor">Tractor beam</span> <span style="opacity:0.5">I</span></button>
```

Key handler, after `if (k === 'n') pickAmmo('net');`: `if (k === 'i') pickAmmo('tractor');`. Imports, after the `charges.js` line: `import { TRACTOR, grabDistance, beamEnd, reelDistance, tractorForce, beamOpacity } from './weapons/tractor.js';` and `import { createTractorHum } from './audio/tractor-hum.js';`.

- [ ] **Step 3: Pointer handlers** — in `canvas 'pointerdown'` directly after the `magneto` line add `if (ammoType === 'tractor') { grabTractor(); return; }`. In `'pointerup'` directly after the `magnetoActive` line add `if (tractorLink) { releaseTractor(); return; }`. In `cancelCharge()` add `releaseTractor();` after `magnetoActive = false;`. In both Space handlers (`keydown` main and `duelKey`) change the condition to `(harpoonLink || netLink || tractorLink)`; in `holdButton(pullBtn, …)` likewise. In `syncActionBar()` pass `held: Boolean(tractorLink),` to `visibleActions`.

- [ ] **Step 4: Tractor code** — after `function pullNetPiece(body, from) { … }` add:

```js
// ---------- Tractor beam (#144): a spring holds the pressed piece at the end of the aim ray ----------
let tractorLink = null;   // { rec, dist, hum, t }
const tractorBeam = new THREE.Mesh(
  new THREE.CylinderGeometry(0.18, 0.05, 1, 12, 1, true),
  new THREE.MeshBasicMaterial({ color: '#9fe8ff', transparent: true, opacity: 0.35, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
const tractorLight = new THREE.PointLight('#9fe8ff', 4, 8);
function grabTractor() {
  raycaster.setFromCamera(mouseNDC, camera);
  const hit = raycaster.intersectObjects(barrels.map(b => b.mesh), true)[0];
  const rec = hit ? pieceOf(hit.object, barrels) : null;
  if (!rec) return;   // nothing under the cursor: no try
  const ac = ctx();
  tractorLink = { rec, dist: grabDistance(raycaster.ray.origin, hit.point), hum: createTractorHum(ac, ac.sfxOut), t: 0 };
  phys.wake(rec.body);
  scene.add(tractorBeam); scene.add(tractorLight);
  shots++; updateHud();
  syncActionBar();
}
function releaseTractor() {   // the piece keeps its velocity: a quick flick throws it
  if (!tractorLink) return;
  tractorLink.hum.stop();
  scene.remove(tractorBeam); scene.remove(tractorLight);
  tractorLink = null;
  pulling = false;
  syncActionBar();
}
function updateTractor(dt) {
  const { rec } = tractorLink;
  if (rec.body.position.y < -5) { releaseTractor(); return; }   // fell off the world
  tractorLink.t += dt;
  tractorLink.dist = reelDistance(tractorLink.dist, dt, pulling);
  raycaster.setFromCamera(mouseNDC, camera);
  const end = beamEnd(raycaster.ray.origin, raycaster.ray.direction, tractorLink.dist);
  const f = tractorForce(end, rec.body.position, rec.body.mass || 1);
  phys.wake(rec.body);
  phys.applyForce(rec.body, f.x, f.y, f.z);
  const v = phys.getVelocity(rec.body);
  phys.setVelocity(rec.body, v.x * TRACTOR.damping, v.y * TRACTOR.damping, v.z * TRACTOR.damping);
  const from = launcherPoint(), to = new THREE.Vector3().copy(rec.body.position);
  drawRope(tractorBeam, from, to);   // same pose maths; the material has no map, so drawRope must skip repeat when map is null
  tractorBeam.material.opacity = beamOpacity(f.strain, tractorLink.t);
  tractorLight.position.copy(to);
  tractorLink.hum.setStrain(f.strain);
}
```

`drawRope`: change its last line to `if (rope.material.map) rope.material.map.repeat.set(1, Math.max(1, Math.round(len * 2)));`.

- [ ] **Step 5: Wiring** — `buildTargets()`: add `releaseTractor();` after `detachNet();`; `reset()`: the same after `detachNet();`. In `animate()` directly after the `if (netLink) updateNet(dt);` call (find `updateNet(` in the loop) add `if (tractorLink) updateTractor(dt);`. `__bsBridge.stats()`: add `held: tractorLink ? barrels.indexOf(tractorLink.rec) : null,` after `down:`.

- [ ] **Step 6: Docs** — `README.md` "Switch tool" row: after `` `N` (heavy net) `` add `` , `I` (tractor beam) ``. "Pull / Cut" row: append ` · with the tractor beam, Space / Pull draws the held piece toward you`. Powers line: append `, tractor beam (key I: hold the left button on a piece to lift or carry it on a beam of light, Space draws it in, let go to drop it; pieces over about 60 kg are only dragged)`. Touch table "Harpoon / net pull" row: append `; while the tractor beam holds a piece, 🪝 Pull draws it in`. Random mode row: `Paintball, Magneto, Harpoon, Heavy net and Tractor beam are left out`. Harness list after `goldengate.html`: `` `test/harness/tractor.html` checks the tractor beam: a light box floats to the beam end, follows it sideways, a 100 kg box is only dragged, the box falls when let go and the reel stops at the minimum distance (title `TRACTOR PASS`/`FAIL`). `` `CHANGELOG.md` first line under `### Added`: `- Tractor beam tool (Powers group, key I): hold the left button on a piece and a beam of light lifts and carries it with the cursor, Space or the Pull button draws it toward you, letting go drops it with the speed it had; pieces over about 60 kg are only dragged along the ground (#144)`.

- [ ] **Step 7: Run all tests and the visual check** — `node --test test/*.test.mjs` → all pass. Serve the repo, open `index.html?dev=1` with the `performance.now` slowdown init script, pick Barrels and the Tractor beam (`i`), press on a barrel and drag up: screenshot at 1280×720 with the barrel in the air on the beam; a 390×844 touch layout screenshot while holding shows 🪝 Pull and no ✂️ Cut. `window.__bsBridge.stats().held` is the barrel's index while holding and `null` after release and after `R`.

- [ ] **Step 8: Commit**

```bash
git add index.html ui/weapon-visibility.js ui/random-mode.js test/random-mode.test.mjs ui/strings.js ui/help.js ui/whats-new.js README.md CHANGELOG.md
git commit -m "feat(tools): tractor beam grabs, lifts and drops a piece (#144)"
```

### Task 3: Harness — lift, carry, heavy, drop, reel

**Files:**
- Create: `test/harness/tractor.html`
- Modify (only if tuning is needed): `weapons/tractor.js` (`stiffness`, `damping`, `maxForce`) and `test/tractor.test.mjs`

**Interfaces:**
- Consumes: Task 1 exports; backend `addBody`, `step`, `applyForce`, `getVelocity`, `setVelocity`, `wake`, `destroy`.

- [ ] **Step 1: Write the harness** — `test/harness/tractor.html` (head and `row()` from `test/harness/vases.html`, title `Tractor Beam`; header: one box on the ground, the game's `updateTractor` bodies only; `TRACTOR PASS/FAIL`):

```js
import { createCrashcatBackend } from '../../physics/backend-crashcat.js';
import { TRACTOR, tractorForce, reelDistance } from '../../weapons/tractor.js';

const DT = 1 / 60;
let cc;
async function fresh(mass) {
  cc ??= await import('https://esm.sh/crashcat@0.0.5');
  const phys = createCrashcatBackend(cc);
  phys.addBody({ shape: { kind: 'ground' }, mass: 0, material: 'ground', position: { x: 0, y: 0, z: 0 }, isStatic: true });
  const box = phys.addBody({ shape: { kind: 'box', halfExtents: [0.3, 0.3, 0.3] }, mass, material: 'stone', position: { x: 0, y: 0.3, z: 0 }, linearDamping: 0.15, angularDamping: 0.3 });
  return { phys, box };
}
function hold(ctx, end, seconds) {   // updateTractor, bodies only
  let strain = 0;
  for (let f = 0; f < seconds / DT; f++) {
    const force = tractorForce(end, ctx.box.position, ctx.box.mass);
    strain = force.strain;
    ctx.phys.wake(ctx.box);
    ctx.phys.applyForce(ctx.box, force.x, force.y, force.z);
    const v = ctx.phys.getVelocity(ctx.box);
    ctx.phys.setVelocity(ctx.box, v.x * TRACTOR.damping, v.y * TRACTOR.damping, v.z * TRACTOR.damping);
    ctx.phys.step(DT);
  }
  return strain;
}
const free = (ctx, seconds) => { for (let f = 0; f < seconds / DT; f++) ctx.phys.step(DT); };
const dist = (p, e) => Math.hypot(p.x - e.x, p.y - e.y, p.z - e.z);

async function checkLightBox() {
  const ctx = await fresh(2);
  const up = { x: 0, y: 2.3, z: 0 };
  hold(ctx, up, 2);
  row(dist(ctx.box.position, up) < 0.3, 'lift', `2 kg box after 2 s: ${dist(ctx.box.position, up).toFixed(3)} m from the beam end (< 0.3)`);
  for (let f = 0; f < 60; f++) hold(ctx, { x: 3 * (f + 1) / 60, y: 2.3, z: 0 }, DT);   // the end slides 3 m over 1 s
  const side = { x: 3, y: 2.3, z: 0 };
  hold(ctx, side, 1);
  row(dist(ctx.box.position, side) < 0.5, 'carry', `after the end moved 3 m sideways: ${dist(ctx.box.position, side).toFixed(3)} m from it (< 0.5)`);
  free(ctx, 2);
  row(ctx.box.position.y < 0.45, 'drop', `2 s after letting go: y ${ctx.box.position.y.toFixed(3)} (< 0.45, on the ground)`);
  ctx.phys.destroy();
}
async function checkHeavyBox() {
  const ctx = await fresh(100);
  const strain = hold(ctx, { x: 0, y: 2.3, z: 0 }, 2);
  row(ctx.box.position.y < 0.5 && strain > 1, 'heavy', `100 kg box after 2 s under the beam end: y ${ctx.box.position.y.toFixed(3)} (< 0.5), strain ${strain.toFixed(2)} (> 1)`);
  ctx.phys.destroy();
}
function checkReel() {
  let d = 6;
  for (let f = 0; f < 120; f++) d = reelDistance(d, DT, true);
  row(Math.abs(d - TRACTOR.minDist) < 1e-9, 'reel', `6 m reeled for 2 s: ${d.toFixed(3)} (= ${TRACTOR.minDist}, never below)`);
}
async function main() {
  await checkLightBox();
  await checkHeavyBox();
  checkReel();
  out.innerHTML = lines.join('\n');
  document.title = allPass ? 'TRACTOR PASS' : 'TRACTOR FAIL';
}
main().catch(e => { out.textContent = 'ERROR ' + e.stack; document.title = 'TRACTOR FAIL'; });
```

- [ ] **Step 2: Run it headless** — serve on 8771, Playwright runner (domino plan Task 3 Step 2) on `http://localhost:8771/test/harness/tractor.html`. Expected `TRACTOR PASS` with `lift`, `carry`, `drop`, `heavy`, `reel`. Stop the server by port. If Playwright/Chromium is unavailable, say so in the PR body and leave the step to the reviewer — do not mark it done.

- [ ] **Step 3: Tune only if a row fails**, one knob at a time: `lift` overshoots or oscillates → `damping` 0.85 → 0.8; `lift` too slow → `stiffness` 30 → 40; `carry` lags → `stiffness` up; `heavy` lifts → `maxForce` 600 → 500 (and the README's "about 60 kg"). Update `TRACTOR_Spec_Values` and record the measured numbers in the harness header.

- [ ] **Step 4: Commit**

```bash
git add test/harness/tractor.html
git commit -m "test(harness): tractor beam lifts, carries, drops and respects the force cap (#144)"
```

Run `node --test test/*.test.mjs` once more, open the PR (`feat(tools): tractor beam (#144)`, `Closes #144`) with the screenshots, stop.
