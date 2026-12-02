# Random mode (#115)

A new Barrel Blast mode: the game picks a random target and a random weapon. When the target
counts as destroyed, a short "Destroyed!" banner shows and the next random pair is set up by
itself.

Original note: "Neuer Modus: Per Zufall Objekt & Waffe auswählen, wenn 'zerstört', nächster
Zufall generieren".

## Decisions

Made with the user (2026-12-02):

- A random **target** comes from the `data-mode` buttons in `#target`, and a random **weapon**
  comes from the `data-type` buttons in `#ammo`.
- **Destroyed** means 80 % of the pieces are down, counted with the existing `b.down` flag
  (`updateHud`, `index.html` `barrels.filter(b => b.down)`).
- The same target, or the same weapon, never comes twice in a row.

Made while enriching. These are recorded as assumptions in the issue:

- **Switch:** one 🎲 toggle button in the top bar `#mob-bar`, next to ⏺. The bar shows on desktop
  and on phones, so one button covers both. It is lit (`aria-pressed="true"`) while the mode
  runs. There is no keyboard key: almost every letter is already taken.
- **Turning it on** always sets up a fresh pair right away, different from what is on screen.
  So turning it off and on again works as **skip** when a round gets stuck.
- **A manual pick ends random mode.** That covers a target button, a weapon button and a weapon
  key. The 🎲 button goes dark and the picked target or weapon stays. A pick of the target that
  is already selected changes nothing, and it does not end the mode either.
- **Reset** (button or `R`) rebuilds the same target with the same weapon, and the mode stays
  on. During the banner the next pair still comes.
- **Auto-Play** works together with random mode. Auto-Play keeps shooting, and when a target is
  destroyed the next pair comes. While random mode is on, Auto-Play no longer stops at "all down";
  it pauses during the banner. The 🎲 button works while Auto-Play runs. Manual picks are blocked
  under Auto-Play anyway, so only 🎲 ends the mode there.
- **Jenga** is in the pool. Destroyed means the tower fell (`jengaOver`), not 80 % of the blocks
  pulled; with every block pulled it also counts (the tower can then no longer fall, PR #121 review). When random mode picks Jenga it switches the Jenga toggle to 🔫 Shoot, so the random
  weapon is actually used instead of push mode.
- **Weapon pool:** every weapon except four that cannot knock a target down just by being fired:
  - **paintball** (only paints)
  - **magneto** (needs the button held)
  - **harpoon** and **heavy net** (need reeling in; Auto-Play cannot reel)

  Remote and cutting charges stay in, because the Boom button shows and Auto-Play already
  detonates them. The timed charge, the sniper lens (its scope shows on its own through
  `setAmmo`) and all other weapons stay in too.
- **Target pool:** read from the DOM every round, so new targets (#116 Bridges) join without
  changes. No target is excluded.
- **Visible weapons (#114):** if `ui/weapon-visibility.js` exists, the pool takes only the
  weapons it reports as visible. Otherwise it takes the buttons without `hidden`, which today
  means all of them. If the only visible weapons are excluded ones, the pool falls back to the
  visible weapons.
- **Banner:** a new `#random-msg` in the middle of the screen. It shows "💥 Destroyed!" for
  1.8 s, then "🎲 <Target> · <Weapon>" for 1.5 s once the new pair is set up. The same pair line
  also shows when the mode is turned on. Names come from the buttons (`buttonName`), so they
  follow #113's translations.

```
desktop (top-left bar) / phone (top bar)
[🎯 Pyramid] [💥 Bomb] [🎲] [⏺] [?]        🎲 lit = random mode on

                ┌────────────────────┐
                │    💥 Destroyed!   │     1.8 s, then the next pair is set up
                └────────────────────┘
                ┌────────────────────┐
                │ 🎲 Chimney · Spear │     1.5 s
                └────────────────────┘
```

## Rules (pure, `ui/random-mode.js`)

- `RANDOM = { threshold: 0.8, bannerMs: 1800, pairMs: 1500, excludedWeapons: [...] }`
- `pickOther(pool, last, rng)` returns one item of the pool other than `last`. With a pool of one
  it returns that item, and with an empty pool it throws.
- `weaponPool(weapons, visible)` returns the visible weapons minus the excluded ones, in DOM
  order. If that leaves nothing, it returns the visible weapons.
- `nextPair({ targets, weapons, last, rng })` returns `{ target, weapon }`. It calls `rng` for the
  target first, then for the weapon.
- `downNeeded(total)` returns `ceil(0.8 · total)`, with an epsilon guard so that 35 pieces need
  28, not 29. Floating point gives 0.8 · 35 = 28.000000000000004.
- `isDestroyed({ mode, down, total, towerFell })`: for Jenga it returns `towerFell || (total > 0 && down ≥ total)`. Otherwise it
  is true when `total > 0` and `down ≥ downNeeded(total)`.

## Game wiring (`index.html`)

- Extract `selectTarget(mode)` from the `#target` click handler. Random mode and the handler both
  call it.
- `updateRandomMode()` runs every frame, right before `updateAutoPlay(now)`. On a destroyed target
  it sets `randomAdvancing`, shows the banner and starts a timer to `nextRandomPair()`.
- Turning the mode off clears the timer.

## Testing

- `node --test test/random-mode.test.mjs` with an injected rng (constants and a seeded LCG):
  - no repeats over 500 rounds
  - pool edge cases
  - the threshold at 21, 35 and 1 pieces
  - Jenga
  - the excluded weapon ids exist as `data-type` buttons in `index.html`
- Before merge, a visual check (screenshot gate): 🎲 lit with the pair banner at 1280×720 and
  390×844, and the "Destroyed!" banner after shooting a target down.

## Docs

- README: a row in both control tables, plus the hint text.
- CHANGELOG `[Unreleased] / Added`.
- If #113 has landed, the new strings go into both `en` and `de`.

## Out of scope

- Score or round counter across rounds
- A keyboard key
- A timeout for stuck rounds (the skip is 🎲 off and on)
- Per-target weapon matching
- Remembering the mode across reloads
