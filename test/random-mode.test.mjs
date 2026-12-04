import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RANDOM, SETTLE, VARIES, pickOther, weaponPool, nextPair, downNeeded, isDestroyed, manualPickEnds, settleDone, startSettle, settleStep, standingMaxSpeed,
  objectPool, hasNewObjects, NEW_ONLY_KEY, loadNewOnly, saveNewOnly } from '../ui/random-mode.js';

const fixed = (v) => () => v;
const sequence = (...vs) => { let i = 0; return () => vs[i++ % vs.length]; };
// small seeded LCG, so a long run is repeatable
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };

test('pickOther_RngZero_FirstItemThatIsNotLast', () => {
  assert.equal(pickOther(['a', 'b', 'c'], 'a', fixed(0)), 'b');
});
test('pickOther_RngJustBelowOne_LastItem', () => {
  assert.equal(pickOther(['a', 'b', 'c'], 'a', fixed(0.999)), 'c');
});
test('pickOther_LastInPool_NeverReturnsLast', () => {
  for (const v of [0, 0.2, 0.4, 0.6, 0.8, 0.999]) assert.notEqual(pickOther(['a', 'b', 'c'], 'b', fixed(v)), 'b');
});
test('pickOther_LastNotInPool_WholePoolReachable', () => {
  assert.equal(pickOther(['a', 'b'], 'x', fixed(0)), 'a');
  assert.equal(pickOther(['a', 'b'], undefined, fixed(0.999)), 'b');
});
test('pickOther_PoolOfOne_ReturnsItEvenIfLast', () => {
  assert.equal(pickOther(['a'], 'a', fixed(0.5)), 'a');
});
test('pickOther_EmptyPool_Throws', () => {
  assert.throws(() => pickOther([], 'a', fixed(0)), /random mode: empty pool/);
});

test('weaponPool_AllVisible_DropsExcludedKeepsOrder', () => {
  assert.deepEqual(weaponPool(['basketball', 'paintball', 'bomb', 'magneto', 'harpoon', 'net', 'sniper']), ['basketball', 'bomb', 'sniper']);
});
test('weaponPool_VisibleSubset_OnlyVisible', () => {
  assert.deepEqual(weaponPool(['basketball', 'bomb', 'sniper'], ['sniper', 'basketball']), ['basketball', 'sniper']);
});
test('weaponPool_OnlyExcludedVisible_FallsBackToVisible', () => {
  assert.deepEqual(weaponPool(['basketball', 'paintball', 'net'], ['paintball', 'net']), ['paintball', 'net']);
});
test('weaponPool_ChargesAndSniper_StayInThePool', () => {
  assert.deepEqual(weaponPool(['remotecharge', 'cutcharge', 'timedcharge', 'sniper']), ['remotecharge', 'cutcharge', 'timedcharge', 'sniper']);
});

test('nextPair_TargetThenWeapon_UsesRngInThatOrder', () => {
  const pair = nextPair({ targets: ['t1', 't2'], weapons: ['w1', 'w2'], last: undefined, rng: sequence(0, 0.999) });
  assert.deepEqual(pair, { target: 't1', weapon: 'w2' });
});
test('nextPair_WithLast_NeitherRepeats', () => {
  const pair = nextPair({ targets: ['t1', 't2'], weapons: ['w1', 'w2'], last: { target: 't1', weapon: 'w1' }, rng: fixed(0) });
  assert.deepEqual(pair, { target: 't2', weapon: 'w2' });
});
test('nextPair_500Rounds_NeverSameTargetOrWeaponTwiceInARow', () => {
  const targets = ['a', 'b', 'c', 'd'], weapons = ['x', 'y', 'z'], rng = seeded(42);
  let last = nextPair({ targets, weapons, last: undefined, rng });
  for (let i = 0; i < 500; i++) {
    const next = nextPair({ targets, weapons, last, rng });
    assert.notEqual(next.target, last.target, `round ${i}`);
    assert.notEqual(next.weapon, last.weapon, `round ${i}`);
    last = next;
  }
});
test('nextPair_500Rounds_EveryTargetAndWeaponComesUp', () => {
  const targets = ['a', 'b', 'c', 'd'], weapons = ['x', 'y', 'z'], rng = seeded(7);
  const seenT = new Set(), seenW = new Set();
  let last;
  for (let i = 0; i < 500; i++) { last = nextPair({ targets, weapons, last, rng }); seenT.add(last.target); seenW.add(last.weapon); }
  assert.equal(seenT.size, 4); assert.equal(seenW.size, 3);
});

