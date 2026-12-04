# Sharper Frames Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The other player's half in the online contest gets sharper, more frequent JPEG frames: up to 640 px wide (was 320), every 300 ms (≈ 3.3/s, was 2/s), with a JPEG quality that adapts per frame so a frame stays near 18 KB. Bandwidth is measured in a live check.

**Architecture:** A pure `FRAME` settings object and `nextFrameQuality(q, bytes)` in `ui/split-layout.js` (next to `frameSize` / `frameDue`). `index.html` drops `FRAME_MS` / `FRAME_W` / `FRAME_TAIL_MS`, encodes with `DUEL.frameQ`, adapts it after each frame, and counts frames, bytes and encode time in `DUEL.frameStats` for the measurement. No wire change: `FRAME_MAX` and `isJpegFrame` stay.

**Tech Stack:** Vanilla ES modules, `node --test`, Playwright (two browser contexts) for the live check against `wss://relay.freaxnx01.ch/`.

**Spec:** `docs/superpowers/specs/2026-12-04-issue-155-sharper-frames-design.md`

## Delivery: one PR with #153 and #154

Third of three plans in one PR, order **#153 → #154 → #155**. Start only after #154's tasks are committed. Task 3 here is the last live check of the PR; it also re-runs one round of #153's link and #154's board (Step 6) so the PR ends with all three verified together.

## Global Constraints

