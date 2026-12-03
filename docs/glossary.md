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
| What gets knocked over (Barrels, Domino, Golden Gate …) | object | Objekt | target/Ziel, enemy | `data-mode`, `targetMode`, `target.<id>` | 🔁 |
| What the player uses (Basketball, Hammer, Lightning …) | tool | Werkzeug | weapon/Waffe, ammo/Munition, arsenal | `data-type`, `ammoType`, `#ammo`, `weapon.<id>` | 🔁 |
| One piece of an object (a barrel, a block, a tile) | piece | Teil | casualty, kill | `barrels[]` | ✅ |
| One use of a tool (counter) | try / tries | Versuch / Versuche | shot/Schuss, round | `shots` | 🔁 |
| The action of using a tool | throw | werfen | shoot/schiessen, fire/feuern | — | 🔁 |
| Pointing before the throw | aim | zielen (the verb stays, only the noun "Ziel" goes) | — | — | ✅ |
| Object + tool together | pair | Paar | — | `nextPair()` | ✅ |
| One object + tool in a duel round | combination | Kombination | battle, match-up | `match/rounds.js` | ❓ (or also "pair/Paar") |
| An object counts as done | down (80 % down) | umgefallen (80 % umgefallen) | destroyed/zerstört, killed | `isDestroyed()` | 🔁 ("Destroyed!" banner) |
| Two players against each other | duel | Duell | fight, battle, war | `DUEL`, `duel.*` | ❓ (alternative: "Wettkampf / contest") |

## Groups in the 💥 list

| Today (EN / DE) | Proposal (EN / DE) | Status |
|---|---|---|
| Balls / Bälle | — | ✅ |
| Explosives / Sprengstoff | Blasting / Sprengen | ❓ (demolition context, like a building demolition) |
| Heavy & melee / Schwer & Nahkampf | Heavyweights / Schwergewichte | ❓ ("melee/Nahkampf" is a combat word) |
| Launchers / Werfer | — | ✅ |
| Powers / Kräfte | — | ✅ |

## Tool names

Only the clearly military names change. Demolition tools (bomb, dynamite, charges) stay, because
demolishing buildings is the game's theme.

| Today (EN / DE) | Proposal (EN / DE) | Why | Status |
|---|---|---|---|
| Grenade / Granate | Firecracker / Böller | a grenade is a military weapon | ❓ |
| F-16 / F-16 | Jet / Düsenjet | a fighter jet | ❓ |
| Sniper lens / Zielfernrohr | Spyglass / Fernrohr | "sniper" and a rifle scope | ❓ |
| Cannonball / Kanonenkugel | Iron ball / Eisenkugel | a cannon is artillery | ❓ (borderline) |
| Spear / Speer | Javelin / Speer | "javelin" is the sport word | ❓ (DE stays) |
| Disruptor / Disruptor | — | a sci-fi beam, reads as a gadget | ✅ |
| Bomb / Bombe | — | cartoon bomb, demolition | ✅ |
| Dynamite / Dynamit | — | demolition | ✅ |
| Remote charge / Funkladung, Cutting charge / Schneidladung, Timed charge / Zeitzünder | — | demolition charges | ✅ |
| Harpoon / Harpune, Catapult / Katapult, Slingshot / Steinschleuder | — | fishing, medieval toy, toy | ✅ |
| all others (balls, hammer, wrecking ball, tractor tire, anchor, tube monitor, net, lightning, hurricane, magneto, laser, paintball) | — | — | ✅ |

## UI wording

| Place | Today (EN / DE) | New (EN / DE) | Status |
|---|---|---|---|
| HUD counter | Shots: 3 / Schüsse: 3 | Tries: 3 / Versuche: 3 | 🔁 |
| Jenga toggle | 🔫 Shoot / 🔫 Schiessen | 🎯 Throw / 🎯 Werfen | 🔁 |
| Hints | "click to fire", "pick target and weapon" / "klicken zum Schiessen", "wählen Ziel und Waffe" | "click to throw", "pick object and tool" / "klicken zum Werfen", "wählen Objekt und Werkzeug" | 🔁 |
| Random mode | "a random target and weapon" / "zufälliges Ziel und zufällige Waffe" | "a random object and tool" / "zufälliges Objekt und zufälliges Werkzeug" | 🔁 |
| Paint swatch | "every shot a different colour" / "jeder Schuss eine andere Farbe" | "every throw a different colour" / "jeder Wurf eine andere Farbe" | 🔁 |
| Random/duel banner | 💥 Destroyed! / Zerstört! | 💥 Down! / Umgefallen! | ❓ |
| Detonate charges | Detonate / zünden (Boom) | — (demolition) | ✅ |
| ⚙ settings | Weapons shown in the 💥 list / Angezeigte Waffen in der 💥-Liste | — (allowed exception) | ✅ |

## Code

Code identifiers stay as they are (`weapon.<id>` string keys, `ammoType`, `shots`, `barrels[]`):
players never see them, and renaming them would touch thousands of lines. New code should still
prefer the glossary words where it introduces new names (for example `tool`, `tries`).

## How to change this file

Add a term when a new concept reaches the UI. Change a ❓ to 🔁 when it is decided, and to ✅ once
the UI uses it.
