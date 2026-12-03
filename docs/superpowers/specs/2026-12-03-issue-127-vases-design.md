# Vases target (#127)

A new Barrel Blast object in the **Stacks** group: a pyramid of ten large porcelain vases on
wooden boards. A vase that falls hard enough, or is hit by the Spyglass, the Laser, the Lightning
or the Disruptor, shatters into shards with a glassy clink. A gentle tip-over leaves it whole.

## Decisions (made with the user, 2026-12-03)

- **Layout: pyramid 4-3-2-1**, ten vases, three boards. Vases have round shoulders and cannot
  stand on each other, so a wooden board lies on each row and the next row stands on the board.
- **Size: large vases**, about 1 m tall in the world (0.5 base units at TSCALE 2).
- **Look: a classic turned belly vase** (amphora shape, a lathe of one profile), glossy
  porcelain, three looks in turn: blue-and-white (Ming-like bands and dots from a canvas
  texture), turquoise and terracotta. Original geometry only.
- **Breaking:** a vase shatters when a contact is hard enough (impact speed from the physics
  contact, threshold tuned in a harness) or at once on any hit by the Spyglass (`sniper`),
  Laser, Lightning or Disruptor. A gentle tip-over leaves it whole.
- **Shards:** the vase body is replaced by 8 small shard bodies (convex hulls of curved shell
  pieces, coloured like the vase) that fly apart with the vase's velocity plus a small burst and
  fade out after 4 s; at most 30 shards alive, the oldest go first. A shattered vase counts as
  down. Reset restores everything, no leaked bodies.
- **Sound:** a new impact kind `porcelain`: a light clink for contacts that do not break, a
  glassy clink-and-shatter when a vase breaks, both synthesized with WebAudio.
- **Game:** button "Vases" / "Vasen" after Domino, counter "Vases down" / "Vasen umgefallen".
- **Delivery in two parts**, each one pipeline run and mergeable: Part 1 layout, standing vases,
  clink; Part 2 shattering and shards.

## Geometry (base units; the game scales by TSCALE 2, world = ×2)

Vase profile (`VASE.profile`, radius at height above the foot; the lathe and the shard patches
share it, so the texture continues on the shards):

```
         ╭────╮      lip      r 0.080 @ y 0.50
         │    │      neck     r 0.065 @ y 0.42
       ╱        ╲    shoulder r 0.130 @ y 0.34
      │          │   belly    r 0.150 @ y 0.20
       ╲        ╱             r 0.110 @ y 0.04
         └────┘      foot     r 0.080 @ y 0.00
```

| | base | world |
|---|---|---|
| vase height / belly diameter / foot diameter | 0.50 / 0.30 / 0.16 | 1.0 / 0.6 / 0.32 m |
| pitch between vases in a row | 0.36 (gap 0.06) | 0.72 m |
| board thickness × depth (z) | 0.03 × 0.40 | 0.06 × 0.8 m |
| board length (x), board 1 / 2 / 3 | 1.40 / 1.04 / 0.68 | 2.8 / 2.08 / 1.36 m |
| vase mass / board mass | 2.0 / 1.5 | |
| row bottoms (row 1..4) | 0 / 0.53 / 1.06 / 1.59 | top of the stack 2.09 = 4.18 m |

Side view (x across, y up; `zC` = −6, all centres at that z):

```
                        ┃ 1 ┃                         row 4: 1 vase        y 1.59–2.09
                  ━━━━━━━━━━━━━━━━━                   board 3: 0.68 long   y 1.56–1.59
                  ┃ 2 ┃       ┃ 2 ┃                   row 3: 2 vases       y 1.06–1.56
            ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━             board 2: 1.04 long   y 1.03–1.06
            ┃ 3 ┃       ┃ 3 ┃       ┃ 3 ┃             row 2: 3 vases       y 0.53–1.03
      ━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━       board 1: 1.40 long   y 0.50–0.53
      ┃ 4 ┃       ┃ 4 ┃       ┃ 4 ┃       ┃ 4 ┃       row 1: 4 vases       y 0.00–0.50
━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━ ground y = 0
   x = −0.54      −0.18      +0.18      +0.54         row 1 centres, pitch 0.36
```

