import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VASE, BOARD, rowBottom, lipRadius, maxRadius, vaseLayout, boardLayout, vaseHullPoints, vaseHalfExtents, BREAK, shouldShatter, SHARD, shardOpacity, shardsToRetire, vaseShards } from '../targets/vases.js';
import { overlappingPairs, unsupported } from './layout-geometry.mjs';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const vases = () => vaseLayout(), boards = () => boardLayout();
const rowOf = (r) => vases().filter(v => v.row === r);
// a vase as the box of its bounding cylinder, for the shared geometry helpers
const vaseBox = (v) => ({ x: v.x, y: v.y, z: v.z, ry: 0, hx: maxRadius(), hy: VASE.height / 2, hz: maxRadius() });
const allBoxes = () => [...vases().map(vaseBox), ...boards()];

test('vaseLayout_TenVasesInRows4321_BottomUp', () => {
  assert.equal(vases().length, 10);
  assert.deepEqual([0, 1, 2, 3].map(r => rowOf(r).length), [4, 3, 2, 1]);
  vases().forEach((v, i) => assert.equal(v.index, i));
});
test('vaseLayout_EveryRowCentredOnX_AtZC', () => {
  for (let r = 0; r < 4; r++) close(rowOf(r).reduce((s, v) => s + v.x, 0), 0);
  for (const v of vases()) close(v.z, VASE.zC);
  for (const b of boards()) close(b.z, VASE.zC);
});
test('vaseLayout_NeighboursOnePitchApart_WithAGap', () => {
  for (let r = 0; r < 4; r++) {
    const xs = rowOf(r).map(v => v.x).sort((a, b) => a - b);
    for (let i = 1; i < xs.length; i++) close(xs[i] - xs[i - 1], VASE.pitch);
  }
  assert.ok(VASE.pitch > 2 * maxRadius() + 0.05);
});
test('vaseLayout_RowsStandOnTheGroundOrOnTheirBoard', () => {
  for (const v of rowOf(0)) close(v.y - VASE.height / 2, 0);
  for (let r = 1; r < 4; r++) {
    const board = boards()[r - 1];
    for (const v of rowOf(r)) close(v.y - VASE.height / 2, board.y + board.hy);
  }
});
test('boardLayout_ThreeBoards_EachRestsOnTheLipsBelow_AndCarriesTheRowAbove', () => {
  assert.equal(boards().length, 3);
  boards().forEach((b, i) => {
    const r = i + 1;
    close(b.y - b.hy, rowBottom(r - 1) + VASE.height);
    close(b.hy, BOARD.thickness / 2); close(b.hz, BOARD.depth / 2); close(b.ry, 0);
    for (const v of rowOf(r - 1)) assert.ok(Math.abs(v.x) + lipRadius() <= b.hx + 1e-9, `board ${i} misses a lip of row ${r - 1}`);
    for (const v of rowOf(r)) assert.ok(Math.abs(v.x) + VASE.profile[0][0] <= b.hx + 1e-9, `vase of row ${r} off board ${i}`);
  });
  close(boards()[0].hx, 0.70); close(boards()[1].hx, 0.52); close(boards()[2].hx, 0.34);
});
test('layout_NoOverlaps_EverythingSupported', () => {
  assert.deepEqual(overlappingPairs(allBoxes()), []);
  assert.deepEqual(unsupported(allBoxes()), []);
});
test('vaseLayout_LooksCycleMingTurquoiseTerracotta', () => {
  assert.deepEqual(vases().map(v => v.look), [0, 1, 2, 0, 1, 2, 0, 1, 2, 0].map(i => VASE.looks[i]));
});
test('vaseHullPoints_RingAtEveryStation_CentredOnTheOrigin_InsideTheBounds', () => {
  const pts = vaseHullPoints();
  assert.equal(pts.length, VASE.profile.length * VASE.segments * 3);
  let sx = 0, sz = 0, minY = Infinity, maxY = -Infinity, maxR = 0;
  for (let i = 0; i < pts.length; i += 3) {
    sx += pts[i]; sz += pts[i + 2];
    minY = Math.min(minY, pts[i + 1]); maxY = Math.max(maxY, pts[i + 1]);
    maxR = Math.max(maxR, Math.hypot(pts[i], pts[i + 2]));
  }
  close(sx, 0); close(sz, 0);
  close(minY, -VASE.height / 2); close(maxY, VASE.height / 2);
  close(maxR, maxRadius());
  assert.deepEqual(vaseHalfExtents(), [maxRadius(), VASE.height / 2, maxRadius()]);
});
test('profile_FootAtZero_LipAtTheTop', () => {
  close(VASE.profile[0][1], 0); close(VASE.profile[VASE.profile.length - 1][1], VASE.height); close(maxRadius(), 0.15); close(lipRadius(), 0.08);
});
test('shouldShatter_SpeedThreshold_AnyTool', () => {
  assert.equal(BREAK.speed, 4.0);
  assert.equal(shouldShatter(3.9, undefined), false);
  assert.equal(shouldShatter(4.0, undefined), true);
  assert.equal(shouldShatter(-7.9, 'basketball'), true);     // sign-free, like the impact sounds
  assert.equal(shouldShatter(1.0, 'basketball'), false);
});
test('shouldShatter_BeamAndSpyglass_AtAnySpeed', () => {
  assert.deepEqual(BREAK.tools, ['sniper', 'laser', 'lightning', 'disruptor']);
  for (const tool of BREAK.tools) assert.equal(shouldShatter(0, tool), true, tool);
});
test('shardOpacity_FullThenFadesOverTheLastSecond', () => {
  close(shardOpacity(0), 1); close(shardOpacity(SHARD.life - SHARD.fade), 1);
  close(shardOpacity(SHARD.life - SHARD.fade / 2), 0.5); close(shardOpacity(SHARD.life), 0); close(shardOpacity(SHARD.life + 1), 0);
});
test('shardsToRetire_OnlyAboveTheCap', () => {
  assert.equal(SHARD.maxAlive, 30);
  assert.equal(shardsToRetire(0, 8), 0); assert.equal(shardsToRetire(22, 8), 0);
  assert.equal(shardsToRetire(24, 8), 2); assert.equal(shardsToRetire(30, 8), 8);
  assert.equal(shardsToRetire(5, 8, 10), 3);
});
test('vaseShards_EightPieces_TwoBandsFourSectors_WholeMass', () => {
  const sh = vaseShards(1);
  assert.equal(sh.length, SHARD.perVase);
  assert.deepEqual(sh.map(s => [s.band, s.sector]), [0, 1].flatMap(b => [0, 1, 2, 3].map(s => [b, s])));
  close(sh.reduce((m, s) => m + s.mass, 0), VASE.mass);
});
test('vaseShards_PointsAndFacesInsideTheVase_AroundTheirCentre', () => {
  const half = VASE.height / 2, R = maxRadius();
  for (const s of vaseShards(7)) {
    assert.ok(Math.abs(s.center.y) <= half && Math.hypot(s.center.x, s.center.z) <= R);
    let sx = 0, sy = 0, sz = 0;
    for (let i = 0; i < s.points.length; i += 3) {
      const x = s.points[i] + s.center.x, y = s.points[i + 1] + s.center.y, z = s.points[i + 2] + s.center.z;
      assert.ok(Math.abs(y) <= half + 1e-9 && Math.hypot(x, z) <= R + 1e-9, `shard ${s.band}/${s.sector} point outside`);
      sx += s.points[i]; sy += s.points[i + 1]; sz += s.points[i + 2];
    }
    assert.ok(Math.hypot(sx, sy, sz) / (s.points.length / 3) < 0.02, 'points not around the centre');
    const { positions, normals, uvs } = s.faces;
    assert.equal(positions.length % 9, 0); assert.equal(normals.length, positions.length); assert.equal(uvs.length / 2, positions.length / 3);
    uvs.forEach((u, i) => assert.ok(u >= -1e-9 && u <= (i % 2 ? 1 : 2) + 1e-9, `uv ${u}`));   // u up to 2 (RepeatWrapping), v 0..1
  }
});
test('vaseShards_SeedTurnsTheCuts', () => { assert.notDeepEqual(vaseShards(1)[0].center, vaseShards(2)[0].center); });
