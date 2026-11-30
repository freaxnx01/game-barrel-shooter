// Pure layout module for the tyre wall target: car tyres lying flat in stacks, two rows of six
// stacks tyre against tyre, like the barrier along a race track. The colour alternates blue and
// yellow up each stack, and every neighbouring stack starts with the other colour (a checkerboard
// seen from the front and from above). No THREE, no DOM.
// Tyres: { x, y, z, row, stack, level, color } in base units, the ground at y = 0;
// index.html scales by TSCALE 2. Body shape: an upright cylinder of radius and width.
// treadLugs() describes the coarse tread for the mesh: two staggered rows of blocks.

export const TYRE = {
  radius: 0.32,       // outer radius, tread included
  width: 0.2,
  rimRadius: 0.19,    // open centre
  stacks: 6,
  rows: 2,
  levels: 6,
  gap: 0.004,         // between neighbouring stacks, so woken bodies don't push apart
  mass: 3,
  zFront: -5.4,
  lugsPerRow: 14,
  lugDepth: 0.03,
  lugHeight: 0.085,   // each lug covers a bit under half the width
  lugArc: 0.7,        // share of its angular slot a lug fills
};

export function tyreColor(row, stack, level) {
  return (row + stack + level) % 2 === 0 ? 'blue' : 'yellow';
}

export function tyreWallLayout() {
  const { radius, width, stacks, rows, levels, gap, zFront } = TYRE;
  const pitch = 2 * radius + gap;
  const out = [];
  for (let row = 0; row < rows; row++) {
    for (let stack = 0; stack < stacks; stack++) {
      for (let level = 0; level < levels; level++) {
        out.push({
          x: (stack - (stacks - 1) / 2) * pitch,
          y: width / 2 + level * width,
          z: zFront - row * pitch,
          row, stack, level,
          color: tyreColor(row, stack, level),
        });
      }
    }
  }
  return out;
}

// Coarse tread: two rows of lugs, the lower one shifted half a slot. Each lug is a block whose
// centre sits at radius r (its outer face on TYRE.radius), at height y, yawed to `angle`.
export function treadLugs() {
  const { radius, width, lugsPerRow, lugDepth, lugHeight, lugArc } = TYRE;
  const slot = (2 * Math.PI) / lugsPerRow;
  const r = radius - lugDepth / 2;
  const length = 2 * r * Math.sin((slot * lugArc) / 2);
  const out = [];
  for (const [y, shift] of [[width / 4, 0], [-width / 4, slot / 2]]) {
    for (let i = 0; i < lugsPerRow; i++) {
      out.push({ angle: i * slot + shift, r, y: Math.sign(y) * Math.min(Math.abs(y), width / 2 - lugHeight / 2), depth: lugDepth, height: lugHeight, length });
    }
  }
  return out;
}
