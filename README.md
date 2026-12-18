# Barrel Blast 🛢️💥

A browser-based **3D physics game**. Aim with the mouse and throw tools at
objects that fall over — from a barrel pyramid and a house of cards to stone fortresses,
matchstick towers, and bowling pins — with realistic rigid-body physics, structural-collapse
simulation, synthesized sound effects, and a score counter.

**▶️ Play it: https://github.freaxnx01.ch/game-barrel-shooter/**

## Demo

https://github.com/user-attachments/assets/2247cfbd-09b6-453b-85c5-6ce47a650d7b

## How to Play

Press `?` or `F1` (or click the ? button in the top bar) for a panel with all controls, grouped by topic.

| Action | Control |
| --- | --- |
| **Aim** | Move the mouse — the tool flies toward the cursor |
| **Throw** | Hold left mouse button to charge power, release to throw |
| **Orbit camera** | Right-click + drag, arrow keys, or the pad bottom-right (hold to keep turning); scroll wheel (about 10 % of the distance per notch, so it is quick far out) or the pad's `+`/`−` to zoom. On a Chromebook touchpad, Alt + press and drag works as right-drag |
| **Switch tool** | The 💥 button top-left opens the tool list (🎯 for objects), or keys `1`–`9`, `0`, plus `S` (soccerball), `P` (paintball; `P` again cycles the colour; picking Paintball in the list keeps it open for the colour swatches, and the dot next to 💥 shows the colour and cycles it), `L` (lightning), `U` (hurricane), `M` (magneto), `G` (firecracker), `H` (hammer), `T` (tractor tire), `F` (American football), `B` (remote charge), `Y` (cutting charge), `Z` (timed charge), `N` (heavy net), `,` (beamer), `I` (tractor beam), `.` (gravity well), `-` (wave) · ⚙ (top left, next to 💥) opens the settings: tick or untick any tool, a whole group, to show or hide it in the list; a hidden tool's key does nothing, at least one tool always stays, and the choice is remembered in the browser |
| **Switch object** | Grouped buttons top-right — *Stacks:* Barrels / Wooden Barrels / Barrel Wall / Cards / Bowling / Cones / Tyre Wall / Crate Wall / Domino / Vases · *Stone:* Fortress / Colosseum / Pyramid / Gate / Tower Gate / Arch Gate / Double Gate / Castle Gate / Small Castle Gate · *Towers:* Cylinder / Octagon / Pole Tower / Brick Box / Brick Tower / Jenga / Chimney / Demolition Tower / Demolition Block · *Frames:* Spiral Stair / Spiral Tower / Frame Tower / Frame Block / Frame High-rise / Frame Hall / Crosses / Eiffel · *Bridges:* Tower Bridge / Golden Gate · a gold NEW badge marks an object or tool added in the last 30 days until you pick it, and a dot on 🎯 / 💥 says a new one is waiting (hidden tools do not count) |
| **Random mode** | The 🎲 button in the top bar opens a small menu: *Both random* (a random object and a random tool), *Random tool* (the current object stays), *Random object* (the current tool stays) or *Off*. *New objects only* limits the random objects to those added in the last 30 days. When 90 % of the pieces are down (Jenga: when the tower falls or every block is pulled) and everything has come to rest, "Down!" shows and the next pair comes; the random side never comes twice in a row. Paintball, Magneto, Harpoon, Heavy net and Tractor beam are left out. Only pairs that fit come up: the tool must bring the object to 90 % down in at most 10 tries on average, measured for every pair with the real physics (`test/harness/pair-fit-run.py`, aimed at the middle, full power); a pair is drawn outside that only when nothing else fits (e.g. every fitting tool hidden in ⚙). The contest's Random rounds follow the same rule, and every contest template pair fits. Picking the random side yourself ends the mode, picking the fixed side changes what stays; *Next pair* in the menu (or choosing a variant again) skips a pair, also while it waits for the rest. Works with Auto-Play |
| **Contest** | 🏆 in the top bar: two players get the same object and tool, 5–10 pairs (a template or Random). Scoring: fewest tries (time breaks ties) or against the clock; a pair ends at 90 % down (once everything has come to rest), 15 tries or 2 minutes. *Same device:* players take turns, each in their half of the screen *Online:* 🏆 → Online → Create a contest gives a room code (BBL-1234) to type on the other device, or an invite link that opens it there; "Connect without server" swaps codes by hand. Your half is left (top on a phone); the other half shows the other player's screen live (about 3 frames a second) with their tries, pieces down and time. |
| **Online Jenga** | In the online contest lobby the host picks 🧱 Jenga instead of 🏆 Contest: both see the same tower full screen, take turns taking one block out (push or pull, 60 s per turn), the turn passes once the tower is still again, and whoever makes it fall or runs out of time loses. |
| **Earthquake** | Hold `Shift` or the 🌋 Quake button bottom right to shake the ground; `Shift` starts it after about 0.2 s held alone, so typing `?` (`Shift` + `/`) does not shake |
| **Pull / Cut** | Hold Space or the 🪝 Pull button to reel a harpoon or net in; `O` or the ✂️ Cut button lets it go. The buttons sit bottom right and show only while a harpoon or net holds something · with the tractor beam, Space / Pull draws the held piece toward you |
| **Detonate** | `K` or the 💥 Boom button (bottom right, shown while remote and cutting charges are placed, with their count) blows up all placed remote and cutting charges. The small ▸ next to it opens buttons `1`..`6` that blow up just that charge; each placed charge shows its number floating above it |
| **Jenga: push or pull a block** | On the Jenga object, hold the left mouse button on a block: it slides slowly out along its length, away from where you pressed; with 👈 Pull (button under 🎯 Throw, or key W) it slides toward you instead; let go to stop. Blocks under the whole tower (the bottom layer) stick. The 🎯 Throw button under Auto-Play switches to the normal tools and back (✋ Push / ✋ Pull) |
| **Reset** | `R` key or the Reset button |
| **Record a video** | `§` key (`` ` `` on a US keyboard) or the ⏺ button in the top bar; press again to stop and save an `.mp4` (or `.webm`) with the game sound. Stops by itself after 10 minutes; pauses while the tab is hidden |
| **Help** | The ? button in the top bar, the `?` key or `F1` opens the controls panel; `Escape`, ✕ or a click outside closes it. A short "Click to throw · ? Controls" line in the top left fades out after a few seconds |

The 🎯 and 💥 buttons top-left open the object and tool lists as a sheet on every screen size; pick an entry, click outside, or press `Escape` to close it.

### On a phone or tablet

On small or touch screens (`max-width: 900px` or a coarse pointer) the game switches to
a mobile mode; the desktop layout is unchanged.

| Action | Touch control |
| --- | --- |
| **Aim / throw** | Tap and hold on the scene to charge, let go to throw |
| **Orbit / zoom** | Drag with two fingers to orbit, pinch to zoom (a second finger cancels a charge without throwing); the smaller pad bottom-right still works |
| **Switch tool / object** | The 💥 and 🎯 buttons at the top open the list as a sheet; tap an entry to pick it, tap outside to close |
| **Random mode** | Tap 🎲 in the top bar; tap it again to stop |
| **Contest** | 🏆 in the top bar; on one phone the halves are top and bottom, pass the phone when it says so |
| **Earthquake** | Hold the 🌋 Quake button bottom-left |
| **Harpoon / net pull** | Hold the 🪝 Pull button, or tap ✂️ Cut to let the catch go; both show while a harpoon or net holds something; while the tractor beam holds a piece, 🪝 Pull draws it in |
| **Detonate** | Tap the 💥 Boom button bottom-left (shown while remote and cutting charges are placed, with their count) to blow up all of them; tap the ▸ next to it, then a number `1`..`6`, to blow up just that charge |
| **Jenga: push or pull a block** | Tap and hold a block; a second finger cancels the push. The 👉 Push / 👈 Pull button in the top bar switches the direction, the 🎯 Throw button switches to the tools |
| **Record a video** | Tap the ⏺ button in the top bar (it turns red and shows the time); tap again to save the video. On an iPhone or iPad the file is an `.mp4` and goes to Files or the share sheet |
| **Help** | The ? button in the top bar opens the controls panel (the same groups as on the desktop, with the touch gestures); it also holds ⟳ Reload |

In portrait the camera starts far enough back for wide objects (Fortress, Colosseum, Pyramid, …) to fit
the screen, and turning the phone re-fits the view.

"Add to Home Screen" installs it as a fullscreen app (`manifest.webmanifest`, icons in `icons/`, including a
maskable one for Android launchers). iOS Safari has no install button, so on an iPhone or iPad in the browser
a dismissible tip below the top bar shows the route, **Share ⬆ → Add to Home Screen**, and the `?` panel repeats it
(`pwa/iosinstall.js`). It never shows in the installed app or on other devices.

**Language:** English or German. The game follows the browser language; the EN/DE button in the footer switches it, and the choice is shared with the other freax games. All UI strings live in `ui/strings.js` (one line per string, English and German).

## Physics engine

Physics runs on [crashcat](https://github.com/isaac-mason/crashcat), a Jolt-style
rigid-body engine built for stable stacking, loaded from
`https://esm.sh/crashcat@0.0.5`. Structures spawn asleep and stand still until
hit. The original engine, cannon-es, was compared against it during
[#9](https://github.com/freaxnx01/game-barrel-shooter/issues/9) and removed in
[#20](https://github.com/freaxnx01/game-barrel-shooter/issues/20).

Tests: `node --test test/*.test.mjs` runs the pure-module tests (no
`package.json`; `node --test test/` does not work on Node 24). The physics
backend contract runs in the browser: serve the repo and open
`test/harness/physics-contract.html` (title becomes `CONTRACT PASS`/`FAIL`).
`test/harness/barrel-support.html` checks that barrels which lose their support topple (title `SUPPORT PASS`/`FAIL`).
`test/harness/catapult.html` checks that the catapult rock, launched by the solver at power 0, 0.5 and 1, lands within half a metre (× scale) of the aim point (title `CATAPULT PASS`/`FAIL`).
`test/harness/stone.html` checks that the dry-stone objects (Fortress, Pyramid) stand still for 10 s with every block woken (title `STONE PASS`/`FAIL`).
`test/harness/jenga.html` checks the Jenga push and pull: the tower stands, single blocks slide out (also pulled toward the viewer), the
bottom layer sticks and pushing out a whole layer ends the round (title `JENGA PASS`/`FAIL`).
`test/harness/magneto-hum.html` renders the Magneto hum with an OfflineAudioContext and checks it is
audible, does not clip, rises with held pieces and fades out within 0.2 s (title `HUM PASS`/`FAIL`).
`test/harness/football-flight.html` checks the American football: nose along the flight path, spin,
irregular bounces, mass and barrels per hit (title `FOOTBALL PASS`/`FAIL`).
`test/harness/chimney.html` checks the brick chimney: it stands still, one dynamite charge at the foot brings it down and a light ball does not (title `CHIMNEY PASS`/`FAIL`).
`test/harness/cones.html` checks the traffic cones: a cone or a tower of nested cones rests where it was placed, the layout stands still, a slingshot stone tips a single cone and a tennis ball a tower (title `CONES PASS`/`FAIL`).
`test/harness/tyres.html` checks the tyre wall: it settles by about a centimetre and then rests without creeping, a basketball into the top of a stack knocks tyres off, and a firecracker dropped into a stack falls through the open tyres to the ground (title `TYRES PASS`/`FAIL`).
`test/harness/barrelwall.html` checks the barrel wall: it settles by a few millimetres when woken and then rests, a basketball into the middle knocks drums off, an iron ball high on an end column brings that column down, and it records the physics step cost of the collapse (title `BARRELWALL PASS`/`FAIL`).
`test/harness/cratewall.html` checks the crate wall: it stands still when woken and does not creep, a basketball into the middle knocks the crates above out, and a ground-row crate can be pushed off its spot (title `CRATEWALL PASS`/`FAIL`).
`test/harness/domino.html` checks the domino snake: it stands still when woken, one push on the first tile topples all 58, and a missing tile stops the chain there (title `DOMINO PASS`/`FAIL`).
`test/harness/vases.html` checks the vases: the pyramid stands still when woken, a vase tipped over on its board falls, one dropped from the top row shatters, a Spyglass hit shatters at once, never more than 30 shards live, and a reset leaves no body behind; INFO rows record the contact speeds of a tip-over and of drops from each row height (title `VASES PASS`/`FAIL`).
`test/harness/demolition.html` checks the demolition tower and the demolition block: each stands still, charges on all ground-floor columns pancake it into its footprint (remote and cutting charge), one charge does not (title `DEMOLITION PASS`/`FAIL`).
`test/harness/towerbridge.html` checks the Tower Bridge: it stands with its counterweighted bascules, and iron balls into a tower topple it (title `TOWERBRIDGE PASS`/`FAIL`).
`test/harness/goldengate.html` checks the Golden Gate: it stands with slack hangers, a segment that loses a pier hangs on them, an iron ball into the deck snaps them and drops it, a toppled tower snaps its cable spans, also for throws from the game camera (title `GOLDENGATE PASS`/`FAIL`).
`test/harness/beamer.html` checks the Beamer: the beamed box hops above its column, falls again, the boxes above it collapse, contacts return after the transit and a reset leaves no body behind (title `BEAMER PASS`/`FAIL`).
`test/harness/tractor.html` checks the tractor beam: a light box floats to the beam end, follows it sideways, a 100 kg box is only dragged, the box falls when let go and the reel stops at the minimum distance (title `TRACTOR PASS`/`FAIL`).
`test/harness/gravity-well.html` checks the gravity well: boxes on a ring are drawn into the air around the centre, fall back when it ends, and a box out of reach stays put (title `GRAVITY PASS`/`FAIL`).
`test/harness/wave.html` checks the wave: a full-height wave knocks at least 17 of the 21 barrels of the pyramid down and brings the chimney down, and a reset leaves no body behind (title `WAVE PASS`/`FAIL`).

## Game Content

**Tools (grouped in the bottom-left picker):**
- *Balls* — basketball, soccerball, tennis ball, bowling ball, iron ball, American football (a light 0.4 kg spiral pass that flies nose-first and hops off unpredictably when it lands; it tips single barrels rather than clearing the pyramid)
- *Blasting* — bomb (explodes on contact), firecracker (timed fuse), paintball (flies straight to the crosshair and colours the piece it hits without moving it; pick a colour or 🎲 random), remote charge (flies straight to the crosshair and lies still until you press K / Boom; up to 6), cutting charge (like the remote charge, numbered, detonated with K / Boom, but a 1.2 m blast with no upward kick that shoves the piece it sits on sideways, for a controlled demolition; shares the 6-charge limit), timed charge (flies straight to the crosshair, explodes 4 s after the throw, LED blinks faster)
- *Heavyweights* — wrecking ball (swings on a chain), hammer (tumbles end-over-end), javelin (flies point-first), tractor tire (rolls into the object, slows, and tips over)
- *Launchers* — catapult (lobs a rock that lands where you aim; the power sets how high it flies), slingshot (fast pellet), mini jet (flies nose-first), spyglass (key Q: a round lens at the cursor shows the object 5× magnified with a reticle; the tracer starts low-right in view and flies dead straight to its centre, with a small spark where it hits), heavy net (a 4 m rope net that drapes over what it catches like cloth, up to 14 pieces, hold Space / Pull to drag them in, O / Cut to let go)
- *Powers* — lightning (strikes the aim point), hurricane (wandering tornado funnel that lifts debris), magneto (hold left mouse to gather pieces toward the cursor), beamer (key `,`: the clicked piece dissolves into sparks, re-forms a few metres above the object and falls; beam a piece out of the middle of a tower or bridge and the rest comes down), tractor beam (key `I`: hold the left button on a piece to lift or carry it on a beam of light, Space draws it in, let go to drop it; pieces over about 60 kg are only dragged), gravity well (key `.`: a violet vortex above the aim point draws every piece within reach together for 3.5 s, lifts them into a clump and drops them when it fades), wave (key `-`: hold to charge the height, release and a wall of water rolls in from the side you clicked, or from the far horizon when you click a piece, breaks over the object and sweeps the pieces away; foam and wet pieces stay for a few seconds)

**Objects:** barrel pyramid on a platform; a barrel wall of seven tall columns of short steel drums, every other level with a yellow-and-black hazard band, that wobble over column by column; 6-level house of cards; stone fortress and ruined
colosseum; step pyramid; tower gate; gate wall; spiral staircase; pole tower; octagon tower;
stacked crosses; Eiffel-style matchstick truss; bowling pins; traffic cones (single and in nested
towers); a race-track tyre wall of blue and yellow car tyres with a coarse tread, open in the middle so a firecracker drops into a stack; a wall of 36 wooden crates in six columns, six high, with plank faces and diagonal braces in three wood tints, that knock hollow when they tumble; a rainbow snake of 58 giant dominoes that topple in a chain reaction from one hit on the first tile; a pyramid of ten large porcelain vases (blue-and-white, turquoise and terracotta) on wooden boards that clink when they knock together; a vase that falls hard, or is hit by the Spyglass, the Laser, the Lightning or the Disruptor, shatters into shards with a clink, a gentle tip-over leaves it whole; cylindrical brick tower; arch, double
and castle gates; hollow brick box and brick tower; four post-and-beam frame buildings; spiral
tower; Jenga tower of 18 crosswise layers of 3 wooden blocks, where you push blocks out
instead of throwing (the HUD counts blocks pulled; the round ends when the tower falls);
tall brick industrial chimney, tapering to a soot-blackened top, that tips over and breaks apart
when hit at the foot; a six-storey demolition tower of concrete slabs on slim columns that
pancakes into its own footprint, its columns bursting into rubble and dust, when charges take out
all four ground-floor columns at once; and a demolition block of the same height, six bays wide
(three across, two deep, twelve columns per storey), that comes down the same way when all
twelve ground-floor columns go (up to 12 remote charges on this object, 6 elsewhere); and a Tower
Bridge of light stone blocks with two tall, slim towers and pointed turrets, the high walkway
between the tower tops, two bascule leaves held down only by the tower weight on their ends, and
short side spans out to the abutments: an iron ball into a tower topples it, often taking its leaf
into the river; and a Golden Gate in international orange, seen a little from the side: two
four-storey towers of two legs and cross beams, a deep truss deck on short piers between the legs,
and the main cables from the anchor blocks over the tower tops with vertical hangers down to the
deck. The hangers really carry the deck and snap when overloaded: knock a pier out and the deck
hangs on them, hit the side of the deck and a segment tears loose and falls, topple a tower and its
cable spans snap and drop their hangers.

**Feedback:** score HUD (pieces knocked down / total), tries counter, and synthesized
Web Audio sounds (launch whoosh, metal clank, bounce thud, explosion boom, thunder, wind), plus title music
(⚙ settings: Music on/off and Volume).

## Tech Stack

- Single self-contained `index.html` — no build step, no server-side code. Pure static HTML + ES modules.
- [`three@0.160.0`](https://threejs.org/) for 3D rendering (jsDelivr, via an import map) and [`crashcat@0.0.5`](https://github.com/isaac-mason/crashcat) for physics (esm.sh) — internet connection required at runtime.
- All textures (oil-drum paint, basketball seams) are generated at runtime on a canvas — no image assets.
- All sound effects are synthesized with the Web Audio API. The only audio asset is the title music, `music/barrel-blast-titel.mp3`.

## Technical Notes

- Physics runs at a fixed **240 Hz** substep to stop fast projectiles from tunneling through thin bodies.
- Structures spawn asleep and stay put until something hits them; a moving body wakes whatever sleeps next to it, so pieces whose support is knocked away fall instead of hanging in mid-air.
- Block-built stone buildings use a lighter, lower-friction `masonry` material, and explosions are tuned for crashcat's stiff stacking, so tools can break walls whose blocks are pinned by the weight above them (#22).
- Knock-down detection compares each body's quaternion/position against its spawn pose.

## Contest online: how it connects

Two devices find each other through the relay `relay.freaxnx01.ch` (a small server in Germany): the
host gets a room code (`BBL-1234`), and the relay only passes the connection codes between the two
devices. Once they are connected, the relay is closed and the game traffic (pairs, progress,
results, the small screen pictures, and in online Jenga the block positions the host sends 20 times a second) goes directly between the devices over WebRTC; Google's public
STUN servers tell each device its public address. "Connect without server" swaps the codes by hand
and skips the relay. Why a relay in a game without a server: see
[`docs/adr/0001-signaling-relay.md`](docs/adr/0001-signaling-relay.md).

## Running Locally

No build needed. Because it uses ES-module imports, serve it over HTTP rather than
opening the file directly:

```bash
python3 -m http.server 8000
# then open http://localhost:8000
```

Or just open the local `index.html` in your browser of choice. No python or web server needed.

## Privacy

Barrel Blast counts page views with [Umami](https://umami.is), self-hosted on a server in
**Germany** (`stats.freaxnx01.ch`): no cookies, no personal data, IP address not stored, no game
events, and nothing is counted when the browser sends Do Not Track or the script is blocked. The
same notice, in English and German, is in the game: ⚙ settings → **Privacy** / **Datenschutz**.
The game loads three.js from jsDelivr, the physics engine from esm.sh and the ⭐ Star button from
GitHub (`buttons.github.io`, which also asks GitHub for the star count); those servers see the
request's IP address like any web server.
Only when you play the contest online, the game also contacts the relay `relay.freaxnx01.ch` (on a
server in **Germany**, it passes the room and connection codes) and Google's STUN servers
(`stun.l.google.com`, `stun1.l.google.com`, they tell each device its public address); your name,
progress and small pictures of your screen then go directly to the other player only.

## Credits

Built by [Claude](https://claude.com/claude-code). Published as-is from the design handoff package.

Building designs for the frame buildings, brick towers, gates and spirals are adapted from the
Android game *Physics Simulation Building Destruction* (#24); the layouts are rebuilt from scratch.

Music: "Barrel Blast", made with Suno (freaxnx01).
