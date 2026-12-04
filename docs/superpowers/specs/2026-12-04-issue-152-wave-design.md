# Wave tool (#152)

A new Barrel Blast tool in the **Powers** group: the **Wave** (DE: **Welle**). The player holds
the button (the longer, the higher), and on release a curved wall of water with a white crest rolls
in from the horizon, breaks over the object and runs out flat. Every piece that the water covers
gets a push in the travel direction and some buoyancy, then tumbles on as usual. A few seconds of
foam and wet-looking pieces stay behind. No fluid simulation: the wave is a moving height profile
with a shader-animated skin.

Words per `docs/glossary.md`: tool, piece, throw, tries; "Welle" / "Wave" was decided over
"Tsunami" (2026-12-04).

## Decisions (made with the user, 2026-12-04)

- **Id `wave`**, button last in the Powers group (after `gravity`), `weapon.wave` = Wave / Welle,
  key **`-`** (free: every letter is taken, `W` is Jenga pull, `,` `.` `I` are #143–#145; `-` sits
  next to `,` and `.` on QWERTY and QWERTZ; `test/help.test.mjs` lists it). `WEAPONS_ADDED.wave`
  in `ui/whats-new.js`.
- **Charge sets the height** (like a ball throw): `shootBall(dir, power)` passes the power bar
  value 0..1, height `WAVE.heightMin` 2.5 … `WAVE.heightMax` 5 base units × `TSCALE`
  (2.5–5 m on the barrels, 5–10 m on the big objects). One throw = one try, also on a ground point.
- **Direction rule:** the wave travels along `d` through the object centre (`orbit.target`,
  XZ plane). A **click on the ground** sets `d` = from the click toward the centre: the wave comes
  from the side the player clicked. A **click on a piece** (aim ray hits `barrels[]`) means
  `d` = from the centre toward the camera: the wall appears at the far horizon behind the object
  and rolls toward the viewer, so the breaking face is seen head-on and the pieces fly toward the
  camera. A ground click closer than 1.5 base units × S to the centre uses the same fallback.
- **One wave at a time:** a second throw while a wave runs is ignored (no try counted) — two
  water walls crossing look wrong; the hurricane's "several at once" rule does not apply.
- **Vases:** the wave is not in `BREAK.tools`; vases shatter only when the water throws them
  into something at ≥ `BREAK.speed` (the existing contact-speed rule).
- **Random mode: included** (one wave brings most objects down). Domino falls at once instead of
  as a chain; bridges: deck segments are pushed, hangers snap by the existing force rule.
- `buildTargets()` and `reset()` remove a running wave, its foam and the wet look.

## Motion model (`weapons/wave.js`, pure)

All lengths in base units; `index.html` passes `S = TSCALE`. `d` is a unit vector in XZ, the
**front** is the point `front = centre − d · (start − speed · age)`: it starts `WAVE.start` 16
base units behind the centre and moves at `WAVE.speed` 7 base units/s.

| age | phase | what happens |
|---|---|---|
| 0 … `tBreak` = (start + breakAt) / speed ≈ 2.4 s | roll | full height, the crest curls more as it nears the centre |
| `tBreak` … `tBreak` + `WAVE.runOut` 1.6 s | out | height factor 1 → 0, the sheet flattens and stretches, foam spreads |
| after | done | mesh, foam and sound gone; the wet look lives on its own timer |

**Water height at a point:** `u = (front − p) · d` is how far behind the front the point lies.
`waveProfile(u, height)` = 0 ahead (u < 0), rises `smoothstep` over the face (`WAVE.face` 2
units) to `height`, stays for `WAVE.body` 6 units, then sinks linearly to 0 over `WAVE.tail` 6
units. Multiplied by the phase's height factor.

**Submersion** of a body: `sub = clamp((water − p.y) / (WAVE.draft · S), 0, 1)` with
`WAVE.draft` 1 (a piece one base unit under the surface counts as fully submerged). The ground is
y = 0; a platform (barrels) just means the pieces sit 0.5 m higher.