- `net/netlink.js`, `net/relayclient.js`, `net/netnames.js` stay verbatim. `FRAME_MAX` (48 000) and `isJpegFrame` in `net/netcodec.js` stay unchanged.
- `toDataURL` stays (`toBlob` measured ~1.2 s per frame in #122). No worker, no `OffscreenCanvas`, no video.
- No pose streaming / local rendering of the other player.
- `ui/split-layout.js` stays pure (no DOM, no THREE); it must not import `net/netcodec.js` (the test does).
- Glossary words in docs; German with real umlauts.

## Review Focus

- **Quality stays in `[FRAME.qMin, FRAME.qMax]`** and has no float drift (rounded to 0.01).
- **Oversize frames:** a frame over `FRAME_MAX` is still dropped in `sendJpeg`, and still lowers the quality for the next one.
- **Only during play and the tail:** the frame condition in `updateOnline` is unchanged apart from `FRAME.ms`; no frames on the board, in the lobby or in online Jenga.
- **Counters are reset per contest** (`startOnlineDuel`) and never sent anywhere.
- **README and the #122 spec's `append` line change together** (`docs_Phase4_ReadmeRowSectionAndChangelogFromSpec`).

---

### Task 1: Frame settings and adaptive quality (pure)

**Files:**
- Modify: `ui/split-layout.js`
- Test: `test/split-layout.test.mjs`

**Interfaces:**
- Consumes: `FRAME_MAX` (test only, from `net/netcodec.js`).
- Produces: `FRAME = { w, ms, tailMs, q, qMin, qMax, qStep, budget }`, `nextFrameQuality(q, bytes)`.

- [ ] **Step 1: Write the failing tests** — `test/split-layout.test.mjs` (extend the import with `FRAME, nextFrameQuality`; add `import { FRAME_MAX } from '../net/netcodec.js';`):

```js
test('FRAME_InTheDecidedRange_BudgetWellUnderFrameMax', () => {
  assert.ok(FRAME.w >= 480 && FRAME.w <= 640, `w ${FRAME.w}`);
  const perSecond = 1000 / FRAME.ms;
  assert.ok(perSecond >= 3 && perSecond <= 4, `rate ${perSecond}`);
  assert.ok(FRAME.budget * 2 <= FRAME_MAX, 'a frame twice the budget still passes isJpegFrame');
  assert.ok(FRAME.qMin < FRAME.q && FRAME.q < FRAME.qMax);
  assert.equal(FRAME.tailMs, 2000);
  assert.ok(Object.isFrozen(FRAME));
});
test('nextFrameQuality_OverBudget_OneStepDown', () => {
  assert.equal(nextFrameQuality(0.6, FRAME.budget + 1), 0.55);
  assert.equal(nextFrameQuality(0.6, FRAME_MAX + 1), 0.55);
});
test('nextFrameQuality_FarUnderBudget_OneStepUp', () => {
  assert.equal(nextFrameQuality(0.6, FRAME.budget * 0.6 - 1), 0.65);
});
test('nextFrameQuality_InTheBand_Unchanged', () => {
  for (const bytes of [FRAME.budget * 0.6, FRAME.budget * 0.8, FRAME.budget]) assert.equal(nextFrameQuality(0.6, bytes), 0.6);
});
test('nextFrameQuality_NeverLeavesMinMax_NoDrift', () => {
  let q = FRAME.q;
  for (let i = 0; i < 20; i++) q = nextFrameQuality(q, FRAME_MAX);
  assert.equal(q, FRAME.qMin);
  for (let i = 0; i < 20; i++) q = nextFrameQuality(q, 1);
  assert.equal(q, FRAME.qMax);
  assert.equal(String(q).length <= 4, true, String(q));
});
```

- [ ] **Step 2: Run them to make sure they fail**

Run: `node --test test/split-layout.test.mjs`
Expected: FAIL (`FRAME`, `nextFrameQuality` not exported).

- [ ] **Step 3: Implement** — append to `ui/split-layout.js`:

```js
// #155: the other player's frames: up to 640 px wide, every 300 ms (≈ 3.3 a second), and a JPEG quality that
// follows the size of the last frame so a frame stays near `budget` bytes (FRAME_MAX in net/netcodec.js is 48 000)
export const FRAME = Object.freeze({ w: 640, ms: 300, tailMs: 2000, q: 0.6, qMin: 0.4, qMax: 0.75, qStep: 0.05, budget: 18000 });

const q2 = (q) => Math.round(q * 100) / 100;
// the quality for the next frame after one of `bytes`: a step down above the budget, a step up below 60 % of it
export function nextFrameQuality(q, bytes) {
  if (bytes > FRAME.budget) return Math.max(FRAME.qMin, q2(q - FRAME.qStep));
  if (bytes < FRAME.budget * 0.6) return Math.min(FRAME.qMax, q2(q + FRAME.qStep));
  return q;
}
```

- [ ] **Step 4: Run all tests** — `node --test test/*.test.mjs` → all pass.

- [ ] **Step 5: Commit**

```bash
git add ui/split-layout.js test/split-layout.test.mjs
git commit -m "feat(multiplayer): frame settings 640 px every 300 ms with adaptive JPEG quality (#155)"
```

### Task 2: The sender uses them, counters, docs

**Files:**
- Modify: `index.html` (import of `ui/split-layout.js`; the frame constants at `:5787-5789`; `startOnlineDuel` `:5802`; `updateOnline` `:5837`; `sendFrame` / `sendJpeg` / `onFrame` `:5845-5868`; `onlineTurnDone`)
- Modify: `README.md` (Contest row), `docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md` ("Docs text" `append` line; "Opponent half" Frames bullet), `CHANGELOG.md`
- Test: `test/duel.test.mjs`

**Interfaces:**
- Consumes: `FRAME`, `nextFrameQuality`, `captureCanvas`, `jpegBuffer`, `sendJpeg`, `FRAME_MAX`.
- Produces: `DUEL.frameQ`, `DUEL.frameStats = { tx, txBytes, encMs, rx, rxBytes }` (read via `__bsDuel.state()` with `?dev=1`).

- [ ] **Step 1: Update the frame tests first** — in `test/duel.test.mjs`, `indexHtml_Frames_SentWhileIPlayAndShortlyAfter` becomes (the sender's settings changed by decision; the structure is the same):

```js
test('indexHtml_Frames_SentWhileIPlayAndShortlyAfter', () => {
  const online = fnBody('updateOnline');
  assert.match(online, /if \(\(duelPlaying\(\) \|\| now < DUEL\.framesUntil\) && frameDue\(now, DUEL\.frameAt, FRAME\.ms\) && !DUEL\.frameBusy\) sendFrame\(now\);/);
  const send = fnBody('sendFrame');
  assert.match(send, /captureCanvas\(FRAME\.w, /);
  assert.match(send, /toDataURL\('image\/jpeg', DUEL\.frameQ\)/);   // toBlob waits for idle time: ~1.2 s per frame in the #122 live check
  assert.match(send, /DUEL\.frameQ = nextFrameQuality\(DUEL\.frameQ, buf\.byteLength\);/);
  assert.match(fnBody('onlineTurnDone'), /DUEL\.framesUntil = performance\.now\(\) \+ FRAME\.tailMs;/);
  const jpeg = fnBody('sendJpeg');
  assert.match(jpeg, /buf\.byteLength > FRAME_MAX/);
  assert.match(jpeg, /sendPose\(oppPeer\(\), buf\)/);
  assert.ok(!/FRAME_MS|FRAME_W\b|FRAME_TAIL_MS/.test(html), 'the old constants are gone');
});
test('indexHtml_FrameStats_CountedPerContest', () => {
  assert.match(fnBody('startOnlineDuel'), /frameQ: FRAME\.q, frameStats: \{ tx: 0, txBytes: 0, encMs: 0, rx: 0, rxBytes: 0 \}/);
  assert.match(fnBody('onFrame'), /DUEL\.frameStats\.rx\+\+; DUEL\.frameStats\.rxBytes \+= buf\.byteLength;/);
});
```

- [ ] **Step 2: Run them to make sure they fail** — `node --test test/duel.test.mjs` → FAIL (old constants still in use).

- [ ] **Step 3: Implement**

Import `FRAME, nextFrameQuality` with `frameSize, frameDue` from `./ui/split-layout.js`. Replace the comment and constants at `:5787-5789` with:

```js
// the other player's screen: a JPEG of my canvas every FRAME.ms, at most FRAME.w wide, quality adapted per frame
// (ui/split-layout.js, #155), on netlink's unreliable pose channel; a lost frame is just skipped.
// Frames go on FRAME.tailMs after my turn ended.
```

In `startOnlineDuel`'s `DUEL = { … }` add `frameQ: FRAME.q, frameStats: { tx: 0, txBytes: 0, encMs: 0, rx: 0, rxBytes: 0 }` after `framesUntil: 0`.

`updateOnline`: `FRAME_MS` → `FRAME.ms`. `onlineTurnDone`: `FRAME_TAIL_MS` → `FRAME.tailMs`.

`sendFrame`:

```js
function sendFrame(now) {
  DUEL.frameAt = now;
  DUEL.frameBusy = true;   // until the next render has captured it
  captureCanvas(FRAME.w, (c) => {
    DUEL.frameBusy = false;
    const t0 = performance.now();
    const buf = jpegBuffer(c.toDataURL('image/jpeg', DUEL.frameQ));
    DUEL.frameStats.encMs += performance.now() - t0;
    DUEL.frameQ = nextFrameQuality(DUEL.frameQ, buf.byteLength);   // an oversize frame is dropped below, the next one is smaller
    sendJpeg(buf);
  });
}
```

`sendJpeg`, after the guard and before `sendPose`: `DUEL.frameStats.tx++; DUEL.frameStats.txBytes += buf.byteLength;`.

`onFrame`, after the guard line: `DUEL.frameStats.rx++; DUEL.frameStats.rxBytes += buf.byteLength;`.

Docs:
- `README.md` Contest row **and** the #122 spec's "Docs text" `append` line: `(about 2 frames a second)` → `(about 3 frames a second)`.
- #122 spec, "Opponent half", after the `- **Frames:** …` bullet: `  Since #155: up to 640 px, every 300 ms, adaptive JPEG quality 0.4–0.75 near 18 KB a frame (docs/superpowers/specs/2026-12-04-issue-155-sharper-frames-design.md).`
- CHANGELOG `[Unreleased]` → `### Changed`, after #154's line:

```
- Online contest: the other player's half is sharper and smoother: their frames are twice as wide (up to 640 px) and come about 3 times a second, the picture quality adapts so the data stays small (#155)
```

- [ ] **Step 4: Run all tests** — `node --test test/*.test.mjs` → all pass (`duel` incl. `docs_Phase4_ReadmeRowSectionAndChangelogFromSpec`, `split-layout`, `netcodec`, `online-jenga`).

- [ ] **Step 5: Commit**

```bash
git add index.html README.md CHANGELOG.md docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md test/duel.test.mjs
git commit -m "feat(multiplayer): sharper, more frequent frames of the other player (#155)"
```

### Task 3: Live check, measurement and screenshot gate

**Files:** none, unless a tuning step below changes `FRAME` (then `ui/split-layout.js` + the pinned test values, committed as `fix(multiplayer): … (#155)`).

- [ ] **Step 1: Before screenshot** — first, on the commit before Task 2 (`git stash` is not needed: `git worktree add /tmp/bb-before HEAD~1`, or check out `HEAD~1` into a scratch copy), run Steps 2–3 once and take the **before** screenshot of B's right half (A's frame) at 1280×720. Then remove the scratch copy.
- [ ] **Step 2: Connect** — `python3 -m http.server 8791` (background). Playwright, Chromium, **two browser contexts** A (host) and B (guest), 1280×720, both `http://localhost:8791/index.html?dev=1`, no slow-clock script, no `page.route` block: room code through the real relay `wss://relay.freaxnx01.ch/` (at most three room creates). B Ready, A Start: template "Warm-up" (Barrels · Basketball first), 5 pairs.
- [ ] **Step 3: Play and measure** — on A, during `phase === 'play'`, throw for 20 s (clicks into A's half every 1.5 s, so pieces move and the scene changes); B does nothing but count. Read `a = __bsDuel.state().frameStats` on A and `b = …` on B at the start and after 20 s. Report in the PR:
  - frames/s sent `Δa.tx / 20` (expected 3.0–3.4), received `Δb.rx / 20` (loopback: equal or within 10 %);
  - mean frame size `Δa.txBytes / Δa.tx` (expected 12–18 KB) and KB/s `Δa.txBytes / 20 / 1000` (expected 40–60);
  - mean encode time `Δa.encMs / Δa.tx` (gate: ≤ 15 ms);
  - the final `__bsDuel.state().frameQ` on A;
  - `ONLINE.bad` on B stays 0 (`__bsNet.state().bad`).
- [ ] **Step 4: Tune only if a gate fails**, one knob at a time, then repeat Step 3:
  1. mean frame > 18 KB with `frameQ` at 0.4: `FRAME.w` 640 → 560;
  2. encode > 15 ms: `FRAME.w` 640 → 560, then 480;
  3. received rate < 3/s while sent ≥ 3/s: frames are lost on the channel; lower `FRAME.budget` to 14 000 so frames need fewer chunks;
  4. sent rate < 3/s: check that `frameBusy` clears (one `captureCanvas` per render).
  Update the pinned values in `test/split-layout.test.mjs` with any change and note the measured numbers in the spec's "Expected data".
- [ ] **Step 5: After screenshot and visual gate** — B's right half with A's frame at 1280×720, same pair and similar view as the before shot; also B at 390×844 (portrait: A's frame in the bottom half). The barrels' hoops and the board edge must read clearly where the before shot was smeared (compare with `docs/ai-notes/feedback/assets/2026-12-03-mp-online/entry-03-video-half.jpg`). Attach before and after to the PR.
- [ ] **Step 6: The whole PR together** — one more short round: A copies the invite link (#153) and B opens it (no `?dev=1` in the link; append `?dev=1` only for the hooks), lobby, Start; end pair 0 on both (`__bsDuel.endTurn(true)`): the board stays until both pressed Next (#154), frames stop on the board (`frameStats.tx` no longer grows 3 s after both turns ended). Then 🧱 Jenga from the lobby starts and ends normally (`__bsJenga.forceFall()`), no frames counted during Jenga.
- [ ] **Step 7: Cleanup** — no console errors on either page; stop the server; remove any scratch copy. In the PR body list the measured numbers from Step 3 next to the expected ones, and add for the tester: "please check once on a phone with mobile data (sharpness, smoothness, data use)".
