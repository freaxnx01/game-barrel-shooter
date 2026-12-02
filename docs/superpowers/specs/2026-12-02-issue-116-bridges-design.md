# Bridges: Tower Bridge and Golden Gate (#116)

Two new Barrel Blast targets in a new **Bridges** group (after Frames): a stone **Tower Bridge**
built from blocks that crumbles, and a red **Golden Gate** whose deck hangs on breakable cables.
Silhouettes are recognisable; the geometry is original (no copied assets).

## Decisions (made with the user, 2026-12-02)

- Two targets, one new group `Bridges` with buttons "Tower Bridge" and "Golden Gate".
- Tower Bridge: two stone towers with pointed turrets, the high walkway between the tower
  tops, the road deck between the towers as two bascule leaves (down), short side spans out to
  abutments. Stone blocks, so it crumbles like the other stone targets.
- Golden Gate: two tall "international orange" towers (two legs with cross beams each), a long
  deck on short piers, main cables over the tower tops with vertical hangers to the deck. The
  cables snap; the deck can really collapse.
- Both bridges run across the scene (along x) and face the camera.

## Units

Layout modules use **base units**; `index.html` scales by **TSCALE 2** (world = ×2). Masses are
in world kg, as `addTargetBody` takes them.

## Tower Bridge

Revised 2026-12-02 after the first build: the towers are about 1.5× taller and slimmer (footprint
1.2 → 0.9, stone top 4.3 → 6.1, walkway 1.5 → 3.2 above the road), closer to the real bridge.

```
side view (x →, y ↑; base units)                      top view (x →, z ↓)

        ▲ roof (spike to 6.8)                       ┌────┐              ┌────┐
       ▲│▲ turrets (spikes to 6.7)                  │twr │══════════════│twr │ walkway z −0.3
       ║ ║  y 5.2..6.1                              │0.9²│     deck     │0.9²│
     ──┤cap├──────┤cap├──  y 5.0..5.2               │    │══════════════│    │ walkway z +0.3
     ══│   │══════│   │══  walkways y 4.5..5.0      └────┘              └────┘
       │ c6│      │ c6│                        x: −2.65 −1.75       1.75 2.65
       │ c5│      │ c5│  4 tall courses 0.8,
       │ c4│      │ c4│  split front/back
       │ c3│      │ c3│  y 1.3..4.5
 ┌──┬─┼═══╪══════╪═══┼─┬──┐  road y 1.0..1.3: side deck · leaf · leaf · side deck
 │ab│p│ c1│      │ c1│p│ab│  p = side pier, ab = abutment
 │  │ │ c0│      │ c0│ │  │
 ─────────────────────────── ground y 0
 x: −5.0 −2.85 −2.2  0  2.2 2.85 5.0
```

| part | base size (x × y × z) | position | count |
|---|---|---|---|
| shaft course c0, c1 | two blocks per course, alternating bond: c0 0.9 × 0.5 × 0.45 side by side along z, c1 0.45 × 0.5 × 0.9 side by side along x | tower centres x = ±2.2, footprint 0.9 × 0.9 (x ±0.45, z ±0.45), y 0..1.0 | 2 × 2 × 2 = 8 |
| shaft courses c3–c6 | two blocks per course, 0.9 × 0.8 × 0.45, all split front/back (a frontal hit shoves the whole course, so the slim tower topples) | y 1.3..4.5 | 4 × 2 × 2 = 16 |
| deck course c2 | **leaf** 2.4 × 0.3 × 0.9 from x = 0 to 0.2 past the tower centre (`leafReach`); **outer block** 0.25 × 0.3 × 0.9 fills the rest of the footprint | y 1.0..1.3 | 2 + 2 |
| walkway level | **middle block** 0.9 × 0.5 × 0.36 per tower at z 0; two **walkways** 5.3 × 0.5 × 0.24 at z = ±0.3 (inside the footprint) running through both towers, ends flush with the outer tower faces (x ±2.65) | y 4.5..5.0 | 2 + 2 |
| cap | 1.1 × 0.2 × 1.1 cornice, rests on middle block and walkways | y 5.0..5.2 | 2 |
| turrets | 0.24 × 0.9 × 0.24 box at the four cap corners (tower x ±0.33, z ±0.33) with a 0.6 pyramid spike (visual only) | y 5.2..6.1 | 8 |
| roof | 0.36 × 0.6 × 0.36 box in the cap centre with a 1.0 pyramid spike (visual only) | y 5.2..5.8 | 2 |
| side pier | 0.3 × 1.0 × 0.9 at x = ±2.85, 0.05 clear of the tower face | y 0..1.0 | 2 |
| side deck | 1.95 × 0.3 × 0.9 from the tower face (x ±2.65) to x ±4.6, on side pier and abutment | y 1.0..1.3 | 2 |
| abutment | 0.8 × 1.0 × 0.9 at x = ±4.6 | y 0..1.0 | 2 |

