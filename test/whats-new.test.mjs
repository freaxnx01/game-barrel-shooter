import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  NEW_DAYS, STORAGE_KEYS, TARGETS_ADDED, WEAPONS_ADDED, todayIso, isNew, newIds, withSeen,
  parseSeen, loadSeen, saveSeen,
} from '../ui/whats-new.js';
import { STRINGS } from '../ui/strings.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const none = () => new Set();
const ADDED = { domino: '2026-12-01', jenga: '2026-11-15' };

test('NEW_DAYS_Spec_Thirty', () => { assert.equal(NEW_DAYS, 30); });

test('isNew_AddedYesterday_True', () => { assert.equal(isNew(ADDED, 'domino', '2026-12-02', none()), true); });
test('isNew_AddedToday_True', () => { assert.equal(isNew(ADDED, 'domino', '2026-12-01', none()), true); });
test('isNew_ExactlyThirtyDaysOld_True', () => { assert.equal(isNew({ a: '2026-11-02' }, 'a', '2026-12-02', none()), true); });
test('isNew_ThirtyOneDaysOld_False', () => { assert.equal(isNew({ a: '2026-11-02' }, 'a', '2026-12-03', none()), false); });
test('isNew_AcrossYearBoundary_CountsRealDays', () => {
  assert.equal(isNew({ a: '2026-12-20' }, 'a', '2027-01-10', none()), true);    // 21 days
  assert.equal(isNew({ a: '2026-12-20' }, 'a', '2027-01-20', none()), false);   // 31 days
});
test('isNew_LeapDayInRange_CountsRealDays', () => {
  assert.equal(isNew({ a: '2028-02-10' }, 'a', '2028-03-11', none()), true);    // 30 days (2028 is a leap year)
  assert.equal(isNew({ a: '2028-02-10' }, 'a', '2028-03-12', none()), false);
});
test('isNew_AlreadySeen_False', () => { assert.equal(isNew(ADDED, 'domino', '2026-12-02', new Set(['domino'])), false); });
test('isNew_FutureDate_False', () => { assert.equal(isNew(ADDED, 'domino', '2026-11-30', none()), false); });
test('isNew_UnknownId_False', () => { assert.equal(isNew(ADDED, 'barrels', '2026-12-02', none()), false); });
test('isNew_MalformedDates_False', () => {
  assert.equal(isNew({ a: 'soon' }, 'a', '2026-12-02', none()), false);
  assert.equal(isNew(ADDED, 'domino', 'today', none()), false);
  assert.equal(isNew(ADDED, 'domino', undefined, none()), false);
});

test('newIds_MixedList_KeepsOrderAndOnlyNewOnes', () => {
  assert.deepEqual(newIds(ADDED, ['barrels', 'jenga', 'domino'], '2026-12-02', none()), ['jenga', 'domino']);
  assert.deepEqual(newIds(ADDED, ['barrels', 'jenga', 'domino'], '2026-12-02', new Set(['jenga'])), ['domino']);
  assert.deepEqual(newIds(ADDED, [], '2026-12-02', none()), []);
});

test('withSeen_Always_ReturnsNewSetAndKeepsTheOld', () => {
  const seen = new Set(['a']);
  const next = withSeen(seen, 'b');
  assert.deepEqual([...seen], ['a']);
  assert.deepEqual([...next], ['a', 'b']);
});

test('todayIso_LocalCalendarDay_PaddedIsoString', () => {
  assert.equal(todayIso(new Date(2026, 11, 2, 23, 59)), '2026-12-02');
  assert.equal(todayIso(new Date(2027, 0, 5, 0, 1)), '2027-01-05');
});

test('parseSeen_ValidArray_Set', () => { assert.deepEqual([...parseSeen('["a","b"]')], ['a', 'b']); });
test('parseSeen_Garbage_EmptySet', () => {
  for (const bad of [null, undefined, '', 'nope', '{}', '42', '[1,{"x":1},null]']) assert.equal(parseSeen(bad).size, 0, String(bad));
});
test('parseSeen_MixedArray_KeepsOnlyStrings', () => { assert.deepEqual([...parseSeen('["a",1,"b"]')], ['a', 'b']); });

function fakeStore(initial = {}) {
  const data = { ...initial };
  return { data, getItem: (k) => (k in data ? data[k] : null), setItem: (k, v) => { data[k] = String(v); } };
}
test('saveSeen_ThenLoadSeen_RoundTrips', () => {
  const store = fakeStore();
  saveSeen(store, STORAGE_KEYS.targets, new Set(['domino', 'cones']));
  assert.deepEqual([...loadSeen(store, STORAGE_KEYS.targets)], ['domino', 'cones']);
  assert.equal(loadSeen(store, STORAGE_KEYS.weapons).size, 0);
});
test('loadSeen_NoStore_EmptySet', () => { assert.equal(loadSeen(null, STORAGE_KEYS.targets).size, 0); });
test('loadSeenAndSaveSeen_ThrowingStore_DoNotThrow', () => {
  const store = { getItem() { throw new Error('blocked'); }, setItem() { throw new Error('blocked'); } };
  assert.equal(loadSeen(store, STORAGE_KEYS.targets).size, 0);
  assert.doesNotThrow(() => saveSeen(store, STORAGE_KEYS.targets, new Set(['a'])));
  assert.doesNotThrow(() => saveSeen(null, STORAGE_KEYS.targets, new Set(['a'])));
});

test('STORAGE_KEYS_TwoDistinctKeys', () => {
  assert.equal(STORAGE_KEYS.targets, 'barrel-blast-seen-targets');
  assert.equal(STORAGE_KEYS.weapons, 'barrel-blast-seen-weapons');
});

