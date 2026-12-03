# Tractor beam tool (#144)

A new Barrel Blast tool in the **Powers** group: the **Tractor beam** (DE: **Traktorstrahl**). A
pale beam of light grabs the piece under the cursor and holds it at the end of the beam; move
the mouse to lift it or carry it, hold Space (or the 🪝 Pull button) to draw it toward you, let
go of the button to drop it, with whatever speed it had (a fling). Like the Harpoon and the Heavy
net it pulls with a spring force, but there is no rope and no second throw: the beam itself is the
hold.

Generic sci-fi name and an original look (a soft pale-cyan cone from the launcher point to the
piece, no franchise names). Words per `docs/glossary.md`: tool, piece, tries.

## Decisions (made with the user, 2026-12-03)

- **Id `tractor`**, button after Spyglass at the end of the Powers group (after the Beamer if
  #143 is merged first), `weapon.tractor` = Tractor beam / Traktorstrahl, key **`I`** (free; "in",
  as in pull in). `WEAPONS_ADDED.tractor` in `ui/whats-new.js`. The id is unrelated to the
  Tractor tire (`tire`, key T).
- **Powers, not Launchers:** nothing is thrown; the press is the grab, like Magneto's hold.
- **Controls (desktop):** press the left button on a piece → the beam grabs it and the try
  counts; hold and move the mouse → the piece follows the *beam end*, the point on the aim ray at
  the grab distance (move up to lift, sideways to carry); hold **Space** → the grab distance
  shortens at `TRACTOR.reelSpeed` 4 m/s down to `TRACTOR.minDist` 2.5 m (drawn toward you);
  release the button → let go. A press on nothing does nothing and counts no try. `O` / Cut
  is not involved (there is no rope to cut).
- **Controls (touch):** tap and hold a piece → grabbed; move the finger → it follows; the
  🪝 **Pull** button in the action bar (bottom left, a second finger) reels in, like the harpoon;
  lift the finger → drop. The Pull button shows while the beam holds something
  (`visibleActions({ held })` → `pull: tethered || held`); the ✂️ Cut button stays hidden.
