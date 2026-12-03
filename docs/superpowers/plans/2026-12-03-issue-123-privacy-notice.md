# Privacy Notice Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Add a privacy notice that names **Umami** and the **server location (Germany)**, reachable from a "Privacy / Datenschutz" link at the bottom of the ⚙ settings panel, in German and English.

**Architecture:** A second sheet `#privacy` (class `settings`, so the existing sheet CSS applies) next to `#settings`. `ui/sheet.js` gets one event, `open-privacy`; `applySheet` in `index.html` toggles the new panel; the link, back and close buttons call `applySheet`. All text is static markup with `data-i18n` keys in `ui/strings.js`, so the existing `applyI18n` relabels it on language change. No tracking code changes.

**Tech Stack:** Vanilla ES modules, three.js 0.160 (import map in `index.html`), crashcat physics (untouched), `node --test`, headless Chromium + Playwright for the browser check.

**Spec:** `docs/superpowers/specs/2026-12-03-issue-123-privacy-notice-design.md`

## Global Constraints

- No new dependencies; no build step. Do not touch the Umami `<script>` (`index.html` line ~263) or add any `umami.track` call: the notice says "page views only" and must stay true.
- The link lives **only** in the ⚙ panel. `#game-nav` and its markup, the footer scripts (`game-nav-fullscreen`, `game-nav-buildtime`) and `i18n.js` are not touched (a wider nav covers game buttons at 1280×720).
- Reuse the sheet system: `sheetAfter` in `ui/sheet.js`, `#sheet-backdrop`, Escape. No second keydown listener, no new overlay, no `<dialog>`.
- Static markup only: no `innerHTML`, no JS-built text. Strings go through `data-i18n` / `data-i18n-aria` and the `PAIRS` table in `ui/strings.js`; German in Swiss spelling (`ss`, real umlauts, never `ß`); `test/strings.test.mjs` and `test/strings-markup.test.mjs` enforce key parity.
- Wording follows `docs/glossary.md` (no martial words; "tool", "object"). The notice text is fixed by the spec table; copy it verbatim.
- Docs in English; CHANGELOG under `## [Unreleased]` → `### Added`.
- Every commit ends with the repo's usual trailer lines if the session provides them.

## Review Focus

- **TDZ**: `applySheet` (index.html ~3799) will read `privacyEl`. Declare `const privacyEl` next to `settingsEl` (~3831), like the existing code; `applySheet` only runs from events after load, so this is safe. Do not call `applySheet` before that line.
- **Sheet state machine**: `open-settings` from `privacy` must return `'settings'` (back button) and the close events must return `null` from `privacy`. `test/sheet.test.mjs` pins both.
- **Not in `#game-nav`**: the link is a child of `#settings`, nothing is added to the nav; the check counts the nav links before and after.
- **Fits the screen**: `.settings.open` is `position: fixed` with `max-height` and `overflow-y: auto`; the notice must scroll inside it at 390×844 and 360×640 and must not cover the close button.
- **Language**: the text changes when the EN/DE toggle is clicked while the notice is open (static `data-i18n`, no `relabel()` code needed).
- **Truth of the text**: the strings say page views only, Do Not Track honoured, CDNs jsDelivr and esm.sh. `test/strings-markup.test.mjs` pins the snippet attributes and the absence of `umami.track`; if someone adds events later the test fails on purpose.

---

### Task 1: Sheet event, strings, markup, wiring, tests

**Files:**
- Modify: `ui/sheet.js`
- Modify: `ui/strings.js` (one block in `PAIRS`)
- Modify: `index.html` (CSS, markup in `#settings` and the new `#privacy`, `applySheet`, three listeners)
- Modify: `test/sheet.test.mjs`, `test/strings-markup.test.mjs`

**Interfaces:**
- Consumes: `sheetAfter` / `applySheet`, `#settings`, `#sheet-backdrop`, `applyI18n`, `.settings` CSS.
- Produces: sheet state `'privacy'` via event `open-privacy`; element ids `privacy`, `privacy-open`, `privacy-back`, `privacy-close`; string keys `privacy.link`, `privacy.title`, `privacy.aria`, `privacy.back`, `privacy.stats`, `privacy.local`, `privacy.cdn`.

- [ ] **Step 1: Write the failing tests**

Append to `test/sheet.test.mjs`:

```js
test('sheetAfter_OpenPrivacy_ShowsPrivacyFromSettingsOrClosed', () => {
  assert.equal(sheetAfter('settings', 'open-privacy'), 'privacy');
  assert.equal(sheetAfter(null, 'open-privacy'), 'privacy');
});
test('sheetAfter_PrivacyOpenAndCloseEvents_Close', () => {
  for (const ev of ['close', 'backdrop', 'escape', 'layout-change']) assert.equal(sheetAfter('privacy', ev), null, ev);
});
test('sheetAfter_PrivacyThenOpenSettings_GoesBackToSettings', () => {
  assert.equal(sheetAfter('privacy', 'open-settings'), 'settings');
});
```

Append to `test/strings-markup.test.mjs`:

```js
const between = (open, close) => { const a = html.indexOf(open); return html.slice(a, html.indexOf(close, a)); };

test('indexHtml_PrivacyLink_InSettingsPanelNotInGameNav', () => {
  const settings = between('<div class="settings" id="settings"', '<div class="settings" id="privacy"');
  assert.match(settings, /<button type="button" id="privacy-open"[^>]*data-i18n="privacy\.link"/);
  const nav = between('<nav id="game-nav"', '</nav>');
  assert.ok(!/privacy|datenschutz/i.test(nav), 'no privacy link in #game-nav');
});
test('indexHtml_PrivacyPanel_DialogWithBackAndClose', () => {
  assert.match(html, /<div class="settings" id="privacy" role="dialog"[^>]*data-i18n-aria="privacy\.aria"/);
  assert.match(html, /<button type="button" id="privacy-back"[^>]*data-i18n-aria="privacy\.back"/);
  assert.match(html, /<button type="button" id="privacy-close"[^>]*data-i18n-aria="settings\.close"/);
  for (const k of ['privacy.stats', 'privacy.local', 'privacy.cdn']) assert.ok(html.includes(`data-i18n="${k}"`), k);
});
test('indexHtml_ApplySheet_TogglesPrivacyPanel', () => {
  assert.match(html, /privacyEl\.classList\.toggle\('open', sheetOpen === 'privacy'\);/);
  assert.ok(html.includes("applySheet('open-privacy')"));
});
test('strings_PrivacyNotice_NamesUmamiAndGermany', () => {
  assert.match(STRINGS.en['privacy.stats'], /Umami/);
  assert.match(STRINGS.en['privacy.stats'], /Germany/);
  assert.match(STRINGS.de['privacy.stats'], /Umami/);
  assert.match(STRINGS.de['privacy.stats'], /Deutschland/);
  assert.equal(STRINGS.de['privacy.link'], 'Datenschutz');
  assert.equal(STRINGS.en['privacy.link'], 'Privacy');
});
test('indexHtml_UmamiSnippet_StaysPageViewsOnly', () => {   // the notice says "page views only": keep it true
  const tag = html.match(/<script defer src="https:\/\/stats\.freaxnx01\.ch\/g\.js"[^>]*><\/script>/)[0];
  for (const a of ['data-domains="barrel-shooter.freax.games"', 'data-exclude-search="true"', 'data-exclude-hash="true"', 'data-do-not-track="true"']) assert.ok(tag.includes(a), a);
  assert.ok(!/umami\.track|data-umami-event/.test(html), 'a custom event needs a new notice text');
});
```

- [ ] **Step 2: Run, expect failure** — `node --test test/sheet.test.mjs test/strings-markup.test.mjs` fails on the new tests only (privacy event, markup, strings missing). The Umami snippet test already passes today; that is fine, it guards later changes.

- [ ] **Step 3: `ui/sheet.js`** — header comment and one case:

```js
// Which sheet is open: null, 'ammo', 'target', 'settings' or 'privacy' (#61, #114, #123).
export function sheetAfter(open, event) {
  switch (event) {
    case 'open-ammo': return 'ammo';
    case 'open-target': return 'target';
    case 'open-settings': return 'settings';
    case 'open-privacy': return 'privacy';
```

Leave the rest of the function as it is.

- [ ] **Step 4: `ui/strings.js`** — after the `settings.lastOne` line in `PAIRS`, add (text verbatim from the spec table, so copy that, no rewording):

