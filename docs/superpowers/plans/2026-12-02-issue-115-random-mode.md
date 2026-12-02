# Random Mode Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a random mode to Barrel Blast: a 🎲 toggle picks a random target and a random weapon. When 80 % of the pieces are down (on Jenga, when the tower falls), a "Destroyed!" banner shows and the next random pair is set up by itself. The same target or weapon never comes twice in a row.

**Architecture:** A pure module, `ui/random-mode.js`, holds the rules: pick without repeating, the weapon pool, the 80 % threshold and the Jenga rule. It has no DOM and no THREE, and it is tested with `node --test` and an injected rng. `index.html` adds a 🎲 button to the top bar `#mob-bar` and a banner `#random-msg`. It extracts `selectTarget(mode)` from the target click handler and adds a small "Random mode" block that reads the pools from the DOM every round. One call in the frame loop checks for a destroyed target. Auto-Play keeps running across rounds.

**Tech Stack:** Vanilla ES modules, three.js 0.160 (import map in `index.html`), `node --test`, headless Chromium + Playwright for the screenshot only.

**Spec:** `docs/superpowers/specs/2026-12-02-issue-115-random-mode-design.md`

## Global Constraints

- No new dependencies and no build step. `ui/random-mode.js` imports nothing.
- The threshold is 0.8, compared through `downNeeded(total)` with an epsilon guard (35 pieces need 28).
- Banner times: "💥 Destroyed!" for 1800 ms (`RANDOM.bannerMs`), then "🎲 <Target> · <Weapon>" for 1500 ms (`RANDOM.pairMs`).
- Excluded weapons: `paintball`, `magneto`, `harpoon`, `net`. All other weapons are in the pool, including both kinds of remote charge, the timed charge and the sniper.
- The pools are read from the DOM every round. Targets are `#target button[data-mode]` without `hidden`; weapons are `#ammo button[data-type]`. #116 Bridges therefore joins with no change here.
- A manual pick ends random mode: a target button (another target than the current one), a weapon button, or a weapon key. Picks that random mode makes itself go through `selectTarget()` / `setAmmo()` directly and never end it.
- Put the random-mode block (its `let`s) before the `// ---------- Loop ----------` section, so no `let` is read in its TDZ.
- Docs are in English. The CHANGELOG entry goes under `## [Unreleased]` → `### Added`.
- Test names follow `MethodName_State_Expected`.
- Every commit ends with the repo's usual trailer lines if the session provides them.

## Review Focus

- **A programmatic pick ends the mode.** `nextRandomPair()` must not go through the click or key handlers. Task 3 Step 6 checks this by hand: the 🎲 button stays lit after a round change.
- **The timer outlives the mode.** `stopRandomMode()` must `clearTimeout(randomTimer)`. Otherwise turning it off during the banner still switches the target.
- **Auto-Play stops at "all down"** before random mode advances. That happens when one shot takes 100 % at once. `updateAutoPlay` must skip that stop while `randomMode` is on, and pause while `randomAdvancing`.
- **Jenga in push mode.** After a random pick of Jenga, `jengaShoot` must be `true`, or the random weapon cannot fire.
- **The 80 % float.** `0.8 * 35 = 28.000000000000004`. This is covered by `downNeeded_35Pieces_28` (Task 1).
- **Top bar width on a phone.** One more 38 px button in `#mob-bar` at 390 px width. This is checked in the Task 3 screenshot.

---

### Task 1: Pure rules module

**Files:**
- Create: `ui/random-mode.js`
- Test: `test/random-mode.test.mjs`

**Interfaces:**
- Produces:
  - `RANDOM` (`{ threshold, bannerMs, pairMs, excludedWeapons }`)
  - `pickOther(pool, last, rng)` → item
  - `weaponPool(weapons, visible = weapons)` → string[]
  - `nextPair({ targets, weapons, last, rng })` → `{ target, weapon }`
  - `downNeeded(total)` → integer
  - `isDestroyed({ mode, down, total, towerFell })` → boolean
