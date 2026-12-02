# Show or hide individual weapons (#114)

A ⚙ **Settings** panel with a checkbox per weapon, so the 💥 list only shows the weapons the
player wants. A hidden weapon is gone from the list **and** its hotkey does nothing. Default:
everything shown. The choice is kept in `localStorage`.

Original note: „settings: Waffen (Bombe, Granate...) anzeigen/ausblenden, default anzeigen".

## Decisions (made with the user, 2026-12-02)

- **A settings panel** (the game has none yet), opened by a new **⚙** button in the top-left
  `#mob-bar`, next to 🎯 / 💥 / ⏺. It is a third sheet beside the weapon and target sheets and
  reuses `ui/sheet.js` and `#sheet-backdrop`. One layout for desktop and phone, like the other two.
- **One checkbox per weapon** (every `button[data-type]` in `#ammo`, 31 at the time of writing),
  **grouped exactly like the 💥 list**: Balls, Explosives, Heavy & melee, Launchers, Powers.
  Each group has one **group checkbox** (all on / all off) that shows the mixed state.
- **Hidden weapon**: its button leaves the 💥 list and its hotkey does nothing.
- **Default**: everything shown. **Persisted** in `localStorage`; works without storage.
- **Pure logic in a new module** `ui/weapon-visibility.js` (visible weapons, group toggles, the
  "at least one" rule, next selection, storage format), tested with `node --test`.

## Panel

```
 ┌ ⚙ Settings ─────────────────────────────── ✕ ┐
 │ Weapons shown in the 💥 list                  │
 │                                               │
 │ [-] BALLS          [x] EXPLOSIVES             │   [-] = mixed, [x] = all on
 │  [x] ● Basketball   [x] ● Bomb                │
 │  [ ] ● Soccerball   [x] ● Grenade             │
 │  [x] ● Tennis       [x] ● Paintball           │
 │  ...                ...                       │
 │ [x] HEAVY & MELEE  [x] LAUNCHERS  [x] POWERS  │
 └───────────────────────────────────────────────┘
```

- Desktop: centred panel, same box as the weapon sheet (`min(900px, 100% - 16px)`), groups in an
  auto-fill grid. Phone: full-width sheet, same as the weapon sheet at `max-width: 900px`.
- Rows are `<label>` elements (the whole row is the tap target, at least 38 px high; 44 px on
  `(pointer: coarse)`) with the weapon's colour dot cloned from its button.
