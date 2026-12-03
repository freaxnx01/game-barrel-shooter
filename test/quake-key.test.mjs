import test from 'node:test';
import assert from 'node:assert/strict';
import { SHIFT_QUAKE_DELAY_MS, SHIFT_IDLE, shiftAfter, quakeShouldStart } from '../ui/quake-key.js';

const down = (key, extra = {}) => ({ type: 'keydown', key, ...extra });
const up = (key) => ({ type: 'keyup', key });
const run = (steps) => steps.reduce((s, [ev, t]) => shiftAfter(s, ev, t), SHIFT_IDLE);

test('SHIFT_QUAKE_DELAY_MS_Decision_About200', () => { assert.equal(SHIFT_QUAKE_DELAY_MS, 200); });

test('quakeShouldStart_Idle_False', () => { assert.equal(quakeShouldStart(SHIFT_IDLE, 10_000), false); });
test('quakeShouldStart_ShiftAloneBeforeDelay_False', () => {
  assert.equal(quakeShouldStart(run([[down('Shift'), 1000]]), 1199), false);
});
test('quakeShouldStart_ShiftAloneAtDelay_True', () => {
  const s = run([[down('Shift'), 1000]]);
  assert.equal(quakeShouldStart(s, 1200), true);
  assert.equal(quakeShouldStart(s, 2000), true);
});
test('quakeShouldStart_OtherKeyWithinDelay_NoQuakeForThisPress', () => {
  const s = run([[down('Shift'), 1000], [down('?'), 1050], [up('?'), 1100]]);
  assert.equal(quakeShouldStart(s, 1200), false);
  assert.equal(quakeShouldStart(s, 5000), false);   // holding Shift on does not bring it back
});
test('quakeShouldStart_OtherKeyAfterDelay_StillStarts', () => {
  const s = run([[down('Shift'), 1000], [down('a'), 1300]]);
  assert.equal(quakeShouldStart(s, 1300), true);   // the quake was already due; a later key does not cancel it
});
test('quakeShouldStart_AutoRepeatShift_KeepsFirstDownTime', () => {
  const s = run([[down('Shift'), 1000], [down('Shift', { repeat: true }), 1150], [down('Shift'), 1180]]);
  assert.equal(quakeShouldStart(s, 1200), true);
});
test('shiftAfter_ShiftUp_BackToIdle', () => {
  const s = run([[down('Shift'), 1000], [down('?'), 1050], [up('Shift'), 1100]]);
  assert.deepEqual(s, SHIFT_IDLE);
  assert.equal(quakeShouldStart(run([[down('Shift'), 1000], [down('?'), 1050], [up('Shift'), 1100], [down('Shift'), 2000]]), 2200), true);   // the next press counts again
});
test('shiftAfter_Started_DoesNotStartTwice', () => {
  const s = shiftAfter(run([[down('Shift'), 1000]]), { type: 'started' }, 1200);
  assert.equal(quakeShouldStart(s, 1300), false);
});
test('shiftAfter_OtherKeysWithoutShift_StayIdle', () => {
  assert.deepEqual(run([[down('?'), 1000], [up('?'), 1100]]), SHIFT_IDLE);
});
test('shiftAfter_DoesNotMutateState', () => {
  const s = run([[down('Shift'), 1000]]);
  const copy = { ...s };
  shiftAfter(s, down('?'), 1050);
  assert.deepEqual(s, copy);
});

// Wiring in index.html
import { readFileSync } from 'node:fs';
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('indexHtml_ShiftQuake_GoesThroughTheDelay', () => {
  assert.match(html, /import \{ SHIFT_IDLE, shiftAfter, quakeShouldStart \} from '\.\/ui\/quake-key\.js';/);
  assert.ok(!/e\.key === 'Shift' && !quakeActive\) \{ quakeActive = true/.test(html), 'Shift keydown no longer starts the quake at once');
  assert.match(html, /if \(!quakeActive && quakeShouldStart\(shiftState, now\)\) \{/);
  assert.match(html, /if \(e\.key === 'Shift'\) quakeActive = false;/);   // letting go still stops it
});
test('indexHtml_ShiftQuake_SkipsContestTypingAndAutoPlay', () => {
  assert.match(html, /if \(e\.key === 'Shift' && \(inDuel\(\) \|\| isTyping\(e\) \|\| autoPlay\)\) return;/);
});
