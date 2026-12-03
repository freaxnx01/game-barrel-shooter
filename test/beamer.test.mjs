import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BEAMER, beamPhase, beamScale, landingPoint, sparkAlpha } from '../weapons/beamer.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const home = { x: 1, y: 2, z: -6 };

test('BEAMER_Spec_Values', () => {
  assert.deepEqual(BEAMER, { dissolve: 0.35, reform: 0.35, lift: 2.5, clearance: 0.75, jitter: 0.15, sparks: 48, sparkRise: 1.5, spin: 2 });
});
test('beamPhase_DissolveThenReformThenDone', () => {
  assert.equal(beamPhase(0), 'dissolve'); assert.equal(beamPhase(0.349), 'dissolve');
  assert.equal(beamPhase(0.35), 'reform'); assert.equal(beamPhase(0.699), 'reform');
  assert.equal(beamPhase(0.7), 'done'); assert.equal(beamPhase(5), 'done');
});
test('beamScale_ShrinksToZeroThenGrowsBack', () => {
  close(beamScale(0), 1); close(beamScale(0.175), 0.5); close(beamScale(0.35), 0);
  close(beamScale(0.525), 0.5); close(beamScale(0.7), 1); close(beamScale(9), 1);
});
test('landingPoint_LiftAboveHome_WhenTheObjectIsLow', () => {
  const p = landingPoint(home, 0, 2, () => 0.5);
  close(p.x, 1); close(p.z, -6); close(p.y, 2 + 2.5 * 2);
});
test('landingPoint_ClearanceAboveTheObjectTop_WhenThatIsHigher', () => {
  const p = landingPoint(home, 12, 2, () => 0.5);
  close(p.y, 12 + 0.75 * 2);
});
test('landingPoint_JitterWithinBounds_AndSeededByRng', () => {
  const a = landingPoint(home, 0, 1, () => 0), b = landingPoint(home, 0, 1, () => 1);
  close(a.x, 1 - 0.15); close(a.z, -6 - 0.15); close(b.x, 1 + 0.15); close(b.z, -6 + 0.15);
});
test('sparkAlpha_FullAtEachStart_GoneAtEachEnd', () => {
  close(sparkAlpha(0), 1); close(sparkAlpha(0.35), 1); close(sparkAlpha(0.175), 0.5); close(sparkAlpha(0.7), 0); close(sparkAlpha(1), 0);
});
