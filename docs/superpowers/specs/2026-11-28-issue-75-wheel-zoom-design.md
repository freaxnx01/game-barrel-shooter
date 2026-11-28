# Mouse wheel zoom scales with distance (#75)

## Goal

The mouse wheel (and a touchpad's two-finger scroll) zooms by a share of the current camera
distance instead of a fixed `deltaY × 0.01`. It is quick far out and fine up close.

## Today

`index.html` wheel handler: `nudgeOrbit(orbit, 0, 0, e.deltaY * 0.01)`. One notch (deltaY ≈ 100)
moves the camera 1 unit at any distance. On the chimney (fitted radius 52) far → near (5) takes
about 47 notches, and a touchpad (deltas of a few pixels per event) is slower still.

## Design

- New pure helper in `camera/orbit.js`:
  `wheelZoomDelta(deltaY, deltaMode, radius)` returns the radius change for one wheel event.
  - Notches: `deltaMode` 0 (pixels) → `deltaY / 100`; 1 (lines, Firefox: 3 per notch) →
    `deltaY / 3`; 2 (pages) → `deltaY`.
  - Clamped to ±3 notches per event, so one fast fling cannot jump the camera.
  - Change: `radius × (1.1^notches − 1)`. One notch out at radius 50 → +5; one notch in →
    −4.55. Multiplicative, so one notch out and one in return to the same radius.
  - Tuning in `WHEEL_ZOOM = { perNotch: 0.1, pixelsPerNotch: 100, linesPerNotch: 3, maxNotches: 3 }`.
- The handler passes `e.deltaY, e.deltaMode, orbit.radius`. `nudgeOrbit` still clamps to the
  orbit limits.
- Far → near on the chimney (52 → 5) now takes about 25 notches. A touchpad scroll is the same
  sum of pixels, so it scales the same way.
- Sign is unchanged: scrolling down (positive deltaY) zooms out.

## Out of scope

The pad's `+`/`−`, arrow keys and pinch zoom keep their current rates.

## Testing

`test/orbit.test.mjs` (`node --test`): one notch out/in at radius 50, symmetry, line mode equals
pixel mode, a small touchpad delta, the ±3 clamp, zero delta.
