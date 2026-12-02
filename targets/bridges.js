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
  towerX: 2.2, half: 0.45,         // tower centres ±towerX, slim footprint 0.9 × 0.9
  leafReach: 0.2,                  // the leaf ends this far past the tower centre: a longer tail under the slim tower
  course: 0.5, deckCourse: 0.3,    // shaft courses c0, c1 under the road (two blocks, alternating bond); road-level course (leaf + outer block)
  upperCourse: 0.8, upperCourses: 4,   // tall shaft courses between the road and the walkway (c3..c6)
  walkwayHeight: 0.5, walkwayZ: 0.3, walkwayHalfDepth: 0.12,
  capHalf: 0.55, capHeight: 0.2,
  turret: { half: 0.12, height: 0.9, spike: 0.6, offset: 0.33 },   // spikes are mesh-only
  roof: { half: 0.18, height: 0.6, spike: 1.0 },
  sidePierX: 2.85, sidePierHalf: 0.15,
  sideDeckEnd: 4.6, abutmentX: 4.6, abutmentHalf: 0.4,
};

// centre height (base) of upper shaft course k (0 = right above the road, upperCourses − 1 = under the walkway)
export function towerUpperCourseY(k) {
  const T = TOWER_BRIDGE;
  return 2 * T.course + T.deckCourse + (k + 0.5) * T.upperCourse;
}

export function towerBridgeLayout() {
  const T = TOWER_BRIDGE, boxes = [], emit = emitter(boxes);
  const c = T.course, d = T.deckCourse, h = T.half, u = T.upperCourse;
  const deckY = 2 * c, walkY = deckY + d + T.upperCourses * u, capY = walkY + T.walkwayHeight, topY = capY + T.capHeight;
  const courses = [[0, c], [c, c]];                                       // c0 c1, then c3.. above the road
  for (let k = 0; k < T.upperCourses; k++) courses.push([deckY + d + k * u, u]);
  for (const sgn of [-1, 1]) {
    const tx = sgn * T.towerX;
    courses.forEach(([y0, ch], i) => {
      for (const s of [-1, 1]) {
        // c0 and c1 alternate the bond; the tall courses above the road are all split front/back, so a frontal
        // hit shoves the whole course and the slim tower topples (with alternating bonds it popped one block)
        if (i % 2 === 0 || i >= 2) emit('shaft', h, ch / 2, h / 2 - CLR, tx, y0 + ch / 2, s * h / 2);          // two blocks along x
        else emit('shaft', h / 2 - CLR, ch / 2, h, tx + s * h / 2, y0 + ch / 2, 0);                  // two blocks along z
      }
    });
    // road level: the leaf reaches from the centre into the tower, the outer block fills the footprint
    const leafEnd = T.towerX + T.leafReach, outer = (h - T.leafReach) / 2;
    emit('leaf', leafEnd / 2 - CLR, d / 2, h, sgn * leafEnd / 2, deckY + d / 2, 0);
    emit('shaft', outer - CLR, d / 2, h, sgn * (leafEnd + outer), deckY + d / 2, 0);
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