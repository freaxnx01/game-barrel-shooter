import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOWER_BRIDGE, towerBridgeLayout, isBridgeMode } from '../targets/bridges.js';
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
