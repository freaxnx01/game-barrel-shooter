import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  TOWER_BRIDGE, towerBridgeLayout, isBridgeMode,
  GOLDEN_GATE, saddleY, goldenGateLayout, goldenGateAnchors, saddlePoint, anchorPoint, hangerSpecs,
  spanOf, spanEnds, cablePoint, cableYAt, hangerSnaps, cableSnapped,
} from '../targets/bridges.js';
import { overlappingPairs, unsupported } from './layout-geometry.mjs';
import { massFor } from '../targets/apk-layouts.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const count = (boxes, part) => boxes.filter(b => b.part === part).length;
const top = (b) => b.y + b.hy, bottom = (b) => b.y - b.hy;

test('towerBridge_50BoxesByPart', () => {
  const b = towerBridgeLayout();
  assert.equal(b.length, 50);
  assert.deepEqual(['shaft', 'leaf', 'walkway', 'cap', 'turret', 'roof', 'pier', 'sidedeck', 'abutment'].map(p => count(b, p)), [28, 2, 2, 2, 8, 2, 2, 2, 2]);
});
// user feedback on the first build (footprint 1.2, stone top 4.3, walkway 1.5 above the road): the towers
// should be about 1.5x taller and slimmer, the walkway well above the bascules, like the real bridge
test('towerBridge_TowersTallAndSlim_WalkwayWellAboveTheRoad', () => {
  const b = towerBridgeLayout(), T = TOWER_BRIDGE;
  const stoneTop = Math.max(...b.filter(o => o.part === 'turret').map(top));
  assert.ok(stoneTop >= 1.4 * 4.3, `tower top ${stoneTop}`);
  assert.ok(2 * T.half <= 1.0, `footprint ${2 * T.half}`);
  assert.ok(stoneTop / (2 * T.half) >= 6, `height/width ${(stoneTop / (2 * T.half)).toFixed(2)}`);
  const road = top(b.find(o => o.part === 'leaf')), walk = bottom(b.find(o => o.part === 'walkway'));
  close(road, 1.3);                                         // the deck keeps its height
  assert.ok(walk - road >= 3.0, `walkway ${(walk - road).toFixed(2)} above the road`);
  assert.ok(walk / stoneTop > 0.6 && walk / stoneTop < 0.8, 'walkway at about two thirds of the tower');
});
test('towerBridge_UpperCoursesSplitFrontAndBack', () => {
  const road = 2 * TOWER_BRIDGE.course + TOWER_BRIDGE.deckCourse;
  const upper = towerBridgeLayout().filter(o => o.part === 'shaft' && bottom(o) >= road - 1e-9 && top(o) <= road + TOWER_BRIDGE.upperCourses * TOWER_BRIDGE.upperCourse + 1e-9);
  assert.equal(upper.length, 4 * TOWER_BRIDGE.upperCourses);
  for (const o of upper) { close(o.hx, TOWER_BRIDGE.half); assert.ok(o.hz < o.hx); }   // full width along x, half depth along z
});
test('towerBridge_WalkwaysInsideTheTowerFootprint', () => {
  for (const w of towerBridgeLayout().filter(o => o.part === 'walkway')) assert.ok(Math.abs(w.z) + w.hz <= TOWER_BRIDGE.half + 1e-9, `walkway z ${w.z} ± ${w.hz}`);
});
test('towerBridge_NoOverlaps_EverythingSupported', () => {
  const b = towerBridgeLayout();
  assert.deepEqual(overlappingPairs(b), []);
  assert.deepEqual(unsupported(b), []);
});
const mirrored = (boxes) => boxes.every(a => boxes.some(o => o.part === a.part && Math.abs(o.x + a.x) < 1e-9 && Math.abs(o.y - a.y) < 1e-9 && Math.abs(o.z - a.z) < 1e-9 && Math.abs(o.hx - a.hx) < 1e-9));
test('towerBridge_MirrorSymmetricInX', () => assert.ok(mirrored(towerBridgeLayout())));
test('towerBridge_LeavesMeetAtTheCentreAtRoadLevel', () => {
  const leaves = towerBridgeLayout().filter(b => b.part === 'leaf').sort((p, q) => p.x - q.x);
  close(leaves[0].x + leaves[0].hx, -0.001); close(leaves[1].x - leaves[1].hx, 0.001);
  for (const l of leaves) { close(bottom(l), 2 * TOWER_BRIDGE.course); close(l.hy * 2, TOWER_BRIDGE.deckCourse); }
});
test('towerBridge_LeafCounterweightHoldsIt', () => {
  // the leaf tips about the inner tower face; the tower load on its end (each box's x-share over the
  // leaf end, at that overlap's centroid) holds it. The mass scale cancels.
  const b = towerBridgeLayout(), T = TOWER_BRIDGE;
  const leaf = b.find(o => o.part === 'leaf' && o.x > 0);
  const edge = T.towerX - T.half, end = leaf.x + leaf.hx;   // leaf end rests on x ∈ [edge, end] (past the tower centre by leafReach)
  const tipping = massFor(leaf) * (edge - leaf.x);
  let holding = 0;
  for (const o of b) {
    if (o === leaf || bottom(o) < top(leaf) - 1e-9 || o.x - o.hx >= end || o.x + o.hx <= edge) continue;
    const lo = Math.max(o.x - o.hx, edge), hi = Math.min(o.x + o.hx, end);
    holding += massFor(o) * ((hi - lo) / (2 * o.hx)) * ((lo + hi) / 2 - edge);
  }
  assert.ok(holding / tipping > 1.2, `holding/tipping = ${(holding / tipping).toFixed(2)}`);
});
test('towerBridge_WalkwaysSpanBothTowersUnderTheCaps', () => {
  const b = towerBridgeLayout(), T = TOWER_BRIDGE, walks = b.filter(o => o.part === 'walkway');
  for (const w of walks) { close(w.hx, T.towerX + T.half); close(Math.abs(w.z), T.walkwayZ); assert.ok(bottom(w) > 2.5); }
  for (const c of b.filter(o => o.part === 'cap')) close(bottom(c), top(walks[0]));
});
test('towerBridge_SpikesOnlyOnTurretsAndRoof_SideDeckClearOfTheTower', () => {
  const b = towerBridgeLayout(), T = TOWER_BRIDGE;
  const capTop = top(b.find(o => o.part === 'cap'));
  for (const o of b) {
    if (o.part === 'turret' || o.part === 'roof') { close(bottom(o), capTop); assert.ok(o.spike > 0); } else assert.equal(o.spike, undefined);
  }
  const deck = b.find(o => o.part === 'sidedeck' && o.x > 0), ab = b.find(o => o.part === 'abutment' && o.x > 0);
  assert.ok(deck.x - deck.hx > T.towerX + T.half && deck.x + deck.hx > ab.x - ab.hx);   // past the tower face, onto the abutment
});
test('isBridgeMode_BothBridges_NotDomino', () => {
  assert.deepEqual(['towerbridge', 'goldengate', 'domino'].map(isBridgeMode), [true, true, false]);
});

