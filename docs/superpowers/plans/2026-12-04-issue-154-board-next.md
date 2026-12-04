# Board Waits for Both Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Online, the board after each pair stays until both players pressed Next; each sees the other's ✔; a Leave button on the board opens the existing leave question. On the same device nothing changes.

**Architecture:** A new reliable message `next {k}` (validated in `net/netcodec.js`) and a pure rule `boardStep(duel, k, marks)` in `match/rounds.js`. In `index.html`, `DUEL.nextMarks` holds who pressed; `onlineNext()` (my press) and `onNext(m)` (theirs) both run `advanceBoard()`: final board on both devices, or the host sends `go`. The 4 s timer (`MATCH.boardMs`, `countNextIn`) goes.

**Tech Stack:** Vanilla ES modules, `node --test`, Playwright (two browser contexts) for the live check against `wss://relay.freaxnx01.ch/`.

**Spec:** `docs/superpowers/specs/2026-12-04-issue-154-board-next-design.md`

## Delivery: one PR with #153 and #155

Second of three plans in one PR, order **#153 → #154 → #155**. Start only after #153's tasks are committed; #155 follows. Commit per task.

## Global Constraints

- `net/netlink.js`, `net/relayclient.js`, `net/netnames.js` stay verbatim. `net/netcodec.js` is ours.
- No import cycle: `net/netcodec.js` already imports `match/rounds.js`; `match/rounds.js` must not import `net/netcodec.js`.
- Every incoming message through `parseMessage`; the board shows names only via `textContent`.
- Local mode (same device) keeps exactly today's board: one Next, no ✔, no Leave.
- Online Jenga (`JG`, `#jg-over`, the `back` branches) is not touched.
- Glossary words; German with real umlauts and capitalised `Du`.

## Review Focus

- **Only the running pair counts:** `onNext` ignores `m.k !== DUEL.k`, an inactive or local duel, and online Jenga.
- **Marks reset per pair** in `onGo` (both devices) and `startOnlineDuel`; never in `showBoard` (a `next` may arrive before my board opens).
- **Host-authoritative `go`:** only `advanceBoard` on the host calls `hostGo`; no timer calls it any more.
- **Final on both:** with both marks on the last pair each device runs `showFinal('')` itself.
- **Leaving from the board:** `duel-board-leave` → `#duel-confirm` → `quitDuel()` → `bye`; the other device's `onlineGone` shows the final board with "The other player left".

---

### Task 1: `next` message and `boardStep` rule

**Files:**
- Modify: `net/netcodec.js` (`VALIDATORS`), `match/rounds.js` (`MATCH`, new `boardStep`)
- Test: `test/netcodec.test.mjs`, `test/rounds.test.mjs`

**Interfaces:**
- Consumes: `nextStep(duel, k)`, `K_MAX`, `int`.
- Produces: `parseMessage` accepts `{ type: 'next', k }`; `boardStep(duel, k, marks)` → `null | { go } | { final: true }`. (`MATCH.boardMs` stays until Task 2 removes its last use.)

- [ ] **Step 1: Write the failing tests**

`test/netcodec.test.mjs`, after `parseMessage_SmallAndGarbage`:

```js
test('parseMessage_Next_RunningPairIndexOnly', () => {
  assert.deepEqual(P({ type: 'next', k: 0 }), { type: 'next', k: 0 });
  assert.deepEqual(P({ type: 'next', k: 9, extra: 1 }), { type: 'next', k: 9 });
  for (const k of [-1, 10, 1.5, '2', undefined]) assert.equal(P({ type: 'next', k }), null, String(k));
});
```

`test/rounds.test.mjs` (add `boardStep` to the import):

