# Online Jenga Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Two players online on one Jenga tower: turns alternate, one block per turn, 60 s per turn, whoever makes the tower fall (or runs out of time) loses. The host steps the physics and streams the block poses; the guest sends its holds.

**Architecture:** Pure modules carry rules and wire format: `match/jenga-turns.js` (turn state machine on `SETTLE`), `net/jengapose.js` (binary pose packet, clock offset, interpolation) and new validators in `net/netcodec.js`. In `index.html` a `JG` state next to `DUEL`: the host runs `jengaTurnStep` every frame and sends poses at 20 Hz on netlink's `pose` channel; the guest skips `phys.step` and writes interpolated poses into the meshes. The lobby gets a Game choice; `body.jg` is full screen with a turn bar.

**Tech Stack:** Vanilla ES modules, three.js 0.160, crashcat 0.0.5, WebRTC via `net/netlink.js` (verbatim), `node --test`, Playwright for the two-page check.

**Spec:** `docs/superpowers/specs/2026-12-03-issue-141-online-jenga-design.md`

## Delivery: two parts, one pipeline run each

**Prerequisites:** #140 (`holdSign`, `jengaDir`) and #122 phase 4 merged; Part 2 needs both.

**Part 1** (Tasks 1-3): pure modules, no visible change; PR `feat(multiplayer): online Jenga rules and pose sync, part 1 (#141)`. **Part 2** (Tasks 4-6): game, UI, live check; PR `… part 2 (#141)`, `Closes #141`. Never start Part 2 in the Part 1 run.

## Global Constraints

- `net/netlink.js`, `net/relayclient.js`, `net/netnames.js` are verbatim copies (AGENT-NOTES): never edit them. `net/netcodec.js` and `net/jengapose.js` are ours.
- Validate all input: `parseMessage`, `parseJengaPose`, `isJpegFrame`; peer text only via `textContent`. Tests never contact the relay.
- No import cycle: `net/netcodec.js` may import `match/jenga-turns.js`, never `match/lobby.js` (→ `net/netnames.js` → `net/netcodec.js`).
- Glossary words (other player / Mitspieler, no "opponent", no martial words); German with Swiss spelling, real umlauts, `Du` capitalised. Docs in English; CHANGELOG `[Unreleased]` → `### Added`; commits end with the session's trailer lines.

## Review Focus

- **Authority:** only the host runs `updateJengaRules` / `jengaTurnStep`; a `jhold` outside the guest's turn, for another `n` or a missing block is ignored.
- **Guest physics off** only while `JG.active && ONLINE.role === 'G'`; leaving rebuilds the object and physics runs again.
- **Pose vs. frame:** `netPose` routes JG packets to `jgOnPose`, JPEG frames to phase 4's `onFrame`; neither parser accepts the other's buffer.
- **Holds end** at every phase or player change (`stopPush()` host, `jgRelease()` guest); the fall check runs first in every phase.
- **Leaving:** `bye`, lost peer, ✕ and the end panel all end in `jgEnd()`; phase 4 names that were renamed are mapped and noted in the PR.

---

## Part 1 — rules, pose packets, messages

### Task 1: Turn rules module

**Files:**
- Create: `match/jenga-turns.js`
- Test: `test/jenga-turns.test.mjs`

**Interfaces:**
- Consumes: `startSettle(now, down)`, `settleStep(state, { now, down, maxSpeed })`, `SETTLE` from `ui/random-mode.js`.
- Produces: `JTURN`, `ONLINE_GAMES`, `createJengaMatch`, `jengaTurnStep`, `mayHold`, `timeLeftMs`, `turnChanged`, `turnMessage`, `overMessage` (signatures in Step 3).

- [ ] **Step 1: Write the failing test** — `test/jenga-turns.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JTURN, ONLINE_GAMES, createJengaMatch, jengaTurnStep, mayHold, timeLeftMs, turnChanged, turnMessage, overMessage } from '../match/jenga-turns.js';
import { SETTLE } from '../ui/random-mode.js';

const start = (first = 0) => createJengaMatch({ first, now: 1000, out: 0 });
const quiet = { fallen: false, maxSpeed: 0 };
const step = (s, now, out, extra = {}) => jengaTurnStep(s, { now, out, ...quiet, ...extra });

test('createJengaMatch_FirstPlayerMoves_NothingOutSameState', () => {
  assert.equal(JTURN.limitMs, 60000);
  assert.deepEqual([...ONLINE_GAMES], ['contest', 'jenga']);
  const s = start(1);
  assert.deepEqual(s, { n: 0, player: 1, phase: 'move', turnAt: 1000, out: 0, settle: null, loser: null, why: null });
  assert.equal(step(s, 5000, 0), s);
});
test('move_BlockOut_Settles', () => {
  const s = step(start(), 5000, 1);
  assert.equal(s.phase, 'settle'); assert.equal(s.out, 1); assert.equal(s.player, 0);
  assert.equal(mayHold(s, 0), false);
});
test('settle_Quiet_NextPlayerMoves', () => {
  let s = step(start(), 5000, 1);
  s = step(s, 5000 + SETTLE.quietMs - 1, 1);
  assert.equal(s.phase, 'settle');
  s = step(s, 5000 + SETTLE.quietMs, 1);
  assert.deepEqual({ n: s.n, player: s.player, phase: s.phase, turnAt: s.turnAt, out: s.out }, { n: 1, player: 1, phase: 'move', turnAt: 5000 + SETTLE.quietMs, out: 1 });
});
test('settle_MovingOrMoreOut_Waits_CapEnds', () => {
  let s = step(start(), 5000, 1);
  s = step(s, 5800, 1, { maxSpeed: 1 });
  s = step(s, 6500, 2);                       // a second block came out: still settling, out follows
  assert.equal(s.phase, 'settle'); assert.equal(s.out, 2);
  s = step(s, 5000 + SETTLE.capMs, 2, { maxSpeed: 1 });
  assert.equal(s.phase, 'move'); assert.equal(s.player, 1);
});
test('move_TimeUp_CurrentPlayerLoses', () => {
  const s = start(1);
  assert.equal(step(s, 1000 + JTURN.limitMs - 1, 0).phase, 'move');
  const over = step(s, 1000 + JTURN.limitMs, 0);
  assert.deepEqual({ phase: over.phase, loser: over.loser, why: over.why }, { phase: 'over', loser: 1, why: 'time' });
});
test('fallen_AnyPhase_MoverLoses_FirstCheck', () => {
  assert.equal(step(start(0), 2000, 1, { fallen: true }).loser, 0);      // fall wins over "out"
  const settling = step(start(0), 2000, 1);
  const over = step(settling, 2500, 3, { fallen: true });
  assert.deepEqual({ phase: over.phase, loser: over.loser, why: over.why }, { phase: 'over', loser: 0, why: 'fell' });
});
test('over_Stays_NobodyHolds', () => {
  const over = step(start(), 2000, 0, { fallen: true });
  assert.equal(step(over, 9e9, 5), over);
  assert.equal(mayHold(over, 0), false);
  assert.equal(mayHold(start(0), 0), true); assert.equal(mayHold(start(0), 1), false);
});
test('timeLeftMs_MoveCountsDown_SettleFrozen_turnChanged', () => {
  const s = start();
  assert.equal(timeLeftMs(s, 11000), JTURN.limitMs - 10000);
  assert.equal(timeLeftMs(s, 1e9), 0);
  const settling = step(s, 31000, 1);
  assert.equal(timeLeftMs(settling, 99999), JTURN.limitMs - 30000);
  assert.equal(turnChanged(s, s), false); assert.equal(turnChanged(s, settling), true);
});
test('turnMessage_And_overMessage', () => {
  assert.deepEqual(turnMessage(start(1), 11000), { type: 'jturn', n: 0, player: 1, phase: 'move', left: 50000, out: 0 });
  const over = step(start(1), 2000, 0, { fallen: true });
  assert.deepEqual(overMessage(over), { type: 'jover', loser: 1, why: 'fell' });
});
```

