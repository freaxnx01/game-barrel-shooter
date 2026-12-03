# Jenga: pull a block toward you as well as push (#140)

## Intent

On the Jenga object, holding the mouse or a finger on a block pushes it **away** from where you pressed
(#34). A block can then only come out on the far side of the tower. This adds **pulling**: the held block
slides **toward you** (toward the camera), so you can take a block out on the side you see. Same rules,
same force, same "pulled" count; only the direction changes.

## Decisions (owner, 2026-12-03)

- A **toggle button** next to the existing Jenga toggle (🎯 Throw / ✋ Push):
  `👉 Push` / `👉 Schieben` ↔ `👈 Pull` / `👈 Ziehen`. Same on phone and desktop.
- A **key** switches the direction. The issue proposed **T**, but T is the tractor tire
  (`index.html:4242`, `if (k === 't') pickAmmo('tire');`). The free letters are I and W; the key is **W**
  ("wechseln"), see A1.
- **Pulling** applies the same capped speed-controller force as pushing (`pushForce`), along the block's
  long axis, with the sign that points **toward the camera**.
- A block pulled out counts exactly like a pushed one: `isPulled` already measures the distance in both
  directions (`Math.abs`, `targets/jenga.js:63-65`).
- Help panel row and strings in English and German, glossary words (`docs/glossary.md`).

## Behaviour

| State | Throw toggle (`#jenga-shoot`, `#mob-jenga-shoot`) | Direction toggle (`#jenga-dir`, `#mob-jenga-dir`) | Holding a block |
|---|---|---|---|
| Jenga, hand mode, push | `🎯 Throw` (as today) | `👉 Push` | slides away from the touch point (as today) |
| Jenga, hand mode, pull | `🎯 Throw` | `👈 Pull` | slides toward the camera |
| Jenga, throw mode | `✋ Push` or `✋ Pull` (the remembered direction) | hidden | throws the tool (as today) |
| any other object, contest, random mode on Jenga | hidden | hidden | — |

- The direction toggle shows the **current** direction (A2) and has `aria-pressed="true"` while pulling.
- **W** switches the direction whenever the Jenga hand mode is active (object Jenga, throw mode off, no
  Auto-Play, no contest, tower standing). In throw mode, on other objects, while typing, or in a contest it
  does nothing.
- Switching (button or W) while a block is held lets go of it (`stopPush()`), like the throw toggle does
  today (`index.html:4065-4070`). The next hold uses the new direction.
- Reset keeps the direction, like it keeps the throw toggle (`index.html:4004`). A reload starts with push.
- The pull sign is decided once when the hold starts (like the push sign), from the camera position at
  that moment. Orbiting the camera while holding does not flip it.

## Rules (pure, `targets/jenga.js`)

```js
// Pull toward the viewer: sign of (eye - centre) along the long axis; a tie (axis across the view) pulls +1.
export function pullSign(axis, center, eye) {
  return dotXZ(eye.x - center.x, eye.z - center.z, axis) < 0 ? -1 : 1;
}
export const JENGA_DIRS = Object.freeze(['push', 'pull']);
export function nextDir(dir) { return dir === 'pull' ? 'push' : 'pull'; }
// The sign the hold uses: push = away from the touch point (#34), pull = toward the eye (#140).
export function holdSign(dir, axis, center, hit, eye) {
  return dir === 'pull' ? pullSign(axis, center, eye) : pushSign(axis, center, hit);
}
```

`pushForce` stays as it is: `applyJengaPush` already multiplies by the sign and measures the speed along
`sign × axis`, so a negative sign is a pull without any other change.

Why toward the **camera** and not "opposite of the push sign": when you press the end face of a block that
points at you, both give the same sign. When you press a side face (the long axis crosses the view), the
push sign depends on which half of the face you hit, so its opposite would be a coin toss; the camera
direction is what "toward you" means (owner decision).

## UI

```text
Desktop (top right column)                Phone (#mob-bar, Jenga only)
┌──────────────┐                          [🎯 Jenga] [💥 Hammer] [🎯 Throw] [👈 Pull] [🎲] [🏆] [⏺] [⚙] [?]
│ RESET        │  top 20
│ ▶ AUTO-PLAY  │  top 66
│ 🎯 THROW     │  top 112  (#jenga-shoot)
│ 👈 PULL      │  top 158  (#jenga-dir, new)
└──────────────┘
```

- Desktop: `#jenga-dir` is a fixed button under `#jenga-shoot` (`top: calc(158px + var(--sa-t))`), same
  style rule as `#jenga-shoot` (`index.html:50-58`). Hidden on mobile like `#jenga-shoot`
  (`index.html:327`).
- Phone: `#mob-jenga-dir` sits in `#mob-bar` right after `#mob-jenga-shoot` (`index.html:455`), shown by
  the same `:not([hidden])` rule (`index.html:332`).
- Both are hidden in a contest (`body.duel` list, `index.html:212`) and keep `el.blur()` after a click so
  Space does not press them again.

## Strings (`ui/strings.js`, `[en, de]`)

| key | en | de |
|---|---|---|
| `jenga.dirPush` (new) | `👉 Push` | `👉 Schieben` |
| `jenga.dirPull` (new) | `👈 Pull` | `👈 Ziehen` |
| `jenga.dirTitle` (new, `title`) | `Push or pull the held block (W)` | `Gehaltenen Klotz schieben oder ziehen (W)` |
| `jenga.pullHand` (new) | `✋ Pull` | `✋ Ziehen` |
| `jenga.push` (stays) | `✋ Push` | `✋ Schieben` |
| `help.tx.jenga` (changed) | `Jenga: push or pull the block out` | `Jenga: den Klotz hinausschieben oder herausziehen` |
| `help.tx.jengaDir` (new) | `Jenga: switch between push and pull` | `Jenga: zwischen Schieben und Ziehen wechseln` |

Help panel (`ui/help.js`): desktop `special` group gets `lit('W', 'help.tx.jengaDir')` after the Jenga
row; touch `special` group gets `lit('👉 · 👈', 'help.tx.jengaDir')`. Glossary: a new row "Jenga direction
toggle" in "UI wording" (✅).

## Testing

- `test/jenga.test.mjs`: `pullSign` (eye on +x / −x end, axis across the view → +1), `holdSign` for both
  directions, `nextDir`, and that `pushForce` with a negated sign yields the mirrored force.
- `test/help.test.mjs`: W is among the desktop keys and not among the touch keys; every new string in both
  locales (the existing `EveryStringKey_InBothLocales` test covers it).
- `test/glossary.test.mjs` runs over the new strings unchanged (no Avoid word).
- `test/harness/jenga.html`: a new row `6 pull-middle`: a layer-9 middle block pulled with the sign from
  `pullSign` for an eye on its −x side comes out on that side, the layer above moves < 0.1, the tower stands.
- Browser check at 1280×720 and 390×844: toggle visible only on Jenga hand mode, W flips it, a pulled block
  comes toward the camera and the counter goes up. Screenshots in the PR.

## Out of scope

- Online Jenga for two (#141, builds on this).
- Gesture variants (Shift, right button, second finger): Shift is the earthquake (#129), the right button
  orbits, a second finger pinches.
- Pull strength or speed different from push; placing pulled blocks on top.

## Assumptions

- **A1 [high]** Key **W**, not T. Rejected: T (taken by the tractor tire, `index.html:4242`), I (free but
  reads like "info"). Evidence: the key handler `index.html:4215-4254` uses every other letter except
  I and W; `CUT_KEY` is O (`ui/actions.js:3`).
- **A2 [med]** The direction toggle shows the **current** direction. Rejected: show the target state like
  the throw toggle does (`index.html:4062`, it reads "🎯 Throw" in hand mode): for a direction, "👈 Pull"
  in push mode would read as "pulling is on". Evidence: owner wording "👉 Schieben ↔ 👈 Ziehen".
- **A3 [med]** In throw mode the throw toggle names the remembered direction (`✋ Push` or `✋ Pull`).
  Rejected: always `✋ Push` (would be wrong after choosing pull). Evidence: `index.html:4062`.
- **A4 [med]** Pull sign from the camera position, decided at the start of the hold. Rejected: the negated
  push sign (a coin toss on side faces, see above).
- **A5 [low]** No physics tuning is needed: the force is symmetric and the friction window measured for push
  (`test/harness/jenga.html` header) holds for pull. The new harness row checks it.
