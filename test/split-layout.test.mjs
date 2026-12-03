import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fullRect, halfRect, toNdc, frameSize, frameDue } from '../ui/split-layout.js';

test('halfRect_Landscape_LeftRightCoverWidth', () => {
  assert.deepEqual(halfRect(1281, 720, 'left'), { x: 0, y: 0, w: 640, h: 720 });
  assert.deepEqual(halfRect(1281, 720, 'right'), { x: 640, y: 0, w: 641, h: 720 });
});
test('halfRect_Portrait_TopAndBottom', () => {
  assert.deepEqual(halfRect(390, 844, 'left'), { x: 0, y: 0, w: 390, h: 422 });
  assert.deepEqual(halfRect(390, 844, 'right'), { x: 0, y: 422, w: 390, h: 422 });
});
test('halfRect_UnknownSide_Throws', () => assert.throws(() => halfRect(10, 10, 'top'), /split: unknown side top/));
test('toNdc_FullRect_OldWindowMaths', () => assert.deepEqual(toNdc(320, 180, fullRect(1280, 720)), { x: (320 / 1280) * 2 - 1, y: -(180 / 720) * 2 + 1 }));
test('toNdc_RightHalfCentre_Zero', () => assert.deepEqual(toNdc(960, 360, halfRect(1280, 720, 'right')), { x: 0, y: 0 }));
test('frameSize_ScaledDownNeverUp', () => {
  assert.deepEqual(frameSize(640, 720, 320), { w: 320, h: 360 });
  assert.deepEqual(frameSize(200, 100, 320), { w: 200, h: 100 });
});
test('frameDue_AfterInterval', () => { assert.equal(frameDue(1500, 1000, 500), true); assert.equal(frameDue(1499, 1000, 500), false); });