- [ ] **Step 2: Run** — `node --test test/jenga-turns.test.mjs` → FAIL (module missing).

- [ ] **Step 3: Implement** — `match/jenga-turns.js`:

```js
// Online Jenga (#141): the turn rules the host runs every frame. Pure. move → settle → move (other player) | over.
// Spec: docs/superpowers/specs/2026-12-03-issue-141-online-jenga-design.md
import { startSettle, settleStep } from '../ui/random-mode.js';

export const JTURN = Object.freeze({ limitMs: 60000, warnMs: 10000 });
export const ONLINE_GAMES = Object.freeze(['contest', 'jenga']);   // the lobby's Game choice

export function createJengaMatch({ first, now, out = 0 }) {
  return { n: 0, player: first, phase: 'move', turnAt: now, out, settle: null, loser: null, why: null };
}

// one frame: out = blocks pulled so far, fallen = hasFallen (jengaOver), maxSpeed = piecesMaxSpeed()
export function jengaTurnStep(s, { now, out, fallen, maxSpeed }) {
  if (s.phase === 'over') return s;
  if (fallen) return { ...s, phase: 'over', settle: null, loser: s.player, why: 'fell' };
  if (s.phase === 'move') {
    if (out > s.out) return { ...s, phase: 'settle', out, settle: startSettle(now, out), frozenLeft: timeLeftMs(s, now) };
    if (now - s.turnAt >= JTURN.limitMs) return { ...s, phase: 'over', loser: s.player, why: 'time' };
    return s;
  }
  const settle = settleStep(s.settle, { now, down: out, maxSpeed });
  if (!settle.done) return { ...s, out, settle };
  return { n: s.n + 1, player: 1 - s.player, phase: 'move', turnAt: now, out, settle: null, loser: null, why: null };
}

export function mayHold(s, player) { return s.phase === 'move' && s.player === player; }

// the turn clock: counts down in move, frozen in settle, 0 when over
export function timeLeftMs(s, now) {
  if (s.phase === 'settle') return s.frozenLeft;
  if (s.phase === 'over') return 0;
  return Math.max(0, JTURN.limitMs - (now - s.turnAt));
}

export function turnChanged(a, b) { return a.n !== b.n || a.phase !== b.phase || a.player !== b.player; }

export function turnMessage(s, now) {
  return { type: 'jturn', n: s.n, player: s.player, phase: s.phase, left: Math.round(timeLeftMs(s, now)), out: s.out };
}
export function overMessage(s) { return { type: 'jover', loser: s.loser, why: s.why }; }
```

- [ ] **Step 4: Run** — `node --test test/jenga-turns.test.mjs` → PASS, then `node --test test/*.test.mjs` → all pass.

- [ ] **Step 5: Commit**

```bash
git add match/jenga-turns.js test/jenga-turns.test.mjs
git commit -m "feat(multiplayer): online Jenga turn rules (#141)"
```

### Task 2: Pose packet, clock offset, interpolation

**Files:**
- Create: `net/jengapose.js`
- Test: `test/jengapose.test.mjs`

**Interfaces:**
- Produces: `JPOSE`, `encodeJengaPose`, `parseJengaPose(buf, count)` → snapshot or `null`, `clockOffset`, `pushSnap`, `poseAt` (code in Step 3).

