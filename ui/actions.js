// Which #act-bar buttons apply right now (#63). Quake always shows; on desktop Shift does it too.
import { CHARGE } from '../weapons/charges.js';
export const CUT_KEY = 'o';   // desktop key for "cut the rope"

export function visibleActions({ tethered, armed, held }) {
  return {
    quake: true,
    pull: Boolean(tethered || held),   // held = the tractor beam holds a piece (#144), no rope to cut
    cut: Boolean(tethered),
    boom: armed > 0,
  };
}

// The number buttons to show (#79): the armed charges' numbers, valid ones only, sorted, no duplicates.
export function shownNumbers(numbers, max = CHARGE.maxRemote) {
  return [...new Set(numbers)].filter((n) => Number.isInteger(n) && n >= 1 && n <= max).sort((a, b) => a - b);
}

// The number row shows while the toggle is open and at least one charge is armed (#79).
export function numberRowShown(open, count) {
  return Boolean(open) && count > 0;
}
