// Pure layout module for the crate wall object (#169): six columns of six wooden crates, one
// crate deep, stacked crate on crate; the columns stand a hair apart so woken neighbours do not
// push each other. Base units, the ground at y = 0, every centre at z = zC; index.html scales by
// TSCALE 2 (a crate is a 0.8 m cube in the world). No THREE, no DOM.
// Spec: docs/superpowers/specs/2026-12-05-issue-169-crate-wall-design.md

export const CRATE = {
  edge: 0.4,          // cube edge, 0.8 m in the world
  gap: 0.004,         // between neighbouring columns (the tyre stacks' gap)
  cols: 6,
  rows: 6,
  mass: 1.5,          // light, so a ball pushes a crate out of its column
  zC: -6,
  looks: ['pine', 'honey', 'weathered'],
};

export function cratePitch() { return CRATE.edge + CRATE.gap; }

export function crateWallSize() {
  const { edge, gap, cols, rows } = CRATE;
  return { width: cols * edge + (cols - 1) * gap, height: rows * edge, depth: edge };
}

// index = row * cols + col, bottom row first; look (col + 2 row) % 3 so no two touching crates
// share a tint; brace 0 = rising to the right, 1 = falling, a checkerboard
export function crateWallLayout() {
  const { edge, cols, rows, zC, looks } = CRATE;
  const h = edge / 2, out = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      out.push({
        index: out.length, col, row,
        x: (col - (cols - 1) / 2) * cratePitch(), y: h + row * edge, z: zC,
        hx: h, hy: h, hz: h, ry: 0,
        look: looks[(col + 2 * row) % looks.length],
        brace: (col + row) % 2,
      });
    }
  }
  return out;
}
