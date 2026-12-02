# NEW Badge Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Mark targets and weapons added in the last 30 days with a NEW / NEU badge on their buttons, and put a dot on the 🎯 and 💥 buttons while something new in that list has not been picked yet. A pick (click, hotkey, random mode) removes the badge for good (`localStorage`).

**Architecture:** A pure module `ui/whats-new.js` holds the added dates, `isNew(added, id, today, seen)` and the seen-set storage helpers (store and `today` are injected). `index.html` loads the seen sets, records a pick in `selectTarget` / `setAmmo`, and `syncNewBadges()` toggles a class and a `data-badge` attribute on the buttons; CSS draws the badge and the dots as `::after` pseudo-elements, so the i18n `textContent` writes and `buttonName()` never see it.

**Tech Stack:** Vanilla ES modules, three.js 0.160 (import map in `index.html`), crashcat physics (untouched), `node --test`, headless Chromium + Playwright for the browser check.

**Spec:** `docs/superpowers/specs/2026-12-02-issue-120-new-badge-design.md`

## Global Constraints

- No new dependencies; no build step. `ui/whats-new.js` imports nothing (no THREE, no DOM); `localStorage` and `today` come in as parameters.
- Dates are `YYYY-MM-DD` strings compared as UTC day numbers. `isNew` is true for `0 <= today - added <= 30`; a missing, malformed or future date is never new.
- `localStorage` keys `barrel-blast-seen-targets` and `barrel-blast-seen-weapons`, each a JSON array of ids. Every storage access is in try/catch (pattern of `ui/weapon-visibility.js`); the game must work with storage blocked.
- The badge is **never a child element**: `applyI18n` rewrites `textContent` of every `data-i18n` element (target buttons carry it on the button itself) and `buttonName()` reads `textContent`. Use `is-new` + `data-badge` + CSS `::after` only. Do not touch the target or weapon button markup.
- Do not change the phone rule `.ammo button span:not(.dot):not(.nm) { display: none; }` (`test/strings-markup.test.mjs` pins it).
- Badge text via the i18n table: key `badge.new` in `PAIRS` of `ui/strings.js`, called as `tr('badge.new')` and repeated through `relabel()`. German in Swiss spelling.
- A weapon hidden in ⚙ settings (#114) must not light the 💥 dot: use `isWeaponVisible(hiddenWeapons, id)`.
- Docs in English; CHANGELOG under `## [Unreleased]` → `### Added`.
- Every commit ends with the repo's usual trailer lines if the session provides them.

## Review Focus

- **TDZ on start-up**: `selectTarget` (line ~1580) and `setAmmo` (~1696) call `markSeen`, which may call `syncNewBadges`, which reads `hiddenWeapons` (a `let` at ~1712). `markSeen` therefore calls `syncNewBadges()` only after `newBadgesReady = true`, set right after the initial `relabel()` just before `animate()` (Task 2 Step 6). A sync call earlier throws `ReferenceError`.
- **Badge wiped or leaking into names**: a child span would be erased by `applyI18n` and would show up in the 🎯 label and the random-mode notice. The check in Task 3 switches EN to DE and back and reads `#mob-target-name`.
- **Dot clipped**: `#mob-bar button` has `overflow: hidden`; the dot must be absolutely positioned inside the button box (`position: relative` on the button). Check at 360 px.
- **Phone sheet**: the `::after` badge must show in the 💥 sheet at 150 px columns without breaking the grid, and the hotkey spans must stay hidden.
- **Hidden weapon**: hiding the only new weapon in ⚙ removes the 💥 dot; showing it brings it back (`commitHidden` calls `syncNewBadges`).
- **Random mode counts as a pick**: `nextRandomPair` goes through `setAmmo` / `selectTarget`, so no extra code; Task 3 checks it.
- **Enforcement test**: `OLD_TARGETS` / `OLD_WEAPONS` in `test/whats-new.test.mjs` are frozen lists of today's undated ids. Never add an id to them later; add a line to `ui/whats-new.js` instead.
- **Bridges (#116)**: if it is merged when this runs, its two ids must get lines (Task 2 Step 7), otherwise the enforcement test fails on purpose.

---

### Task 1: Pure module, strings key, tests

**Files:**
- Create: `ui/whats-new.js`
- Create: `test/whats-new.test.mjs`
- Modify: `ui/strings.js` (one line in `PAIRS`)

**Interfaces:**
- Consumes: nothing (Node's `fs` only in the test, to read `index.html`).
- Produces: `NEW_DAYS`, `STORAGE_KEYS`, `TARGETS_ADDED`, `WEAPONS_ADDED`, `todayIso(now)`, `isNew(added, id, today, seen)`, `newIds(added, ids, today, seen)`, `withSeen(seen, id)`, `parseSeen(text)`, `loadSeen(store, key)`, `saveSeen(store, key, seen)`; string key `badge.new`.

- [ ] **Step 1: Write the failing test** — `test/whats-new.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  NEW_DAYS, STORAGE_KEYS, TARGETS_ADDED, WEAPONS_ADDED, todayIso, isNew, newIds, withSeen,
  parseSeen, loadSeen, saveSeen,
} from '../ui/whats-new.js';
import { STRINGS } from '../ui/strings.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const none = () => new Set();
const ADDED = { domino: '2026-12-01', jenga: '2026-11-15' };

test('NEW_DAYS_Spec_Thirty', () => { assert.equal(NEW_DAYS, 30); });

test('isNew_AddedYesterday_True', () => { assert.equal(isNew(ADDED, 'domino', '2026-12-02', none()), true); });
test('isNew_AddedToday_True', () => { assert.equal(isNew(ADDED, 'domino', '2026-12-01', none()), true); });
test('isNew_ExactlyThirtyDaysOld_True', () => { assert.equal(isNew({ a: '2026-11-02' }, 'a', '2026-12-02', none()), true); });
test('isNew_ThirtyOneDaysOld_False', () => { assert.equal(isNew({ a: '2026-11-02' }, 'a', '2026-12-03', none()), false); });
test('isNew_AcrossYearBoundary_CountsRealDays', () => {
  assert.equal(isNew({ a: '2026-12-20' }, 'a', '2027-01-10', none()), true);    // 21 days
  assert.equal(isNew({ a: '2026-12-20' }, 'a', '2027-01-20', none()), false);   // 31 days
});
test('isNew_LeapDayInRange_CountsRealDays', () => {
  assert.equal(isNew({ a: '2028-02-10' }, 'a', '2028-03-11', none()), true);    // 30 days (2028 is a leap year)
  assert.equal(isNew({ a: '2028-02-10' }, 'a', '2028-03-12', none()), false);
});
test('isNew_AlreadySeen_False', () => { assert.equal(isNew(ADDED, 'domino', '2026-12-02', new Set(['domino'])), false); });
test('isNew_FutureDate_False', () => { assert.equal(isNew(ADDED, 'domino', '2026-11-30', none()), false); });
test('isNew_UnknownId_False', () => { assert.equal(isNew(ADDED, 'barrels', '2026-12-02', none()), false); });
test('isNew_MalformedDates_False', () => {
  assert.equal(isNew({ a: 'soon' }, 'a', '2026-12-02', none()), false);
  assert.equal(isNew(ADDED, 'domino', 'today', none()), false);
  assert.equal(isNew(ADDED, 'domino', undefined, none()), false);
});

test('newIds_MixedList_KeepsOrderAndOnlyNewOnes', () => {
  assert.deepEqual(newIds(ADDED, ['barrels', 'jenga', 'domino'], '2026-12-02', none()), ['jenga', 'domino']);
  assert.deepEqual(newIds(ADDED, ['barrels', 'jenga', 'domino'], '2026-12-02', new Set(['jenga'])), ['domino']);
  assert.deepEqual(newIds(ADDED, [], '2026-12-02', none()), []);
});

test('withSeen_Always_ReturnsNewSetAndKeepsTheOld', () => {
  const seen = new Set(['a']);
  const next = withSeen(seen, 'b');
  assert.deepEqual([...seen], ['a']);
  assert.deepEqual([...next], ['a', 'b']);
});

test('todayIso_LocalCalendarDay_PaddedIsoString', () => {
  assert.equal(todayIso(new Date(2026, 11, 2, 23, 59)), '2026-12-02');
  assert.equal(todayIso(new Date(2027, 0, 5, 0, 1)), '2027-01-05');
});

test('parseSeen_ValidArray_Set', () => { assert.deepEqual([...parseSeen('["a","b"]')], ['a', 'b']); });
test('parseSeen_Garbage_EmptySet', () => {
  for (const bad of [null, undefined, '', 'nope', '{}', '42', '[1,{"x":1},null]']) assert.equal(parseSeen(bad).size, 0, String(bad));
});
test('parseSeen_MixedArray_KeepsOnlyStrings', () => { assert.deepEqual([...parseSeen('["a",1,"b"]')], ['a', 'b']); });

function fakeStore(initial = {}) {
  const data = { ...initial };
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}
test('saveSeen_ThenLoadSeen_RoundTrips', () => {
  const store = fakeStore();
  saveSeen(store, STORAGE_KEYS.targets, new Set(['domino', 'cones']));
  assert.deepEqual([...loadSeen(store, STORAGE_KEYS.targets)], ['domino', 'cones']);
  assert.equal(loadSeen(store, STORAGE_KEYS.weapons).size, 0);
});
test('loadSeen_NoStore_EmptySet', () => { assert.equal(loadSeen(null, STORAGE_KEYS.targets).size, 0); });
test('loadSeenAndSaveSeen_ThrowingStore_DoNotThrow', () => {
  const store = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(loadSeen(store, STORAGE_KEYS.targets).size, 0);
  assert.doesNotThrow(() => saveSeen(store, STORAGE_KEYS.targets, new Set(['a'])));
  assert.doesNotThrow(() => saveSeen(null, STORAGE_KEYS.targets, new Set(['a'])));
});

test('STORAGE_KEYS_TwoDistinctKeys', () => {
  assert.equal(STORAGE_KEYS.targets, 'barrel-blast-seen-targets');
  assert.equal(STORAGE_KEYS.weapons, 'barrel-blast-seen-weapons');
});

test('badgeString_BothLocales_NewAndNeu', () => {
  assert.equal(STRINGS.en['badge.new'], 'NEW');
  assert.equal(STRINGS.de['badge.new'], 'NEU');
});

// ---- drift and enforcement: index.html is the source of truth for which ids exist ----
const modes = [...html.matchAll(/<button data-mode="([a-z]+)"/g)].map((m) => m[1]);
const types = [...html.matchAll(/<button data-type="([a-z0-9]+)"/g)].map((m) => m[1]);

// Frozen: the targets and weapons that existed, undated, when #120 shipped. NEVER add to these lists:
// a new target or weapon gets one line in ui/whats-new.js instead (spec, "Convention").
const OLD_TARGETS = ['barrels', 'woodbarrels', 'cards', 'bowling', 'fortress', 'colosseum', 'pyramid', 'gate', 'towergate',
  'archgate', 'doublegate', 'castlegate', 'castlegatesmall', 'cylinder', 'octagon', 'poletower', 'brickbox', 'bricktower',
  'spiral', 'spiraltower', 'frametower', 'frameblock', 'framehigh', 'framehall', 'crosses', 'eiffel'];
const OLD_WEAPONS = ['basketball', 'soccerball', 'tennisball', 'bowlingball', 'cannonball', 'medball', 'football', 'bomb',
  'grenade', 'paintball', 'dynamite', 'wrecking', 'hammer', 'spear', 'tire', 'anchor', 'crt', 'catapult', 'slingshot', 'f16',
  'harpoon', 'lightning', 'hurricane', 'magneto', 'laser', 'disruptor', 'sniper'];

test('indexHtml_ButtonLists_ParsedNonEmpty', () => {
  assert.ok(modes.length >= 33, `only ${modes.length} targets`);
  assert.ok(types.length >= 31, `only ${types.length} weapons`);
});
test('addedTables_EveryKey_IsARealButton', () => {
  for (const id of Object.keys(TARGETS_ADDED)) assert.ok(modes.includes(id), `TARGETS_ADDED.${id} is no data-mode`);
  for (const id of Object.keys(WEAPONS_ADDED)) assert.ok(types.includes(id), `WEAPONS_ADDED.${id} is no data-type`);
});
test('addedTables_EveryDate_ValidIsoNotBeforeFirstEntryWindow', () => {
  for (const d of [...Object.values(TARGETS_ADDED), ...Object.values(WEAPONS_ADDED)]) {
    assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(d >= '2026-11-02', d);
  }
});
test('everyTarget_OldOrHasAWhatsNewLine', () => {
  for (const id of modes) assert.ok(OLD_TARGETS.includes(id) || id in TARGETS_ADDED, `new target "${id}": add a line to TARGETS_ADDED in ui/whats-new.js`);
});
test('everyWeapon_OldOrHasAWhatsNewLine', () => {
  for (const id of types) assert.ok(OLD_WEAPONS.includes(id) || id in WEAPONS_ADDED, `new weapon "${id}": add a line to WEAPONS_ADDED in ui/whats-new.js`);
});
test('oldLists_NeverOverlapTheAddedTables', () => {
  for (const id of OLD_TARGETS) assert.ok(!(id in TARGETS_ADDED), id);
  for (const id of OLD_WEAPONS) assert.ok(!(id in WEAPONS_ADDED), id);
});
```

- [ ] **Step 2: Run it, expect failure** — `node --test test/whats-new.test.mjs` → fails with `Cannot find module '../ui/whats-new.js'`.

- [ ] **Step 3: Write the module** — `ui/whats-new.js`:

```js
// Which targets and weapons are new (#120). Pure: no DOM, no THREE; the store and "today" are passed in.
// CONVENTION: every new target (data-mode) or weapon (data-type) adds ONE line below with the day it
// was merged (YYYY-MM-DD). test/whats-new.test.mjs fails for a button that is neither listed here nor in
// its frozen list of old ids. Lines may stay after the 30 days; they simply stop counting.
// Spec: docs/superpowers/specs/2026-12-02-issue-120-new-badge-design.md
export const NEW_DAYS = 30;
export const STORAGE_KEYS = Object.freeze({
  targets: 'barrel-blast-seen-targets',
  weapons: 'barrel-blast-seen-weapons',
});

// target mode -> day added
export const TARGETS_ADDED = Object.freeze({
  jenga: '2026-11-15',
  chimney: '2026-11-24',
  demolition: '2026-11-26',
  demolitionwide: '2026-11-26',
  cones: '2026-11-30',
  tyres: '2026-11-30',
  domino: '2026-12-01',
});

// weapon type -> day added
export const WEAPONS_ADDED = Object.freeze({
  remotecharge: '2026-11-24',
  timedcharge: '2026-11-24',
  net: '2026-11-24',
  cutcharge: '2026-11-26',
});

// 'YYYY-MM-DD' -> whole UTC days since the epoch; NaN for anything else
function dayNumber(iso) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(String(iso));
  return m ? Math.floor(Date.UTC(+m[1], +m[2] - 1, +m[3]) / 86400000) : NaN;
}

// The player's local calendar day as 'YYYY-MM-DD'.
export function todayIso(now = new Date()) {
  const pad = (n) => String(n).padStart(2, '0');
  return `${now.getFullYear()}-${pad(now.getMonth() + 1)}-${pad(now.getDate())}`;
}

// New = listed in `added`, not in `seen`, and 0..NEW_DAYS days old. A future or malformed date is never new.
export function isNew(added, id, today, seen) {
  if (seen.has(id)) return false;
  const age = dayNumber(today) - dayNumber(added[id]);   // NaN when either date is missing or malformed
  return age >= 0 && age <= NEW_DAYS;
}

export function newIds(added, ids, today, seen) {
  return ids.filter((id) => isNew(added, id, today, seen));
}

export function withSeen(seen, id) {
  return new Set(seen).add(id);
}

// Tolerant: anything unusable means "nothing seen yet".
export function parseSeen(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return new Set(); }
  return Array.isArray(data) ? new Set(data.filter((id) => typeof id === 'string')) : new Set();
}

export function loadSeen(store, key) {
  if (!store) return new Set();
  try { return parseSeen(store.getItem(key)); } catch (e) { return new Set(); }
}

export function saveSeen(store, key, seen) {
  if (!store) return;
  try { store.setItem(key, JSON.stringify([...seen])); } catch (e) { /* storage blocked or full: the badge returns next visit */ }
}
```

- [ ] **Step 4: Add the string** — in `ui/strings.js`, directly under the `// HUD` block's last line (`'hud.shots': …`), add a new commented group:

```js
  // badges (#120)
  'badge.new': ['NEW', 'NEU'],
```

- [ ] **Step 5: Run the tests** — `node --test test/whats-new.test.mjs test/strings.test.mjs test/strings-markup.test.mjs` → all pass. If `everyTarget_OldOrHasAWhatsNewLine` or the weapon twin fails, `index.html` has a button the plan did not know (a merged PR since): add its line to `ui/whats-new.js` with its merge day (CHANGELOG or its spec date), never to `OLD_*`. Then `node --test test/*.test.mjs` → all pass.

- [ ] **Step 6: Commit**

```bash
git add ui/whats-new.js ui/strings.js test/whats-new.test.mjs
git commit -m "feat(ui): whats-new module with added dates and isNew (#120)"
```

---

### Task 2: Badge, dot and pick recording in `index.html`

**Files:**
- Modify: `index.html` (import, CSS, one JS section, `selectTarget`, `setAmmo`, `commitHidden`, `relabel`, start-up)
- Modify: `test/whats-new.test.mjs` (wiring tests)
- Modify: `ui/whats-new.js` (only if #116 is merged, Step 7)

**Interfaces:**
- Consumes: `isNew`, `todayIso`, `withSeen`, `loadSeen`, `saveSeen`, `STORAGE_KEYS`, `TARGETS_ADDED`, `WEAPONS_ADDED` from Task 1; `safeStorage()`, `hiddenWeapons`, `isWeaponVisible` (#114); `tr` (#113); `targetEl`, `ammoEl`.
- Produces: classes `is-new` (buttons) and `has-new` (`#mob-target`, `#mob-weapon`), attribute `data-badge`, functions `markSeen(kind, id)` and `syncNewBadges()`.

- [ ] **Step 1: Write the failing wiring tests** — append to `test/whats-new.test.mjs`:

```js
// ---- wiring in index.html (text checks, like test/strings-markup.test.mjs) ----
test('indexHtml_Imports_WhatsNewModule', () => {
  assert.match(html, /import \{[^}]*\bisNew\b[^}]*\} from '\.\/ui\/whats-new\.js';/);
});
test('indexHtml_BadgeCss_PseudoElementsNotSpans', () => {
  assert.ok(html.includes('.target button.is-new::after, .ammo button.is-new::after'));
  assert.ok(html.includes('content: attr(data-badge)'));
  assert.ok(html.includes('#mob-target.has-new::after, #mob-weapon.has-new::after'));
  assert.ok(html.includes('.ammo button span:not(.dot):not(.nm) { display: none; }'), 'phone rule unchanged');
});
test('indexHtml_SelectionPaths_RecordThePick', () => {
  assert.match(html, /function selectTarget\(mode\) \{[\s\S]*?markSeen\('targets', mode\);/);
  assert.match(html, /function setAmmo\(type\) \{[\s\S]*?markSeen\('weapons', type\);/);
});
test('indexHtml_SyncNewBadges_RunsOnRelabelAndWeaponVisibility', () => {
  assert.match(html, /function relabel\(\) \{[\s\S]*?syncNewBadges\(\);[\s\S]*?\n\}/);
  assert.match(html, /function commitHidden\(next\) \{[\s\S]*?syncNewBadges\(\);[\s\S]*?\n\}/);
  assert.match(html, /relabel\(\);\s*applyWeaponVisibility\(\);\s*newBadgesReady = true;\s*syncNewBadges\(\);\s*animate\(\);/);
});
test('indexHtml_NewBadgeText_FromTheStringTable', () => {
  assert.ok(html.includes("tr('badge.new')"));
});
test('indexHtml_WeaponDot_IgnoresHiddenWeapons', () => {
  assert.match(html, /isWeaponVisible\(hiddenWeapons, id\)/);
});
test('indexHtml_BadgeIsNeverAChildElement', () => {
  assert.ok(!/classList\.add\('new'|createElement\('span'\)[^;]*badge/.test(html));
});
```

The existing test `indexHtml_LanguageChange_Relabels` in `test/strings-markup.test.mjs` pins the sequence `relabel(); applyWeaponVisibility(); animate();` and will fail after Step 6; update its regex there to `…applyWeaponVisibility();\s*newBadgesReady = true;\s*syncNewBadges();\s*animate\(\);` (the only edit to that file).

- [ ] **Step 2: Run, expect failure** — `node --test test/whats-new.test.mjs` → the wiring tests fail (no import, no CSS, no hooks yet).

- [ ] **Step 3: Import** — after the `./ui/weapon-visibility.js` import line (line ~467):

```js
import { STORAGE_KEYS, TARGETS_ADDED, WEAPONS_ADDED, todayIso, isNew, withSeen, loadSeen, saveSeen } from './ui/whats-new.js';
```

- [ ] **Step 4: CSS** — directly after the line `.ammo button[hidden], .ammo-group[hidden] { display: none; }   /* #114 */` (line ~83) add:

```css
  /* #120: NEW badge. A pseudo-element, never a child: applyI18n rewrites textContent and buttonName() reads it.
     data-badge carries the translated word; it is not a span, so the phone rule that hides hotkey spans leaves it alone. */
  .target button.is-new::after, .ammo button.is-new::after {
    content: attr(data-badge); display: inline-block; margin-left: 6px; padding: 1px 5px; border-radius: 8px;
    background: #ffd76e; color: #1a1611; font-size: 9px; font-weight: 700; letter-spacing: 0.8px; line-height: 1.3;
    vertical-align: middle; white-space: nowrap;
  }
  .ammo button.is-new::after { margin-left: auto; }   /* flex row: dot, name, hotkey, badge on the right */
  /* the dot sits inside the button box: #mob-bar button has overflow: hidden */
  #mob-target, #mob-weapon { position: relative; }
  #mob-target.has-new::after, #mob-weapon.has-new::after {
    content: ''; position: absolute; top: 3px; right: 3px; width: 7px; height: 7px; border-radius: 50%; background: #ffd76e;
  }
```

If `#mob-bar button` already sets `position`, keep a single declaration (read lines 147-153 first; it does not at the time of writing).

- [ ] **Step 5: State, `markSeen`, `syncNewBadges`** — insert this section directly above `function selectTarget(mode) {` (line ~1580), and call `markSeen` inside both selection functions:

```js
// ---------- What's new (#120): NEW badge on the buttons, a dot on 🎯 / 💥 (rules in ui/whats-new.js) ----------
const seen = { targets: loadSeen(safeStorage(), STORAGE_KEYS.targets), weapons: loadSeen(safeStorage(), STORAGE_KEYS.weapons) };
const ADDED = { targets: TARGETS_ADDED, weapons: WEAPONS_ADDED };
let newBadgesReady = false;   // syncNewBadges reads hiddenWeapons (a `let` further down): until start-up is done picks only record
// every selection (click, hotkey, random mode, ⚙ fallback) ends in selectTarget / setAmmo, so a pick is recorded here
function markSeen(kind, id) {
  if (seen[kind].has(id)) return;
  seen[kind] = withSeen(seen[kind], id);
  saveSeen(safeStorage(), STORAGE_KEYS[kind], seen[kind]);
  if (newBadgesReady) syncNewBadges();
}
function markButtons(list, attr, kind, countsForDot) {
  const today = todayIso();
  const word = tr('badge.new');
  let any = false;
  for (const b of list.querySelectorAll(`button[${attr}]`)) {
    const id = b.dataset[attr === 'data-mode' ? 'mode' : 'type'];
    const fresh = isNew(ADDED[kind], id, today, seen[kind]);
    b.classList.toggle('is-new', fresh);
    if (fresh) b.dataset.badge = word; else delete b.dataset.badge;
    if (fresh && countsForDot(id)) any = true;
  }
  return any;
}
function syncNewBadges() {
  const targetDot = markButtons(targetEl, 'data-mode', 'targets', () => true);
  const weaponDot = markButtons(ammoEl, 'data-type', 'weapons', (id) => isWeaponVisible(hiddenWeapons, id));   // hidden in ⚙ (#114): no dot
  document.getElementById('mob-target').classList.toggle('has-new', targetDot);
  document.getElementById('mob-weapon').classList.toggle('has-new', weaponDot);
}
```

In `selectTarget(mode)` add `markSeen('targets', mode);` as the line after `targetMode = mode;`. In `setAmmo(type)` add `markSeen('weapons', type);` as the line after `ammoType = type;`.

Note `markButtons` reads `dataset.mode` / `dataset.type` through the attribute name; keep it as above (one loop for both lists, no boolean flag argument beyond the `countsForDot` predicate).

- [ ] **Step 6: Hooks** — three edits:

1. `commitHidden(next)`: add `syncNewBadges();` after `applyWeaponVisibility();` (a hidden weapon leaves the dot count, a shown one rejoins).
2. `relabel()`: add `syncNewBadges();` after `syncSheetLabels();` (the badge word follows the EN/DE toggle). Add it directly, not guarded by `newBadgesReady`: `relabel()` first runs at start-up after every `const` exists.
3. Start-up, the final lines:

```js
addEventListener('gg-langchange', relabel);
relabel();
applyWeaponVisibility();
newBadgesReady = true;
syncNewBadges();
animate();
```

(`syncNewBadges()` again after `applyWeaponVisibility()`, because that call can `setAmmo` a fallback weapon and so mark it picked.)

- [ ] **Step 7: Bridges (#116)** — check whether `index.html` now contains `data-mode="towerbridge"` or `data-mode="goldengate"` (`grep -c 'data-mode="towerbridge"' index.html`). If yes, add to `TARGETS_ADDED` in `ui/whats-new.js` one line per id present, dated with that PR's merge day (read it from the CHANGELOG entry or `gh pr view`; if unknown use today's date), e.g. `towerbridge: '2026-12-03',`. If neither exists yet, add nothing: the enforcement test will force whoever merges #116 second to add the lines. Do not add `OLD_*` entries.

- [ ] **Step 8: Run the tests** — `node --test test/*.test.mjs` → all pass, including the updated `indexHtml_LanguageChange_Relabels`.

- [ ] **Step 9: Commit**

```bash
git add index.html ui/whats-new.js test/whats-new.test.mjs test/strings-markup.test.mjs
git commit -m "feat(ui): NEW badge on new targets and weapons, dot on the top bar (#120)"
```

---

### Task 3: Browser check, screenshots, docs

**Files:**
- Modify: `README.md`, `CHANGELOG.md`

**Interfaces:**
- Consumes: the finished game page.
- Produces: verified behaviour, screenshots for the PR, docs.

- [ ] **Step 1: Serve and script the check** — serve the repo root (`python3 -m http.server 8123` in the background; kill it by port afterwards, `ss -ltnp 'sport = :8123'`, never `pkill -f`) and run a Python Playwright script from the scratchpad against `http://localhost:8123/index.html` (the server and script as in the #114 plan, Task 4 Step 1: foreground, hard timeout, headless Chromium, 1280×720). Fix the clock so the check does not depend on the real date: `page.add_init_script` that replaces `Date` is heavy; instead set the seen keys and compare against what is new on the check day by reading `ui/whats-new.js` in the script (parse the two tables with a regex; compute the expected new ids for today with the same 0..30 rule) and assert against that. If nothing is new on the day the check runs (all entries older than 30 days), say so in the PR and use `page.clock.set_fixed_time("2026-12-02T12:00:00")` (Playwright 1.45+) before `goto`. Assertions, each on a fresh `localStorage` unless stated:
  1. Open `#mob-target`: every expected new target button has class `is-new` and `getComputedStyle(btn, '::after').content` is `"NEW"` (with quotes); a non-new button (`barrels`) has none. `#mob-target` has class `has-new`.
  2. Open `#mob-weapon`: the expected new weapons (`remotecharge`, `timedcharge`, `net`, `cutcharge` while in window) carry the badge; `#mob-weapon` has `has-new`.
  3. Click the `domino` target: its `is-new` class is gone; reload: still gone (`localStorage['barrel-blast-seen-targets']` contains `domino`). Others still badged. After picking every new target, `#mob-target` loses `has-new`.
  4. Press the weapon hotkey of a new weapon (read it from the button's hotkey span): badge gone, `#mob-weapon` dot follows the rule of assertion 3.
  5. Random mode: clear storage, click `#mob-random`; after the first pair the picked target and weapon (read from `#mob-target-name`, `#mob-weapon-name` / the selected buttons) have no `is-new`. Click `#mob-random` again to stop.
  6. Language: with badges visible switch to German (click the EN/DE toggle in `#game-nav`): `getComputedStyle(btn, '::after').content` is `"NEU"`; `#mob-target-name` text has no "NEU"/"NEW" in it; switch back: `"NEW"`.
  7. Settings: with every new weapon unpicked, open ⚙ and untick all four new weapons (they are in Explosives, Launchers): `#mob-weapon` loses `has-new`; tick one again: `has-new` is back.
  8. Phone (390×844, `has_touch`, `is_mobile`, then 360×640): open the 💥 sheet: badges visible on the new weapons, hotkey spans still `display: none`, no horizontal scroll (`document.documentElement.scrollWidth <= innerWidth`); the dot on `#mob-target` / `#mob-weapon` is fully inside the button (compare `getBoundingClientRect` of the pseudo-element is not available, so assert visually in Step 3); `#mob-bar` buttons are not pushed off the 360 px width.
  9. Storage blocked: init script `Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } })`: the page loads without console errors, badges show, picking a new item removes its badge for the visit.
  10. Corrupt storage: `localStorage.setItem('barrel-blast-seen-weapons', 'not json')` plus reload: no console error, badges as for a first visit.
  No `console.error` / `pageerror` in any step.

- [ ] **Step 2: Fix what fails** — fix the cause in `index.html` or `ui/whats-new.js`, not the check. If the same assertion fails after three attempts, stop and report what is going on.

- [ ] **Step 3: Screenshots (visual PR gate)** — with a fresh profile, take: (a) 1280×720 with the 🎯 list open showing NEW on Cones, Tyre Wall and Domino (or whichever are in window) and the dot on 🎯 / 💥 in the top bar; (b) 1280×720 with the 💥 list open showing the badge on Net / Remote charge / Cutting charge / Timed charge; (c) 390×844 phone with the 💥 sheet open; (d) 360×640 top bar only, dot visible on both buttons and nothing pushed off. Look at them: the badge must read clearly, not wrap the button onto two lines, and the dot must not be clipped. Attach or describe them in the PR.

- [ ] **Step 4: README** — in the table row that lists the 🎯 / 💥 pickers (the **Switch target** or **Switch ammo** row; `grep -n "Switch" README.md`), append before the closing `|`:

```
 · a gold NEW badge marks a target or weapon added in the last 30 days until you pick it, and a dot on 🎯 / 💥 says a new one is waiting (hidden weapons do not count)
```

Under the section that explains how to add a target or weapon, if README has one (`grep -n -i "add a target\|new target\|adding" README.md`), add one sentence: `Every new target or weapon also adds one line to ui/whats-new.js (a test fails without it).` If README has no such section, skip this sentence; the header comment of `ui/whats-new.js` and the failing test carry the rule.

- [ ] **Step 5: CHANGELOG** — first line under `## [Unreleased]` → `### Added`:

```
- NEW badge: targets and weapons added in the last 30 days carry a gold NEW (German NEU) badge in the 🎯 and 💥 lists, and a dot on the 🎯 / 💥 buttons says a new one has not been tried yet; picking it (click, key or random mode) removes the badge for good, weapons hidden in ⚙ do not count, and it is remembered in the browser (#120)
```

- [ ] **Step 6: Run all tests** — `node --test test/*.test.mjs` → all pass. Stop the server by port, delete the scratch script and screenshots you created outside the repo (or name them in the PR).

- [ ] **Step 7: Commit**

```bash
git add README.md CHANGELOG.md
git commit -m "docs: README and CHANGELOG for the NEW badge (#120)"
```
