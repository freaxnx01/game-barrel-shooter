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
// ---- Golden Gate -------------------------------------------------------------
export const GOLDEN_GATE = {
  towerX: 3.25, legZ: 0.9, legHalf: 0.25, legHeight: 1.0, beamHeight: 0.3, storeys: 4,
  segments: 10, deckLength: 1.3, deckThickness: 0.3, deckHalfDepth: 0.6,   // the deck is a stiffening truss
  pierHalf: 0.15, pierHeight: 1.4,
  anchorX: 7.0, anchorHalf: 0.25, anchorHeight: 1.2,   // high enough that the side-span hangers over the truss deck keep some length
  mass: { leg: 20, beam: 20, deck: 30, pier: 40 },          // world kg, light steel
  // a hanger snaps above snapForce (N): a segment hanging on its hangers loads each with about 150 N
  // (harness peak 142 N), a cannonball that tears a segment loose peaks at 900-1340 N; the spring spreads
  // a catch over a few substeps
  hanger: { snapForce: 800, frequency: 4, damping: 0.5 },
  cable: { dip: 2.9, stretch: 0.15, mainPieces: 12, sidePieces: 4 },   // main span sags by dip; a span stretched (or slackened) by more snaps
};

export function storeyPitch() { return GOLDEN_GATE.legHeight + GOLDEN_GATE.beamHeight; }
export function saddleY() { return GOLDEN_GATE.storeys * storeyPitch(); }

export function goldenGateLayout() {
  const G = GOLDEN_GATE, boxes = [], emit = emitter(boxes);
  for (const tower of [0, 1]) {
    const tx = (tower * 2 - 1) * G.towerX;
    for (let storey = 0; storey < G.storeys; storey++) {
      const base = storey * storeyPitch();
      for (const s of [-1, 1]) emit('leg', G.legHalf, G.legHeight / 2, G.legHalf, tx, base + G.legHeight / 2, s * G.legZ, { tower, storey, mass: G.mass.leg });
      emit('beam', G.legHalf, G.beamHeight / 2, G.legZ + G.legHalf, tx, base + G.legHeight + G.beamHeight / 2, 0, { tower, storey, mass: G.mass.beam });
    }
  }
  const n = G.segments, L = G.deckLength;
  for (let k = 0; k <= n; k++) emit('pier', G.pierHalf, G.pierHeight / 2, G.deckHalfDepth, (k - n / 2) * L, G.pierHeight / 2, 0, { mass: G.mass.pier });
  for (let k = 0; k < n; k++) emit('deck', L / 2 - CLR, G.deckThickness / 2, G.deckHalfDepth, (k - n / 2 + 0.5) * L, G.pierHeight + G.deckThickness / 2, 0, { segment: k, mass: G.mass.deck });
  return boxes;
}

// static concrete blocks the cables end on
export function goldenGateAnchors() {
  const G = GOLDEN_GATE;
  return [-1, 1].map(s => ({ part: 'anchor', hx: G.anchorHalf, hy: G.anchorHeight / 2, hz: G.legZ + G.legHalf, x: s * G.anchorX, y: G.anchorHeight / 2, z: 0, ry: 0 }));
}

export function saddlePoint(tower, side) {
  return { x: (tower * 2 - 1) * GOLDEN_GATE.towerX, y: saddleY(), z: side * GOLDEN_GATE.legZ };
}
export function anchorPoint(tower, side) {
  return { x: (tower * 2 - 1) * GOLDEN_GATE.anchorX, y: GOLDEN_GATE.anchorHeight, z: side * GOLDEN_GATE.legZ };
}

// two rope hangers per deck segment, vertical from its top edges up to the cable point above, taut but
// unloaded while the deck sits on its piers. The cable is drawn only; in the physics the static anchor of
// the nearer side (index tower) holds the rope at that point, and the span rules drop it.
export function hangerSpecs(boxes = goldenGateLayout()) {
  const out = [];
  boxes.forEach((b, deck) => {
    if (b.part !== 'deck') return;
    const tower = b.x < 0 ? 0 : 1, span = spanOf(b.x);
    for (const side of [-1, 1]) {
      const [a, e] = spanEnds(span, side);
      const from = { x: b.x, y: b.y + b.hy, z: side * b.hz }, to = cableYAt(a, e, b.x, span === 1 ? GOLDEN_GATE.cable.dip : 0);
      out.push({ deck, segment: b.segment, side, tower, span, from, to, length: Math.hypot(to.x - from.x, to.y - from.y, to.z - from.z) });
    }
  });
  return out;
}

// cable spans: 0 left side span, 1 main span, 2 right side span
export function spanOf(x) {
  return x < -GOLDEN_GATE.towerX ? 0 : x <= GOLDEN_GATE.towerX ? 1 : 2;
}
export function spanEnds(span, side) {
  if (span === 0) return [anchorPoint(0, side), saddlePoint(0, side)];
  if (span === 1) return [saddlePoint(0, side), saddlePoint(1, side)];
  return [saddlePoint(1, side), anchorPoint(1, side)];
}
// point at parameter t of the cable from a to b with a parabolic dip (0 for a straight span)
export function cablePoint(a, b, t, dip) {
  return { x: a.x + (b.x - a.x) * t, y: a.y + (b.y - a.y) * t - 4 * dip * t * (1 - t), z: a.z + (b.z - a.z) * t };
}
// the cable point straight above x (clamped to the span)
export function cableYAt(a, b, x, dip) {
  const t = Math.min(1, Math.max(0, (x - a.x) / (b.x - a.x)));
  return cablePoint(a, b, t, dip);
}
export function hangerSnaps(force) { return force > GOLDEN_GATE.hanger.snapForce; }
// a span snaps when its ends move apart by more than stretch, and goes slack (dropping its hangers the
// same way) when they come closer by more than that
export function cableSnapped(length, rest) { return Math.abs(length / rest - 1) > GOLDEN_GATE.cable.stretch; }
