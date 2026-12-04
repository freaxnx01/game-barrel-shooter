import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MATCH, TEMPLATES, playableTemplates, clampCount, buildRound, playEnd, settledDestroyed, compareResults, combinationWinner,
  createDuel, recordResult, bothDone, nextStep, boardStep, standings, starterOf, formatSeconds, overdue, fallbackResult, wireResult } from '../match/rounds.js';
import { parseMessage } from '../net/netcodec.js';
import { RANDOM } from '../ui/random-mode.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const R = (destroyed, shots, ms, down = 10, total = 10) => ({ destroyed, shots, ms, down, total });
const base = { scoring: 'shots', mode: 'barrels', shots: 0, down: 0, total: 21, towerFell: false, elapsedMs: 0, sinceShotMs: 0 };
const played = (scoring, rows) => rows.reduce((d, [a, b], k) => recordResult(recordResult(d, k, 0, a), k, 1, b), createDuel({ scoring, pairs: rows.map(() => ({})) }));

test('TEMPLATES_Each_FiveToTenPairsNoExcludedWeapon', () => {
  for (const tpl of TEMPLATES) {
    assert.ok(tpl.pairs.length >= MATCH.minPairs && tpl.pairs.length <= MATCH.maxPairs, tpl.id);
    for (const [, w] of tpl.pairs) assert.ok(!RANDOM.excludedWeapons.includes(w), `${tpl.id} ${w}`);
  }
});
test('playableTemplates_IndexHtml_TargetsAndWeaponsExist', () => {
  const playable = playableTemplates([...html.matchAll(/data-mode="([a-z]+)"/g)].map((m) => m[1]));
  assert.ok(playable.length >= 4);
  for (const tpl of playable) for (const [, w] of tpl.pairs) assert.match(html, new RegExp(`data-type="${w}"`), `${tpl.id} ${w}`);
});
test('playableTemplates_MissingTarget_Dropped', () => {
  assert.deepEqual(playableTemplates(['barrels', 'woodbarrels', 'cards', 'bowling', 'cones', 'tyres', 'domino']).map((t) => t.id), ['warmup']);
});
test('clampCount_OutOfRange_ClampedOrDefault', () => {
  assert.deepEqual([3, 12, 8, 'x'].map(clampCount), [5, 10, 8, MATCH.defaultCount]);
});
test('buildRound_Template_PairsOrThrows', () => {
  assert.deepEqual(buildRound({ source: 'warmup' })[0], { target: 'barrels', weapon: 'basketball' });
  assert.throws(() => buildRound({ source: 'nope' }), /duel: unknown combinations nope/);
});
test('buildRound_Random_ClampedCountNoRepeatsInARow', () => {
  const pairs = buildRound({ source: 'random', count: 40, targets: ['a', 'b', 'c'], weapons: ['x', 'y'], rng: seeded(3) });
  assert.equal(pairs.length, 10);
  for (let i = 1; i < pairs.length; i++) { assert.notEqual(pairs[i].target, pairs[i - 1].target); assert.notEqual(pairs[i].weapon, pairs[i - 1].weapon); }
});
test('playEnd_Cases', () => {
  assert.equal(playEnd({ ...base, shots: 3, down: 5, elapsedMs: 9000 }), null);
  assert.equal(playEnd({ ...base, down: 17 }), null);   // #135: 80 % no longer ends the turn (was { destroyed: true })
  assert.deepEqual(playEnd({ ...base, down: 19 }), { destroyed: true });
  assert.deepEqual(playEnd({ ...base, mode: 'jenga', total: 54, towerFell: true }), { destroyed: true });
  assert.deepEqual(playEnd({ ...base, elapsedMs: MATCH.timeLimitMs }), { destroyed: false });
  assert.equal(playEnd({ ...base, shots: MATCH.shotLimit, sinceShotMs: 500 }), null);
  assert.deepEqual(playEnd({ ...base, shots: MATCH.shotLimit, sinceShotMs: MATCH.settleMs }), { destroyed: false });
  assert.equal(playEnd({ ...base, scoring: 'clock', shots: 99, sinceShotMs: 9999 }), null);
});
// #135: pieces that fall while the collapse settles count
test('settledDestroyed_DestroyedAtTheEnd_StaysDestroyed', () => {
  assert.equal(settledDestroyed({ destroyed: true, mode: 'barrels', down: 19, total: 21, towerFell: false }), true);
});
test('settledDestroyed_LimitReachedThenMoreFell_Destroyed', () => {
  assert.equal(settledDestroyed({ destroyed: false, mode: 'barrels', down: 19, total: 21, towerFell: false }), true);
  assert.equal(settledDestroyed({ destroyed: false, mode: 'jenga', down: 3, total: 54, towerFell: true }), true);
});
test('settledDestroyed_LimitReachedStillBelow_NotDestroyed', () => {
  assert.equal(settledDestroyed({ destroyed: false, mode: 'barrels', down: 18, total: 21, towerFell: false }), false);
});
test('compareResults_Order', () => {
  assert.ok(compareResults('shots', R(true, 9, 90000), R(false, 1, 1000, 9, 10)) < 0);
  assert.ok(compareResults('shots', R(false, 15, 1, 6, 10), R(false, 15, 1, 5, 10)) < 0);
  assert.ok(compareResults('shots', R(true, 3, 30000), R(true, 4, 9000)) < 0);
  assert.ok(compareResults('shots', R(true, 3, 9000), R(true, 3, 9500)) < 0);
  assert.ok(compareResults('clock', R(true, 9, 9000), R(true, 2, 9500)) < 0);
  assert.equal(combinationWinner('shots', [R(true, 3, 9000), R(true, 3, 9000)]), null);
});
test('nextStep_GoThenFinal', () => {
  let d = recordResult(createDuel({ scoring: 'shots', pairs: [{}, {}] }), 0, 0, R(true, 3, 9000));
  assert.equal(bothDone(d, 0), false); assert.equal(nextStep(d, 0), null);
  d = recordResult(d, 0, 1, R(true, 4, 9000));
  assert.deepEqual(nextStep(d, 0), { go: 1 });
  d = recordResult(recordResult(d, 1, 0, R(true, 1, 1)), 1, 1, R(true, 1, 1));
  assert.deepEqual(nextStep(d, 1), { final: true });
});
test('recordResult_DuplicateOrBadIndex_Ignored', () => {
  const d = recordResult(createDuel({ scoring: 'shots', pairs: [{}] }), 0, 0, R(true, 2, 1000));
  assert.equal(recordResult(d, 0, 0, R(true, 1, 1)).results[0][0].shots, 2);
  assert.equal(recordResult(d, 5, 1, R(true, 1, 1)), d);
  assert.equal(recordResult(d, 0, 2, R(true, 1, 1)), d);
});
test('standings_LevelEverything_Draw', () => {
  const s = standings(played('shots', [[R(true, 2, 9000), R(true, 3, 9000)], [R(true, 5, 9000), R(true, 4, 9000)]]));
  assert.deepEqual(s, { points: [1, 1], shots: [7, 7], ms: [18000, 18000], winner: null });
});
test('standings_LevelPoints_FewerShotsThenTime', () => {
  assert.equal(standings(played('shots', [[R(true, 2, 9000), R(true, 3, 9000)], [R(true, 6, 9000), R(true, 4, 9000)]])).winner, 1);
  assert.equal(standings(played('clock', [[R(true, 2, 8000), R(true, 2, 9000)], [R(true, 2, 9500), R(true, 2, 9000)]])).winner, 0);
});
test('starterOf_Alternates', () => assert.deepEqual([0, 1, 2, 3].map(starterOf), [0, 1, 0, 1]));
test('formatSeconds_LocaleDecimal', () => {
  assert.equal(formatSeconds(12345, 'en-US'), '12.3');
  assert.equal(formatSeconds(12345, 'de-DE'), '12,3');
});

