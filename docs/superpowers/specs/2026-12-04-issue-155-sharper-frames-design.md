# Sharper and more frequent frames of the other player (#155)

## Intent

Online contest (#122): the other player's half shows JPEG frames of their canvas. The tester found them
**blurry** (screenshot `docs/ai-notes/feedback/assets/2026-12-03-mp-online/entry-03-video-half.jpg`:
a 320 px frame stretched over a ~950 px half). Owner decision 2026-12-03: **keep the frames**, make them
**sharper and more frequent** (e.g. 480–640 px, 3–4 frames a second) while the data stays small (within
`FRAME_MAX`, measured), tune the JPEG quality. **No pose streaming** or local rendering (a separate,
bigger issue). Tester feedback 2026-12-03 #03.

## One PR with #153 and #154

Third of three plans in one PR, order **153 → 154 → 155**. This one only touches the frame sender
(`sendFrame`, `updateOnline`), a pure helper in `ui/split-layout.js` and the dev counters. It does not
touch the board (#154) or the connect dialog (#153). It edits the README row after #153 did.

## Today (evidence)

- `const FRAME_MS = 500, FRAME_W = 320, FRAME_TAIL_MS = 2000;` (`index.html:5789`).
- `updateOnline` (`index.html:5837`): a frame while I play (or `FRAME_TAIL_MS` after), every `FRAME_MS`,
  one at a time (`DUEL.frameBusy`).
- `sendFrame` (`index.html:5845`): `captureCanvas(FRAME_W, …)` → `c.toDataURL('image/jpeg', 0.6)` →
  `sendJpeg`. `toBlob` was measured at ~1.2 s per frame in the #122 live check (it waits for idle time),
  so `toDataURL` stays.
- `sendJpeg` drops a frame over `FRAME_MAX` (48 000 bytes, `net/netcodec.js:12`); `onFrame` checks
  `isJpegFrame` (4..48 000 bytes, JPEG magic) and shows it as a `blob:` URL in `<img>` with
  `object-fit: contain` (`index.html:270`).
- The canvas is only my half (`setViewSide`, `index.html:4277`) at `devicePixelRatio` up to 2
  (`index.html:829`): 960×1080 px on a 1920×1080 desktop at DPR 1, 780×844 px for the top half of a
  390×844 phone at DPR 2. `frameSize(w, h, maxW)` scales down only (`ui/split-layout.js:22`).
- Issue numbers: today ~5.5 KB per 320 px frame at quality 0.6, 1.5–2 frames a second ≈ 10 KB/s.
- Frames go on netlink's unreliable `pose` channel (`ordered: false, maxRetransmits: 0`,
  `net/netlink.js`, verbatim). One frame is one message; SCTP splits it into ~1.2 KB chunks, and a lost
  chunk loses the whole frame (it is simply skipped).
- Online Jenga (#141) uses the same `pose` channel for block poses (~30 KB/s); `netPose` routes by
  `JG.active`, and no frames are sent during Jenga.

## Design

### New frame settings (pure, `ui/split-layout.js`)

```js
// #155: the other player's frames: up to 640 px wide, every 300 ms (≈ 3.3 a second), JPEG quality that
// follows the size of the last frame so one frame stays near `budget` bytes
export const FRAME = Object.freeze({ w: 640, ms: 300, tailMs: 2000, q: 0.6, qMin: 0.4, qMax: 0.75, qStep: 0.05, budget: 18000 });

// the quality for the next frame after one of `bytes`: down a step above the budget, up a step below 60 %
export function nextFrameQuality(q, bytes) {
  if (bytes > FRAME.budget) return Math.max(FRAME.qMin, Math.round((q - FRAME.qStep) * 100) / 100);
  if (bytes < FRAME.budget * 0.6) return Math.min(FRAME.qMax, Math.round((q + FRAME.qStep) * 100) / 100);
  return q;
}
```

- **Size:** `w: 640` (top of the decided range). A 1920×1080 desktop half becomes 640×720 (was 320×360),
  a phone half 640×693. On the receiver that is 1.5× scaling on a desktop half instead of 3×, and about
  native on a phone half.
- **Rate:** `ms: 300` → about 3.3 frames a second (the next render adds up to one frame time), inside
  the decided 3–4.
- **Quality:** starts at 0.6 (today's), then adapts per frame between 0.4 and 0.75 with a hysteresis
  band (lower above 18 000 bytes, higher below 10 800 bytes). A busy collapse with dust and shards gets a
  lower quality instead of a dropped frame; a calm scene gets a sharper one.
- **`FRAME_MAX` stays 48 000**: the budget is well below it (a frame twice the budget still passes),
  and a device without #155 accepts the new frames (`isJpegFrame` checks only size and magic). No
  protocol change, no version issue.

### Expected data

| | per frame | frames/s | per direction | per 2-minute turn |
|---|---|---|---|---|
| Today (320 px, q 0.6) | ~5.5 KB | 1.5–2 | ~10 KB/s | ~1.2 MB |
| #155 (640 px, adaptive q) | ~12–18 KB (budget 18 KB) | ~3.3 | **~40–60 KB/s** (≈ 0.3–0.5 Mbit/s) | ~5–7 MB |

The per-frame estimate scales today's 5.5 KB by the 4× pixel count with the usual sub-linear JPEG
growth for smooth 3D scenes (×2.5–3.5); the adaptive quality caps the typical frame near the budget.
Both players play at the same time online, so each device sends and receives this at once. Frames
stop `tailMs` after my turn, so a board or a lobby costs nothing. The live check **measures** the real
numbers (frame bytes, frames per second, encode time) and the PR reports them.

### Sender changes (`index.html`)

- `FRAME_MS`, `FRAME_W`, `FRAME_TAIL_MS` go; `updateOnline`, `sendFrame`, `onlineTurnDone` use
  `FRAME.ms`, `FRAME.w`, `FRAME.tailMs`.
- `DUEL.frameQ` (starts at `FRAME.q` in `startOnlineDuel`) is the quality of the next frame;
  `sendFrame` encodes with it, then `DUEL.frameQ = nextFrameQuality(DUEL.frameQ, buf.byteLength)`.
- Dev counters (for the measurement, always kept, cheap): `DUEL.frameStats = { tx, txBytes, encMs, rx,
  rxBytes }`: sent frames, sent bytes, summed `toDataURL` time, received frames and bytes. Read with
  the existing `?dev=1` hook `__bsDuel.state().frameStats`.
- The receiver (`onFrame`) only counts; showing the frame is unchanged.

### Encode cost

`toDataURL` runs on the main thread. 640×720 is 4× today's pixels at 1.7× the rate, so ~7× the encode
work per second. The live check measures `encMs / tx`; the gate is **≤ 15 ms per frame** median on the
test machine. Above it, `FRAME.w` goes to 560, then 480 (the decided range's floor), and the tests'
pinned values follow.

## Docs text

- README Contest row and the identical `append` line in "Docs text" of
  `docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md` (after #153's edit):
  `(about 2 frames a second)` → `(about 3 frames a second)`. Both in the same commit
  (`docs_Phase4_ReadmeRowSectionAndChangelogFromSpec`).
- The #122 spec's "Opponent half" paragraph (max 320 px, 500 ms, ~40 KB/s) gets one line:
  `Since #155: up to 640 px, every 300 ms, adaptive JPEG quality 0.4–0.75 near 18 KB a frame (spec 2026-12-04-issue-155).`
- Privacy notice: unchanged ("small pictures of your screen" still holds; see A5).
- CHANGELOG `[Unreleased]` → `### Changed`:
  `- Online contest: the other player's half is sharper and smoother: their frames are twice as wide (up to 640 px) and come about 3 times a second, the picture quality adapts so the data stays small (#155)`

## Testing

- `test/split-layout.test.mjs`: `FRAME` within the decided range (480 ≤ w ≤ 640, 3 ≤ 1000/ms ≤ 4),
  `budget * 2 ≤ FRAME_MAX`, `qMin < q < qMax`; `nextFrameQuality` steps down above the budget, up below
  60 %, stays in the band, never leaves `[qMin, qMax]`, and has no float drift (0.6 − 0.05 = 0.55).
- `test/duel.test.mjs`: the frame tests read `FRAME.ms`, `FRAME.w`, `DUEL.frameQ` and
  `nextFrameQuality` instead of the old constants and the fixed 0.6 (a requirement change).
- Live check (plan Task 3): two contexts against the real relay, measuring bytes, rate and encode
  time; screenshots of the other half before/after for the visual gate.

## Out of scope

- Pose streaming / rendering the other player's scene locally.
- `toBlob`, `OffscreenCanvas` / a worker encoder, WebP or video (`MediaStream` over WebRTC).
- Changing `net/netlink.js` (verbatim) or `FRAME_MAX`.
- A data-saver setting.

## Assumptions

- **A1 [med]** 640 px and 300 ms (≈ 3.3/s), not 480 px / 250 ms. Sharpness was the complaint; 640 px halves
  the scaling on a desktop half. Rejected: 480 px at 4/s (still 2× scaling on a 960 px half), 640 px at
  4/s (+20 % data for little gain). Evidence: screenshot entry-03; `index.html:829` (DPR ≤ 2), `:4277`.
- **A2 [med]** Adaptive quality with a per-frame budget of 18 KB instead of a fixed quality. Keeps the data
  near ~60 KB/s in busy scenes and avoids frames over `FRAME_MAX` being dropped. Rejected: fixed q 0.6 (a
  dusty collapse could reach 30–40 KB/frame), fixed q 0.5 (calm scenes blurrier than needed).
- **A3 [low]** The estimate of ~12–18 KB per 640 px frame at q ≈ 0.6 (≈ 40–60 KB/s). Extrapolated from the
  issue's 5.5 KB per 320 px frame, not measured yet; the live check measures and the PR reports it. If the
  median is above the budget at `qMin`, `FRAME.w` drops to 560.
- **A4 [low]** `toDataURL` at 640×720 stays under ~15 ms per frame on a mid-range phone. Only the desktop
  test machine is measured here; a real-phone check on mobile data is a manual follow-up for the tester.
- **A5 [med]** The privacy notice needs no change: it already says small pictures of the screen go only to
  the other player; size and rate are not part of it. Evidence: `index.html:664`, `privacy.online`.
- **A6 [high]** `FRAME_MAX` stays 48 000 bytes, so old and new builds still accept each other's frames.
  Evidence: `net/netcodec.js:12`, `isJpegFrame`.
- **A7 [high]** The constants move from `index.html` into `ui/split-layout.js` next to `frameSize` and
  `frameDue`, so node tests can pin them. Rejected: `net/netcodec.js` (it is the wire format, not the
  sender's pacing).
