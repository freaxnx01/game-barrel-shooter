// Pair-fit measurement rules (#142) used by test/harness/pair-fit.html; pure, tested in
// test/pair-fit.test.mjs. Spec: docs/superpowers/specs/2026-12-03-issue-142-pair-fit-design.md

// Early stop (user decision 2026-12-04): a run that has less than 10 % down after 3 tries can no
// longer plausibly reach 90 %. Jenga is exempt: its pieces down are pulled blocks, and the tower
// falls at once, so the share says nothing about progress.
export const EARLY_STOP = Object.freeze({ afterTries: 3, belowShare: 0.1, exempt: Object.freeze(['jenga']) });

export function stopEarly({ object, tries, share }) {
  if (EARLY_STOP.exempt.includes(object)) return false;
  return tries >= EARLY_STOP.afterTries && share < EARLY_STOP.belowShare;
}

// the stored run (ui/pair-fit-data.js): n > 0 down after n tries, -n not down after n tries; a run
// stopped early counts like one that used up its cap, so it never fits
export function runValue({ destroyed, tries, cap, stopped }) {
  if (destroyed) return tries;
  return stopped ? -cap : -tries;
}
