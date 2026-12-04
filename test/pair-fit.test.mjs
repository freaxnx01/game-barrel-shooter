// Pair fit (#142): the rules with fixture data, then the wiring and the measured data.
// Spec: docs/superpowers/specs/2026-12-03-issue-142-pair-fit-design.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { FIT, runTries, meanTries, isMeasured, fits, fittingTools, fittingObjects } from '../ui/pair-fit.js';
import { PAIR_FIT_DATA } from '../ui/pair-fit-data.js';
import { EARLY_STOP, stopEarly, runValue } from './harness/pair-fit-rules.js';
import { RANDOM } from '../ui/random-mode.js';
import { TEMPLATES } from '../match/rounds.js';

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
// a try waits for the throw to land: in flight until the tool first loses 30 % of its launch speed
test('index_FitHook_StateReportsAToolInFlight', () => {
  assert.match(html, /const fitFlights = new Map\(\);/);
  assert.match(html, /if \(!before\.has\(b\)\) fitFlights\.set\(b, speedOf\(b\.body\)\);/);
  assert.match(html, /speedOf\(b\.body\) < 0\.7 \* launch/);
  assert.match(html, /toolFlying: fitFlights\.size > 0,/);
});
// #164: a lob slows down near its apex, so a catapult rock is in flight until its first contact
test('index_FitHook_CatapultInFlightUntilFirstContact', () => {
  assert.match(html, /if \(b\.type === 'catapult'\) \{ if \(b\.hit\) fitFlights\.delete\(b\); continue; \}/);
  assert.match(html, /if \(type === 'catapult'\) rec\.hit = true;/);
});
test('index_Catapult_SolvesTheLaunchForTheAimPoint', () => {
  assert.match(html, /import \{ catapultTarget, catapultLaunch \} from '\.\/weapons\/catapult\.js';/);
  assert.match(html, /const launch = catapultLaunch\(start, catapultTarget\(camera\.position, dir, hit \? hit\.point : null, TSCALE\), power, TSCALE\);/);
  assert.match(html, /linearDamping: type === 'catapult' \? 0 : undefined,/);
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

// ---- the measurement's early stop (test/harness/pair-fit-rules.js, user decision 2026-12-04) ----
test('EARLY_STOP_Spec_ThreeTriesTenPercentJengaExempt', () => {
  assert.deepEqual({ ...EARLY_STOP, exempt: [...EARLY_STOP.exempt] }, { afterTries: 3, belowShare: 0.1, exempt: ['jenga'] });
});
test('stopEarly_ThreeTriesBelowTenPercent_Stops', () => {
  assert.equal(stopEarly({ object: 'chimney', tries: 3, share: 0 }), true);
  assert.equal(stopEarly({ object: 'gate', tries: 3, share: 0.099 }), true);
  assert.equal(stopEarly({ object: 'gate', tries: 7, share: 0.05 }), true);
});
test('stopEarly_FewerThanThreeTries_GoesOn', () => {
  assert.equal(stopEarly({ object: 'chimney', tries: 2, share: 0 }), false);
});
test('stopEarly_TenPercentOrMoreDown_GoesOn', () => {
  assert.equal(stopEarly({ object: 'chimney', tries: 3, share: 0.1 }), false);
  assert.equal(stopEarly({ object: 'chimney', tries: 9, share: 0.5 }), false);
});
test('stopEarly_Jenga_NeverStops', () => {   // pulled blocks say nothing about a tower that falls at once
  assert.equal(stopEarly({ object: 'jenga', tries: 9, share: 0 }), false);
});
test('runValue_Down_Tries', () => {
  assert.equal(runValue({ destroyed: true, tries: 4, cap: 10, stopped: false }), 4);
});
test('runValue_NotDownAtCap_MinusTries', () => {
  assert.equal(runValue({ destroyed: false, tries: 10, cap: 10, stopped: false }), -10);
});
test('runValue_StoppedEarly_CountsLikeTheWholeCap_NeverFits', () => {
  assert.equal(runValue({ destroyed: false, tries: 3, cap: 10, stopped: true }), -10);
  assert.equal(runValue({ destroyed: false, tries: 3, cap: 15, stopped: true }), -15);
  assert.equal(fits('o', 't', { objects: { o: { t: [runValue({ destroyed: false, tries: 3, cap: 10, stopped: true })] } } }), false);
});

// ---- the measured data (#142): index.html is the source of truth for which ids exist ----
const modes = [...html.matchAll(/<button data-mode="([a-z]+)"/g)].map((m) => m[1]);
const types = [...html.matchAll(/<button data-type="([a-z0-9]+)"/g)].map((m) => m[1]);
const measuredTools = types.filter((t) => !RANDOM.excludedWeapons.includes(t));
const objs = PAIR_FIT_DATA.objects;
// objects or tools the measurement left thin, each with its follow-up issue (keep empty if none)
const THIN_OBJECTS = { fortress: '#162', pyramid: '#163' };
const UNFIT_TOOLS = { catapult: '#164' };   // lobs far behind every object at full power

test('data_EveryObjectAndToolMeasured_RunPairFitRunForNewIds', () => {
  for (const o of modes) {
    for (const t of measuredTools) {
      assert.ok(isMeasured(o, t), `${o} + ${t} has no measurement: python3 test/harness/pair-fit-run.py --objects ${o} --tools ${t} --write-module`);
    }
  }
});
test('data_PoolToolsAsOfDecember_AllMeasured', () => {   // user decision 2026-12-04: Beamer and Gravity well in, Tractor out
  assert.ok(measuredTools.includes('beamer') && measuredTools.includes('gravity'));
  assert.ok(!measuredTools.includes('tractor'));
  assert.equal(measuredTools.length, 29);
});
test('data_NoStaleIds', () => {
  for (const o of Object.keys(objs)) {
    assert.ok(modes.includes(o), `${o} is no data-mode`);
    for (const t of Object.keys(objs[o])) assert.ok(measuredTools.includes(t), `${o}: ${t} is no measured data-type`);
  }
});
test('data_EveryObject_AtLeastThreeFittingTools', () => {
  for (const o of modes) {
    const n = fittingTools(o, measuredTools).length;
    if (THIN_OBJECTS[o]) assert.ok(n >= 1, `${o} (${THIN_OBJECTS[o]}): ${n}`);
    else assert.ok(n >= FIT.minToolsPerObject, `${o}: only ${n} fitting tools`);
  }
});
test('data_EveryTool_FitsAtLeastOneObject', () => {
  for (const t of measuredTools) {
    if (!UNFIT_TOOLS[t]) assert.ok(fittingObjects(t, modes).length >= 1, `${t} fits no object`);
  }
});
test('data_KnownBadPairs_DoNotFit', () => {
  assert.equal(fits('chimney', 'slingshot'), false);   // Kamin + Steinschleuder (issue #142)
  assert.equal(fits('gate', 'soccerball'), false);     // Tor + Fussball (issue #142 comment)
});
test('TEMPLATES_EveryPairFits', () => {
  for (const tpl of TEMPLATES) {
    for (const [o, t] of tpl.pairs) assert.ok(fits(o, t), `template ${tpl.id}: ${o} + ${t} does not fit (mean ${objs[o]?.[t] ? meanTries(objs[o][t]).toFixed(1) : '?'})`);
  }
});
