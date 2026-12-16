# Changelog

All notable changes to this project are documented here, following
[Keep a Changelog](https://keepachangelog.com) and
[Semantic Versioning](https://semver.org).

## [Unreleased]

### Added
- `2026-12-16 21:01` **Title music**: a playful tune made with Suno plays from your first click and loops; the ⚙ settings have a **Music** on/off switch and a **Volume** slider (both remembered), it gets quieter once you start throwing, and the sound effects are not affected (#174)

### Removed
- ⚙ settings: the caption "Weapons shown in the 💥 list" over the tool groups; it could not be clicked and the group checkboxes explain themselves

## [0.3.0] - 2026-12-05

### Added
- Barrel Wall object (Stacks group): seven tall columns of ten short steel drums side by side, every other level with a yellow-and-black hazard band; it stands still until hit and then wobbles over column by column, the drums clanking like the oil drums (#170)
- Crate Wall object (Stacks group): six columns of six wooden crates with planks and a diagonal brace in three wood tints; a hit pushes a crate out and the column above tumbles with a hollow knock; random mode and the contest draw it with the 26 tools that bring it down in at most 10 tries (#169)
- Wave tool (Powers group, key -): hold to charge the height, release and a curved wall of water with a white crest rolls in from the side you clicked (from the far horizon when you click a piece), breaks over the object and sweeps the pieces away; afterwards foam and wet-looking pieces stay for a few seconds; vases shatter only when the water throws them into something (#152)
- Random mode and the contest's random rounds only draw pairs that fit: every object and tool pair (36 x 29) was measured in a headless run with the real physics (aimed at the middle, full power), and a pair fits when the tool brings the object to 90 % down in at most 10 tries on average, so Chimney + Slingshot or Gate + Soccerball no longer come up; Next pair rolls under the same rule. Contest templates now use only fitting pairs: Stacks warm-up Wooden Barrels + Medicine ball, Cards + Soccerball, Tyre Wall + Bomb; Stone and gates Fortress + Hurricane, Colosseum + Dynamite, Pyramid + Disruptor, Gate + Wrecking ball, Tower Gate + Timed charge, Castle Gate + Bomb; Demolition Demolition Tower + Disruptor, Demolition Block + Gravity well; Frames and towers Frame Block + Tube monitor; Bridges Tower Bridge + Remote charge, Golden Gate + Dynamite, Tower Bridge + Gravity well, Golden Gate + Hurricane (#142)
- Online Jenga for two: in the online contest lobby the host picks 🧱 Jenga; both see the same tower full screen, take turns taking one block out (push or pull, 60 s per turn), the turn passes once the tower is still again, and whoever makes it fall or runs out of time loses (#141)
- Gravity well tool (Powers group, key .): a click sets a glowing violet vortex above the aim point that draws every piece nearby toward its centre for a few seconds, lifts them into a clump and lets them fall when it fades; works on every material, also on vases, domino tiles and bridge decks (#145)
- Tractor beam tool (Powers group, key I): hold the left button on a piece and a beam of light lifts and carries it with the cursor, Space or the Pull button draws it toward you, letting go drops it with the speed it had; pieces over about 60 kg are only dragged along the ground (#144)
- Beamer tool (Powers group, key ,): the clicked piece dissolves into a column of light sparks, re-forms a few metres above the object and falls; pieces beamed out of the middle of a tower or a bridge bring the rest down; a beamed vase shatters when it lands (#143)
- Same-device contest: the two name fields start with two different funny names in the game language (German or English), a small 🎲 button per field rolls another one, a name you typed is never replaced, and the names follow a language switch while they are unchanged (#148)
- Jenga: pull a block toward you as well as push it away: the 👉 Push / 👈 Pull button under 🎯 Throw (phone: in the top bar) or the W key switches the direction; a pulled-out block counts like a pushed one (#140)
- Online contest: two devices connect with a room code (or codes by hand); each plays the same pair in their half while the other half shows the other player's screen and progress live (#122)
- Random mode menu: 🎲 opens a small menu with Both random, Random tool (the object stays), Random object (the tool stays) and Off; picking the fixed side yourself changes it and the mode keeps running, the 🎲 button shows which side is random; Next pair skips a pair that is too hard, also while "Down!" is still waiting (#136)
- New objects only: a switch in the 🎲 menu limits the random objects to those added in the last 30 days, tried or not; without new objects it is greyed out (#137)
- Controls panel: a ? button in the top bar (and the `?` key or F1) opens the controls as a table grouped by Throwing, Camera, Special tools and Modes (with 🎲 random mode and 🏆 contest), in English and German, with touch gestures on a phone; the long hint text in the top left is gone, only a short "Click to throw · ? Controls" line fades out after a few seconds (#129)
- Vases object (Stacks group): a 4-3-2-1 pyramid of ten large porcelain vases, blue-and-white, turquoise and terracotta, each row on a wooden board; they clink when they knock together; a vase that falls hard, or is hit by the Spyglass, the Laser, the Lightning or the Disruptor, shatters into shards with a clink, a gentle tip-over leaves it whole (#127)
- Privacy notice (English and German): ⚙ settings → Privacy / Datenschutz opens a sheet that names Umami and the server location (Germany), says no cookies and no personal data are used and only page views are counted, and names the CDNs the code libraries come from (#123)
- - Duel for two on one device: ⚔ in the top bar, the same target and weapon for both, 5–10 combinations from a template or at random, scored by fewest shots or against the clock, with a board after each combination and a final scoreboard (#122)
- NEW badge: targets and weapons added in the last 30 days carry a gold NEW (German NEU) badge in the 🎯 and 💥 lists, and a dot on the 🎯 / 💥 buttons says a new one has not been tried yet; picking it (click, key or random mode) removes the badge for good, weapons hidden in ⚙ do not count, and it is remembered in the browser (#120)
- Tower Bridge target (new Bridges group): two tall, slim stone towers with pointed turrets, the high walkway between them, two bascule leaves held down only by the tower weight on their ends, and short side spans; a cannonball into a tower topples it, often taking its leaf into the river (#116)
- Golden Gate target (Bridges group): two orange steel towers and a truss deck on short piers, hung from the main cables by vertical rope hangers that really carry it and snap when overloaded; knock a pier out and the deck hangs, shoot the side of the deck and a segment tears loose, topple a tower and its cable spans snap (#116)
- Random mode: the 🎲 button in the top bar picks a random target and weapon; when 80 % of the pieces are down (on Jenga when the tower falls or every block is pulled) a "Destroyed!" banner shows and the next random pair comes by itself, never the same target or weapon twice in a row; a manual pick ends it, Auto-Play keeps playing across rounds (#115)
- Settings (⚙ top left): show or hide individual weapons, one checkbox per weapon grouped like the 💥 list and one per group; a hidden weapon is gone from the list and its key does nothing, at least one weapon always stays, everything is shown by default and the choice is remembered in the browser (#114)
- German UI: every label, hint, button, target and weapon name in German or English, switched with the EN/DE button in the footer; the choice is remembered across freax games (#113)
- Domino target (Stacks group): a rainbow snake of 58 giant dominoes, 1 m tall, that winds away from the camera in three rows; hit the first (red) tile and the whole chain falls one after the other to the violet end (#111)
- Tyre Wall target (Stacks group): 72 car tyres with a coarse tread lying in two rows of six stacks, six high, like the barrier along a race track; blue and yellow alternate up every stack and from stack to stack; the tyres are open in the middle, so a grenade thrown on top drops down inside a stack, and they hit with their own soft rubber bump
- Cones target (Stacks group): orange traffic cones with white reflective bands, a triangle of ten single cones and behind it four towers of four nested cones that fall as one piece
- Video recording: the `§` key (`` ` `` on a US keyboard) or the ⏺ button in the top bar records the scene and the game sound and saves an `.mp4` (or `.webm`) named `barrel-blast-YYYYMMDD-hhmmss`; the button turns red and shows the time while recording, the HUD is not in the video, it pauses while the tab is hidden and stops by itself after 10 minutes (#95)
- Demolition Tower target (Towers group): six concrete floors on slim columns. Put a remote charge on each of the four ground-floor columns and press Boom: the columns burst into rubble and dust and the floors pancake one onto the other into the tower's own footprint, with nothing flying off the top; one charge alone leaves it standing, charges on one side only make it fall that way (#86)
- Cutting charge (key Y): a remote charge for controlled demolition, numbered and detonated like the others (K, Boom, number buttons, same limit of 6), but with a small 1.2 m blast and no upward kick that knocks the piece it sits on sideways, so the rest of a building falls under gravity; bomb, dynamite, remote and timed charge are unchanged (#87)
- Paintball colour picker is visible again: choosing Paintball keeps the weapon list open so the colour swatches show, and a colour dot next to the 💥 button (🎲 for random) shows the colour and cycles it with a click, like the P key (#81)
- Numbered remote charges: every placed remote charge shows a number (1-6) above it, the 💥 Boom button shows how many are armed, and a ▸ toggle next to it opens buttons `1`..`6` that detonate a single charge; Boom and K still detonate all (#79)
- Action buttons on desktop: Pull, Boom and a new Cut button (key O) that lets go of a harpoon or heavy net, each shown only while it applies; Cut is on mobile too (#63)
- Camera pad bottom-right (turn, tilt, zoom; hold to keep moving) and arrow keys for the camera, so it can be moved without a right mouse button, e.g. on a Chromebook touchpad or touchscreen
- Tractor tire weapon (key T): rolls into the target, then tips over and lies flat (#8)
- Hover over the version number to see when the game was last updated, in your own time zone, and how long ago
- New targets: four frame buildings, two brick towers, four gates and a Spiral Tower; Spiral Stair rebuilt; target picker grouped (#24)
- Mobile mode for phones and tablets: weapon and target lists open as sheets, Quake and Pull hold buttons, two-finger drag to orbit and pinch to zoom, a smaller camera pad; desktop layout unchanged (#37)
- Web app manifest and icons, so "Add to Home Screen" opens the game fullscreen (#37)
- Jenga tower: hold a block to push it out; the round ends when the tower falls (#34)
- Falling targets make sounds when they hit the ground or each other: oil barrels clank, wooden barrels, Jenga and the Eiffel truss knock, stone buildings thud, bowling pins clack and cards rustle; louder for harder hits, at most 8 at once, and silent while a fresh target settles (#44)
- Magneto hums while held: an electric mains hum with a pulsing, crackling buzz that grows louder and higher the more pieces it holds, and fades out on release (#44)
- American football (key F): a spiral pass that flies nose-first, then hops off in unpredictable directions; light enough to tip single barrels rather than the whole pyramid (#45)
- Reload button: "⟳ Reload" in the mobile "?" panel and a small ⟳ next to the version in the footer, so the fullscreen home-screen app can be reloaded and picks up a new version right away (#46)
- On an iPhone or iPad in the browser, a tip shows how to play Barrel Blast as an app: "Share ⬆ → Add to Home Screen"; × hides it for good, the "?" panel keeps the line, and it never shows in the installed app or on other devices (#50)
- Maskable app icon, so Android launchers show the barrel pyramid in a full round or squircle icon instead of a small one on a white plate; the browser bar colour now matches the app colour
- Brick industrial chimney target: a tapering factory chimney of red brick with a soot-blackened top; hit it at the foot and it tips over and breaks apart (#55)
- Remote charge (key B) that waits until you press K or the 💥 Boom button, and timed charge (key Z) that explodes 4 s after the throw; both fly fast and straight to where the crosshair points (no arc, no gravity until they hit) and stick flat on the visible surface of the first piece they hit (or where they land on the ground), ride along with it, do no impact damage and never push the pieces around them before they go off (#54, #62, #78, #90)
- Heavy net (key N): a 4 m × 4 m throw net of thick rope with wide meshes that opens in flight, falls over the catch like cloth, hanging down the sides of the pieces and following them as they are dragged, and holds up to 14 pieces within 2.4 m; hold Space or Pull to drag them in (#54, #60, #70)
- Paintball colours: pick one of seven colours or 🎲 random, where every shot has a different colour; P cycles them. A paintball flies straight to the crosshair and only colours the piece it hits: almost no force, so stone stays standing, and no splash blob (#54, #82, #96)

### Changed
- Catapult: the rock now lands where you aim (the piece under the crosshair, else the ground); the power sets how high the arc goes instead of how far, so a full-power throw no longer flies past the object (#164)
- Fortress: built a little smaller from dry-stone blocks that slide off each other more easily, with slimmer corner towers, so more tools can bring it down (#162)
- Pyramid: six steps instead of eight, built from dry-stone blocks that slide off each other more easily, so more tools can bring it down (#163)
- Random mode and the contest know the new Catapult, Fortress and Pyramid: their pairs were measured again, so the Catapult is drawn like any other tool and the Fortress and Pyramid come up with more tools (#162, #163, #164)
- Online contest: Copy next to the room code copies an invite link; opened on the other device it goes straight to 🏆 → Online with the room filled in, one tap on Join connects; on a phone a Share button sends it (#153)
- Online contest: the board after each pair stays until both players pressed Next; a ✔ shows who is ready, and Leave on the board ends the contest (#154)
- Online contest: the other player's half is sharper and smoother: their frames are twice as wide (up to 640 px) and come about 3 times a second, the picture quality adapts so the data stays small (#155)
- Random mode and contest: an object now counts as down at 90 % instead of 80 %, and "Down!", the next pair or the end of a contest turn wait until the collapse has come to rest (at most 6 s); pieces that fall meanwhile count (#135)
- Earthquake on the keyboard: holding `Shift` starts the quake only after about 0.2 s with no other key, so `Shift` + `?` opens the controls panel without shaking the ground; holding `Shift` longer and the 🌋 Quake button work as before (#129)
- Friendlier wording, no martial words (docs/glossary.md): you throw a tool at an object; the HUD counts Tries (Versuche) instead of Shots, the Jenga toggle says 🎯 Throw (Werfen), the banner says 💥 Down! (Umgefallen!), and the hints and random mode speak of objects and tools; renamed tools: Firecracker (Böller, was Grenade), Jet (Düsenjet, was F-16), Spyglass (Fernrohr, was Sniper lens / Zielfernrohr), Iron ball (Eisenkugel, was Cannonball), Javelin (was Spear; German stays Speer); groups Blasting (Sprengen) and Heavyweights (Schwergewichte); the duel is now a 🏆 Contest (Wettkampf) of pairs (Paare) instead of ⚔ combinations, scored by fewest tries; the ⚙ settings panel still lists weapons
- The sniper tracer starts low-right in view, so its streak is seen from the side as it flies dead straight to the crosshair, and a small spark marks the hit (#36)
- Mouse wheel and touchpad zoom by about 10 % of the camera distance per notch instead of a fixed step, so zooming out on the chimney takes about half as many notches and stays fine up close (#75)
- The 🌋 Quake hold button shows on desktop too (bottom right), next to holding Shift
- The chimney opens zoomed in: the camera starts at about half the old distance, so the chimney fills the screen with crown and foot in view
- Chimney bricks look elongated and seamless: every brick block shows two courses of long bricks and is drawn as a wedge, so the blocks of a ring meet without dark gaps from every angle; the chimney's size and how it falls are unchanged (#64, #71)
- Desktop: the weapon and target lists collapse into the 🎯 and 💥 buttons like on mobile, so the weapon panel no longer covers the chimney foot (#61)
- Brick chimney is 1.25× wider and 1.5× higher, has no crown and no stone base any more, and stands directly on the ground; it now takes dynamite at the foot to topple it (#58)
- The sniper lens fires a bright tracer round that flies dead straight to the crosshair instead of a gold ball that dropped; it hits barrels about as hard as before (#30). It no longer zooms the whole screen: a round scope at the cursor (lifted above the finger on touch screens) shows the target 5× magnified with a reticle, and the shot lands at its centre (#91)
- Physics now runs on crashcat instead of cannon-es: buildings stand still until hit and break apart piece by piece instead of bursting from a light touch (#9, #20)
- Brighter scene on every device: stronger sky and sun light, a lighter sky, fog and ground; shadows and barrel colours stay as they were (#40)

### Fixed
- Online contest: the "You are done" notice no longer sits half behind the board; it hides while the board is open, which shows the same result (#166)
- Powers tools show their own small icon in the 💥 list and the ⚙ panel instead of a ball-like dot: a bolt for Lightning, a spiral for Hurricane, a horseshoe for Magneto, a beam with a dot for Laser, a beam with pulse rings for Disruptor, a lens with crosshair for Spyglass, a sparkle column for Beamer and a cone with a box for Tractor beam; Balls and the other groups keep their dots. A future gravity well (#145) needs its own icon too, e.g. a vortex or ring (#157)
- The harpoon now holds where it strikes a barrel instead of sinking to the barrel's centre (#78)
- Zoom (camera pad + / −, mouse wheel) works again on Windows with display scaling (125 %, 150 %); the camera was re-fitted every frame and the zoom undone (#76)
- Barrels that lose their support now slide off and fall instead of hanging in mid-air (#28)
- Pieces no longer hang in the air when what held them up is knocked away, and the Eiffel spire stands on a crossbar instead of floating (#9)
- The house of cards no longer slumps once it is hit, and Spiral Stair stands until hit instead of shedding its treads (#9)
- Paintball no longer throws an error when it hits the house of cards (#15)
- The wrecking ball sweeps through the barrels instead of catching on the platform edge (#15)
- Stone buildings (fortress, octagon, tower gate, …) break apart again: weapons and explosions could barely move their blocks after the switch to crashcat (#22)
- Magneto, the harpoon reel-in and the earthquake get their full force again: after the switch to crashcat they only acted for a quarter of each frame, so held pieces barely lifted (#29)
- On a phone in portrait, wide targets such as Fortress, Colosseum and Pyramid fit the screen instead of being cut off at the sides; turning the phone re-fits the view, and zooming out is no longer capped below the starting distance (#39)
- On phones with a notch or an on-screen navigation bar, the game navigation, the Quake/Pull buttons, the camera pad and the top controls no longer sit under the system bars (#40)

## [0.2.0] - 2026-09-29

### Added
- Fullscreen toggle (⛶) in the game navigation

## [0.1.0] - 2026-07-18

### Added

- Initial versioned release of game-barrel-shooter.
- In-game version badge sourced from `version.js`.
