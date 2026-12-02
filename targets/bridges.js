// Pure layout module for the bridge targets (#116): a stone Tower Bridge and a red Golden Gate, both
// running along x in front of the camera. No THREE, no DOM. Boxes { part, hx, hy, hz, x, y, z, ry, … }
// in base units, ground at y = 0, centred on x = z = 0; index.html scales by TSCALE 2 and shifts z by
// -6. Touching faces keep CLR apart (#9). Spec: docs/superpowers/specs/2026-12-02-issue-116-bridges-design.md

const CLR = 0.001;

// both bridge modes count "Pieces down" and (Golden Gate) run the bridge rules each frame
export function isBridgeMode(mode) {
  return mode === 'towerbridge' || mode === 'goldengate';
}

function emitter(boxes) {
  return (part, hx, hy, hz, x, y, z, extra = {}) => boxes.push({ part, hx, hy, hz, x, y, z, ry: 0, ...extra });
}

// ---- Tower Bridge ------------------------------------------------------------
export const TOWER_BRIDGE = {
  towerX: 2.2, half: 0.6,          // tower centres ±towerX, footprint 1.2 × 1.2
  course: 0.5, deckCourse: 0.3,    // shaft course (two blocks, alternating bond); road-level course (leaf + outer block)
  walkwayHeight: 0.7, walkwayZ: 0.45, walkwayHalfDepth: 0.15,
  capHalf: 0.7, capHeight: 0.2,
  turret: { half: 0.15, height: 0.6, spike: 0.45, offset: 0.5 },   // spikes are mesh-only
  roof: { half: 0.3, height: 0.6, spike: 0.7 },
  sidePierX: 3.0, sidePierHalf: 0.15,
  sideDeckEnd: 4.6, abutmentX: 4.6, abutmentHalf: 0.4,
};

export function towerBridgeLayout() {
  const T = TOWER_BRIDGE, boxes = [], emit = emitter(boxes);
  const c = T.course, d = T.deckCourse, h = T.half;
  const deckY = 2 * c, walkY = 5 * c + d, capY = walkY + T.walkwayHeight, topY = capY + T.capHeight;
  const courseBottoms = [0, c, deckY + d, deckY + d + c, deckY + d + 2 * c];   // c0 c1 c3 c4 c5
  for (const sgn of [-1, 1]) {
    const tx = sgn * T.towerX;
    courseBottoms.forEach((y0, i) => {
      for (const s of [-1, 1]) {
        if (i % 2 === 0) emit('shaft', h, c / 2, h / 2 - CLR, tx, y0 + c / 2, s * h / 2);          // two blocks along x
        else emit('shaft', h / 2 - CLR, c / 2, h, tx + s * h / 2, y0 + c / 2, 0);                  // two blocks along z
      }
    });
    // road level: the leaf reaches from the centre into the tower, the outer block fills the footprint
    emit('leaf', T.towerX / 2 - CLR, d / 2, h, sgn * T.towerX / 2, deckY + d / 2, 0);
    emit('shaft', h / 2 - CLR, d / 2, h, tx + sgn * h / 2, deckY + d / 2, 0);
    // walkway level: the middle block between the two walkways, then the cap, turrets and roof
    emit('shaft', h, T.walkwayHeight / 2, T.walkwayZ - T.walkwayHalfDepth - CLR, tx, walkY + T.walkwayHeight / 2, 0);
    emit('cap', T.capHalf, T.capHeight / 2, T.capHalf, tx, capY + T.capHeight / 2, 0);
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const t = T.turret;
      emit('turret', t.half, t.height / 2, t.half, tx + sx * t.offset, topY + t.height / 2, sz * t.offset, { spike: t.spike });
    }
    emit('roof', T.roof.half, T.roof.height / 2, T.roof.half, tx, topY + T.roof.height / 2, 0, { spike: T.roof.spike });
    // side span: pier just outside the tower, abutment, deck on both
    emit('pier', T.sidePierHalf, deckY / 2, h, sgn * T.sidePierX, deckY / 2, 0);
    emit('abutment', T.abutmentHalf, deckY / 2, h, sgn * T.abutmentX, deckY / 2, 0);
    const x0 = T.towerX + h + CLR, x1 = T.sideDeckEnd;
    emit('sidedeck', (x1 - x0) / 2, d / 2, h, sgn * (x0 + x1) / 2, deckY + d / 2, 0);
  }
  for (const s of [-1, 1]) emit('walkway', T.towerX + h, T.walkwayHeight / 2, T.walkwayHalfDepth, 0, walkY + T.walkwayHeight / 2, s * T.walkwayZ);
  return boxes;
}