// ---- Golden Gate ----
const gg = () => goldenGateLayout();
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);

test('goldenGate_45BoxesByPart_WithMasses', () => {
  const b = gg();
  assert.equal(b.length, 45);
  assert.deepEqual(['leg', 'beam', 'deck', 'pier'].map(p => count(b, p)), [16, 8, 10, 11]);
  for (const o of b) assert.equal(o.mass, GOLDEN_GATE.mass[o.part]);
  assert.equal(goldenGateAnchors().length, 2);
});
test('goldenGate_NoOverlaps_EverythingSupported_AnchorsIncluded', () => {
  const all = [...gg(), ...goldenGateAnchors()];
  assert.deepEqual(overlappingPairs(all), []);
  assert.deepEqual(unsupported(all), []);
});
test('goldenGate_MirrorSymmetricInX', () => assert.ok(mirrored(gg())));
test('goldenGate_DeckBetweenTheLegs_UnderTheSaddle_OnTwoPiers_LowBeamBelowIt', () => {
  const b = gg();
  const legs = b.filter(o => o.part === 'leg'), piers = b.filter(o => o.part === 'pier');
  for (const d of b.filter(o => o.part === 'deck')) {
    for (const l of legs) assert.ok(Math.abs(l.z) - l.hz >= d.hz, 'leg inside the deck width');
    assert.ok(top(d) < saddleY());
    assert.equal(piers.filter(p => Math.abs(p.x - d.x) < d.hx + p.hx && Math.abs(top(p) - bottom(d)) < 1e-9).length, 2, `deck ${d.segment}`);
  }
  assert.ok(top(b.find(o => o.part === 'beam' && o.storey === 0)) < bottom(b.find(o => o.part === 'deck')));
});
// Harness finding (Task 6): ropes from the deck to the saddle run diagonally, so a segment that leaves its
// piers swings toward the tower like a pendulum, and the ropes brace the tower so a leg shot cannot topple
// it. The hangers hang vertically from the cable point above the deck edge instead, like the real bridge;
// the cable carries them to its anchor (the static anchor body of the nearer side holds the rope).
// In-game finding (Task 7): from the raised game camera a cannonball glances off a thin road deck and only
// presses it onto its piers; the deck is a stiffening truss (like the real bridge), deep enough that a shot
// strikes its side and shoves the segment off its piers
test('goldenGate_DeckIsADeepTruss_ClearOfTheLowBeam_UnderTheCable', () => {
  const d = gg().find(o => o.part === 'deck');
  assert.ok(2 * d.hy >= 0.25, `deck depth ${2 * d.hy}`);
  assert.ok(cablePoint(...spanEnds(1, 1), 0.5, GOLDEN_GATE.cable.dip).y > top(d) + 0.5);
});
test('hangerSpecs_TwoPerSegment_VerticalUpToTheCableAbove_RestLengthIsTheDistance', () => {
  const b = gg(), hs = hangerSpecs(b), G = GOLDEN_GATE;
  assert.equal(hs.length, 20);
  for (const h of hs) {
    const d = b[h.deck];
    assert.equal(d.part, 'deck'); assert.equal(h.segment, d.segment); assert.equal(h.tower, d.x < 0 ? 0 : 1);
    close(h.from.y, top(d)); close(h.from.x, d.x); close(h.from.z, h.side * d.hz);
    assert.equal(h.span, spanOf(d.x));
    const [a, e] = spanEnds(h.span, h.side);
    assert.deepEqual(h.to, cableYAt(a, e, d.x, h.span === 1 ? G.cable.dip : 0));
    close(h.to.x, h.from.x); close(h.to.z, h.side * G.legZ);
    assert.ok(h.to.y > h.from.y + 0.5, `hanger at x ${d.x} only ${(h.to.y - h.from.y).toFixed(2)} long`);
    close(h.length, dist(h.from, h.to));
  }
  for (const d of b.filter(o => o.part === 'deck')) assert.equal(hs.filter(h => h.segment === d.segment).length, 2);
});
test('spans_SideMainSide_AnchorToSaddleToSaddleToAnchor', () => {
  const G = GOLDEN_GATE;
  assert.deepEqual([spanOf(-G.towerX - 1), spanOf(-G.towerX), spanOf(0), spanOf(G.towerX + 0.1)], [0, 1, 1, 2]);
  for (const side of [-1, 1]) {
    assert.deepEqual(spanEnds(0, side), [anchorPoint(0, side), saddlePoint(0, side)]);
    assert.deepEqual(spanEnds(1, side), [saddlePoint(0, side), saddlePoint(1, side)]);
    assert.deepEqual(spanEnds(2, side), [saddlePoint(1, side), anchorPoint(1, side)]);
  }
  assert.ok(anchorPoint(1, 1).y < saddleY() && anchorPoint(1, 1).x > G.towerX);
});
test('cablePoint_EndsFixed_DipsInTheMiddle_ClearsTheDeck', () => {
  const [a, b] = spanEnds(1, 1), dip = GOLDEN_GATE.cable.dip;
  const closePt = (p, q) => { close(p.x, q.x); close(p.y, q.y); close(p.z, q.z); };
  closePt(cablePoint(a, b, 0, dip), a); closePt(cablePoint(a, b, 1, dip), b);
  close(cablePoint(a, b, 0.5, dip).y, a.y - dip); close(cablePoint(a, b, 0.5, 0).y, (a.y + b.y) / 2);
  close(cableYAt(a, b, 0, dip).y, saddleY() - dip); close(cableYAt(a, b, a.x, dip).y, a.y);
  assert.ok(cablePoint(a, b, 0.5, dip).y > top(gg().find(o => o.part === 'deck')) + 0.5);
});
test('snapRules_HangerAboveForce_CableAboveStretch', () => {
  const f = GOLDEN_GATE.hanger.snapForce;
  assert.deepEqual([hangerSnaps(0), hangerSnaps(f), hangerSnaps(f + 1)], [false, false, true]);
  assert.ok(GOLDEN_GATE.mass.deck * 9.82 / 2 < f / 5);   // a hanging segment loads a hanger far below the threshold
  assert.deepEqual([cableSnapped(10, 10), cableSnapped(11.4, 10), cableSnapped(11.6, 10)], [false, false, true]);
  // a span whose tower leans in goes slack and drops its hangers too (they hang from the cable, not the tower)
  assert.deepEqual([cableSnapped(8.6, 10), cableSnapped(8.4, 10)], [false, true]);
});
