import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DRUM, WALL, HAZARD, GOLDEN_ANGLE, drumPitch, drumLook, barrelWallLayout, wallSize, drumProfile, sideV, hazardBandV } from '../targets/barrel-wall.js';
import { overlappingPairs, unsupported } from './layout-geometry.mjs';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const wall = () => barrelWallLayout();
// a drum as the box of its cylinder, for the shared geometry helpers
const box = (d) => ({ x: d.x, y: d.y, z: d.z, ry: 0, hx: DRUM.radius, hy: DRUM.height / 2, hz: DRUM.radius });

test('barrelWallLayout_SevenColumnsTenLevels_70Drums', () => {
  assert.equal(wall().length, 70);
  assert.equal(new Set(wall().map(d => d.column)).size, 7);
  assert.equal(new Set(wall().map(d => d.level)).size, 10);
  wall().forEach((d, i) => assert.equal(d.index, i));
});
test('barrelWallLayout_ColumnsCentredOnX_OnePitchApart_AtZC', () => {
  const xs = [...new Set(wall().map(d => d.x))].sort((a, b) => a - b);
  assert.equal(xs.length, 7);
  close(xs.reduce((s, x) => s + x, 0), 0);
  for (let i = 1; i < xs.length; i++) close(xs[i] - xs[i - 1], drumPitch());
  close(drumPitch(), 0.454);
  assert.ok(WALL.gap > 0, 'columns stand apart, so a hit column does not wake its neighbours');
  for (const d of wall()) close(d.z, WALL.zC);
});
test('barrelWallLayout_EveryLevelOneDrumHigher_BottomOnTheGround', () => {
  for (const d of wall()) close(d.y, DRUM.height / 2 + d.level * DRUM.height);
});
test('barrelWallLayout_NoOverlaps_EverythingSupported', () => {
  const boxes = wall().map(box);
  assert.deepEqual(overlappingPairs(boxes), []);
  assert.deepEqual(unsupported(boxes), []);
});
test('barrelWallLayout_HazardBandOnEveryOtherLevel_LinedUpAcross', () => {
  assert.equal(drumLook(0), 'hazard');
  for (const d of wall()) assert.equal(d.look, d.level % 2 === 0 ? 'hazard' : 'plain');
});
test('barrelWallLayout_EachDrumTurnedByTheGoldenAngle', () => {
  close(GOLDEN_ANGLE, Math.PI * (3 - Math.sqrt(5)));
  for (const d of wall()) close(d.yaw, d.index * GOLDEN_ANGLE);
});
test('wallSize_635By550By090MetresInTheWorld', () => {
  const s = wallSize();
  close(s.width * 2, 6.348); close(s.height * 2, 5.5); close(s.depth * 2, 0.9);
});
test('drumProfile_ClosedLathe_RimsOutside_SideWallInside', () => {
  const p = drumProfile();
  assert.equal(p.length, 9 + DRUM.sideSteps);
  close(p[0][0], 0); close(p[p.length - 1][0], 0);
  close(p[0][1], -DRUM.height / 2); close(p[p.length - 1][1], DRUM.height / 2);
  for (let i = 1; i < p.length; i++) assert.ok(p[i][1] >= p[i - 1][1] - 1e-12, `profile goes down at ${i}`);
  close(Math.max(...p.map(([r]) => r)), DRUM.radius);
  const [v0, v1] = sideV(), n = p.length - 1;
  for (let j = Math.round(v0 * n); j <= Math.round(v1 * n); j++) close(p[j][0], DRUM.wallRadius);
  close(p[Math.round(v0 * n)][1], -DRUM.height / 2 + 2 * DRUM.rim);
  close(p[Math.round(v1 * n)][1], DRUM.height / 2 - 2 * DRUM.rim);
});
test('hazardBandV_InsideTheSideWall_StripesWrapWithoutASeam', () => {
  const [v0, v1] = sideV(), [b0, b1] = hazardBandV();
  close(v0, 0.25); close(v1, 0.75);
  close(b0, 0.4); close(b1, 0.6);
  assert.ok(v0 < b0 && b0 < b1 && b1 < v1);
  assert.equal(HAZARD.texWidth % HAZARD.stripes, 0);
});