test('badgeString_BothLocales_NewAndNeu', () => {
  assert.equal(STRINGS.en['badge.new'], 'NEW');
  assert.equal(STRINGS.de['badge.new'], 'NEU');
});

// ---- drift and enforcement: index.html is the source of truth for which ids exist ----
const modes = [...html.matchAll(/<button data-mode="([a-z]+)"/g)].map((m) => m[1]);
const types = [...html.matchAll(/<button data-type="([a-z0-9]+)"/g)].map((m) => m[1]);

// Frozen: the targets and weapons that existed, undated, when #120 shipped. NEVER add to these lists:
// a new target or weapon gets one line in ui/whats-new.js instead (spec, "Convention").
const OLD_TARGETS = ['barrels', 'woodbarrels', 'cards', 'bowling', 'fortress', 'colosseum', 'pyramid', 'gate', 'towergate',
  'archgate', 'doublegate', 'castlegate', 'castlegatesmall', 'cylinder', 'octagon', 'poletower', 'brickbox', 'bricktower',
  'spiral', 'spiraltower', 'frametower', 'frameblock', 'framehigh', 'framehall', 'crosses', 'eiffel'];
const OLD_WEAPONS = ['basketball', 'soccerball', 'tennisball', 'bowlingball', 'cannonball', 'medball', 'football', 'bomb',
  'grenade', 'paintball', 'dynamite', 'wrecking', 'hammer', 'spear', 'tire', 'anchor', 'crt', 'catapult', 'slingshot', 'f16',
  'harpoon', 'lightning', 'hurricane', 'magneto', 'laser', 'disruptor', 'sniper'];

test('indexHtml_ButtonLists_ParsedNonEmpty', () => {
  assert.ok(modes.length >= 33, `only ${modes.length} targets`);
  assert.ok(types.length >= 31, `only ${types.length} weapons`);
});
test('addedTables_EveryKey_IsARealButton', () => {
  for (const id of Object.keys(TARGETS_ADDED)) assert.ok(modes.includes(id), `TARGETS_ADDED.${id} is no data-mode`);
  for (const id of Object.keys(WEAPONS_ADDED)) assert.ok(types.includes(id), `WEAPONS_ADDED.${id} is no data-type`);
});
test('addedTables_EveryDate_ValidIsoNotBeforeFirstEntryWindow', () => {
  for (const d of [...Object.values(TARGETS_ADDED), ...Object.values(WEAPONS_ADDED)]) {
    assert.match(d, /^\d{4}-\d{2}-\d{2}$/);
    assert.ok(d >= '2026-11-02', d);
  }
});
test('everyTarget_OldOrHasAWhatsNewLine', () => {
  for (const id of modes) assert.ok(OLD_TARGETS.includes(id) || id in TARGETS_ADDED, `new target "${id}": add a line to TARGETS_ADDED in ui/whats-new.js`);
});
test('everyWeapon_OldOrHasAWhatsNewLine', () => {
  for (const id of types) assert.ok(OLD_WEAPONS.includes(id) || id in WEAPONS_ADDED, `new weapon "${id}": add a line to WEAPONS_ADDED in ui/whats-new.js`);
});
test('oldLists_NeverOverlapTheAddedTables', () => {
  for (const id of OLD_TARGETS) assert.ok(!(id in TARGETS_ADDED), id);
  for (const id of OLD_WEAPONS) assert.ok(!(id in WEAPONS_ADDED), id);
});

// ---- wiring in index.html (text checks, like test/strings-markup.test.mjs) ----
test('indexHtml_Imports_WhatsNewModule', () => {
  assert.match(html, /import \{[^}]*\bisNew\b[^}]*\} from '\.\/ui\/whats-new\.js';/);
});
test('indexHtml_BadgeCss_PseudoElementsNotSpans', () => {
  assert.ok(html.includes('.target button.is-new::after, .ammo button.is-new::after'));
  assert.ok(html.includes('content: attr(data-badge)'));
  assert.ok(html.includes('#mob-target.has-new::after, #mob-weapon.has-new::after'));
  assert.ok(html.includes('.ammo button span:not(.dot):not(.nm) { display: none; }'), 'phone rule unchanged');
});
test('indexHtml_SelectionPaths_RecordThePick', () => {
  assert.match(html, /function selectTarget\(mode\) \{[\s\S]*?markSeen\('targets', mode\);/);
  assert.match(html, /function setAmmo\(type\) \{[\s\S]*?markSeen\('weapons', type\);/);
});
test('indexHtml_SyncNewBadges_RunsOnRelabelAndWeaponVisibility', () => {
  assert.match(html, /function relabel\(\) \{[\s\S]*?syncNewBadges\(\);[\s\S]*?\n\}/);
  assert.match(html, /function commitHidden\(next\) \{[\s\S]*?syncNewBadges\(\);[\s\S]*?\n\}/);
  assert.match(html, /relabel\(\);\s*applyWeaponVisibility\(\);\s*newBadgesReady = true;\s*syncNewBadges\(\);\s*animate\(\);/);
});
test('indexHtml_NewBadgeText_FromTheStringTable', () => {
  assert.ok(html.includes("tr('badge.new')"));
});
test('indexHtml_WeaponDot_IgnoresHiddenWeapons', () => {
  assert.match(html, /isWeaponVisible\(hiddenWeapons, id\)/);
});
test('indexHtml_BadgeIsNeverAChildElement', () => {
  assert.ok(!/classList\.add\('new'|createElement\('span'\)[^;]*badge/.test(html));
});
