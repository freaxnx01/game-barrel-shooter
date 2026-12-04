// Catapult (#164): the rock lands where you aim, the power sets the arc height.
// Spec: docs/superpowers/specs/2026-12-04-issue-164-catapult-aimed-design.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CATAPULT, catapultLift, catapultTarget, catapultLaunch } from '../weapons/catapult.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const at = (s, l, t) => ({   // the parabola's point at time t
  x: s.x + l.velocity.x * t, y: s.y + l.velocity.y * t - CATAPULT.g * t * t / 2, z: s.z + l.velocity.z * t,
});
const S0 = { x: 0, y: 6.5, z: 9 };

test('CATAPULT_Spec_Values', () => {
  assert.deepEqual({ ...CATAPULT }, { liftMin: 1.5, liftMax: 8, maxRange: 60, g: 9.82 });
});
test('catapultLift_PowerSetsHeight_ScalesWithS', () => {
  close(catapultLift(0, 1), 1.5); close(catapultLift(1, 1), 8); close(catapultLift(0.5, 2), 9.5);
});
test('catapultLaunch_LandsOnTheTarget', () => {
  for (const power of [0, 0.5, 1]) {
    const t = { x: 3, y: 2, z: -6 }, l = catapultLaunch(S0, t, power, 1), p = at(S0, l, l.time);
    close(p.x, t.x, 1e-9); close(p.y, t.y, 1e-9); close(p.z, t.z, 1e-9);
  }
});
test('catapultLaunch_Example_PowerOneAndZero', () => {
  const t = { x: 0, y: 2, z: -6 };
  const hi = catapultLaunch(S0, t, 1, 1);
  close(hi.apexY, 14.5); close(hi.velocity.y, 12.5348, 1e-3); close(hi.time, 2.8720, 1e-3); close(hi.velocity.z, -5.2228, 1e-3);
  const lo = catapultLaunch(S0, t, 0, 1);
  close(lo.apexY, 8); close(lo.velocity.y, 5.4277, 1e-3); close(lo.time, 1.6582, 1e-3); close(lo.velocity.z, -9.0462, 1e-3);
});
test('catapultLaunch_ApexIsTheHighestPoint', () => {
  const l = catapultLaunch(S0, { x: 0, y: 2, z: -6 }, 1, 1);
  close(at(S0, l, l.velocity.y / CATAPULT.g).y, l.apexY, 1e-9);
});
test('catapultLaunch_TargetAboveStart_StillLands', () => {
  const t = { x: 0, y: 10, z: -6 }, l = catapultLaunch(S0, t, 0, 1);
  close(l.apexY, 11.5); assert.ok(l.velocity.y > 0);
  close(at(S0, l, l.time).y, 10, 1e-9);
});
test('catapultTarget_HitWins', () => {
  assert.deepEqual(catapultTarget(S0, { x: 0, y: -0.2, z: -1 }, { x: 1, y: 2, z: -5 }, 1), { x: 1, y: 2, z: -5 });
});
test('catapultTarget_NoHit_GroundPoint', () => {
  const d = { x: 0, y: -0.6, z: -0.8 };   // unit, meets y = 0 after 6.5 / 0.6 along the ray
  const p = catapultTarget(S0, d, null, 1);
  close(p.y, 0); close(p.z, 9 - 0.8 * 6.5 / 0.6);
});
test('catapultTarget_SkyOrTooFar_GroundAtMaxRange', () => {
  const sky = catapultTarget(S0, { x: 0, y: 0.6, z: -0.8 }, null, 2);   // above the horizon, S = 2: 120 m out
  close(sky.x, 0); close(sky.y, 0); close(sky.z, 9 - 120);
  const far = catapultTarget(S0, { x: 0.6, y: -0.01, z: -0.8 }, null, 1);   // ground point 650 m out: clamped to 60 m
  close(far.x, 36); close(far.y, 0); close(far.z, 9 - 48);
});
