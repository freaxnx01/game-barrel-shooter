// Pure layout module for the vases target (#127): a 4-3-2-1 pyramid of large porcelain vases
// with a wooden board between the rows (round shoulders cannot carry a vase, a board can).
// Base units, the ground at y = 0, every centre at z = zC; index.html scales by TSCALE 2.
// A vase body is the convex hull of 12-segment rings at every profile station, its origin the
// vase centre (the lathe in index.html is translated by -height/2 to match).
// Spec: docs/superpowers/specs/2026-12-03-issue-127-vases-design.md

export const VASE = {
  height: 0.5,                      // 1.0 m in the world
  // [radius, height above the foot]: foot, foot flare, belly, shoulder, neck, lip
  profile: [[0.08, 0], [0.11, 0.04], [0.15, 0.20], [0.13, 0.34], [0.065, 0.42], [0.08, 0.50]],
  segments: 12,                     // hull ring resolution; the lathe uses 24
  wall: 0.015,                      // shell thickness (shards, Part 2)
  mass: 2.0,
  pitch: 0.36,                      // vase centre to centre in a row (belly 0.30 + gap 0.06)
  rows: [4, 3, 2, 1],               // bottom up
  zC: -6,
  looks: ['ming', 'turquoise', 'terracotta'],
};
export const BOARD = { thickness: 0.03, depth: 0.4, margin: 0.08, mass: 1.5 };

export function lipRadius() { return VASE.profile[VASE.profile.length - 1][0]; }
export function maxRadius() { return Math.max(...VASE.profile.map(([r]) => r)); }
// bottom of row r: every row below it plus its board
export function rowBottom(r) { return r * (VASE.height + BOARD.thickness); }

export function vaseLayout() {
  const out = [];
  VASE.rows.forEach((n, row) => {
    for (let i = 0; i < n; i++) {
      out.push({ index: out.length, row, x: (i - (n - 1) / 2) * VASE.pitch, y: rowBottom(row) + VASE.height / 2, z: VASE.zC, look: VASE.looks[out.length % VASE.looks.length] });
    }
  });
  return out;
}

// board r (1..3) lies under row r on the lips of row r-1; long enough for every lip below and
// every foot above, plus a margin each side
export function boardLayout() {
  return VASE.rows.slice(1).map((n, i) => {
    const nBelow = VASE.rows[i];
    const length = (nBelow - 1) * VASE.pitch + 2 * lipRadius() + 2 * BOARD.margin;
    return { index: i, x: 0, y: rowBottom(i + 1) - BOARD.thickness / 2, z: VASE.zC, hx: length / 2, hy: BOARD.thickness / 2, hz: BOARD.depth / 2, ry: 0 };
  });
}

export function vaseHullPoints() {
  const out = [];
  for (const [r, y] of VASE.profile) {
    for (let j = 0; j < VASE.segments; j++) {
      const a = (2 * Math.PI * j) / VASE.segments;
      out.push(r * Math.cos(a), y - VASE.height / 2, r * Math.sin(a));
    }
  }
  return out;
}

export function vaseHalfExtents() { return [maxRadius(), VASE.height / 2, maxRadius()]; }
