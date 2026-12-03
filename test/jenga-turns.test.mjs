// #141: online Jenga turn rules (match/jenga-turns.js). Pure.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { JTURN, ONLINE_GAMES, createJengaMatch, jengaTurnStep, mayHold, timeLeftMs, turnChanged, turnMessage, overMessage } from '../match/jenga-turns.js';
import { SETTLE } from '../ui/random-mode.js';

const start = (first = 0) => createJengaMatch({ first, now: 1000, out: 0 });
const quiet = { fallen: false, maxSpeed: 0 };
const step = (s, now, out, extra = {}) => jengaTurnStep(s, { now, out, ...quiet, ...extra });

test('createJengaMatch_FirstPlayerMoves_NothingOutSameState', () => {
  assert.equal(JTURN.limitMs, 60000);
  assert.deepEqual([...ONLINE_GAMES], ['contest', 'jenga']);
  const s = start(1);
  assert.deepEqual(s, { n: 0, player: 1, phase: 'move', turnAt: 1000, out: 0, settle: null, loser: null, why: null });
  assert.equal(step(s, 5000, 0), s);
});
test('move_BlockOut_Settles', () => {
  const s = step(start(), 5000, 1);
  assert.equal(s.phase, 'settle'); assert.equal(s.out, 1); assert.equal(s.player, 0);
  assert.equal(mayHold(s, 0), false);
});
test('settle_Quiet_NextPlayerMoves', () => {
  let s = step(start(), 5000, 1);
  s = step(s, 5000 + SETTLE.quietMs - 1, 1);
  assert.equal(s.phase, 'settle');
  s = step(s, 5000 + SETTLE.quietMs, 1);
  assert.deepEqual({ n: s.n, player: s.player, phase: s.phase, turnAt: s.turnAt, out: s.out }, { n: 1, player: 1, phase: 'move', turnAt: 5000 + SETTLE.quietMs, out: 1 });
});
test('settle_MovingOrMoreOut_Waits_CapEnds', () => {
  let s = step(start(), 5000, 1);
  s = step(s, 5800, 1, { maxSpeed: 1 });
  s = step(s, 6500, 2);                       // a second block came out: still settling, out follows
  assert.equal(s.phase, 'settle'); assert.equal(s.out, 2);
  s = step(s, 5000 + SETTLE.capMs, 2, { maxSpeed: 1 });
  assert.equal(s.phase, 'move'); assert.equal(s.player, 1);
});
test('move_TimeUp_CurrentPlayerLoses', () => {
  const s = start(1);
  assert.equal(step(s, 1000 + JTURN.limitMs - 1, 0).phase, 'move');
  const over = step(s, 1000 + JTURN.limitMs, 0);
  assert.deepEqual({ phase: over.phase, loser: over.loser, why: over.why }, { phase: 'over', loser: 1, why: 'time' });
});
test('fallen_AnyPhase_MoverLoses_FirstCheck', () => {
  assert.equal(step(start(0), 2000, 1, { fallen: true }).loser, 0);      // fall wins over "out"
  const settling = step(start(0), 2000, 1);
  const over = step(settling, 2500, 3, { fallen: true });
  assert.deepEqual({ phase: over.phase, loser: over.loser, why: over.why }, { phase: 'over', loser: 0, why: 'fell' });
});
test('over_Stays_NobodyHolds', () => {
  const over = step(start(), 2000, 0, { fallen: true });
  assert.equal(step(over, 9e9, 5), over);
  assert.equal(mayHold(over, 0), false);
  assert.equal(mayHold(start(0), 0), true); assert.equal(mayHold(start(0), 1), false);
});
test('timeLeftMs_MoveCountsDown_SettleFrozen_turnChanged', () => {
  const s = start();
  assert.equal(timeLeftMs(s, 11000), JTURN.limitMs - 10000);
  assert.equal(timeLeftMs(s, 1e9), 0);
  const settling = step(s, 31000, 1);
  assert.equal(timeLeftMs(settling, 99999), JTURN.limitMs - 30000);
  assert.equal(turnChanged(s, s), false); assert.equal(turnChanged(s, settling), true);
});
test('turnMessage_And_overMessage', () => {
  assert.deepEqual(turnMessage(start(1), 11000), { type: 'jturn', n: 0, player: 1, phase: 'move', left: 50000, out: 0 });
  const over = step(start(1), 2000, 0, { fallen: true });
  assert.deepEqual(overMessage(over), { type: 'jover', loser: 1, why: 'fell' });
});
