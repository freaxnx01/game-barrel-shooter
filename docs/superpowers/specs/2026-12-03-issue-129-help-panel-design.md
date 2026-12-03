# Controls help behind a ? button (#129)

On the desktop the controls hint is one long run-on line in the top left (`#hint`, strings `hint.desk`),
grown by #115 (random mode) and #122 (contest) until it is a wall of text over the scene. On a phone the
same text sits behind the `?` button (`.hint.show`). This replaces both with one **help panel**: a sheet
like ⚙ settings, with the controls as a table grouped by topic, opened by a `?` button in the top bar
on every screen size.

## Decisions

- **Desktop short line.** The long text is gone. `#hint` keeps one line: EN `Click to throw · ? Controls`,
  DE `Klicken zum Werfen · ? Steuerung` (key `hint.short`). It fades out **6 s after load** (CSS opacity
  transition, 1 s) and does **not come back** during the visit; a reload shows it again. It stays hidden
  during a contest (as today, `body.duel .hint`) and on phones (the `?` button is already in the bar).
- **`?` button on every screen size.** `#mob-help` is no longer `display: none` on desktop; it sits at the end
  of `#mob-bar` after ⚙, same look as the other bar buttons (min-width 38 px, bold).
- **Help panel `#help`** reuses the sheet system (`ui/sheet.js`, `#sheet-backdrop`, `.settings` CSS class,
  Escape, backdrop click, ✕). The old `.hint.show` text toggle is removed.
- **Table grouped by topic, per input mode.** Four groups, rows are `input | what it does`. The data is a pure
  function `helpRows(mode)` in `ui/help.js` (`'desk'` or `'touch'`); `index.html` only renders it. Mode is
  `mobileQuery.matches ? 'touch' : 'desk'` (the existing `(max-width: 900px), (pointer: coarse)` query) when the
  panel opens.
