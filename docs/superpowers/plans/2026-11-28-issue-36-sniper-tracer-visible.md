# Sniper tracer visible (#36) Implementation Plan

**Goal:** The sniper tracer starts low-right in view and flies dead straight to the crosshair's aim point, and a small spark marks the hit.

**Files:** `weapons/sniper.js`, `test/sniper.test.mjs`, `index.html` (`shootBall`, the `onCollide` callback in it, a new `sniperSpark` next to `explode`), `README.md`, `CHANGELOG.md`. Work by function names; other issues may have touched `index.html`.

### Task 1: Pure aim helpers

- [ ] **Step 1: Failing tests.** In `test/sniper.test.mjs`, extend the import to `import { SNIPER, sniperSpeed, isOutOfRange, streakLength, sniperAimPoint, sniperLaunchDir } from '../weapons/sniper.js';` and append:

```js
const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('sniperAimPoint_WithHit_ReturnsHit', () => {
  const p = sniperAimPoint({ x: 0, y: 2, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 2, z: -12 });
  assert.deepEqual(p, { x: 0, y: 2, z: -12 });
});
test('sniperAimPoint_NoHitPointingDown_GroundPoint', () => {
  const d = Math.SQRT1_2;
  const p = sniperAimPoint({ x: 0, y: 5, z: 0 }, { x: 0, y: -d, z: -d }, null);
  near(p.x, 0); near(p.y, 0); near(p.z, -5);
});
test('sniperAimPoint_NoHitLevel_CullDistanceAlongRay', () => {
  const p = sniperAimPoint({ x: 1, y: 2, z: 3 }, { x: 0, y: 0, z: -1 }, null);
  near(p.x, 1); near(p.y, 2); near(p.z, 3 - SNIPER.cullDistance);
});
test('sniperAimPoint_GroundBeyondCull_CullDistanceAlongRay', () => {
  const dy = -0.001, dz = -Math.sqrt(1 - dy * dy);
  const p = sniperAimPoint({ x: 0, y: 2, z: 0 }, { x: 0, y: dy, z: dz }, null);
  near(Math.hypot(p.x, p.y - 2, p.z), SNIPER.cullDistance, 1e-6);
});
test('sniperLaunchDir_PointsAtAim_UnitLength', () => {
  const v = sniperLaunchDir({ x: 0.6, y: 1, z: 0 }, { x: 0, y: 2, z: -20 });
  near(Math.hypot(v.x, v.y, v.z), 1);
  const t = 20 / -v.z * 1;   // scale to reach z = -20
  near(0.6 + v.x * t, 0, 1e-9); near(1 + v.y * t, 2, 1e-9);
});
test('sniperLaunchDir_SamePoint_ForwardFallback', () => {
  assert.deepEqual(sniperLaunchDir({ x: 1, y: 1, z: 1 }, { x: 1, y: 1, z: 1 }), { x: 0, y: 0, z: -1 });
});
```

Run `node --test test/sniper.test.mjs`: FAIL (not exported).

- [ ] **Step 2: Implement.** Append to `weapons/sniper.js`:

```js
// The tracer starts low-right in view and flies dead straight to the aim point, so its streak is
// seen from the side (#36). Aim point: the crosshair ray's hit on a piece, else where it meets the
// ground (y = 0) within the cull distance, else the cull distance along the ray.
export function sniperAimPoint(origin, dir, hitPoint) {
  if (hitPoint) return { x: hitPoint.x, y: hitPoint.y, z: hitPoint.z };
  let t = SNIPER.cullDistance;
  if (dir.y < 0) t = Math.min(t, -origin.y / dir.y);
  return { x: origin.x + dir.x * t, y: origin.y + dir.y * t, z: origin.z + dir.z * t };
}

export function sniperLaunchDir(muzzle, aim) {
  const dx = aim.x - muzzle.x, dy = aim.y - muzzle.y, dz = aim.z - muzzle.z;
  const len = Math.hypot(dx, dy, dz);
  if (len < 1e-9) return { x: 0, y: 0, z: -1 };
  return { x: dx / len, y: dy / len, z: dz / len };
}
```

Run `node --test test/*.test.mjs`: all pass.

- [ ] **Step 3: Commit and push.** `git commit -m "feat(weapons): sniper aim point and launch direction helpers (#36)"`

