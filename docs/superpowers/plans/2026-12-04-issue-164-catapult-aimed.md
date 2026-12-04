# Catapult Aimed Lob Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The Catapult's rock lands where the player aims (the piece under the crosshair, else the ground point); the power bar sets the arc height, not the range. The launch velocity is solved from real ballistics for the target and the chosen apex; out-of-range or sky aims land at `maxRange` on the ground.

**Architecture:** A pure module `weapons/catapult.js` holds the constants, the target rule (`catapultTarget`) and the launch solver (`catapultLaunch`). `shootBall` in `index.html` raycasts along the passed `dir`, solves the launch and sets the velocity; the rock gets no linear damping and marks its first contact. The fit hook keeps a catapult rock "in flight" until that first contact. A crashcat harness proves the rock lands within 0.5 · S m of the target.

**Tech Stack:** Vanilla ES modules, three.js 0.160, crashcat 0.0.5 via `physics/backend-crashcat.js`, `node --test`, headless Chromium + Playwright for the harness.

**Spec:** `docs/superpowers/specs/2026-12-04-issue-164-catapult-aimed-design.md`

## Global Constraints

- One PR with #162 and #163; this plan runs **first**. The pair-fit re-measurement runs once at the end of the PR (`docs/superpowers/plans/2026-12-04-issue-163-pyramid-looser.md`, Task 3) and covers the catapult × all objects; do not run it here.
- No new dependencies; no build step. `weapons/catapult.js` imports nothing from THREE or the DOM.
- Lengths in base units, `index.html` passes `TSCALE` as `S`. Gravity 9.82 (`physics/backend-crashcat.js:17`).
- Glossary words in everything a player sees (`docs/glossary.md`): tool, piece, throw, tries.
- Other tools' launch code and the fit hook's 30 % rule for them stay byte-identical (their measured data must stay valid).
- Docs in English; CHANGELOG under `## [Unreleased]` → `### Changed`.
- Every commit ends with the repo's usual trailer lines if the session provides them.

## Review Focus

- **Honest parabola:** velocity only from `catapultLaunch`; no extra force, gravity factor or damping trick except `linearDamping: 0`.
- **Every caller lands on its point:** click (`aimDir()`), autoplay (`index.html:4900`) and the fit hook (`index.html:5133`) all pass a direction toward a point; the raycast uses that `dir`, not `mouseNDC`.
- **Sky and far aims:** an upward ray or a point beyond `maxRange · S` lands on the ground at `maxRange · S`, never 1 m in front of the camera (what `aimPoint()` would return for an upward ray).
- **Fit hook:** only the catapult changes its in-flight rule; `speedOf(b.body) < 0.7 * launch` stays for everything else.

---

### Task 1: Pure module — target rule and launch solver

**Files:**
- Create: `weapons/catapult.js`, `test/catapult.test.mjs`

**Interfaces:**
- Produces: `CATAPULT`, `catapultLift(power, S)`, `catapultTarget(origin, dir, hitPoint, S)`, `catapultLaunch(start, target, power, S)` → `{ velocity: {x, y, z}, time, apexY }`.

- [ ] **Step 1: Write the failing test** — `test/catapult.test.mjs`:

```js
// Catapult (#164): the rock lands where you aim, the power sets the arc height.
// Spec: docs/superpowers/specs/2026-12-04-issue-164-catapult-aimed-design.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATAPULT, catapultLift, catapultTarget, catapultLaunch } from '../weapons/catapult.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const at = (s, l, t) => ({   // the parabola's point at time t
  x: s.x + l.velocity.x * t, y: s.y + l.velocity.y * t - CATAPULT.g * t * t / 2, z: s.z + l.velocity.z * t,
});
const S0 = { x: 0, y: 6.5, z: 9 };

test('CATAPULT_Spec_Values', () => {
  assert.deepEqual({ ...CATAPULT }, { liftMin: 1.5, liftMax: 8, maxRange: 60, g: 9.82 });
});
test('catapultLift_PowerSetsHeight_ScalesWithS', () => {
  close(catapultLift(0, 1), 1.5); close(catapultLift(1, 1), 8); close(catapultLift(0.5, 2), 9.5);
});
test('catapultLaunch_LandsOnTheTarget', () => {
  for (const power of [0, 0.5, 1]) {
    const t = { x: 3, y: 2, z: -6 }, l = catapultLaunch(S0, t, power, 1), p = at(S0, l, l.time);
    close(p.x, t.x, 1e-9); close(p.y, t.y, 1e-9); close(p.z, t.z, 1e-9);
  }
});
test('catapultLaunch_Example_PowerOneAndZero', () => {
  const t = { x: 0, y: 2, z: -6 };
  const hi = catapultLaunch(S0, t, 1, 1);
  close(hi.apexY, 14.5); close(hi.velocity.y, 12.5348, 1e-3); close(hi.time, 2.8720, 1e-3); close(hi.velocity.z, -5.2228, 1e-3);
  const lo = catapultLaunch(S0, t, 0, 1);
  close(lo.apexY, 8); close(lo.velocity.y, 5.4277, 1e-3); close(lo.time, 1.6582, 1e-3); close(lo.velocity.z, -9.0462, 1e-3);
});
test('catapultLaunch_ApexIsTheHighestPoint', () => {
  const l = catapultLaunch(S0, { x: 0, y: 2, z: -6 }, 1, 1);
  close(at(S0, l, l.velocity.y / CATAPULT.g).y, l.apexY, 1e-9);
});
test('catapultLaunch_TargetAboveStart_StillLands', () => {
  const t = { x: 0, y: 10, z: -6 }, l = catapultLaunch(S0, t, 0, 1);
  close(l.apexY, 11.5); assert.ok(l.velocity.y > 0);
  close(at(S0, l, l.time).y, 10, 1e-9);
});
test('catapultTarget_HitWins', () => {
  assert.deepEqual(catapultTarget(S0, { x: 0, y: -0.2, z: -1 }, { x: 1, y: 2, z: -5 }, 1), { x: 1, y: 2, z: -5 });
});
test('catapultTarget_NoHit_GroundPoint', () => {
  const d = { x: 0, y: -0.6, z: -0.8 };   // unit, meets y = 0 after 6.5 / 0.6 along the ray
  const p = catapultTarget(S0, d, null, 1);
  close(p.y, 0); close(p.z, 9 - 0.8 * 6.5 / 0.6);
});
test('catapultTarget_SkyOrTooFar_GroundAtMaxRange', () => {
  const sky = catapultTarget(S0, { x: 0, y: 0.6, z: -0.8 }, null, 2);   // above the horizon, S = 2: 120 m out
  close(sky.x, 0); close(sky.y, 0); close(sky.z, 9 - 120);
  const far = catapultTarget(S0, { x: 0.6, y: -0.01, z: -0.8 }, null, 1);   // ground point 650 m out: clamped to 60 m
  close(far.x, 36); close(far.y, 0); close(far.z, 9 - 48);
});
```

- [ ] **Step 2: Run** — `node --test test/catapult.test.mjs` → FAIL, module missing.

- [ ] **Step 3: Implement** — `weapons/catapult.js`:

