// Controls help (#129): the grouped table behind the ? button, per input mode, and the short desktop line's timing.
// Pure: no DOM, no THREE. index.html renders the rows with tr(); `keys` is a literal that is not translated
// (K, O, 🎲 …), `inputKey` is an i18n key (a gesture or a button name).
// Spec: docs/superpowers/specs/2026-12-03-issue-129-help-panel-design.md

export const HINT_FADE_MS = 6000;   // the one-line desktop hint fades out this long after load and stays gone
export const HELP_MODES = ['desk', 'touch'];

const lit = (keys, textKey) => ({ keys, textKey });
const gesture = (inputKey, textKey) => ({ inputKey, textKey });
const group = (id, rows) => ({ id, titleKey: `help.g.${id}`, rows });

const DESK = [
  group('throw', [
    gesture('help.in.mouse', 'help.tx.aim'),
    gesture('help.in.holdClick', 'help.tx.charge'),
    gesture('help.in.release', 'help.tx.throw'),
    lit('🎯 · 💥 · 1–9', 'help.tx.pickDesk'),
  ]),
  group('camera', [
    gesture('help.in.orbitDesk', 'help.tx.orbit'),
    gesture('help.in.zoomDesk', 'help.tx.zoom'),
  ]),
  group('special', [
    gesture('help.in.holdSpace', 'help.tx.pull'),
    lit('O', 'help.tx.cut'),
    lit('K', 'help.tx.boom'),
    lit('P', 'help.tx.paint'),
    gesture('help.in.holdBlockDesk', 'help.tx.jenga'),
    lit('W', 'help.tx.jengaDir'),
    lit(',', 'help.tx.beamer'),
    gesture('help.in.holdPiece', 'help.tx.tractor'),
    lit('.', 'help.tx.gravity'),
    lit('-', 'help.tx.wave'),
  ]),
  group('modes', [
    lit('🎲', 'help.tx.random'),
    lit('🏆', 'help.tx.contest'),
    gesture('btn.autoplay', 'help.tx.auto'),
    lit('R', 'help.tx.reset'),
    gesture('help.in.holdShift', 'help.tx.quake'),
    lit('§', 'help.tx.record'),
    lit('? · F1', 'help.tx.help'),
  ]),
];

const TOUCH = [
  group('throw', [
    gesture('help.in.tapHold', 'help.tx.charge'),
    gesture('help.in.letGo', 'help.tx.throw'),
    lit('🎯 · 💥', 'help.tx.pickTouch'),
  ]),
  group('camera', [
    gesture('help.in.twoFingers', 'help.tx.orbit'),
    gesture('help.in.pinch', 'help.tx.zoom'),
  ]),
  group('special', [
    gesture('act.pull', 'help.tx.pullTouch'),
    gesture('act.cut', 'help.tx.cut'),
    gesture('act.boom', 'help.tx.boom'),
    gesture('help.in.holdBlockTouch', 'help.tx.jenga'),
    lit('👉 · 👈', 'help.tx.jengaDir'),
    gesture('help.in.tapPiece', 'help.tx.beamer'),
    gesture('help.in.holdPieceTouch', 'help.tx.tractorTouch'),
    gesture('help.in.tapSpot', 'help.tx.gravity'),
    gesture('help.in.holdSpot', 'help.tx.wave'),
  ]),
  group('modes', [
    lit('🎲', 'help.tx.random'),
    lit('🏆', 'help.tx.contest'),
    gesture('act.quake', 'help.tx.quakeTouch'),
    gesture('btn.reset', 'help.tx.reset'),
    lit('⏺', 'help.tx.record'),
  ]),
];

export function helpRows(mode) {
  if (mode === 'desk') return DESK;
  if (mode === 'touch') return TOUCH;
  throw new RangeError(`unknown help mode: ${mode}`);
}

// The ? character (Shift+/ on US, Shift+' on Swiss keyboards) or F1; not with ctrl, meta or alt.
export function isHelpKey(e) {
  if (e.ctrlKey || e.metaKey || e.altKey) return false;
  return e.key === '?' || e.key === 'F1';
}