- **50 bodies** (first build 46; tyre wall: 72, domino: 58). World footprint 10 × 0.9 base = 20 × 1.8 m,
  12.2 m tall to the turret tops (13.6 m with the spikes).
- Neighbouring faces that touch get the usual 0.001 clearance (`CLR` in `targets/apk-layouts.js`).
- **The bascules are real counterweighted leaves.** A leaf's centre of mass (x = 1.2) lies 0.55
  outside its support (the inner tower face at x 1.75; the leaf end rests on x 1.75..2.4); the
  tower above it holds it down with 2.2× the tipping torque (`towerBridge_LeafCounterweightHoldsIt`).
  Topple the tower and the leaf often tips with it (harness row `leaf`).
- Materials: masonry contact material (`'masonry'`, friction 0.35 between blocks), impact sound
  `'stone'`, masses `massFor(box) * MASONRY_MASS_SCALE` like every stone target. Stone colour
  light Portland stone (`#cfc5b2`, `#c3b9a5`, `#d8cfbd` cycled), leaves blue steel (`#3f5f80`),
  walkways a lighter blue (`#5b86b0`) so they read against the dusk sky, cap and spikes slate (`#6c7076`).
- Camera `{ r: 20, ty: 3.0, tz: -6 }`, label "Pieces down", mode id `towerbridge`.

## Golden Gate

```
side view (x →, y ↑; base units)

 anchor      saddle y 5.2                              saddle      anchor
   •─────────╗ ╔═══╗                               ╔═══╗ ╔─────────•  main cable (visual)
    `─.      ║ ║   ║ `-._                     _.-´ ║   ║ ║      .-´   side spans straight,
       `─.   ║ ║   ║     `--.___       ___.--´     ║   ║ ║   .-´      main span parabola,
          `─.║ ║   ║  |   |   |`-----´|   |   |    ║   ║ ║.-´         lowest point y 2.3 at x 0
             ║ ║   ║  |   |   |   |   |   |   |    ║   ║ ║            | = hanger (rope joint)
  ═══╤═══╤═══╬═╬═══╬══╤═══╤═══╤═══╤═══╤═══╤═══╤════╬═══╬═╬═══╤═══╤═══ deck y 1.4..1.52, 10 segments
  ▐  │   │   ║ ║   ║  │   │   │   │   │   │   │    ║   ║ ║   │   │  ▌ piers 0.3 × 1.4 at every joint
 ─────────────────────────────────────────────────────────────────────── ground y 0
 x: −7.0   −5.2  −3.9 −3.25 −2.6 −1.3   0   1.3  2.6 3.25 3.9  5.2   7.0

top view (x →, z ↓)
      leg ■                 ■ leg     z −0.9      legs 0.5 × 0.5 at (±3.25, ±0.9), 4 storeys of
 ▐════╪═══╪═════════════════╪═══╪════▌ deck       1.0 leg block + 0.3 cross beam (2.3 along z)
      leg ■                 ■ leg     z +0.9      deck 1.2 wide (z ±0.6) passes between the legs
```

| part | base size (x × y × z) | position | count | mass (kg) |
|---|---|---|---|---|
| leg block | 0.5 × 1.0 × 0.5 | towers x = ±3.25, legs z = ±0.9, storey s: y 1.3·s .. 1.3·s + 1.0 | 2 × 2 × 4 = 16 | 20 |
| cross beam | 0.5 × 0.3 × 2.3 (covers the outer leg faces) | on the two leg blocks of a storey, y 1.3·s + 1.0 .. 1.3·(s+1); the top beam (y 4.9..5.2) is the **saddle** | 2 × 4 = 8 | 20 |
| deck segment | 1.3 × 0.12 × 1.2 | centres x = ±0.65, ±1.95, ±3.25, ±4.55, ±5.85; y 1.40..1.52 | 10 | 30 |
| pier | 0.3 × 1.4 × 1.2 | x = 0, ±1.3, ±2.6, ±3.9, ±5.2, ±6.5 (every deck joint; each segment rests on two) | 11 | 40 |
| anchor | 0.5 × 0.8 × 2.3, **static** (mass 0, not in `barrels`) | x = ±7.0, cable ends on top at (±7.0, 0.8, ±0.9) | 2 | – |