- **Physics (`weapons/tractor.js`, per frame, `phys.applyForce`):** spring to the beam end
  `F = k·(end − p)·m + (0, g·m, 0)` with `TRACTOR.stiffness` k = 30 /s², capped at
  `TRACTOR.maxForce` 600 N; then velocity damping ×`TRACTOR.damping` 0.85 per frame (like the
  net's 0.92, tighter so the piece does not swing). **Mass limit = the force cap:** a piece above
  ≈ 60 kg cannot be lifted (600 N < m·g) and is only dragged along the ground; the beam dims in
  proportion (`strain` = needed / cap, opacity × (1 − 0.5·min(strain, 1))). Pieces only
  (`barrels[]`), never projectiles, boards or anchors.
- **Grab distance** = distance from the ray origin to the hit point, clamped to
  [`minDist`, `TRACTOR.maxDist` 40 m]; the beam end moves with the camera and the mouse.
- **Drop keeps the velocity:** on release nothing is zeroed, the piece flies on (a quick flick
  throws it). It counts as down by the usual rule once it has moved.
- **Jenga:** works in 🎯 Throw mode only (push mode takes the press); a block drawn out of the
  tower counts as pulled by the existing `isPulled` rule once it leaves its row. (#140 may reuse
  the grab for Jenga pulling; out of scope here.)
- **Vases:** the beam never shatters a vase (not in `BREAK.tools`); a vase dropped from height
  shatters by the speed rule.
- **Random mode: excluded** (`RANDOM.excludedWeapons` gets `'tractor'`): it needs the button
  held, like Magneto, so it cannot bring an object down on its own in Auto-Play; the contest's
  random pairs use the same pool.
- **One beam at a time**; a new press while holding is impossible (the button is down).
  `buildTargets()` and `reset()` release the beam first (`releaseTractor()`), like the harpoon.

## Look and sound

- Beam mesh: `CylinderGeometry(0.18, 0.05, 1, 12, 1, true)` positioned like `drawRope` (unit
  height, scaled to the length, quaternion from the launcher point to the piece centre; the wide
  end at the piece), `MeshBasicMaterial` colour `#9fe8ff`, additive, `transparent`, opacity 0.35
  with a 6 Hz pulse ±0.08, `depthWrite false`, `DoubleSide`. One `PointLight` `#9fe8ff`
  (intensity 4, range 8) at the piece. Built once, added on grab, removed on release.
- Sound: `audio/tractor-hum.js` `createTractorHum(ac, out)`: two sines (160 Hz, 240 Hz) with a
  3 Hz vibrato through a low-pass at 900 Hz, `setStrain(0..1)` raises level and detune
  (`humStrain()`), fade in/out like the Magneto hum. Started on grab, stopped on release.

## Pure module `weapons/tractor.js`

```
TRACTOR = { stiffness: 30, maxForce: 600, damping: 0.85, reelSpeed: 4, minDist: 2.5, maxDist: 40, g: 9.82 }
grabDistance(origin, hitPoint)                  clamped length
beamEnd(origin, dir, dist)                      origin + dir·dist
reelDistance(dist, dt, reeling)                 dist − reelSpeed·dt while reeling, never below minDist
tractorForce(end, pos, mass)                    { x, y, z, strain }  spring + gravity, capped at maxForce; strain = needed / maxForce
beamOpacity(strain, t)                          0.35·(1 − 0.5·min(strain, 1)) + 0.08·sin(2π·6·t)
```

`audio/tractor-hum.js`: `HUM = { baseGain, extraGain, maxDetune, attackTau, releaseTau }`,
`humStrain(strain)` → `{ gain, detune }`, `createTractorHum(ac, destination)` →
`{ setStrain(s), stop() }`. No THREE, no DOM; `node --test`.

## Game

- `index.html`: button, `i` key, `pointerdown` branch `if (ammoType === 'tractor') { grabTractor(); return; }`
  before the charging code (like Magneto), `pointerup` branch `if (tractorLink) { releaseTractor(); return; }`,
  Space / Pull set `pulling` (already shared with harpoon and net), `updateTractor(dt)` in
  `animate()` (reel, force, damping, beam, hum), `releaseTractor()` from `buildTargets()`,
  `reset()` and `cancelCharge()`; `syncActionBar()` passes `held: Boolean(tractorLink)`;
  `?dev=1` `__bsBridge.stats()` reports `held` (the index of the held piece or null).
- `ui/actions.js` `visibleActions({ tethered, armed, held })`: `pull: tethered || held`.
- `ui/weapon-visibility.js` `powers` gets `'tractor'`; `ui/strings.js` `weapon.tractor`,
  `help.tx.tractor`, `help.tx.tractorTouch`; `ui/help.js` a row in *Special tools* of both modes
  (desk: `help.in.holdPiece` gesture; touch: `help.in.holdPieceTouch`); `ui/random-mode.js`
  `excludedWeapons` + `'tractor'`; `ui/whats-new.js` `WEAPONS_ADDED.tractor`; `act.pullTitle`
  mentions the beam.
- README key list, Powers line, Pull row, harness list; CHANGELOG `[Unreleased] / Added`.

## Testing

- `node --test`: force toward the end with gravity compensation, the cap and `strain`, reel
  never below `minDist`, clamp of the grab distance, opacity bounds, hum levels, `visibleActions`
  with `held`, the random-mode exclusion, `WEAPON_GROUPS` drift, whats-new, help, glossary.
- `test/harness/tractor.html` (real backend, title `TRACTOR PASS`/`FAIL`): **lift** (a 2 kg box on
  the ground, beam end 2 m above it: after 2 s the box is within 0.3 m of the end), **carry** (the
  end moves 3 m sideways over 1 s: the box follows within 0.5 m after 1 s more), **heavy** (a
  100 kg box under the same end rises less than 0.2 m in 2 s and `strain` > 1), **drop** (after
  release the 2 kg box is back on the ground within 2 s), **reel** (`reelDistance` from 6 m
  reaches 2.5 m and stays there).
- Screenshot gate: 1280×720 with a barrel held in the air on the beam (barrels object), and the
  action bar on a 390×844 touch layout showing 🪝 Pull while holding.

## Frame-rate cost

Per frame while holding: one force, one velocity read/write, one mesh pose, one light; nothing
when not holding. Negligible.

## Consequences

- #142 (pair fit): the Tractor beam needs a strength class once fit data exists (it is excluded
  from random mode anyway, so the class matters only if that changes).
- #140 (Jenga pulling) can reuse `grabTractor` / `tractorForce`.
- Shares `index.html` regions with #143 and #145 (Powers buttons, key handler, pointer handlers,
  `animate`, reset): implement the three sequentially.

## Out of scope

- Grabbing projectiles, boards or anchors; holding several pieces; rotating the held piece;
  a grab preview before the press; a second beam.