// #135: the threshold went from 80 % to 90 % (these values changed with it)
test('downNeeded_21Barrels_19', () => assert.equal(downNeeded(21), 19));   // 0.9 * 21 = 18.900000000000002
test('downNeeded_35Pieces_32', () => assert.equal(downNeeded(35), 32));
test('downNeeded_10Pieces_9', () => assert.equal(downNeeded(10), 9));
test('downNeeded_20Pieces_18', () => assert.equal(downNeeded(20), 18));
test('downNeeded_OnePiece_1', () => assert.equal(downNeeded(1), 1));

test('isDestroyed_BelowThreshold_False', () => {
  assert.equal(isDestroyed({ mode: 'barrels', down: 18, total: 21, towerFell: false }), false);
  assert.equal(isDestroyed({ mode: 'barrels', down: 17, total: 21, towerFell: false }), false);   // 80 % no longer counts (#135)
  assert.equal(isDestroyed({ mode: 'domino', down: 31, total: 35, towerFell: false }), false);
});
test('isDestroyed_AtThreshold_True', () => {
  assert.equal(isDestroyed({ mode: 'barrels', down: 19, total: 21, towerFell: false }), true);
  assert.equal(isDestroyed({ mode: 'domino', down: 32, total: 35, towerFell: false }), true);
});
test('isDestroyed_NoPieces_False', () => {
  assert.equal(isDestroyed({ mode: 'barrels', down: 0, total: 0, towerFell: false }), false);
});
// review on PR #121: with every block pulled the tower can no longer "fall" (hasFallen() only looks at
// unpulled blocks), so Auto-Play in random mode hung; all blocks down now counts as destroyed too
test('isDestroyed_JengaAllPulledTowerStanding_True', () => {
  assert.equal(isDestroyed({ mode: 'jenga', down: 54, total: 54, towerFell: false }), true);
});
test('isDestroyed_JengaMostPulledTowerStanding_False', () => {
  assert.equal(isDestroyed({ mode: 'jenga', down: 53, total: 54, towerFell: false }), false);
});
test('isDestroyed_JengaNoBlocks_False', () => {
  assert.equal(isDestroyed({ mode: 'jenga', down: 0, total: 0, towerFell: false }), false);
});
test('isDestroyed_JengaTowerFell_True', () => {
  assert.equal(isDestroyed({ mode: 'jenga', down: 0, total: 54, towerFell: true }), true);
});

