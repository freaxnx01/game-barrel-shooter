# Domino target (#111)

A new Barrel Blast target in the **Stacks** group: a rainbow chain of giant dominoes laid out
as a snake. One hit on the first tile starts a chain reaction that runs through the whole line.

## Decisions (made with the user, 2026-12-01)

- **Layout: snake.** A straight lead away from the camera, a 90° left turn, then three rows
  across the scene joined by a right and a left U-turn (a mirrored S). The first tile is the
  one nearest the camera, on the right.
- **Look: rainbow.** Plain tiles without pips; the colour runs along the chain from red (first
  tile) through orange, yellow, green and blue to violet (last tile).
- **Size: giant dominoes,** about 1 m tall in the world, like the bowling pins and the cones.

```
   ◀▮▮▮▮▮▮▮▮▮▮▮▮◝        row 3 runs left, ends here (violet)
                 )       left U-turn (row 2 → row 3)
   ◜▮▮▮▮▮▮▮▮▮▮▮▮◞        row 2 runs right
  (                      right U-turn (row 1 → row 2)
   ◟▮▮▮▮▮▮▮▮▮▮▮▮◜        row 1 runs left
                 ⌒       90° left turn
                 ▮
                 ▮       lead, away from the camera
                 ▮  ← first tile (red)
            [camera]
   one ▮ ≈ two tiles
```

## Geometry (base units; the game scales by TSCALE 2)

| | base | world |
|---|---|---|
| tile height × width × depth | 0.5 × 0.25 × 0.08 | 1.0 × 0.5 × 0.16 m |
| pitch along the path | 0.3 | 0.6 m |
| turn radius (90° and both U-turns) | 0.9 | 1.8 m |
| lead / each row | 1.2 / 3.0 | 2.4 / 6.0 m |

- Path length 1.2 + 0.9·π/2 + 3 + 0.9·π + 3 + 0.9·π + 3 ≈ 17.27 → **58 tiles** at
  s = 0, 0.3, … (k·pitch ≤ length).
- A tile stands across the path: its depth axis lies along the path tangent, so it falls
  onto the next one. Yaw `ry = atan2(dx, dz)` of the tangent (three.js Y rotation maps local
  +z to (sin ry, cos ry)), matching `test/layout-geometry.mjs`.
- In a turn neighbouring tiles are 0.3 / 0.9 rad ≈ 19° apart. Rows are 1.8 base apart, far
  more than a tile's 0.5 height, so a falling tile never reaches another row.
- The layout is centred on x = 0 (tile centres span x ±2.4); the first tile sits at
  z = `zFront` (−3), the last row at −8.7, so the camera centre is z ≈ −5.9.

## Physics

- One box body per tile, mass 1.0, `startAsleep` like every target.
- New material **`domino`**: grippy on the ground so a bottom does not slide out, smooth
  against other tiles so a falling tile tips the next one instead of sticking to it.
  Starting values: domino/ground 0.8/0, domino/domino 0.25/0, domino/ball 0.4/0.2,
  domino/heavy 0.5/0.05 (friction/restitution).
- Impact sound kind `pin` (a hard wooden clack).

## Game

- Button "Domino" in the Stacks group after "Tyre Wall"; mode id `domino`.
- Counter label "Dominoes down".
- Camera: `{ r: 16, ty: 0.6, tz: -5.9 }` (base, like the other TSCALE 2 targets).

## Testing

- `node --test`: count, every tile on the ground, no overlapping tiles (curves included),
  spacing along the path, tiles face the next tile, non-neighbours far enough apart, start
  nearest the camera, centred on x, rainbow from red to violet.
- `test/harness/domino.html` (headless, real crashcat backend, title `DOMINO PASS`/`FAIL`):
  - **stable**: all tiles woken, max displacement after 10 s < 0.01.
  - **chain**: a tennis ball (0.6 kg, 8 m/s) into the top of the first tile topples all 58
    (tilt past 45°) within 40 s.
  - **gap**: with tile 20 removed, the chain stops there: tiles 21 onward stay standing.
- Visual check before merge (screenshot gate): a screenshot of the target and one after a
  hit on the first tile.

## Docs

- README: Stacks list, target list, harness line. CHANGELOG `[Unreleased] / Added`.

## Out of scope

- Pips, other layouts, a "start chain" button, mobile-specific changes.
