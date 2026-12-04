# Invite Link for the Room Code Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The room-code Copy button copies an invite link (`…/#join=BBL-1234`); opened on the other device it lands in 🏆 → Online with a suggested name and the room filled in, and one tap on Join connects. On a phone a Share button sends the link.

**Architecture:** No new module. The existing `#join=` fragment (`joinLinkFor` / `readJoinHash` in `net/netcodec.js`) now carries room codes too; the load handler in `index.html` tries `normalizeRoom` (`net/relayclient.js`, verbatim) first and falls back to today's manual-code flow. A new `netGuestLinked(room)` shows the filled room field; `netGuestJoin` takes the name if it is still editable.

**Tech Stack:** Vanilla ES modules, `node --test`, Playwright (two browser contexts) for the live check against `wss://relay.freaxnx01.ch/`.

**Spec:** `docs/superpowers/specs/2026-12-04-issue-153-join-link-design.md`

## Delivery: one PR with #154 and #155

This plan is the **first of three** in one PR, order **#153 → #154 → #155** (plans `2026-12-04-issue-154-board-next.md`, `2026-12-04-issue-155-sharper-frames.md`). Commit per task; the PR title is `feat(multiplayer): invite link, board waits for both, sharper frames (#153, #154, #155)` and the body has `Closes #153`, `Closes #154`, `Closes #155`. If the run is cut short, the next run starts at the first unchecked task.

## Global Constraints

- `net/netlink.js`, `net/relayclient.js`, `net/netnames.js` are verbatim copies (AGENT-NOTES "Contest relay"): never edit them. `net/netcodec.js` is ours, but this plan needs no change there.
- No import cycle: `net/netcodec.js` must not import `net/relayclient.js` or `match/lobby.js`; `normalizeRoom` is used in `index.html` (already imported at `index.html:803`) and in tests.
- The link is `location.origin + location.pathname` + fragment, never `location.href` / `location.search` (no `?dev=1`).
- Peer and URL text reaches the page only through `.value` / `textContent`.
- Glossary words (`docs/glossary.md`): other player / Mitspieler, contest / Wettkampf; German with real umlauts, `Du`/`Deinem` capitalised, Swiss `ss`.
- Tests never contact the relay; only the live check (Task 3) does.

## Review Focus

- **Room before manual:** `normalizeRoom(linked, RELAY_PREFIX)` first; every `B1H.…` code returns `null` and keeps today's manual flow.
- **No connection before the tap:** opening the link must not call `netRelayOpen`.
- **Name stays editable** in the link flow until Join; `netGuestJoin` takes it once.
- **`hashchange`** does nothing while `inDuel() || JG.active || ONLINE.role`.

---

### Task 1: Room codes in the invite link, the guest's link flow

**Files:**
- Modify: `index.html` (room box markup at `:540`, `netGuestJoin` at `:5594`, after `netGuestManual` at `:5588`, `netCopy` and the Copy handlers at `:6181-6187`, the `#join=` block at `:6209-6216`)
- Modify: `ui/strings.js` (`net.roomLabel`)
- Test: `test/netcodec.test.mjs`, `test/duel.test.mjs`

**Interfaces:**
- Consumes: `joinLinkFor`, `readJoinHash` (`net/netcodec.js`), `normalizeRoom` (`net/relayclient.js`), `RELAY_PREFIX`, `openDuelDialog`, `showDuelTab`, `netShowRoomField`, `netGuestManual`, `netTakeName`, `inDuel`, `JG`, `ONLINE`.
- Produces: `netGuestLinked(room)`, `openJoinLink()`.

- [ ] **Step 1: Write the failing tests**

`test/netcodec.test.mjs`, after `joinLink_RoundTrip` (add `import { normalizeRoom } from '../net/relayclient.js';` at the top):

```js
test('joinLink_RoomCode_RoundTripAndNormalizes', () => {
  const back = readJoinHash(new URL(joinLinkFor('https://barrel-shooter.freax.games', '/', 'BBL-1234')).hash);
  assert.equal(back, 'BBL-1234');
  assert.equal(normalizeRoom(back, 'BBL'), 'BBL-1234');
  assert.equal(normalizeRoom('B1H.abcDEF_12-x', 'BBL'), null);   // a code by hand never reads as a room
  assert.equal(new URL(joinLinkFor('https://x.y', '/', 'BBL-1234')).search, '');
});
```