test('RANDOM_ExcludedWeapons_AreRealWeaponButtons', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  for (const w of RANDOM.excludedWeapons) assert.match(html, new RegExp(`data-type="${w}"`), w);
});
test('RANDOM_ExcludedWeapons_TractorBeamNeedsTheButtonHeld', () => {
  assert.deepEqual(RANDOM.excludedWeapons, ['paintball', 'magneto', 'harpoon', 'net', 'tractor']);
});
test('weaponPool_GravityWell_StaysInThePool', () => {   // #145: one click brings an object down
  assert.ok(weaponPool(['lightning', 'tractor', 'gravity']).includes('gravity'));
});
test('RANDOM_Threshold_NinetyPercent', () => assert.equal(RANDOM.threshold, 0.9));   // #135 (was 0.8)
// wiring in index.html (review on PR #121)
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fnBody = (name) => { const i = html.indexOf(`function ${name}(`); return html.slice(i, html.indexOf('\n}', i)); };
// #136: a manual pick ends the mode only when it picks the random side (manualPickEnds); these two
// tests pinned the old "every pick ends it" wiring and now pin randomManualPick instead
test('indexHtml_TargetClick_RandomManualPickBeforeSameTargetReturn', () => {
  const i = html.indexOf("targetEl.addEventListener('click'");
  const handler = html.slice(i, html.indexOf('});', i));
  assert.ok(handler.includes("randomManualPick('target')"));
  assert.ok(handler.indexOf("randomManualPick('target')") < handler.indexOf('btn.dataset.mode === targetMode'), 'before the same-target return');
});
test('indexHtml_WeaponHotkey_RandomManualPickEvenForCurrentWeapon', () => {
  assert.match(html, /function pickAmmo\(type\) \{ if \(!isWeaponVisible\(hiddenWeapons, type\)\) return; randomManualPick\('weapon'\); setAmmo\(type\); \}/);
  assert.ok(!html.includes('ammoType !== ammoBefore'), 'no stop-on-change check left');
});
test('indexHtml_WeaponClick_RandomManualPick', () => {
  const i = html.indexOf("ammoEl.addEventListener('click'");
  assert.ok(html.slice(i, html.indexOf('});', i)).includes("randomManualPick('weapon')"));
});
test('indexHtml_RandomManualPick_EndsOnlyOnTheRandomSide', () => {
  const body = fnBody('randomManualPick');
  assert.match(body, /if \(!randomMode\) return;/);
  assert.match(body, /manualPickEnds\(randomVary, side\)/);
  assert.match(body, /stopRandomMode\(\)/);
});
test('indexHtml_StopRandomMode_ClearsAndHidesTheBanner', () => {
  const body = fnBody('stopRandomMode');
  assert.ok(body.includes('clearTimeout(randomMsgTimer)'));
  assert.ok(body.includes('randomMsg.hidden = true'));
});
// #136: 🎲 opens a menu now, so its name says "Random mode" (was "Random object and tool")
test('indexHtml_RandomButton_HasAccessibleNameAndOpensAMenu', () => {
  const btn = /<button id="mob-random"[^>]*>/.exec(html)[0];
  assert.match(btn, /aria-label="Random mode"/);
  assert.match(btn, /data-i18n-aria="random.aria"/);
  assert.match(btn, /aria-haspopup="menu"/);
  assert.match(btn, /aria-controls="random-menu"/);
});
test('indexHtml_RandomMenu_FourVariantButtonsAndNewOnlySwitch', () => {
  const menu = /<div id="random-menu"[\s\S]*?<\/div>/.exec(html)[0];
  assert.deepEqual([...menu.matchAll(/data-vary="(\w+)"/g)].map((m) => m[1]), ['both', 'tool', 'object', 'off']);
  for (const k of ['random.both', 'random.tool', 'random.object', 'random.off', 'random.newOnly']) assert.ok(menu.includes(`data-i18n="${k}"`), k);
  assert.match(menu, /<input id="random-new-only" type="checkbox"/);
});
test('indexHtml_UpdateRandomMode_WaitsForTheSettleBeforeTheBanner', () => {
  const body = fnBody('updateRandomMode');
  assert.match(body, /settleStep\(/);
  assert.ok(body.indexOf('settleStep(') < body.indexOf("tr('random.destroyed')"), 'settle before the banner');
});
test('indexHtml_NextRandomPair_PassesVaryAndTheObjectPool', () => {
  const body = fnBody('nextRandomPair');
  assert.match(body, /vary: randomVary/);
  assert.match(body, /objectPool\(shownTargets\(\), \{ newOnly: randomNewOnly, today: todayIso\(\), added: TARGETS_ADDED \}\)/);
});
const late = seeded(5);

test('VARIES_BothToolObject', () => assert.deepEqual(VARIES, ['both', 'tool', 'object']));

// #136: one side random, the other fixed (the current selection)
test('nextPair_VaryTool_KeepsTheObjectChangesTheTool', () => {
  const pair = nextPair({ targets: ['t1', 't2'], weapons: ['w1', 'w2'], last: { target: 't1', weapon: 'w1' }, rng: fixed(0), vary: 'tool' });
  assert.deepEqual(pair, { target: 't1', weapon: 'w2' });
});
test('nextPair_VaryObject_KeepsTheToolChangesTheObject', () => {
  const pair = nextPair({ targets: ['t1', 't2'], weapons: ['w1', 'w2'], last: { target: 't1', weapon: 'w1' }, rng: fixed(0), vary: 'object' });
  assert.deepEqual(pair, { target: 't2', weapon: 'w1' });
});
test('nextPair_VaryTool_FixedObjectOutsideThePool_StaysFixed', () => {
  const pair = nextPair({ targets: ['t1'], weapons: ['w1', 'w2'], last: { target: 'hidden', weapon: 'w2' }, rng: fixed(0), vary: 'tool' });
  assert.deepEqual(pair, { target: 'hidden', weapon: 'w1' });
});
test('nextPair_VaryOneSide_OneRngCall', () => {
  let calls = 0;
  const rng = () => { calls++; return 0; };
  nextPair({ targets: ['a', 'b'], weapons: ['x', 'y'], last: { target: 'a', weapon: 'x' }, rng, vary: 'tool' });
  nextPair({ targets: ['a', 'b'], weapons: ['x', 'y'], last: { target: 'a', weapon: 'x' }, rng, vary: 'object' });
  assert.equal(calls, 2);
});
test('nextPair_VaryTool500Rounds_ToolNeverRepeatsObjectNeverChanges', () => {
  let last = { target: 'a', weapon: 'x' };
  for (let i = 0; i < 500; i++) {
    const next = nextPair({ targets: ['a', 'b', 'c'], weapons: ['x', 'y', 'z'], last, rng: late, vary: 'tool' });
    assert.equal(next.target, 'a'); assert.notEqual(next.weapon, last.weapon); last = next;
  }
});
test('nextPair_UnknownVary_Throws', () => {
  assert.throws(() => nextPair({ targets: ['a'], weapons: ['x'], last: undefined, rng: fixed(0), vary: 'nope' }), /random mode: unknown vary nope/);
});

test('manualPickEnds_Both_AnyPickEnds', () => {
  assert.equal(manualPickEnds('both', 'target'), true);
  assert.equal(manualPickEnds('both', 'weapon'), true);
});
test('manualPickEnds_VaryTool_ObjectPickKeepsToolPickEnds', () => {
  assert.equal(manualPickEnds('tool', 'target'), false);
  assert.equal(manualPickEnds('tool', 'weapon'), true);
});
test('manualPickEnds_VaryObject_ToolPickKeepsObjectPickEnds', () => {
  assert.equal(manualPickEnds('object', 'weapon'), false);
  assert.equal(manualPickEnds('object', 'target'), true);
});

// #135: after the threshold, wait until nothing falls and the pieces are still
test('SETTLE_Parameters', () => assert.deepEqual({ ...SETTLE }, { quietMs: 1000, restSpeed: 0.3, capMs: 6000 }));
test('settleDone_QuietLongEnough_True', () => assert.equal(settleDone({ quietMs: 1000, waitedMs: 1000 }), true));
test('settleDone_NotQuietLongEnough_False', () => assert.equal(settleDone({ quietMs: 999, waitedMs: 3000 }), false));
test('settleDone_CapReached_TrueEvenIfMoving', () => assert.equal(settleDone({ quietMs: 0, waitedMs: 6000 }), true));
test('startSettle_Fresh_NotDone', () => {
  assert.deepEqual(startSettle(500, 19), { startedAt: 500, quietSince: 500, down: 19, done: false });
});
test('settleStep_StillAndNoNewDown_DoneAfterQuietMs', () => {
  let s = startSettle(0, 19);
  s = settleStep(s, { now: 500, down: 19, maxSpeed: 0.1 });
  assert.equal(s.done, false);
  s = settleStep(s, { now: 1000, down: 19, maxSpeed: 0.1 });
  assert.equal(s.done, true);
});
test('settleStep_NewPieceDown_RestartsTheQuietWindow', () => {
  let s = startSettle(0, 19);
  s = settleStep(s, { now: 900, down: 20, maxSpeed: 0 });
  assert.equal(s.quietSince, 900); assert.equal(s.down, 20);
  s = settleStep(s, { now: 1800, down: 20, maxSpeed: 0 });
  assert.equal(s.done, false);
  s = settleStep(s, { now: 1900, down: 20, maxSpeed: 0 });
  assert.equal(s.done, true);
});
test('settleStep_PieceMoving_RestartsTheQuietWindow', () => {
  let s = startSettle(0, 19);
  s = settleStep(s, { now: 900, down: 19, maxSpeed: 0.3 });
  assert.equal(s.quietSince, 900);
  assert.equal(settleStep(s, { now: 1500, down: 19, maxSpeed: 0.29 }).done, false);
});
test('settleStep_NeverStill_DoneAtTheCap', () => {
  let s = startSettle(0, 19);
  for (let t = 100; t < 6000; t += 100) { s = settleStep(s, { now: t, down: 19, maxSpeed: 2 }); assert.equal(s.done, false, `t ${t}`); }
  assert.equal(settleStep(s, { now: 6000, down: 19, maxSpeed: 2 }).done, true);
});

// #137: New objects only (the 30-day window of ui/whats-new.js, tried or not)
const ADDED = { vases: '2026-12-03', domino: '2026-12-01', jenga: '2026-11-15', cones: '2026-10-01' };
test('objectPool_NewOnlyOff_AllObjects', () => {
  assert.deepEqual(objectPool(['barrels', 'vases', 'domino'], { newOnly: false, today: '2026-12-03', added: ADDED }), ['barrels', 'vases', 'domino']);
});
test('objectPool_NewOnly_OnlyThoseInTheWindowInButtonOrder', () => {
  assert.deepEqual(objectPool(['barrels', 'domino', 'cones', 'jenga', 'vases'], { newOnly: true, today: '2026-12-03', added: ADDED }), ['domino', 'jenga', 'vases']);
});
test('objectPool_NewOnly_WindowEdge30DaysInside31Outside', () => {
  assert.deepEqual(objectPool(['jenga'], { newOnly: true, today: '2026-12-15', added: ADDED }), ['jenga']);
  assert.deepEqual(objectPool(['jenga', 'vases'], { newOnly: true, today: '2026-12-16', added: ADDED }), ['vases']);
});
test('objectPool_NewOnlyNoneNew_FallsBackToAll', () => {
  assert.deepEqual(objectPool(['barrels', 'cones'], { newOnly: true, today: '2026-12-03', added: ADDED }), ['barrels', 'cones']);
});
test('hasNewObjects_TrueOnlyWithOneInTheWindow', () => {
  assert.equal(hasNewObjects(['barrels', 'vases'], { today: '2026-12-03', added: ADDED }), true);
  assert.equal(hasNewObjects(['barrels', 'cones'], { today: '2026-12-03', added: ADDED }), false);
});
test('nextPair_OneNewObject_ObjectStaysTheSame', () => {
  const targets = objectPool(['barrels', 'vases'], { newOnly: true, today: '2026-12-03', added: { vases: '2026-12-03' } });
  const pair = nextPair({ targets, weapons: ['x', 'y'], last: { target: 'vases', weapon: 'x' }, rng: fixed(0.5), vary: 'both' });
  assert.deepEqual(pair, { target: 'vases', weapon: 'y' });
});
const memStore = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) }; };
test('newOnly_SaveThenLoad_RoundTrips', () => {
  const store = memStore();
  assert.equal(loadNewOnly(store), false);
  saveNewOnly(store, true);
  assert.equal(store.getItem(NEW_ONLY_KEY), '1');
  assert.equal(loadNewOnly(store), true);
  saveNewOnly(store, false);
  assert.equal(loadNewOnly(store), false);
});
test('newOnly_NoOrThrowingStore_OffAndNoThrow', () => {
  const bad = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(loadNewOnly(null), false);
  assert.equal(loadNewOnly(bad), false);
  assert.doesNotThrow(() => saveNewOnly(bad, true));
  assert.doesNotThrow(() => saveNewOnly(null, true));
});
// Next pair: skips the current pair under the same rules, keeps the mode, also during the settle wait
test('indexHtml_RandomMenu_NextPairButtonHiddenWhenOff', () => {
  const menu = /<div id="random-menu"[\s\S]*?<\/div>/.exec(html)[0];
  assert.match(menu, /<button id="random-next" type="button" role="menuitem" data-i18n="random\.next" hidden>Next pair<\/button>/);
  assert.match(fnBody('paintRandomButton'), /document\.getElementById\('random-next'\)\.hidden = !randomMode;/);
});
test('indexHtml_RandomNext_CancelsTheWaitAndDrawsANewPair', () => {
  const body = fnBody('skipRandomPair');
  assert.match(body, /if \(!randomMode\) return;/);
  assert.ok(body.indexOf('cancelRandomRound()') < body.indexOf('nextRandomPair()'), 'cancel the settle or banner, then draw');
  assert.ok(!body.includes('stopRandomMode'), 'stays in the mode');
});

