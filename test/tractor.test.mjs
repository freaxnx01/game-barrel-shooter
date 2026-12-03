import { test } from 'node:test';
import assert from 'node:assert/strict';
import { TRACTOR, grabDistance, beamEnd, reelDistance, tractorForce, beamOpacity } from '../weapons/tractor.js';
import { HUM, humStrain } from '../audio/tractor-hum.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const len = (f) => Math.hypot(f.x, f.y, f.z);

test('TRACTOR_Spec_Values', () => {
  assert.deepEqual(TRACTOR, { stiffness: 30, maxForce: 600, damping: 0.85, reelSpeed: 4, minDist: 2.5, maxDist: 40, g: 9.82 });
});
test('grabDistance_ClampedToMinAndMax', () => {
  close(grabDistance({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -10 }), 10);
  close(grabDistance({ x: 0, y: 0, z: 0 }, { x: 1, y: 0, z: 0 }), TRACTOR.minDist);
  close(grabDistance({ x: 0, y: 0, z: 0 }, { x: 0, y: 0, z: -99 }), TRACTOR.maxDist);
});
test('beamEnd_AlongTheRay', () => {
  assert.deepEqual(beamEnd({ x: 1, y: 2, z: 3 }, { x: 0, y: 0, z: -1 }, 5), { x: 1, y: 2, z: -2 });
});
test('reelDistance_ShortensWhileReeling_NeverBelowMin', () => {
  close(reelDistance(6, 0.5, true), 4); close(reelDistance(6, 0.5, false), 6);
  close(reelDistance(2.6, 1, true), TRACTOR.minDist); close(reelDistance(2.5, 1, true), TRACTOR.minDist);
});
test('tractorForce_AtTheEnd_HoldsAgainstGravityOnly', () => {
  const f = tractorForce({ x: 0, y: 3, z: 0 }, { x: 0, y: 3, z: 0 }, 2);
  close(f.x, 0); close(f.y, 2 * TRACTOR.g); close(f.z, 0); close(f.strain, 2 * TRACTOR.g / TRACTOR.maxForce);
});
test('tractorForce_BelowTheEnd_PullsUpProportionally', () => {
  const f = tractorForce({ x: 0, y: 3, z: 0 }, { x: 0, y: 2, z: 0 }, 2);
  close(f.y, 2 * TRACTOR.stiffness * 1 + 2 * TRACTOR.g);
});
test('tractorForce_HeavyPiece_CappedAtMaxForce_StrainAboveOne', () => {
  const f = tractorForce({ x: 0, y: 5, z: 0 }, { x: 0, y: 0.5, z: 0 }, 100);
  close(len(f), TRACTOR.maxForce); assert.ok(f.strain > 1); assert.ok(f.y < 100 * TRACTOR.g, 'cannot lift');
});
test('beamOpacity_DimsWithStrain_Pulses', () => {
  close(beamOpacity(0, 0), 0.35); close(beamOpacity(1, 0), 0.175); close(beamOpacity(5, 0), 0.175);
  close(beamOpacity(0, 1 / 24), 0.35 + 0.08);
});
test('humStrain_LouderAndHigherWithStrain_CappedAtOne', () => {
  assert.deepEqual(humStrain(0), { gain: HUM.baseGain, detune: 0 });
  assert.deepEqual(humStrain(1), { gain: HUM.baseGain + HUM.extraGain, detune: HUM.maxDetune });
  assert.deepEqual(humStrain(3), humStrain(1));
});
