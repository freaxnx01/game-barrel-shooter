// Crate wall layout (#169). Spec: docs/superpowers/specs/2026-12-05-issue-169-crate-wall-design.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CRATE, cratePitch, crateWallSize, crateWallLayout } from '../targets/crates.js';
import { overlappingPairs, unsupported } from './layout-geometry.mjs';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const wall = () => crateWallLayout();
const at = (col, row) => wall().find(c => c.col === col && c.row === row);

test('CRATE_Spec_SixBySixOneDeep', () => {
  assert.equal(CRATE.edge, 0.4); assert.equal(CRATE.cols, 6); assert.equal(CRATE.rows, 6);
  assert.equal(CRATE.mass, 1.5); assert.equal(CRATE.zC, -6);
  assert.deepEqual(CRATE.looks, ['pine', 'honey', 'weathered']);
});
test('crateWallLayout_36Crates_BottomRowFirst_LeftToRight', () => {
  assert.equal(wall().length, 36);
  wall().forEach((c, i) => { assert.equal(c.index, i); assert.equal(c.row, Math.floor(i / 6)); assert.equal(c.col, i % 6); });
});
test('crateWallLayout_BottomRowOnTheGround_EachRowOneEdgeUp', () => {
  for (const c of wall()) close(c.y - CRATE.edge / 2, c.row * CRATE.edge);
});
test('crateWallLayout_CentredOnX_AtZC_ColumnsOnePitchApart', () => {
  for (let row = 0; row < 6; row++) close(wall().filter(c => c.row === row).reduce((s, c) => s + c.x, 0), 0);
  for (const c of wall()) close(c.z, CRATE.zC);
  close(cratePitch(), CRATE.edge + CRATE.gap);
  for (let col = 1; col < 6; col++) close(at(col, 0).x - at(col - 1, 0).x, cratePitch());
  for (const c of wall()) { close(c.hx, CRATE.edge / 2); close(c.hy, CRATE.edge / 2); close(c.hz, CRATE.edge / 2); close(c.ry, 0); }
});
test('crateWallLayout_NoOverlaps_EverythingSupported', () => {
  assert.deepEqual(overlappingPairs(wall()), []);
  assert.deepEqual(unsupported(wall()), []);
});
test('crateWallSize_4p84By4p8By0p8MetresInTheWorld', () => {
  const s = crateWallSize();
  close(s.width, 2.42); close(s.height, 2.4); close(s.depth, 0.4);
});
test('crateWallLayout_NoTwoTouchingCratesShareALook', () => {
  for (const c of wall()) {
    for (const [dc, dr] of [[1, 0], [0, 1]]) {
      const n = at(c.col + dc, c.row + dr);
      if (n) assert.notEqual(n.look, c.look, `${c.col}/${c.row} and ${n.col}/${n.row}`);
    }
  }
  assert.equal(at(0, 0).look, 'pine');
});
test('crateWallLayout_BraceDirectionAlternatesLikeACheckerboard', () => {
  for (const c of wall()) assert.equal(c.brace, (c.col + c.row) % 2);
});
