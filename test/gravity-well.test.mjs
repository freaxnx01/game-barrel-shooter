import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WELL, wellRamp, wellDone, wellPull, spawnParticle, spiralStep } from '../weapons/gravity-well.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const C = { x: 0, y: 4, z: -6 };

test('WELL_Spec_Values', () => {
  assert.deepEqual(WELL, { radius: 5, lift: 1.2, inner: 0.5, accel: 28, duration: 3.5, rampIn: 0.4, rampOut: 0.6, damping: 0.9, particles: 200 });
});
test('wellRamp_InFullOutGone', () => {
  close(wellRamp(0), 0); close(wellRamp(0.2), 0.5); close(wellRamp(0.4), 1); close(wellRamp(2), 1);
  close(wellRamp(3.5 - 0.3), 0.5); close(wellRamp(3.5), 0); close(wellRamp(9), 0);
});
test('wellDone_AtDuration', () => { assert.equal(wellDone(3.49), false); assert.equal(wellDone(3.5), true); });
test('wellPull_PointsAtTheCentre_LinearFalloff_ScalesWithMass', () => {
  const f = wellPull(C, { x: 5, y: 4, z: -6 }, 2, 2, 1);   // 5 m out of 10: half strength
  close(f.x, -2 * WELL.accel * 0.5); close(f.y, 0); close(f.z, 0);
  const g = wellPull(C, { x: 5, y: 4, z: -6 }, 4, 2, 0.5);
  close(g.x, f.x);   // twice the mass at half the ramp
});
test('wellPull_NullOutsideTheRadius_ZeroInsideTheDeadZone', () => {
  assert.equal(wellPull(C, { x: 10.01, y: 4, z: -6 }, 1, 2, 1), null);
  assert.deepEqual(wellPull(C, { x: 0.5, y: 4, z: -6 }, 1, 2, 1), { x: 0, y: 0, z: 0 });
});
test('spawnParticle_OnTheOuterRim', () => {
  const p = spawnParticle(() => 0.25, 2);
  close(p.r, 0.8 * WELL.radius * 2); close(p.a, 0.25 * 2 * Math.PI); assert.ok(Math.abs(p.y) <= 2);
});
test('spiralStep_ShrinksAndTurns_RespawnsAtTheCore', () => {
  const p = spiralStep({ r: 4, a: 0, y: 1 }, 1 / 60, 2, () => 0);
  close(p.r, 4 * 0.985); close(p.a, 3 / 60); assert.ok(p.y < 1 && p.y > 0);
  const q = spiralStep({ r: 0.5, a: 1, y: 0 }, 1 / 60, 2, () => 0.5);
  close(q.r, 0.8 * WELL.radius * 2);
});
test('spiralStep_WithOut_WritesIntoItAndReturnsIt', () => {   // no per-frame allocation in the game loop
  const out = { r: 0, a: 0, y: 0 };
  const p = { r: 4, a: 0, y: 1 };
  assert.equal(spiralStep(p, 1 / 60, 2, () => 0, p), p);
  close(p.r, 4 * 0.985); close(p.a, 3 / 60);
  const q = spiralStep({ r: 0.5, a: 1, y: 0 }, 1 / 60, 2, () => 0.5, out);
  assert.equal(q, out); close(out.r, 0.8 * WELL.radius * 2); close(out.a, Math.PI);
});