```js
  // privacy notice (#123)
  'privacy.link': ['Privacy', 'Datenschutz'],
  'privacy.title': ['Privacy', 'Datenschutz'],
  'privacy.aria': ['Privacy notice', 'Datenschutzhinweis'],
  'privacy.back': ['Back to settings', 'Zurück zu den Einstellungen'],
  'privacy.stats': ['This game counts visits with Umami, a statistics tool hosted by us on a server in Germany (stats.freaxnx01.ch). It sets no cookies and stores no personal data. The IP address is not stored; it is only used for a moment to look up country and region. Only page views are counted, no game events, names or entries. If the browser sends Do Not Track or an ad blocker stops the script, nothing is counted and the game runs the same.', 'Dieses Spiel zählt Besuche mit Umami, einem Statistik-Werkzeug auf einem eigenen Server in Deutschland (stats.freaxnx01.ch). Es werden keine Cookies gesetzt und keine personenbezogenen Daten gespeichert. Die IP-Adresse wird nicht gespeichert, sondern nur kurz für die Bestimmung von Land und Region verwendet. Gezählt werden nur Seitenaufrufe, keine Spielereignisse, Namen oder Eingaben. Sendet der Browser Do Not Track oder blockiert ein Adblocker das Skript, wird nichts gezählt und das Spiel läuft unverändert.'],
  'privacy.local': ['Your choices (language, hidden weapons, items already tried) stay in this browser\'s local storage. They are not sent anywhere.', 'Die Einstellungen (Sprache, ausgeblendete Waffen, schon probierte Objekte) bleiben im lokalen Speicher dieses Browsers. Sie werden nirgends hin gesendet.'],
  'privacy.cdn': ['The code libraries (three.js, physics engine) are loaded from the public servers jsDelivr and esm.sh. Like any web server, they see the IP address of the request.', 'Die Code-Bibliotheken (three.js, Physik-Engine) werden von den öffentlichen Servern jsDelivr und esm.sh geladen. Wie jeder Webserver sehen diese die IP-Adresse der Anfrage.'],
```

- [ ] **Step 5: `index.html` CSS** — after the `.settings-sub { … }` rule (~line 150) add:

```css
  .settings-foot { margin-top: 12px; padding-top: 6px; border-top: 1px solid rgba(245,239,228,0.15); }
  .link-btn { font: inherit; font-size: 12px; color: #f5efe4; opacity: 0.75; text-decoration: underline; background: none; border: 0; cursor: pointer; min-height: 38px; padding: 0 4px; touch-action: manipulation; }
  .link-btn:hover { opacity: 1; }
  .privacy-body p { font-size: 13px; line-height: 1.5; margin: 0 0 10px; max-width: 70ch; }
  @media (pointer: coarse) { .link-btn { min-height: 44px; } }
```

- [ ] **Step 6: `index.html` markup** — in `#settings` add the footer after `<div class="settings-groups" id="settings-groups"></div>`, and add the new panel right after the closing `</div>` of `#settings`:

```html
  <div class="settings-foot"><button type="button" id="privacy-open" class="link-btn" data-i18n="privacy.link">Privacy</button></div>
</div>
<div class="settings" id="privacy" role="dialog" aria-label="Privacy notice" data-i18n-aria="privacy.aria">
  <div class="settings-head"><button type="button" id="privacy-back" data-i18n-aria="privacy.back" aria-label="Back to settings">‹</button><span data-i18n="privacy.title">Privacy</span><button type="button" id="privacy-close" data-i18n-aria="settings.close" aria-label="Close">✕</button></div>
  <div class="privacy-body">
    <p data-i18n="privacy.stats">This game counts visits with Umami, a statistics tool hosted by us on a server in Germany (stats.freaxnx01.ch). It sets no cookies and stores no personal data. The IP address is not stored; it is only used for a moment to look up country and region. Only page views are counted, no game events, names or entries. If the browser sends Do Not Track or an ad blocker stops the script, nothing is counted and the game runs the same.</p>
    <p data-i18n="privacy.local">Your choices (language, hidden weapons, items already tried) stay in this browser's local storage. They are not sent anywhere.</p>
    <p data-i18n="privacy.cdn">The code libraries (three.js, physics engine) are loaded from the public servers jsDelivr and esm.sh. Like any web server, they see the IP address of the request.</p>
  </div>
</div>
```

Keep the existing `</div>` that closes `#settings` in place (the new footer goes inside it, before it); do not duplicate it.

- [ ] **Step 7: `index.html` script** — in `applySheet` add after the `settingsEl` line:

```js
  privacyEl.classList.toggle('open', sheetOpen === 'privacy');
```

Next to `const settingsEl = document.getElementById('settings');` (~3831) add `const privacyEl = document.getElementById('privacy');`, and after the `settings-close` listener (~3889):

```js
document.getElementById('privacy-open').addEventListener('click', () => {
  applySheet('open-privacy');
  document.getElementById('privacy-close').focus();
});
document.getElementById('privacy-back').addEventListener('click', () => { buildSettings(); applySheet('open-settings'); });
document.getElementById('privacy-close').addEventListener('click', () => applySheet('close'));
```

- [ ] **Step 8: Run all tests** — `node --test test/*.test.mjs` → all pass, including the old `indexHtml_EveryI18nAttribute_KeyInTable` and `STRINGS_BothLocales_SameKeys`.