- `rng` is any `() => number` in [0, 1); the game passes `Math.random`.

- [ ] **Step 1: Write the failing test.** Create `test/random-mode.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RANDOM, pickOther, weaponPool, nextPair, downNeeded, isDestroyed } from '../ui/random-mode.js';

const fixed = (v) => () => v;
const sequence = (...vs) => { let i = 0; return () => vs[i++ % vs.length]; };
// small seeded LCG, so a long run is repeatable
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

test('pickOther_RngZero_FirstItemThatIsNotLast', () => {
  assert.equal(pickOther(['a', 'b', 'c'], 'a', fixed(0)), 'b');
});
test('pickOther_RngJustBelowOne_LastItem', () => {
  assert.equal(pickOther(['a', 'b', 'c'], 'a', fixed(0.999)), 'c');
});
test('pickOther_LastInPool_NeverReturnsLast', () => {
  for (const v of [0, 0.2, 0.4, 0.6, 0.8, 0.999]) assert.notEqual(pickOther(['a', 'b', 'c'], 'b', fixed(v)), 'b');
});
test('pickOther_LastNotInPool_WholePoolReachable', () => {
  assert.equal(pickOther(['a', 'b'], 'x', fixed(0)), 'a');
  assert.equal(pickOther(['a', 'b'], undefined, fixed(0.999)), 'b');
});
test('pickOther_PoolOfOne_ReturnsItEvenIfLast', () => {
  assert.equal(pickOther(['a'], 'a', fixed(0.5)), 'a');
});
test('pickOther_EmptyPool_Throws', () => {
  assert.throws(() => pickOther([], 'a', fixed(0)), /random mode: empty pool/);
});

test('weaponPool_AllVisible_DropsExcludedKeepsOrder', () => {
  assert.deepEqual(weaponPool(['basketball', 'paintball', 'bomb', 'magneto', 'harpoon', 'net', 'sniper']), ['basketball', 'bomb', 'sniper']);
});
test('weaponPool_VisibleSubset_OnlyVisible', () => {
  assert.deepEqual(weaponPool(['basketball', 'bomb', 'sniper'], ['sniper', 'basketball']), ['basketball', 'sniper']);
});
test('weaponPool_OnlyExcludedVisible_FallsBackToVisible', () => {
  assert.deepEqual(weaponPool(['basketball', 'paintball', 'net'], ['paintball', 'net']), ['paintball', 'net']);
});
test('weaponPool_ChargesAndSniper_StayInThePool', () => {
  assert.deepEqual(weaponPool(['remotecharge', 'cutcharge', 'timedcharge', 'sniper']), ['remotecharge', 'cutcharge', 'timedcharge', 'sniper']);
});

test('nextPair_TargetThenWeapon_UsesRngInThatOrder', () => {
  const pair = nextPair({ targets: ['t1', 't2'], weapons: ['w1', 'w2'], last: undefined, rng: sequence(0, 0.999) });
  assert.deepEqual(pair, { target: 't1', weapon: 'w2' });
});
test('nextPair_WithLast_NeitherRepeats', () => {
  const pair = nextPair({ targets: ['t1', 't2'], weapons: ['w1', 'w2'], last: { target: 't1', weapon: 'w1' }, rng: fixed(0) });
  assert.deepEqual(pair, { target: 't2', weapon: 'w2' });
});
test('nextPair_500Rounds_NeverSameTargetOrWeaponTwiceInARow', () => {
  const targets = ['a', 'b', 'c', 'd'], weapons = ['x', 'y', 'z'], rng = seeded(42);
  let last = nextPair({ targets, weapons, last: undefined, rng });
  for (let i = 0; i < 500; i++) {
    const next = nextPair({ targets, weapons, last, rng });
    assert.notEqual(next.target, last.target, `round ${i}`);
    assert.notEqual(next.weapon, last.weapon, `round ${i}`);
    last = next;
  }
});
test('nextPair_500Rounds_EveryTargetAndWeaponComesUp', () => {
  const targets = ['a', 'b', 'c', 'd'], weapons = ['x', 'y', 'z'], rng = seeded(7);
  const seenT = new Set(), seenW = new Set();
  let last;
  for (let i = 0; i < 500; i++) { last = nextPair({ targets, weapons, last, rng }); seenT.add(last.target); seenW.add(last.weapon); }
  assert.equal(seenT.size, 4); assert.equal(seenW.size, 3);
});

test('downNeeded_21Barrels_17', () => assert.equal(downNeeded(21), 17));
test('downNeeded_35Pieces_28', () => assert.equal(downNeeded(35), 28));   // 0.8 * 35 = 28.000000000000004
test('downNeeded_10Pieces_8', () => assert.equal(downNeeded(10), 8));
test('downNeeded_OnePiece_1', () => assert.equal(downNeeded(1), 1));

test('isDestroyed_BelowThreshold_False', () => {
  assert.equal(isDestroyed({ mode: 'barrels', down: 16, total: 21, towerFell: false }), false);
});
test('isDestroyed_AtThreshold_True', () => {
  assert.equal(isDestroyed({ mode: 'barrels', down: 17, total: 21, towerFell: false }), true);
  assert.equal(isDestroyed({ mode: 'domino', down: 28, total: 35, towerFell: false }), true);
});
test('isDestroyed_NoPieces_False', () => {
  assert.equal(isDestroyed({ mode: 'barrels', down: 0, total: 0, towerFell: false }), false);
});
test('isDestroyed_JengaAllPulledTowerStanding_False', () => {
  assert.equal(isDestroyed({ mode: 'jenga', down: 54, total: 54, towerFell: false }), false);
});
test('isDestroyed_JengaTowerFell_True', () => {
  assert.equal(isDestroyed({ mode: 'jenga', down: 0, total: 54, towerFell: true }), true);
});

test('RANDOM_ExcludedWeapons_AreRealWeaponButtons', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const w of RANDOM.excludedWeapons) assert.match(html, new RegExp(`data-type="${w}"`), w);
});
test('RANDOM_Threshold_EightyPercent', () => assert.equal(RANDOM.threshold, 0.8));
```

