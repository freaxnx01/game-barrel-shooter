import { test } from 'node:test';
import assert from 'node:assert/strict';
import { ringBoxes } from '../physics/ring.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
// the box's local +z (radial) axis in world xz for a y-only quaternion
const radialOf = (q) => { const yaw = 2 * Math.atan2(q[1], q[3]); return [Math.sin(yaw), Math.cos(yaw)]; };

test('ringBoxes_TwelveByDefault', () => {
  assert.equal(ringBoxes(0.64, 0.38, 0.4).length, 12);
});
test('ringBoxes_RadialAxisPointsOutward', () => {
  for (const b of ringBoxes(0.64, 0.38, 0.4)) {
    const [rx, rz] = radialOf(b.quaternion), len = Math.hypot(b.position[0], b.position[2]);
    close(rx, b.position[0] / len); close(rz, b.position[2] / len);
  }
});
test('ringBoxes_InnerAndOuterFacesOnTheRadii', () => {
  for (const b of ringBoxes(0.64, 0.38, 0.4)) {
    const len = Math.hypot(b.position[0], b.position[2]);
    close(len + b.halfExtents[2], 0.64); close(len - b.halfExtents[2], 0.38);
    close(b.position[1], 0); close(b.halfExtents[1], 0.2);
  }
});
test('ringBoxes_FacesAlongTheAxes_SoGridNeighboursMeetFlat', () => {
  const dirs = ringBoxes(0.64, 0.38, 0.4).map(b => b.position.map(v => Math.round(v * 1e6) / 1e6));
  for (const d of [[0.51, 0, 0], [-0.51, 0, 0], [0, 0, 0.51], [0, 0, -0.51]]) {
    assert.ok(dirs.some(p => p.every((v, i) => Math.abs(v - d[i]) < 1e-6)), `face toward ${d}`);
  }
});
test('ringBoxes_NoGapAtTheOuterFace', () => {
  const [b] = ringBoxes(0.64, 0.38, 0.4);
  close(b.halfExtents[0], 0.64 * Math.tan(Math.PI / 12));
});
test('ringBoxes_HoleStaysOpen', () => {
  // nothing reaches closer to the axis than innerRadius (box corners included)
  for (const b of ringBoxes(0.64, 0.38, 0.4)) {
    const len = Math.hypot(b.position[0], b.position[2]);
    assert.ok(len - b.halfExtents[2] >= 0.38 - 1e-9);
  }
});
test('ringBoxes_InvalidSize_Throws', () => {
  assert.throws(() => ringBoxes(0.3, 0.4, 0.2), /ring/);
  assert.throws(() => ringBoxes(0.3, 0, 0.2), /ring/);
});
