// #166: the turn overlay over the play area (Go button, countdown, "You are done: …") must not show
// its done notice half behind the board: while the board is open the overlay text is hidden, and
// opening the board repaints the overlay. Local and online contest.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { turnOverlay } from '../match/rounds.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fnBody = (name) => { const i = html.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return html.slice(i, html.indexOf('\n}', i)); };

test('turnOverlay_OnlineWaitingForTheOther_ShowsTheDoneNotice', () => {
  assert.deepEqual(turnOverlay({ online: true, phase: 'wait', count: '' }), { shown: true, text: 'done', go: false, count: false });
});
test('turnOverlay_OnlineBoardOpen_HidesTheDoneNotice', () => {
  assert.deepEqual(turnOverlay({ online: true, phase: 'board', count: '' }), { shown: false, text: null, go: false, count: false });
});
test('turnOverlay_LocalBoardOpen_HidesEverything', () => {
  assert.deepEqual(turnOverlay({ online: false, phase: 'board', count: '' }), { shown: false, text: null, go: false, count: false });
});
test('turnOverlay_LocalTurn_ShowsTheGoButton', () => {
  assert.deepEqual(turnOverlay({ online: false, phase: 'turn', count: '' }), { shown: true, text: 'turn', go: true, count: false });
});
test('turnOverlay_Countdown_ShowsOnlyTheCount', () => {
  assert.deepEqual(turnOverlay({ online: true, phase: 'countdown', count: '3' }), { shown: true, text: null, go: false, count: true });
});
test('indexHtml_PaintTurnOverlay_FromTheRule', () => {
  assert.match(fnBody('paintTurnOverlay'), /turnOverlay\(\{ online: DUEL\.online, phase: DUEL\.phase, count: duelCount \}\)/);
});
test('indexHtml_ShowBoard_RepaintsTheTurnOverlay', () => {
  const body = fnBody('showBoard');
  assert.ok(body.indexOf("DUEL.phase = 'board';") < body.indexOf('paintTurnOverlay();'), 'repaint after the phase change');
});