- [ ] **Step 1: Write the failing test** — `test/jengapose.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JPOSE, encodeJengaPose, parseJengaPose, clockOffset, pushSnap, poseAt } from '../net/jengapose.js';

const block = (x = 1, y = 2, z = 3) => ({ x, y, z, qx: 0, qy: 0, qz: 0, qw: 1 });
const snap = (seq, ms, blocks = [block()]) => ({ seq, ms, held: -1, blocks });
const close = (a, b, eps = 1e-5) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('encode_Parse_RoundTrip54', () => {
  const blocks = Array.from({ length: 54 }, (_, i) => ({ x: i, y: i / 2, z: -6, qx: 0, qy: Math.SQRT1_2, qz: 0, qw: Math.SQRT1_2 }));
  const buf = encodeJengaPose({ seq: 7, ms: 123456, held: 12, blocks });
  assert.equal(buf.byteLength, JPOSE.header + 54 * JPOSE.stride);
  assert.equal(buf.byteLength, 1528);
  const p = parseJengaPose(buf, 54);
  assert.equal(p.seq, 7); assert.equal(p.ms, 123456); assert.equal(p.held, 12);
  close(p.blocks[53].x, 53); close(p.blocks[10].qy, Math.SQRT1_2);
});
test('parse_Rejects', () => {
  const ok = encodeJengaPose({ seq: 1, ms: 1, held: -1, blocks: [block(), block()] });
  assert.ok(parseJengaPose(ok, 2));
  assert.equal(parseJengaPose(ok, 3), null);                         // count mismatch
  assert.equal(parseJengaPose(ok.slice(0, ok.byteLength - 1), 2), null);
  assert.equal(parseJengaPose(new Uint8Array([0xff, 0xd8, 0xff, 0, 0, 0]).buffer, 2), null);   // a JPEG frame
  assert.equal(parseJengaPose('JG', 2), null);
  const bad = (edit) => { const b = ok.slice(0); edit(new DataView(b)); return parseJengaPose(b, 2); };
  assert.equal(bad((v) => v.setUint8(0, 0x4b)), null);               // magic
  assert.equal(bad((v) => v.setUint8(2, 2)), null);                  // version
  assert.equal(bad((v) => v.setInt16(12, 2, true)), null);           // held out of range
  assert.equal(bad((v) => v.setFloat32(16, NaN, true)), null);       // x
  assert.equal(bad((v) => v.setFloat32(20, 501, true)), null);       // y too far
  assert.equal(bad((v) => { for (let k = 0; k < 4; k++) v.setFloat32(28 + 4 * k, 0, true); }), null);   // zero quaternion
  const big = encodeJengaPose({ seq: 1, ms: 1, held: -1, blocks: [{ ...block(), qw: 1.2 }] });
  close(parseJengaPose(big, 1).blocks[0].qw, 1);                    // normalised on the way in
});
test('clockOffset_KeepsTheSmallest_pushSnap_OrderedKeep', () => {
  assert.equal(clockOffset(null, 5000, 1000), 4000);
  assert.equal(clockOffset(4000, 5100, 1000), 4000);
  assert.equal(clockOffset(4000, 4990, 1000), 3990);
  let s = [];
  for (const q of [1, 3, 2, 3, 4, 5, 6]) s = pushSnap(s, snap(q, q * 50), 4);
  assert.deepEqual(s.map((x) => x.seq), [3, 4, 5, 6]);               // 2 came after 3: late, dropped
});
test('poseAt_BeforeBetweenAfter', () => {
  const s = [snap(1, 100, [block(0, 0, 0)]), snap(2, 150, [block(10, 0, 0)])];
  assert.equal(poseAt([], 120), null);
  close(poseAt(s, 50)[0].x, 0);
  close(poseAt(s, 125)[0].x, 5);
  close(poseAt(s, 999)[0].x, 10);
});
test('poseAt_QuaternionShortestWay', () => {
  const a = { ...block(), qw: 1 }, b = { ...block(), qw: -1 };       // the same rotation
  const q = poseAt([snap(1, 0, [a]), snap(2, 100, [b])], 50)[0];
  close(Math.abs(q.qw), 1);
});
```

- [ ] **Step 2: Run** — `node --test test/jengapose.test.mjs` → FAIL.

- [ ] **Step 3: Implement** — `net/jengapose.js`:

```js
// Online Jenga (#141): host block poses on netlink's `pose` channel, played back 100 ms late. Ours, pure.
// Spec: docs/superpowers/specs/2026-12-03-issue-141-online-jenga-design.md ("Pose stream")
export const JPOSE = Object.freeze({ magic0: 0x4a, magic1: 0x47, version: 1, maxBlocks: 64, header: 16, stride: 28,
  intervalMs: 50, delayMs: 100, keep: 4, maxCoord: 500 });
const KEYS = ['x', 'y', 'z', 'qx', 'qy', 'qz', 'qw'];

export function encodeJengaPose({ seq, ms, held, blocks }) {
  const buf = new ArrayBuffer(JPOSE.header + blocks.length * JPOSE.stride);
  const v = new DataView(buf);
  v.setUint8(0, JPOSE.magic0); v.setUint8(1, JPOSE.magic1); v.setUint8(2, JPOSE.version); v.setUint8(3, blocks.length);
  v.setUint32(4, seq >>> 0, true); v.setUint32(8, Math.floor(ms) >>> 0, true); v.setInt16(12, held, true);
  blocks.forEach((b, i) => KEYS.forEach((k, j) => v.setFloat32(JPOSE.header + i * JPOSE.stride + 4 * j, b[k], true)));
  return buf;
}

// a fresh snapshot, or null; never throws
export function parseJengaPose(buf, count) {
  if (!(buf instanceof ArrayBuffer) || !Number.isInteger(count) || count < 1 || count > JPOSE.maxBlocks) return null;
  if (buf.byteLength !== JPOSE.header + count * JPOSE.stride) return null;
  const v = new DataView(buf);
  if (v.getUint8(0) !== JPOSE.magic0 || v.getUint8(1) !== JPOSE.magic1 || v.getUint8(2) !== JPOSE.version || v.getUint8(3) !== count) return null;
  const held = v.getInt16(12, true);
  if (held < -1 || held >= count) return null;
  const blocks = [];
  for (let i = 0; i < count; i++) {
    const f = KEYS.map((_, j) => v.getFloat32(JPOSE.header + i * JPOSE.stride + 4 * j, true));
    if (!f.every(Number.isFinite) || f.slice(0, 3).some((c) => Math.abs(c) > JPOSE.maxCoord)) return null;
    const len = Math.hypot(f[3], f[4], f[5], f[6]);
    if (len < 0.5 || len > 1.5) return null;
    blocks.push({ x: f[0], y: f[1], z: f[2], qx: f[3] / len, qy: f[4] / len, qz: f[5] / len, qw: f[6] / len });
  }
  return { seq: v.getUint32(4, true), ms: v.getUint32(8, true), held, blocks };
}

// local time - host time, from the fastest packet seen (the smallest offset)
export function clockOffset(prev, arrival, ms) {
  const o = arrival - ms;
  return prev === null || o < prev ? o : prev;
}

// newest `keep` snapshots in seq order; late (seq ≤ the newest) and duplicate packets are dropped
export function pushSnap(snaps, snap, keep = JPOSE.keep) {
  if (snaps.length && snap.seq <= snaps[snaps.length - 1].seq) return snaps;
  return [...snaps, snap].slice(-keep);
}

function lerpBlock(a, b, u) {
  const dot = a.qx * b.qx + a.qy * b.qy + a.qz * b.qz + a.qw * b.qw, s = dot < 0 ? -1 : 1;
  const q = ['qx', 'qy', 'qz', 'qw'].map((k) => a[k] + (s * b[k] - a[k]) * u);
  const len = Math.hypot(...q) || 1;
  return { x: a.x + (b.x - a.x) * u, y: a.y + (b.y - a.y) * u, z: a.z + (b.z - a.z) * u,
    qx: q[0] / len, qy: q[1] / len, qz: q[2] / len, qw: q[3] / len };
}

// the blocks at host time t: interpolated between the two snapshots around t, the nearest one outside
export function poseAt(snaps, t) {
  if (!snaps.length) return null;
  if (t <= snaps[0].ms) return snaps[0].blocks;
  for (let i = 1; i < snaps.length; i++) {
    const a = snaps[i - 1], b = snaps[i];
    if (t <= b.ms) { const u = (t - a.ms) / (b.ms - a.ms || 1); return a.blocks.map((p, j) => lerpBlock(p, b.blocks[j], u)); }
  }
  return snaps[snaps.length - 1].blocks;
}
```