Top view (x across, z toward the camera is down; the whole stack is 0.4 deep):

```
        ┌───────────────────────────────────────┐  ─ z −6.2
        │ (4)   (4)   (4)   (4)   row 1 vases   │
        │   (3)   (3)   (3)       row 2         │  board 1: x −0.70..+0.70
        │     (2)   (2)           row 3         │  board 2: x −0.52..+0.52
        │        (1)              row 4         │  board 3: x −0.34..+0.34
        └───────────────────────────────────────┘  ─ z −5.8
        x −0.70                           +0.70
                         ▼ camera
```

- Row r (0..3, bottom up) has `4 − r` vases at `x = (i − (n − 1) / 2) · pitch`; its bottom is
  `r · (height + thickness)`. Board r (r = 1..3) lies directly under row r, its length
  `(nBelow − 1) · pitch + 2 · lipRadius + 2 · margin` with margin 0.08, so every board rests on
  all the lips below it and every vase above stands over a lip.
- The body origin of a vase is its geometric centre (lathe translated by −height/2), the hull
  is the convex hull of 12-segment rings at every profile station (the neck is interior and
  drops out). Boards are boxes. Vase centres and board centres sit at z = `zC` (−6).
- Every piece rests: `test/layout-geometry.mjs` `unsupported()` is checked on the boards (as
  boxes) and the vase foot/lip bands are checked against the board surfaces by hand in the test.

## Physics

- One hull body per vase, one box per board, `startAsleep` like every target. Vases go through
  `addTargetBody` (so they are `barrels[]` entries and count), boards are separate dynamic bodies
  in a `vaseBoards` list: they never count as pieces, the counter reads "Vases down n / 10".
- New material **`porcelain`** (hard, slightly bouncy): porcelain/ground 0.5/0.25,
  porcelain/porcelain 0.4/0.2, porcelain/stone 0.5/0.1 (boards use `stone`),
  porcelain/ball 0.4/0.3, porcelain/heavy 0.4/0.1 (friction/restitution).
- Impact sound kind **`porcelain`**: `{ minSpeed: 0.8, fullSpeed: 6, voiceMs: 320 }`.

## Breaking (Part 2)

- Pure rule `shouldShatter(speed, tool)` in `targets/vases.js`: true when `tool` is one of
  `BREAK.tools = ['sniper', 'laser', 'lightning', 'disruptor']`, else when
  `|speed| ≥ BREAK.speed` (4.0 m/s world, the first value; tuned in the harness).
- `speed` is the contact's relative normal speed that `physics/backend-crashcat.js`
  `impactSpeedOf` hands to `onCollide` callbacks, the same number the impact sounds use. The
  rule applies to every contact of a vase (ground, board, another vase, a projectile): a
  projectile hit at 20 m/s shatters at the hit, a slow lob or a tip-over does not. Expected
  speeds: top vase to the ground ≈ 7.9 m/s, row-2 vase to the ground ≈ 4.6 m/s, a vase tipping
  onto its board ≈ 2.5–3 m/s.
- Projectile bodies carry `userData: { tool: type }`, so the vase's contact callback knows a
  Spyglass tracer. Laser, Lightning and Disruptor have no contacts (they apply impulses in
  `fireLaser`, `strikeLightning`, `disruptorBlast`); each calls `strikeVase(body, tool)` for the
  bodies it pushes.
- A break is queued from the callback and executed in the frame loop (`updateVases`, right
  after `phys.step`), the way paint splats defer body removal. Shattering = like `crushColumn`
  for demolition columns: the vase mesh is hidden, its body stops colliding, hangs weightless at
  y −50 and stays in `barrels[]` (the HUD total stays), `down = true`; then shards spawn.

## Shards (Part 2)

