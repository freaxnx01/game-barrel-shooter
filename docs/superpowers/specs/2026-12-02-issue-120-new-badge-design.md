# NEW badge for new targets and weapons (#120)

Show the player what was added lately: a **NEW / NEU** badge on the target and weapon buttons,
and a dot on the 🎯 and 💥 buttons while something new in that list has not been picked yet.

## Decisions (made with the user, 2026-12-02)

- Badge on the buttons of `#target` (`data-mode`) and `#ammo` (`data-type`), desktop lists and
  phone sheets alike. A dot on `#mob-target` (🎯) and `#mob-weapon` (💥) while any item of that
  list still shows a badge.
- **New** = added within the last 30 days **and** not yet picked by this player. Picked ids are
  kept in `localStorage`; without storage the game works and the badges come back on reload.
- A pick removes the badge: click, hotkey, **and random mode** (#115). A random pick counts
  because the player has seen the item played (decision recorded as assumption A3).
- Added dates live in one small pure module, `ui/whats-new.js`, next to a pure `isNew()`.
- Badge text through the i18n table (`'badge.new': ['NEW', 'NEU']`, #113).
- A weapon hidden in ⚙ settings (#114) does not count for the 💥 dot.
- **Convention: every new target or weapon adds one line to `ui/whats-new.js`.** A test enforces
  it (see Testing), so the rule does not depend on anyone reading a note.

## Design

```
ui/whats-new.js (pure)                         index.html (game module)
  TARGETS_ADDED { mode: 'YYYY-MM-DD' }           seen = { targets: Set, weapons: Set }  (loaded at start)
  WEAPONS_ADDED { type: 'YYYY-MM-DD' }           selectTarget / setAmmo -> markSeen(kind, id)
  isNew(added, id, today, seen)                  syncNewBadges(): class is-new + data-badge on buttons,
  newIds / withSeen / todayIso                                   class has-new on #mob-target / #mob-weapon
  loadSeen / saveSeen (store injected)           relabel() + commitHidden() + markSeen call syncNewBadges
```

### Rule

`isNew(added, id, today, seen)`: true when `id` has a date in `added`, `id` is not in `seen`, and
`0 <= today - date <= 30` days. `today` and the dates are `YYYY-MM-DD` strings compared as
whole UTC days, so the rule has no time zone or DST edge; `today` is injected (tests pass a
fixed day, the game passes `todayIso()`, the local calendar day). A future date is never new
(clock skew, or a line added before its merge). Day 30 is still new, day 31 is not.

### Storage

Two keys, each a JSON array of ids in the order picked: `barrel-blast-seen-targets` and
`barrel-blast-seen-weapons`. Every read and write is in try/catch (pattern of
`ui/weapon-visibility.js` and `IOS_HINT_KEY`); a bad value loads as "nothing seen".
The sets only grow with picks and are never pruned (at most ~65 short ids).

### Where a pick is recorded

`selectTarget(mode)` and `setAmmo(type)` are the single places every selection goes through
(click, hotkey `pickAmmo`, random mode's `nextRandomPair`, ⚙ fallback selection). Both call
`markSeen(kind, id)`. Consequence: when ⚙ hides the selected weapon the fallback weapon is
marked picked too; it is the first visible ball, which is never new (assumption A4).

### Badge and dot without touching the markup

`applyI18n` sets `textContent` on every `data-i18n` element, and target buttons carry
`data-i18n` on the button itself, so a child `<span>` badge would be wiped on every language
change and would leak into `buttonName()` (the 🎯 label, the random-mode notice). The badge is
therefore a **CSS pseudo-element**:

- JS toggles `is-new` and sets `data-badge="NEW"` (from `tr('badge.new')`) on the button.
- `.target button.is-new::after, .ammo button.is-new::after { content: attr(data-badge); … }`
  draws a small gold pill. A pseudo-element is no `span`, so the phone rule
  `.ammo button span:not(.dot):not(.nm) { display: none; }` (index.html, the hotkey hider) does
  not touch it, and the markup tests (`<button data-type=… >…<span class="nm" …>`) stay valid.
- The dot is `#mob-target.has-new::after` / `#mob-weapon.has-new::after`, absolutely positioned
  inside the button (`#mob-bar button` has `overflow: hidden`, so it must sit inside the box).
- `relabel()` calls `syncNewBadges()`, so the badge text follows the EN/DE toggle.

```
 desktop 🎯 list                              phone, 💥 sheet (150 px columns)
 Stacks  [Barrels] [Cones NEW] [Domino NEW]   ┌───────────────┐ ┌───────────────┐
                                              │● Remote charge│ │● Net      NEW │
 top bar:  [🎯 Barrels •] [💥 Basketball •]    │          NEW  │ └───────────────┘
                       ^ dot                  └───────────────┘
```

### Dates (read from CHANGELOG.md and the spec file dates; no git history used)

| Kind | id | Added | Source |
|---|---|---|---|
| target | `jenga` | 2026-11-15 | spec `2026-11-15-jenga-tower-design.md` |
| target | `chimney` | 2026-11-24 | spec `2026-11-24-issue-55-brick-chimney-design.md` |
| target | `demolition`, `demolitionwide` | 2026-11-26 | spec `2026-11-26-issue-86-demolition-highrise-design.md` |
| target | `cones`, `tyres` | 2026-11-30 | no spec; file dates of `targets/cones.js`, `targets/tyres.js`; CHANGELOG order |
| target | `domino` | 2026-12-01 | spec `2026-12-01-issue-111-domino-design.md` |
| weapon | `remotecharge`, `timedcharge`, `net` | 2026-11-24 | spec `2026-11-24-issue-54-detonators-net-paintball-design.md` |
| weapon | `cutcharge` | 2026-11-26 | spec `2026-11-26-issue-87-cutting-charge-design.md` |

Not in the table: everything older than 2026-11-02 (Tractor tire 10-31, APK buildings 10-31),
Paintball (it existed since #15; #54 only added its colours) and Sniper (the lens existed; #30/#91
changed it). **Bridges** (#116: `towerbridge`, `goldengate`) are not merged yet: when #116 lands,
its PR (or this one, if it lands second) adds `towerbridge` and `goldengate` to `TARGETS_ADDED`
with the merge day. The enforcement test fails until that line exists.

## Testing

- `test/whats-new.test.mjs` (pure, `today` injected): `isNew` inside the window, day 30 new, day 31
  not, added today new, future date not, unknown id not, seen id not, month and year boundary;
  `newIds`, `withSeen` (no mutation), `parseSeen` garbage, `loadSeen`/`saveSeen` with a fake store,
  a throwing store, `null` store; `todayIso` uses the local calendar day.
- Drift and enforcement (reads `index.html`): every key of both tables is a real `data-mode` /
  `data-type`; every `data-mode` / `data-type` in `index.html` is either in its table or in a
  frozen `OLD_TARGETS` / `OLD_WEAPONS` list inside the test. A new target or weapon without a line
  in `ui/whats-new.js` fails the suite; adding the line is the fix, the old lists never change.
- `test/strings.test.mjs` and `test/strings-markup.test.mjs` keep passing with the new key.
- `test/whats-new.test.mjs` also reads `index.html` for the wiring: the two CSS pseudo-element
  rules, `has-new`, `syncNewBadges()` in `relabel()` and `commitHidden()`, and that the phone rule
  `.ammo button span:not(.dot):not(.nm) { display: none; }` is unchanged.
- Browser check (headless Chromium, desktop 1280×720 and phone 390×844 / 360×640): see the plan.

## Not in scope

- A "What's new" dialog or release notes; a badge in the ⚙ settings rows.
- Pruning or resetting the seen sets; a "mark all as seen" button.
- Per-player dates (the 30 days count from the added date, not from the player's first visit).
