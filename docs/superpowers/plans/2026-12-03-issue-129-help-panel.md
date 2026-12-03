# Help Panel Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Replace the long controls hint on desktop and the `.hint.show` text toggle on phones with one help panel: a `?` button in the top bar (all screen sizes) and the `?` key open a sheet with the controls as a table grouped by topic (Throwing, Camera, Special tools, Modes). The desktop keeps one short line that fades out after 6 s.

**Architecture:** A pure module `ui/help.js` holds `helpRows(mode)` (grouped rows for `'desk'` and `'touch'`), `isHelpKey(e)` and `HINT_FADE_MS`. `ui/sheet.js` gets two events, `open-help` and `toggle-help`. `index.html` gets a `#help` panel (class `settings`, so the sheet CSS applies), `buildHelp()` renders `helpRows` with `tr()`, `applySheet` toggles the panel, and `#hint` shrinks to one `hint.short` line with a fade timer.

**Tech Stack:** Vanilla ES modules, three.js 0.160 (import map in `index.html`), crashcat physics (untouched), `node --test`, headless Chromium + Playwright for the browser check.

**Spec:** `docs/superpowers/specs/2026-12-03-issue-129-help-panel-design.md`

## Global Constraints

- No new dependencies; no build step. `ui/help.js` imports nothing (no THREE, no DOM).
- **The key is `?`, not `H`**: `H` picks the hammer (`index.html` keydown `if (k === 'h') pickAmmo('hammer')`, README). Do not touch the hammer key. The `?` key must not fire while typing (`isTyping(e)`), and works during a contest too.
- Reuse the sheet system: `sheetAfter` / `applySheet`, `#sheet-backdrop`, the existing Escape listener. No second Escape handler, no new overlay, no `<dialog>`.
- Words from `docs/glossary.md`: throw / werfen, tool / Werkzeug, object / Objekt, tries / Versuche, contest / Wettkampf, pair / Paar. No martial words (`weapon`, `shoot`, `fire`, `duel`, `target`, `Ziel` …). `test/glossary.test.mjs` scans every EN and DE string and the `index.html` markup text and must stay green. German in Swiss spelling (ss), real umlauts.
- All new text goes in `PAIRS` of `ui/strings.js` (`key: [en, de]`) and is shown through `tr()` / `data-i18n`; no English literal in script code (`test/strings-markup.test.mjs` checks).
- Remove `hint.desk` and `hint.touch`. **Keep** `hint.duel.desk` and `hint.duel.touch` (`test/duel.test.mjs` uses `hint.duel.touch` as the end of its string range) and `hint.ios`, `hint.reload`, `mob.help`.
- `#ioshint` (the iOS banner) and its JS stay as they are; only its sibling rule `.hint.show ~ #ioshint` goes.
- Docs in English; CHANGELOG under `## [Unreleased]` → `### Added`.
- Every commit ends with the repo's usual trailer lines if the session provides them.

## Review Focus

- **`H` untouched**: the new key is `?` only; the hammer still works (`H` key in the browser check).
- **Fade timer vs. language/duel**: the short line carries `data-i18n="hint.short"` so `relabel()` updates it; it fades by adding class `gone` once (6 s after load), never returns until reload; `body.duel .hint` stays hidden.
- **TDZ on start-up**: `applySheet` will read `helpEl`. Declare `const helpEl` next to `settingsEl`, like the existing panels; `applySheet` only runs from events after load. `relabel()` runs at load and reads `sheetOpen` (already declared before it); do not call `buildHelp()` from `relabel()` unless `sheetOpen === 'help'`.
- **Phone footer**: ⟳ Reload and the iOS line must live in the panel and show only in the mobile media query; the `html.ios-browser` rule must point at the new footer class.
- **Sheet overlap with #123**: it also adds an event, a toggle line in `applySheet` and a panel. Keep both on a merge.
- **Contest and `?`**: `duelKey` returns early for Escape only when no sheet is open; the new `?` listener is separate and must not break that.
- **Mobile `#mob-help` rule**: the desktop rule `#mob-help, #mob-jenga-shoot { display: none; }` must keep `#mob-jenga-shoot` hidden; only `#mob-help` becomes visible.

