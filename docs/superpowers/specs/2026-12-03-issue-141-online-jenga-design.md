# Online Jenga: two players take turns on one tower (#141)

## Intent

Real Jenga for two over the internet: **one shared tower**, the players **take turns**, **one block per
turn**, and whoever makes the tower fall loses. It builds on the online lobby of the contest (#122 phase 3
and 4: room code `BBL-…`, relay, WebRTC data channels) and on push and pull from #140.

## Decisions (owner, 2026-12-03)

- **2 players online**, one tower, turns alternate, one block per turn. The tower falls → the player whose
  turn it is loses.
- **Host-authoritative physics.** Only the host steps the physics. The guest sends its hold inputs (block,
  direction sign, hold on / off); the host applies them like its own hold and streams the 54 block poses to
  the guest at **20 Hz** on netlink's unreliable `pose` channel. The guest renders them **interpolated**
  (100 ms behind). `net/netlink.js` stays verbatim (ADR 0001).
- **Reuse the online lobby** (`ONLINE`, `onlineLink()`, room codes, relay, "Connect without server") and the
  🏆 flow: the lobby gets a **Game** choice `🏆 Contest / 🏆 Wettkampf` or `🧱 Jenga`.
- **A turn ends** when the moved block is out (`isPulled`) **and the tower has settled** (`SETTLE`,
  `startSettle` / `settleStep` from `ui/random-mode.js`), or when the **turn time** runs out.
- **Turn time: 60 s. Time up = that player loses** ("Die Zeit ist um"). The clock stops while the tower
  settles after a block came out. See A3.
- **Full screen**, no split: both see the same tower, each from their own camera. The bar shows whose turn
  it is; the other player watches (their pointer does nothing).
- Tower fell = `hasFallen` in `targets/jenga.js` (via `jengaOver` in `updateJengaRules`).

## Flow

```mermaid
sequenceDiagram
  participant H as Host (physics)
  participant G as Guest
  Note over H,G: lobby as in #122, host picks Game = 🧱 Jenga, guest ticks Ready
  H->>G: jstart {first}
  Note over H,G: both build the Jenga tower; only H steps physics
  loop every 50 ms
    H-->>G: pose packet (seq, ms, held, 54 × pos+quat)  [unreliable]
  end
  H->>G: jturn {n, player, phase: move, left, out}
  alt guest's turn
    G->>H: jhold {n, on: true, i, s}
    G->>H: jhold {n, on: false}
  end
  Note over H: block out → phase settle (clock stops) → settled → next turn
  H->>G: jturn {n+1, player: other, phase: move, …}
  Note over H: tower fell or time up
  H->>G: jover {loser, why}
  H->>G: back (Play again → lobby)
```

## Turn rules (pure module `match/jenga-turns.js`)

| phase | what happens | next |
|---|---|---|
| `move` | the current player may hold blocks, any number of tries | a block newly out → `settle`; time ≥ 60 s → `over` (`time`); tower fell → `over` (`fell`) |
| `settle` | nobody may hold; the clock stops; the mover's last hold is released | `settleStep` done (1 s quiet, or 6 s cap) → `move` for the other player, `n + 1`; tower fell → `over` (`fell`, the mover loses) |
| `over` | nobody may hold; poses keep streaming so the guest sees the collapse | — |

- "Out" = the number of pulled blocks grew during the turn (`b.jenga.pulled`, counted by
  `updateJengaRules`). A second block knocked out in the same turn still ends only this one turn.
