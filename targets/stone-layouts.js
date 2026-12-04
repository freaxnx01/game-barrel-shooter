// Stone objects from loose dry-stone blocks (#162 Fortress, #163 Pyramid). Each layout returns
// { hx, hy, hz, x, y, z, ry, mass } boxes in base units, z including the object's zC; index.html scales
// them by TSCALE (addBlock) and applies MASONRY_MASS_SCALE to mass. Pure: no THREE, no DOM.
// Spec: docs/superpowers/specs/2026-12-04-issue-162-fortress-looser-design.md

// 80 % of the pre-#162 size (F 3) with slim towers: pieces fall instead of holding each other in
export const FORTRESS = Object.freeze({ F: 2.4, courses: 4, towerHalf: 1.0, towerMass: 50 });

export function fortressLayout({ F = FORTRESS.F, towerHalf = FORTRESS.towerHalf, towerMass = FORTRESS.towerMass } = {}) {
  const zC = -8, S = 2.2 * F, courses = FORTRESS.courses;
  const BL = 1.1 * F, BH = 0.5 * F, BD = 0.42 * F;
  const xs = [-1.65 * F, -0.55 * F, 0.55 * F, 1.65 * F];
  // nothing may overlap (#9): the gate lintel spans the whole course, side-wall bricks fit between the
  // front and back walls, the corner towers stand clear of the wall ends
  const sideBL = (2 * S - BD - 0.004) / 4;
  const lintelHalf = 2 * BL;
  const boxes = [];
  const emit = (hx, hy, hz, mass, x, y, z, ry = 0) => boxes.push({ hx, hy, hz, x, y, z, ry, mass });
  for (let c = 0; c < courses; c++) {
    const y = BH / 2 + c * (BH + 0.02);
    for (let j = 0; j < 4; j++) {   // front wall (+z) with the gate opening under the lintel
      if ((j === 1 || j === 2) && c < 3) continue;
      if (c === 2) continue;        // the lintel replaces course 2
      emit(BL / 2, BH / 2, BD / 2, 60, xs[j], y, zC + S);
    }
    if (c === 2) emit(lintelHalf, BH / 2, BD / 2, 90, 0, y, zC + S);
    for (let j = 0; j < 4; j++) {   // back, left, right walls
      const sideZ = (j - 1.5) * sideBL;
      emit(BL / 2, BH / 2, BD / 2, 60, xs[j], y, zC - S);
      emit(sideBL / 2, BH / 2, BD / 2, 60, -S, y, zC + sideZ, Math.PI / 2);
      emit(sideBL / 2, BH / 2, BD / 2, 60, S, y, zC + sideZ, Math.PI / 2);
    }
  }
  const topY = courses * (BH + 0.02) + 0.45 + 0.02;   // battlements: cubes on the wall tops, every other brick
  for (const p of [-1.65 * F, 0.55 * F]) {
    emit(0.45, 0.45, 0.45, 12, p, topY, zC + S);
    emit(0.45, 0.45, 0.45, 12, p, topY, zC - S);
    emit(0.45, 0.45, 0.45, 12, -S, topY, zC + p);
    emit(0.45, 0.45, 0.45, 12, S, topY, zC + p);
  }
  const T = S + BD / 2 + towerHalf + 0.002;           // corner towers: 4 blocks and a turned cap
  for (const [tx, tz] of [[-T, -T], [T, -T], [-T, T], [T, T]]) {
    for (let k = 0; k < 4; k++) emit(towerHalf, 1.08, towerHalf, towerMass, tx, 1.08 + k * (2.16 + 0.02), zC + tz);
    emit(0.78, 0.78, 0.78, 30, tx, 4 * (2.16 + 0.02) + 0.78 + 0.03, zC + tz, Math.PI / 4);
  }
  return boxes;
}

// 6 levels of 2.2 m cubes (TSCALE 2) instead of 8: half the blocks, so a hit takes a larger share (#163).
// A single ring would rest half on the ring below and half over the hollow; a second, inner ring gives
// every block full support (#9).
export const PYRAMID = Object.freeze({ levels: 6, b: 1.1, gap: 0.02, rings: 2, mass: 45 });

export function pyramidLayout({ levels = PYRAMID.levels } = {}) {
  const { b, gap, rings, mass } = PYRAMID, zC = -6;
  const boxes = [];
  for (let i = 0; i < levels; i++) {
    const n = levels - i;              // blocks per side, shrinks each step
    const y = b / 2 + i * (b + gap);
    const half = (n - 1) / 2;
    for (let a = 0; a < n; a++) {
      for (let c = 0; c < n; c++) {
        const edge = Math.min(a, c, n - 1 - a, n - 1 - c) < rings;
        if (n > 1 && !edge) continue;  // hollow rings, a solid single cube on top
        boxes.push({ hx: b / 2, hy: b / 2, hz: b / 2, x: (a - half) * (b + gap), y, z: zC + (c - half) * (b + gap), ry: 0, mass });
      }
    }
  }
  return boxes;
}