```js
test('boardStep_WaitsForBothMarks_ThenNextStep', () => {
  const pairs = [{ target: 'barrels', weapon: 'basketball' }, { target: 'cards', weapon: 'tennisball' }];
  const r = { destroyed: true, shots: 3, ms: 9000, down: 21, total: 21 };
  let d = createDuel({ scoring: 'shots', pairs });
  d = recordResult(recordResult(d, 0, 0, r), 0, 1, r);
  assert.equal(boardStep(d, 0, [false, false]), null);
  assert.equal(boardStep(d, 0, [true, false]), null);
  assert.equal(boardStep(d, 0, [false, true]), null);
  assert.deepEqual(boardStep(d, 0, [true, true]), { go: 1 });
  d = recordResult(recordResult(d, 1, 0, r), 1, 1, r);
  assert.deepEqual(boardStep(d, 1, [true, true]), { final: true });
});
test('boardStep_MissingResult_NoStepEvenWithBothMarks', () => {
  const d = recordResult(createDuel({ scoring: 'clock', pairs: [{ target: 'barrels', weapon: 'basketball' }] }), 0, 0, { destroyed: false, shots: 1, ms: 1, down: 0, total: 21 });
  assert.equal(boardStep(d, 0, [true, true]), null);
});
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `node --test test/netcodec.test.mjs test/rounds.test.mjs`
Expected: FAIL (`next` unknown → null; `boardStep` not exported).

- [ ] **Step 3: Implement**

`net/netcodec.js`, `VALIDATORS`, after `go`:

```js
  next: (m) => (int(m.k, 0, K_MAX) ? { type: 'next', k: m.k } : null),   // #154: "I pressed Next on board k"