- [ ] **Step 4: Run** — `node --test test/*.test.mjs` → all pass.

- [ ] **Step 5: Commit**

```bash
git add net/jengapose.js test/jengapose.test.mjs
git commit -m "feat(multiplayer): Jenga pose packets and interpolation (#141)"
```

### Task 3: Messages and the lobby's Game setting

**Files:**
- Modify: `net/netcodec.js` (`parseLobby`, `VALIDATORS`), `match/lobby.js` (`createLobby`, `setSettings`, `lobbyMessage`)
- Test: `test/netcodec.test.mjs`, `test/lobby.test.mjs`

**Interfaces:**
- Consumes: `JTURN`, `ONLINE_GAMES` (Task 1), `JPOSE.maxBlocks` (Task 2).
- Produces: `parseMessage` accepts `jstart`, `jturn`, `jhold`, `jover` and `lobby.game`; lobby settings gain `game`.

- [ ] **Step 1: Failing tests** — append to `test/netcodec.test.mjs`:

```js
test('parseMessage_Lobby_GameOptionalDefaultsToContest', () => {
  assert.equal(P(lobby).game, 'contest');
  assert.equal(P({ ...lobby, game: 'jenga' }).game, 'jenga');
  assert.equal(P({ ...lobby, game: 'chess' }), null);
});
test('parseMessage_JengaMessages_Ranges', () => {
  assert.deepEqual(P({ type: 'jstart', first: 1 }), { type: 'jstart', first: 1 });
  assert.equal(P({ type: 'jstart', first: 2 }), null);
  const turn = { type: 'jturn', n: 3, player: 0, phase: 'move', left: 60000, out: 4 };
  assert.deepEqual(P(turn), turn);
  for (const bad of [{ n: 1000 }, { phase: 'over' }, { left: 60001 }, { left: 1.5 }]) assert.equal(P({ ...turn, ...bad }), null, JSON.stringify(bad));
  assert.deepEqual(P({ type: 'jhold', n: 3, on: true, i: 53, s: -1 }), { type: 'jhold', n: 3, on: true, i: 53, s: -1 });
  assert.deepEqual(P({ type: 'jhold', n: 3, on: false, i: 99 }), { type: 'jhold', n: 3, on: false });
  for (const bad of [{ i: 64 }, { s: 0 }, { i: undefined }, { on: 'yes' }]) assert.equal(P({ type: 'jhold', n: 3, on: true, i: 1, s: 1, ...bad }), null, JSON.stringify(bad));
  assert.deepEqual(P({ type: 'jover', loser: 1, why: 'time' }), { type: 'jover', loser: 1, why: 'time' });
  assert.equal(P({ type: 'jover', loser: 1, why: 'left' }), null);
});
```

  In `test/lobby.test.mjs`: `lobbyMessage_Guest` expects `game: 'contest'` after `count: 7`; add

```js
test('createLobby_GameDefaultsToContest_SetSettingsKeepsIt', () => {
  assert.equal(createLobby('Ann', S).settings.game, 'contest');
  const ready = setGuestReady(two(), true);
  const jenga = setSettings(ready, { ...S, game: 'jenga' });
  assert.equal(jenga.settings.game, 'jenga'); assert.equal(canStart(jenga), false);
  assert.equal(lobbyMessage(jenga, GUEST).game, 'jenga');
});
```

  Run `node --test test/netcodec.test.mjs test/lobby.test.mjs` → FAIL.

- [ ] **Step 2: Lobby** — `match/lobby.js`: `createLobby(hostName, { scoring, source, count, game = 'contest' })` stores `game` in `settings`; `setSettings(lobby, { scoring, source, count, game = 'contest' })` likewise; `lobbyMessage` adds `game` after `count`. Update the header comment ("settings: { scoring, source, count, game }").

