# Beamer tool (#143)

A new Barrel Blast tool in the **Powers** group: the **Beamer** (DE: **Beamer**). The piece under
the cursor dissolves into a column of light sparks, re-forms a few metres above the object and
falls back down. It is the first tool that removes a piece instead of pushing it: beam a piece
out of the middle of a tower or a bridge and whatever stood on it comes down.

Generic sci-fi name and an original look (a rising column of pale sparks, no transporter shimmer,
no franchise names). Words per `docs/glossary.md`: tool, piece, throw, tries.

## Decisions (made with the user, 2026-12-03)

- **Id `beamer`**, button after Spyglass at the end of the Powers group, `weapon.beamer` =
  Beamer / Beamer, key **`,`** (comma: the only unshifted key left on Swiss and US layouts that
  nothing uses; `I` and `W` go to #144 and #145). `WEAPONS_ADDED.beamer` in `ui/whats-new.js`.
- **One click, one piece.** The click (release of the left button, like every tool) casts a ray
  at the pieces (`barrels[]` meshes, `pieceOf`); the hit piece goes into *transit*. Holding the
  button fills the power bar but the power is ignored, as with Lightning. A click on nothing does
  nothing and counts no try; a hit counts one try.
- **No cooldown.** Several pieces may be in transit at once (click, click, click); a piece
  already in transit is skipped by the ray (`rec.beam` set), so it cannot be beamed twice.
- **Transit timeline** (`weapons/beamer.js`, `BEAMER.dissolve` 0.35 s, `BEAMER.reform` 0.35 s):
  - 0 … 0.35 s *dissolve*: the body stops colliding at once (`phys.stopColliding`), hangs
    weightless and still (`setGravityFactor 0`, velocity 0), so the pieces above lose their
    support immediately; the mesh shrinks from its own scale to 0; sparks rise out of it.
  - at 0.35 s *hop*: the body is set to the landing point (below).
  - 0.35 … 0.7 s *re-form*: the mesh grows back from 0 at the landing point; the sparks converge
    on it from above.
  - at 0.7 s *drop*: `phys.resumeColliding`, `setGravityFactor 1`, `wake`, a small random spin;
    the piece falls like any other and counts as down by the usual rule (moved > 0.45).
- **Landing point** (`landingPoint(home, topY, S, rng)`): straight above the old spot by
  `BEAMER.lift` = 2.5 base units × `TSCALE` (2.5 m on the barrels, 5 m on the big objects), but
  never lower than `BEAMER.clearance` 0.75 × `TSCALE` above the highest standing piece centre of
  the object (`topY`): a brick out of the middle of the chimney re-forms above the chimney and
  drops onto it, not inside the wall. Small x/z jitter ±0.15 × `TSCALE` so repeated beams do not
  land on the same spot.
- **Joints are left alone.** Golden Gate hangers are rope joints: a beamed deck segment hops 5 m
  up, the hangers go slack, then snap by the existing `hangerSnaps(jointForce)` rule when the
  segment drops. Jenga has no joints; the Beamer works there in 🎯 Throw mode (push mode takes
  the press); a beamed block is not "pulled", the tower falling ends the round as before.
- **Vases:** the beam itself never shatters a vase (not in `BREAK.tools`); a beamed vase
  shatters when it lands (speed rule, a 5 m drop arrives at ≈ 9.9 m/s, the threshold is 4 m/s).
- **Random mode: included.** A beamed piece can bring the object down, so the Beamer stays in
  the pool (not in `RANDOM.excludedWeapons`); the same pool serves the contest's random pairs.
- **Backend:** `physics/backend-crashcat.js` gets `resumeColliding(h)`, the inverse of
  `stopColliding`: the handle remembers its collision mask at creation. Contract case
  `resumeCollidingRestoresContacts` in `test/harness/contract.js`.

## Look and sound

- Sparks: one `THREE.Points` per transit, `BEAMER.sparks` = 48 points, additive
  `PointsMaterial` colour `#bff6ff`, size 0.12 × `TSCALE`, `depthWrite false`. Dissolve: the
  points start inside the piece's bounding box and rise 1.5 × `TSCALE` while spreading; re-form:
  they start 1.5 × `TSCALE` above the landing point and sink into it. Opacity 1 → 0 across each
  half. One `PointLight` `#bff6ff` (intensity 6, range 12) at the piece for the dissolve and at
  the landing point for the re-form. Geometry and material are disposed when the transit ends.
- Sound: `playBeamerOut()` a rising glissando (sine 300 → 1400 Hz over 0.35 s plus a sparkle of
  band-passed noise at 4 kHz); `playBeamerIn()` the same falling. Synthesized, `sfxOut` bus.
- Mesh scale: pieces are scaled non-uniformly (`addBlock`), so the transit stores the mesh's own
  scale (`scale0`) and multiplies it by `beamScale(age)`; the barrels sync loop keeps copying the
  body pose (the body stays at the old spot during the dissolve and sits at the landing point
  during the re-form, so the mesh is where the sparks are).

## Pure module `weapons/beamer.js`

```
BEAMER = { dissolve: 0.35, reform: 0.35, lift: 2.5, clearance: 0.75, jitter: 0.15, sparks: 48, sparkRise: 1.5, spin: 2 }
beamPhase(age)                  'dissolve' | 'reform' | 'done'
beamScale(age)                  1 → 0 over dissolve, 0 → 1 over reform, 1 after
landingPoint(home, topY, S, rng) { x, y, z }  y = max(home.y + lift·S, topY + clearance·S), x/z ± jitter·S
sparkAlpha(age)                 1 → 0 within each half
```

No THREE, no DOM; `node --test test/beamer.test.mjs`.

## Game

- `index.html`: button in the Powers group, `,` in the key handler, `shootBall` branch
  `if (type === 'beamer') { beamPiece(); return; }` (the try is counted inside on a hit),
  `beamPiece()` (ray → `startTransit(rec)`), `updateBeamer(dt)` in `animate()` (phases, sparks,
  hop, drop), `clearTransits()` from `buildTargets()` and `reset()`; `?dev=1` `__bsBridge.stats()`
  reports `transits`.
- `ui/weapon-visibility.js` `powers` gets `'beamer'` last; `ui/strings.js` `weapon.beamer`,
  `help.tx.beamer`; `ui/help.js` a row in the *Special tools* group of both modes (desk: `,`
  literal; touch: the gesture `help.in.tapPiece`); `ui/whats-new.js` `WEAPONS_ADDED.beamer`.
- README key list, Powers line, harness list; CHANGELOG `[Unreleased] / Added`.

## Testing

- `node --test`: phases and scale at the boundaries, landing point above the object top, jitter
  within bounds, spark alpha, `WEAPON_GROUPS` drift test, whats-new, help, glossary, strings.
- `test/harness/beamer.html` (real backend, title `BEAMER PASS`/`FAIL`): a column of five
  1 × 1 × 1 boxes (mass 3) on the ground, the harness replica of the transit on the middle box:
  **hop** (at the hop the body is ≥ `lift·S − 0.1` above its start), **falls** (1.5 s after the
  drop it is below the hop point by > 0.5), **collapse** (the two boxes above the gap are ≥ 0.8
  lower after 3 s), **contacts** (after `resumeColliding` the box reports a contact again),
  **reset** (body count after clear and rebuild equals the first build).
- Screenshot gate: 1280×720 before and during a transit on the chimney (sparks and the gap in the
  wall visible); headless Chromium needs the `performance.now` slowdown init script from the
  vases plan.

## Frame-rate cost

Per transit: 48 points updated on the CPU (one `Float32Array` write), one point light, two
mesh-scale writes per frame, for 0.7 s. Negligible next to the hurricane's per-body loop.

## Consequences

- #142 (pair fit): the Beamer needs a strength class once fit data exists; it removes one piece
  per try, so it suits towers and bridges, less the flat objects (domino, tyre wall).
- Shares `index.html` regions with #144 and #145 (Powers buttons, key handler, `shootBall`,
  `animate`, reset): implement the three sequentially, each rebased on the previous.

## Out of scope

- Beaming projectiles, boards or bridge anchors; beaming several pieces per click; a hold-to-aim
  preview; a landing-point marker.
