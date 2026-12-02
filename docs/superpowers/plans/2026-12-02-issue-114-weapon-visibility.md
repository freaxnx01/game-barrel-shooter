# Weapon Visibility Settings Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a ⚙ Settings panel to Barrel Blast with one checkbox per weapon (grouped like the 💥 list, plus a group checkbox with mixed state). A hidden weapon leaves the 💥 list and its hotkey does nothing. Default everything shown, kept in `localStorage`.

**Architecture:** A pure module `ui/weapon-visibility.js` holds all the logic over a `Set` of hidden weapon ids (visible list, toggles, the "at least one stays" rule, next selection, storage format). `ui/sheet.js` gets a third sheet `settings`. `index.html` gets a ⚙ button in `#mob-bar`, a `#settings` panel built from the 💥 list's own labels, a `pickAmmo` guard for the hotkeys and `applyWeaponVisibility()` that sets `hidden` on buttons and groups.

**Tech Stack:** Vanilla ES modules, three.js 0.160 (import map in `index.html`), crashcat physics (untouched), `node --test`, headless Chromium + Playwright for the browser check.

**Spec:** `docs/superpowers/specs/2026-12-02-issue-114-weapon-visibility-design.md`

## Global Constraints

- No new dependencies; no build step. The new module imports nothing (no THREE, no DOM); `localStorage` is passed in as a parameter.
- State is a `Set` of **hidden** ids; every function returns a new `Set` and never mutates its argument.
- `localStorage` key `barrel-blast-hidden-weapons`, value a JSON array of hidden ids in list order. Every storage access is in try/catch; the game must work with storage blocked (follow the `IOS_HINT_KEY` pattern in `index.html`).
- Group labels and weapon names are read from the 💥 list DOM, never copied into JS.
- Panel markup uses DOM APIs (`createElement`, `textContent`), no `innerHTML` with text from the page.
- Keep `visibleWeapons(hidden)` as the single query for "which weapons may be used"; #115 depends on this name.
- Hotkeys: only the keydown block that maps keys to `setAmmo` changes (to `pickAmmo`); no key is added or moved.
- Docs in English; CHANGELOG under `## [Unreleased]` → `### Added`.
- Every commit ends with the repo's usual trailer lines if the session provides them.

## Review Focus

- **A hidden weapon still reachable by hotkey**: every `setAmmo('…')` in the keydown block must be `pickAmmo`; Task 3 Step 7 greps for leftovers, and the Task 4 browser check presses the key.
- **`hidden` attribute overridden by CSS**: `.ammo button` and `.ammo-group` set `display: flex`, which beats the UA `[hidden]` rule. The `[hidden]` CSS lines in Task 3 Step 2 are required; the browser check must show the button actually gone.
- **TDZ on start-up**: `applyWeaponVisibility()` calls `setAmmo`, which reads `scopeEl` (a `const` declared far below). The initial call must sit after all `const`s, just before the first `animate()` (Task 3 Step 6). A call next to the panel code would throw `ReferenceError` whenever the stored selection is hidden.
- **Selected weapon hidden**: the 💥 label (`syncSheetLabels` via MutationObserver on `class`), `.sel`, the scope and the paint dot must follow; checked in Task 4.
- **Zero visible weapons**: no UI path may reach it (disabled checkboxes) and the module refuses it too; a hand-edited store with all ids hidden loads as "all shown".
- **Phone layout**: `#mob-bar` already holds 🎯 💥 colour-dot 🔫 ⏺ ?; adding ⚙ must not push anything off at 360 px (Task 4 screenshot at 360×640 and 390×844).
- **Armed charges**: hiding the charge weapons must not remove Boom / K for charges already placed (nothing in this change touches `syncActionBar`; keep it that way).
- **Drift**: a new weapon added to `#ammo` without updating `WEAPON_GROUPS` fails the drift test on purpose.

---

### Task 1: Pure module

**Files:**
- Create: `ui/weapon-visibility.js`
- Test: `test/weapon-visibility.test.mjs`