**Force per frame** (`wavePush(p, v, mass, wave, S)`, applied with `phys.applyForce`, so it is
frame-rate independent like the gravity well): null when `sub` = 0, else

- horizontal drag toward the water speed: `F_h = mass · WAVE.drag 6 · sub · (d · speed · S · heightFactor − v_h)`
  (a body already moving with the water gets no more push: no runaway);
- buoyancy: `F_y = mass · 9.82 · WAVE.buoyancy 1.5 · sub` (lifts and tumbles; heavy bricks get
  the same acceleration as light cones — mass-proportional like the hurricane);
- the game also damps `v.y` × `WAVE.damping` 0.96 while submerged, so pieces do not pop out
  like corks.

Height: `waveHeight(power) = heightMin + power · (heightMax − heightMin)`. Barrel pyramid (S = 1):
2.5–5 m; chimney (S = 2): 5–10 m, enough to take the lower third out from under 30 m of bricks.

## Look and sound (`index.html`)

- **Wall mesh:** one `PlaneGeometry(width, 1, 48, 12)` stood upright with its base on the ground
  and its back toward the front, `MeshStandardMaterial` `#2a7fa8`, `roughness` 0.15,
  `transparent`, `opacity` 0.8, `DoubleSide`, `depthWrite` false; `onBeforeCompile` adds
  `uTime`, `uCurl`, `uHeight` and displaces `transformed`: `y · uHeight`, a forward curl at the
  top (`z += uCurl · uHeight · 0.6 · smoothstep(0.55, 1, uv.y)`, the lip rolls over the front)
  and a ripple `z += sin(uv.x · 18 + uTime · 4) · sin(uv.y · 6 + uTime · 2) · 0.05 · uHeight`.
  No custom fragment code: lighting and fog come from the standard shader. The group is placed at
  the front point and rotated to `d` every frame; `uCurl` rises 0.3 → 1 over the last 0.5 s before
  `tBreak`; after it `scale.y` follows the height factor and the mesh stretches along `d`
  (`scale.z` 1 → 3) while opacity fades. Width = 2 · max(`targetExtent.halfWidth`,
  `targetExtent.nearDepth`) + 6 · S.
- **Foam:** `WAVE.foam` 240 `Points` (white, size 0.12 · S, opacity 0.9, normal blending) in one
  `Float32Array`; `foamSpawn` puts a particle on the crest line (random across the width, at the
  lip), `foamStep` drifts it back with the water and down with a little gravity, respawns at the
  crest when it reaches the ground; after the break the spawn line is the front on the ground, so
  the foam spreads out flat.
- **Wet look (cheap, decided):** at `tBreak` `soakPieces()` collects the distinct materials of
  `barrels[].mesh` (shared materials: 10–20 per object), remembers each original `roughness` and
  sets `roughness = wetRoughness(orig, 0)` = min(orig, `WET.roughness` 0.12). `updateWet(dt)`
  lerps every material back to its original over `WET.duration` 4 s and then forgets them;
  `dryPieces()` restores at once on rebuild/reset. No material clones, no decals, no extra
  uniforms; the sun's specular highlight does the "wet" (vases are `MeshPhysicalMaterial`, the
  same property works). Shared materials mean every piece of the object glistens, which is right:
  the wave covers the whole object.
- **Sound** `playWaveRoar(tBreak, total)`: band-passed noise whose centre rises 180 → 900 Hz and
  gain 0.05 → 0.5 up to `tBreak` (the roar swells as the wall nears), a high-passed noise burst at
  `tBreak` (gain 0.6 decaying to 0.001 over 1.2 s: the break), then the roar decays to 0.001 over
  `runOut` + 1 s (the hiss of the run-out). Built like `playWind` / `playGravityDrone`.