- [ ] **Step 3: Validators** — `net/netcodec.js`: `import { JTURN, ONLINE_GAMES } from '../match/jenga-turns.js';` and `import { JPOSE } from './jengapose.js';`. In `parseLobby`, after the existing checks: `const game = m.game === undefined ? 'contest' : m.game; if (!ONLINE_GAMES.includes(game)) return null;` and add `game` to the returned object. Then:

```js
const TURN_MAX = 999;
function parseJHold(m) {
  if (!int(m.n, 0, TURN_MAX) || !bool(m.on)) return null;
  if (!m.on) return { type: 'jhold', n: m.n, on: false };
  if (!int(m.i, 0, JPOSE.maxBlocks - 1) || (m.s !== 1 && m.s !== -1)) return null;
  return { type: 'jhold', n: m.n, on: true, i: m.i, s: m.s };
}
function parseJTurn(m) {
  if (!int(m.n, 0, TURN_MAX) || !int(m.player, 0, 1) || !['move', 'settle'].includes(m.phase)) return null;
  if (!int(m.left, 0, JTURN.limitMs) || !int(m.out, 0, JPOSE.maxBlocks)) return null;
  return { type: 'jturn', n: m.n, player: m.player, phase: m.phase, left: m.left, out: m.out };
}
```

  and in `VALIDATORS`:

```js
  jstart: (m) => (int(m.first, 0, 1) ? { type: 'jstart', first: m.first } : null),
  jturn: parseJTurn,
  jhold: parseJHold,
  jover: (m) => (int(m.loser, 0, 1) && ['fell', 'time'].includes(m.why) ? { type: 'jover', loser: m.loser, why: m.why } : null),
```

- [ ] **Step 4: Run** — `node --test test/*.test.mjs` → all pass (no import cycle warning).

- [ ] **Step 5: Commit**

```bash
git add net/netcodec.js match/lobby.js test/netcodec.test.mjs test/lobby.test.mjs
git commit -m "feat(multiplayer): online Jenga messages and the lobby's game choice (#141)"
```

---

## Part 2 — the game, the UI, the live check

### Task 4: Host physics, guest playback, holds, turns (`index.html`)

**Files:**
- Modify: `index.html` (imports, Jenga block near `startPush`, pointer and key handlers, `animate()`, the online section from phase 4)

**Interfaces:**
- Consumes from phase 4 (merged): `onlineLink`, `netHostMessage`, `netGuestMessage`, `netPeerState`, `netHostHello`, `onFrame`, `rawType`, `hostStartContest`, `rematchOnline`, `guestBack`, `netLeave`, `openLobby`, `netSendLobby`, `lobbyView`; also `frameDue`, `stopRandomMode`, `stopAutoPlay`, `cancelCharge`, `piecesMaxSpeed`.
- Consumes from #140: `jengaDir`, `holdSign`, `toggleJengaDir`.
- Produces: `JG`, `holdBlock`, `hostStartJenga`, `startOnlineJenga`, `updateOnlineJenga`, `netPose`, the `jg*` handlers below.

- [ ] **Step 1: State and imports** — import `createJengaMatch, jengaTurnStep, mayHold, timeLeftMs, turnChanged, turnMessage, overMessage, JTURN` and `JPOSE, encodeJengaPose, parseJengaPose, clockOffset, pushSnap, poseAt`. Next to `DUEL`:

```js
// ---- online Jenga (#141): the host steps physics and streams poses, the guest sends holds ----
let JG = jgFresh();
function jgFresh() {
  return { active: false, me: 0, first: 0, match: null, view: null, seq: 0, poseAt: 0, snaps: [], offset: null,
    held: -1, myHold: null, before: null, msgUntil: 0, names: ['', ''] };
}
```

- [ ] **Step 2: One hold path** — `startPush()` keeps its raycast and ends with `holdBlock(index, holdSign(jengaDir, b.jenga.axis, b.body.position, hit.point, camera.position))`, so the host applies a guest hold the same way:

```js
function holdBlock(index, sign) {
  stopPush();
  const b = barrels[index];
  pushState = { index, sign };
  b.restMatl = b.mesh.material;
  b.mesh.material = jengaHeldMatl;
}
```

  `inPushMode()` gains `&& (!JG.active || jgMyTurn())`.

- [ ] **Step 3: Start** — `#duel-net-start` click: `ONLINE.lobby.settings.game === 'jenga' ? hostStartJenga() : hostStartContest()`. Guest: in `netGuestMessage`, `if (msg.type === 'jstart') { if (!inDuel() && !JG.active) startOnlineJenga(msg.first); return; }`; a raw `jstart` that `parseMessage` refuses means another build, like phase 4's raw `start` (`rawType`).

```js
function hostStartJenga() {
  const first = Math.random() < 0.5 ? HOST : GUEST;
  ONLINE.link.send(GUEST, { type: 'jstart', first });
  startOnlineJenga(first);
}
function startOnlineJenga(first) {
  stopRandomMode(); stopAutoPlay(); cancelCharge();
  const before = { mode: targetMode, shoot: jengaShoot };
  const names = [HOST, GUEST].map((id) => lobbyView().players.find((p) => p.id === id)?.name || '');
  JG = { ...jgFresh(), active: true, me: ONLINE.role === 'H' ? HOST : GUEST, first, before, names };
  jengaShoot = false;
  selectTarget('jenga');                         // rebuilds the tower on both devices
  const now = performance.now();
  if (ONLINE.role === 'H') {
    JG.match = createJengaMatch({ first, now });
    ONLINE.link.send(GUEST, turnMessage(JG.match, now));
  }
  JG.view = { n: 0, player: first, phase: 'move', leftUntil: now + JTURN.limitMs, out: 0 };
  document.body.classList.add('jg');
  applySheet('close');
  for (const el of [duelEl, duelLobbyEl, duelFinalEl, duelBoardEl, duelConfirmEl]) el.hidden = true;
  jgTurnStarted();                               // Task 5: bar and "Your turn!" banner
}
```

  `netHostHello`: the `running` argument of `admitHello` becomes `DUEL.active || JG.active`.

