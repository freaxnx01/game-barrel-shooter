# Glossary (Glossar)

Which words Barrel Blast uses for what, in English and German. It applies to everything a player
sees: the UI strings in `ui/strings.js`, hints, README, CHANGELOG, issue and PR text, and the hub card.
Specs and plans use the same words.

**Rule: no martial words.** Barrel Blast is about knocking things over, not about fighting. The
player **throws** a **tool** at an **object**, not "shoots a weapon". The one exception is the ⚙
settings panel: "Waffen ausblenden / hide weapons" may stay there.

Status: ✅ in use and stays · 🔁 decided, the UI still has to be changed · ❓ proposal, open for decision

## Core terms

| Concept | English | German | Avoid | Code name (unchanged) | Status |
|---|---|---|---|---|---|
| What gets knocked over (Barrels, Domino, Golden Gate …) | object | Objekt | target/Ziel, enemy | `data-mode`, `targetMode`, `target.<id>` | ✅ |
| What the player uses (Basketball, Hammer, Lightning …) | tool | Werkzeug | weapon/Waffe, ammo/Munition, arsenal | `data-type`, `ammoType`, `#ammo`, `weapon.<id>` | ✅ |
| One piece of an object (a barrel, a block, a tile) | piece | Teil | casualty, kill | `barrels[]` | ✅ |
| One use of a tool (counter) | try / tries | Versuch / Versuche | shot/Schuss, round | `shots` | ✅ |
| The action of using a tool | throw | werfen | shoot/schiessen, fire/feuern | — | ✅ |
| Pointing before the throw | aim | zielen (the verb stays, only the noun "Ziel" goes) | — | — | ✅ |
| Object + tool together | pair | Paar | — | `nextPair()` | ✅ |
| One object + tool in a contest round | pair | Paar | combination/Kombination, battle, match-up | `match/rounds.js` | ✅ |
| An object counts as done | down (90 % down, #135) | umgefallen (90 % umgefallen) | destroyed/zerstört, killed | `isDestroyed()` | ✅ ("Destroyed!" banner) |
| The other player in a contest | other player | Mitspieler | opponent/Gegner, enemy | — | ✅ |
| Start the same contest again | play again | nochmal | rematch/Revanche | `duel.rematch` | ✅ |
| Two players against each other | contest | Wettkampf | duel/Duell, fight, battle, war | `DUEL`, `duel.*` | ✅ |

## Groups in the 💥 list

| Before (EN / DE) | Now (EN / DE) | Status |
|---|---|---|
| Balls / Bälle | — | ✅ |
| Explosives / Sprengstoff | Blasting / Sprengen | ✅ |
| Heavy & melee / Schwer & Nahkampf | Heavyweights / Schwergewichte | ✅ |
| Launchers / Werfer | — | ✅ |
| Powers / Kräfte | — | ✅ |

## Tool names

Only the clearly military names change. Demolition tools (bomb, dynamite, charges) stay, because
demolishing buildings is the game's theme.

| Before (EN / DE) | Now (EN / DE) | Why | Status |
|---|---|---|---|
| Grenade / Granate | Firecracker / Böller | a grenade is a military weapon | ✅ |
| F-16 / F-16 | Jet / Düsenjet | a fighter jet | ✅ |
| Sniper lens / Zielfernrohr | Spyglass / Fernrohr | "sniper" and a rifle scope | ✅ |
| Cannonball / Kanonenkugel | Iron ball / Eisenkugel | a cannon is artillery | ✅ |
| Spear / Speer | Javelin / Speer | "javelin" is the sport word | ✅ (DE stays) |
| Disruptor / Disruptor | — | a sci-fi beam, reads as a gadget | ✅ |
| Bomb / Bombe | — | cartoon bomb, demolition | ✅ |
| Dynamite / Dynamit | — | demolition | ✅ |
| Remote charge / Funkladung, Cutting charge / Schneidladung, Timed charge / Zeitzünder | — | demolition charges | ✅ |
| Harpoon / Harpune, Catapult / Katapult, Slingshot / Steinschleuder | — | fishing, medieval toy, toy | ✅ |
| all others (balls, hammer, wrecking ball, tractor tire, anchor, tube monitor, net, lightning, hurricane, magneto, laser, paintball) | — | — | ✅ |

## UI wording

| Place | Before (EN / DE) | Now (EN / DE) | Status |
|---|---|---|---|
| HUD counter | Shots: 3 / Schüsse: 3 | Tries: 3 / Versuche: 3 | ✅ |
| Jenga toggle | 🔫 Shoot / 🔫 Schiessen | 🎯 Throw / 🎯 Werfen | ✅ |
| Jenga direction toggle | — | 👉 Push / 👉 Schieben, 👈 Pull / 👈 Ziehen (key W) | ✅ |
| Hints | "click to fire", "pick target and weapon" / "klicken zum Schiessen", "wählen Ziel und Waffe" | "click to throw", "pick object and tool" / "klicken zum Werfen", "wählen Objekt und Werkzeug" | ✅ |
| Random mode | "a random target and weapon" / "zufälliges Ziel und zufällige Waffe" | "a random object and tool" / "zufälliges Objekt und zufälliges Werkzeug" | ✅ |
| Paint swatch | "every shot a different colour" / "jeder Schuss eine andere Farbe" | "every throw a different colour" / "jeder Wurf eine andere Farbe" | ✅ |
| Random/contest banner | 💥 Destroyed! / Zerstört! | 💥 Down! / Umgefallen! | ✅ |
| Contest button and symbol | ⚔ (crossed swords) | 🏆 (button, dialog title, pair counter, hints) | ✅ |
| Contest dialog | ⚔ Duel / Duell, Start duel / Duell starten | 🏆 Contest / Wettkampf, Start contest / Wettkampf starten | ✅ |
| Contest scoring | Fewest shots / Wenigste Schüsse | Fewest tries / Wenigste Versuche | ✅ |
| Contest pairs | Combinations, Combination 2 / 7 / Kombinationen, Kombination 2 / 7 | Pairs, Pair 2 / 7 / Paare, Paar 2 / 7 | ✅ |
| Contest result lines | ✔ Destroyed · 3 shots / ✔ Zerstört · 3 Schüsse; ✗ 40 % down / ✗ 40 % unten | ✔ Down · 3 tries / ✔ Umgefallen · 3 Versuche; ✗ 40 % down / ✗ 40 % umgefallen | ✅ |
| Contest totals and leave | Shots · time, Leave the duel? / Schüsse · Zeit, Duell verlassen? | Tries · time, Leave the contest? / Versuche · Zeit, Wettkampf verlassen? | ✅ |
| Online contest (phase 3/4, spec only) | Create a duel, Join a duel, ⚔ Duel lobby / Duell erstellen, Duell beitreten, ⚔ Duell-Lobby | Create a contest, Join a contest, 🏆 Contest lobby / Wettkampf erstellen, Wettkampf beitreten, 🏆 Wettkampf-Lobby | 🔁 (the spec has the words, the UI comes with phase 3/4) |
| Online Jenga (#141) | — | 🧱 Jenga, Your turn / Du bist dran, Blocks out / Klötze draussen, {name} wins / {name} gewinnt | ✅ |
| App description (manifest) | 3D physics shooting game | 3D physics game: throw things to knock down … | ✅ |
| Detonate charges | Detonate / zünden (Boom) | — (demolition) | ✅ |
| ⚙ settings | Weapons shown in the 💥 list / Angezeigte Waffen in der 💥-Liste | — (caption removed; "Waffen" stays allowed in ⚙) | ✅ |

## Code

Code identifiers stay as they are (`weapon.<id>` string keys, `ammoType`, `shots`, `barrels[]`):
players never see them, and renaming them would touch thousands of lines. New code should still
prefer the glossary words where it introduces new names (for example `tool`, `tries`).

## Guard test

`test/glossary.test.mjs` fails when a word from the Avoid column (weapon, shot, shoot, fire, grenade,
sniper, melee, duel, combination, destroyed, target / Ziel, ⚔, 🔫 and their German forms) shows up in an
EN or DE value of `ui/strings.js` outside the `settings.*` keys, in the visible text of the `index.html`
markup, or in the manifest description. Extend its list when a new word joins the Avoid column.

## How to change this file

Add a term when a new concept reaches the UI. Change a ❓ to 🔁 when it is decided, and to ✅ once
the UI uses it.
