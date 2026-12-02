import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { RANDOM, pickOther, weaponPool, nextPair, downNeeded, isDestroyed } from '../ui/random-mode.js';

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

test('downNeeded_21Barrels_17', () => assert.equal(downNeeded(21), 17));
test('downNeeded_35Pieces_28', () => assert.equal(downNeeded(35), 28));   // 0.8 * 35 = 28.000000000000004
test('downNeeded_10Pieces_8', () => assert.equal(downNeeded(10), 8));
test('downNeeded_OnePiece_1', () => assert.equal(downNeeded(1), 1));

test('isDestroyed_BelowThreshold_False', () => {
  assert.equal(isDestroyed({ mode: 'barrels', down: 16, total: 21, towerFell: false }), false);
});
test('isDestroyed_AtThreshold_True', () => {
  assert.equal(isDestroyed({ mode: 'barrels', down: 17, total: 21, towerFell: false }), true);
  assert.equal(isDestroyed({ mode: 'domino', down: 28, total: 35, towerFell: false }), true);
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
test('RANDOM_Threshold_EightyPercent', () => assert.equal(RANDOM.threshold, 0.8));
// wiring in index.html (review on PR #121)
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fnBody = (name) => { const i = html.indexOf(`function ${name}(`); return html.slice(i, html.indexOf('\n}', i)); };
test('indexHtml_TargetClick_StopsRandomModeBeforeSameTargetReturn', () => {
  const i = html.indexOf("targetEl.addEventListener('click'");
  const handler = html.slice(i, html.indexOf('});', i));
  assert.ok(handler.includes('stopRandomMode()'));
  assert.ok(handler.indexOf('stopRandomMode()') < handler.indexOf('btn.dataset.mode === targetMode'), 'stop before the same-target return');
});
test('indexHtml_WeaponHotkey_StopsRandomModeEvenForCurrentWeapon', () => {
  assert.match(html, /function pickAmmo\(type\) \{ if \(!isWeaponVisible\(hiddenWeapons, type\)\) return; stopRandomMode\(\); setAmmo\(type\); \}/);
  assert.ok(!html.includes('ammoType !== ammoBefore'), 'no stop-on-change check left');
});
test('indexHtml_StopRandomMode_ClearsAndHidesTheBanner', () => {
  const body = fnBody('stopRandomMode');
  assert.ok(body.includes('clearTimeout(randomMsgTimer)'));
  assert.ok(body.includes('randomMsg.hidden = true'));
});
test('indexHtml_RandomButton_HasAccessibleName', () => {
  const btn = /<button id="mob-random"[^>]*>/.exec(html)[0];
  assert.match(btn, /aria-label="Random target and weapon"/);
  assert.match(btn, /data-i18n-aria="random.aria"/);
});
