// Which weapons the player has chosen to show in the 💥 list (#114). Pure: state is a Set of HIDDEN weapon ids,
// every function returns a new Set. The ids and group order must equal the #ammo list in index.html
// (test/weapon-visibility.test.mjs guards that); labels come from the DOM, not from here.
export const STORAGE_KEY = 'barrel-blast-hidden-weapons';

export const WEAPON_GROUPS = Object.freeze([
  { id: 'balls', weapons: ['basketball', 'soccerball', 'tennisball', 'bowlingball', 'cannonball', 'medball', 'football'] },
  { id: 'explosives', weapons: ['bomb', 'grenade', 'paintball', 'dynamite', 'remotecharge', 'cutcharge', 'timedcharge'] },
  { id: 'heavy', weapons: ['wrecking', 'hammer', 'spear', 'tire', 'anchor', 'crt'] },
  { id: 'launchers', weapons: ['catapult', 'slingshot', 'f16', 'harpoon', 'net'] },
  { id: 'powers', weapons: ['lightning', 'hurricane', 'magneto', 'laser', 'disruptor', 'sniper', 'beamer', 'tractor'] },
]);
export const WEAPON_IDS = Object.freeze(WEAPON_GROUPS.flatMap((g) => g.weapons));
const KNOWN = new Set(WEAPON_IDS);

// The query for everything that picks a weapon (the 💥 list, hotkeys, #115's random mode).
export function visibleWeapons(hidden) {
  return WEAPON_IDS.filter((id) => !hidden.has(id));
}

export function isWeaponVisible(hidden, id) {
  return KNOWN.has(id) && !hidden.has(id);
}

// True for the only visible weapon: its checkbox cannot be unticked.
export function isLocked(hidden, id) {
  const visible = visibleWeapons(hidden);
  return visible.length === 1 && visible[0] === id;
}

export function toggleWeapon(hidden, id) {
  const next = new Set(hidden);
  if (!KNOWN.has(id)) return next;
  if (next.delete(id)) return next;           // was hidden: now shown
  if (!isLocked(hidden, id)) next.add(id);    // the last visible weapon stays
  return next;
}

export function groupWeapons(groupId) {
  const group = WEAPON_GROUPS.find((g) => g.id === groupId);
  if (!group) throw new Error('unknown weapon group: ' + groupId);
  return group.weapons;
}

// 'all' | 'none' | 'some' of the group's weapons shown.
export function groupState(hidden, groupId) {
  const ids = groupWeapons(groupId);
  const shown = ids.filter((id) => !hidden.has(id)).length;
  if (shown === ids.length) return 'all';
  return shown === 0 ? 'none' : 'some';
}

export function canHideGroup(hidden, groupId) {
  const own = new Set(groupWeapons(groupId));
  return visibleWeapons(hidden).some((id) => !own.has(id));
}

export function hideGroup(hidden, groupId) {
  const next = new Set(hidden);
  if (!canHideGroup(hidden, groupId)) return next;
  for (const id of groupWeapons(groupId)) next.add(id);
  return next;
}

export function showGroup(hidden, groupId) {
  const next = new Set(hidden);
  for (const id of groupWeapons(groupId)) next.delete(id);
  return next;
}

// 'all' | 'some' | 'none' of every weapon shown (#134). 'none' cannot happen through the panel (one always stays).
export function allState(hidden) {
  const shown = visibleWeapons(hidden).length;
  if (shown === WEAPON_IDS.length) return 'all';
  return shown === 0 ? 'none' : 'some';
}

export function showAll() {
  return new Set();
}

// Hides everything but one weapon (the current tool), so at least one stays; an unknown id keeps the first weapon.
export function hideAllExcept(id) {
  const keep = KNOWN.has(id) ? id : WEAPON_IDS[0];
  return new Set(WEAPON_IDS.filter((w) => w !== keep));
}

// The weapon to select after a change: the current one while visible, else the first visible one.
export function selectionAfter(hidden, current) {
  if (isWeaponVisible(hidden, current)) return current;
  return visibleWeapons(hidden)[0] ?? WEAPON_IDS[0];
}

export function serializeHidden(hidden) {
  return JSON.stringify(WEAPON_IDS.filter((id) => hidden.has(id)));
}

// Tolerant: anything unusable, or a list that hides every weapon, means "nothing hidden".
export function parseHidden(text) {
  let data;
  try { data = JSON.parse(text); } catch (e) { return new Set(); }
  if (!Array.isArray(data)) return new Set();
  const hidden = new Set(data.filter((id) => KNOWN.has(id)));
  return hidden.size >= WEAPON_IDS.length ? new Set() : hidden;
}

export function loadHidden(store) {
  if (!store) return new Set();
  try { return parseHidden(store.getItem(STORAGE_KEY)); } catch (e) { return new Set(); }
}

export function saveHidden(store, hidden) {
  if (!store) return;
  try { store.setItem(STORAGE_KEY, serializeHidden(hidden)); } catch (e) { /* storage blocked or full: the choice lasts for this visit only */ }
}