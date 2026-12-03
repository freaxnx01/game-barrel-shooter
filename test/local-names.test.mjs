// #148: suggested names for the same-device contest. Pure rules; index.html wiring is checked at the bottom.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { suggestPair, rollName, fillEmpty, resuggest } from '../ui/local-names.js';
import { STRINGS } from '../ui/strings.js';
import { parsePool } from '../net/netnames.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const POOL = ['A', 'B', 'C'];
const seq = (...v) => { let i = 0; return () => v[i++ % v.length]; };

test('suggestPair_samePickTwice_secondDiffers', () => {
  assert.deepEqual(suggestPair(POOL, () => 0), ['A', 'B']);
});
test('suggestPair_manyRolls_alwaysTwoDifferentPoolNames', () => {
  for (let i = 0; i < 50; i++) {
    const [a, b] = suggestPair(POOL);
    assert.notEqual(a, b);
    assert.ok(POOL.includes(a) && POOL.includes(b));
  }
});
test('rollName_avoidsCurrentAndOther', () => {
  for (let i = 0; i < 50; i++) assert.equal(rollName(POOL, ['A', 'B']), 'C');
  assert.equal(rollName(POOL, ['a ', 'B'], () => 0), 'C');
});
test('rollName_poolTooSmall_stillReturnsPoolName', () => {
  assert.ok(['A', 'B'].includes(rollName(['A', 'B'], ['A', 'B'])));
  assert.ok(['A', 'B'].includes(rollName(['A'], ['A', 'A'])));
});
test('fillEmpty_emptyFields_getTwoDifferentNames', () => {
  const r = fillEmpty(['', '  '], ['', ''], POOL, () => 0);
  assert.deepEqual(r.values, ['A', 'B']);
  assert.deepEqual(r.sug, ['A', 'B']);
});
test('fillEmpty_typedName_neverOverwritten', () => {
  const r = fillEmpty(['Anna', ''], ['', ''], POOL, () => 0);
  assert.equal(r.values[0], 'Anna');
  assert.notEqual(r.values[1], 'Anna');
  assert.deepEqual(r.sug, ['', r.values[1]]);
});
test('fillEmpty_earlierSuggestionStays', () => {
  const r = fillEmpty(['B', 'C'], ['B', 'C'], POOL, () => 0);
  assert.deepEqual(r.values, ['B', 'C']);
});
test('fillEmpty_otherFieldCaseInsensitiveClash_avoided', () => {
  const r = fillEmpty(['a', ''], ['', ''], POOL, () => 0);
  assert.equal(r.values[1], 'B');
});
test('resuggest_bothUnchanged_newLanguagePair', () => {
  const r = resuggest(['A', 'B'], ['A', 'B'], ['X', 'Y', 'Z'], () => 0);
  assert.deepEqual(r.values, ['X', 'Y']);
  assert.deepEqual(r.sug, ['X', 'Y']);
});
test('resuggest_oneTyped_onlyTheOtherChanges', () => {
  const r = resuggest(['Anna', 'B'], ['', 'B'], ['X', 'Y'], () => 0);
  assert.deepEqual(r.values, ['Anna', 'X']);
  assert.deepEqual(r.sug, ['', 'X']);
});
test('resuggest_editedSuggestion_countsAsTyped', () => {
  const r = resuggest(['A2', 'B'], ['A', 'B'], ['X', 'Y'], seq(0, 0));
  assert.equal(r.values[0], 'A2');
});

test('STRINGS_DuelDice_BothLanguages', () => {
  assert.equal(STRINGS.en['duel.dice'], 'Another name');
  assert.equal(STRINGS.de['duel.dice'], 'Anderer Name');
  assert.ok(parsePool(STRINGS.de['net.funnyNames']).length >= 2);
});
test('indexHtml_LocalForm_DiceButtonPerField', () => {
  for (const n of [1, 2]) {
    assert.match(html, new RegExp(`id="duel-p${n}-dice"[^>]*data-i18n-title="duel.dice"[^>]*data-i18n-aria="duel.dice"`));
  }
  assert.ok(html.includes("from './ui/local-names.js'"));
});
