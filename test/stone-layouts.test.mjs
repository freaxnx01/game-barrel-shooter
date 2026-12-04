// Stone objects built from loose dry-stone blocks (#162 Fortress, #163 Pyramid).
// Spec: docs/superpowers/specs/2026-12-04-issue-162-fortress-looser-design.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FORTRESS, fortressLayout, PYRAMID, pyramidLayout } from '../targets/stone-layouts.js';
import { overlappingPairs } from './layout-geometry.mjs';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const TODAY = { F: 3, towerHalf: 1.5, towerMass: 100 };   // setupFortress before #162

test('FORTRESS_Spec_Values', () => {
  assert.deepEqual({ ...FORTRESS }, { F: 2.4, courses: 4, towerHalf: 1.0, towerMass: 50 });
});
test('fortressLayout_85Pieces_TodayAndNew', () => {
  assert.equal(fortressLayout(TODAY).length, 85);
  assert.equal(fortressLayout().length, 85);
});
test('fortressLayout_TodaysParameters_ReproduceSetupFortress', () => {
  const b = fortressLayout(TODAY);
  const f0 = b[0];   // front wall, course 0, left brick
  close(f0.hx, 1.65); close(f0.hy, 0.75); close(f0.hz, 0.63); close(f0.x, -4.95); close(f0.y, 0.75); close(f0.z, -1.4);
  assert.equal(f0.mass, 60); assert.equal(f0.ry, 0);
  const lintel = b[28];
  close(lintel.hx, 6.6); close(lintel.y, 0.75 + 2 * 1.52); close(lintel.z, -1.4); assert.equal(lintel.mass, 90);
  const cap = b[69];   // first tower's turned cap
  close(cap.hx, 0.78); close(cap.y, 4 * 2.18 + 0.81); close(cap.ry, Math.PI / 4); assert.equal(cap.mass, 30);
  const tower = b[65];
  close(tower.hx, 1.5); close(tower.x, -(6.6 + 0.63 + 1.5 + 0.002)); assert.equal(tower.mass, 100);
});
test('fortressLayout_New_SmallerSlimTowers', () => {
  const b = fortressLayout();
  close(b[0].hx, 1.32); close(b[0].hy, 0.6); close(b[0].z, -8 + 5.28);
  const tower = b[65];
  close(tower.hx, 1.0); close(tower.hz, 1.0); close(tower.hy, 1.08); assert.equal(tower.mass, 50);
});
test('fortressLayout_NoOverlaps', () => {
  assert.deepEqual(overlappingPairs(fortressLayout()), []);
  assert.deepEqual(overlappingPairs(fortressLayout(TODAY)), []);
});

test('PYRAMID_Spec_Values', () => {
  assert.deepEqual({ ...PYRAMID }, { levels: 6, b: 1.1, gap: 0.02, rings: 2, mass: 45 });
});
test('pyramidLayout_Counts_6Levels86_8Levels174', () => {
  assert.equal(pyramidLayout().length, 86);                 // 32 + 24 + 16 + 9 + 4 + 1
  assert.equal(pyramidLayout({ levels: 8 }).length, 174);  // setupPyramid before #163
});
test('pyramidLayout_EightLevels_ReproduceSetupPyramid', () => {
  const b = pyramidLayout({ levels: 8 });
  close(b[0].hx, 0.55); close(b[0].x, -3.5 * 1.12); close(b[0].y, 0.55); close(b[0].z, -6 - 3.5 * 1.12);
  assert.equal(b[0].mass, 45); assert.equal(b[0].ry, 0);
  const top = b[173];
  close(top.x, 0); close(top.y, 0.55 + 7 * 1.12); close(top.z, -6);
});
test('pyramidLayout_LevelsStepUpByOnePitch_TopIsOneCube', () => {
  const b = pyramidLayout();
  const ys = [...new Set(b.map((p) => +p.y.toFixed(6)))].sort((p, q) => p - q);
  assert.equal(ys.length, 6);
  for (let i = 1; i < ys.length; i++) close(ys[i] - ys[i - 1], 1.12, 1e-6);
  assert.equal(b.filter((p) => Math.abs(p.y - ys[5]) < 1e-6).length, 1);
});
test('pyramidLayout_NoOverlaps', () => {
  assert.deepEqual(overlappingPairs(pyramidLayout()), []);
});

// ---- wiring in index.html (text checks) ----
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('index_AddBlock_MaterialDefaultsToMasonry', () => {
  assert.match(html, /function addBlock\(hx, hy, hz, matl3, mass, x, y, z, ry, rz, geo = unitBoxGeo, material = 'masonry'\)/);
});
test('index_SetupFortress_BuildsTheLayoutInDrystone', () => {
  assert.match(html, /for \(const b of fortressLayout\(\)\) addBlock\(b\.hx, b\.hy, b\.hz, m\(\), b\.mass, b\.x, b\.y, b\.z, b\.ry, 0, unitBoxGeo, 'drystone'\);/);
  assert.match(html, /fortress: +\{ r: 28, +ty: 4, /);
});
test('index_SetupPyramid_BuildsTheLayoutInDrystone', () => {   // #163
  assert.match(html, /for \(const b of pyramidLayout\(\)\) addBlock\(b\.hx, b\.hy, b\.hz, m\(\), b\.mass, b\.x, b\.y, b\.z, b\.ry, 0, unitBoxGeo, 'drystone'\);/);
  assert.match(html, /pyramid: +\{ r: 18, +ty: 3, /);
});
