import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONE, coneLayout, coneHeight, coneRadiusAt, coneHullPoints, coneHalfExtents } from '../targets/cones.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const triples = (flat) => {
  const out = [];
  for (let i = 0; i < flat.length; i += 3) out.push({ x: flat[i], y: flat[i + 1], z: flat[i + 2] });
  return out;
};
const singles = () => coneLayout().filter(c => c.kind === 'single');
const towers = () => coneLayout().filter(c => c.kind === 'tower');

test('coneLayout_TenSinglesAndFourTowersOfFour', () => {
  assert.equal(singles().length, 10);
  assert.equal(towers().length, 4);
  for (const t of towers()) assert.equal(t.count, CONE.perTower);
  for (const s of singles()) assert.equal(s.count, 1);
  assert.equal(coneLayout().reduce((n, c) => n + c.count, 0), 26);
});
test('coneLayout_Triangle4321_ApexNearestCamera', () => {
  const rows = new Map();
  for (const s of singles()) rows.set(s.z, (rows.get(s.z) ?? 0) + 1);
  const byZ = [...rows.entries()].sort((a, b) => b[0] - a[0]).map(([, n]) => n);
  assert.deepEqual(byZ, [1, 2, 3, 4]);
});
test('coneLayout_TowersStandBehindTheTriangle', () => {
  const back = Math.min(...singles().map(s => s.z));
  for (const t of towers()) assert.ok(t.z < back - 2 * CONE.baseHalf, `tower at z ${t.z}`);
});
test('coneLayout_CentredOnX', () => {
  close(coneLayout().reduce((s, c) => s + c.x, 0), 0, 1e-9);
});
test('coneLayout_BasesDoNotOverlap', () => {
  const all = coneLayout();
  for (let i = 0; i < all.length; i++) {
    for (let j = i + 1; j < all.length; j++) {
      const a = all[i], b = all[j];
      const apart = Math.abs(a.x - b.x) >= 2 * CONE.baseHalf || Math.abs(a.z - b.z) >= 2 * CONE.baseHalf;
      assert.ok(apart, `cones ${i} and ${j} overlap`);
    }
  }
});
test('coneHeight_EachNestedConeAddsOneStep', () => {
  close(coneHeight(1), CONE.height);
  close(coneHeight(4), CONE.height + 3 * CONE.nestStep);
});
test('coneRadiusAt_TapersFromBottomToTip', () => {
  close(coneRadiusAt(CONE.baseHeight), CONE.radiusBottom);
  close(coneRadiusAt(CONE.height), CONE.radiusTop);
  assert.ok(coneRadiusAt(0.4) < coneRadiusAt(0.2));
});
test('coneHullPoints_CentredOnTheBodyOrigin', () => {
  for (const n of [1, 4]) {
    const ys = triples(coneHullPoints(n)).map(p => p.y);
    close(Math.min(...ys), -coneHeight(n) / 2);
    close(Math.max(...ys), coneHeight(n) / 2);
  }
});
test('coneHullPoints_InsideTheHalfExtents', () => {
  for (const n of [1, 4]) {
    const [hx, hy, hz] = coneHalfExtents(n);
    close(hx, CONE.baseHalf); close(hz, CONE.baseHalf); close(hy, coneHeight(n) / 2);
    for (const p of triples(coneHullPoints(n))) {
      assert.ok(Math.abs(p.x) <= hx + 1e-9 && Math.abs(p.y) <= hy + 1e-9 && Math.abs(p.z) <= hz + 1e-9);
    }
  }
});
test('coneHullPoints_SquareFootprint', () => {
  const bottom = triples(coneHullPoints(1)).filter(p => Math.abs(p.y + coneHeight(1) / 2) < 1e-9);
  assert.equal(bottom.length, 4);
  for (const p of bottom) { close(Math.abs(p.x), CONE.baseHalf); close(Math.abs(p.z), CONE.baseHalf); }
});
