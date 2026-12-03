import { test } from 'node:test';
import assert from 'node:assert/strict';
import { VASE, BOARD, rowBottom, lipRadius, maxRadius, vaseLayout, boardLayout, vaseHullPoints, vaseHalfExtents } from '../targets/vases.js';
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
