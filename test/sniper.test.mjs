import test from 'node:test';
import assert from 'node:assert/strict';
import { SNIPER, sniperSpeed, isOutOfRange, streakLength, sniperAimPoint, sniperLaunchDir } from '../weapons/sniper.js';

test('sniperSpeed_PowerRange_Between160And240', () => {
  assert.equal(sniperSpeed(0), 160);
  assert.equal(sniperSpeed(1), 240);
  assert.equal(sniperSpeed(0.5), 200);
});

test('sniperSpeed_PowerOutOfRange_Clamped', () => {
  assert.equal(sniperSpeed(-1), 160);
  assert.equal(sniperSpeed(5), 240);
});

test('isOutOfRange_Under150m_False', () => {
  assert.equal(isOutOfRange({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: -149 }), false);
});

test('isOutOfRange_At150m_True', () => {
  assert.equal(isOutOfRange({ x: 0, y: 1, z: 0 }, { x: 0, y: 1, z: -150 }), true);
});

test('streakLength_JustFired_CappedToDistanceFlown', () => {
  assert.equal(streakLength(0), 0);
  assert.equal(streakLength(1.5), 1.5);
  assert.equal(streakLength(40), SNIPER.streakLength);
});

test('SNIPER_Tuning_MatchesSpec', () => {
  assert.equal(SNIPER.mass, 1.2);
  assert.equal(SNIPER.radius, 0.1);
});

const near = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);

test('sniperAimPoint_WithHit_ReturnsHit', () => {
  const p = sniperAimPoint({ x: 0, y: 2, z: 0 }, { x: 0, y: 0, z: -1 }, { x: 0, y: 2, z: -12 });
  assert.deepEqual(p, { x: 0, y: 2, z: -12 });
});
test('sniperAimPoint_NoHitPointingDown_GroundPoint', () => {
  const d = Math.SQRT1_2;
  const p = sniperAimPoint({ x: 0, y: 5, z: 0 }, { x: 0, y: -d, z: -d }, null);
  near(p.x, 0); near(p.y, 0); near(p.z, -5);
});
test('sniperAimPoint_NoHitLevel_CullDistanceAlongRay', () => {
  const p = sniperAimPoint({ x: 1, y: 2, z: 3 }, { x: 0, y: 0, z: -1 }, null);
  near(p.x, 1); near(p.y, 2); near(p.z, 3 - SNIPER.cullDistance);
});
test('sniperAimPoint_GroundBeyondCull_CullDistanceAlongRay', () => {
  const dy = -0.001, dz = -Math.sqrt(1 - dy * dy);
  const p = sniperAimPoint({ x: 0, y: 2, z: 0 }, { x: 0, y: dy, z: dz }, null);
  near(Math.hypot(p.x, p.y - 2, p.z), SNIPER.cullDistance, 1e-6);
});
test('sniperLaunchDir_PointsAtAim_UnitLength', () => {
  const v = sniperLaunchDir({ x: 0.6, y: 1, z: 0 }, { x: 0, y: 2, z: -20 });
  near(Math.hypot(v.x, v.y, v.z), 1);
  const t = 20 / -v.z;   // scale to reach z = -20
  near(0.6 + v.x * t, 0); near(1 + v.y * t, 2);
});
test('sniperLaunchDir_SamePoint_ForwardFallback', () => {
  assert.deepEqual(sniperLaunchDir({ x: 1, y: 1, z: 1 }, { x: 1, y: 1, z: 1 }), { x: 0, y: 0, z: -1 });
});