- **45 dynamic bodies** + 2 static anchors; **20 rope joints**. World footprint 14.5 × 2.3 base =
  29 × 4.6 m, 10.4 m tall.
- The lowest cross beam (y 1.0..1.3) passes under the deck (bottom 1.40); the deck passes between
  the legs (deck z ±0.6, legs z 0.65..1.15). The pier at x ±3.9 and ±2.6 clears the beam (x 3.0..3.5).
- Masses are set per part in the layout (world kg, steel): light enough that a cannonball
  (9 kg, 30–45 m/s) knocks a leg block out or a deck segment off its piers. Contact material
  `'masonry'` (no new material; friction 0.35 steel-on-steel is close enough), impact sound
  `'metal'`. Colour international orange `#c0442a` for towers, deck and piers; cables and
  hangers `#7a3a2a`; anchors concrete `#9a948a`.
- Camera `{ r: 26, ty: 2.6, tz: -6 }`, label "Pieces down", mode id `goldengate`.

### Cables and hangers (the physics)

Evidence from `physics/backend-crashcat.js` and crashcat 0.0.5 (`esm.sh/crashcat@0.0.5/es2022/crashcat.mjs`):

- The backend already wraps `cc.distanceConstraint.create` (`addDistanceJoint`, world-space
  points, `minDistance === maxDistance`) and `cc.fixedConstraint` (harpoon, stuck charges) and
  removes them with `removeJoint`.
- crashcat's `distanceConstraint` exports `create, get, getTotalLambda, remove, setDistance`.
  With `minDistance < distance < maxDistance` the constraint is inactive and its lambda is reset to
  0; at `distance >= maxDistance` it only pulls (lambda range `[-∞, 0]`) — **rope semantics are
  native**. `getTotalLambda(raw)` returns the accumulated impulse of the last substep (Jolt's
  `GetTotalLambdaPosition`), so tension force ≈ `|lambda| / FIXED` with `FIXED = 1/240`.
- `springSettings { mode: cc.SpringMode.FREQUENCY_AND_DAMPING, frequencyOrStiffness, damping }`
  soften the limit, which spreads a catch over several substeps instead of one spike.
- Nothing in crashcat breaks a constraint by itself; breaking is a game rule: read the force
  every frame, remove the joint above a threshold.

Design:

- **Hangers are real breakable rope joints.** Each deck segment gets two: from its top edge at
  (x, 1.52, ±0.6) to the saddle (top beam) of the **nearer** tower at (±3.25, 5.2, ±0.9), rest
  length = that distance, `minDistance 0` (slack when the deck sits on its piers, so at rest they
  carry nothing), spring 4 Hz / damping 0.5. New backend methods
  `addRopeJoint(a, b, pointA, pointB, maxLength, spring)` and `jointForce(joint)` (N).
  A hanger **snaps** when `jointForce > GG.hanger.snapForce` (start 2500 N; a hanging segment
  loads a rope with ≈ 150 N, a cannonball hit catches 30 kg at ≈ 8 m/s within a 4 Hz spring
  period → ≈ 3800 N). A snapped hanger is removed from the world and its mesh hidden.
- **Main cables are visual**, drawn each frame through live body points: anchor top → saddle →
  saddle → anchor top, straight on the side spans, a parabola with dip 2.9 base (5.2 − 2.3) on
  the main span. Rendered as one `InstancedMesh` of unit cylinders (the net cloth pattern,
  `netSegGeo`), 4 + 12 + 4 pieces per cable. The visual hanger runs vertically from the deck edge
  to the cable point above it. When a tower falls the saddle moves and the cable follows it.
- **A cable span snaps** when its end-to-end distance exceeds the rest length by more than 15 %
  (`GG.cable.stretch`): its pieces are hidden and the hangers whose deck segment lies in that span
  are removed. So a tower that comes down takes the deck of both adjacent spans with it.
