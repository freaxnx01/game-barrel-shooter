# Wheel zoom scales with distance (#75) Implementation Plan

**Goal:** The mouse wheel zooms by about 10 % of the current camera distance per notch.

**Files:** `camera/orbit.js`, `test/orbit.test.mjs`, `index.html` (the `canvas.addEventListener('wheel', …)` handler), `README.md`, `CHANGELOG.md`. Work by function names; other issues may have touched `index.html`.

### Task 1: Pure helper `wheelZoomDelta`

- [ ] **Step 1: Failing tests.** In `test/orbit.test.mjs`, add `WHEEL_ZOOM, wheelZoomDelta` to the import from `../camera/orbit.js`, and append:

```js
test('wheelZoomDelta_OneNotchOut_TenPercentOfRadius', () => {
  close(wheelZoomDelta(100, 0, 50), 5);
});
test('wheelZoomDelta_OneNotchIn_ShrinksRadius', () => {
  close(wheelZoomDelta(-100, 0, 50), 50 / 1.1 - 50);
});
test('wheelZoomDelta_OutThenIn_BackToStart', () => {
  const r1 = 50 + wheelZoomDelta(100, 0, 50);
  close(r1 + wheelZoomDelta(-100, 0, r1), 50);
});
test('wheelZoomDelta_LineMode_SameAsOnePixelNotch', () => {
  close(wheelZoomDelta(3, 1, 20), wheelZoomDelta(100, 0, 20));
});
test('wheelZoomDelta_SmallTouchpadDelta_SmallStep', () => {
  const d = wheelZoomDelta(4, 0, 50);
  assert.ok(d > 0 && d < 0.25, `${d}`);
});
test('wheelZoomDelta_HugeDelta_ClampedToMaxNotches', () => {
  close(wheelZoomDelta(5000, 0, 10), wheelZoomDelta(100 * WHEEL_ZOOM.maxNotches, 0, 10));
  close(wheelZoomDelta(-5000, 0, 10), wheelZoomDelta(-100 * WHEEL_ZOOM.maxNotches, 0, 10));
});
test('wheelZoomDelta_ZeroDelta_NoChange', () => {
  close(wheelZoomDelta(0, 0, 30), 0);
});
```

Run `node --test test/orbit.test.mjs`: FAIL (`wheelZoomDelta` is not exported).

- [ ] **Step 2: Implement.** In `camera/orbit.js`, after the `nudgeOrbit` function, add:

```js
// Mouse wheel / touchpad scroll: each notch changes the distance by perNotch of the current radius,
// so the wheel is quick far out and fine up close (#75). deltaMode 0 pixels, 1 lines, 2 pages.
export const WHEEL_ZOOM = { perNotch: 0.1, pixelsPerNotch: 100, linesPerNotch: 3, maxNotches: 3 };

export function wheelZoomDelta(deltaY, deltaMode, radius) {
  const perUnit = deltaMode === 1 ? WHEEL_ZOOM.linesPerNotch : deltaMode === 2 ? 1 : WHEEL_ZOOM.pixelsPerNotch;
  const notches = clamp(deltaY / perUnit, -WHEEL_ZOOM.maxNotches, WHEEL_ZOOM.maxNotches);
  return radius * (Math.pow(1 + WHEEL_ZOOM.perNotch, notches) - 1);
}
```

Run `node --test test/*.test.mjs`: all pass.

- [ ] **Step 3: Commit and push.** `git commit -m "feat(camera): wheel zoom step scales with distance (#75)"`

### Task 2: Wiring and docs

- [ ] **Step 1:** In `index.html`, add `wheelZoomDelta` to the import from `./camera/orbit.js` (the line `import { nudgeOrbit, heldNudge, fitOrbitRadius, canvasNeedsResize } from './camera/orbit.js';`).
- [ ] **Step 2:** In the wheel handler replace `nudgeOrbit(orbit, 0, 0, e.deltaY * 0.01);` with:

```js
  nudgeOrbit(orbit, 0, 0, wheelZoomDelta(e.deltaY, e.deltaMode, orbit.radius));   // ~10 % of the distance per notch (#75)
```

- [ ] **Step 3:** `README.md`, Orbit camera row: replace `scroll wheel or the pad's` with `scroll wheel (about 10 % of the distance per notch, so it is quick far out) or the pad's`.
- [ ] **Step 4:** `CHANGELOG.md` under `## [Unreleased]`, in the `### Changed` section (create it after `### Added` if missing), add:
  `- Mouse wheel and touchpad zoom by about 10 % of the camera distance per notch instead of a fixed step, so zooming out on the chimney takes about half as many notches and stays fine up close (#75)`
- [ ] **Step 5:** `node --test test/*.test.mjs` passes. Commit and push: `git commit -m "feat(camera): wire distance-scaled wheel zoom, docs (#75)"`