- The names (group labels, weapon names) are **read from the 💥 list at build time**, so there is
  no second copy of the strings and a later translation of the list (#113) carries over. The panel
  is rebuilt each time it opens.
- A checkbox click changes the state at once (no OK/Apply). The sheet stays open while ticking;
  the ✕ button, the backdrop and Escape close it.
- While Auto-Play runs the panel still works (it only filters what the player can choose).

## Edge cases

| Case | Behaviour |
|---|---|
| Hide the **selected** weapon | `selectionAfter` → the **first visible weapon in list order**; `setAmmo` runs, so the 💥 label, the `.sel` class, the sniper scope and the paint dot follow. |
| Hide **all** weapons | **Forbidden.** The last visible weapon's checkbox is disabled (`title`: "At least one weapon must stay shown"); a group checkbox that would hide the last visible weapons is disabled too. `toggleWeapon` / `hideGroup` also refuse in the module, so no UI path can reach zero. |
| **Paintball** hidden | The swatch row and the colour dot only show while paintball is selected, and a hidden weapon cannot be selected, so both are gone with it. The chosen colour is kept for when it comes back. |
| A **group** has no visible weapon | The whole group, label included, is hidden in the 💥 list (otherwise a lone label would remain). |
| **Charges hidden** (remote, cutting, timed) | The Boom / Boom ▸ buttons, the number row and the `K` key follow the **armed charges on the field**, not the list, so they keep working for charges already placed. No charge can be placed while hidden, so Boom disappears by itself once the last one is gone. Placed charges are never removed by hiding. |
| **Harpoon / net** hidden | Pull and Cut follow the tether, as above. |
| Hotkey of a hidden weapon | No-op: the selection does not change. `P` on a hidden Paintball does nothing; `P` while Paintball is selected still cycles the colour. |
| Storage empty, blocked or corrupt | Everything shown. Writes that fail are ignored (the choice then lasts for the visit only). |
| Stored list names an id the game no longer has | The unknown id is dropped; the rest applies. |
| Stored list hides every weapon (hand-edited) | Treated as invalid: everything shown. |
| A weapon added later | Not in the stored list, so it **shows by default** (the store keeps the *hidden* ids, not the shown ones). |

## Module `ui/weapon-visibility.js`

State is a `Set` of **hidden** weapon ids; every function returns a new `Set` and never mutates.

| Function | Meaning |
|---|---|
| `WEAPON_GROUPS` | `[{ id, weapons: [...] }]` in list order: `balls`, `explosives`, `heavy`, `launchers`, `powers`. Ids only; labels come from the DOM. |
| `WEAPON_IDS` | all ids in list order |
| `visibleWeapons(hidden)` | **the query for #115**: visible ids in list order |
| `isWeaponVisible(hidden, id)` | false for hidden and for unknown ids |
| `isLocked(hidden, id)` | true when `id` is the only visible weapon |
| `toggleWeapon(hidden, id)` | flip one; hiding the last visible one is refused (unchanged copy) |
| `groupState(hidden, groupId)` | `'all'` / `'none'` / `'some'` shown |
| `canHideGroup(hidden, groupId)` | true when a weapon outside the group stays visible |
| `hideGroup` / `showGroup` | group toggles; `hideGroup` refuses when it would leave nothing |
| `selectionAfter(hidden, current)` | `current` if visible, else the first visible id |
| `serializeHidden` / `parseHidden` | JSON array of hidden ids, catalogue order; tolerant parse |
| `loadHidden(store)` / `saveHidden(store, hidden)` | `localStorage` key `barrel-blast-hidden-weapons`, try/catch inside, `store` may be `null` |

### For #115 (random target + weapon)

The random mode must pick its weapon with **`visibleWeapons(hiddenWeapons)`** (the module-level
`hiddenWeapons` in `index.html`) and apply it with `setAmmo`, never from a hard-coded list. It
asks at pick time, so a change in the panel counts from the next pick. The "at least one" rule
guarantees the list is never empty.

### Wiring in `index.html`

- `let hiddenWeapons = loadHidden(safeStorage())` next to `setAmmo`.
- `pickAmmo(type)` = `setAmmo(type)` only if `isWeaponVisible`; the hotkey handler calls it
  instead of `setAmmo`. The list click path needs no guard (a hidden button cannot be clicked).
- `applyWeaponVisibility()` sets `hidden` on buttons and groups, then calls
  `setAmmo(selectionAfter(...))` when the selection changed. It runs once at start (after all
  module-level `const`s exist, because `setAmmo` touches `scopeEl`) and after every change.
- `ui/sheet.js` gains `open-settings` → `'settings'` and `close` → `null`.
- CSS: `.ammo button[hidden], .ammo-group[hidden] { display: none }` (the buttons set
  `display: flex`, which would otherwise override the `hidden` attribute).

## Strings and i18n (#113)

New UI strings: `Settings`, `Weapons shown in the 💥 list`, `Close`,
`At least one weapon must stay shown`. If `i18n.js` with a strings table exists when this is
implemented, add `settings.title` (en "Settings" / de "Einstellungen"), `settings.weapons`
(en "Weapons shown in the 💥 list" / de "Angezeigte Waffen in der 💥-Liste"), `settings.close`
(en "Close" / de "Schliessen"), `settings.lastOne` (en "At least one weapon must stay shown" /
de "Mindestens eine Waffe muss angezeigt bleiben") and use them for the panel; otherwise plain
English. Group labels and weapon names are not new strings (read from the list).

## Testing

- `node --test`: the module (visibility, toggles, last-one rule, selection, storage round trip,
  garbage input, throwing storage), a **drift guard** that reads `index.html` and checks
  `WEAPON_GROUPS` equals the `#ammo` list (ids and group order), and the two new `sheetAfter` events.
- Browser check (headless Chromium, desktop 1280×720 and phone 390×844): open ⚙, untick Soccerball
  and a whole group, confirm the 💥 list, the hotkey, the selection switch, the last-one lock and
  persistence across a reload; a screenshot of the open panel on both sizes (screenshot gate:
  this is a new UI surface).

## Docs

README: the "Switch ammo" row gets a sentence on ⚙ Settings. CHANGELOG `[Unreleased] / Added`.

## Out of scope

- Hiding targets, a "show all" reset button, per-weapon hotkey remapping, syncing between devices,
  a settings panel for anything else, removing already placed charges when hiding.