```js
// Catapult (#164): the rock lands where you aim; the power sets how high the arc goes, not how far.
// A real parabola under the world's gravity: only the launch velocity is solved. Lengths in base
// units × S (TSCALE). Pure: no THREE, no DOM.
// Spec: docs/superpowers/specs/2026-12-04-issue-164-catapult-aimed-design.md
export const CATAPULT = Object.freeze({
  liftMin: 1.5,    // apex above the higher of launch point and target at power 0 (base units)
  liftMax: 8,      // … at power 1
  maxRange: 60,    // base units of horizontal distance; farther aims land here on the ground
  g: 9.82,         // physics/backend-crashcat.js gravity
});

export function catapultLift(power, S) {
  return S * (CATAPULT.liftMin + power * (CATAPULT.liftMax - CATAPULT.liftMin));
}

// the hit on a piece; else where the ray meets the ground; never farther than maxRange · S
export function catapultTarget(origin, dir, hitPoint, S) {
  const max = CATAPULT.maxRange * S;
  const hx = dir.x, hz = dir.z, hl = Math.hypot(hx, hz) || 1;
  const atMax = { x: origin.x + (hx / hl) * max, y: 0, z: origin.z + (hz / hl) * max };
  let p = hitPoint ? { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z } : null;
  if (!p) {
    if (dir.y >= 0) return atMax;
    const t = -origin.y / dir.y;
    p = { x: origin.x + dir.x * t, y: 0, z: origin.z + dir.z * t };
  }
  return Math.hypot(p.x - origin.x, p.z - origin.z) > max ? atMax : p;
}

export function catapultLaunch(start, target, power, S) {
  const g = CATAPULT.g;
  const apexY = Math.max(start.y, target.y) + catapultLift(power, S);
  const vy = Math.sqrt(2 * g * (apexY - start.y));
  const time = vy / g + Math.sqrt((2 * (apexY - target.y)) / g);
  return { velocity: { x: (target.x - start.x) / time, y: vy, z: (target.z - start.z) / time }, time, apexY };
}
```