---

### Task 1: Pure module, sheet events, strings, tests

**Files:**
- Create: `ui/help.js`
- Create: `test/help.test.mjs`
- Modify: `ui/sheet.js`, `test/sheet.test.mjs`, `ui/strings.js`

**Interfaces:**
- Consumes: `STRINGS` (test only).
- Produces: `HINT_FADE_MS`, `HELP_MODES`, `helpRows(mode)`, `isHelpKey(e)`; sheet state `'help'` via `open-help` / `toggle-help`; string keys `hint.short`, `help.title`, `help.aria`, `help.close`, `help.g.*`, `help.in.*`, `help.tx.*`.

- [ ] **Step 1: Write the failing tests** — `test/help.test.mjs`:

```js
import test from 'node:test';
import assert from 'node:assert/strict';
import { HINT_FADE_MS, HELP_MODES, helpRows, isHelpKey } from '../ui/help.js';
import { STRINGS } from '../ui/strings.js';

const GROUPS = ['throw', 'camera', 'special', 'modes'];

test('HINT_FADE_MS_Spec_SixSeconds', () => { assert.equal(HINT_FADE_MS, 6000); });

test('helpRows_BothModes_FourGroupsInOrder', () => {
  for (const mode of HELP_MODES) assert.deepEqual(helpRows(mode).map((g) => g.id), GROUPS, mode);
});
test('helpRows_UnknownMode_Throws', () => {
  for (const bad of [undefined, '', 'mobile', 'DESK']) assert.throws(() => helpRows(bad), RangeError, String(bad));
});
test('helpRows_EveryRow_HasInputAndText', () => {
  for (const mode of HELP_MODES) for (const g of helpRows(mode)) {
    assert.ok(g.rows.length >= 2, `${mode}/${g.id}`);
    for (const row of g.rows) {
      assert.ok(Boolean(row.keys) !== Boolean(row.inputKey), `${mode}/${g.id}: keys xor inputKey`);
      assert.ok(row.textKey, `${mode}/${g.id}: textKey`);
    }
  }
});
test('helpRows_EveryStringKey_InBothLocales', () => {
  for (const mode of HELP_MODES) for (const g of helpRows(mode)) {
    const used = [g.titleKey, ...g.rows.flatMap((r) => [r.inputKey, r.textKey].filter(Boolean))];
    for (const key of used) for (const lang of ['en', 'de']) assert.ok(STRINGS[lang][key], `${key} (${lang})`);
  }
});
test('helpRows_Desk_NamesTheKeys', () => {
  const keys = helpRows('desk').flatMap((g) => g.rows.map((r) => r.keys)).filter(Boolean);
  for (const k of ['K', 'O', 'P', 'R', '§', '?']) assert.ok(keys.includes(k), k);
});
test('helpRows_Touch_NoKeyboardKeys', () => {
  const keys = helpRows('touch').flatMap((g) => g.rows.map((r) => r.keys)).filter(Boolean);
  for (const k of ['K', 'O', 'P', 'R', '§', '?']) assert.ok(!keys.includes(k), k);
});
test('helpRows_NoDuplicateRowsWithinAGroup', () => {
  for (const mode of HELP_MODES) for (const g of helpRows(mode)) {
    const ids = g.rows.map((r) => `${r.keys || r.inputKey}|${r.textKey}`);
    assert.equal(new Set(ids).size, ids.length, `${mode}/${g.id}`);
  }
});

test('isHelpKey_QuestionMark_True', () => { assert.equal(isHelpKey({ key: '?' }), true); });
test('isHelpKey_OtherKeysAndModifiers_False', () => {
  for (const e of [{ key: 'h' }, { key: 'H' }, { key: '/' }, { key: '?', ctrlKey: true }, { key: '?', metaKey: true }, { key: '?', altKey: true }]) {
    assert.equal(isHelpKey(e), false, JSON.stringify(e));
  }
});

test('strings_HintShort_NamesTheQuestionMark', () => {
  assert.equal(STRINGS.en['hint.short'], 'Click to throw · ? Controls');
  assert.equal(STRINGS.de['hint.short'], 'Klicken zum Werfen · ? Steuerung');
});
test('strings_OldLongHints_Removed', () => {
  assert.ok(!('hint.desk' in STRINGS.en));
  assert.ok(!('hint.touch' in STRINGS.en));
  assert.ok('hint.duel.touch' in STRINGS.en);   // test/duel.test.mjs still ends its string range there
});
```