- `vaseShards(seed)` (pure): the profile is cut into two bands (foot→belly, belly→lip) and four
  90° sectors with a seeded random angular offset: 8 shards. Each shard has `points` (convex
  hull of the band's outer and inner (wall 0.015) arc samples, around the shard's centroid),
  `center` (vase-local), `faces` (the outer surface patch as triangles with normals and lathe
  UVs, rendered double-sided with the vase's own material) and `mass = VASE.mass / 8`.
- `SHARD = { perVase: 8, maxAlive: 30, life: 4, fade: 1, burst: 2.5, lift: 1.0, spin: 6 }`.
  Spawn velocity = vase velocity + radial burst (0.5..1 × burst) + lift; random spin.
  `shardOpacity(age)` is 1, then falls to 0 over the last `fade` second; at `life` the shard is
  removed (body, mesh, geometry, cloned material). `shardsToRetire(alive, incoming, max)` says
  how many of the oldest to drop before a spawn so that alive never exceeds 30.
- Shards are `porcelain` bodies with the impact sound, so they clink when they land.
- `clearTargets` → `clearVases()` removes boards, shards and the queue; `?dev=1`
  `__bsBridge.stats()` reports `shards`.

## Sound

- `playPorcelainClink(out)`: a short, high ringing click (two or three sine partials around
  2.2–3.5 kHz with fast decay plus a tiny bandpass noise tick), the `porcelain` voice in
  `IMPACT_VOICES`, throttled like the other kinds.
- `playPorcelainShatter()` (Part 2): the clink plus a burst of 6–8 staggered noise ticks and
  partials over ~0.35 s, played straight to `sfxOut` when a vase breaks.

## Game

- Button "Vases" (`target.vases`, DE "Vasen") after "Domino" in the Stacks group; mode id
  `vases`; `hud.vasesDown` "Vases down" / "Vasen umgefallen"; `TARGETS_ADDED.vases` in
  `ui/whats-new.js` (the day the PR is opened; whoever merges on a later day sets the merge day).
- Camera `{ r: 8, ty: 1.0, tz: -6 }` (base, TSCALE 2 like cones and tyres).
- Materials: three `MeshStandardMaterial`s (roughness 0.15, metalness 0): Ming (canvas texture,
  white with cobalt bands near foot and lip and a dotted belly band), turquoise `#2aa7a0`,
  terracotta `#b5593a`; vase i uses look `i % 3`.

## Testing

- `node --test`: layout counts (10 vases, 3 boards), rows 4-3-2-1 bottom up, centred on x, every
  board under its row, vases stand on the ground or on a board, boards rest on the lips below,
  no overlaps; profile convex-hull points within the vase bounds and centred; `shouldShatter`
  table; shards count 8, masses sum to the vase mass, hull points inside the vase bounds, every
  look assigned; `shardOpacity`, `shardsToRetire`; materials pairs; impact kind.
- `test/harness/vases.html` (headless, real crashcat backend, title `VASES PASS`/`FAIL`):
  **stable** (all woken, 10 s, max displacement < 0.03, nothing breaks), **tip** (one vase on one
  board, a gentle push topples it onto the board: INFO row recording whether it breaks),
  **drop** (the top vase moved beside the stack falls to the ground: shatters), **spyglass**
  (a 180 m/s tracer tagged `tool: 'sniper'` into a ground-row vase: shatters within 0.5 s),
  **cap** (five vases shattered in a row: ≤ 30 shards alive), **reset** (clear and rebuild:
  body count back to the first build).
- Screenshot gate before merge: Part 1 the standing pyramid (1280×720 and 390×844); Part 2
  before and after a Spyglass hit with shards in the air. Shot tests in headless Chromium need
  the init script `{const o=performance.now.bind(performance);performance.now=()=>o()/8;}`
  (projectiles are culled after 12 s of real time).

## Docs

- README: Stacks list, object list, harness line. CHANGELOG `[Unreleased] / Added`.

## Out of scope

- Other layouts, cracks on a vase that survived, water or flowers, sound variations per look.