- The fall check comes first in every phase: a tower that falls while settling counts against the mover.
- Pulled blocks are not stacked on top (as in #34). The tower only gets thinner, so a game always ends.

## Pose stream (`net/jengapose.js`, ours)

Binary, little endian, one packet = one snapshot:

| bytes | field |
|---|---|
| 0-1 | magic `0x4A 0x47` ("JG"); a JPEG frame starts with `FF D8 FF`, so the two never mix |
| 2 | version `1` |
| 3 | block count (54; at most 64) |
| 4-7 | `seq` uint32, +1 per packet |
| 8-11 | `ms` uint32, the host's `performance.now()` |
| 12-13 | `held` int16, the held block or −1 |
| 14-15 | 0 |
| 16 + 28·i | block i: `x y z qx qy qz qw` float32 |

54 blocks = 1528 bytes, 20 Hz ≈ 30 KB/s. `parseJengaPose(buf, count)` returns a fresh object or `null`:
exact length, magic, version, count, every number finite, |position| ≤ 500, quaternion length 0.5-1.5
(normalised on the way in), `held` in −1…count−1. On the guest, `clockOffset` keeps the smallest
`arrival − ms` seen (the fastest packet), `pushSnap` keeps the last 4 snapshots by `seq` (late and
duplicate packets are dropped), and `poseAt(snaps, hostTime)` interpolates linearly (positions) and by
normalised lerp (quaternions, shortest way) at `now − offset − 100 ms`; outside the buffer it holds the
nearest snapshot, it never extrapolates.

## Messages (reliable `ev` channel, validated in `net/netcodec.js`)

| type | from | fields |
|---|---|---|
| `lobby` | host | the #122 fields plus `game` ∈ `contest`, `jenga` (missing → `contest`) |
| `jstart` | host | `first` 0/1 (drawn at random by the host) |
| `jturn` | host | `n` 0-999, `player` 0/1, `phase` ∈ `move`, `settle`, `left` 0-60000 (ms), `out` 0-64 |
| `jhold` | guest | `n` 0-999, `on` bool; with `on: true` also `i` 0-63 and `s` ∈ −1, 1 |
| `jover` | host | `loser` 0/1, `why` ∈ `fell`, `time` |
| `back`, `bye` | as in #122 | — |

The host takes a `jhold` only when it is the guest's turn (`mayHold(match, GUEST)`), `n` is the running
turn and `i` is a block that exists. The guest computes the sign itself with `holdSign` (#140) from its
own camera and touch point, so "pull toward you" means toward the guest's view. A raw `jstart` that
`parseMessage` refuses means another build: `net.version` and leave, like `start` in #122.

## UI

```text
Desktop 1280×720, guest, host's turn                    Phone 390×844, my turn
┌──────────────────────────────────────────────┐        ┌──────────────────────────┐
│        ┌──────────────────────────────┐   ✕  │        │ Du bist dran · 0:42  ✕   │  #jg-bar
│        │ Turbo Tony ist dran · 0:42 · │      │        │ Klötze draussen: 3       │
│        │ Klötze draussen: 3           │      │        │ [👈 Ziehen]  [?]         │  #mob-bar (rest hidden)
│        └──────────────────────────────┘      │        │                          │
│                  ▓▓▓▓▓                       │        │          ▓▓▓▓▓           │
│                  ▓▓▓▓▓   (tower, own camera) │        │          ▓▓▓▓▓           │
│                  ▓▓▓▓▓                       │        │          ▓▓▓▓▓           │
│                                  [👉 Push]   │        │                          │
└──────────────────────────────────────────────┘        └──────────────────────────┘
```

- `body.jg` hides the 🎯 and 💥 lists and buttons, paint, the 🎯 Throw toggle, 🎲, 🏆, Reset, Auto-Play,
  🌋, the HUD and the hint. The direction toggle (#140), ⏺, ⚙ and ? stay.
- `#jg-bar` (top centre): `Du bist dran` / `{name} ist dran` / `Klotz draussen, der Turm beruhigt sich`,
  the turn clock `0:42` (red below 10 s, hidden while settling), `Klötze draussen: n`, and ✕ (leave, with a
  confirm `Jenga verlassen?` Verlassen / Bleiben).
- `#jg-msg` (centre, 1.5 s) at every turn start: `Du bist dran!` / `{name} ist dran`.
- `#jg-over` panel at the end: the reason (`Der Turm ist umgefallen` / `Die Zeit ist um` /
  `Mitspieler ist gegangen` / `Verbindung verloren`) and the result (`Du gewinnst!` / `{name} gewinnt`).
  Host: `nochmal` (back to the lobby, the guest ticks Ready again) and `Verlassen`. Guest: `Verlassen` and
  `{name} kann das nächste Spiel starten`.
- The held block glows with `jengaHeldMatl` on both screens (the guest takes it from `held` in the pose).
- Keys: W (direction, #140) and Escape (leave confirm). Every other game key does nothing; Shift does not
  start the earthquake; R does not reset.
- Leaving or the end panel's Verlassen restores the object and the throw toggle from before the game.

## Strings (`ui/strings.js`, `[en, de]`)

| key | en | de |
|---|---|---|
| `net.game` | Game | Spiel |
| `net.game.contest` | 🏆 Contest | 🏆 Wettkampf |
| `net.game.jenga` | 🧱 Jenga | 🧱 Jenga |
| `jg.you` | Your turn | Du bist dran |
| `jg.them` | {name}'s turn | {name} ist dran |
| `jg.youGo` | Your turn! | Du bist dran! |
| `jg.settling` | Block out, the tower settles | Klotz draussen, der Turm beruhigt sich |
| `jg.out` | Blocks out: {n} | Klötze draussen: {n} |
| `jg.why.fell` | The tower fell | Der Turm ist umgefallen |
| `jg.why.time` | Time is up | Die Zeit ist um |
| `jg.win` | You win! | Du gewinnst! |
| `jg.wins` | {name} wins | {name} gewinnt |
| `jg.leave` | Leave Jenga? | Jenga verlassen? |
| `jg.leaveBtn` (aria) | Leave | Verlassen |
| `jg.waitHost` | {name} can start the next game | {name} kann das nächste Spiel starten |

Reused: `net.left`, `net.lost`, `net.version`, `net.leave`, `duel.rematch` (nochmal), `duel.leaveYes`,
`duel.leaveNo`. Glossary: "other player / Mitspieler", no "opponent", no martial words.

## Building on #122 phase 4

Phase 4 is being implemented in parallel (worktree `feat/122-multiplayer-phase4`). This design expects its
**merged** state, in particular (names as in that branch):

- `oppPeer()`; `netHostMessage` / `netGuestMessage` dispatching `bye`, `start`, `go`, `prog`, `done`,
  `back`; `netPeerState` ending a running game on `failed` / `closed` / `disconnected` / `timeout`.
- `createLink({ …, onPose: onFrame, … })` in `onlineLink()`; `onFrame` checks `isJpegFrame`.
- `hostStartContest()` behind `#duel-net-start`; `startOnlineDuel` (its preamble `stopRandomMode();
  stopAutoPlay(); cancelCharge();`); `rematchOnline()` / `guestBack()` (host sends `back`, both go to the
  lobby, guest un-readied); `netLeave()`, `openLobby()`, `netSendLobby()`, `lobbyView()`.
- The Online tab released for everyone (no `DEV` gate) — see A8.

## Testing

- `test/jenga-turns.test.mjs`: every transition in the table, the clock stopping in `settle`, the fall
  check first, `mayHold`, `turnChanged`, `turnMessage`.
- `test/jengapose.test.mjs`: encode → parse round trip, every rejection (length, magic, version, count,
  NaN, far position, zero quaternion, `held` range, a JPEG buffer), quaternion normalised, `clockOffset`,
  `pushSnap` (order, duplicates, keep 4), `poseAt` (before, between, after, quaternion shortest way).
- `test/netcodec.test.mjs`: `jstart`, `jturn`, `jhold`, `jover` ranges; `lobby` with and without `game`.
- `test/lobby.test.mjs`: `game` in settings and `lobbyMessage`; changing it un-readies the guest.
- Browser check: two pages, `?dev=1&netice=none`, manual codes (no relay), one full game with a guest
  pull, a host push, a forced time-up and a forced fall; screenshots of both pages.

## Out of scope

- More than two players, spectators, reconnecting a dropped game.
- Stacking pulled blocks on top; a score over several games.
- Guest-side prediction or physics; a lag display.
- The 🏆 help row text (`help.tx.contest` is changed by phase 4; a mention of online Jenga can follow).

## Assumptions

- **A1 [high]** The Game choice lives in the **lobby settings** (host sets it, guest sees it read-only,
  changing it un-readies the guest), not in the 🏆 dialog before Host / Join. Rejected: a choice before
  connecting (both players would have to pick the same, and a mismatch needs its own error). Evidence:
  `match/lobby.js:35` `setSettings` already un-readies; `index.html:569` `.duel-net-settings`.
- **A2 [high]** The guest sends the **sign**, not a direction word: it has its own camera and touch point,
  so only the guest can tell "toward me". Rejected: sending `dir` and letting the host compute (the host
  has the wrong camera). Evidence: `index.html:4017` (sign from the touch point), #140 `holdSign`.
- **A3 [med]** **60 s per turn, time up = loss.** Rejected: time up = pass (a player could stall forever by
  passing; a pass also needs a pass limit). The clock stops while settling and the last 10 s are red.
- **A4 [med]** Who starts is drawn at random by the host (`jstart.first`); "nochmal" goes through the lobby
  and draws again. Rejected: always the host, or alternating (needs state across lobby rounds).
- **A5 [med]** Any number of holds per turn on any blocks; the turn ends with the first block out.
  Rejected: "one touched block per turn" (real Jenga allows testing; the physics cannot tell a test from a
  move).
- **A6 [med]** The guest does not step physics at all while online Jenga runs (`phys.step` skipped) and
  writes the interpolated poses into the meshes after the body→mesh sync. Raycasts for a hold hit the
  meshes, so they match what the guest sees. Evidence: `index.html:5513-5515`, `startPush` raycasts
  `b.mesh` (`index.html:4013`).
- **A7 [med]** 20 Hz float32 poses (1528 bytes) fit the unreliable channel without fragmentation trouble
  and need no compression. Rejected: int16 quantisation (more code, no measured need).
- **A8 [med]** Phase 4 is merged first, with the function names listed above and the Online tab released.
  If names differ, the implementer maps them; the behaviour (who handles `bye`, `back`, lost peer) stays.
  Evidence: `.worktrees/mp-122-p4/index.html` (`oppPeer` 5408, `startOnlineDuel` 5420, `onFrame` 5479,
  `rematchOnline` / `guestBack`, `createLink` with `onPose: onFrame` 5079).
- **A9 [low]** 100 ms interpolation delay is enough for a home connection; host input lag for the guest is
  one round trip plus 100 ms, fine for slow pushing. Rejected: extrapolation (blocks would overshoot).
- **A10 [low]** The host's `performance.now()` fits uint32 ms (49 days); no wrap handling.
- **A11 [low]** The held-block glow on the guest comes from the pose packet (≤ 150 ms late), not from a
  local guess.