Append to `test/sheet.test.mjs`:

```js
test('sheetAfter_OpenHelp_ShowsHelpFromAnyState', () => {
  for (const open of [null, 'ammo', 'target', 'settings', 'help']) assert.equal(sheetAfter(open, 'open-help'), 'help', String(open));
});
test('sheetAfter_ToggleHelp_OpensThenCloses', () => {
  assert.equal(sheetAfter(null, 'toggle-help'), 'help');
  assert.equal(sheetAfter('settings', 'toggle-help'), 'help');
  assert.equal(sheetAfter('help', 'toggle-help'), null);
});
test('sheetAfter_HelpOpen_CloseEventsClose', () => {
  for (const ev of ['close', 'backdrop', 'escape', 'layout-change']) assert.equal(sheetAfter('help', ev), null, ev);
});
```

- [ ] **Step 2: Run, expect failure** — `node --test test/help.test.mjs test/sheet.test.mjs` fails: `Cannot find module '../ui/help.js'`, and the sheet tests return `'help'` mismatches.

- [ ] **Step 3: Write `ui/help.js`**:

```js
// Controls help (#129): the grouped table behind the ? button, per input mode, and the short desktop line's timing.
// Pure: no DOM, no THREE. index.html renders the rows with tr(); `keys` is a literal that is not translated
// (K, O, 🎲 …), `inputKey` is an i18n key (a gesture or a button name).
// Spec: docs/superpowers/specs/2026-12-03-issue-129-help-panel-design.md

export const HINT_FADE_MS = 6000;   // the one-line desktop hint fades out this long after load and stays gone
export const HELP_MODES = ['desk', 'touch'];

const lit = (keys, textKey) => ({ keys, textKey });
const gesture = (inputKey, textKey) => ({ inputKey, textKey });
const group = (id, rows) => ({ id, titleKey: `help.g.${id}`, rows });

const DESK = [
  group('throw', [
    gesture('help.in.mouse', 'help.tx.aim'),
    gesture('help.in.holdClick', 'help.tx.charge'),
    gesture('help.in.release', 'help.tx.throw'),
    lit('🎯 · 💥 · 1–9', 'help.tx.pickDesk'),
  ]),
  group('camera', [
    gesture('help.in.orbitDesk', 'help.tx.orbit'),
    gesture('help.in.zoomDesk', 'help.tx.zoom'),
  ]),
  group('special', [
    gesture('help.in.holdSpace', 'help.tx.pull'),
    lit('O', 'help.tx.cut'),
    lit('K', 'help.tx.boom'),
    lit('P', 'help.tx.paint'),
    gesture('help.in.holdBlockDesk', 'help.tx.jenga'),
  ]),
  group('modes', [
    lit('🎲', 'help.tx.random'),
    lit('🏆', 'help.tx.contest'),
    gesture('btn.autoplay', 'help.tx.auto'),
    lit('R', 'help.tx.reset'),
    gesture('help.in.holdShift', 'help.tx.quake'),
    lit('§', 'help.tx.record'),
    lit('?', 'help.tx.help'),
  ]),
];

const TOUCH = [
  group('throw', [
    gesture('help.in.tapHold', 'help.tx.charge'),
    gesture('help.in.letGo', 'help.tx.throw'),
    lit('🎯 · 💥', 'help.tx.pickTouch'),
  ]),
  group('camera', [
    gesture('help.in.twoFingers', 'help.tx.orbit'),
    gesture('help.in.pinch', 'help.tx.zoom'),
  ]),
  group('special', [
    gesture('act.pull', 'help.tx.pullTouch'),
    gesture('act.cut', 'help.tx.cut'),
    gesture('act.boom', 'help.tx.boom'),
    gesture('help.in.holdBlockTouch', 'help.tx.jenga'),
  ]),
  group('modes', [
    lit('🎲', 'help.tx.random'),
    lit('🏆', 'help.tx.contest'),
    gesture('act.quake', 'help.tx.quakeTouch'),
    gesture('btn.reset', 'help.tx.reset'),
    lit('⏺', 'help.tx.record'),
  ]),
];

export function helpRows(mode) {
  if (mode === 'desk') return DESK;
  if (mode === 'touch') return TOUCH;
  throw new RangeError(`unknown help mode: ${mode}`);
}

// The ? character (Shift+/ on US, Shift+' on Swiss keyboards); not with ctrl, meta or alt.
export function isHelpKey(e) {
  return e.key === '?' && !e.ctrlKey && !e.metaKey && !e.altKey;
}
```

