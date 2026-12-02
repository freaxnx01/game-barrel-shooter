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
