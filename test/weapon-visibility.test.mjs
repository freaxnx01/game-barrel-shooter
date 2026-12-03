import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  STORAGE_KEY, WEAPON_GROUPS, WEAPON_IDS, visibleWeapons, isWeaponVisible, isLocked, toggleWeapon,
  groupWeapons, groupState, canHideGroup, hideGroup, showGroup, selectionAfter,
  serializeHidden, parseHidden, loadHidden, saveHidden, allState, showAll, hideAllExcept,
} from '../ui/weapon-visibility.js';

const none = () => new Set();
const allBut = (id) => new Set(WEAPON_IDS.filter((w) => w !== id));

test('WEAPON_GROUPS_AmmoListInIndexHtml_SameIdsAndGroupOrder', () => {
  const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
  const list = html.slice(html.indexOf('<div class="ammo" id="ammo">'), html.indexOf('<div class="hint" id="hint">'));
  const groups = [...list.split('<div class="ammo-group">').slice(1)].map((chunk) => ({
    label: /<div class="glabel"[^>]*>([^<]+)</.exec(chunk)[1],
    weapons: [...chunk.matchAll(/data-type="([a-z0-9]+)"/g)].map((m) => m[1]),
  }));
  assert.deepEqual(groups.map((g) => g.weapons), WEAPON_GROUPS.map((g) => g.weapons));
  assert.deepEqual(groups.map((g) => g.label), ['Balls', 'Blasting', 'Heavyweights', 'Launchers', 'Powers']);
  assert.equal(new Set(WEAPON_IDS).size, WEAPON_IDS.length);
});

test('visibleWeapons_NothingHidden_AllInListOrder', () => {
  assert.deepEqual(visibleWeapons(none()), WEAPON_IDS);
  assert.equal(WEAPON_IDS[0], 'basketball');
});
test('visibleWeapons_SomeHidden_SkipsThem', () => {
  const v = visibleWeapons(new Set(['bomb', 'grenade']));
  assert.ok(!v.includes('bomb') && !v.includes('grenade'));
  assert.equal(v.length, WEAPON_IDS.length - 2);
});
test('isWeaponVisible_HiddenOrUnknown_False', () => {
  assert.equal(isWeaponVisible(none(), 'bomb'), true);
  assert.equal(isWeaponVisible(new Set(['bomb']), 'bomb'), false);
  assert.equal(isWeaponVisible(none(), 'nonsense'), false);
});
test('toggleWeapon_VisibleWeapon_Hides', () => {
  assert.deepEqual([...toggleWeapon(none(), 'bomb')], ['bomb']);
});
test('toggleWeapon_HiddenWeapon_Shows', () => {
  assert.equal(toggleWeapon(new Set(['bomb']), 'bomb').size, 0);
});
test('toggleWeapon_LastVisibleWeapon_Refused', () => {
  const hidden = allBut('sniper');
  assert.equal(isLocked(hidden, 'sniper'), true);
  assert.deepEqual([...toggleWeapon(hidden, 'sniper')].sort(), [...hidden].sort());
});
test('toggleWeapon_UnknownId_Unchanged', () => {
  assert.equal(toggleWeapon(none(), 'nonsense').size, 0);
});
test('toggleWeapon_Always_DoesNotMutateTheInput', () => {
  const hidden = new Set(['bomb']);
  toggleWeapon(hidden, 'grenade');
  assert.deepEqual([...hidden], ['bomb']);
});
test('isLocked_TwoVisible_False', () => {
  assert.equal(isLocked(new Set(WEAPON_IDS.slice(2)), 'basketball'), false);
});

test('groupState_AllNoneAndMixed', () => {
  const balls = groupWeapons('balls');
  assert.equal(groupState(none(), 'balls'), 'all');
  assert.equal(groupState(new Set(balls), 'balls'), 'none');
  assert.equal(groupState(new Set([balls[0]]), 'balls'), 'some');
});
test('groupWeapons_UnknownGroup_Throws', () => {
  assert.throws(() => groupWeapons('nope'), /unknown weapon group/);
});
test('hideGroup_OtherGroupsVisible_HidesEveryWeaponOfTheGroup', () => {
  const next = hideGroup(none(), 'explosives');
  assert.equal(groupState(next, 'explosives'), 'none');
  assert.equal(groupState(next, 'balls'), 'all');
});
test('hideGroup_WouldHideEverything_Refused', () => {
  const hidden = new Set(WEAPON_IDS.filter((id) => !groupWeapons('powers').includes(id)));
  assert.equal(canHideGroup(hidden, 'powers'), false);
  assert.equal(groupState(hideGroup(hidden, 'powers'), 'powers'), 'all');
});
test('canHideGroup_AnotherGroupVisible_True', () => {
  assert.equal(canHideGroup(none(), 'balls'), true);
});
test('showGroup_MixedGroup_ShowsAll', () => {
  const hidden = new Set(groupWeapons('heavy').slice(0, 3));
  assert.equal(groupState(showGroup(hidden, 'heavy'), 'heavy'), 'all');
});

