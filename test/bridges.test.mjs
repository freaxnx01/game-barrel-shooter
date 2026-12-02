import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TOWER_BRIDGE, towerBridgeLayout, isBridgeMode } from '../targets/bridges.js';
import { overlappingPairs, unsupported } from './layout-geometry.mjs';
import { massFor } from '../targets/apk-layouts.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const count = (boxes, part) => boxes.filter(b => b.part === part).length;
const top = (b) => b.y + b.hy, bottom = (b) => b.y - b.hy;

test('towerBridge_46BoxesByPart', () => {
  const b = towerBridgeLayout();
  assert.equal(b.length, 46);
  assert.deepEqual(['shaft', 'leaf', 'walkway', 'cap', 'turret', 'roof', 'pier', 'sidedeck', 'abutment'].map(p => count(b, p)), [24, 2, 2, 2, 8, 2, 2, 2, 2]);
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
  const edge = T.towerX - T.half, end = T.towerX;       // leaf end rests on x ∈ [edge, end]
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