- The deck collapses in three ways, all tested: a shot shoves a segment off its piers and the
  catch snaps its hangers (falls); a pier is knocked out gently, the segment hangs on its hangers
  and swings; a tower falls, its saddle drags on the ropes (a yank or a snap) and the cable spans
  at that tower snap. Whether a toppling tower also drops deck segments depends on which way it
  falls, so the harness reports that count as information, not as a requirement.

Rejected: cables as chains of rigid bodies (2 × 18 segments + 38 ball joints, +36 bodies on
top of 45, soft chains in a Jolt-style solver with 20 kg links under 30 kg segments; too heavy for
phones); a main span without piers hung on V-ropes to both towers (the user asked for piers, and
a V-hung segment next to a tower is barely restrained); cables as fixed static bodies (then the
towers could not fall).

## Game

- Group `Bridges` after Frames in `#target` with buttons `towerbridge` "Tower Bridge" and
  `goldengate` "Golden Gate". Random mode (#115) picks them up from the buttons.
- `buildTargets()` label: `'Pieces down'` for both (`isBridgeMode(targetMode)`).
- `updateBridges()` runs every frame for Golden Gate: snaps hangers over the force threshold,
  snaps stretched spans, redraws cables and hangers. `clearTargets()` removes bridge joints and
  meshes first, like `detachHarpoon()`.
- i18n (#113): if a strings table / `i18n.js` exists on `main` when this is implemented, add
  en/de for the group ("Bridges"/"Brücken"), both buttons ("Tower Bridge"/"Tower Bridge",
  "Golden Gate"/"Golden Gate") and the label ("Pieces down"/"Teile unten"); otherwise plain
  English like the other buttons.

## Testing

- `node --test test/bridges.test.mjs`: Tower Bridge 50 boxes, tall slim towers (top ≥ 6.0, footprint ≤ 1.0, walkway ≥ 3.0 above the road), no overlaps, everything supported
  (`unsupported()` from `test/layout-geometry.mjs`), mirror-symmetric in x, leaf counterweight
  torque > tipping torque, walkways span both towers, parts tagged. Golden Gate 45 boxes + 2
  anchors, no overlaps, supported, symmetric, deck between the legs and under the saddle, 20
  hangers with upper ends on the saddle tops and rest length = distance, nearer tower, cable
  points (anchor/saddle/parabola) and `hangerSnaps`, `cableSnapped`, `spanOf` rules.
- `test/harness/contract.js`: `ropeJointSlackThenHolds` (slack rope reports 0 N; a hanging
  1 kg body reports ≈ 9.8 N and hangs at the rope length).
- `test/harness/towerbridge.html` (`TOWERBRIDGE PASS`/`FAIL`): **stable** (all woken, 10 s, max
  displacement < 0.02 world); **tower-hit** (10 cannonballs, 9 kg at 30 and 45 m/s,
  aim x −0.2..0.2 around the left tower at the course under the walkway: ≥ 8 pieces down within
  10 s in at least 7 of them); **low-hit** (INFO: one 30 m/s shot at the second course above the
  road); **leaf** (INFO: in how many shots does the left leaf tip?).
- `test/harness/goldengate.html` (`GOLDENGATE PASS`/`FAIL`): **stable** (10 s, < 0.02, no hanger
  snapped); **hang** (pier at x 1.3 removed: the two segments on it stay above 2.0 world, no
  snap); **snap** (cannonball 9 kg, 30 m/s, downward into the segment at x −0.65: ≥ 1 hanger
  snaps and the segment lands below 0.5 world within 10 s); **tower** (cannonball into the left
  tower's storey-1 leg: the saddle drops > 2 world and both cable spans at that tower snap
  within 15 s; INFO: how many deck segments end below 2.0 world).
- Harness note: projectiles in the game are culled after 12 s of real time; the harnesses step
  the backend directly, but any shot test through the full page needs the init script
  `{const o=performance.now.bind(performance);performance.now=()=>o()/8;}`.
- Visual check before merge (screenshot gate): each bridge at 1280×720 and 390×844, and one
  shot each (Tower Bridge tower hit, Golden Gate deck hit with a snapped hanger visible).

## Docs

- README: Switch-target row (new *Bridges:* group), Targets paragraph, two harness lines.
  CHANGELOG `[Unreleased] / Added`, one line per bridge.

## Out of scope

- Opening bascules, traffic, water, lights, cables as rigid bodies, a new contact material,
  mobile-specific changes.