test('selectionAfter_CurrentVisible_Keeps', () => {
  assert.equal(selectionAfter(none(), 'tire'), 'tire');
});
test('selectionAfter_CurrentHidden_FirstVisibleInListOrder', () => {
  assert.equal(selectionAfter(new Set(['basketball', 'soccerball']), 'basketball'), 'tennisball');
});
test('selectionAfter_EverythingHidden_FallsBackToTheFirstWeapon', () => {
  assert.equal(selectionAfter(new Set(WEAPON_IDS), 'bomb'), WEAPON_IDS[0]);
});

test('serializeHidden_ThenParseHidden_RoundTrips', () => {
  const hidden = new Set(['sniper', 'bomb']);
  assert.deepEqual(JSON.parse(serializeHidden(hidden)), ['bomb', 'sniper']);
  assert.deepEqual([...parseHidden(serializeHidden(hidden))].sort(), ['bomb', 'sniper']);
});
test('parseHidden_GarbageInput_NothingHidden', () => {
  for (const bad of [null, undefined, '', 'x', '{}', '"bomb"', '123']) assert.equal(parseHidden(bad).size, 0, String(bad));
});
test('parseHidden_UnknownIds_Dropped', () => {
  assert.deepEqual([...parseHidden('["bomb","laser2",1,null]')], ['bomb']);
});
test('parseHidden_EveryWeaponHidden_TreatedAsInvalid', () => {
  assert.equal(parseHidden(JSON.stringify(WEAPON_IDS)).size, 0);
});

const fakeStore = (initial) => {
  const data = new Map(initial ? [[STORAGE_KEY, initial]] : []);
  return { getItem: (k) => (data.has(k) ? data.get(k) : null), setItem: (k, v) => data.set(k, v), data };
};
test('saveHidden_ThenLoadHidden_RoundTripsThroughTheStore', () => {
  const store = fakeStore();
  saveHidden(store, new Set(['bomb']));
  assert.equal(store.data.get(STORAGE_KEY), '["bomb"]');
  assert.deepEqual([...loadHidden(store)], ['bomb']);
});
test('loadHidden_NoStore_NothingHidden', () => {
  assert.equal(loadHidden(null).size, 0);
});
test('loadHidden_StoreThrows_NothingHidden', () => {
  const store = { getItem() { throw new Error('blocked'); } };
  assert.equal(loadHidden(store).size, 0);
});
test('saveHidden_StoreThrowsOrMissing_DoesNotThrow', () => {
  saveHidden({ setItem() { throw new Error('quota'); } }, new Set(['bomb']));
  saveHidden(null, new Set(['bomb']));
});
test('allState_NothingHidden_All', () => { assert.equal(allState(none()), 'all'); });
test('allState_SomeHidden_Some', () => { assert.equal(allState(new Set(['bomb'])), 'some'); });
test('allState_OnlyOneShown_SomeNotNone', () => { assert.equal(allState(allBut('hammer')), 'some'); });
test('allState_EveryWeaponHidden_None', () => { assert.equal(allState(new Set(WEAPON_IDS)), 'none'); });
test('showAll_SomeHidden_NothingHidden', () => { assert.equal(showAll(new Set(['bomb', 'net'])).size, 0); });
test('hideAllExcept_Known_OnlyThatOneStays', () => {
  const next = hideAllExcept('hammer');
  assert.deepEqual(visibleWeapons(next), ['hammer']);
  assert.equal(next.size, WEAPON_IDS.length - 1);
});
test('hideAllExcept_Unknown_FirstWeaponStays', () => {
  assert.deepEqual(visibleWeapons(hideAllExcept('nope')), [WEAPON_IDS[0]]);
});
test('hideAllExcept_Always_AtLeastOneVisible', () => {
  for (const id of WEAPON_IDS) assert.equal(visibleWeapons(hideAllExcept(id)).length, 1);
});