- [ ] **Step 9: Commit**

```bash
git add ui/sheet.js ui/strings.js index.html test/sheet.test.mjs test/strings-markup.test.mjs
git commit -m "feat(privacy): privacy notice naming Umami (Germany), linked from the settings panel (#123)"
```

### Task 2: Browser check, docs

**Files:**
- Modify: `README.md`, `CHANGELOG.md`

**Interfaces:**
- Consumes: the finished game page.
- Produces: verified behaviour, docs.

- [ ] **Step 1: Serve and script the check** — serve the repo root (`python3 -m http.server 8123` in the background; stop it afterwards by port, `ss -ltnp 'sport = :8123'`, never `pkill -f`) and run a Python Playwright script from the scratchpad against `http://localhost:8123/index.html`. Run it in the foreground with a hard timeout, headless Chromium, fresh context per viewport. Assertions, in order:
  1. 1280×720: record `navLinks = await page.locator('#game-nav a').count()`. `#privacy` is not visible. Click `#mob-settings`: `#settings` has class `open`; `#privacy-open` is visible and sits inside `#settings`.
  2. Click `#privacy-open`: `#privacy` has class `open`, `#settings` does not; the text of `#privacy .privacy-body` contains `Umami` and, with the page in EN, `Germany`. `#privacy-close` is focused. The panel's bounding box is inside the viewport (`x >= 0`, `bottom <= 720`) and does not overlap `#game-nav` buttons that were clickable before (`#game-nav` bounding box top is below the panel bottom, or the panel is above it).
  3. Language: click the EN/DE toggle through `page.evaluate(() => document.getElementById('gg-lang-toggle').click())`. Switch so the page is German: the body contains `Deutschland` and `Umami`, `#privacy-open` text is `Datenschutz` after going back, the title span says `Datenschutz`. Switch back to English: `Germany` again. Do both with the notice open.
  4. Click `#privacy-back`: `#settings` open, `#privacy` not. Click `#privacy-open` again, click `#privacy-close`: neither open, `#sheet-backdrop` not open.
  5. Reopen the notice and press Escape: closed. Reopen and click the backdrop (`#sheet-backdrop`, at a corner point outside the panel with `position`): closed.
  6. `await page.locator('#game-nav a').count()` equals `navLinks` (no link added to the nav) and `#game-nav` contains no text matching `/privacy|datenschutz/i`.
  7. Phone 390×844 (`has_touch`, `is_mobile`), then 360×640: open ⚙, scroll to the link, tap it: the notice is visible, `document.documentElement.scrollWidth <= innerWidth`, the close button is inside the viewport and tappable (bounding box ≥ 44 px), the notice text can be scrolled to its last paragraph (`privacy.cdn` text visible after `scrollIntoView`).
  8. Network: no request to `stats.freaxnx01.ch` carries a custom event (count of POSTs to `/api/send` is 0 on localhost; `data-domains` excludes it), and no `console.error` / `pageerror` in any step.
  Do not click the physics canvas in this check; it only tests the UI.

- [ ] **Step 2: Fix what fails** — fix the cause in `index.html`, `ui/strings.js` or `ui/sheet.js`, not the check. If the same assertion fails after three attempts, stop and report what is going on.

- [ ] **Step 3: README** — add a short section before `## Credits` (`grep -n '^## ' README.md`):

```markdown
## Privacy

Barrel Blast counts page views with [Umami](https://umami.is), self-hosted on a server in
**Germany** (`stats.freaxnx01.ch`): no cookies, no personal data, IP address not stored, no game
events, and nothing is counted when the browser sends Do Not Track or the script is blocked. The
same notice, in English and German, is in the game: ⚙ settings → **Privacy** / **Datenschutz**.
The game loads three.js from jsDelivr and the physics engine from esm.sh; those servers see the
request's IP address like any web server.
```

- [ ] **Step 4: CHANGELOG** — first line under `## [Unreleased]` → `### Added`:

```
- Privacy notice (English and German): ⚙ settings → Privacy / Datenschutz opens a sheet that names Umami and the server location (Germany), says no cookies and no personal data are used and only page views are counted, and names the CDNs the code libraries come from (#123)
```

- [ ] **Step 5: Run all tests** — `node --test test/*.test.mjs` → all pass. Stop the server by port; delete the scratch script and screenshots you created outside the repo (or name them in the PR).

- [ ] **Step 6: Commit**

```bash
git add README.md CHANGELOG.md
git commit -m "docs: README and CHANGELOG for the privacy notice (#123)"
```