```

`match/rounds.js`, after `nextStep`:

```js
// online (#154): the board of pair k waits for both players; marks[p] = player p pressed Next there
export function boardStep(duel, k, marks) {
  return marks[0] && marks[1] ? nextStep(duel, k) : null;
}
```

- [ ] **Step 4: Run** `node --test test/*.test.mjs` → all pass.

- [ ] **Step 5: Commit**

```bash
git add net/netcodec.js match/rounds.js test/netcodec.test.mjs test/rounds.test.mjs
git commit -m "feat(multiplayer): next message and the both-ready board rule (#154)"
```

### Task 2: The online board waits for both

**Files:**
- Modify: `index.html` (board markup `:571-580` and CSS `:279`; imports of `match/rounds.js`; `paintBoard` `:5306`; the Next click handler `:5414`; `startOnlineDuel` `:5802`; `onGo` `:5825`; `netHostMessage` `:5653`; `netGuestMessage` `:5685`; `checkStep` / `countNextIn` `:5916-5927`)
- Modify: `match/rounds.js` (drop `MATCH.boardMs`), `ui/strings.js` (remove `duel.nextIn`), `docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md` (remove the `duel.nextIn` table row), `CHANGELOG.md`
- Test: `test/duel.test.mjs`, `test/rounds.test.mjs`

**Interfaces:**
- Consumes: `boardStep`, `parseMessage` `next`, `hostGo`, `showFinal`, `netSend`, `playerName`, `quitDuel`, `duelConfirmEl`.
- Produces: `DUEL.nextMarks`, `onlineNext()`, `onNext(m)`, `advanceBoard()`, button `duel-board-leave`.

- [ ] **Step 1: Write the failing tests** — in `test/rounds.test.mjs` add `test('MATCH_NoBoardTimer', () => assert.equal('boardMs' in MATCH, false));`; in `STRINGS_DuelKeysFromSpec_BoardToHints_ExactTexts` (`test/duel.test.mjs`) change `assert.equal(rows.length, 13)` to `12` (the spec row goes in Step 3); and at the end of `test/duel.test.mjs`:

```js
// #154: online the board waits until both pressed Next; ✔ per player; Leave on the board
test('indexHtml_CheckStep_ShowsTheBoardNoTimer', () => {
  const body = fnBody('checkStep');
  assert.match(body, /showBoard\(\);/);
  assert.ok(!/duelLater|boardMs|hostGo|showFinal/.test(body), body);
  assert.ok(!html.includes('function countNextIn('));
  assert.ok(!html.includes("'duel.nextIn'"));
});
test('indexHtml_Next_LocalOneButtonOnlineMarks', () => {
  assert.match(html, /byId\('duel-board-next'\)\.addEventListener\('click', blurAfter\(\(\) => \(DUEL\.online \? onlineNext\(\) : nextCombination\(\)\)\)\);/);
  const mine = fnBody('onlineNext');
  assert.match(mine, /DUEL\.nextMarks\[DUEL\.me\] = true;/);
  assert.match(mine, /netSend\(\{ type: 'next', k: DUEL\.k \}\);/);
  assert.match(mine, /advanceBoard\(\);/);
  const theirs = fnBody('onNext');
  assert.match(theirs, /!DUEL\.online \|\| !DUEL\.active \|\| m\.k !== DUEL\.k/);
  assert.match(theirs, /DUEL\.nextMarks\[1 - DUEL\.me\] = true;/);
  assert.match(fnBody('netHostMessage'), /msg\.type === 'next'\) \{ onNext\(msg\); return; \}/);
  assert.match(fnBody('netGuestMessage'), /msg\.type === 'next'\) \{ onNext\(msg\); return; \}/);
});
test('indexHtml_AdvanceBoard_FinalOnBothGoOnlyFromTheHost', () => {
  const body = fnBody('advanceBoard');
  assert.match(body, /const step = boardStep\(DUEL\.duel, DUEL\.k, DUEL\.nextMarks\);/);
  assert.match(body, /if \(step\.final\) \{ showFinal\(''\); return; \}/);
  assert.match(body, /if \(ONLINE\.role === 'H'\) hostGo\(step\.go\);/);
  assert.match(fnBody('onGo'), /nextMarks: \[false, false\]/);
  assert.match(fnBody('startOnlineDuel'), /nextMarks: \[false, false\]/);
});
test('indexHtml_PaintBoard_TicksWaitAndLeaveOnlineOnly', () => {
  const body = fnBody('paintBoard');
  assert.match(body, /DUEL\.online && DUEL\.nextMarks\[p\] \? ' ✔' : ''/);
  assert.match(body, /tr\('net\.waitOpp', \{ name: playerName\(1 - DUEL\.me\) \}\)/);
  assert.match(body, /byId\('duel-board-leave'\)\.hidden = !DUEL\.online;/);
  assert.match(body, /byId\('duel-board-next'\)\.disabled = DUEL\.online && DUEL\.nextMarks\[DUEL\.me\];/);
  assert.match(html, /<button id="duel-board-leave" type="button" data-i18n="net\.leave" hidden>Leave<\/button>/);
  assert.match(html, /byId\('duel-board-leave'\)\.addEventListener\('click', blurAfter\(\(\) => \{ duelConfirmEl\.hidden = false; \}\)\);/);
});
```

- [ ] **Step 2: Run them to make sure they fail** — `node --test test/duel.test.mjs test/rounds.test.mjs` → FAIL (`MATCH_NoBoardTimer`, the four new tests, and the row count until the spec row is removed).

- [ ] **Step 3: Implement**

Import `boardStep` with the other `match/rounds.js` names.

Markup, board actions (`:578`): `<div class="duel-actions"><button id="duel-board-leave" type="button" data-i18n="net.leave" hidden>Leave</button><button id="duel-board-next" …>Next</button></div>`. CSS `:279`: add `#duel-board-leave[hidden]` to the `display: none` list.

`paintBoard` (`:5306`), the name line and the end:

```js
    el.querySelector('.duel-name').textContent = playerName(p) + (DUEL.online && DUEL.nextMarks[p] ? ' ✔' : '');
  …
  const waiting = DUEL.online && DUEL.nextMarks[DUEL.me] && !DUEL.nextMarks[1 - DUEL.me];
  byId('duel-board-next').disabled = DUEL.online && DUEL.nextMarks[DUEL.me];
  byId('duel-board-leave').hidden = !DUEL.online;
  byId('duel-board-nextin').hidden = !waiting;
  byId('duel-board-nextin').textContent = waiting ? tr('net.waitOpp', { name: playerName(1 - DUEL.me) }) : '';
```

(remove the old `duel-board-next` hidden / `duel-board-nextin` lines). The local duel never has `nextMarks`; `DUEL.online` is false there, so the reads are guarded.

Handlers (`:5414`):

```js
byId('duel-board-next').addEventListener('click', blurAfter(() => (DUEL.online ? onlineNext() : nextCombination())));
byId('duel-board-leave').addEventListener('click', blurAfter(() => { duelConfirmEl.hidden = false; }));
```

`startOnlineDuel`: add `nextMarks: [false, false]` to the `DUEL = { … }` object. `onGo`: add `nextMarks: [false, false]` to its `Object.assign(DUEL, { … })`.

Replace `checkStep` and delete `countNextIn`:

```js
// both results in: the board; it stays until both pressed Next (#154)
function checkStep() {
  if (!bothDone(DUEL.duel, DUEL.k) || DUEL.phase === 'board' || DUEL.phase === 'final') return;
  showBoard();
}
// my Next on the online board: mark, tell the other player, go on if they are ready too
function onlineNext() {
  if (!DUEL.online || DUEL.phase !== 'board' || DUEL.nextMarks[DUEL.me]) return;
  DUEL.nextMarks[DUEL.me] = true;
  netSend({ type: 'next', k: DUEL.k });
  paintBoard();
  advanceBoard();
}
// the other player's Next, for the running pair only (it may come before my board opens)
function onNext(m) {
  if (!DUEL.online || !DUEL.active || m.k !== DUEL.k || DUEL.phase === 'final') return;
  DUEL.nextMarks[1 - DUEL.me] = true;
  if (DUEL.phase === 'board') { paintBoard(); advanceBoard(); }
}
// both marks: the final board on both devices, or the host starts the next pair (the guest waits for `go`)
function advanceBoard() {
  const step = boardStep(DUEL.duel, DUEL.k, DUEL.nextMarks);
  if (!step) return;
  if (step.final) { showFinal(''); return; }
  if (ONLINE.role === 'H') hostGo(step.go);
}
```

Messages: in `netHostMessage`, after the `prog` line add `if (msg.type === 'next') { onNext(msg); return; }`; in `netGuestMessage`, after `if (msg.type === 'go') …` add the same line.

`match/rounds.js`: delete the `boardMs: 4000, …` line from `MATCH`. Strings: delete `'duel.nextIn'` from `ui/strings.js`; delete the `| \`duel.nextIn\` | Next in {s} s | Weiter in {s} s |` row in the #122 spec's "Strings" table.

CHANGELOG `[Unreleased]` → `### Changed`, after #153's line:

```
- Online contest: the board after each pair stays until both players pressed Next; a ✔ shows who is ready, and Leave on the board ends the contest (#154)
```

- [ ] **Step 4: Run all tests** — `node --test test/*.test.mjs` → all pass (`duel`, `online-jenga`, `strings-markup`, `glossary` included). `grep -n "boardMs\|nextIn" index.html match/*.js ui/strings.js` → nothing.

- [ ] **Step 5: Commit**

```bash
git add index.html match/rounds.js ui/strings.js CHANGELOG.md docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md test/duel.test.mjs test/rounds.test.mjs
git commit -m "feat(multiplayer): the board after each pair waits until both press Next (#154)"
```

### Task 3: Live check, two contexts, real relay

**Files:** none; a bug found here is fixed in the Task 1–2 files and committed as `fix(multiplayer): … (#154)`.

- [ ] **Step 1: Connect** — `python3 -m http.server 8791` (background). Playwright, Chromium, two browser contexts A (host) and B (guest), 1280×720, both `http://localhost:8791/index.html?dev=1`, **without** a slow-clock init script and **without** `page.route` blocking the relay. A: 🏆 → Online → Create a contest; B: Join a contest, type A's room code (or open #153's invite link), Join. B Ready, A Start with Pairs = a template, 5 pairs.
- [ ] **Step 2: First board waits** — end pair 0 on both quickly: `__bsDuel.endTurn(true)` on A and on B (after the countdown, `__bsDuel.state().phase === 'play'`). Both show the board. Wait **8 s** (twice the old 4 s): both still on the board, `phase === 'board'`, `k === 0`, Next enabled, no "Weiter in" text.
- [ ] **Step 3: One presses** — click Next on B: B's Next disabled, B shows "Warte auf <A's name>…" (or English), B's row has ✔; A's board shows ✔ after B's name within 1 s, A's Next still enabled. Screenshot both.
- [ ] **Step 4: Both press** — click Next on A: within 2 s both leave the board and pair 1 starts (`k === 1`, countdown); marks reset (`nextMarks` `[false, false]` on both).
- [ ] **Step 5: Reverse order and final** — on pair 1 A presses first, then B (works the same way). Shorten to the last pair with `endTurn` on both for pairs 2–4; on the last board both press Next → both show the final board at the same time.
- [ ] **Step 6: Leave from the board** — Play again (host) → lobby → B Ready → Start; end pair 0 on both; on B click Leave on the board → the question "Wettkampf verlassen?" shows above the board → Verlassen. A shows the final board with "Mitspieler ist gegangen" within 10 s.
- [ ] **Step 7: Local unchanged** — on A, 🏆 → Same device → Start contest; play pair 0 through for both players (`endTurn`): the board has one Next, no Leave, no ✔; Next goes on at once.
- [ ] **Step 8: Online Jenga unaffected** — connect again, lobby → 🧱 Jenga → Start; `__bsJenga.forceFall()` on A → the end panel on both, "Nochmal" on A → both back in the lobby (B un-readied).
- [ ] **Step 9: Screenshots and cleanup** — attach: board on A and B after B's press (✔ and the waiting line), the final board on both, A's final board after B left, at 1280×720, plus B's board at 390×844. No console errors on either page. Stop the server.