- [ ] **Step 2: Run it and confirm it fails.**

Run: `node --test test/random-mode.test.mjs`
Expected: FAIL with `Cannot find module '../ui/random-mode.js'`.

- [ ] **Step 3: Implement.** Create `ui/random-mode.js`:

```js
// Random mode (#115): the game picks a random target and a random weapon; when the target counts
// as destroyed (80 % of the pieces down, on Jenga the tower fallen) the next random pair comes.
// The same target or weapon never comes twice in a row. Pure rules, no DOM, no THREE; index.html
// reads the pools from the buttons and passes Math.random as rng.
// Spec: docs/superpowers/specs/2026-12-02-issue-115-random-mode-design.md

export const RANDOM = {
  threshold: 0.8,    // share of the pieces down that counts as destroyed
  bannerMs: 1800,    // "Destroyed!" shows this long, then the next pair is set up
  pairMs: 1500,      // the "🎲 Target · Weapon" line
  // weapons that cannot knock a target down by being fired: paintball only paints, magneto needs
  // the button held, harpoon and heavy net need reeling in
  excludedWeapons: ['paintball', 'magneto', 'harpoon', 'net'],
};

// one item of the pool other than last (the pool's only item if it has just one)
export function pickOther(pool, last, rng) {
  if (!pool.length) throw new Error('random mode: empty pool');
  const options = pool.length > 1 ? pool.filter((item) => item !== last) : pool;
  return options[Math.floor(rng() * options.length)];
}

// the visible weapons without the excluded ones, in button order; only excluded ones visible → those
export function weaponPool(weapons, visible = weapons) {
  const shown = weapons.filter((w) => visible.includes(w));
  const playable = shown.filter((w) => !RANDOM.excludedWeapons.includes(w));
  return playable.length ? playable : shown;
}

export function nextPair({ targets, weapons, last, rng }) {
  const target = pickOther(targets, last?.target, rng);
  const weapon = pickOther(weapons, last?.weapon, rng);
  return { target, weapon };
}

// pieces that must be down; the epsilon keeps 0.8 * 35 = 28.000000000000004 at 28
export function downNeeded(total) {
  return Math.ceil(RANDOM.threshold * total - 1e-9);
}

// Jenga counts pulled blocks as down, so there the round ends when the tower falls
export function isDestroyed({ mode, down, total, towerFell }) {
  if (mode === 'jenga') return Boolean(towerFell);
  return total > 0 && down >= downNeeded(total);
}
```