`test/duel.test.mjs`, at the end:

```js
// #153: the room code's Copy copies an invite link; the link opens Online → Join with the room filled in
test('indexHtml_RoomCopy_CopiesTheInviteLink', () => {
  assert.match(html, /<button id="duel-net-roomcopy" type="button" data-i18n="net\.copyLink" hidden>/);
  assert.match(html, /byId\('duel-net-roomcopy'\)\.addEventListener\('click', \(e\) => netCopy\(joinLinkFor\(location\.origin, location\.pathname, ONLINE\.room \|\| ''\), e\.currentTarget\)\);/);
  assert.match(fnBody('netCopy'), /tr\(btn\.dataset\.i18n\)/);
});
test('indexHtml_JoinLink_RoomFirstThenManualNoAutoConnect', () => {
  const body = fnBody('openJoinLink');
  assert.match(body, /const linked = readJoinHash\(location\.hash\);/);
  assert.match(body, /if \(inDuel\(\) \|\| JG\.active \|\| ONLINE\.role\) return;/);
  assert.ok(body.indexOf('normalizeRoom(linked, RELAY_PREFIX)') < body.indexOf('netGuestManual()'));
  assert.ok(!/netRelayOpen|netGuestJoin/.test(body + fnBody('netGuestLinked')), 'the link alone never connects');
  assert.match(html, /addEventListener\('hashchange', openJoinLink\);/);
  assert.ok(!/location\.(href|search)[^;]*joinLinkFor|joinLinkFor\([^)]*location\.(href|search)/.test(html));
});
test('indexHtml_NetGuestJoin_TakesTheNameIfStillEditable', () => {
  assert.match(fnBody('netGuestJoin'), /if \(!byId\('duel-net-name'\)\.disabled\) netTakeName\(\);/);
  const linked = fnBody('netGuestLinked');
  assert.match(linked, /ONLINE\.role = 'G';/);
  assert.match(linked, /byId\('duel-net-roomfield'\)\.value = room;/);
});
```

The existing `indexHtml_OnlineTab_ReleasedNoDevGate` keeps passing: `const linked = readJoinHash(location.hash);` stays, now inside `openJoinLink`.

- [ ] **Step 2: Run them to make sure they fail**

Run: `node --test test/netcodec.test.mjs test/duel.test.mjs`
Expected: FAIL on the three new `indexHtml_*` tests (`netGuestLinked`, `openJoinLink` missing; the handler still copies the code). `joinLink_RoomCode_RoundTripAndNormalizes` already passes (it pins existing behaviour).

- [ ] **Step 3: Implement**

Markup `index.html:540`: the Copy button gets `data-i18n="net.copyLink"` and the text `Copy invite link`.

`netCopy` (`:6181`), the ✔ keeps the button's own label:

```js
function netCopy(text, btn) {
  if (!navigator.clipboard) return;
  navigator.clipboard.writeText(text).then(() => { btn.textContent = '✔ ' + tr(btn.dataset.i18n); }, () => {});
}
```

Room Copy handler (`:6185`):

```js
byId('duel-net-roomcopy').addEventListener('click', (e) => netCopy(joinLinkFor(location.origin, location.pathname, ONLINE.room || ''), e.currentTarget));
```

In `netShowRoomCode` add `byId('duel-net-roomcopy').textContent = tr('net.copyLink');` (a new room resets an old ✔).

After `netGuestManual` (`:5588`):

```js
// #153: an invite link with a room code: Join with the room filled in; the name stays editable until the tap
function netGuestLinked(room) {
  ONLINE.role = 'G';
  byId('duel-net-roles').hidden = true;
  netShowRoomField();
  byId('duel-net-roomfield').value = room;
  byId('duel-net-manual').hidden = false;
  netSay('');
  byId('duel-net-roomjoin').focus();
}
```

`netGuestJoin` (`:5594`), first line: `if (!byId('duel-net-name').disabled) netTakeName();`. (`netGuestRoom` already took the name, so the guard is a no-op there.)

Replace the `#join=` block (`:6209-6216`) with:

