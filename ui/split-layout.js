// Split screen (#122): the window part a duel half covers, and aim coordinates inside it. Pure.
// Landscape (width >= height): 'left' / 'right' halves; portrait: 'left' = top half, 'right' = bottom half.
export function fullRect(width, height) {
  return { x: 0, y: 0, w: width, h: height };
}

export function halfRect(width, height, side) {
  if (side !== 'left' && side !== 'right') throw new Error('split: unknown side ' + side);
  const first = side === 'left';
  if (height > width) {
    const top = Math.floor(height / 2);
    return first ? { x: 0, y: 0, w: width, h: top } : { x: 0, y: top, w: width, h: height - top };
  }
  const left = Math.floor(width / 2);
  return first ? { x: 0, y: 0, w: left, h: height } : { x: left, y: 0, w: width - left, h: height };
}

export function toNdc(clientX, clientY, rect) {
  return { x: ((clientX - rect.x) / rect.w) * 2 - 1, y: -((clientY - rect.y) / rect.h) * 2 + 1 };
}

export function frameSize(width, height, maxWidth) {
  const s = Math.min(1, maxWidth / width);
  return { w: Math.max(1, Math.round(width * s)), h: Math.max(1, Math.round(height * s)) };
}

export function frameDue(now, lastAt, intervalMs) {
  return now - lastAt >= intervalMs;
}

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