- [ ] **Step 4: Run the tests.**

Run: `node --test test/random-mode.test.mjs`. Expected: 25 pass. Then run `node --test test/*.test.mjs`. Expected: all pass (433 plus 25).

- [ ] **Step 5: Commit.**

```bash
git add ui/random-mode.js test/random-mode.test.mjs
git commit -m "feat(modes): random mode rules (#115)"
```

### Task 2: Extract `selectTarget(mode)`

This is a pure refactor with no behaviour change. Random mode needs to switch the target without a click.

**Files:**
- Modify: `index.html`, the `targetEl.addEventListener('click', …)` handler (right after `fitCamera()`, before `setupBarrels();`)

**Interfaces:**
- Produces: `selectTarget(mode)`. It sets `targetMode`, marks the button `sel` and calls `reset()`. It always rebuilds, even for the same mode.

- [ ] **Step 1: Replace the handler.** Old code:

```js
targetEl.addEventListener('click', (e) => {
  if (autoPlay) return;
  const btn = e.target.closest('button');
  if (!btn || btn.dataset.mode === targetMode) return;
  targetMode = btn.dataset.mode;
  for (const b of targetEl.querySelectorAll('button')) b.classList.toggle('sel', b.dataset.mode === targetMode);
  reset();
});
```

New code:

```js
function selectTarget(mode) {
  targetMode = mode;
  for (const b of targetEl.querySelectorAll('button')) b.classList.toggle('sel', b.dataset.mode === targetMode);
  reset();
}
targetEl.addEventListener('click', (e) => {
  if (autoPlay) return;
  const btn = e.target.closest('button');
  if (!btn || btn.dataset.mode === targetMode) return;
  selectTarget(btn.dataset.mode);
});
```

- [ ] **Step 2: Run the tests.** Run `node --test test/*.test.mjs`. Expected: all pass. Then serve the repo (`python3 -m http.server 8773`), click two targets in a browser and check that each one builds. Stop the server by port (`ss -ltnp 'sport = :8773'`, then kill that pid; never `pkill -f`).

- [ ] **Step 3: Commit.**

```bash
git add index.html
git commit -m "refactor(targets): selectTarget(mode) out of the target click handler (#115)"
```

### Task 3: 🎲 button, banner and round loop in the game

**Files:**
- Modify: `index.html`. The changes:
  - CSS (`#mob-bar` block, and a new `#random-msg`)
  - `#mob-bar` markup and a new `#random-msg` div
  - the import list
  - the `#ammo` click handler
  - the weapon keydown handler
  - `updateAutoPlay`
  - a new "Random mode" block after the Auto-play click listener
  - one call in the loop

**Interfaces:**
- Consumes from Task 1: `RANDOM`, `nextPair`, `weaponPool`, `isDestroyed`.
- Consumes from Task 2: `selectTarget(mode)`.
- Consumes these existing functions and state:
  - `setAmmo(type)`
  - `buttonName(btn)` (a function declaration in the mobile section, so it is hoisted)
  - `jengaShoot`, `syncJengaToggle()`, `jengaOver`
  - `barrels`, `targetEl`, `ammoEl`, `autoPlay`
- Produces: `randomMode`, `randomAdvancing`, `startRandomMode()`, `stopRandomMode()`, `nextRandomPair()`, `updateRandomMode()`, `shownWeapons()`.

- [ ] **Step 1: Import.** After the line `import { visibleActions, CUT_KEY, shownNumbers, numberRowShown } from './ui/actions.js';`, add:

