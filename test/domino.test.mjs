import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DOMINO, dominoLayout, dominoPathSegments, pathLength, pathPoint, dominoHue, dominoColor } from '../targets/domino.js';
import { overlappingPairs, unsupported } from './layout-geometry.mjs';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const tiles = () => dominoLayout();
const dist = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);

test('pathLength_LeadTurnThreeRowsTwoUTurns', () => {
  const r = DOMINO.turnRadius;
  close(pathLength(), DOMINO.lead + r * Math.PI / 2 + 3 * DOMINO.row + 2 * r * Math.PI);
  assert.equal(dominoPathSegments().length, 7);
});
test('pathPoint_StartsAtOriginHeadingAwayFromTheCamera', () => {
  const p = pathPoint(0);
  close(p.x, 0); close(p.z, 0); close(p.dx, 0); close(p.dz, -1);
});
test('pathPoint_AfterLeadAndLeftTurn_HeadingMinusX', () => {
  const r = DOMINO.turnRadius, p = pathPoint(DOMINO.lead + r * Math.PI / 2);
  close(p.x, -r, 1e-9); close(p.z, -DOMINO.lead - r, 1e-9); close(p.dx, -1, 1e-9); close(p.dz, 0, 1e-9);
});
test('pathPoint_TangentIsUnit', () => {
  for (let s = 0; s <= pathLength(); s += 0.37) { const p = pathPoint(s); close(Math.hypot(p.dx, p.dz), 1, 1e-9); }
});
test('pathPoint_BeyondTheEnd_Throws', () => {
  assert.throws(() => pathPoint(pathLength() + 1), /domino path/);
});
test('dominoLayout_58Tiles', () => {
  assert.equal(tiles().length, 58);
  assert.equal(tiles().length, Math.floor(pathLength() / DOMINO.pitch + 1e-9) + 1);
});
test('dominoLayout_EveryTileOnTheGround', () => {
  for (const t of tiles()) { close(t.y, DOMINO.height / 2); close(t.hy, DOMINO.height / 2); }
  assert.deepEqual(unsupported(tiles()), []);
});
test('dominoLayout_NoOverlaps_CurvesIncluded', () => {
  assert.deepEqual(overlappingPairs(tiles()), []);
});
test('dominoLayout_NeighboursOnePitchApart', () => {
  const ts = tiles();
  for (let i = 1; i < ts.length; i++) {
    const d = dist(ts[i], ts[i - 1]);
    assert.ok(d <= DOMINO.pitch + 1e-9 && d > 0.95 * DOMINO.pitch, `tiles ${i - 1}-${i}: ${d}`);
  }
});
test('dominoLayout_EachTileFacesTheNext', () => {
  const ts = tiles();
  for (let i = 0; i < ts.length - 1; i++) {
    const vx = ts[i + 1].x - ts[i].x, vz = ts[i + 1].z - ts[i].z, len = Math.hypot(vx, vz);
    const cos = (Math.sin(ts[i].ry) * vx + Math.cos(ts[i].ry) * vz) / len;
    assert.ok(cos > Math.cos(Math.PI / 12), `tile ${i} is ${Math.acos(cos)} rad off`);   // within 15°
  }
});
test('dominoLayout_NonNeighboursOutOfReach', () => {
  // only the next tile may be hit: tiles three or more apart are farther than a tile is tall plus wide
  const ts = tiles();
  for (let i = 0; i < ts.length; i++) {
    for (let j = i + 3; j < ts.length; j++) assert.ok(dist(ts[i], ts[j]) > DOMINO.height + DOMINO.width, `tiles ${i} and ${j}`);
  }
});
test('dominoLayout_FirstTileNearestTheCamera_FacingAway', () => {
  const ts = tiles();
  close(ts[0].z, DOMINO.zFront);
  for (const t of ts) assert.ok(t.z <= ts[0].z + 1e-9);
  close(Math.cos(ts[0].ry), -1);
});
test('dominoLayout_CentredOnX', () => {
  const xs = tiles().map(t => t.x);
  close(Math.min(...xs) + Math.max(...xs), 0, 1e-9);
});
test('dominoLayout_IndexInOrder', () => {
  tiles().forEach((t, i) => assert.equal(t.index, i));
});
test('dominoHue_RedToVioletIncreasing', () => {
  close(dominoHue(0, 58), 0); close(dominoHue(57, 58), DOMINO.hueEnd);
  for (let i = 1; i < 58; i++) assert.ok(dominoHue(i, 58) > dominoHue(i - 1, 58));
  close(dominoHue(0, 1), 0);
});
test('dominoColor_FirstRedLastViolet', () => {
  assert.equal(dominoColor(0, 58), '#ee2b2b');
  assert.equal(dominoColor(57, 58), '#ee2bee');
  for (const t of tiles()) assert.match(t.color, /^#[0-9a-f]{6}$/);
});