```js
// a `#join=` link: a room code (#153) opens Online → Join with the room filled in, any other text the guest's
// manual code; nothing connects before the click. Also for a link pasted into the open game (hashchange).
function openJoinLink() {
  const linked = readJoinHash(location.hash);
  if (!linked) return;
  try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* harmless */ }
  if (inDuel() || JG.active || ONLINE.role) return;
  openDuelDialog(); showDuelTab(true);
  const room = normalizeRoom(linked, RELAY_PREFIX);
  if (room) netGuestLinked(room); else { netGuestManual(); byId('duel-net-in').value = linked; }
}
openJoinLink();
addEventListener('hashchange', openJoinLink);
```

`ui/strings.js`: `'net.roomLabel': ['Room code: tell it to the other player or send the link', 'Raumcode: sag ihn Deinem Mitspieler oder schick den Link'],`

- [ ] **Step 4: Run all tests**

Run: `node --test test/*.test.mjs`
Expected: all pass (`glossary`, `strings-markup`, `duel`, `netcodec` included).

- [ ] **Step 5: Commit**

```bash
git add index.html ui/strings.js test/netcodec.test.mjs test/duel.test.mjs
git commit -m "feat(multiplayer): the room code's Copy copies an invite link that opens the room (#153)"
```

### Task 2: Share button on phones, docs

**Files:**
- Modify: `index.html` (room row markup `:540`, `netShowRoomCode` / `netShowRoomField` at `:5503-5514`, handlers near `:6185`), `ui/strings.js`
- Modify: `README.md` (Contest row), `docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md` (the "Docs text" `append` line, same words), `CHANGELOG.md`
- Test: `test/duel.test.mjs`

**Interfaces:**
- Consumes: `joinLinkFor`, `ONLINE.room`, `tr`.
- Produces: `canShare()`, button `duel-net-roomshare`, strings `net.share`, `net.shareText`.

- [ ] **Step 1: Write the failing test** — `test/duel.test.mjs`:

```js
test('indexHtml_RoomShare_PhonesOnlyWithTheSameLink', () => {
  assert.match(html, /<button id="duel-net-roomshare" type="button" data-i18n="net\.share" hidden>Share<\/button>/);
  assert.match(fnBody('canShare'), /typeof navigator\.share === 'function' && matchMedia\('\(pointer: coarse\)'\)\.matches/);
  assert.match(fnBody('netShowRoomCode'), /byId\('duel-net-roomshare'\)\.hidden = !canShare\(\);/);
  assert.match(fnBody('netShowRoomField'), /'duel-net-roomshare'/);
  const h = handler("byId('duel-net-roomshare').addEventListener('click'");
  assert.match(h, /navigator\.share\(\{ title: document\.title, text: tr\('net\.shareText', \{ code: ONLINE\.room \}\), url: joinLinkFor\(location\.origin, location\.pathname, ONLINE\.room\) \}\)\.catch\(/);   // handler() stops at the first '});'
});
test('STRINGS_ShareKeys_EnAndDe', () => {
  assert.deepEqual([STRINGS.en['net.share'], STRINGS.de['net.share']], ['Share', 'Teilen']);
  assert.equal(STRINGS.de['net.shareText'], 'Mach mit bei meinem Wettkampf in Barrel Blast, Raum {code}');
});
```

Check how `STRINGS` is shaped in the existing tests (`STRINGS.en[key]`) and keep that form.

- [ ] **Step 2: Run it to make sure it fails** — `node --test test/duel.test.mjs` → FAIL (`duel-net-roomshare` missing).

- [ ] **Step 3: Implement**

Markup, after the room Copy button: `<button id="duel-net-roomshare" type="button" data-i18n="net.share" hidden>Share</button>`.

Near `netShowRoomCode`:

```js
// #153: the OS share sheet on phones and tablets; desktop browsers with navigator.share keep plain Copy
function canShare() { return typeof navigator.share === 'function' && matchMedia('(pointer: coarse)').matches; }
```

`netShowRoomCode`: after the `netShow([...], true)` line add `byId('duel-net-roomshare').hidden = !canShare();`. `netShowRoomField`: add `'duel-net-roomshare'` to the list it hides.

Handler, after the room Copy handler:

```js
byId('duel-net-roomshare').addEventListener('click', () => {
  if (!ONLINE.room) return;
  navigator.share({ title: document.title, text: tr('net.shareText', { code: ONLINE.room }), url: joinLinkFor(location.origin, location.pathname, ONLINE.room) }).catch(() => {});
});
```

`ui/strings.js`, after `net.copyLink`:

```js
  'net.share': ['Share', 'Teilen'],
  'net.shareText': ['Join my Barrel Blast contest, room {code}', 'Mach mit bei meinem Wettkampf in Barrel Blast, Raum {code}'],
```

Docs, in **both** `README.md` (Contest row) and the #122 spec's "Docs text" `append` line: `gives a room code (BBL-1234) to type on the other device;` → `gives a room code (BBL-1234) to type on the other device, or an invite link that opens it there;`. `docs_Phase4_ReadmeRowSectionAndChangelogFromSpec` compares the two.

CHANGELOG `[Unreleased]` → `### Changed`, first line:

```
- Online contest: Copy next to the room code copies an invite link; opened on the other device it goes straight to 🏆 → Online with the room filled in, one tap on Join connects; on a phone a Share button sends it (#153)
```

- [ ] **Step 4: Run all tests** — `node --test test/*.test.mjs` → all pass.

- [ ] **Step 5: Commit**

```bash
git add index.html ui/strings.js README.md CHANGELOG.md docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md test/duel.test.mjs
git commit -m "feat(multiplayer): share the invite link on phones, docs (#153)"
```

### Task 3: Live check, two contexts, real relay

**Files:** none; a bug found here is fixed in the Task 1–2 files and committed as `fix(multiplayer): … (#153)`.

- [ ] **Step 1: Serve** — `python3 -m http.server 8791` in the repo root (background); a Playwright script (scratchpad, not committed) with **two browser contexts** A (host) and B (guest), Chromium, 1280×720, `permissions: ['clipboard-read', 'clipboard-write']` on A. No `page.route` block: this check talks to the real relay `wss://relay.freaxnx01.ch/`. Keep it to at most three room creates (the relay rate-limits per IP).
- [ ] **Step 2: Host copies** — A opens `http://localhost:8791/index.html?dev=1`, 🏆 → Online → Create a contest. Wait for the code (`__bsNet.state().room` matches `/^BBL-\d{4}$/`). The button reads "Einladungslink kopieren" or "Copy invite link". Click it; `navigator.clipboard.readText()` must be `http://localhost:8791/index.html#join=BBL-nnnn`: **no `?dev=1`**, the button shows ✔. Screenshot A's connect dialog.
- [ ] **Step 3: Guest opens the link** — B opens the copied link exactly as copied (no query). Expect: the 🏆 dialog on the Online tab, a funny name in an **enabled** name field, the room field filled with `BBL-nnnn`, Join visible, Create/Join role buttons hidden, `location.hash` empty, and **no WebSocket opened** (`page.on('websocket')` count 0). Type a different name, tap Join. Within 15 s both pages show the lobby; A's lobby lists B's typed name. Screenshot B before Join and both lobbies.
- [ ] **Step 4: Both game kinds** — in A's lobby pick 🧱 Jenga: B sees it; switch back to 🏆 Contest. (The link only gets B into the room; the game choice is the lobby's.) Leave on both.
- [ ] **Step 5: Manual link still works, share hidden on desktop** — A: Create a contest → "Connect without server" → "Copy invite link" → the clipboard holds `…#join=B1H.…`; open it in a fresh B page: the manual box with the code filled in (today's behaviour). On A, `duel-net-roomshare` is hidden (fine pointer). Optional: a context with `isMobile: true, hasTouch: true` (390×844) shows Share when `navigator.share` exists.
- [ ] **Step 6: Already open tab** — B on `index.html` (dialog closed), set `location.hash = '#join=BBL-1234'` → the Online tab opens with `BBL-1234` filled in and nothing connects; the hash is gone.
- [ ] **Step 7: Screenshots and cleanup** — attach A's dialog with the link button, B's filled Join view (also at 390×844) and both lobbies to the PR; no console errors on either page. If the relay refuses the localhost connection (`net.relayDown`), note it in the PR and repeat Steps 2–3 on `https://barrel-shooter.freax.games/` after the merge. Stop the server.