- [ ] **Step 4: `ui/sheet.js`** — header comment `'ammo', 'target', 'settings' or 'help' (#61, #114, #129)` and in the switch, after `open-settings`:

```js
    case 'open-help': return 'help';
    case 'toggle-help': return open === 'help' ? null : 'help';
```

(If #123 is already merged, its `privacy` state and `open-privacy` case stay; add these two lines beside them and mention both in the header comment.)

- [ ] **Step 5: `ui/strings.js`** — in `PAIRS`, replace the `'hint.desk'` and `'hint.touch'` entries (both lines each) with the block below; keep `hint.ios`, `hint.reload` and `hint.duel.*`:

```js
  'hint.short': ['Click to throw · ? Controls', 'Klicken zum Werfen · ? Steuerung'],
  // help panel (#129)
  'help.title': ['Controls', 'Steuerung'],
  'help.aria': ['Controls', 'Steuerung'],
  'help.close': ['Close', 'Schliessen'],
  'help.g.throw': ['Throwing', 'Werfen'],
  'help.g.camera': ['Camera', 'Kamera'],
  'help.g.special': ['Special tools', 'Spezial-Werkzeuge'],
  'help.g.modes': ['Modes', 'Modi'],
  'help.in.mouse': ['Mouse', 'Maus'],
  'help.in.holdClick': ['Hold click', 'Klick halten'],
  'help.in.release': ['Release', 'Loslassen'],
  'help.in.orbitDesk': ['Right-drag · arrow keys · pad', 'Rechts ziehen · Pfeiltasten · Pad'],
  'help.in.zoomDesk': ['Wheel · + / −', 'Mausrad · + / −'],
  'help.in.holdSpace': ['Hold Space', 'Leertaste halten'],
  'help.in.holdBlockDesk': ['Hold click on a block', 'Klick auf einen Klotz halten'],
  'help.in.holdShift': ['Hold Shift', 'Shift halten'],
  'help.in.tapHold': ['Tap and hold', 'Tippen und halten'],
  'help.in.letGo': ['Let go', 'Loslassen'],
  'help.in.twoFingers': ['Two fingers: drag', 'Zwei Finger: ziehen'],
  'help.in.pinch': ['Pinch', 'Spreizen'],
  'help.in.holdBlockTouch': ['Hold a block', 'Klotz halten'],
  'help.tx.aim': ['Aim: the tool flies toward the cursor', 'Zielen: das Werkzeug fliegt zum Mauszeiger'],
  'help.tx.charge': ['Charge the power', 'Kraft aufladen'],
  'help.tx.throw': ['Throw', 'Werfen'],
  'help.tx.pickDesk': ['Pick object and tool (top left, the keys work too)', 'Objekt und Werkzeug wählen (oben links, die Tasten gehen auch)'],
  'help.tx.pickTouch': ['Pick object and tool (top)', 'Objekt und Werkzeug wählen (oben)'],
  'help.tx.orbit': ['Turn the camera', 'Kamera drehen'],
  'help.tx.zoom': ['Zoom', 'Zoomen'],
  'help.tx.pull': ['Harpoon and net: reel the catch in', 'Harpune und Netz: den Fang einholen'],
  'help.tx.pullTouch': ['Hold to reel the catch in (harpoon, net)', 'Halten, um den Fang einzuholen (Harpune, Netz)'],
  'help.tx.cut': ['Let the catch go', 'Den Fang loslassen'],
  'help.tx.boom': ['Detonate remote and cutting charges', 'Funk- und Schneidladungen zünden'],
  'help.tx.paint': ['Paintball: next colour', 'Paintball: nächste Farbe'],
  'help.tx.jenga': ['Jenga: push the block out', 'Jenga: den Klotz hinausschieben'],
  'help.tx.random': ['Random object and tool, the next pair at 80 % down', 'Zufälliges Objekt und Werkzeug, das nächste Paar bei 80 % umgefallen'],
  'help.tx.contest': ['Contest for two: the same object and tool, 5–10 pairs', 'Wettkampf zu zweit: gleiches Objekt und gleiches Werkzeug, 5–10 Paare'],
  'help.tx.auto': ['The game plays by itself', 'Das Spiel spielt selbst'],
  'help.tx.reset': ['Reset the object', 'Objekt zurücksetzen'],
  'help.tx.quake': ['Earthquake', 'Erdbeben'],
  'help.tx.quakeTouch': ['Hold to shake the ground', 'Halten, um den Boden zu schütteln'],
  'help.tx.record': ['Record a video', 'Video aufnehmen'],
  'help.tx.help': ['Open or close this panel', 'Dieses Fenster öffnen oder schliessen'],
```

- [ ] **Step 6: Run the full suite** — `node --test test/*.test.mjs`. Expected: `test/help.test.mjs` and `test/sheet.test.mjs` pass. `test/duel.test.mjs` fails on `STRINGS_Hints_EndWithTheDuelLine` (it reads the removed `hint.desk`): delete that one test (it pins the removed run-on line); everything else, including `glossary.test.mjs`, must pass. If a glossary word trips, change the string, never the guard.

- [ ] **Step 7: Commit** — `git add ui/help.js ui/sheet.js ui/strings.js test/help.test.mjs test/sheet.test.mjs test/duel.test.mjs` and commit `feat(ui): help rows, sheet events and strings for the controls panel (#129)`.

---

### Task 2: Markup, CSS, wiring

**Files:**
- Modify: `index.html`, `test/strings-markup.test.mjs`

**Interfaces:**
- Consumes: `helpRows`, `isHelpKey`, `HINT_FADE_MS`, `sheetAfter` events, `tr`, `mobileQuery`, `applySheet`, `isTyping`.
- Produces: element ids `help`, `help-close`, `help-body`; `buildHelp()`.

- [ ] **Step 1: Failing markup tests** — append to `test/strings-markup.test.mjs` (it already reads `html`):

```js
test('indexHtml_HelpPanel_ButtonPanelAndShortLineTranslated', () => {
  assert.match(html, /<button id="mob-help"[^>]*aria-controls="help"[^>]*data-i18n-title="mob\.help"/);
  assert.match(html, /<div class="settings help" id="help"[^>]*data-i18n-aria="help\.aria"/);
  assert.match(html, /<span data-i18n="help\.title">/);
  assert.match(html, /<button type="button" id="help-close"[^>]*data-i18n-aria="help\.close"/);
  assert.match(html, /<div class="hint" id="hint"><span data-i18n="hint\.short">/);
});
test('indexHtml_HelpPanel_WiredIntoSheetAndRelabel', () => {
  assert.match(html, /helpEl\.classList\.toggle\('open', sheetOpen === 'help'\);/);
  assert.match(html, /getElementById\('mob-help'\)\.addEventListener\('click', \(\) => applySheet\('toggle-help'\)\)/);
  assert.match(html, /if \(sheetOpen === 'help'\) buildHelp\(\);/);
  assert.ok(!html.includes('hint.show') && !html.includes("classList.toggle('show')"), 'old text toggle gone');
  assert.ok(!/\.hint-desk|\.hint-touch/.test(html), 'old hint spans gone');
});
test('indexHtml_HelpPanel_QuestionMarkKeyNotH', () => {
  assert.match(html, /isHelpKey\(e\)/);
  assert.match(html, /if \(k === 'h'\) pickAmmo\('hammer'\)/);   // the hammer keeps H
});
```

Run `node --test test/strings-markup.test.mjs`: expect these three to fail.

- [ ] **Step 2: Markup** — in `index.html`:
  1. Replace the whole `<div class="hint" id="hint">…</div>` (line ~405; it holds the long spans, `hint-ios` and the reload button) with:
     ```html
     <div class="hint" id="hint"><span data-i18n="hint.short">Click to throw · ? Controls</span></div>
     ```
  2. In `#mob-bar` change the `?` button to `<button id="mob-help" type="button" aria-controls="help" title="Controls" data-i18n-title="mob.help" data-i18n-aria="mob.help" aria-label="Controls">?</button>`.
  3. After the closing `</div>` of `#settings` (before `<button id="reset"`; if #123 is merged, after `#privacy`) add:
     ```html
     <div class="settings help" id="help" role="dialog" aria-label="Controls" data-i18n-aria="help.aria">
       <div class="settings-head"><span>? <span data-i18n="help.title">Controls</span></span><button type="button" id="help-close" data-i18n-aria="help.close" aria-label="Close">✕</button></div>
       <div class="help-body" id="help-body"></div>
       <div class="help-foot"><span class="hint-ios" data-i18n="hint.ios">Play as an app: Share ⬆ → Add to Home Screen</span><button type="button" class="hint-reload" data-i18n="hint.reload" onclick="location.reload()">⟳ Reload</button></div>
     </div>
     ```
     (Same pattern as `#settings`: `aria-label` plus `data-i18n-aria`.)

- [ ] **Step 3: CSS** — in `index.html`:
  1. `.hint` rule (~line 35): add `transition: opacity 1s;` and below it `.hint.gone { opacity: 0; }`.
  2. Delete line ~131 (`.hint .hint-touch, .hint .hint-reload, .hint .hint-ios { display: none; }`) and replace with:
     ```css
     .help.open { display: block; width: min(760px, calc(100% - 16px)); }
     .help-groups { display: grid; grid-template-columns: repeat(auto-fit, minmax(320px, 1fr)); gap: 4px 24px; align-items: start; }
     .help-groups h3 { margin: 10px 0 4px; font-size: 10px; font-weight: 400; letter-spacing: 1.6px; text-transform: uppercase; opacity: 0.7; }
     .help-groups table { width: 100%; border-collapse: collapse; font-size: 13px; line-height: 1.4; }
     .help-groups td { padding: 3px 0; vertical-align: top; }
     .help-groups td:first-child { white-space: nowrap; padding-right: 14px; }
     .help-groups .key { display: inline-block; padding: 0 6px; border: 1px solid rgba(245,239,228,0.35); border-radius: 4px; background: rgba(245,239,228,0.08); font-size: 12px; }
     .help-foot, .help-foot .hint-ios, .help-foot .hint-reload { display: none; }
     ```
  3. Line ~124: `#ioshint[hidden], .hint.show ~ #ioshint { display: none; }` → `#ioshint[hidden] { display: none; }`; line ~170: `#mob-help, #mob-jenga-shoot { display: none; }   /* desktop: …` → `#mob-jenga-shoot { display: none; }   /* #jenga-shoot is its own button on desktop */` and add `#mob-bar #mob-help { min-width: 38px; font-weight: 700; }` next to the other `#mob-bar #mob-…` rules.
  4. Line ~184 `body.duel .hint:not(.show) { display: none; }` → `body.duel .hint { display: none; }`.
  5. In the mobile media block: delete `.hint { display: none; top: …; max-width: 280px; … }`, `.hint.show { display: block; }`, `.hint .hint-desk { display: none; }`, `.hint .hint-touch { display: inline; }` and the `.hint .hint-reload { … }` and `html.ios-browser .hint .hint-ios { … }` rules; put instead (keep the #46 comment):
     ```css
     .hint { display: none; }   /* the ? button is in the bar; the short line is a desktop thing */
     .help-groups { grid-template-columns: 1fr; }
     .help-foot { display: block; margin-top: 12px; padding-top: 10px; border-top: 1px solid rgba(245,239,228,0.2); font-size: 12px; }
     /* #46: the fullscreen home-screen app has no browser bar to reload from */
     .help-foot .hint-reload {
       display: block; margin-top: 8px; padding: 10px 14px; touch-action: manipulation; cursor: pointer;
       font: inherit; font-size: 13px; color: #f5efe4; background: rgba(26,22,17,0.55);
       border: 1px solid rgba(245,239,228,0.3); border-radius: 6px;
     }
     html.ios-browser .help-foot .hint-ios { display: block; }
     ```
     Update the `#ioshint` comment (~line 300) to say the banner sits in the free strip below `#mob-bar`.
  6. The two landscape-phone rules `.hint { top: calc(52px …) … }` (~328) become unused on phones: leave them (the hint is `display: none` there); do not touch. Add `#help` to the full-width list at ~316: `.ammo.open, .target.open, .settings.open { … }` already matches `.settings.open`, so `.help.open` inherits it; the `width: min(760px…)` rule above is overridden by `width: auto` there only if it comes later, so place the `.help.open` rule before the media block (it does, at line ~131).

- [ ] **Step 4: Script** — in `index.html`:
  1. Import next to `sheetAfter`: `import { helpRows, isHelpKey, HINT_FADE_MS } from './ui/help.js';`
  2. In `applySheet` add after the `settingsEl` line: `helpEl.classList.toggle('open', sheetOpen === 'help');`
  3. Keep `const hintEl` (the fade needs it) and replace the old line `document.getElementById('mob-help').addEventListener('click', () => hintEl.classList.toggle('show'));` with:
     ```js
     document.getElementById('mob-help').addEventListener('click', () => { buildHelp(); applySheet('toggle-help'); });
     document.getElementById('help-close').addEventListener('click', () => applySheet('close'));
     addEventListener('keydown', (e) => {
       if (!isHelpKey(e) || isTyping(e)) return;
       e.preventDefault();
       if (sheetOpen !== 'help') buildHelp();
       applySheet('toggle-help');
     });
     setTimeout(() => hintEl.classList.add('gone'), HINT_FADE_MS);   // the short line fades once, a reload shows it again
     ```
     `isTyping` is a function declaration (hoisted), so the use here is safe. Note: do not open help while `autoPlay` blocks keys? It does not: the `?` listener is separate and works in Auto-Play and in a contest.
  4. After `const settingsEl = …` add `const helpEl = document.getElementById('help');` and the builder:
     ```js
     // ---------- Help panel (#129): the controls table, grouped; rows come from ui/help.js ----------
     function buildHelp() {
       const body = document.getElementById('help-body');
       const groups = document.createElement('div');
       groups.className = 'help-groups';
       for (const g of helpRows(mobileQuery.matches ? 'touch' : 'desk')) {
         const box = document.createElement('div');
         const title = document.createElement('h3');
         title.textContent = tr(g.titleKey);
         const table = document.createElement('table');
         for (const row of g.rows) {
           const tr_ = table.insertRow();
           const input = tr_.insertCell();
           const chip = document.createElement('span');
           chip.className = 'key';
           chip.textContent = row.inputKey ? tr(row.inputKey) : row.keys;
           input.append(chip);
           tr_.insertCell().textContent = tr(row.textKey);
         }
         box.append(title, table);
         groups.append(box);
       }
       body.replaceChildren(groups);
     }
     ```
     (`tr_` because `tr` is the i18n function; keep it as is, or rename the row variable `line`.) `tr(row.textKey)` with a variable key is fine: `test/strings-markup.test.mjs` only checks literal keys, and `test/help.test.mjs` covers the table.
  5. In `relabel()` after the settings line add: `if (sheetOpen === 'help') buildHelp();   // its rows are translated text`.

- [ ] **Step 5: Run the suite** — `node --test test/*.test.mjs` → all green, including `glossary.test.mjs` and the three new markup tests. Fix the cause, not the test; after three failed attempts at the same assertion stop and report.

- [ ] **Step 6: Commit** — `git add index.html test/strings-markup.test.mjs` and commit `feat(ui): controls panel behind a ? button on every screen size (#129)`.

---

### Task 3: Browser check, screenshots, docs

**Files:**
- Modify: `README.md`, `CHANGELOG.md`

- [ ] **Step 1: Serve and script the check** — serve the repo root (`python3 -m http.server 8129` in the background; stop it afterwards by port with `ss -ltnp 'sport = :8129'`, never `pkill -f`) and run a Python Playwright script from the scratchpad against `http://localhost:8129/index.html?dev=1`. Foreground, hard timeout, headless Chromium, fresh context per viewport, `localStorage` cleared. Assertions, in order:
  1. Desktop 1280x720, EN: `#hint` text is `Click to throw · ? Controls`, `#mob-help` visible; after ~7.5 s `#hint` has class `gone` (computed opacity 0). `#help` not open.
  2. Click `#mob-help`: `#help` has class `open`, 4 `h3` headings (Throwing, Camera, Special tools, Modes), no rows mention a martial word; `#sheet-backdrop` open; no horizontal page scroll. Screenshot `help-desk-en.png`. Press Escape: closed. Press `?` (`keyboard.press('Shift+Slash')`): open; click `#help-close`: closed. Click `#mob-help` and then the backdrop corner: closed.
  3. Press `h`: the 💥 button label reads Hammer (the hammer key still works) and `#help` stays closed.
  4. Switch to DE (EN/DE footer button): short line `Klicken zum Werfen · ? Steuerung` (reload the page first to see it again, since it fades), open the panel, headings `Werfen`, `Kamera`, `Spezial-Werkzeuge`, `Modi`; screenshots `help-desk-de-line.png` (taken within 5 s of load) and `help-desk-de.png`. With the panel open, switch language: it relabels in place.
  5. Contest: click 🏆, start a contest, open the panel with the `?` button: it opens and Escape closes it without opening the leave question.
  6. Phone 390x844 (touch, `has_touch`, `is_mobile`): `#hint` not visible, `#mob-help` visible, tap it: `#help` open with touch rows (a row with `Pull`/`Ziehen`, none with the key `K`), the `.hint-reload` button is visible inside the panel and `html.ios-browser` is off, so the iOS line is hidden. Add class `ios-browser` to `<html>` and check the iOS line shows. No horizontal scroll; panel scrolls (`scrollHeight` may exceed `clientHeight`). Screenshot `help-phone.png` and `help-phone-de.png`.
  7. No console errors (`page.on('console')` / `pageerror`) in any run.
  Save the PNGs in the scratchpad (not the repo) and look at them: panel inside the viewport, key chips readable, nothing covering `#mob-bar`.

- [ ] **Step 2: Fix what fails** — fix the cause in `index.html`, `ui/help.js` or `ui/strings.js`, not the check. Stop after three failed attempts at the same assertion and report.

- [ ] **Step 3: README** — in `README.md`: under `## How to Play`, add one line before the table: `Press `?` (or click the ? button in the top bar) for a panel with all controls, grouped by topic.` In the phone table replace the row `| **Help** | `?` shows the touch controls |` with `| **Help** | The ? button in the top bar opens the controls panel (the same groups as on the desktop, with the touch gestures); it also holds ⟳ Reload |`. Add a desktop table row `| **Help** | The ? button in the top bar or the `?` key opens the controls panel; `Escape` or ✕ closes it. A short "Click to throw · ? Controls" line in the top left fades out after a few seconds |`. Do not touch the `H` (hammer) text.

- [ ] **Step 4: CHANGELOG** — under `## [Unreleased]` → `### Added`, first line:
  `- Controls panel: a ? button in the top bar (and the ? key) opens the controls as a table grouped by Throwing, Camera, Special tools and Modes, in English and German, with touch gestures on a phone; the long hint text in the top left is gone, only a short "Click to throw · ? Controls" line fades out after a few seconds (#129)`

- [ ] **Step 5: Full suite and clean up** — `node --test test/*.test.mjs` all green. Stop the server by port, delete the scratch script and PNGs you made, `git status` shows only the intended files (never `docs/superpowers/*/2026-12-03-issue-127-*`).

- [ ] **Step 6: Commit** — `git add README.md CHANGELOG.md` and commit `docs: controls panel in README and CHANGELOG (#129)`.
