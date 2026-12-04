import test from 'node:test';
import assert from 'node:assert/strict';
import { HINT_FADE_MS, HELP_MODES, helpRows, isHelpKey } from '../ui/help.js';
import { STRINGS } from '../ui/strings.js';

const GROUPS = ['throw', 'camera', 'special', 'modes'];
const literalKeys = (mode) => helpRows(mode).flatMap((g) => g.rows.map((r) => r.keys)).filter(Boolean).flatMap((k) => k.split(' · '));

test('HINT_FADE_MS_Spec_SixSeconds', () => { assert.equal(HINT_FADE_MS, 6000); });

test('helpRows_BothModes_FourGroupsInOrder', () => {
  for (const mode of HELP_MODES) assert.deepEqual(helpRows(mode).map((g) => g.id), GROUPS, mode);
});
test('helpRows_UnknownMode_Throws', () => {
  for (const bad of [undefined, '', 'mobile', 'DESK']) assert.throws(() => helpRows(bad), RangeError, String(bad));
});
test('helpRows_EveryRow_HasInputAndText', () => {
  for (const mode of HELP_MODES) for (const g of helpRows(mode)) {
    assert.ok(g.rows.length >= 2, `${mode}/${g.id}`);
    for (const row of g.rows) {
      assert.ok(Boolean(row.keys) !== Boolean(row.inputKey), `${mode}/${g.id}: keys xor inputKey`);
      assert.ok(row.textKey, `${mode}/${g.id}: textKey`);
    }
  }
});
test('helpRows_EveryStringKey_InBothLocales', () => {
  for (const mode of HELP_MODES) for (const g of helpRows(mode)) {
    const used = [g.titleKey, ...g.rows.flatMap((r) => [r.inputKey, r.textKey].filter(Boolean))];
    for (const key of used) for (const lang of ['en', 'de']) assert.ok(STRINGS[lang][key], `${key} (${lang})`);
  }
});
test('helpRows_Desk_NamesTheKeys', () => {
  const keys = literalKeys('desk');
  for (const k of ['K', 'O', 'P', 'R', '§', '?', 'F1', ',', '.', '-']) assert.ok(keys.includes(k), k);
});
test('helpRows_Touch_NoKeyboardKeys', () => {
  const keys = literalKeys('touch');
  for (const k of ['K', 'O', 'P', 'R', '§', '?', 'F1']) assert.ok(!keys.includes(k), k);
});
test('helpRows_BothModes_CoverRandomModeAndContest', () => {
  for (const mode of HELP_MODES) {
    const modes = helpRows(mode).find((g) => g.id === 'modes').rows;
    assert.ok(modes.some((r) => r.keys === '🎲' && r.textKey === 'help.tx.random'), `${mode}: 🎲`);
    assert.ok(modes.some((r) => r.keys === '🏆' && r.textKey === 'help.tx.contest'), `${mode}: 🏆`);
  }
});
test('helpRows_NoDuplicateRowsWithinAGroup', () => {
  for (const mode of HELP_MODES) for (const g of helpRows(mode)) {
    const ids = g.rows.map((r) => `${r.keys || r.inputKey}|${r.textKey}`);
    assert.equal(new Set(ids).size, ids.length, `${mode}/${g.id}`);
  }
});

test('isHelpKey_QuestionMark_True', () => { assert.equal(isHelpKey({ key: '?' }), true); });
test('isHelpKey_F1_True', () => { assert.equal(isHelpKey({ key: 'F1' }), true); });
test('isHelpKey_OtherKeysAndModifiers_False', () => {
  for (const e of [{ key: 'h' }, { key: 'H' }, { key: '/' }, { key: 'F2' }, { key: '?', ctrlKey: true }, { key: '?', metaKey: true }, { key: '?', altKey: true },
    { key: 'F1', ctrlKey: true }, { key: 'F1', metaKey: true }, { key: 'F1', altKey: true }]) {
    assert.equal(isHelpKey(e), false, JSON.stringify(e));
  }
});

test('strings_HintShort_NamesTheQuestionMark', () => {
  assert.equal(STRINGS.en['hint.short'], 'Click to throw · ? Controls');
  assert.equal(STRINGS.de['hint.short'], 'Klicken zum Werfen · ? Steuerung');
});
test('strings_OldLongHints_Removed', () => {
  assert.ok(!('hint.desk' in STRINGS.en));
  assert.ok(!('hint.touch' in STRINGS.en));
  assert.ok('hint.duel.touch' in STRINGS.en);   // test/duel.test.mjs still ends its string range there
});
// #122 phase 4: the 🏆 row says the contest also runs online
test('strings_HelpContestRow_MentionsOnline', () => {
  assert.match(STRINGS.en['help.tx.contest'], /on one device or online \(room code\)/);
  assert.match(STRINGS.de['help.tx.contest'], /auf einem Gerät oder online \(Raumcode\)/);
});
test('helpRows_JengaDirection_DeskKeyW_TouchArrows', () => {
  assert.ok(literalKeys('desk').includes('W'));
  assert.ok(!literalKeys('touch').includes('W'));
  for (const mode of HELP_MODES) {
    const special = helpRows(mode).find((g) => g.id === 'special').rows;
    assert.ok(special.some((r) => r.textKey === 'help.tx.jengaDir'), mode);
  }
});
test('strings_JengaDirection_BothLocales', () => {
  assert.equal(STRINGS.en['jenga.dirPush'], '👉 Push');
  assert.equal(STRINGS.de['jenga.dirPush'], '👉 Schieben');
  assert.equal(STRINGS.en['jenga.dirPull'], '👈 Pull');
  assert.equal(STRINGS.de['jenga.dirPull'], '👈 Ziehen');
  assert.equal(STRINGS.de['jenga.pullHand'], '✋ Ziehen');
  assert.match(STRINGS.de['help.tx.jenga'], /herausziehen/);
});