// Requirement change after PR #139's bowling check: knocked pins kept rolling at 1-5 m/s and every bowling
// round ran into the 6 s cap. Only pieces still standing (not down; on Jenga: not pulled) must be at rest.
const piece = (speed, extra = {}) => ({ down: false, asleep: false, y: 0.5, speed, ...extra });
test('standingMaxSpeed_DownPiecesRolling_Ignored', () => {
  assert.equal(standingMaxSpeed([piece(0.1), piece(4.5, { down: true }), piece(0.2)]), 0.2);
});
test('standingMaxSpeed_StandingPieceMoving_Counts', () => {
  assert.equal(standingMaxSpeed([piece(0.1), piece(0.8), piece(5, { down: true })]), 0.8);
});
test('standingMaxSpeed_AsleepOrFellOff_Ignored', () => {
  assert.equal(standingMaxSpeed([piece(2, { asleep: true }), piece(9, { y: -6 }), piece(0.05)]), 0.05);
});
test('standingMaxSpeed_AllDown_Zero', () => {
  assert.equal(standingMaxSpeed([piece(3, { down: true }), piece(1, { down: true })]), 0);
  assert.equal(standingMaxSpeed([]), 0);
});
test('settleStep_AllDownStillRolling_DoneAfterTheQuietWindow', () => {
  const pieces = [piece(3, { down: true }), piece(2, { down: true })];
  let s = startSettle(0, 2);
  s = settleStep(s, { now: 1000, down: 2, maxSpeed: standingMaxSpeed(pieces) });
  assert.equal(s.done, true);
});
test('indexHtml_PiecesMaxSpeed_UsesStandingMaxSpeed', () => {
  assert.match(fnBody('piecesMaxSpeed'), /return standingMaxSpeed\(barrels\.map\(/);
});

// #142: fixture fit, a: x y, b: z, c: nothing
const FITS = { a: ['x', 'y'], b: ['z'], c: [] };
const fitsFx = (t, w) => FITS[t].includes(w);
const ABC = ['a', 'b', 'c'], XYZ = ['x', 'y', 'z'];

test('nextPair_FitsBoth_500Rounds_OnlyFittingPairsNoRepeats', () => {
  const rng = seeded(11);
  let last = nextPair({ targets: ABC, weapons: XYZ, last: undefined, rng, fits: fitsFx });
  for (let i = 0; i < 500; i++) {
    const next = nextPair({ targets: ABC, weapons: XYZ, last, rng, fits: fitsFx });
    assert.ok(fitsFx(next.target, next.weapon), `round ${i}: ${next.target}+${next.weapon}`);
    assert.notEqual(next.target, last.target, `round ${i}`);
    assert.notEqual(next.weapon, last.weapon, `round ${i}`);
    last = next;
  }
});
test('nextPair_FitsTool_OnlyToolsThatFitTheObject', () => {
  for (const v of [0, 0.5, 0.999]) {
    assert.equal(nextPair({ targets: ABC, weapons: XYZ, last: { target: 'a', weapon: 'x' }, rng: fixed(v), vary: 'tool', fits: fitsFx }).weapon, 'y');
  }
});
test('nextPair_FitsToolOnlyOneFits_RepeatsTheFittingTool', () => {
  assert.deepEqual(nextPair({ targets: ABC, weapons: XYZ, last: { target: 'b', weapon: 'z' }, rng: fixed(0), vary: 'tool', fits: fitsFx }), { target: 'b', weapon: 'z' });
});
test('nextPair_FitsToolNothingFits_WholePool', () => {
  assert.equal(nextPair({ targets: ABC, weapons: XYZ, last: { target: 'c', weapon: 'x' }, rng: fixed(0), vary: 'tool', fits: fitsFx }).weapon, 'y');
});
test('nextPair_FitsObject_OnlyObjectsTheToolFits', () => {
  assert.deepEqual(nextPair({ targets: ABC, weapons: XYZ, last: { target: 'b', weapon: 'x' }, rng: fixed(0.999), vary: 'object', fits: fitsFx }), { target: 'a', weapon: 'x' });
});
test('nextPair_FitsBothNoObjectFits_WholePool', () => {
  const none = () => false;
  const pair = nextPair({ targets: ABC, weapons: XYZ, last: { target: 'a', weapon: 'x' }, rng: fixed(0), fits: none });
  assert.deepEqual(pair, { target: 'b', weapon: 'y' });
});
test('nextPair_NoFits_SameAsBefore', () => {
  const a = nextPair({ targets: ABC, weapons: XYZ, last: { target: 'a', weapon: 'x' }, rng: sequence(0.4, 0.7) });
  const b = nextPair({ targets: ABC, weapons: XYZ, last: { target: 'a', weapon: 'x' }, rng: sequence(0.4, 0.7), fits: () => true });
  assert.deepEqual(a, { target: 'b', weapon: 'z' });
  assert.deepEqual(b, a);
});