```js
import { RANDOM, nextPair, weaponPool, isDestroyed } from './ui/random-mode.js';
```

- [ ] **Step 2: Markup.** In `#mob-bar`, after `<button id="mob-jenga-shoot" hidden>🔫 Shoot</button>`, add:

```html
  <button id="mob-random" type="button" aria-pressed="false" title="Random mode: a random target and weapon, the next pair when 80 % is down">🎲</button>
```

After `<div id="rec-msg" role="status" aria-live="polite" hidden></div>`, add:

```html
<div id="random-msg" role="status" aria-live="polite" hidden></div>
```

- [ ] **Step 3: CSS.** After the rule `#mob-bar #mob-rec.rec { … }`, add:

```css
  #mob-bar #mob-random { min-width: 38px; }
  #mob-bar #mob-random[aria-pressed="true"] { background: rgba(245,239,228,0.28); border-color: rgba(245,239,228,0.7); }   /* like #autoplay.active (#115) */
  #random-msg { position: fixed; left: 50%; top: 38%; transform: translate(-50%, -50%); max-width: calc(100% - 32px); padding: 12px 22px; border-radius: 10px; background: rgba(26,22,17,0.88); border: 1px solid rgba(245,239,228,0.3); color: #f5efe4; font-size: 24px; font-weight: 700; letter-spacing: 1px; text-align: center; white-space: nowrap; overflow: hidden; text-overflow: ellipsis; pointer-events: none; z-index: 20; }
  #random-msg[hidden] { display: none; }
```

- [ ] **Step 4: Random mode block.** Directly after the Auto-play click listener (the `autoPlayEl.addEventListener('click', …);` that ends with `autoPlayEl.classList.add('active');\n});`) and before `// ---------- Loop ----------`, add:

```js
// ---------- Random mode (#115): random target + weapon, the next pair when the target is destroyed ----------
// Rules in ui/random-mode.js. The pools are read from the buttons every round, so new targets join
// by themselves. A manual pick ends the mode (#target / #ammo handlers, weapon keys); the picks
// made here go through selectTarget/setAmmo directly and do not.
let randomMode = false, randomAdvancing = false, randomTimer = 0, randomMsgTimer = 0;
const randomBtn = document.getElementById('mob-random');
const randomMsg = document.getElementById('random-msg');
function randomNotice(text, ms) {
  randomMsg.textContent = text; randomMsg.hidden = false;
  clearTimeout(randomMsgTimer);
  randomMsgTimer = setTimeout(() => { randomMsg.hidden = true; }, ms);
}
function shownTargets() {
  return [...targetEl.querySelectorAll('button[data-mode]')].filter((b) => !b.hidden).map((b) => b.dataset.mode);
}
function allWeapons() {
  return [...ammoEl.querySelectorAll('button[data-type]')].map((b) => b.dataset.type);
}
function shownWeapons() {
  return [...ammoEl.querySelectorAll('button[data-type]')].filter((b) => !b.hidden).map((b) => b.dataset.type);
}
function nextRandomPair() {
  randomAdvancing = false;
  const last = { target: targetMode, weapon: ammoType };
  const pair = nextPair({ targets: shownTargets(), weapons: weaponPool(allWeapons(), shownWeapons()), last, rng: Math.random });
  setAmmo(pair.weapon);
  selectTarget(pair.target);
  if (pair.target === 'jenga') { jengaShoot = true; syncJengaToggle(); }   // the random weapon, not push mode
  randomNotice(`🎲 ${buttonName(targetEl.querySelector('button.sel'))} · ${buttonName(ammoEl.querySelector('button.sel'))}`, RANDOM.pairMs);
}
function paintRandomButton() {
  randomBtn.setAttribute('aria-pressed', String(randomMode));
}
function startRandomMode() {
  randomMode = true;
  paintRandomButton();
  nextRandomPair();
}
function stopRandomMode() {
  if (!randomMode) return;
  randomMode = randomAdvancing = false;
  clearTimeout(randomTimer);
  paintRandomButton();
}
// every frame, before updateAutoPlay: a destroyed target shows the banner, then the next pair
function updateRandomMode() {
  if (!randomMode || randomAdvancing) return;
  const down = barrels.filter((b) => b.down).length;
  if (!isDestroyed({ mode: targetMode, down, total: barrels.length, towerFell: jengaOver })) return;
  randomAdvancing = true;
  randomNotice('💥 Destroyed!', RANDOM.bannerMs);
  randomTimer = setTimeout(nextRandomPair, RANDOM.bannerMs);
}
randomBtn.addEventListener('click', () => {
  if (randomMode) stopRandomMode(); else startRandomMode();
  randomBtn.blur();   // Space/Enter must not re-trigger it
});
```

