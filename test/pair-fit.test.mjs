// Pair fit (#142): the rules with fixture data, then the wiring and the measured data.
// Spec: docs/superpowers/specs/2026-12-03-issue-142-pair-fit-design.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIT, runTries, meanTries, isMeasured, fits, fittingTools, fittingObjects } from '../ui/pair-fit.js';
import { PAIR_FIT_DATA } from '../ui/pair-fit-data.js';

// fixture: o1+t1 easy, o1+t2 never down in 10, o1+t3 borderline that misses, o2+t1 exactly 10
const DATA = { measured: '2026-12-04', objects: { o1: { t1: [3], t2: [-10], t3: [8, 12, -15] }, o2: { t1: [10, 10, 10], t2: [5] } } };

test('FIT_Spec_TenTriesThreeTools', () => { assert.deepEqual({ ...FIT }, { maxMeanTries: 10, minToolsPerObject: 3 }); });
test('runTries_DownAfterN_N', () => { assert.equal(runTries(4), 4); });
test('runTries_NotDownAfterN_CountsNPlusOne', () => { assert.equal(runTries(-10), 11); assert.equal(runTries(-15), 16); });
test('meanTries_MixedRuns_Average', () => { assert.equal(meanTries([8, 12, -15]), 12); assert.equal(meanTries([3]), 3); });
test('fits_MeanAtMostTen_True', () => {
  assert.equal(fits('o1', 't1', DATA), true);
  assert.equal(fits('o2', 't1', DATA), true);   // exactly 10 on average still fits
});
test('fits_MeanAboveTen_False', () => {
  assert.equal(fits('o1', 't2', DATA), false);
  assert.equal(fits('o1', 't3', DATA), false);
});
test('fits_Unmeasured_True', () => {
  assert.equal(fits('o1', 't9', DATA), true);
  assert.equal(fits('o9', 't1', DATA), true);
  assert.equal(isMeasured('o1', 't9', DATA), false);
  assert.equal(isMeasured('o1', 't1', DATA), true);
});
test('fittingTools_KeepsPoolOrder_DropsMisses', () => {
  assert.deepEqual(fittingTools('o1', ['t3', 't9', 't2', 't1'], DATA), ['t9', 't1']);
});
test('fittingObjects_KeepsPoolOrder_DropsMisses', () => {
  assert.deepEqual(fittingObjects('t2', ['o1', 'o2', 'o9'], DATA), ['o2', 'o9']);
});
test('PAIR_FIT_DATA_Shape_EveryRunANonZeroInteger', () => {
  for (const [o, tools] of Object.entries(PAIR_FIT_DATA.objects)) {
    for (const [t, runs] of Object.entries(tools)) {
      assert.ok(Array.isArray(runs) && runs.length >= 1, `${o}+${t}`);
      for (const r of runs) assert.ok(Number.isInteger(r) && r !== 0, `${o}+${t}: ${r}`);
    }
  }
});

// ---- wiring in index.html (text checks, like test/whats-new.test.mjs) ----
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
test('index_ImportsFits', () => {
  assert.match(html, /import \{ fits as pairFits \} from '\.\/ui\/pair-fit\.js';/);
});
test('index_NextRandomPair_PassesFits', () => {
  assert.match(html, /function nextRandomPair\(\) \{[\s\S]*?nextPair\(\{[^}]*fits: pairFits[^}]*\}\)/);
});

// ---- the dev fit mode (?dev=1&fit=1): virtual clock, fast-forward, no drawing ----
// the first script of the page (after the charset meta, which must stay in the first 1024 bytes)
test('index_FitClock_FirstScriptInHead_OnlyWithDevAndFit', () => {
  const head = html.slice(html.indexOf('<meta charset="UTF-8">'), html.indexOf('<title>'));
  assert.ok(html.indexOf('<meta charset="UTF-8">') < html.indexOf('<script'));
  assert.match(head, /<script>[\s\S]*fit=1[\s\S]*dev=1[\s\S]*performance\.now = \(\) => v;[\s\S]*<\/script>/);
  assert.match(head, /Date\.now = \(\) => dateStart \+ v;/);
  assert.match(head, /window\.setTimeout = /);
  assert.match(head, /window\.setInterval = /);
  assert.match(head, /v \+= 1000 \/ 30;/);
  assert.match(head, /if \(t !== lastT\) \{ lastT = t; window\.__fitClock\.tick\(\); \}/);
});
test('index_FitHook_DevOnly', () => {
  assert.match(html, /if \(devAudio && \/\[\?&\]fit=1\\b\/\.test\(location\.search\)\) window\.__bsFit = \{/);
});
test('index_FitHook_FastForwardAndAdvance', () => {
  assert.match(html, /fastForward\(\) \{ fitFastForward = true; window\.__fitClock\.stopFrames\(\); \}/);
  assert.match(html, /advance\(n = 1\) \{ for \(let i = 0; i < n; i\+\+\) \{ window\.__fitClock\.tick\(\); animate\(\); \} \}/);
});
test('index_FitHook_BusyCoversWellsAndBeamer', () => {
  assert.match(html, /busy: hurricanes\.length > 0 \|\| wells\.length > 0 \|\| transits\.length > 0 \|\|/);
});
test('index_Animate_NoRescheduleInFastForward', () => {
  assert.match(html, /function animate\(\) \{\s*if \(!fitFastForward\) requestAnimationFrame\(animate\);/);
});
test('index_Animate_SkipsRenderInFitMode', () => {
  assert.match(html, /if \(fitNoRender\) scene\.updateMatrixWorld\(\);[^\n]*\n\s*else renderer\.render\(scene, camera\);/);
});
