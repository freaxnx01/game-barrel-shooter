import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TYRE, tyreWallLayout, tyreColor, treadLugs } from '../targets/tyres.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const wall = () => tyreWallLayout();

test('tyreWallLayout_TwoRowsOfSixStacksSixHigh_72Tyres', () => {
  assert.equal(wall().length, 72);
  assert.equal(new Set(wall().map(t => t.row)).size, 2);
  assert.equal(new Set(wall().map(t => t.stack)).size, 6);
  assert.equal(new Set(wall().map(t => t.level)).size, 6);
});
test('tyreWallLayout_LowestTyreOnTheGround_EachLevelOneWidthUp', () => {
  for (const t of wall()) close(t.y, TYRE.width / 2 + t.level * TYRE.width);
});
test('tyreWallLayout_NeighboursTouchWithoutOverlap', () => {
  const ts = wall();
  for (let i = 0; i < ts.length; i++) {
    for (let j = i + 1; j < ts.length; j++) {
      const a = ts[i], b = ts[j];
      if (a.level !== b.level) continue;
      const d = Math.hypot(a.x - b.x, a.z - b.z);
      assert.ok(d >= 2 * TYRE.radius - 1e-9, `tyres ${i} and ${j} overlap (${d})`);
    }
  }
  const front = ts.filter(t => t.row === 0 && t.level === 0).map(t => t.x).sort((a, b) => a - b);
  for (let k = 1; k < front.length; k++) assert.ok(front[k] - front[k - 1] < 2 * TYRE.radius + 0.02, 'stacks stand tyre against tyre');
});
test('tyreWallLayout_StacksVertical_CentredOnX', () => {
  for (const t of wall()) {
    const base = wall().find(o => o.row === t.row && o.stack === t.stack && o.level === 0);
    close(t.x, base.x); close(t.z, base.z);
  }
  close(wall().reduce((s, t) => s + t.x, 0), 0, 1e-9);
});
test('tyreWallLayout_FrontRowNearerTheCamera', () => {
  const z = (row) => wall().find(t => t.row === row).z;
  assert.ok(z(0) > z(1));
});
test('tyreColor_AlternatesUpAStack', () => {
  for (const t of wall().filter(t => t.level > 0)) {
    const below = wall().find(o => o.row === t.row && o.stack === t.stack && o.level === t.level - 1);
    assert.notEqual(t.color, below.color);
  }
});
test('tyreColor_NeighbourStacksStartWithTheOtherColour', () => {
  assert.equal(tyreColor(0, 0, 0), 'blue');
  assert.equal(tyreColor(0, 1, 0), 'yellow');
  assert.equal(tyreColor(1, 0, 0), 'yellow');
  const ground = wall().filter(t => t.level === 0);
  for (const t of ground) {
    const right = ground.find(o => o.row === t.row && o.stack === t.stack + 1);
    if (right) assert.notEqual(t.color, right.color);
  }
});
test('tyreColor_HalfBlueHalfYellow', () => {
  assert.equal(wall().filter(t => t.color === 'blue').length, 36);
  assert.equal(wall().filter(t => t.color === 'yellow').length, 36);
});
test('treadLugs_TwoStaggeredRows', () => {
  const lugs = treadLugs();
  assert.equal(lugs.length, 2 * TYRE.lugsPerRow);
  const upper = lugs.filter(l => l.y > 0), lower = lugs.filter(l => l.y < 0);
  assert.equal(upper.length, TYRE.lugsPerRow);
  assert.equal(lower.length, TYRE.lugsPerRow);
  close(lower[0].angle - upper[0].angle, Math.PI / TYRE.lugsPerRow);
});
test('treadLugs_OuterFaceOnTheTyreRadius_InsideTheWidth', () => {
  for (const l of treadLugs()) {
    close(l.r + l.depth / 2, TYRE.radius);
    assert.ok(Math.abs(l.y) + l.height / 2 <= TYRE.width / 2 + 1e-9);
  }
});