**Interfaces:**
- Consumes: nothing (Node's `fs` only in the test, to read `index.html`).
- Produces: `STORAGE_KEY`, `WEAPON_GROUPS`, `WEAPON_IDS`, `visibleWeapons(hidden)`, `isWeaponVisible(hidden, id)`, `isLocked(hidden, id)`, `toggleWeapon(hidden, id)`, `groupWeapons(groupId)`, `groupState(hidden, groupId)`, `canHideGroup(hidden, groupId)`, `hideGroup(hidden, groupId)`, `showGroup(hidden, groupId)`, `selectionAfter(hidden, current)`, `serializeHidden(hidden)`, `parseHidden(text)`, `loadHidden(store)`, `saveHidden(store, hidden)`. All state arguments are `Set<string>` of hidden ids.

- [ ] **Step 1: Write the failing test** — `test/weapon-visibility.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  STORAGE_KEY, WEAPON_GROUPS, WEAPON_IDS, visibleWeapons, isWeaponVisible, isLocked, toggleWeapon,
  groupWeapons, groupState, canHideGroup, hideGroup, showGroup, selectionAfter,
  serializeHidden, parseHidden, loadHidden, saveHidden,
} from '../ui/weapon-visibility.js';

const none = () => new Set();
const allBut = (id) => new Set(WEAPON_IDS.filter((w) => w !== id));

test('WEAPON_GROUPS_AmmoListInIndexHtml_SameIdsAndGroupOrder', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const list = html.slice(html.indexOf('<div class="ammo" id="ammo">'), html.indexOf('<div class="hint" id="hint">'));
  const groups = [...list.split('<div class="ammo-group">').slice(1)].map((chunk) => ({
    label: /<div class="glabel">([^<]+)</.exec(chunk)[1],
    weapons: [...chunk.matchAll(/data-type="([a-z0-9]+)"/g)].map((m) => m[1]),
  }));
  assert.deepEqual(groups.map((g) => g.weapons), WEAPON_GROUPS.map((g) => g.weapons));
  assert.deepEqual(groups.map((g) => g.label), ['Balls', 'Explosives', 'Heavy &amp; melee', 'Launchers', 'Powers']);
  assert.equal(new Set(WEAPON_IDS).size, WEAPON_IDS.length);
});

test('visibleWeapons_NothingHidden_AllInListOrder', () => {
  assert.deepEqual(visibleWeapons(none()), WEAPON_IDS);
  assert.equal(WEAPON_IDS[0], 'basketball');
});
test('visibleWeapons_SomeHidden_SkipsThem', () => {
  const v = visibleWeapons(new Set(['bomb', 'grenade']));
  assert.ok(!v.includes('bomb') && !v.includes('grenade'));
  assert.equal(v.length, WEAPON_IDS.length - 2);
});
test('isWeaponVisible_HiddenOrUnknown_False', () => {
  assert.equal(isWeaponVisible(none(), 'bomb'), true);
  assert.equal(isWeaponVisible(new Set(['bomb']), 'bomb'), false);
  assert.equal(isWeaponVisible(none(), 'nonsense'), false);
});
test('toggleWeapon_VisibleWeapon_Hides', () => {
  assert.deepEqual([...toggleWeapon(none(), 'bomb')], ['bomb']);
});
test('toggleWeapon_HiddenWeapon_Shows', () => {
  assert.equal(toggleWeapon(new Set(['bomb']), 'bomb').size, 0);
});
test('toggleWeapon_LastVisibleWeapon_Refused', () => {
  const hidden = allBut('sniper');
  assert.equal(isLocked(hidden, 'sniper'), true);
  assert.deepEqual([...toggleWeapon(hidden, 'sniper')].sort(), [...hidden].sort());
});
test('toggleWeapon_UnknownId_Unchanged', () => {
  assert.equal(toggleWeapon(none(), 'nonsense').size, 0);
});
test('toggleWeapon_Always_DoesNotMutateTheInput', () => {
  const hidden = new Set(['bomb']);
  toggleWeapon(hidden, 'grenade');
  assert.deepEqual([...hidden], ['bomb']);
});
test('isLocked_TwoVisible_False', () => {
  assert.equal(isLocked(new Set(WEAPON_IDS.slice(2)), 'basketball'), false);
});

test('groupState_AllNoneAndMixed', () => {
  const balls = groupWeapons('balls');
  assert.equal(groupState(none(), 'balls'), 'all');
  assert.equal(groupState(new Set(balls), 'balls'), 'none');
  assert.equal(groupState(new Set([balls[0]]), 'balls'), 'some');
});
test('groupWeapons_UnknownGroup_Throws', () => {
  assert.throws(() => groupWeapons('nope'), /unknown weapon group/);
});
test('hideGroup_OtherGroupsVisible_HidesEveryWeaponOfTheGroup', () => {
  const next = hideGroup(none(), 'explosives');
  assert.equal(groupState(next, 'explosives'), 'none');
  assert.equal(groupState(next, 'balls'), 'all');
});
test('hideGroup_WouldHideEverything_Refused', () => {
  const hidden = new Set(WEAPON_IDS.filter((id) => !groupWeapons('powers').includes(id)));
  assert.equal(canHideGroup(hidden, 'powers'), false);
  assert.equal(groupState(hideGroup(hidden, 'powers'), 'powers'), 'all');
});
test('canHideGroup_AnotherGroupVisible_True', () => {
  assert.equal(canHideGroup(none(), 'balls'), true);
});
test('showGroup_MixedGroup_ShowsAll', () => {
  const hidden = new Set(groupWeapons('heavy').slice(0, 3));
  assert.equal(groupState(showGroup(hidden, 'heavy'), 'heavy'), 'all');
});

test('selectionAfter_CurrentVisible_Keeps', () => {
  assert.equal(selectionAfter(none(), 'tire'), 'tire');
});
test('selectionAfter_CurrentHidden_FirstVisibleInListOrder', () => {
  assert.equal(selectionAfter(new Set(['basketball', 'soccerball']), 'basketball'), 'tennisball');
});
test('selectionAfter_EverythingHidden_FallsBackToTheFirstWeapon', () => {
  assert.equal(selectionAfter(new Set(WEAPON_IDS), 'bomb'), WEAPON_IDS[0]);
});

test('serializeHidden_ThenParseHidden_RoundTrips', () => {
  const hidden = new Set(['sniper', 'bomb']);
  assert.deepEqual(JSON.parse(serializeHidden(hidden)), ['bomb', 'sniper']);   // list order, not insertion order
  assert.deepEqual([...parseHidden(serializeHidden(hidden))].sort(), ['bomb', 'sniper']);
});
test('parseHidden_GarbageInput_NothingHidden', () => {
  for (const bad of [null, undefined, '', 'x', '{}', '"bomb"', '123']) assert.equal(parseHidden(bad).size, 0, String(bad));
});
test('parseHidden_UnknownIds_Dropped', () => {
  assert.deepEqual([...parseHidden('["bomb","laser2",1,null]')], ['bomb']);
});
test('parseHidden_EveryWeaponHidden_TreatedAsInvalid', () => {
  assert.equal(parseHidden(JSON.stringify(WEAPON_IDS)).size, 0);
});

const fakeStore = (initial) => {
  const data = new Map(initial ? [[STORAGE_KEY, initial]] : []);
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, v), data };
};
test('saveHidden_ThenLoadHidden_RoundTripsThroughTheStore', () => {
  const store = fakeStore();
  saveHidden(store, new Set(['bomb']));
  assert.equal(store.data.get(STORAGE_KEY), '["bomb"]');
  assert.deepEqual([...loadHidden(store)], ['bomb']);
});
test('loadHidden_NoStore_NothingHidden', () => {
  assert.equal(loadHidden(null).size, 0);
});
test('loadHidden_StoreThrows_NothingHidden', () => {
  const store = { getItem() { throw new Error('blocked'); } };
  assert.equal(loadHidden(store).size, 0);
});
test('saveHidden_StoreThrowsOrMissing_DoesNotThrow', () => {
  saveHidden({ setItem() { throw new Error('quota'); } }, new Set(['bomb']));
  saveHidden(null, new Set(['bomb']));
});
```

- [ ] **Step 2: Run it** — `node --test test/weapon-visibility.test.mjs` → fails (module not found).

- [ ] **Step 3: Implement** — `ui/weapon-visibility.js`:

```js
// Which weapons the player has chosen to show in the 💥 list (#114). Pure: state is a Set of HIDDEN weapon ids,
// every function returns a new Set. The ids and group order must equal the #ammo list in index.html
// (test/weapon-visibility.test.mjs guards that); labels come from the DOM, not from here.
export const STORAGE_KEY = 'barrel-blast-hidden-weapons';

export const WEAPON_GROUPS = Object.freeze([
  { id: 'balls', weapons: ['basketball', 'soccerball', 'tennisball', 'bowlingball', 'cannonball', 'medball', 'football'] },
  { id: 'explosives', weapons: ['bomb', 'grenade', 'paintball', 'dynamite', 'remotecharge', 'cutcharge', 'timedcharge'] },
  { id: 'heavy', weapons: ['wrecking', 'hammer', 'spear', 'tire', 'anchor', 'crt'] },
  { id: 'launchers', weapons: ['catapult', 'slingshot', 'f16', 'harpoon', 'net'] },
  { id: 'powers', weapons: ['lightning', 'hurricane', 'magneto', 'laser', 'disruptor', 'sniper'] },
]);
export const WEAPON_IDS = Object.freeze(WEAPON_GROUPS.flatMap((g) => g.weapons));
const KNOWN = new Set(WEAPON_IDS);

// The query for everything that picks a weapon (the 💥 list, hotkeys, #115's random mode).
export function visibleWeapons(hidden) {
  return WEAPON_IDS.filter((id) => !hidden.has(id));
}

export function isWeaponVisible(hidden, id) {
  return KNOWN.has(id) && !hidden.has(id);
}

// True for the only visible weapon: its checkbox cannot be unticked.
export function isLocked(hidden, id) {
  const visible = visibleWeapons(hidden);
  return visible.length === 1 && visible[0] === id;
}

export function toggleWeapon(hidden, id) {
  const next = new Set(hidden);
  if (!KNOWN.has(id)) return next;
  if (next.delete(id)) return next;           // was hidden: now shown
  if (!isLocked(hidden, id)) next.add(id);    // the last visible weapon stays
  return next;
}

export function groupWeapons(groupId) {
  const group = WEAPON_GROUPS.find((g) => g.id === groupId);
  if (!group) throw new Error('unknown weapon group: ' + groupId);
  return group.weapons;
}

// 'all' | 'none' | 'some' of the group's weapons shown.
export function groupState(hidden, groupId) {
  const ids = groupWeapons(groupId);
  const shown = ids.filter((id) => !hidden.has(id)).length;
  if (shown === ids.length) return 'all';
  return shown === 0 ? 'none' : 'some';
}

export function canHideGroup(hidden, groupId) {
  const own = new Set(groupWeapons(groupId));
  return visibleWeapons(hidden).some((id) => !own.has(id));
}

export function hideGroup(hidden, groupId) {
  const next = new Set(hidden);
  if (!canHideGroup(hidden, groupId)) return next;
  for (const id of groupWeapons(groupId)) next.add(id);
  return next;
}

export function showGroup(hidden, groupId) {
  const next = new Set(hidden);
  for (const id of groupWeapons(groupId)) next.delete(id);
  return next;
}

// The weapon to select after a change: the current one while visible, else the first visible one.
export function selectionAfter(hidden, current) {
  if (isWeaponVisible(hidden, current)) return current;
  return visibleWeapons(hidden)[0] ?? WEAPON_IDS[0];
}

export function serializeHidden(hidden) {
  return JSON.stringify(WEAPON_IDS.filter((id) => hidden.has(id)));
}

// Tolerant: anything unusable, or a list that hides every weapon, means "nothing hidden".
export function parseHidden(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return new Set(); }
  if (!Array.isArray(data)) return new Set();
  const hidden = new Set(data.filter((id) => KNOWN.has(id)));
  return hidden.size >= WEAPON_IDS.length ? new Set() : hidden;
}

export function loadHidden(store) {
  if (!store) return new Set();
  try { return parseHidden(store.getItem(STORAGE_KEY)); } catch (e) { return new Set(); }   // blocked storage: show everything
}

export function saveHidden(store, hidden) {
  if (!store) return;
  try { store.setItem(STORAGE_KEY, serializeHidden(hidden)); } catch (e) { /* storage blocked or full: the choice lasts for this visit only */ }
}
```

- [ ] **Step 4: Run** — `node --test test/weapon-visibility.test.mjs` → all pass. If the drift test fails on the group label, print `groups` and compare with `index.html` lines 253-298 before touching either side.

- [ ] **Step 5: Commit**

```bash
git add ui/weapon-visibility.js test/weapon-visibility.test.mjs
git commit -m "feat(ui): pure weapon-visibility module (#114)"
```

---

### Task 2: Settings sheet in `sheetAfter`

**Files:**
- Modify: `ui/sheet.js`
- Test: `test/sheet.test.mjs`

**Interfaces:**
- Consumes: existing `sheetAfter(open, event)`.
- Produces: `sheetAfter` handles `'open-settings'` → `'settings'` and `'close'` → `null`.

- [ ] **Step 1: Write the failing tests** — append to `test/sheet.test.mjs`:

```js
test('sheetAfter_OpenSettings_ShowsSettings', () => {
  assert.equal(sheetAfter(null, 'open-settings'), 'settings');
  assert.equal(sheetAfter('ammo', 'open-settings'), 'settings');
});
test('sheetAfter_SettingsOpenAndCloseEvents_Close', () => {
  for (const ev of ['close', 'backdrop', 'escape', 'layout-change']) assert.equal(sheetAfter('settings', ev), null, ev);
});
test('sheetAfter_SettingsOpenAndPickKeepOpen_StaysOpen', () => {
  assert.equal(sheetAfter('settings', 'pick-keep-open'), 'settings');
});
```

- [ ] **Step 2: Run** — `node --test test/sheet.test.mjs` → the three new tests fail.

- [ ] **Step 3: Implement** — in `ui/sheet.js` change the header comment to `// Which sheet is open: null, 'ammo', 'target' or 'settings' (#61, #114).`, add `case 'open-settings': return 'settings';` after the `open-target` case and `case 'close':` to the list of closing events:

```js
    case 'open-target': return 'target';
    case 'open-settings': return 'settings';
    case 'close':
    case 'backdrop':
```

- [ ] **Step 4: Run** — `node --test test/sheet.test.mjs` → all pass.

- [ ] **Step 5: Commit**

```bash
git add ui/sheet.js test/sheet.test.mjs
git commit -m "feat(ui): settings sheet event in sheetAfter (#114)"
```

---

### Task 3: Panel, hiding and hotkey guard in `index.html`

**Files:**
- Modify: `index.html`

**Interfaces:**
- Consumes: everything from Task 1 and 2; existing `ammoEl`, `setAmmo`, `ammoType`, `applySheet`, `buttonName`, `sheetBackdrop`, `mobileQuery`.
- Produces: `hiddenWeapons` (module-level `let`, read by #115), `pickAmmo(type)`, `applyWeaponVisibility()`, `#mob-settings` button, `#settings` panel.

This task edits one big file; take every anchor from the current text (`grep -n` the quoted snippet) because line numbers drift.

- [ ] **Step 1: Import** — after the `import { visibleActions, … } from './ui/actions.js';` line (about 437) add:

```js
import { WEAPON_GROUPS, visibleWeapons, isWeaponVisible, isLocked, toggleWeapon, groupWeapons, groupState, canHideGroup, hideGroup, showGroup, selectionAfter, loadHidden, saveHidden } from './ui/weapon-visibility.js';
```

- [ ] **Step 2: CSS** — three edits in the `<style>` block.

(a) The `[hidden]` rules, directly after the `.ammo .dot { … }` line (the buttons and groups set `display: flex`, which beats the UA `hidden` rule):

```css
  .ammo button[hidden], .ammo-group[hidden] { display: none; }   /* #114 */
```

(b) Make `.settings` a sheet like the other two. Replace `  .ammo, .target { display: none; }` with `  .ammo, .target, .settings { display: none; }`, replace `  .ammo.open, .target.open {\n    position: fixed;` with `  .ammo.open, .target.open, .settings.open {\n    position: fixed;` (the first line of that rule only), and inside the phone media query replace `    .ammo.open, .target.open { left: calc(8px + var(--sa-l));` with `    .ammo.open, .target.open, .settings.open { left: calc(8px + var(--sa-l));`. Then add after the `.target.open { display: flex; }` line:

```css
  .settings.open { display: block; }
  .settings-head { display: flex; align-items: center; justify-content: space-between; font-size: 15px; margin-bottom: 4px; }
  .settings-head button { font: inherit; font-size: 18px; line-height: 1; color: #f5efe4; background: none; border: 0; cursor: pointer; min-width: 44px; min-height: 44px; touch-action: manipulation; }
  .settings-sub { font-size: 12px; opacity: 0.6; margin-bottom: 10px; }
  .settings-groups { display: grid; grid-template-columns: repeat(auto-fill, minmax(190px, 1fr)); gap: 12px; align-items: start; }
  .settings-group { display: flex; flex-direction: column; gap: 2px; }
  .settings-row { display: flex; align-items: center; gap: 8px; min-height: 38px; padding: 0 4px; font-size: 13px; cursor: pointer; border-radius: 6px; }
  .settings-row:hover { background: rgba(245,239,228,0.1); }
  .settings-row.head { font-size: 10px; letter-spacing: 1.6px; text-transform: uppercase; opacity: 0.7; min-height: 34px; }
  .settings-row input { width: 18px; height: 18px; flex: none; accent-color: #f5efe4; }
  .settings-row input:disabled, .settings-row:has(input:disabled) { cursor: not-allowed; opacity: 0.55; }
  .settings .dot { width: 14px; height: 14px; border-radius: 50%; flex: none; }
  @media (pointer: coarse) { .settings-row { min-height: 44px; } }
```

(c) The ⚙ button: after the `#mob-bar #mob-rec.rec { … }` line add `  #mob-bar #mob-settings { min-width: 38px; }`.

- [ ] **Step 3: Markup** — in `#mob-bar`, between the `mob-rec` and `mob-help` buttons:

```html
  <button id="mob-settings" type="button" aria-controls="settings" title="Settings" aria-label="Settings">⚙</button>
```

and directly after `<div id="sheet-backdrop"></div>`:

```html
<div class="settings" id="settings" role="dialog" aria-label="Settings">
  <div class="settings-head"><span>⚙ Settings</span><button type="button" id="settings-close" aria-label="Close">✕</button></div>
  <div class="settings-sub">Weapons shown in the 💥 list</div>
  <div class="settings-groups" id="settings-groups"></div>
</div>
```

If `i18n.js` exists (issue #113): give the four texts `data-i18n` attributes in the form the file uses and add keys `settings.title` en "Settings" / de "Einstellungen", `settings.weapons` en "Weapons shown in the 💥 list" / de "Angezeigte Waffen in der 💥-Liste", `settings.close` en "Close" / de "Schliessen", `settings.lastOne` en "At least one weapon must stay shown" / de "Mindestens eine Waffe muss angezeigt bleiben"; use `settings.lastOne` for the `title` in Step 5 through the file's lookup function. If it does not exist, keep the plain English above.

- [ ] **Step 4: State, `pickAmmo`, `applyWeaponVisibility`** — right after the `ammoEl.addEventListener('click', …)` block that follows `setAmmo` (grep `function setAmmo`), add:

```js
// ---------- Weapon visibility (#114): which weapons the 💥 list shows and the hotkeys reach ----------
function safeStorage() { try { return localStorage; } catch (e) { return null; } }   // blocked storage throws on access
let hiddenWeapons = loadHidden(safeStorage());   // Set of hidden ids; #115 picks from visibleWeapons(hiddenWeapons)
function pickAmmo(type) { if (isWeaponVisible(hiddenWeapons, type)) setAmmo(type); }   // hotkeys skip hidden weapons
function applyWeaponVisibility() {
  for (const b of ammoEl.querySelectorAll('button[data-type]')) b.hidden = !isWeaponVisible(hiddenWeapons, b.dataset.type);
  for (const g of ammoEl.querySelectorAll('.ammo-group')) g.hidden = !g.querySelector('button[data-type]:not([hidden])');
  const next = selectionAfter(hiddenWeapons, ammoType);
  if (next !== ammoType) setAmmo(next);   // the selected weapon was hidden: the first visible one takes over
}
function commitHidden(next) {
  hiddenWeapons = next;
  saveHidden(safeStorage(), hiddenWeapons);
  applyWeaponVisibility();
  syncSettings();
}
```

- [ ] **Step 5: The panel** — after the line `syncSheetLabels();` that ends the mobile-mode block (the one following the `Escape` keydown listener), add:

```js
// ---------- Settings panel (#114): a checkbox per weapon, grouped like the 💥 list ----------
const settingsEl = document.getElementById('settings');
const settingsGroupsEl = document.getElementById('settings-groups');
const LAST_ONE_HINT = 'At least one weapon must stay shown';
function listButton(id) { return ammoEl.querySelector('button[data-type="' + id + '"]'); }
function settingsRow(input, text, dot) {
  const row = document.createElement('label');
  row.className = 'settings-row';
  row.append(input);
  if (dot) row.append(dot);
  row.append(text);
  return row;
}
function buildSettings() {   // names come from the 💥 list, so a translated list (#113) shows translated here; rebuilt on every open
  settingsGroupsEl.textContent = '';
  for (const group of WEAPON_GROUPS) {
    const box = document.createElement('div');
    box.className = 'settings-group';
    const gInput = document.createElement('input');
    gInput.type = 'checkbox';
    gInput.dataset.group = group.id;
    const label = listButton(group.weapons[0]).closest('.ammo-group').querySelector('.glabel').textContent;
    const head = settingsRow(gInput, label);
    head.classList.add('head');
    box.append(head);
    for (const id of group.weapons) {
      const input = document.createElement('input');
      input.type = 'checkbox';
      input.dataset.weapon = id;
      const btn = listButton(id);
      box.append(settingsRow(input, buttonName(btn), btn.querySelector('.dot').cloneNode(true)));
    }
    settingsGroupsEl.append(box);
  }
  syncSettings();
}
function syncSettings() {   // update in place so keyboard focus survives a click
  for (const input of settingsGroupsEl.querySelectorAll('input[data-weapon]')) {
    const id = input.dataset.weapon;
    input.checked = isWeaponVisible(hiddenWeapons, id);
    input.disabled = isLocked(hiddenWeapons, id);
    input.parentElement.title = input.disabled ? LAST_ONE_HINT : '';
  }
  for (const input of settingsGroupsEl.querySelectorAll('input[data-group]')) {
    const id = input.dataset.group;
    const state = groupState(hiddenWeapons, id);
    input.checked = state === 'all';
    input.indeterminate = state === 'some';
    input.disabled = state === 'all' && !canHideGroup(hiddenWeapons, id);   // 'some' and 'none' only ever show
    input.parentElement.title = input.disabled ? LAST_ONE_HINT : '';
  }
}
settingsGroupsEl.addEventListener('change', (e) => {
  const t = e.target;
  if (t.dataset.weapon) commitHidden(toggleWeapon(hiddenWeapons, t.dataset.weapon));
  else if (t.dataset.group) commitHidden(t.checked ? showGroup(hiddenWeapons, t.dataset.group) : hideGroup(hiddenWeapons, t.dataset.group));
});
document.getElementById('mob-settings').addEventListener('click', () => { buildSettings(); applySheet('open-settings'); });
document.getElementById('settings-close').addEventListener('click', () => applySheet('close'));
```

Then in `applySheet` add after the `targetEl.classList.toggle(…)` line:

```js
  settingsEl.classList.toggle('open', sheetOpen === 'settings');
```

`settingsEl` is declared below `applySheet`, but `applySheet` only runs from events, after the whole script has evaluated, so the `const` is initialised by then.

- [ ] **Step 6: Initial apply** — `applyWeaponVisibility()` calls `setAmmo`, which reads `scopeEl` (declared with `const` in the sniper-scope block far below). Put the call after every `const`, immediately before the final `animate();` (the line `animate();` at the end of the script; `grep -n "^animate();" index.html`):

```js
applyWeaponVisibility();   // #114: stored choice (before the first frame, after every const exists)
animate();
```

- [ ] **Step 7: Hotkeys** — in the `addEventListener('keydown', …)` block that starts with `const k = e.key.toLowerCase();` / `if (autoPlay && k !== 'r') return;`, switch every `setAmmo('…')` to `pickAmmo('…')`:

```bash
sed -i "/if (autoPlay && k !== 'r') return;/,/if (e.key === ' ' && (harpoonLink/ s/setAmmo(/pickAmmo(/" index.html
grep -n "setAmmo(" index.html
```

The grep must now list only: the `function setAmmo` definition, the call inside the list `click` handler (`if (btn) setAmmo(btn.dataset.type)`), the one inside `pickAmmo`, and the one inside `applyWeaponVisibility`. Anything else left is a hotkey that bypasses the guard. The `P` line becomes `if (k === 'p') { if (ammoType === 'paintball') setPaintChoice(nextPaintChoice(paintChoice)); else pickAmmo('paintball'); }`; check it by eye.

- [ ] **Step 8: Run all tests** — `node --test test/*.test.mjs` → all pass (the existing 433 plus the new ones).

- [ ] **Step 9: Commit**

```bash
git add index.html
git commit -m "feat(settings): show or hide individual weapons (#114)"
```

---

### Task 4: Browser check, screenshots, docs

**Files:**
- Modify: `README.md`, `CHANGELOG.md`

**Interfaces:**
- Consumes: the finished game page.
- Produces: verified behaviour, two screenshots for the PR, docs.

- [ ] **Step 1: Serve and script the check** — serve the repo root (`python3 -m http.server 8123` in the background; kill it by port afterwards) and run a Python Playwright script from the scratchpad against `http://localhost:8123/index.html`. Run it in the foreground with a hard timeout, headless Chromium, and 1280×720. Assertions, in order (each on a fresh `localStorage` unless stated):
  1. Click `#mob-settings`: `#settings.open` exists and has 31 `input[data-weapon]` and 5 `input[data-group]`; the group labels read Balls, Explosives, Heavy & melee, Launchers, Powers.
  2. Untick `input[data-weapon="soccerball"]`: `#settings` stays open; open `#ammo` through `#mob-weapon` and `button[data-type="soccerball"]` is not displayed (`is_hidden()`); press `S` (with the sheets closed): `#mob-weapon-name` is unchanged.
  3. Select Basketball (key `1`), reopen ⚙, untick `input[data-weapon="basketball"]`: the label of `#mob-weapon` becomes `Tennis` (first visible, Soccerball is hidden), and `button.sel` in `#ammo` is `tennisball`.
  4. Untick the Explosives group checkbox: all seven explosive buttons are hidden, the `Explosives` label too (`.ammo-group` with `[hidden]`), key `3` does nothing; `input[data-group="explosives"]` is unchecked, not indeterminate. Tick one explosive again: the group box is indeterminate.
  5. Hide groups until only one weapon remains: its `input[data-weapon]` is disabled with the title "At least one weapon must stay shown", and its group checkbox is indeterminate (ticking it shows the whole group again); a group whose weapons are all visible while every other group is hidden has a disabled group checkbox.
  6. Reload: the same weapons are still hidden. Then `localStorage.setItem('barrel-blast-hidden-weapons', '["basketball"]')` plus a reload: Basketball is hidden and the selection is Soccerball (the first visible one), no console error. Then store the whole 31-id list: reload shows everything.
  7. Paintball: hide it while selected: the swatch row (`#paint-colors`) and `#mob-paint` are hidden.
  8. Charges: with Remote charge selected fire one at a barrel (`page.mouse` press-hold-release on the canvas; headless frame rates are low, so use the `performance.now` slowdown from the domino plan, Task 4 Step 7), then hide Remote charge in ⚙: `#act-boom` stays visible and `K` still detonates it.
  9. Escape and the ✕ button and a click on `#sheet-backdrop` each close the panel.
  10. Storage blocked: with an init script `Object.defineProperty(window, 'localStorage', { get() { throw new Error('blocked'); } })` the page loads without console errors and the panel still works for the visit.
  No `console.error` / `pageerror` in any step.

- [ ] **Step 2: Fix what fails** — fix the cause in `index.html`, not the check. If the same assertion fails after three attempts, stop and report what is going on.

- [ ] **Step 3: Screenshots (visual PR gate)** — take the open ⚙ panel at 1280×720 and at 390×844 (the phone one with `has_touch`/`is_mobile`), with Soccerball unticked and the Explosives group mixed, and one of the 💥 list afterwards at 1280×720. Also one at 360×640 of the top bar only: ⚙ must not push 🎯 💥 ⏺ ? off screen or overlap them. Attach or describe them in the PR; look at them before saying it works.

- [ ] **Step 4: README** — in the **Switch ammo** row, append before the closing `|`:

```
 · ⚙ (top left, next to 💥) opens the settings: tick or untick any weapon, or a whole group, to show or hide it in the list; a hidden weapon's key does nothing, at least one weapon always stays, and the choice is remembered in the browser
```

- [ ] **Step 5: CHANGELOG** — first line under `## [Unreleased]` → `### Added`:

```
- Settings (⚙ top left): show or hide individual weapons, one checkbox per weapon grouped like the 💥 list and one per group; a hidden weapon is gone from the list and its key does nothing, at least one weapon always stays, everything is shown by default and the choice is remembered in the browser (#114)
```

- [ ] **Step 6: Run all tests** — `node --test test/*.test.mjs` → all pass. Stop the server by port, delete the scratch script and screenshots you created outside the repo (or name them in the PR).

- [ ] **Step 7: Commit**

```bash
git add README.md CHANGELOG.md
git commit -m "docs: weapon settings in README and CHANGELOG (#114)"
```