- [ ] **Step 4: Host frame** — in `animate()`: replace `phys.step(dt);` with `if (!(JG.active && ONLINE.role === 'G')) phys.step(dt);`, add a guest guard at the top of `updateJengaRules()` (`if (JG.active && ONLINE.role === 'G') return;`), and call `updateOnlineJenga(now)` right after `updateDuel(now)`:

```js
function updateOnlineJenga(now) {
  if (!JG.active) return;
  if (ONLINE.role === 'H') jgHostFrame(now); else jgGuestFrame(now);
  paintJgBar(now);                               // Task 5
}
function jgHostFrame(now) {
  const prev = JG.match;
  if (prev.phase !== 'over') {
    const out = barrels.filter((b) => b.jenga.pulled).length;
    const next = jengaTurnStep(prev, { now, out, fallen: jengaOver, maxSpeed: piecesMaxSpeed() });
    JG.match = next;
    if (turnChanged(prev, next)) {
      stopPush();                                // nobody holds across a phase or player change
      if (next.phase === 'over') { ONLINE.link.send(GUEST, overMessage(next)); jgShowOver(next.loser, next.why); }
      else { ONLINE.link.send(GUEST, turnMessage(next, now)); jgApplyTurn(turnMessage(next, now), now); }
    }
  }
  if (frameDue(now, JG.poseAt, JPOSE.intervalMs)) {
    JG.poseAt = now;
    const blocks = barrels.map((b) => { const p = b.body.position, q = b.body.quaternion; return { x: p.x, y: p.y, z: p.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w }; });
    ONLINE.link?.sendPose(GUEST, encodeJengaPose({ seq: ++JG.seq, ms: now, held: pushState?.index ?? -1, blocks }));
  }
}
```

  Poses keep flowing after `over`, so the guest sees the collapse end.

- [ ] **Step 5: Guest playback** — `onlineLink()` passes `onPose: netPose` instead of `onPose: onFrame`:

```js
function netPose(peerId, buf) { if (JG.active) jgOnPose(peerId, buf); else onFrame(peerId, buf); }
function jgOnPose(peerId, buf) {
  if (ONLINE.role !== 'G' || peerId !== HOST_ID) return;
  const snap = parseJengaPose(buf, barrels.length);
  if (!snap) { ONLINE.bad++; return; }
  JG.offset = clockOffset(JG.offset, performance.now(), snap.ms);
  JG.snaps = pushSnap(JG.snaps, snap, JPOSE.keep);
}
function jgGuestFrame(now) {
  const blocks = JG.offset === null ? null : poseAt(JG.snaps, now - JG.offset - JPOSE.delayMs);
  if (!blocks) return;
  blocks.forEach((p, i) => { const m = barrels[i]?.mesh; if (m) { m.position.set(p.x, p.y, p.z); m.quaternion.set(p.qx, p.qy, p.qz, p.qw); } });
  const held = JG.snaps[JG.snaps.length - 1].held;
  if (held !== JG.held) {
    if (barrels[JG.held]?.restMatl) barrels[JG.held].mesh.material = barrels[JG.held].restMatl;
    if (barrels[held]) { barrels[held].restMatl = barrels[held].mesh.material; barrels[held].mesh.material = jengaHeldMatl; }
    JG.held = held;
  }
}
```

- [ ] **Step 6: Holds** — pointerdown, before the `inDuel()` line: `if (JG.active) { if (e.button === 0) jgPointerDown(); return; }`. In `pointerup` and `pointercancel` call `jgRelease()` next to `stopPush()`. Key handler first line: `if (JG.active) { jgKey(e, k); return; }`; the Shift guard (`inDuel() || isTyping(e) || autoPlay`) adds `|| JG.active`; the Reset button and the 🎯 / 💥 list clicks return when `JG.active`.