- [ ] **Step 5: #114 weapon visibility.** Run `ls ui/weapon-visibility.js`.
  - If the file exists (#114 has landed), read its exports and the state `index.html` keeps for it. Then replace the body of `shownWeapons()` so it returns that module's visible-weapon list, for example `return visibleWeapons(<the #114 state already in index.html>);`, and add the import next to the `./ui/random-mode.js` import. Leave `weaponPool(allWeapons(), shownWeapons())` as it is.
  - If the file does not exist, keep the DOM version from Step 4. It already respects buttons that #114 hides later with `hidden`.

- [ ] **Step 6: Manual picks end the mode.**
  - Target picks: in the `#target` click handler from Task 2, add `stopRandomMode();   // a manual pick ends random mode (#115)` on the line before `selectTarget(btn.dataset.mode);`.
  - Weapon buttons: in the `#ammo` click handler, change `if (btn) setAmmo(btn.dataset.type);` to:

```js
  if (!btn) return;
  stopRandomMode();   // a manual pick ends random mode (#115)
  setAmmo(btn.dataset.type);
```

  - Weapon keys: in the main keydown handler (the one that starts with `const k = e.key.toLowerCase();` and `if (autoPlay && k !== 'r') return;`), add right after that `autoPlay` line:

```js
  const ammoBefore = ammoType;
```

  and as the last statement of the same handler, after the `if (e.key === 'Shift' && !quakeActive) …` line:

```js
  if (ammoType !== ammoBefore) stopRandomMode();   // a weapon key ends random mode (#115)
```

- [ ] **Step 7: Auto-Play across rounds.** In `updateAutoPlay(now)`, replace:

```js
  if (barrels.filter(b => b.down).length === barrels.length) { stopAutoPlay(); return; }
```

with:

```js
  if (randomAdvancing) return;   // #115: the next random pair is on its way
  if (!randomMode && barrels.filter(b => b.down).length === barrels.length) { stopAutoPlay(); return; }
```

- [ ] **Step 8: Loop call.** In the frame loop, change:

```js
  if (camCfg[targetMode].support) barrelSupport.tick(now, barrels);
  updateAutoPlay(now);
```

to:

```js
  if (camCfg[targetMode].support) barrelSupport.tick(now, barrels);
  updateRandomMode();
  updateAutoPlay(now);
```

- [ ] **Step 9: Run the tests.** Run `node --test test/*.test.mjs`. Expected: all pass.

- [ ] **Step 10: Manual and visual check.** This is the screenshot gate before merge. Serve the repo on port 8773 and use headless Chromium (`--use-gl=swiftshader --enable-unsafe-swiftshader`). Give every Playwright call its own `timeout=`.
  1. At 1280×720, click `#mob-random`. Expect:
     - `aria-pressed="true"`
     - the banner `🎲 <Target> · <Weapon>`
     - `#mob-target-name` and `#mob-weapon-name` showing the new pair
     - no console errors

     Take a screenshot.
  2. With random mode on, click `#autoplay`. Wait (timeout 90 s) until `#random-msg` shows `Destroyed!`, and take a screenshot of the banner. Then check that within 3 s:
     - `#mob-target-name` has changed
     - 🎲 is still lit
     - `#autoplay` still has the class `active`

     If the round never ends on the drawn target, turn 🎲 off and on once (the skip) and wait again.
  3. Click any weapon button. Expect 🎲 `aria-pressed="false"`.
  4. At 390×844, check the top bar with 🎲 lit: no button cut off so far that 🎯 or 💥 lose their names entirely, and the banner fits. Take a screenshot.

  Stop the server by port afterwards. Attach the screenshots to the PR.

- [ ] **Step 11: Commit.**

```bash
git add index.html
git commit -m "feat(modes): random target and weapon mode with a 🎲 toggle (#115)"
```

### Task 4: Docs, hint text and i18n

**Files:**
- Modify: `index.html` (hint text), `README.md`, `CHANGELOG.md`
- Modify only if #113 has landed: the game's strings table (en + de)

- [ ] **Step 1: Hint text** in `index.html` `#hint`:
  - In `.hint-desk`, after the sentence about `🎯 and 💥 (top left) pick target and weapon, the keys still work`, add ` · 🎲 (top left) = random mode: random target and weapon, the next pair when 80 % is down`.
  - In `.hint-touch`, before ` · Jenga: hold a block to push it out`, add ` · 🎲 picks a random target and weapon, the next pair comes at 80 % down`.

- [ ] **Step 2: README.**
  - In the desktop "How to Play" table, after the **Switch target** row, add:
    `| **Random mode** | The 🎲 button in the top bar picks a random target and a random weapon. When 80 % of the pieces are down (Jenga: when the tower falls), "Destroyed!" shows and the next pair comes; the same target or weapon never comes twice in a row. Paintball, Magneto, Harpoon and Heavy net are left out. Picking a target or weapon yourself ends the mode; 🎲 off and on again skips a pair. Works with Auto-Play |`
  - In the phone table, after **Switch weapon / target**, add:
    `| **Random mode** | Tap 🎲 in the top bar; tap it again to stop |`

- [ ] **Step 3: CHANGELOG.** Make this the first line under `## [Unreleased]` → `### Added`:
  `- Random mode: the 🎲 button in the top bar picks a random target and weapon; when 80 % of the pieces are down (on Jenga when the tower falls) a "Destroyed!" banner shows and the next random pair comes by itself, never the same target or weapon twice in a row; a manual pick ends it, Auto-Play keeps playing across rounds (#115)`

- [ ] **Step 4: i18n (#113).** Run `ls i18n.js` and look for the game's strings table (#113 adds one with `en` and `de`).
  - If it exists, add these keys to **both** languages and use the table's lookup function and markup convention (for example a `data-i18n` attribute) where the strings appear. The hint keys only apply if #113 moved the hint text into the table.
  - If it does not exist, leave the English strings inline.

| key | en | de |
|---|---|---|
| `random.title` | Random mode: a random target and weapon, the next pair when 80 % is down | Zufallsmodus: zufälliges Ziel und zufällige Waffe, das nächste Paar, wenn 80 % unten sind |
| `random.destroyed` | 💥 Destroyed! | 💥 Zerstört! |
| `hint.random.desk` | 🎲 (top left) = random mode: random target and weapon, the next pair when 80 % is down | 🎲 (oben links) = Zufallsmodus: zufälliges Ziel und zufällige Waffe, das nächste Paar bei 80 % unten |
| `hint.random.touch` | 🎲 picks a random target and weapon, the next pair comes at 80 % down | 🎲 wählt zufällig Ziel und Waffe, das nächste Paar kommt bei 80 % unten |

  The pair line `🎲 <Target> · <Weapon>` needs no key: `buttonName()` reads the (translated) button text. When the language changes, `#mob-random`'s `title` must follow, the same way #113 handles the other `title`s.

- [ ] **Step 5: Run all tests.** Run `node --test test/*.test.mjs`. Expected: all pass.

- [ ] **Step 6: Commit.**

```bash
git add index.html README.md CHANGELOG.md
git commit -m "docs(modes): random mode in README, CHANGELOG and hint (#115)"
```

If Step 4 changed a strings file, add that file to the same commit.
