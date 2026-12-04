# The board after each pair waits until both press Next (#154)

## Intent

Online contest (#122): the board after each pair closes by itself after 4 s today ("Weiter in x s").
It should **stay until both players pressed Next** (owner decision 2026-12-03). Each player sees whether
the other one is ready (✔). On the same device nothing changes: one Next button. Leaving keeps the
existing leave logic. Tester feedback 2026-12-03 #02 (`docs/ai-notes/feedback/2026-12-03-mp-online.md`).

## One PR with #153 and #155

Second of three plans in one PR, order **153 → 154 → 155**. #153 only touches the connect dialog, #155
only the frames; this one touches the board (`showBoard` / `paintBoard`, `checkStep`) and adds one
message.

## Today (evidence)

- `MATCH.boardMs: 4000` (`match/rounds.js:10`), used only online.
- `checkStep()` (`index.html:5916`): when both results are in, `showBoard()` and `countNextIn()`; then
  `duelLater(() => showFinal(''), MATCH.boardMs)` on the last pair, else the **host** runs
  `duelLater(() => hostGo(step.go), MATCH.boardMs)`. The guest goes on when `go {k+1}` arrives
  (`onGo`, `index.html:5825`, hides the board).
- `countNextIn()` (`index.html:5924`) writes `duel.nextIn` ("Weiter in {s} s") into `#duel-board-nextin`.
- `paintBoard()` (`index.html:5306`): `duel-board-next` hidden online, `duel-board-nextin` shown online.
- The board is a full-screen overlay (`.duel-overlay`, z-index 30, `index.html:234`, `:571`): the ✕ of the
  duel bar under it cannot be clicked. Escape opens the leave question (`duelKey`, `index.html:5390`);
  `#duel-confirm` comes later in the DOM, so it shows above the board.
- Leaving: `quitDuel()` → `netLeave()` sends `bye`; the other device runs `onlineGone()` → final board
  with "The other player left". A dropped link runs the same via `netPeerState`.
- Online Jenga (#141) has no pair board: it ends in its own panel `#jg-over`, where the host's "Play
  again" sends `back` and the guest waits for the host (`jg.waitHost`). `back` and `#jg-over` are not
  changed here.

## Design

### Protocol: one new reliable message `next`

| Message | Sent by | Fields | Meaning |
|---|---|---|---|
| `next` | both | `k` (int, 0..`MATCH.maxPairs - 1`) | "I pressed Next on the board of pair k" |

- Validated in `net/netcodec.js` like `go`: `next: (m) => (int(m.k, 0, K_MAX) ? { type: 'next', k: m.k } : null)`.
- The host takes it from peer 1 (`netHostMessage`), the guest from the host (`netGuestMessage`); both
  call `onNext(m)`.
- `onNext` counts only for the running pair (`m.k === DUEL.k`) of an active online contest, never
  during online Jenga (`JG.active` → nothing; `DUEL.online && DUEL.active` is false there anyway).
- A `next` that arrives before this device shows the board (it still waits for a `done`) is kept: the
  mark is per pair, so the board shows the ✔ as soon as it opens.

### State and rule

- `DUEL.nextMarks = [false, false]` (by player id: 0 host, 1 guest), reset in `startOnlineDuel` and
  in `onGo` for each new pair.
- Pure rule in `match/rounds.js`:

  ```js
  // online (#154): the board of pair k waits for both players; marks[p] = player p pressed Next
  export function boardStep(duel, k, marks) {
    return marks[0] && marks[1] ? nextStep(duel, k) : null;
  }
  ```

- After my press or the other player's `next`, `advanceBoard()` runs `boardStep`:
  - `{ final: true }` → **both devices** show the final board (both know both marks);
  - `{ go }` → the **host** sends `go` (`hostGo(step.go)`); the guest waits for it (`onGo` hides the board);
  - `null` → nothing yet.
- `MATCH.boardMs`, `countNextIn()` and the timers in `checkStep` go. `checkStep` only shows the board.
- The host's watchdog (`watchGuest`) already skips `phase === 'board'`; it needs no change.

### The board online

```
┌──────────── Pair 3 / 7 ────────────┐
│ Pyramid · Wrecking ball             │
│ 🏆 Schwups-Susi ✔   ✔ Down · 4 …    │
│    Kugel-Kurt       ✗ 60 % down …   │
│ Points 2 : 1                        │
│ Waiting for Kugel-Kurt…             │   ← only after my press, until theirs
│          [ Leave ]  [ Next ]        │   ← Next disabled after my press
└─────────────────────────────────────┘
```

- **Next** is visible online too. Press → `DUEL.nextMarks[DUEL.me] = true`, send `next {k}`, the
  button is disabled, `advanceBoard()`.
- ✔ after the name of each player who pressed Next (`.duel-name` text, like the lobby's ready ✔).
- `#duel-board-nextin` (id kept) shows `net.waitOpp` "Waiting for {name}…" after my press while the
  other mark is missing; hidden otherwise.
- **Leave** (`#duel-board-leave`, online only) opens the existing leave question (`#duel-confirm`). The
  board can now stay open for a long time and a phone has no Escape; without it the only way out would
  be closing the tab. "Leave" → `quitDuel()` → `bye` → the other device's final board says "The other
  player left" (existing).
- Local (same device): unchanged; one Next, no Leave on the board, no ✔.

### Mixed versions

A device without #154 would never send `next`, so a new device would wait on the board. The Leave
button is the way out; `net.version` is shown only for unknown `start` messages and is not extended
(see A4).

## Strings (`ui/strings.js`)

- **Removed:** `duel.nextIn` (no countdown any more). Its row also goes from the "Strings" table of
  `docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md`; the test
  `STRINGS_DuelKeysFromSpec_BoardToHints_ExactTexts` counts 13 → 12 rows (a requirement change, not a
  test bent to pass).
- **Reused:** `net.waitOpp` "Waiting for {name}…" / "Warte auf {name}…", `duel.nextBtn`, `net.leave`
  "Leave" / "Verlassen".
- No new key.

## Docs text

CHANGELOG `[Unreleased]` → `### Changed`:
`- Online contest: the board after each pair stays until both players pressed Next; a ✔ shows who is ready, and Leave on the board ends the contest (#154)`

README: no change (the Contest row says nothing about the board timing).

## Testing

- `test/rounds.test.mjs`: `boardStep` (no step with 0 or 1 marks, `{ go }` / `{ final }` with both;
  `null` while a result is missing); `MATCH.boardMs` is gone.
- `test/netcodec.test.mjs`: `next` accepted for k 0..9, rejected for −1, 10, 1.5, missing k.
- `test/duel.test.mjs` (source asserts): `checkStep` has no `duelLater`/`boardMs`; `onNext` checks
  `m.k !== DUEL.k`; the Next click goes to `onlineNext` online and `nextCombination` locally; the host
  sends `go` from `advanceBoard` only; `paintBoard` uses `net.waitOpp`; markup has `duel-board-leave`.
- `test/online-jenga.test.mjs` keeps passing (the `back` branches are untouched).
- Live check (plan Task 3): two contexts against the real relay.

## Out of scope

- The Jenga end panel (it already waits for the host's choice).
- A timeout that advances the board after all (decided: wait for both).
- A protocol version handshake.

## Assumptions

- **A1 [high]** One message `next {k}` from both sides, and each device decides itself once it has both
  marks; the host alone sends `go`. Rejected: the guest sends `ready`, the host answers with a
  `board-state` broadcast (an extra message type for the same information). Evidence: host-authoritative
  `go` in `checkStep` / `hostGo` (`index.html:5916-5922`, `:5820`).
- **A2 [high]** On the last pair both devices show the final board as soon as both marks are in, without
  a host message. Same as today, where both ran `showFinal` on their own timer (`index.html:5921`).
- **A3 [med]** A Leave button on the online board. Not in the issue, but the board no longer closes by
  itself and a phone has no Escape; Leave reuses `#duel-confirm` and `quitDuel()`, so the existing leave
  logic applies (issue: "Verlässt einer den Wettkampf, gilt die bestehende Abbruch-Logik"). Rejected: no
  button (players stuck when the other one walked away), a timeout (contradicts the decision).
- **A4 [low]** Both devices run the same build; the Leave button covers a mixed pair. Rejected: a version
  field in `hello` (protocol change for a rare case; GitHub Pages serves one build). Evidence: no service
  worker in `pwa/` (only `iosinstall.js`).
- **A5 [med]** `duel.nextIn` and `MATCH.boardMs` are removed, not kept unused; the #122 spec's string table
  loses the row and the count test goes 13 → 12. Rejected: keeping a dead string to keep the count.
  Evidence: `test/duel.test.mjs:141-147`.
- **A6 [high]** ✔ goes into the name text (`Name ✔`), no new column. The row grid has three columns
  (`.duel-row`, `index.html:293`) shared with the lobby. Rejected: a fourth span (CSS change in two places).