```js
function jgMyTurn() {
  if (ONLINE.role === 'H') return JG.match ? mayHold(JG.match, HOST) : false;
  return JG.view?.phase === 'move' && JG.view.player === GUEST;
}
function jgPointerDown() {
  if (!jgMyTurn()) { jgFlashBar(); return; }              // Task 5: a short pulse on the bar
  if (ONLINE.role === 'H') { startPush(); return; }
  raycaster.setFromCamera(mouseNDC, camera);
  const hit = raycaster.intersectObjects(barrels.map((b) => b.mesh), false)[0];
  if (!hit) return;
  const i = barrels.findIndex((b) => b.mesh === hit.object), b = barrels[i];
  const s = holdSign(jengaDir, b.jenga.axis, b.mesh.position, hit.point, camera.position);
  JG.myHold = { i };
  ONLINE.link.send(HOST_ID, { type: 'jhold', n: JG.view.n, on: true, i, s });
}
function jgRelease() {
  if (!JG.active || ONLINE.role !== 'G' || !JG.myHold) return;
  JG.myHold = null;
  ONLINE.link?.send(HOST_ID, { type: 'jhold', n: JG.view.n, on: false });
}
function jgOnHold(m) {                                      // host, from netHostMessage
  if (!JG.active || !mayHold(JG.match, GUEST) || m.n !== JG.match.n) return;
  if (!m.on) { stopPush(); return; }
  if (barrels[m.i]?.jenga) holdBlock(m.i, m.s);
}
```

  `jgKey(e, k)`: Escape toggles `#jg-confirm`; `w` (not while typing) calls `toggleJengaDir()` (#140), which also calls `jgRelease()` when `JG.active`.

- [ ] **Step 7: Turn and end messages, leaving** — `netHostMessage`: `if (msg.type === 'jhold') { jgOnHold(msg); return; }`; its `bye` branch first checks `if (JG.active) { jgGone('net.left'); return; }`. `netGuestMessage`: `jturn` → `jgOnTurn(msg)`, `jover` → `jgShowOver(msg.loser, msg.why)`, `bye` → `JG.active ? jgGone('net.left') : …`, `back` → `if (JG.active) { jgEnd(); openLobby(); return; }` before phase 4's `guestBack()`. `netPeerState`, before the `DUEL.online` line: `if (JG.active) { jgGone(state === 'closed' ? 'net.left' : 'net.lost'); return; }`.

```js
function jgOnTurn(m) {                                      // guest
  if (!JG.active || m.n < (JG.view?.n ?? 0)) return;
  if (m.player !== GUEST || m.phase !== 'move') jgRelease();
  jgApplyTurn(m, performance.now());
}
function jgApplyTurn(m, now) {                              // both: the view the bar paints
  const newTurn = m.n !== JG.view?.n;
  JG.view = { n: m.n, player: m.player, phase: m.phase, leftUntil: now + m.left, left: m.left, out: m.out };
  if (newTurn) jgTurnStarted();
}
function jgGone(key) {                                      // the other player left or the link dropped
  jgShowOver(null, key);                                    // Task 5: no winner, the reason only
  netLeave();
}
function jgEnd() {
  const before = JG.before;
  stopPush();
  JG = jgFresh();
  document.body.classList.remove('jg');
  for (const id of ['jg-over', 'jg-confirm']) byId(id).hidden = true;
  if (before) { jengaShoot = before.shoot; selectTarget(before.mode); }
}
```

  `jgRematch()` is phase 4's `rematchOnline()` with `jgEnd()` in place of `leaveDuel()` (host sends `back`, un-readies the guest, `openLobby()`, `netSendLobby()`).

- [ ] **Step 8: Dev hooks** — under `DEV`: `window.__bsJenga = { state: () => ({ role: ONLINE.role, view: JG.view, phase: JG.match?.phase, snaps: JG.snaps.length, held: JG.held }), forceTime: () => { if (JG.match) JG.match = { ...JG.match, turnAt: -1e9 }; }, forceFall: () => { jengaOver = true; } }`.

- [ ] **Step 9: Run** — `node --test test/*.test.mjs` → all pass (do not reformat lines `duel.test.mjs` matches).

- [ ] **Step 10: Commit**

```bash
git add index.html
git commit -m "feat(multiplayer): online Jenga host physics, guest playback and turns (#141)"
```

### Task 5: Lobby choice, turn bar, end panel, strings, docs

**Files:**
- Modify: `index.html` (lobby markup near `.duel-net-settings`, new `#jg-bar`, `#jg-msg`, `#jg-confirm`, `#jg-over`, CSS, `renderLobby`, `netReadSettings`, `relabel`)
- Modify: `ui/strings.js`, `test/strings.test.mjs` (only if it pins key counts), `README.md`, `CHANGELOG.md`, `docs/glossary.md`

**Interfaces:**
- Produces: `jgTurnStarted()`, `paintJgBar(now)`, `jgFlashBar()`, `jgShowOver(loser, why)`.

- [ ] **Step 1: Strings** — add the 15 keys of the spec's "Strings" table to `ui/strings.js` (`net.game*` in the net section, then a `// online Jenga (#141)` block with `jg.*`), exactly as written there (en, de). Run `node --test test/glossary.test.mjs test/strings.test.mjs` → pass.

- [ ] **Step 2: Lobby markup** — first field inside `.duel-net-settings`:

```html
      <div class="duel-field"><span data-i18n="net.game">Game</span><span class="duel-radios">
        <label><input type="radio" name="duel-net-game" value="contest" checked> <span data-i18n="net.game.contest">🏆 Contest</span></label>
        <label><input type="radio" name="duel-net-game" value="jenga"> <span data-i18n="net.game.jenga">🧱 Jenga</span></label>
      </span></div>
      <div id="duel-net-pairs">  <!-- scoring, pairs, count: the contest only -->
```

  and close `#duel-net-pairs` after the Count field. `netReadSettings()` adds `game: duelLobbyEl.querySelector('input[name="duel-net-game"]:checked').value`. `renderLobby()`: check and disable (guest) the game radios like the scoring radios, and `byId('duel-net-pairs').hidden = settings.game === 'jenga'`. `lobbyView()` for the guest passes `game` through. The host's `createLobby` call (`netHostStart`) keeps its defaults, so a new lobby starts on `contest`.

- [ ] **Step 3: Game markup and CSS** — after `#random-msg`:

```html
<div id="jg-bar" role="status" aria-live="polite" hidden><span id="jg-turn"></span> <span id="jg-clock"></span> <span id="jg-out"></span><button id="jg-quit" type="button" data-i18n-aria="jg.leaveBtn" aria-label="Leave">✕</button></div>
<div id="jg-msg" role="status" aria-live="polite" hidden></div>
<div id="jg-confirm" class="duel-overlay" role="dialog" aria-modal="true" hidden><div class="duel-panel"><p data-i18n="jg.leave">Leave Jenga?</p>
  <div class="duel-actions"><button id="jg-leave-no" type="button" data-i18n="duel.leaveNo">Stay</button><button id="jg-leave-yes" type="button" class="duel-primary" data-i18n="duel.leaveYes">Leave</button></div></div></div>
<div id="jg-over" class="duel-overlay" role="dialog" aria-modal="true" hidden><div class="duel-panel"><p id="jg-over-why"></p><p id="jg-over-result" class="duel-sub"></p>
  <div class="duel-actions"><button id="jg-over-leave" type="button" data-i18n="net.leave">Leave</button><button id="jg-again" type="button" class="duel-primary" data-i18n="duel.rematch">Play again</button></div></div></div>
```

  CSS: `#jg-bar` fixed top centre (`top: calc(12px + var(--sa-t))`, `left: 50%`, `translateX(-50%)`, `max-width: calc(100% - 32px)`, the `#rec-msg` look, `z-index: 6`; phones: `top: calc(10px + var(--sa-t)); font-size: 13px`); `#jg-clock.warn { color: #ff6a5e; }`; `#jg-bar.pulse` a 300 ms outline; add `#jg-msg` to the `#random-msg` rules; `[hidden]` rules for the new ids. `body.jg` hides (`!important`) the same list as `body.duel` minus `#mob-help`, `#mob-rec`, `#mob-settings` and the #140 direction buttons, plus `.hint`.

- [ ] **Step 4: Paint** — names come from `JG.names` (copied from `lobbyView()` in `startOnlineJenga`), so the panel still works after `netLeave()` cleared `ONLINE`:

```js
const jgName = (p) => JG.names[p] || tr('duel.player', { n: p + 1 });
function jgTurnStarted() {   // the 1.5 s banner; paintJgBar hides it
  const msg = byId('jg-msg'), p = JG.view.player;
  msg.textContent = p === JG.me ? tr('jg.youGo') : tr('jg.them', { name: jgName(p) });
  msg.hidden = false; JG.msgUntil = performance.now() + 1500;
}
function paintJgBar(now) {
  const v = JG.view, host = ONLINE.role === 'H' && JG.match;
  byId('jg-bar').hidden = !v;
  if (!v) return;
  if (JG.msgUntil && now > JG.msgUntil) { byId('jg-msg').hidden = true; JG.msgUntil = 0; }
  byId('jg-turn').textContent = v.phase === 'settle' ? tr('jg.settling') : v.player === JG.me ? tr('jg.you') : tr('jg.them', { name: jgName(v.player) });
  const left = host ? timeLeftMs(JG.match, now) : Math.max(0, v.leftUntil - now), sec = Math.ceil(left / 1000);   // 60 000 ms → 1:00
  const clock = byId('jg-clock');
  clock.hidden = v.phase !== 'move';
  clock.textContent = `· ${Math.floor(sec / 60)}:${String(sec % 60).padStart(2, '0')} ·`;
  clock.classList.toggle('warn', left < JTURN.warnMs);
  byId('jg-out').textContent = tr('jg.out', { n: host ? JG.match.out : v.out });
}
// loser 0/1 with why fell|time; loser null = the other player is gone, why = net.left | net.lost
function jgShowOver(loser, why) {
  const gone = loser === null, host = ONLINE.role === 'H';
  if (JG.view) JG.view = { ...JG.view, phase: 'over' };
  stopPush(); jgRelease();
  byId('jg-over-why').textContent = gone ? tr(why) : tr(`jg.why.${why}`);
  const result = gone ? '' : 1 - loser === JG.me ? tr('jg.win') : tr('jg.wins', { name: jgName(1 - loser) });
  byId('jg-over-result').textContent = !gone && !host ? `${result} · ${tr('jg.waitHost', { name: jgName(HOST) })}` : result;
  byId('jg-again').hidden = gone || !host;
  byId('jg-over').hidden = false;
}
```

  `jgFlashBar()` restarts the `.pulse` class on `#jg-bar` (remove, reflow, add). Wiring: `#jg-quit` → `#jg-confirm` shown; `#jg-leave-no` hides it; `#jg-leave-yes` and `#jg-over-leave` → `netLeave(); jgEnd();` (after a `jgGone` the link is already gone: `netLeave` is safe twice); `#jg-again` → `jgRematch()`. Each with `blurAfter`. `relabel()` calls `if (JG.active) paintJgBar(performance.now());`.

- [ ] **Step 5: Docs** — README Contest row: append "Online, the host can also pick 🧱 Jenga: one tower, take turns, one block per turn (60 s), whoever makes it fall loses". CHANGELOG `### Added`:
  `- Online Jenga for two: in the online contest lobby the host picks 🧱 Jenga; both see the same tower full screen, take turns taking one block out (push or pull, 60 s per turn), the turn passes once the tower is still again, and whoever makes it fall or runs out of time loses (#141)`
  `docs/glossary.md` UI wording: a row `| Online Jenga | — | 🧱 Jenga, Du bist dran, Klötze draussen, {name} gewinnt | ✅ |`.

- [ ] **Step 6: Run** — `node --test test/*.test.mjs` → all pass.

- [ ] **Step 7: Commit**

```bash
git add index.html ui/strings.js README.md CHANGELOG.md docs/glossary.md
git commit -m "feat(multiplayer): online Jenga lobby choice, turn bar and end panel (#141)"
```

### Task 6: Live two-page check and screenshot gate

**Files:** none; a bug found here is fixed in the files of Tasks 4-5 and committed as `fix(multiplayer): … (#141)`.

- [ ] **Step 1: Connect** — `python3 -m http.server 8791`; Playwright pages A (host) and B (guest) at `index.html?dev=1&netice=none`, 1280×720, **without** the slow-clock init script (turn clock, settle and poses must run on real time). "Connect without server": A's offer to B, B's answer to A.
- [ ] **Step 2: Lobby and sync** — A picks 🧱 Jenga (B sees it, pairs fields hidden, B un-readied); B Ready, A Start → both `body.jg` within 2 s; B's `__bsJenga.state().snaps` ≥ 2; three B mesh positions match A's bodies within 0.01.
- [ ] **Step 3: Turns** — the first player holds a layer-9 middle block (B with `👈 Pull`) until "Klötze draussen: 1" shows on both, then `settle`, then the other player's turn; the other player does the same. A click by the waiting player only pulses the bar.
- [ ] **Step 4: Time up, again, fall** — `__bsJenga.forceTime()` on A → "Die Zeit ist um" on both, right winner; nochmal → lobby, B un-readied; start again, `__bsJenga.forceFall()` → "Der Turm ist umgefallen", the current player loses.
- [ ] **Step 5: Leaving** — start again, close B → A shows "Mitspieler ist gegangen" within 10 s; Verlassen → the previous object, physics running (throw a ball). No console errors on either page.
- [ ] **Step 6: Screenshots** — A and B mid-turn at 1280×720 (bar, held block glowing on both), B at 390×844 (bar, `👈 Ziehen`), the end panel on B; attach to the PR. Stop the server.