// online (#122 phase 4): the host's watchdog and the result that stands in for a missing one
test('overdue_PastLimitSettleGrace_True', () => {
  const limit = MATCH.timeLimitMs + MATCH.settleMs + MATCH.graceMs;
  assert.equal(overdue(1000, 1000 + limit), false);
  assert.equal(overdue(1000, 1001 + limit), true);
});
test('fallbackResult_LastProgress_NotDestroyedAtLimit', () => {
  assert.deepEqual(fallbackResult({ k: 0, shots: 4, down: 9, total: 21, ms: 5 }), { destroyed: false, shots: 4, down: 9, total: 21, ms: MATCH.timeLimitMs });
  assert.deepEqual(fallbackResult(null), { destroyed: false, shots: 0, down: 0, total: 1, ms: MATCH.timeLimitMs });
});
// both devices record exactly what goes over the wire, so both compute the same standings
test('wireResult_RoundsMsClampsShots_ParsesAsDone', () => {
  assert.deepEqual(wireResult({ destroyed: true, shots: 3, ms: 9123.6, down: 19, total: 21, extra: 1 }), { destroyed: true, shots: 3, ms: 9124, down: 19, total: 21 });
  assert.equal(wireResult({ destroyed: false, shots: 1500, ms: 1, down: 0, total: 5 }).shots, 999);
  const ctx = { targets: new Set(), weapons: new Set(), sources: new Set() };
  const msg = { type: 'done', k: 2, ...wireResult({ destroyed: false, shots: 2000, ms: 119999.7, down: 3, total: 9 }) };
  assert.deepEqual(parseMessage(JSON.stringify(msg), ctx), msg);
});
// both ✗: only the share of pieces down decides; the same share is a draw, in both scorings (tries and time do not count)
test('combinationWinner_BothNotDestroyed_HigherShareElseDraw', () => {
  for (const scoring of ['shots', 'clock']) {
    assert.equal(combinationWinner(scoring, [R(false, 15, 120000, 3, 10), R(false, 2, 5000, 6, 10)]), 1, scoring);
    assert.equal(combinationWinner(scoring, [R(false, 2, 5000, 5, 10), R(false, 15, 120000, 10, 20)]), null, scoring);
    assert.equal(compareResults(scoring, R(false, 1, 1000, 0, 21), R(false, 15, 120000, 0, 54)), 0, scoring);
  }
  assert.deepEqual(standings(played('clock', [[R(false, 1, 9000, 2, 10), R(false, 9, 1000, 2, 10)]])).points, [0, 0]);
});