### Task 2: Wiring in index.html

- [ ] **Step 1:** Add `sniperAimPoint, sniperLaunchDir` to the existing import from `./weapons/sniper.js`.
- [ ] **Step 2:** In `shootBall`, replace
  `const start = camera.position.clone().add(dir.clone().multiplyScalar(1.2));`
  with:

```js
  // the sniper tracer starts low-right in view, so its streak is seen from the side (#36)
  const start = type === 'sniper' ? launcherPoint() : camera.position.clone().add(dir.clone().multiplyScalar(1.2));
```

- [ ] **Step 3:** In the speed branch chain, replace the sniper branch

```js
  } else if (type === 'sniper') {
    speed = sniperSpeed(power);   // 160-240 m/s tracer, no gravity until first contact (#30)
```

with:

```js
  } else if (type === 'sniper') {
    speed = sniperSpeed(power);   // 160-240 m/s tracer, no gravity until first contact (#30)
    // dead straight from the low-right muzzle to the point under the crosshair (#36)
    sniperRay.set(camera.position, dir);
    const hit = sniperRay.intersectObjects(barrels.map(b => b.mesh), true)[0];
    const v = sniperLaunchDir(start, sniperAimPoint(camera.position, dir, hit ? hit.point : null));
    vdir = new THREE.Vector3(v.x, v.y, v.z);
```

- [ ] **Step 4:** Right after `const raycaster = new THREE.Raycaster();` add:
  `const sniperRay = new THREE.Raycaster();   // the sniper's aim ray from the camera along the shot direction (#36)`
  (`shootBall` only runs after this line has executed, at click time.)
- [ ] **Step 5:** In the `phys.onCollide(body, …)` callback in `shootBall`, change the sniper line to:

```js
    if (type === 'sniper' && !rec.hit) { rec.hit = true; rec.hitAt = performance.now(); phys.setGravityFactor(body, 1); sniperSpark(body.position); }
```

- [ ] **Step 6:** Directly after the `explode` function, add:

```js
// sniper hit: a small spark where the tracer lands (#36); the explosions loop grows, fades and removes it
function sniperSpark(p) {
  const flash = new THREE.Mesh(
    new THREE.SphereGeometry(0.12, 12, 8),
    new THREE.MeshBasicMaterial({ color: '#fff1b0', transparent: true, opacity: 0.95, blending: THREE.AdditiveBlending, depthWrite: false })
  );
  flash.position.set(p.x, p.y, p.z);
  scene.add(flash);
  const N = 14, pos = new Float32Array(N * 3), vel = [];
  for (let j = 0; j < N; j++) {
    pos[j * 3] = p.x; pos[j * 3 + 1] = p.y; pos[j * 3 + 2] = p.z;
    const th = Math.random() * Math.PI * 2, ph = Math.acos(Math.random() * 2 - 1);
    const s = 3 + Math.random() * 3;
    vel.push(new THREE.Vector3(Math.sin(ph) * Math.cos(th) * s, Math.cos(ph) * s + 1, Math.sin(ph) * Math.sin(th) * s));
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(pGeo, new THREE.PointsMaterial({ color: '#ffb347', size: 0.08, transparent: true, opacity: 1 }));
  scene.add(pts);
  explosions.push({ flash, pts, vel, born: performance.now() });
}
```

- [ ] **Step 7:** `node --test test/*.test.mjs` passes. Commit and push: `git commit -m "feat(weapons): sniper tracer from low-right with an impact spark (#36)"`

### Task 3: Docs

- [ ] **Step 1:** `README.md` Launchers line: replace `the tracer flies dead straight to its centre)` with `the tracer starts low-right in view and flies dead straight to its centre, with a small spark where it hits)`.
- [ ] **Step 2:** `CHANGELOG.md` under `## [Unreleased]` → `### Changed`, add:
  `- The sniper tracer starts low-right in view, so its streak is seen from the side as it flies dead straight to the crosshair, and a small spark marks the hit (#36)`
- [ ] **Step 3:** Commit and push: `git commit -m "docs: sniper tracer from low-right with a spark (#36)"`

Visual check for the reviewer: fire the sniper lens at the barrels; the streak crosses from the lower right and lands at the scope centre.