- **Icon** (`<span class="dot ico">`, drop-shadow `#4fc3f7`): a curling wave stroke
  `M1.5 12.5c3 0 3.5-5 7-5.5 3-.5 5 1.5 5.5 4` in `#4fc3f7`, a white crest `M8.2 7c2.3-.8 4.6.3 5.3 2.3`,
  a faint base line `M1 14.5h14`. Distinct from the hurricane's spiral and the gravity well's rings
  (`test/power-icons.test.mjs` gets `'wave'` in `POWERS`).

## Game wiring

- `index.html`: button (last in Powers), `-` key, import, `shootBall` branch
  `if (type === 'wave') { spawnWave(power); shots++; updateHud(); return; }` (returns silently
  while `wave` is set), `spawnWave(power)` (direction rule, mesh, foam, roar, `wave = {...}`),
  `updateWave(dt)` in `animate()` after `updateWells` (state, forces over `phys.bodies()` with
  `mass > 0`, mesh, foam, soak at `tBreak`, removal), `updateWet(dt)`, `clearWave()` and
  `dryPieces()` from `buildTargets()` and `reset()`; `__bsBridge.stats()` reports
  `wave: wave ? wave.phase : null` and `wet: wetMaterials.size`.
- `ui/weapon-visibility.js` `powers` gets `'wave'`; `ui/strings.js` `weapon.wave`,
  `help.tx.wave`, `help.in.holdSpot`; `ui/help.js` a *Special tools* row in both modes (desk:
  `-` literal; touch: `help.in.holdSpot` gesture); `ui/whats-new.js` `WEAPONS_ADDED.wave`;
  `test/help.test.mjs` adds `'-'`; `test/power-icons.test.mjs` adds `'wave'`.
- README key list, Powers line, harness list; CHANGELOG `[Unreleased] / Added`.

## Testing

- `node --test`: `waveHeight` at 0 / 1, `waveState` phases and height factor, `waveProfile`
  ahead / face / body / tail, `submersion` clamps, `wavePush` null when dry, drag stops at the
  water speed, buoyancy scales with mass, `wetRoughness` start and end, foam spawn and respawn;
  `WEAPON_GROUPS` drift, whats-new, help, power icons, glossary, strings.
- `test/harness/wave.html` (real backend, title `WAVE PASS`/`FAIL`), the game's `updateWave`
  bodies only: **pyramid** (the barrel-support pyramid, S = 1, power 1, wave along +z: after the
  wave and 4 s of settling ≥ 80 % of the 21 barrels are down: tilted > 45° or moved > 1 m from
  home), **chimney** (the chimney-harness bricks, S = 2, power 1: top-course mean y < 50 % of
  home), **lowWave** INFO (pyramid at power 0: share down, for #142), **reset** (body count after
  clear during a wave and rebuild).
- Screenshot gate: 1280×720 on Barrels at ≈ 1.8 s (the wall with its curling crest short of the
  pyramid) and at ≈ 3 s (barrels in the water, foam, wet highlights); headless Chromium needs the
  `performance.now` slowdown init script from the vases plan.

## Frame-rate cost

Per frame while a wave runs: one pass over `phys.bodies()` with a dot product and a clamp (the
hurricane does the same for 6 s), one 48×12 mesh whose motion is in the vertex shader (zero CPU per
vertex), 240 foam points written to one `Float32Array`, ≤ 20 `roughness` writes during the wet
seconds. Target: within 1 ms of the hurricane on Chimney (514 bricks) in DevTools at 1280×720;
measured and noted in the PR body and the harness header.

## Consequences

- #142 (pair fit) measures a matrix over every tool in the random pool: whichever of #142 and
  #152 merges second adds `wave` to the runner's tool list and regenerates
  `ui/pair-fit-data.js` (expected: fits almost every object; a pair without data fits at runtime,
  so nothing breaks in between).
- Shares `index.html` regions with #145 (Powers buttons, key handler, `shootBall`, `animate`,
  reset): append after the gravity lines, never reorder.

## Out of scope

- Real fluid or shallow-water simulation, water that stays on the ground, interaction with the
  platform or bridges' water, several waves at once, a wave that follows the cursor, drowning
  sounds per piece, per-material wetness (different drying times).
