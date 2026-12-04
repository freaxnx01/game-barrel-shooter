# Duel: split-screen multiplayer (#122)

Two players get the same target and the same weapon, one combination after the other. A round
has 5–10 combinations. Whoever needs fewer shots (or less time) wins the combination. It works
on one device (local) and between two devices (online, technically like Rhyflitzer).

Original note: "Multiplayer-Modus für Barrel Blast, technisch wie in Rhyflitzer, mit Split
Screen. Objekt und Waffe sind für beide Spieler vorgegeben. Wertung: je weniger Schüsse, desto
besser. Evtl. zusätzlich ein Modus gegen die Zeit. Eine Runde besteht aus etwa 5–10
Kombinationen. Die Kombinationen kommen vom Host (Templates) oder werden zufällig erzeugt (#115)."

The UI calls the mode **Contest** („Wettkampf"): exactly two players. Player-facing words follow
[`docs/glossary.md`](../../glossary.md): contest (not duel), pair (not combination), tries (not shots),
object and tool (not target and weapon), 🏆 (not ⚔). Code names (`DUEL`, `duel.*`, `shots`) stay. The
prose below still says duel and combination in places; the Strings and Docs text sections are
the binding wording.

## Decisions

Made with the user (2026-12-02):

- **Exactly 2 players.**
- **Online, split screen:** the left half is me (my scene, full play), the right half is the
  opponent.
- **Local mode** on one device as well: two halves, two players, no network.
- **The same target and weapon for both** players in each combination. A round has 5–10
  combinations.
- **Scoring, picked by the host:**
  - **Fewest shots:** time breaks a tie.
  - **Against the clock:** fastest to "destroyed", with unlimited shots.
- A combination ends at **90 % down** (#135; was 80 %), once the collapse has settled. This reuses `isDestroyed` / `downNeeded` from
  `ui/random-mode.js` (#115); on Jenga it means the tower fell. It also ends at a **shot or time
  limit**, so nobody gets stuck.
- **Combinations:** built-in **templates** (named sets of 5–10 pairs) or **Random** with a
  count of 5–10 from the #115 pool. Custom templates made by the host are out of scope.
- **Multiplayer like Rhyflitzer:** copy the game-agnostic files verbatim. Room codes go through
  the shared relay, with a Barrel Blast prefix.
- **i18n:** every new string goes into `ui/strings.js` as `key: [en, de]`.

Made while enriching. These are recorded as assumptions in the issue. The full trade-offs are
further down.

- **Opponent half online = progress panel plus live frames.** The opponent's device sends small
  JPEG frames of its own canvas, about 2 per second, on netlink's existing unreliable binary
  channel. Over them sit the live numbers: shots, pieces down, time and state. There is no
  second physics world and no replay. See "Opponent half".
- **Local mode = turns, one at a time.** Player 1 plays the combination in the left/top half
  while the other half waits. Then player 2 plays it in the right/bottom half while the first
  half shows player 1's frozen end picture. The starter alternates per combination. There is
  one scene and one physics world, as today. See "Local mode".
- **Limits:** 15 shots in "Fewest shots" (then 3 s for pieces to settle), and 120 s per player
  and combination in both scorings.
- **Points:** the winner of a combination gets 1 point, a draw gives none. Most points wins.
  If the points are level: in "Fewest shots" fewer total shots, then less total time; in
  "Against the clock" less total time.
- **Random pool:** the host's pool only: the host's #114 hidden weapons and the #115 excluded
  weapons. Both players get identical pairs.
- **Relay:** game key `barrel-shooter`, prefix `BBL` (`BBL-4827`). The relay needs **no change**.
- **Analytics:** none. Barrel Blast counts pageviews only, and Rhyflitzer tracks no multiplayer
  events either.

## What a duel locks

While a duel runs, everything that would make the combinations unequal or score for free is
off:

- the 🎯 / 💥 lists and their buttons, weapon hotkeys, 🎲 random mode, Auto-Play
- Reset (button and `R`), Quake (button and Shift), the Jenga push mode (Jenga is forced to 🔫 Shoot)

These still work:

- aim and fire
- orbit and zoom
- K / Boom / number buttons to detonate charges
- Space / Pull, O / Cut for tethers
- ⏺, ⚙ and ?

Escape, or the ✕ in the duel bar, asks "Leave the duel?".

## Rules (pure module `match/rounds.js`)

```text
MATCH = { minPairs: 5, maxPairs: 10, defaultCount: 7, shotLimit: 15, timeLimitMs: 120000,
          settleMs: 3000, countdownMs: 3000, boardMs: 4000 }
SCORINGS = ['shots', 'clock']
```

- **Per player and combination**, the turn ends (`playEnd`) when:
  1. `isDestroyed(...)`: the result is **destroyed**.
  2. Otherwise, when `elapsed >= timeLimitMs`: **not destroyed**.
  3. Otherwise, in "Fewest shots", when `shots >= shotLimit` and `settleMs` have passed since
     the last shot: **not destroyed**.
- **Result:** `{ destroyed, shots, ms, down, total }`. `ms` is the time from "Go!" until the end.
- **Compare (`compareResults`):**
  1. Destroyed beats not destroyed.
  2. Between two "not destroyed": the higher share of pieces down wins; the same share is a draw (tries and time do not count).
  3. "Fewest shots": fewer shots, then less time.
  4. "Against the clock": less time.
  5. Equal means a draw.
- **Duel state** (`createDuel`, `recordResult`, `nextStep`): results per combination and player.
  `nextStep` returns `null` until both results of combination k are in. Then it returns
  `{ go: k + 1 }`, or `{ final: true }` after the last one. Local and online mode share it.
- **Standings (`standings`):** points, total shots and total time per player, and the winner
  (0, 1 or `null` for a draw).
- **Online only:** `overdue(startedAt, now)` = `timeLimitMs + settleMs + 10 s` have passed.
  `fallbackResult(lastProgress)` stands in for a result that never came: not destroyed, at the
  time limit.

### Templates

A template is a list of `[targetMode, weaponType]` pairs. `playableTemplates(targetIds)` keeps
only templates whose targets all exist in this build. So **Bridges** appears by itself once #116
lands. No template uses an excluded weapon (paintball, magneto, harpoon, net).

| id | name (en / de) | pairs |
|---|---|---|
| `warmup` | Stacks warm-up / Stapel zum Aufwärmen | barrels·basketball, woodbarrels·soccerball, cards·tennisball, bowling·bowlingball, cones·football, tyres·medball, domino·cannonball |
| `stone` | Stone and gates / Stein und Tore | fortress·cannonball, colosseum·bomb, pyramid·wrecking, gate·hammer, towergate·grenade, castlegate·catapult |
| `demolition` | Demolition / Abbruch | demolition·remotecharge, demolitionwide·cutcharge, chimney·dynamite, bricktower·wrecking, brickbox·anchor, cylinder·timedcharge |
| `frames` | Frames and towers / Gerüste und Türme | frametower·f16, frameblock·tire, framehigh·laser, framehall·disruptor, spiraltower·lightning, eiffel·slingshot, crosses·spear, spiral·hurricane |
| `bridges` | Bridges / Brücken | towerbridge·cannonball, goldengate·bomb, towerbridge·wrecking, goldengate·lightning, towerbridge·sniper (needs #116) |

**Random:** `buildRound({ source: 'random', count, targets, weapons, rng })`.
- `count` is clamped to 5–10.
- `targets` are the shown `#target` buttons.
- `weapons` is `weaponPool(allWeapons(), visibleWeapons(hiddenWeapons))`, read on the host.
- Pairs come from `nextPair` (#115), so no target or weapon comes twice in a row.

## Split view (pure module `ui/split-layout.js`)

- `halfRect(width, height, side)`:
  - landscape (width ≥ height): `left` is the left half and `right` the right half
  - portrait: `left` becomes the **top** half and `right` the **bottom** half

  The two halves together cover the window exactly (an odd pixel goes to the second half).
- `fullRect(w, h)` is the whole window. Outside a duel the view is the full window and nothing
  changes.
- `toNdc(clientX, clientY, rect)` gives aim coordinates inside the view. It replaces the
  `innerWidth` / `innerHeight` maths in `setAim`, `resize`, `placeScope` and `renderScope`.
- In a duel the canvas `#c` itself is moved and sized to **my** half with inline
  `left/top/width/height`, so only my half renders. That costs less fill rate than full screen.
  `fitCamera()` re-fits to the half's aspect: wide targets in a portrait half pull the camera
  back (#39).
- `frameSize(w, h, maxW)` and `frameDue(now, lastAt, ms)` pace the snapshot and frame capture.

## Local mode (one device)

**Input model: turns.** Only one player plays at a time. Player 1's half is left (or top), and
player 2's half is right (or bottom).

1. The turn's player sees "Player 1, your turn" over their half, with a **Go** button.
2. "Go!" starts a 3-2-1 countdown. Then the clock runs and their half is live (mouse, keys or
   touch, the same as single play).
3. When the turn ends, the canvas is captured into the half as a still picture, with the result
   stamped on it.
4. Then the other player gets "Player 2, your turn" in the other half. On a phone, that means
   pass the phone.
5. After both turns the **combination board** shows. **Next** continues, and the starter
   alternates: in combination 1 player 1 starts, in combination 2 player 2 starts.

The half that waits shows a dimmed card ("Player 2 is next") until it has a picture.

**Performance plan:** one `scene`, one crashcat world, one target at a time. That is the same
cost as single play, at half the pixels. Each turn is `setAmmo(w)` + `selectTarget(t)`, which
rebuilds the target and sets `shots` to 0.

Rejected:
- **Both players at the same time** (each half taking its own touches, or player 1 on the mouse
  and player 2 on the keyboard). All the game state is module-global singletons. That rules out:
  - two scenes and two worlds without rewriting the 4300-line `index.html` into instances
  - one world with two target copies side by side

  The singletons, all in `index.html`:
  - `barrels` and `balls`
  - `shots` (3473), `ammoType` (1644), `targetMode` (1491)
  - `charging` / `chargeStart` (3271), `harpoonLink` / `netLink` / `pulling` (3272)
  - `jengaOver` / `pushState` (3313–3314)
  - `orbit` and `camera` (3250, 497)

  Every `setupX` also builds at fixed coordinates, and explosions, the hurricane and the quake
  act on everything near them.
- **Two physics worlds:** two of each, twice the CPU on a phone.

## Opponent half (online)

The left half is my live game. The right half (bottom in portrait) is the opponent:

```text
┌ opponent half ───────────────────────────┐
│ [ live frame of their canvas, ~2 fps ]   │   <img>, letterboxed in the half
│                                          │
│ ┌──────────────────────────────────────┐ │
│ │ Turbo Tony   🎯 17/21   💥 4   0:12.3 │ │   progress bar under it (down/needed)
│ │ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░░░░                 │ │
│ └──────────────────────────────────────┘ │
│            ✔ Destroyed · 4 shots          │   once their `done` is in
└──────────────────────────────────────────┘
```

- **Progress:** `prog` `{ k, shots, down, total, ms }` on the reliable channel, 4 times a second
  while a turn runs, and `done` once. It is a few hundred bytes per second.
- **Frames:** after a render, at most every 500 ms, the canvas is drawn into a small 2D canvas
  (`frameSize`, max 320 px wide). It is encoded with `toBlob('image/jpeg', 0.6)`, about 8–20 KB,
  and sent with `link.sendPose(peer, buf)` on netlink's existing unreliable binary `pose`
  channel. On arrival it goes through `isJpegFrame(buf)`: an ArrayBuffer of 4–48 000 bytes that
  starts with `FF D8 FF`. Then it becomes `<img src=blob:…>`, and the previous object URL is
  revoked. A lost or late frame is just skipped. That is about 40 KB/s in each direction.
  Since #155: up to 640 px, every 300 ms, adaptive JPEG quality 0.4–0.75 near 18 KB a frame (docs/superpowers/specs/2026-12-04-issue-155-sharper-frames-design.md).
- **Without frames** (old browser, `toBlob` missing, nothing arriving) the panel shows the
  numbers over a dimmed card. The duel itself never depends on frames.

Rejected:
- **(a) A second local scene that replays the opponent's shots.** crashcat is not deterministic
  across devices, so the replay drifts from what really happened, and the score would not match
  the picture. Held actions (reel in, detonate later, Jenga push) are not "shots" at all. It is
  also a second world on a phone.
- **(b) Streaming the opponent's body poses (50–100+ bodies, more on the chimney or demolition,
  plus debris).** Every `setupX` would need a mesh-only twin of each target and a pose codec
  per piece type. Projectiles, nets, debris and effects would still be missing. The bandwidth
  is fine for 2 players, but the code is not phone- or plan-sized.
- **(d) A WebRTC video track of the opponent's canvas.** It is smooth, but netlink would need
  media transceivers (no longer a verbatim copy), the codes would carry a larger SDP, and
  `canvas.captureStream` support on phones varies. It is a possible follow-up if 2 fps feels too
  choppy.

**Trust:** each device reports its own result. The host cannot check the guest's physics, which
is not deterministic. `parseMessage` clamps and range-checks every field, and the host only
takes `done` / `prog` for the running combination. This is a friendly game between friends; a
guest who forges results can win. This is recorded as an assumption.

## Online flow (host-authoritative)

```mermaid
sequenceDiagram
  participant H as Host
  participant R as relay.freaxnx01.ch
  participant G as Guest
  H->>R: create {game: barrel-shooter, prefix: BBL, max: 1}
  R-->>H: created BBL-4827
  G->>R: join BBL-4827
  R-->>H: guest 1
  H->>G: (relay) offer code B1H.…
  G->>H: (relay) answer code B1G.…
  Note over H,G: data channels open, relay sockets closed
  G->>H: hello {name}
  H->>G: lobby {scoring, source, count, players}
  G->>H: ready {on: true}
  H->>G: start {scoring, pairs}
  loop combination k
    H->>G: go {k}
    H-->>G: prog / done (both ways), frames on `pose`
    Note over H: nextStep → go k+1 after boardMs
  end
  Note over H,G: both compute standings from the same results
```

- **Connect:** this is Rhyflitzer's dialog, simplified.
  - The host gets a room code (`BBL-4827`) and the guest types it.
  - "Connect without server" (manual offer/answer codes, plus an invite link `#join=`) stays
    visible, as Rhyflitzer's ADR requires.
  - `?netice=none` gives loopback ICE for the browser test.
  - The relay is opened with `create(1)`, so a third player gets `full` from the relay itself.
    The lobby also denies a second `hello` with `deny {reason: 'full'}`, and a hello during a
    match with `started`.
- **Lobby:**
  - The host sets scoring, the template or Random, and the count (Random only).
  - The guest sees the settings read-only and ticks **Ready**.
  - **Start** is enabled when the guest is ready.
  - Changing a setting clears the guest's ready.
- **Start:** the host draws the pairs (`buildRound`) from its own pool and sends them in
  `start`. The guest checks every target and weapon id against its own build (`parseMessage`
  ctx). An unknown id means a different game version: the guest leaves with "Different game
  version".
- **Combination k:**
  1. The host sends `go {k}` and starts its own countdown. The guest starts its countdown when
     the message arrives.
  2. Each device times its own turn, so latency never enters a time.
  3. Each sends `done` when its turn ends. A player who finishes first watches the opponent's
     half.
  4. When the host has both results (`nextStep`), it shows the board for `boardMs` and sends
     `go {k+1}`.
  5. If the guest's `done` is `overdue`, the host uses `fallbackResult(lastProg)` and tells the
     guest with the same `done` message.
- **End:** both devices compute `standings` from the same results and show the final board.
  - **Rematch:** the host sends `back`, both return to the lobby, and the guest must tick Ready
    again.
  - **Leave:** sends `bye`.
- **Disconnect:** `bye` or a dropped connection.
  - During a match, the duel ends and the final board shows the combinations played so far,
    marked "Opponent left".
  - In the lobby, the host's lobby simply loses the guest.

## Messages (`net/netcodec.js`)

The reliable `ev` channel carries JSON of at most 4096 characters. `parseMessage(raw, ctx)`
returns a fresh object or `null`, and never throws. `ctx = { targets: Set, weapons: Set,
sources: Set }`.

| type | from | fields |
|---|---|---|
| `hello` | guest | `name` (cleanName, 1–24), `custom` (bool) |
| `deny` | host | `reason` ∈ `full`, `started` |
| `lobby` | host | `you` (0/1), `scoring` ∈ SCORINGS, `source` ∈ ctx.sources, `count` 5–10, `players` 1–2 × `{id 0/1, name, ready}` |
| `ready` | guest | `on` (bool) |
| `start` | host | `scoring`, `pairs` 5–10 × `{t ∈ ctx.targets, w ∈ ctx.weapons}` |
| `go` | host | `k` 0–9 |
| `prog` | both | `k` 0–9, `shots` 0–999, `down` 0–5000, `total` 1–5000, `ms` 0–600000 |
| `done` | both | the `prog` fields plus `destroyed` (bool); the host may also send `id` (0/1) to relay a fallback result |
| `back` | host | — |
| `bye` | both | — |

**Connection codes:** `encodeCode(role, sdp, nowSec)` / `decodeCode(code, role, nowSec)`. These
are Rhyflitzer's functions with the prefix `B<CODE_VERSION>` instead of `R…` and without the
region field. `CODE_VERSION = 1`, `CODE_TTL = 600`, `CODE_MAX = 16000`, `NAME_MAX = 24`.

**Frames:** `isJpegFrame(buf)`, `FRAME_MAX = 48000` bytes.

## Files copied from game-rhyflitzer

| file here | source | how |
|---|---|---|
| `net/relayclient.js` | `relayclient.js` @ f914df8 | **verbatim** (like Tschau Sepp's copy). Fixes go to Rhyflitzer first |
| `net/netlink.js` | `netlink.js` @ 211eab2 | **verbatim**. Its `import { CODE_TTL } from './netcodec.js'` resolves to our own `net/netcodec.js` |
| `net/netnames.js` | `netnames.js` @ 116e72f | **verbatim**. Imports `NAME_MAX` from our `net/netcodec.js`; the name pool is `net.funnyNames` in `ui/strings.js` |
| `test/relayclient.test.mjs` | `tests/relayclient.test.mjs` | the import path becomes `../net/relayclient.js`; nothing else changes |
| `test/netlink.test.mjs` | `tests/netlink.test.mjs` | import paths only |
| `test/netnames.test.mjs` | `tests/netnames.test.mjs` | import paths, plus the pool read from `STRINGS[lang]['net.funnyNames']`; the pool-size assertion matches our pool |
| `net/netcodec.js` | `netcodec.js` | **own file**. It copies only the base64url and deflate helpers (lines 99–129) and the bodies of `encodeCode` / `decodeCode` / `cleanName` / `parseMessage` / `joinLinkFor` / `readJoinHash`. The message validators are Barrel Blast's own |
| `docs/adr/0001-signaling-relay.md` | Tschau Sepp's ADR 0001 | adapted: Barrel Blast adopts the shared relay as the documented exception to the stack rule |
| `AGENT-NOTES.md` | (new) | the relay exception and "verbatim copies, fix upstream" |

Rhyflitzer's `netrace.js` (it imports `carselect.js`) and its pose codec are game-specific and
are **not** copied. The small lobby rules are Barrel Blast's own `match/lobby.js`.

**Relay server:** the relay `freaxnx01/p2p-relay` accepts any `game` matching `^[a-z0-9-]{1,32}$`
and any `prefix` matching `^[A-Z]{3}$`. It has no allowlist and no Origin check (`lib.js` lines
8–9 and 38). Rooms are namespaced `<game>/<code>`. So `barrel-shooter` / `BBL` works **without
any relay change**, and nothing outside this repo blocks the pipeline.

## Layouts

### Desktop, online, during combination 3 of 7

```text
┌──────────────── me (canvas #c) ────────────┬───────────── opponent ───────────────┐
│ ⚔ 3/7  🎯 Pyramid · 💥 Wrecking ball   ✕  │ [ live frame, ~2 fps ]               │
│ 🎯 14/18 down   💥 3   ⏱ 0:21.4           │                                      │
│                                            │                                      │
│               (live game)                  │                                      │
│                                            │ Turbo Tony  🎯 17/18  💥 4  ⏱ 0:24.0 │
│          [Boom] [Pull] [Cut]   ▮▮▮ power   │ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓▓░                 │
└────────────────────────────────────────────┴──────────────────────────────────────┘
```

### Phone portrait (390 × 844), stacked

```text
┌──────────── me (top) ────────────┐
│ ⚔ 3/7 Pyramid · Wrecking ball  ✕ │
│ 14/18 · 💥 3 · ⏱ 0:21           │
│          (live game)             │
│       [Boom] [Pull]   power      │
├──────── opponent (bottom) ───────┤
│ [ live frame ]                   │
│ Turbo Tony 17/18 · 💥 4 · 0:24   │
│ ▓▓▓▓▓▓▓▓▓▓▓▓▓▓░                  │
└──────────────────────────────────┘
```

### Phone landscape (844 × 390)

```text
┌──────── me (left) ────────┬──── opponent (right) ─────┐
│ ⚔ 3/7 Pyramid·Wreck   ✕   │ [ live frame ]            │
│ 14/18 · 💥 3 · 0:21       │                           │
│       (live game)         │ Turbo Tony 17/18 · 💥 4   │
│   [Boom][Pull]  power     │ ▓▓▓▓▓▓▓▓▓▓▓░              │
└───────────────────────────┴───────────────────────────┘
```

In a duel the normal top bar `#mob-bar` keeps only ⏺, ⚙ and ?. Everything else is hidden.

### Local, player 2's turn (desktop)

```text
┌──────── Player 1 (picture) ────────┬──────── Player 2 (live) ───────────┐
│ [ frozen end picture of P1 ]       │ ⚔ 2/7 Cones · Football         ✕   │
│                                    │ 3/12 · 💥 1 · ⏱ 0:04               │
│   ✔ Destroyed · 3 shots · 0:09.8   │          (live game)               │
└────────────────────────────────────┴────────────────────────────────────┘
```

### Duel dialog (⚔ in the top bar) and lobby

```text
┌──────────────── ⚔ Duel ────────────────┐
│ [ Same device ]  [ Online ]            │   tabs
│                                        │
│ Same device:                           │
│   Player 1 [Player 1      ]            │
│   Player 2 [Player 2      ]            │
│ Scoring   (•) Fewest shots ( ) Clock   │
│ Combos    [Stacks warm-up ▾]           │   templates… + Random
│ Count     [ 7 ▾ ]  (Random only)       │
│                     [Start duel]       │
│                                        │
│ Online:                                │
│   Your name [Turbo Tony   ] 🎲         │
│   [Create a duel]  [Join a duel]       │
│   Room code  BBL-4827  [Copy]          │   host
│   Code [ BBL-____ ] [Join]             │   guest
│   [Connect without server]             │   manual codes, always visible
│   status line                          │
│                         [‹ Back]       │
└────────────────────────────────────────┘

┌──────────── ⚔ Duel lobby ──────────────┐
│ Room BBL-4827                          │
│  👑 Turbo Tony (you)                   │
│  ✔ Pedal Pete   ready                  │
│ Scoring   (•) Fewest shots ( ) Clock   │   host edits, guest read-only
│ Combos    [Random ▾]  Count [ 8 ▾ ]    │
│ [Start]   [Ready ✔]   [Leave]          │   Start: host; Ready: guest
│ status line                            │
└────────────────────────────────────────┘
```

### Combination board and final scoreboard

```text
┌──────── Combination 3 / 7 ────────┐
│ Pyramid · Wrecking ball           │
│ 🏆 Turbo Tony   ✔ 3 shots  0:21.4 │
│    Pedal Pete   ✔ 4 shots  0:24.0 │
│ Points  2 : 1                     │
│ next in 4 s (online) / [Next]     │
└───────────────────────────────────┘

┌────────────── 🏆 Turbo Tony wins! ──────────────┐
│ #  Combination              Tony      Pete      │
│ 1  Barrels · Basketball     ✔ 2 🏆    ✔ 3       │
│ 2  Cards · Tennis           ✔ 5       ✔ 4 🏆    │
│ 3  Pyramid · Wrecking ball  ✔ 3 🏆    ✔ 4       │
│ 4  Chimney · Dynamite       ✗ 61 % 🏆 ✗ 55 %    │  ← higher share wins
│ …                                               │
│ Points                      4         2         │
│ Shots / time                21 · 2:31  25 · 2:58│
│ [Rematch]   [Leave]                             │
└─────────────────────────────────────────────────┘
```

In "Against the clock" the cells show the time (`✔ 0:12.3`). A ✗ cell shows the share down.
Times use `Intl.NumberFormat(navigator.language, { minimumFractionDigits: 1, maximumFractionDigits: 1 })`
(the regional format comes from the OS, not the UI language).

## Strings (`ui/strings.js`, `key: [en, de]`)

The plan's tasks add these keys; the task that adds a key is the one that first shows it. German: Swiss spelling, umlauts, capitalized `Du` / `Dein`.

| key | en | de |
|---|---|---|
| `duel.btn` | Contest: two players, the same object and tool | Wettkampf: zwei Spieler, gleiches Objekt und gleiches Werkzeug |
| `duel.title` | 🏆 Contest | 🏆 Wettkampf |
| `duel.local` | Same device | Gleiches Gerät |
| `duel.online` | Online | Online |
| `duel.player` | Player {n} | Spieler {n} |
| `duel.scoring` | Scoring | Wertung |
| `duel.scoring.shots` | Fewest tries | Wenigste Versuche |
| `duel.scoring.clock` | Against the clock | Gegen die Zeit |
| `duel.combos` | Pairs | Paare |
| `duel.count` | Count | Anzahl |
| `duel.random` | Random | Zufall |
| `duel.tpl.warmup` | Stacks warm-up | Stapel zum Aufwärmen |
| `duel.tpl.stone` | Stone and gates | Stein und Tore |
| `duel.tpl.demolition` | Demolition | Abbruch |
| `duel.tpl.frames` | Frames and towers | Gerüste und Türme |
| `duel.tpl.bridges` | Bridges | Brücken |
| `duel.start` | Start contest | Wettkampf starten |
| `duel.back` | ‹ Back | ‹ Zurück |
| `duel.combo` | 🏆 {k}/{n} | 🏆 {k}/{n} |
| `duel.yourTurn` | {name}, your turn | {name}, Du bist dran |
| `duel.next` | {name} is next | {name} ist als Nächstes dran |
| `duel.go` | Go! | Los! |
| `duel.hud` | 🎯 {down}/{total} · 💥 {shots} · ⏱ {time} | 🎯 {down}/{total} · 💥 {shots} · ⏱ {time} |
| `duel.destroyed` | ✔ Down · {shots} tries · {time} s | ✔ Umgefallen · {shots} Versuche · {time} s |
| `duel.notDestroyed` | ✗ {pct} % down · {shots} tries | ✗ {pct} % umgefallen · {shots} Versuche |
| `duel.leave` | Leave the contest? | Wettkampf verlassen? |
| `duel.leaveYes` | Leave | Verlassen |
| `duel.leaveNo` | Stay | Bleiben |
| `duel.board` | Pair {k} / {n} | Paar {k} / {n} |
| `duel.points` | Points | Punkte |
| `duel.nextBtn` | Next | Weiter |
| `duel.wins` | 🏆 {name} wins! | 🏆 {name} gewinnt! |
| `duel.draw` | Draw! | Unentschieden! |
| `duel.totals` | Tries · time | Versuche · Zeit |
| `duel.rematch` | Play again | Nochmal |
| `duel.cellShots` | ✔ {shots} | ✔ {shots} |
| `duel.cellTime` | ✔ {time} s | ✔ {time} s |
| `duel.cellMiss` | ✗ {pct} % | ✗ {pct} % |
| `hint.duel.desk` | 🏆 (top bar) = contest: two players, the same object and tool, 5–10 pairs | 🏆 (oben) = Wettkampf: zwei Spieler, gleiches Objekt und gleiches Werkzeug, 5–10 Paare |
| `hint.duel.touch` | 🏆 starts a contest for two | 🏆 startet einen Wettkampf zu zweit |
| `net.name` | Your name | Dein Name |
| `net.dice` | Roll a random name | Zufälligen Namen würfeln |
| `net.host` | Create a contest | Wettkampf erstellen |
| `net.join` | Join a contest | Wettkampf beitreten |
| `net.roomLabel` | Room code: tell it to the other player or send the link | Raumcode: sag ihn Deinem Mitspieler oder schick den Link |
| `net.roomField` | Room code | Raumcode |
| `net.roomJoin` | Join | Beitreten |
| `net.copy` | Copy | Kopieren |
| `net.manual` | Connect without server | Ohne Server verbinden |
| `net.manualHost` | Send this code to the other player: | Schick diesen Code Deinem Mitspieler: |
| `net.manualPaste` | Paste the code you got: | Füge den erhaltenen Code ein: |
| `net.answerIn` | Paste the other player's answer: | Füge die Antwort Deines Mitspielers ein: |
| `net.makeAnswer` | Make my answer | Meine Antwort erzeugen |
| `net.accept` | Connect | Verbinden |
| `net.copyLink` | Copy invite link | Einladungslink kopieren |
| `net.share` | Share | Teilen |
| `net.shareText` | Join my Barrel Blast contest, room {code} | Mach mit bei meinem Wettkampf in Barrel Blast, Raum {code} |
| `net.connecting` | Connecting… | Verbinde… |
| `net.relayDown` | Relay not reachable, use "Connect without server" | Vermittler nicht erreichbar, nutze „Ohne Server verbinden" |
| `net.noRoom` | No contest with this code | Kein Wettkampf mit diesem Code |
| `net.full` | This contest already has two players | Dieser Wettkampf hat schon zwei Spieler |
| `net.started` | This contest has already started | Dieser Wettkampf läuft schon |
| `net.version` | The other player has a different game version, reload both | Dein Mitspieler hat eine andere Spielversion, beide neu laden |
| `net.err.format` | That is not a contest code | Das ist kein Wettkampf-Code |
| `net.err.expired` | The code has expired, make a new one | Der Code ist abgelaufen, erzeuge einen neuen |
| `net.err.role` | That is the wrong code (offer or answer?) | Das ist der falsche Code (Angebot oder Antwort?) |
| `net.err.size` | The code is too long | Der Code ist zu lang |
| `net.lobby` | 🏆 Contest lobby | 🏆 Wettkampf-Lobby |
| `net.room` | Room {code} | Raum {code} |
| `net.you` | (you) | (Du) |
| `net.ready` | Ready | Bereit |
| `net.waiting` | Waiting for the other player… | Warte auf einen Mitspieler… |
| `net.start` | Start | Starten |
| `net.leave` | Leave | Verlassen |
| `net.left` | The other player left | Mitspieler ist gegangen |
| `net.lost` | Connection lost | Verbindung verloren |
| `net.oppDone` | {name} is done: {result} | {name} ist fertig: {result} |
| `net.oppPlaying` | {name} is playing | {name} spielt |
| `net.waitOpp` | Waiting for {name}… | Warte auf {name}… |
| `net.youDone` | You are done: {result} | Du bist fertig: {result} |

Plus `net.funnyNames`: a `|`-separated pool of barrel-and-blast names per language (each ≤ 24 characters, distinct), sized to what the ported `netnames` test asserts.

## Docs text (README, CHANGELOG)

Phase 2 (Task 4):

- README desktop table, after **Random mode**: `| **Contest** | 🏆 in the top bar: two players get the same object and tool, 5–10 pairs (a template or Random). Scoring: fewest tries (time breaks ties) or against the clock; a pair ends at 90 % down (once everything has come to rest), 15 tries or 2 minutes. *Same device:* players take turns, each in their half of the screen |`
- Phone table: `| **Contest** | 🏆 in the top bar; on one phone the halves are top and bottom, pass the phone when it says so |`
- CHANGELOG: `- Duel for two on one device: ⚔ in the top bar, the same target and weapon for both, 5–10 combinations from a template or at random, scored by fewest shots or against the clock, with a board after each combination and a final scoreboard (#122)`
- The CHANGELOG line above stays as merged in phase 2 (a changelog entry is history); the later rewording to the glossary words has its own Changed entry.

Phase 4 (Task 8):

- README, the Contest row: append ` *Online:* 🏆 → Online → Create a contest gives a room code (BBL-1234) to type on the other device, or an invite link that opens it there; "Connect without server" swaps codes by hand. Your half is left (top on a phone); the other half shows the other player's screen live (about 3 frames a second) with their tries, pieces down and time.`
- Add a section `## Contest online: how it connects`: the relay `relay.freaxnx01.ch` only passes connection codes; game traffic goes directly between the devices (WebRTC, Google STUN); see `docs/adr/0001-signaling-relay.md`.
- CHANGELOG: `- Online contest: two devices connect with a room code (or codes by hand); each plays the same pair in their half while the other half shows the other player's screen and progress live (#122)`

## Phases

The work is split so that one pipeline run (30 min) can finish each phase. Every phase merges
on its own and leaves the game working.

| phase | tasks | depends on | visible result |
|---|---|---|---|
| 1 Foundations | T1 `match/rounds.js`; T2 `ui/split-layout.js` + view-rect refactor | — | none (refactor, tests) |
| 2 Local duel | T3 ⚔ dialog (Same device) + local turn controller; T4 boards, strings, docs | 1 | a local duel is playable |
| 3 Connect | T5 net copies + `net/netcodec.js` + ADR / AGENT-NOTES; T6 `match/lobby.js` + Online tab + lobby (behind `?dev=1`) | 2 | two devices meet in a lobby (dev only) |
| 4 Online duel | T7 online combinations + opponent progress half; T8 opponent frames, drop the dev gate, docs | 2, 3 | online duel for everyone |

## Testing

- **Node, the pure modules:**
  - `match/rounds.js`, `ui/split-layout.js`, `match/lobby.js`
  - `net/netcodec.js` (codes round-trip; every message rejects bad fields; `isJpegFrame`)
  - the copied relay, netlink and netnames tests

  A source test checks that every template's targets and weapons exist in `index.html` (bridges
  only when the `towerbridge` button exists) and that no template uses an excluded weapon.
- **Browser (headless Chromium, swiftshader):**
  - Phase 2: a local duel at 1280×720 and 390×844, played with Auto-Play-like scripted shots
    via `?dev=1` hooks. Screenshots of the halves, the board and the final scoreboard.
  - Phase 3/4: two pages with `?netice=none&dev=1`, connected via **manual codes** (no relay
    in tests), lobby → start → one combination → board. Screenshots of both pages.
- **The relay is never contacted by tests.**

## Out of scope

- More than 2 players
- Spectators
- Custom templates by the host
- Simultaneous play on one device
- A video track
- Anti-cheat
- A hub "multiplayer" tag on freax.games
- A privacy notice: Barrel Blast has none today. Adding one, naming the relay (VPS-DE, Germany),
  Google STUN and Umami, is a follow-up.