- [ ] **Step 4: Run** — `node --test test/*.test.mjs` → all pass (fix the test's arithmetic if a literal was mis-stated; never the behaviour).

- [ ] **Step 5: Commit**

```bash
git add weapons/catapult.js test/catapult.test.mjs
git commit -m "feat(tools): catapult target and launch solver (#164)"
```

### Task 2: Game wiring, fit hook, docs

**Files:**
- Modify: `index.html` (import, `shootBall`, `addBody` damping, collide handler, `updateFitFlights`), `test/pair-fit.test.mjs`, `README.md`, `CHANGELOG.md`

**Interfaces:**
- Consumes: Task 1 exports; `camera`, `barrels[]`, `TSCALE`, `THREE.Raycaster`.

- [ ] **Step 1: Write the failing text checks** — in `test/pair-fit.test.mjs` after `index_FitHook_StateReportsAToolInFlight`:

```js
// #164: a lob slows down near its apex, so a catapult rock is in flight until its first contact
test('index_FitHook_CatapultInFlightUntilFirstContact', () => {
  assert.match(html, /if \(b\.type === 'catapult'\) \{ if \(b\.hit\) fitFlights\.delete\(b\); continue; \}/);
  assert.match(html, /if \(type === 'catapult'\) rec\.hit = true;/);
});
test('index_Catapult_SolvesTheLaunchForTheAimPoint', () => {
  assert.match(html, /import \{ catapultTarget, catapultLaunch \} from '\.\/weapons\/catapult\.js';/);
  assert.match(html, /const launch = catapultLaunch\(start, catapultTarget\(camera\.position, dir, hit \? hit\.point : null, TSCALE\), power, TSCALE\);/);
  assert.match(html, /linearDamping: type === 'catapult' \? 0 : undefined,/);
});
```

Run `node --test test/pair-fit.test.mjs` → the two new tests FAIL.

- [ ] **Step 2: Import and ray** — after the `sniper.js` import line (`index.html:829`) add `import { catapultTarget, catapultLaunch } from './weapons/catapult.js';`. Next to `const sniperRay = new THREE.Raycaster();` (`index.html:4335`) add `const catapultRay = new THREE.Raycaster();   // the catapult's aim ray along the throw direction (#164)`.

- [ ] **Step 3: Launch** — in `shootBall`, `phys.addBody({ … })` for the tool: after the `gravityFactor:` line add `linearDamping: type === 'catapult' ? 0 : undefined,   // a 3 s lob must not fall short (#164)`. Replace the catapult branch

```js
  if (type === 'catapult') {
    // high lobbed arc
    vdir = dir.clone().add(new THREE.Vector3(0, 0.65, 0)).normalize();
    speed = 13 + power * 12;
  } else if
```

with

```js
  if (type === 'catapult') {
    // lands on the piece or ground point along dir; the power sets the arc height, not the range (#164)
    catapultRay.set(camera.position, dir);
    const hit = catapultRay.intersectObjects(barrels.map(b => b.mesh), true)[0];
    const launch = catapultLaunch(start, catapultTarget(camera.position, dir, hit ? hit.point : null, TSCALE), power, TSCALE);
    const v = launch.velocity;
    speed = Math.hypot(v.x, v.y, v.z);
    vdir = new THREE.Vector3(v.x / speed, v.y / speed, v.z / speed);
  } else if
```

Check `phys.addBody` passes `linearDamping` through when it is `undefined` unchanged (`physics/backend-crashcat.js:75`: `!= null` → untouched default).

- [ ] **Step 4: First contact and fit hook** — in the rock's collide handler, after `if (type === 'football') rec.hit = true;` add `if (type === 'catapult') rec.hit = true;   // the fit hook's flight ends here (#164)`. In `updateFitFlights` make the loop body:

```js
  for (const [b, launch] of fitFlights) {
    if (!balls.includes(b) || b.body.position.y < -5) { fitFlights.delete(b); continue; }
    if (b.type === 'catapult') { if (b.hit) fitFlights.delete(b); continue; }   // a lob slows at its apex (#164)
    if (speedOf(b.body) < 0.7 * launch) fitFlights.delete(b);
  }
```

Update the comment above `fitFlights` to "… until it first loses 30 % of it (landed or hit); a catapult rock until its first contact". Run `node --test test/*.test.mjs` → all pass (the existing `speedOf\(b\.body\) < 0\.7 \* launch` check still matches).

- [ ] **Step 5: Docs** — `README.md` launcher line: `catapult (high lobbed rock)` → `catapult (lobs a rock that lands where you aim; the power sets how high it flies)`. `CHANGELOG.md` under `## [Unreleased]` → `### Changed` (create the heading after `### Added` if missing): `- Catapult: the rock now lands where you aim (the piece under the crosshair, else the ground); the power sets how high the arc goes instead of how far, so a full-power throw no longer flies past the object (#164)`.

- [ ] **Step 6: Game check** — serve the repo, open `index.html?dev=1`, Barrels, Catapult (`8`): a short click on the top barrel and a full charge on the top barrel both land on it (the full charge visibly higher); a click on the ground in front of the platform lands there; aiming into the sky drops the rock far out on the ground. Screenshot one full-power lob mid-air at 1280×720 for the PR.

- [ ] **Step 7: Commit**

```bash
git add index.html test/pair-fit.test.mjs README.md CHANGELOG.md
git commit -m "feat(tools): catapult lands where you aim, power sets the arc height (#164)"
```

### Task 3: Harness — the rock lands on the target

**Files:**
- Create: `test/harness/catapult.html`
- Modify: `README.md` (harness list)

**Interfaces:**
- Consumes: `CATAPULT`, `catapultLaunch` (Task 1); backend `addBody`, `setVelocity`, `step`, `destroy`.

- [ ] **Step 1: Write the harness** — `test/harness/catapult.html` (head, styles and `row()` from `test/harness/cones.html`, title `Catapult`; header comment: the game's rock on the real backend, launched with `catapultLaunch`, lands within 0.5 · S m of the target; title `CATAPULT PASS/FAIL`):

```js
import { createCrashcatBackend } from '../../physics/backend-crashcat.js';
import { CATAPULT, catapultLaunch } from '../../weapons/catapult.js';

const DT = 1 / 60, R = 0.4;
let cc;
async function landing(start, target, power, S) {
  cc ??= await import('https://esm.sh/crashcat@0.0.5');
  const phys = createCrashcatBackend(cc);
  phys.addBody({ shape: { kind: 'ground' }, mass: 0, material: 'ground', position: { x: 0, y: 0, z: 0 }, isStatic: true });
  const rock = phys.addBody({ shape: { kind: 'sphere', radius: R }, mass: 10, material: 'heavy', position: start, fast: true, linearDamping: 0 });
  const aim = { x: target.x, y: R, z: target.z };   // the rock's centre when it touches the ground there
  const l = catapultLaunch(start, aim, power, S);
  phys.setVelocity(rock, l.velocity.x, l.velocity.y, l.velocity.z);
  let peak = start.y, t = 0;
  while (rock.position.y > R + 0.02 && t < l.time + 2) { phys.step(DT); t += DT; peak = Math.max(peak, rock.position.y); }
  const p = rock.position, err = Math.hypot(p.x - target.x, p.z - target.z);
  phys.destroy();
  return { err, t, peak, l };
}
async function main() {
  const cases = [
    { name: 'near-s1', start: { x: 0, y: 6.5, z: 9 }, target: { x: 0, y: 0, z: -6 }, S: 1 },
    { name: 'far-s1', start: { x: 0, y: 13, z: 25 }, target: { x: 2, y: 0, z: -15 }, S: 1 },
    { name: 'far-s2', start: { x: 0, y: 16, z: 20 }, target: { x: 0, y: 0, z: -30 }, S: 2 },
  ];
  for (const c of cases) for (const power of [0, 0.5, 1]) {
    const r = await landing(c.start, c.target, power, c.S);
    row(r.err < 0.5 * c.S, `${c.name}-p${power}`, `lands ${r.err.toFixed(2)} m from the target (< ${0.5 * c.S}), after ${r.t.toFixed(2)} s (solver ${r.l.time.toFixed(2)}), apex ${r.peak.toFixed(2)} (solver ${r.l.apexY.toFixed(2)})`);
  }
  out.innerHTML = lines.join('\n');
  document.title = allPass ? 'CATAPULT PASS' : 'CATAPULT FAIL';
}
main().catch(e => { out.textContent = 'ERROR ' + e.stack; document.title = 'CATAPULT FAIL'; });
```

- [ ] **Step 2: Run it headless** — serve on 8773 (`python3 -m http.server 8773 --bind 127.0.0.1` from the repo root), then a short Playwright script (as in `test/harness/pair-fit-run.py` `page_main`: Chromium with the `FLAGS`, `goto`, `wait_for_function` on the title containing `PASS` or `FAIL`, 120 s timeout, print `#out`) on `http://127.0.0.1:8773/test/harness/catapult.html`, under `systemd-run --user --scope -q -p MemoryMax=2G -p MemorySwapMax=0`. Expected `CATAPULT PASS`, 9 rows. Stop the server by port (`fuser -k 8773/tcp`). If a row misses by a constant fraction of the distance, the backend still damps: check that `linearDamping: 0` reaches crashcat (`physics/backend-crashcat.js:75`) before touching the solver. If Playwright/Chromium is unavailable, say so in the PR body; do not mark the step done.

- [ ] **Step 3: README harness list** — after the `test/harness/barrel-support.html` line add: `` `test/harness/catapult.html` checks that the catapult rock, launched by the solver at power 0, 0.5 and 1, lands within half a metre (× scale) of the aim point (title `CATAPULT PASS`/`FAIL`). ``

- [ ] **Step 4: Commit**

```bash
git add test/harness/catapult.html README.md
git commit -m "test(harness): catapult rock lands on the aim point (#164)"
```

Continue with `docs/superpowers/plans/2026-12-04-issue-162-fortress-looser.md`. The catapult re-measurement (`--tools catapult`, ≈ 20–35 min with 3 workers) and removing `catapult` from `UNFIT_TOOLS` happen in the #163 plan, Task 3.