// #142: random rounds only draw pairs that fit; templates are not filtered (test/pair-fit.test.mjs checks them)
test('buildRound_RandomWithFits_OnlyFittingPairs', () => {
  const ok = { a: ['x'], b: ['y'], c: ['x', 'y'] };
  const fits = (t, w) => ok[t].includes(w);
  const pairs = buildRound({ source: 'random', count: 10, targets: ['a', 'b', 'c'], weapons: ['x', 'y'], rng: seeded(5), fits });
  for (const p of pairs) assert.ok(fits(p.target, p.weapon), `${p.target}+${p.weapon}`);
});
test('buildRound_TemplateWithFits_Unfiltered', () => {
  assert.deepEqual(buildRound({ source: 'warmup', fits: () => false })[0], { target: 'barrels', weapon: 'basketball' });
});
test('rounds_ImportsPairFit', () => {
  assert.match(readFileSync(new URL('../match/rounds.js', import.meta.url), 'utf8'), /import \{ fits as pairFits \} from '\.\.\/ui\/pair-fit\.js';/);
});

// #154: online the board of a pair waits for both players' Next
test('boardStep_WaitsForBothMarks_ThenNextStep', () => {
  const pairs = [{ target: 'barrels', weapon: 'basketball' }, { target: 'cards', weapon: 'tennisball' }];
  const r = { destroyed: true, shots: 3, ms: 9000, down: 21, total: 21 };
  let d = createDuel({ scoring: 'shots', pairs });
  d = recordResult(recordResult(d, 0, 0, r), 0, 1, r);
  assert.equal(boardStep(d, 0, [false, false]), null);
  assert.equal(boardStep(d, 0, [true, false]), null);
  assert.equal(boardStep(d, 0, [false, true]), null);
  assert.deepEqual(boardStep(d, 0, [true, true]), { go: 1 });
  d = recordResult(recordResult(d, 1, 0, r), 1, 1, r);
  assert.deepEqual(boardStep(d, 1, [true, true]), { final: true });
});
test('boardStep_MissingResult_NoStepEvenWithBothMarks', () => {
  const d = recordResult(createDuel({ scoring: 'clock', pairs: [{ target: 'barrels', weapon: 'basketball' }] }), 0, 0, { destroyed: false, shots: 1, ms: 1, down: 0, total: 21 });
  assert.equal(boardStep(d, 0, [true, true]), null);
});
test('MATCH_NoBoardTimer', () => assert.equal('boardMs' in MATCH, false));
