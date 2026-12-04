import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fullRect, halfRect, toNdc, frameSize, frameDue, FRAME, nextFrameQuality } from '../ui/split-layout.js';
import { FRAME_MAX } from '../net/netcodec.js';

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

// #155: sharper, more frequent frames of the other player with a JPEG quality that follows the frame size
test('FRAME_InTheDecidedRange_BudgetWellUnderFrameMax', () => {
  assert.ok(FRAME.w >= 480 && FRAME.w <= 640, `w ${FRAME.w}`);
  const perSecond = 1000 / FRAME.ms;
  assert.ok(perSecond >= 3 && perSecond <= 4, `rate ${perSecond}`);
  assert.ok(FRAME.budget * 2 <= FRAME_MAX, 'a frame twice the budget still passes isJpegFrame');
  assert.ok(FRAME.qMin < FRAME.q && FRAME.q < FRAME.qMax);
  assert.equal(FRAME.tailMs, 2000);
  assert.ok(Object.isFrozen(FRAME));
});
test('nextFrameQuality_OverBudget_OneStepDown', () => {
  assert.equal(nextFrameQuality(0.6, FRAME.budget + 1), 0.55);
  assert.equal(nextFrameQuality(0.6, FRAME_MAX + 1), 0.55);
});
test('nextFrameQuality_FarUnderBudget_OneStepUp', () => {
  assert.equal(nextFrameQuality(0.6, FRAME.budget * 0.6 - 1), 0.65);
});
test('nextFrameQuality_InTheBand_Unchanged', () => {
  for (const bytes of [FRAME.budget * 0.6, FRAME.budget * 0.8, FRAME.budget]) assert.equal(nextFrameQuality(0.6, bytes), 0.6);
});
test('nextFrameQuality_NeverLeavesMinMax_NoDrift', () => {
  let q = FRAME.q;
  for (let i = 0; i < 20; i++) q = nextFrameQuality(q, FRAME_MAX);
  assert.equal(q, FRAME.qMin);
  for (let i = 0; i < 20; i++) q = nextFrameQuality(q, 1);
  assert.equal(q, FRAME.qMax);
  assert.equal(String(q).length <= 4, true, String(q));
});