- **Key to open: `?`, not `H`.** The decision named `H`, but `H` already picks the hammer (`index.html`
  keydown, README "Switch tool"). Taking it would break a documented key. So the panel opens and closes
  with the `?` key (the character, `e.key === '?'`; Shift+/ on a US keyboard, Shift+' on a Swiss one), a
  new sheet event `toggle-help`. `H` stays the hammer. Escape and ✕ close it, as for every sheet.
  If `H` is still wanted, the hammer key has to move first; that is a separate decision.
- **Phone: same panel**, touch rows (Tap and hold, two fingers, Pull / Cut / Boom / Quake buttons). At its
  bottom a footer holds the ⟳ Reload button (the fullscreen home-screen app has no browser bar, #46) and, on
  iPhone/iPad in the browser (`html.ios-browser`), the line "Play as an app: Share ⬆ → Add to Home Screen"
  (#50). The separate `#ioshint` banner stays as is. The footer is hidden on desktop (the footer nav already has ⟳).
- **Strings.** All new text is DE/EN in `ui/strings.js` with glossary words (throw/werfen, tool/Werkzeug,
  object/Objekt, tries, contest/Wettkampf; no martial words). `hint.desk` and `hint.touch` are removed.
  `hint.duel.desk` / `hint.duel.touch` stay: `test/duel.test.mjs` pins them as the range end of the duel
  string block. `hint.ios` and `hint.reload` stay (footer). `mob.help` ("Controls" / "Steuerung") stays as the
  button title.
- **README** "controls" intro points to the `?` panel; the phone "Help" row says it opens the panel.

## Mockups

Desktop 1280x720, first 6 s (short line), then the line is gone:

```
┌──────────────────────────────────────────────────────────────────────────┐
│ 0/10            🎯 Barrels  💥 Basketball  🎲  🏆  ⏺  ⚙  ?              [Reset] │
│ Tries: 0                                                      [Auto-Play] │
│ Click to throw · ? Controls   <- fades out after 6 s                      │
│                                                                           │
│                              (scene)                                      │
└──────────────────────────────────────────────────────────────────────────┘
```

Desktop, panel open (`?` button, `?` key; Esc, ✕ or a click outside closes):

```
┌────────────────────────── ? Controls ───────────────────────────── ✕ ─┐
│ THROWING                              CAMERA                           │
│  Mouse            Aim: the tool …      Right-drag · arrows · pad  Orbit │
│  Hold click       Charge the power     Wheel · + / −              Zoom  │
│  Release          Throw                                                 │
│  🎯 · 💥 · 1–9    Pick object and tool SPECIAL TOOLS                    │
│                                         Hold Space   Harpoon, net: reel │
│ MODES                                   O            Let the catch go   │
│  🎲   Random object and tool …          K            Detonate charges   │
│  🏆   Contest for two …                 P            Paintball: colour  │
│  ▶ Auto-Play  …   R  Reset              Hold click on a block  Jenga    │
│  Shift  Earthquake  §  Record video  ?  Open or close this panel        │
└─────────────────────────────────────────────────────────────────────────┘
```

Phone 390x844, panel open (one column, scrolls; footer last):

```
┌──────────────────────────────┐
│ ? Controls                ✕  │
│ THROWING                     │
│  Tap and hold  Charge power  │
│  Let go        Throw         │
│  🎯 · 💥       Pick object … │
│ CAMERA                       │
│  Two fingers   Orbit         │
│  Pinch         Zoom          │
│ SPECIAL TOOLS                │
│  Pull / Cut / Boom / Hold a  │
│  block …                     │
│ MODES                        │
│  🎲 🏆 Quake Reset ⏺ …       │
│ ──────────────────────────── │
│  Play as an app: Share ⬆ …   │  (iOS browser only)
│  [ ⟳ Reload ]                │
└──────────────────────────────┘
```

## Rows

Input labels are translated (`help.in.*`), buttons reuse existing keys (`act.pull`, `act.cut`, `act.boom`,
`act.quake`, `btn.reset`, `btn.autoplay`), literal keys (`K`, `O`, `P`, `R`, `§`, `?`, `🎲`, `🏆`) are not translated.

| Group | Desktop | Phone |
|---|---|---|
| Throwing | Mouse (aim), Hold click (charge), Release (throw), 🎯 · 💥 · 1–9 (pick object and tool) | Tap and hold (charge), Let go (throw), 🎯 · 💥 (pick) |
| Camera | Right-drag · arrow keys · pad (orbit), Wheel · + / − (zoom) | Two fingers: drag (orbit), Pinch (zoom) |
| Special tools | Hold Space (reel in harpoon or net), O (let go), K (detonate remote and cutting charges), P (paintball: next colour), Hold click on a block (Jenga: push out) | Pull, Cut, Boom (buttons), Hold a block (Jenga) |
| Modes | 🎲 random, 🏆 contest, Auto-Play, R reset, Shift earthquake, § record video, ? this panel | 🎲, 🏆, Quake (button), Reset, ⏺ record video |

## Pure module `ui/help.js`

- `HINT_FADE_MS = 6000`.
- `helpRows(mode)`: `'desk' | 'touch'` → array of `{ id, titleKey, rows: [{ keys | inputKey, textKey }] }`; any
  other mode throws `RangeError`. Four groups with ids `throw`, `camera`, `special`, `modes`, in that order,
  for both modes. A row has either a literal `keys` or an `inputKey`, never both, plus a `textKey`.
- `isHelpKey(e)`: `e.key === '?'` without ctrl, meta or alt.

`ui/sheet.js`: new events `open-help` (→ `'help'`) and `toggle-help` (→ `null` when `'help'` is open, else
`'help'`). Close events already return `null`.

## Not in scope

- Moving the hammer off `H`, or any other key change.
- Restyling the ⚙ panel, the privacy sheet (#123) or `#ioshint`.
- A "show again" control for the short line (a reload does it).
- Anything about touch targets other than the `?` button (it keeps the phone size).

## Overlap with #123 (privacy panel)

Both add a sheet next to `#settings`: one more event in `ui/sheet.js` (`sheetAfter` and its header comment),
one more `classList.toggle` line in `applySheet`, one more `<div class="settings …">` after `#settings`, one
more `ui/strings.js` block, and edits to `test/sheet.test.mjs`. Whichever merges second resolves trivial
conflicts: keep both events in the switch, both toggle lines, both panels. Neither touches the other's ids
(`#help*` vs `#privacy*`).

## Verification

`node --test test/*.test.mjs`, then a headless Chromium check: desktop 1280x720 EN and DE (short line, gone
after ~7 s, `?` button opens the panel, `?` key and Esc, no overflow) and phone 390x844 (panel, footer Reload,
`ios-browser` footer line), screenshots in the scratchpad.
