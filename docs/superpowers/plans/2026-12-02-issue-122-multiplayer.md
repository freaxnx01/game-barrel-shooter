# Duel (Split-Screen Multiplayer) Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** A two-player **Duel**: the same target and weapon for both, 5–10 combinations per round, scored by "Fewest shots" or "Against the clock". It runs on one device (turns, split screen) and online (me left, opponent right, Rhyflitzer's relay and WebRTC).

**Architecture:** Pure, `node --test`-tested modules: `match/rounds.js`, `ui/split-layout.js`, `match/lobby.js`, `net/netcodec.js`. Verbatim Rhyflitzer copies in `net/`. `index.html` adds a view rect (the canvas renders into one half), the ⚔ dialog, a duel controller over the existing `selectTarget` / `setAmmo` / `shots` / `barrels`, the boards, and online an opponent half (progress numbers plus ~2 fps JPEG frames on netlink's `pose` channel).

**Tech Stack:** Vanilla ES modules, three.js 0.160, crashcat, WebRTC, WebSocket relay, `node --test`; headless Chromium + Playwright for the screenshot gates only.

**Spec:** `docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md`. It holds the layouts, message table and **all string keys with en/de** (section "Strings").

**Phases:** each phase is one pipeline run, merges on its own and leaves the game working. Phase 2 needs 1, phase 3 needs 2, and phase 4 needs 2 and 3. **Do only the phase you were dispatched for**, and stop after its last commit.

## Global Constraints

- No new dependencies, no build step, no new CDN.
- The verbatim copies are byte-identical to game-rhyflitzer: `relayclient.js` @ f914df8, `netlink.js` @ 211eab2, `netnames.js` @ 116e72f. Fetch them with `gh api "repos/freaxnx01/game-rhyflitzer/contents/<file>?ref=<sha>" --jq .content | base64 -d`. Never edit them here.
- Relay: `RELAY_URL = 'wss://relay.freaxnx01.ch/'`, `RELAY_GAME = 'barrel-shooter'`, `RELAY_PREFIX = 'BBL'`. **Tests never contact the relay**: browser tests connect two pages by manual codes with `?netice=none`, and `page.route` blocks `wss://relay.freaxnx01.ch/**`.
- Inbound data is validated before use: messages via `parseMessage`, relay payloads and pasted codes via `decodeCode`, frames via `isJpegFrame`. Peer text goes in with `textContent` only, never `innerHTML`.
- The rule constants live only in `MATCH` (`match/rounds.js`). 80 % comes only from `isDestroyed` / `downNeeded` (`ui/random-mode.js`).
- UI text goes into `ui/strings.js` `PAIRS`, with keys and en/de texts from the spec's "Strings" table: `data-i18n*` in markup, `tr()` in script, re-set in `relabel()`. Times use `formatSeconds(ms, navigator.language)` (OS region, not UI language).
- New `let`s that the loop reads go **before** `// ---------- Loop ----------`. Outside a duel nothing changes: the view is the full window and every guard does nothing.
- Browser checks: `python3 -m http.server <port>`, headless Chromium with `--use-gl=swiftshader --enable-unsafe-swiftshader`, its own `timeout=` on every Playwright call, run in the foreground. Stop the server by port (`ss -ltnp 'sport = :<port>'`, then kill that pid; never `pkill -f`).
- Test names `MethodName_State_Expected`; English docs; CHANGELOG under `## [Unreleased]` → `### Added`; Conventional commits with `(#122)` plus the session's trailer lines.

## Review Focus

- **Locks:** in a duel, none of these may change `targetMode`, `ammoType` or `shots`: Quake (Shift and the button), Reset (`R` and the button), Auto-Play, 🎲, the 🎯 / 💥 lists, weapon keys and the Jenga push mode.
- **View rect:** single play must aim exactly as before (`toNdc` on `fullRect` equals the old `innerWidth` maths). The sniper scope must sit on the aim point inside a half.
- **Capture timing:** the WebGL canvas is readable only right after `renderer.render` in the same task. `runCapture()` sits directly after the render and the scope draw in `animate()`, not in a timer.
- **Untrusted peer:** `start` pairs are checked against this build's ids; `done` is taken only for the running `k`, once per player; frames are magic- and size-checked, and object URLs are revoked.
- **Exactly two:** `relay.create(1)`, `deny full`, and the invite hidden while a guest is in.
- **Teardown:** leaving clears every duel timer, the link and the relay. Nothing fires afterwards.

## Phase 1: Foundations (no visible change)

### Task 1: Duel rules module

**Files:**
- Create: `match/rounds.js`
- Test: `test/rounds.test.mjs`

**Interfaces:** consumes `nextPair`, `isDestroyed` (`ui/random-mode.js`); produces the exports in Step 3. A result is `{ destroyed, shots, ms, down, total }`; `nextStep` → `null | { go } | { final }`.

- [ ] **Step 1: Failing test** `test/rounds.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { MATCH, TEMPLATES, playableTemplates, clampCount, buildRound, playEnd, compareResults, combinationWinner,
  createDuel, recordResult, bothDone, nextStep, standings, starterOf, formatSeconds } from '../match/rounds.js';
import { RANDOM } from '../ui/random-mode.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const seeded = (seed) => () => { seed = (seed * 1664525 + 1013904223) % 4294967296; return seed / 4294967296; };
const R = (destroyed, shots, ms, down = 10, total = 10) => ({ destroyed, shots, ms, down, total });
const base = { scoring: 'shots', mode: 'barrels', shots: 0, down: 0, total: 21, towerFell: false, elapsedMs: 0, sinceShotMs: 0 };
const played = (scoring, rows) => rows.reduce((d, [a, b], k) => recordResult(recordResult(d, k, 0, a), k, 1, b), createDuel({ scoring, pairs: rows.map(() => ({})) }));

test('TEMPLATES_Each_FiveToTenPairsNoExcludedWeapon', () => {
  for (const tpl of TEMPLATES) {
    assert.ok(tpl.pairs.length >= MATCH.minPairs && tpl.pairs.length <= MATCH.maxPairs, tpl.id);
    for (const [, w] of tpl.pairs) assert.ok(!RANDOM.excludedWeapons.includes(w), `${tpl.id} ${w}`);
  }
});
test('playableTemplates_IndexHtml_TargetsAndWeaponsExist', () => {
  const playable = playableTemplates([...html.matchAll(/data-mode="([a-z]+)"/g)].map((m) => m[1]));
  assert.ok(playable.length >= 4);
  for (const tpl of playable) for (const [, w] of tpl.pairs) assert.match(html, new RegExp(`data-type="${w}"`), `${tpl.id} ${w}`);
});
test('playableTemplates_MissingTarget_Dropped', () => {
  assert.deepEqual(playableTemplates(['barrels', 'woodbarrels', 'cards', 'bowling', 'cones', 'tyres', 'domino']).map((t) => t.id), ['warmup']);
});
test('clampCount_OutOfRange_ClampedOrDefault', () => {
  assert.deepEqual([3, 12, 8, 'x'].map(clampCount), [5, 10, 8, MATCH.defaultCount]);
});
test('buildRound_Template_PairsOrThrows', () => {
  assert.deepEqual(buildRound({ source: 'warmup' })[0], { target: 'barrels', weapon: 'basketball' });
  assert.throws(() => buildRound({ source: 'nope' }), /duel: unknown combinations nope/);
});
test('buildRound_Random_ClampedCountNoRepeatsInARow', () => {
  const pairs = buildRound({ source: 'random', count: 40, targets: ['a', 'b', 'c'], weapons: ['x', 'y'], rng: seeded(3) });
  assert.equal(pairs.length, 10);
  for (let i = 1; i < pairs.length; i++) { assert.notEqual(pairs[i].target, pairs[i - 1].target); assert.notEqual(pairs[i].weapon, pairs[i - 1].weapon); }
});
test('playEnd_Cases', () => {
  assert.equal(playEnd({ ...base, shots: 3, down: 5, elapsedMs: 9000 }), null);
  assert.deepEqual(playEnd({ ...base, down: 17 }), { destroyed: true });
  assert.deepEqual(playEnd({ ...base, mode: 'jenga', total: 54, towerFell: true }), { destroyed: true });
  assert.deepEqual(playEnd({ ...base, elapsedMs: MATCH.timeLimitMs }), { destroyed: false });
  assert.equal(playEnd({ ...base, shots: MATCH.shotLimit, sinceShotMs: 500 }), null);
  assert.deepEqual(playEnd({ ...base, shots: MATCH.shotLimit, sinceShotMs: MATCH.settleMs }), { destroyed: false });
  assert.equal(playEnd({ ...base, scoring: 'clock', shots: 99, sinceShotMs: 9999 }), null);
});
test('compareResults_Order', () => {
  assert.ok(compareResults('shots', R(true, 9, 90000), R(false, 1, 1000, 9, 10)) < 0);
  assert.ok(compareResults('shots', R(false, 15, 1, 6, 10), R(false, 15, 1, 5, 10)) < 0);
  assert.ok(compareResults('shots', R(true, 3, 30000), R(true, 4, 9000)) < 0);
  assert.ok(compareResults('shots', R(true, 3, 9000), R(true, 3, 9500)) < 0);
  assert.ok(compareResults('clock', R(true, 9, 9000), R(true, 2, 9500)) < 0);
  assert.equal(combinationWinner('shots', [R(true, 3, 9000), R(true, 3, 9000)]), null);
});
test('nextStep_GoThenFinal', () => {
  let d = recordResult(createDuel({ scoring: 'shots', pairs: [{}, {}] }), 0, 0, R(true, 3, 9000));
  assert.equal(bothDone(d, 0), false); assert.equal(nextStep(d, 0), null);
  d = recordResult(d, 0, 1, R(true, 4, 9000));
  assert.deepEqual(nextStep(d, 0), { go: 1 });
  d = recordResult(recordResult(d, 1, 0, R(true, 1, 1)), 1, 1, R(true, 1, 1));
  assert.deepEqual(nextStep(d, 1), { final: true });
});
test('recordResult_DuplicateOrBadIndex_Ignored', () => {
  const d = recordResult(createDuel({ scoring: 'shots', pairs: [{}] }), 0, 0, R(true, 2, 1000));
  assert.equal(recordResult(d, 0, 0, R(true, 1, 1)).results[0][0].shots, 2);
  assert.equal(recordResult(d, 5, 1, R(true, 1, 1)), d);
  assert.equal(recordResult(d, 0, 2, R(true, 1, 1)), d);
});
test('standings_LevelEverything_Draw', () => {
  const s = standings(played('shots', [[R(true, 2, 9000), R(true, 3, 9000)], [R(true, 5, 9000), R(true, 4, 9000)]]));
  assert.deepEqual(s, { points: [1, 1], shots: [7, 7], ms: [18000, 18000], winner: null });
});
test('standings_LevelPoints_FewerShotsThenTime', () => {
  assert.equal(standings(played('shots', [[R(true, 2, 9000), R(true, 3, 9000)], [R(true, 6, 9000), R(true, 4, 9000)]])).winner, 1);
  assert.equal(standings(played('clock', [[R(true, 2, 8000), R(true, 2, 9000)], [R(true, 2, 9500), R(true, 2, 9000)]])).winner, 0);
});
test('starterOf_Alternates', () => assert.deepEqual([0, 1, 2, 3].map(starterOf), [0, 1, 0, 1]));
test('formatSeconds_LocaleDecimal', () => {
  assert.equal(formatSeconds(12345, 'en-US'), '12.3');
  assert.equal(formatSeconds(12345, 'de-DE'), '12,3');
});
```

- [ ] **Step 2:** `node --test test/rounds.test.mjs` → FAIL (`Cannot find module '../match/rounds.js'`).

- [ ] **Step 3: Implement** `match/rounds.js`:

```js
// Duel rules (#122): combinations, turn end, result order, points, standings. Pure: no DOM, no THREE.
// Spec: docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md
import { nextPair, isDestroyed } from '../ui/random-mode.js';

export const MATCH = Object.freeze({
  minPairs: 5, maxPairs: 10, defaultCount: 7,
  shotLimit: 15,        // 'shots': the turn ends here once the pieces had settleMs to fall
  timeLimitMs: 120000,  // both scorings
  settleMs: 3000, countdownMs: 3000,
  boardMs: 4000,        // online: the combination board before the next one starts
  graceMs: 10000,       // online: how long the host waits past the limit for a missing result
});
export const SCORINGS = Object.freeze(['shots', 'clock']);

// [targetMode, weaponType]; 'bridges' turns playable once #116's targets exist
export const TEMPLATES = Object.freeze([
  { id: 'warmup', pairs: [['barrels', 'basketball'], ['woodbarrels', 'soccerball'], ['cards', 'tennisball'], ['bowling', 'bowlingball'], ['cones', 'football'], ['tyres', 'medball'], ['domino', 'cannonball']] },
  { id: 'stone', pairs: [['fortress', 'cannonball'], ['colosseum', 'bomb'], ['pyramid', 'wrecking'], ['gate', 'hammer'], ['towergate', 'grenade'], ['castlegate', 'catapult']] },
  { id: 'demolition', pairs: [['demolition', 'remotecharge'], ['demolitionwide', 'cutcharge'], ['chimney', 'dynamite'], ['bricktower', 'wrecking'], ['brickbox', 'anchor'], ['cylinder', 'timedcharge']] },
  { id: 'frames', pairs: [['frametower', 'f16'], ['frameblock', 'tire'], ['framehigh', 'laser'], ['framehall', 'disruptor'], ['spiraltower', 'lightning'], ['eiffel', 'slingshot'], ['crosses', 'spear'], ['spiral', 'hurricane']] },
  { id: 'bridges', pairs: [['towerbridge', 'cannonball'], ['goldengate', 'bomb'], ['towerbridge', 'wrecking'], ['goldengate', 'lightning'], ['towerbridge', 'sniper']] },
]);

export function playableTemplates(targetIds) {
  const have = new Set(targetIds);
  return TEMPLATES.filter((tpl) => tpl.pairs.every(([target]) => have.has(target)));
}

export function clampCount(n) {
  if (!Number.isInteger(n)) return MATCH.defaultCount;
  return Math.min(MATCH.maxPairs, Math.max(MATCH.minPairs, n));
}

// source: a template id or 'random' (pairs follow #115: no target or weapon twice in a row)
export function buildRound({ source, count, targets, weapons, rng }) {
  if (source === 'random') return randomPairs(clampCount(count), targets, weapons, rng);
  const tpl = TEMPLATES.find((x) => x.id === source);
  if (!tpl) throw new Error('duel: unknown combinations ' + source);
  return tpl.pairs.map(([target, weapon]) => ({ target, weapon }));
}

function randomPairs(count, targets, weapons, rng) {
  const pairs = [];
  let last;
  for (let i = 0; i < count; i++) { last = nextPair({ targets, weapons, last, rng }); pairs.push(last); }
  return pairs;
}

export function playEnd({ scoring, mode, shots, down, total, towerFell, elapsedMs, sinceShotMs }) {
  if (isDestroyed({ mode, down, total, towerFell })) return { destroyed: true };
  if (elapsedMs >= MATCH.timeLimitMs) return { destroyed: false };
  if (scoring === 'shots' && shots >= MATCH.shotLimit && sinceShotMs >= MATCH.settleMs) return { destroyed: false };
  return null;
}

const share = (r) => (r.total > 0 ? r.down / r.total : 0);

// < 0: a is better, > 0: b is better, 0: draw
export function compareResults(scoring, a, b) {
  if (a.destroyed !== b.destroyed) return a.destroyed ? -1 : 1;
  if (!a.destroyed && share(a) !== share(b)) return share(b) - share(a);
  if (scoring === 'shots' && a.shots !== b.shots) return a.shots - b.shots;
  return a.ms - b.ms;
}

export function combinationWinner(scoring, [a, b]) {
  const c = compareResults(scoring, a, b);
  if (c === 0) return null;
  return c < 0 ? 0 : 1;
}

export function createDuel({ scoring, pairs }) {
  return { scoring, pairs, results: pairs.map(() => [null, null]) };
}

// a second result for the same slot, or a bad k / player, changes nothing
export function recordResult(duel, k, player, result) {
  if (!duel.results[k] || (player !== 0 && player !== 1) || duel.results[k][player]) return duel;
  const results = duel.results.map((row, i) => (i === k ? row.map((r, p) => (p === player ? { ...result } : r)) : row));
  return { ...duel, results };
}

export function bothDone(duel, k) {
  return Boolean(duel.results[k]?.every(Boolean));
}

export function nextStep(duel, k) {
  if (!bothDone(duel, k)) return null;
  return k + 1 < duel.pairs.length ? { go: k + 1 } : { final: true };
}

export function standings(duel) {
  const points = [0, 0], shots = [0, 0], ms = [0, 0];
  for (const row of duel.results) {
    if (!row.every(Boolean)) continue;
    const w = combinationWinner(duel.scoring, row);
    if (w !== null) points[w]++;
    row.forEach((r, p) => { shots[p] += r.shots; ms[p] += r.ms; });
  }
  return { points, shots, ms, winner: overallWinner(duel.scoring, points, shots, ms) };
}

function overallWinner(scoring, points, shots, ms) {
  if (points[0] !== points[1]) return points[0] > points[1] ? 0 : 1;
  if (scoring === 'shots' && shots[0] !== shots[1]) return shots[0] < shots[1] ? 0 : 1;
  if (ms[0] !== ms[1]) return ms[0] < ms[1] ? 0 : 1;
  return null;
}

export const starterOf = (k) => k % 2;   // local mode: who plays combination k first (0 = player 1)

// one decimal in the OS region's format (regional format is decoupled from the UI language)
export function formatSeconds(ms, locale) {
  return new Intl.NumberFormat(locale, { minimumFractionDigits: 1, maximumFractionDigits: 1 }).format(ms / 1000);
}
```

- [ ] **Step 4:** Run `node --test test/rounds.test.mjs` and then `node --test test/*.test.mjs`. Expected: everything passes.

- [ ] **Step 5: Commit**: `git add match/rounds.js test/rounds.test.mjs && git commit -m "feat(duel): duel rules - templates, turn end, results, standings (#122)"`

### Task 2: Split layout module and view-rect refactor

**Files:**
- Create: `ui/split-layout.js`
- Test: `test/split-layout.test.mjs`
- Modify: `index.html` (the import, `setAim`, `resize`, `placeScope`, `renderScope`, and a view block)

**Interfaces:**
- Produces:
  - `fullRect(w, h)`
  - `halfRect(w, h, side)` with side `'left' | 'right'`; portrait means left = top
  - `toNdc(x, y, rect)`
  - `frameSize(w, h, maxW)`
  - `frameDue(now, lastAt, ms)`
- `index.html` produces `viewSide`, `viewRect()`, `setViewSide(side)`, and, under `?dev=1`, `window.__bsView`.

- [ ] **Step 1: Failing test** `test/split-layout.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fullRect, halfRect, toNdc, frameSize, frameDue } from '../ui/split-layout.js';

test('halfRect_Landscape_LeftRightCoverWidth', () => {
  assert.deepEqual(halfRect(1281, 720, 'left'), { x: 0, y: 0, w: 640, h: 720 });
  assert.deepEqual(halfRect(1281, 720, 'right'), { x: 640, y: 0, w: 641, h: 720 });
});
test('halfRect_Portrait_TopAndBottom', () => {
  assert.deepEqual(halfRect(390, 844, 'left'), { x: 0, y: 0, w: 390, h: 422 });
  assert.deepEqual(halfRect(390, 844, 'right'), { x: 0, y: 422, w: 390, h: 422 });
});
test('halfRect_UnknownSide_Throws', () => assert.throws(() => halfRect(10, 10, 'top'), /split: unknown side top/));
test('toNdc_FullRect_OldWindowMaths', () => assert.deepEqual(toNdc(320, 180, fullRect(1280, 720)), { x: (320 / 1280) * 2 - 1, y: -(180 / 720) * 2 + 1 }));
test('toNdc_RightHalfCentre_Zero', () => assert.deepEqual(toNdc(960, 360, halfRect(1280, 720, 'right')), { x: 0, y: 0 }));
test('frameSize_ScaledDownNeverUp', () => {
  assert.deepEqual(frameSize(640, 720, 320), { w: 320, h: 360 });
  assert.deepEqual(frameSize(200, 100, 320), { w: 200, h: 100 });
});
test('frameDue_AfterInterval', () => { assert.equal(frameDue(1500, 1000, 500), true); assert.equal(frameDue(1499, 1000, 500), false); });
```

- [ ] **Step 2:** Run → FAIL. **Step 3: Implement** `ui/split-layout.js`:

```js
// Split screen (#122): the window part a duel half covers, and aim coordinates inside it. Pure.
// Landscape (width >= height): 'left' / 'right' halves; portrait: 'left' = top half, 'right' = bottom half.
export function fullRect(width, height) {
  return { x: 0, y: 0, w: width, h: height };
}

export function halfRect(width, height, side) {
  if (side !== 'left' && side !== 'right') throw new Error('split: unknown side ' + side);
  const first = side === 'left';
  if (height > width) {
    const top = Math.floor(height / 2);
    return first ? { x: 0, y: 0, w: width, h: top } : { x: 0, y: top, w: width, h: height - top };
  }
  const left = Math.floor(width / 2);
  return first ? { x: 0, y: 0, w: left, h: height } : { x: left, y: 0, w: width - left, h: height };
}

export function toNdc(clientX, clientY, rect) {
  return { x: ((clientX - rect.x) / rect.w) * 2 - 1, y: -((clientY - rect.y) / rect.h) * 2 + 1 };
}

export function frameSize(width, height, maxWidth) {
  const s = Math.min(1, maxWidth / width);
  return { w: Math.max(1, Math.round(width * s)), h: Math.max(1, Math.round(height * s)) };
}

export function frameDue(now, lastAt, intervalMs) {
  return now - lastAt >= intervalMs;
}
```

- [ ] **Step 4: Wire it into `index.html`.**
  - Add the import after the `./ui/strings.js` import. `frameSize` and `frameDue` are used from Task 3 on.
  - After the `updateCamera();` call that follows `function updateCamera(){…}`, add a `// ---------- View rect (#122)` block:
    - `let viewSide = null;` (`null` = full window, `'left'` / `'right'` = that half; portrait: top / bottom)
    - `viewRect()` = `viewSide ? halfRect(innerWidth, innerHeight, viewSide) : fullRect(innerWidth, innerHeight)`
    - `placeCanvas(v)` writes `canvas.style` `position: fixed` + `left/top/width/height` px from `v`, or clears all five when `viewSide` is null. It writes only when a value changed.
    - `setViewSide(side)` sets `viewSide` and `canvas.width = canvas.height = 1`, so `resize()` re-fits on the next frame.
    - `if (new URLSearchParams(location.search).get('dev') === '1') window.__bsView = setViewSide;`
  - `setAim`: `const n = toNdc(e.clientX, e.clientY, viewRect()); mouseNDC.x = n.x; mouseNDC.y = n.y;`
  - `resize()`: the first lines become `const v = viewRect(); placeCanvas(v); const w = v.w, h = v.h;`
  - `renderScope()`: `const v = viewRect();`, then pass `v.w, v.h` instead of `innerWidth, innerHeight` to `aimToScreen` and `scopeRect`.
  - `placeScope(rect)`: `const v = viewRect();`, use `rect.size / v.h` and `scopeNdcTransform(rect, v.w, v.h)`, and the transform becomes `translate(${v.x + rect.x - rect.size / 2}px, ${v.y + rect.y - rect.size / 2}px)`.

- [ ] **Step 5:** Run `node --test test/*.test.mjs`. Expected: everything passes.

- [ ] **Step 6: Browser check** (port 8781, a screenshot per step, no console errors): 1280×720 single play hits a barrel as before; `?dev=1` + `__bsView('right')` puts the fitted view in the right half and a click at its centre fires at the view's centre; the sniper scope sits on the aim point; 390×844 + `__bsView('left')` uses the top half; `__bsView(null)` restores full screen.

- [ ] **Step 7: Commit**: `git add ui/split-layout.js test/split-layout.test.mjs index.html && git commit -m "refactor(view): render and aim through a view rect for split screen (#122)"`

## Phase 2: Local duel (one device)

### Task 3: ⚔ dialog (Same device) and the local turn controller

**Files:**
- Modify: `index.html`, `ui/strings.js` (the spec's `duel.*` keys from `duel.btn` to `duel.leaveNo`)

**Interfaces:**
- Consumes Tasks 1–2 and existing `index.html` functions (`selectTarget`, `setAmmo`, `weaponPool`, `allWeapons`, `visibleWeapons(hiddenWeapons)`, `shownTargets`, `buttonName`, `syncJengaToggle`, `stopRandomMode`, `stopAutoPlay`, `cancelCharge`, `reset`).
- Produces the functions named in Steps 4–6, plus, with `?dev=1`, `window.__bsDuel = { state: () => DUEL, endTurn: (d) => endTurn({ destroyed: d }) }`.
- `let DUEL = { active: false, online: false, phase: 'idle', names: [], scoring: 'shots', duel: null, k: 0, player: 0, pictures: [], turnAt: 0, seenShots: 0, lastShotAt: 0, timers: [] };` (phase: `idle | turn | countdown | play | board | final`; every timer id goes into `DUEL.timers`).

- [ ] **Step 1: Strings.** Add the keys above to `PAIRS` under `// duel (#122)`.

- [ ] **Step 2: Markup** (every static text gets `data-i18n`):
  - In `#mob-bar` before `#mob-rec`: `<button id="mob-duel" type="button" aria-controls="duel" title="Duel: two players, the same target and weapon" data-i18n-title="duel.btn" data-i18n-aria="duel.btn" aria-label="Duel: two players, the same target and weapon">⚔</button>`
  - After `#random-msg`:
    - `#duel` (`role="dialog" aria-modal="true" hidden`): tabs `#duel-tab-local` / `#duel-tab-online` (Online `hidden` until Task 6); `#duel-local` with `#duel-p1`, `#duel-p2` (`maxlength="24"`), radios `name="duel-scoring"` (`shots` / `clock`), `<select id="duel-source">`, `<select id="duel-count">` (5–10, default 7, enabled only for Random) and `#duel-start`; `#duel-back`
    - `#duel-bar` (`#duel-combo`, `#duel-pair`, `#duel-hud`, ✕ `#duel-quit`)
    - `#duel-other` (`<img id="duel-other-img" alt="" hidden>`, `#duel-other-card`, `#duel-other-result`)
    - `#duel-turn` (`#duel-turn-text`, `#duel-go`, `#duel-count-down`)
    - `#duel-confirm` (`duel.leave`, `#duel-leave-yes`, `#duel-leave-no`)

- [ ] **Step 3: CSS.**
  - `#mob-bar #mob-duel { min-width: 38px; }`. The dialogs copy the `#settings` panel look.
  - `body.duel` hides `#mob-target`, `#mob-weapon`, `#mob-paint`, `#mob-jenga-shoot`, `#mob-random`, `#mob-duel`, `#reset`, `#autoplay`, `#act-quake`, `.hud`, `#target` and `#ammo` (`display: none !important`).
  - `#duel-bar`, `#duel-other` and `#duel-turn` are `position: fixed`, placed by `layoutDuel()`. `#duel-other-img` gets `object-fit: contain; width: 100%; height: 100%`. Draw a 2 px divider between the halves.
  - Check how `#act-bar` and `#power` are anchored today. In `body.duel`, `layoutDuel()` sets their `left` / `width` (or `top`) so they stay at my half's bottom edge.

- [ ] **Step 4: Capture hook.** In `animate()`, right after `renderer.render(scene, camera); if (scoped) drawScopeDisc();`, add `runCapture();`. Before the Loop section, add:

```js
// ---------- Canvas capture (#122): WebGL pixels are only readable right after the render ----------
let captureWanted = null;
const captureEl = document.createElement('canvas');
function captureCanvas(maxW, cb) { captureWanted = { maxW, cb }; }
function runCapture() {
  if (!captureWanted) return;
  const { maxW, cb } = captureWanted;
  captureWanted = null;
  const size = frameSize(canvas.width, canvas.height, maxW);
  captureEl.width = size.w; captureEl.height = size.h;
  captureEl.getContext('2d').drawImage(canvas, 0, 0, size.w, size.h);
  cb(captureEl);
}
```

- [ ] **Step 5: Guards.**
  - `if (inDuel()) return;` as the first line of the `targetEl`, `ammoEl`, `randomBtn` and `autoPlayEl` click handlers and of the Quake `holdButton` press callback. `#reset` click: `if (!inDuel()) reset();`
  - Main keydown handler, right after `const k = e.key.toLowerCase();`: `if (inDuel()) { duelKey(e, k); return; }`. While `duelPlaying()`, `duelKey` passes only `k` (`detonateRemoteCharges()`), `CUT_KEY` (`cutTether()`) and Space (pull). Escape opens `#duel-confirm`. The keyup handler stays.
  - `canvas` `pointerdown`, after the touch and orbit branches: `if (inDuel() && !duelPlaying()) return;`

- [ ] **Step 6: Duel block** (after the Random-mode block):
  - `openDuelDialog()` (on `#mob-duel`; `#duel-back` closes): fill `#duel-source` from `playableTemplates(shownTargets())` (`tr('duel.tpl.' + id)`) plus `random` (`tr('duel.random')`). Names default to `tr('duel.player', { n })`.
  - `#duel-start` → `startLocalDuel(...)`:
    1. `stopRandomMode(); stopAutoPlay(); cancelCharge();`
    2. `pairs = buildRound({ source, count, targets: shownTargets(), weapons: weaponPool(allWeapons(), visibleWeapons(hiddenWeapons)), rng: Math.random })`
    3. Set `active`, `online: false`, the trimmed names (empty → default), `scoring`, `duel: createDuel(...)`, `k: 0`, `pictures: pairs.map(() => [null, null])`.
    4. Add `body.duel`, close the dialog, `beginTurn(starterOf(0))`.
  - `beginTurn(player)`:
    1. `phase = 'turn'`, `setViewSide(player ? 'right' : 'left')`.
    2. `setAmmo(pair.weapon); selectTarget(pair.target);`, and for Jenga `jengaShoot = true; syncJengaToggle();`. Then `layoutDuel()`.
    3. The other half shows the other player's picture for k if there is one (`#duel-other-img` + `#duel-other-result`), else `#duel-other-card` with `tr('duel.next', { name })`.
    4. `#duel-turn` shows `tr('duel.yourTurn', { name })` and `#duel-go`.
  - `layoutDuel()` puts `#duel-bar`, `#duel-turn`, `#act-bar` and `#power` on `viewRect()`, and `#duel-other` on the other side's `halfRect`. It runs from `beginTurn` and from `resize` while `inDuel()`.
  - `goTurn()` (`#duel-go`; online in Task 7): `phase = 'countdown'`, 3 · 2 · 1 in `#duel-count-down` (`MATCH.countdownMs`), then `tr('duel.go')`. Then `phase = 'play'`, `turnAt = lastShotAt = performance.now()`, `seenShots = 0`, and hide the overlay.
  - `updateDuel(now)`, called in the loop right before `updateRandomMode();`:

```js
function updateDuel(now) {
  if (!duelPlaying()) return;
  if (shots !== DUEL.seenShots) { DUEL.seenShots = shots; DUEL.lastShotAt = now; }
  const down = barrels.filter((b) => b.down).length;
  const end = playEnd({ scoring: DUEL.scoring, mode: targetMode, shots, down, total: barrels.length, towerFell: jengaOver,
    elapsedMs: now - DUEL.turnAt, sinceShotMs: now - DUEL.lastShotAt });
  paintDuelHud(down, now);
  if (end) endTurn(end);
}
```

  - `paintDuelHud` updates the DOM at most every 100 ms: `#duel-combo` = `tr('duel.combo', { k: k + 1, n })`, `#duel-pair` = both `buttonName`s, `#duel-hud` = `tr('duel.hud', { down, total, shots, time: formatSeconds(now - turnAt, navigator.language) })`.
  - `endTurn({ destroyed })`: `cancelCharge()`, `phase = 'idle'`, then record `{ destroyed, shots, ms: Math.min(now - turnAt, MATCH.timeLimitMs), down, total }` with `recordResult`. Then `captureCanvas(960, (c) => { DUEL.pictures[k][player] = c.toDataURL('image/jpeg', 0.8); afterTurn(); })`.
  - `afterTurn()`: if the other player has no result for k, `beginTurn(1 - player)`. Otherwise a board **stub** (Task 4 replaces it) shows both results in `#duel-other-result` (`duel.destroyed` / `duel.notDestroyed`, `pct = round(100 · down / total)`) and calls `nextCombination()` after 2 s.
  - `nextCombination()`: `step = nextStep(DUEL.duel, DUEL.k)`. On `go`, set `k` and `beginTurn(starterOf(k))`. On `final`, `leaveDuel()` (Task 4 changes this).
  - `leaveDuel()`: clear `DUEL.timers`, `active = false`, `phase = 'idle'`, `setViewSide(null)`, remove `body.duel`, hide the duel elements, `reset()`.
  - `#duel-quit` and Escape open `#duel-confirm` (Yes → `leaveDuel()`, No → close). `relabel()` re-labels the dialog options and any duel text on screen.

- [ ] **Step 7:** Run `node --test test/*.test.mjs`. Expected: everything passes, including `strings` and `strings-markup`.

- [ ] **Step 8: Browser check (screenshot gate)** on port 8782 with `?dev=1`.
  1. 1280×720: ⚔ → Same device → `warmup` → Start. Expect "Player 1, your turn" left and "Player 2 is next" right. Screenshot.
  2. Go, wait 3.5 s, fire 2 shots. Expect the HUD to count shots and time. Screenshot.
  3. `__bsDuel.endTurn(true)`. Expect a picture left and Player 2's turn right. Screenshot.
  4. Locks: press `R`, Shift, `1`, and click `#autoplay`, `#mob-random` and a `#target` button from script. Expect `targetMode`, `ammoType` and `shots` unchanged.
  5. `__bsDuel.endTurn(false)`. Expect combination 2 to start with Player 2 on the right.
  6. 390×844, step 1 again. Expect stacked halves and a top bar with ⏺ ⚙ ?. Screenshot.
  7. ✕ → Leave. Expect single play to work again. Stop the server.

- [ ] **Step 9: Commit**: `git add index.html ui/strings.js && git commit -m "feat(duel): local split-screen duel with turns (#122)"`

### Task 4: Combination board, final scoreboard, docs

**Files:**
- Modify: `index.html`, `ui/strings.js` (the spec's keys `duel.board` … `hint.duel.touch`), `README.md`, `CHANGELOG.md`

**Interfaces:**
- Consumes: `combinationWinner`, `standings`, `formatSeconds`; `DUEL`, `nextCombination`, `leaveDuel`.
- Produces: `showBoard()` (replaces the stub), `showFinal(note)`, `resultText(r, scoring)`, `rematchLocal()`.

- [ ] **Step 1: Strings.** Add the keys above.
- [ ] **Step 2: Markup and CSS.**
  - `#duel-board`: a centered panel with the title, the pair, two `.duel-row`s (🏆, name, `resultText`), the points so far and `#duel-board-next`.
  - `#duel-final`: the title (`duel.wins` / `duel.draw`), and `<table id="duel-final-table">` with columns # · combination · player 1 · player 2, followed by `duel.points` and `duel.totals` rows. It also has `#duel-rematch`, `#duel-final-leave` and `#duel-final-note`.
  - Fill everything with `textContent`.
  - On a phone the panel scrolls (`max-height: 80vh; overflow: auto`).
- [ ] **Step 3: Logic.**
  - `resultText(r, scoring)`: a destroyed result shows `duel.cellShots` ("Fewest shots") or `duel.cellTime`; otherwise `duel.cellMiss` (`pct`).
  - `showBoard()`: `phase = 'board'`. 🏆 goes to `combinationWinner`, the points come from `standings(DUEL.duel).points`, and `#duel-board-next` → `nextCombination()`.
  - In `nextCombination()`, `final` → `showFinal('')`.
  - `showFinal(note)`: `phase = 'final'`, `setViewSide(null)`, hide the bar and the other half; one row per combination (a missing result shows `–`); the title from `standings().winner`. `#duel-rematch` → `rematchLocal()` (`startLocalDuel` with the same settings, freshly drawn pairs); `#duel-final-leave` → `leaveDuel()`.
  - Hint: append ` · ` plus the `hint.duel.desk` / `hint.duel.touch` text to the end of `hint.desk` / `hint.touch` in `PAIRS` (en and de).
- [ ] **Step 4: Docs.**
  - README (desktop and phone table rows after **Random mode**) and CHANGELOG: the Phase 2 texts in the spec's "Docs text" section.
- [ ] **Step 5:** Run `node --test test/*.test.mjs`. Expected: everything passes.
- [ ] **Step 6: Browser check** on port 8783 with `?dev=1`. Play a Random duel with count 5, ending every turn with `__bsDuel.endTurn(true|false)`. Expect the board after each combination with the right 🏆, a final table of 5 rows with the right totals, and Rematch starting a new duel. Screenshots: the board, and the final at 1280×720 and 390×844. Stop the server.
- [ ] **Step 7: Commit**: `git add index.html ui/strings.js README.md CHANGELOG.md && git commit -m "feat(duel): combination board and final scoreboard (#122)"`

## Phase 3: Connect (online lobby, behind `?dev=1`)

> **Wording (glossary rewording after phase 2):** player-facing text follows [`docs/glossary.md`](../../glossary.md): the UI calls the mode **Contest** (Wettkampf) with the 🏆 button (not ⚔ Duel), rounds are made of **pairs** (Paare, not combinations), the counter counts **tries** (Versuche, not shots), and players throw a **tool** at an **object**. The spec's "Strings" and "Docs text" sections already use these words; code names (`DUEL`, `duel.*`, `shots`, function names) stay. `test/glossary.test.mjs` fails on the old words.

### Task 5: Network modules: verbatim copies, Barrel Blast codec, ADR

**Files:**
- Create: verbatim `net/relayclient.js`, `net/netlink.js`, `net/netnames.js`; `net/netcodec.js`, `test/netcodec.test.mjs`; ported `test/relayclient.test.mjs`, `test/netlink.test.mjs`, `test/netnames.test.mjs`; `docs/adr/0001-signaling-relay.md`, `AGENT-NOTES.md`
- Modify: `ui/strings.js` (`net.funnyNames`)

**Interfaces:** `net/netcodec.js` exports `CODE_VERSION`, `CODE_TTL`, `CODE_SKEW`, `CODE_MAX`, `MSG_MAX`, `NAME_MAX`, `FRAME_MAX`, `encodeCode(role, sdp, nowSec)`, `decodeCode(code, role, nowSec)`, `cleanName`, `parseMessage(raw, { targets, weapons, sources })` (Sets), `joinLinkFor`, `readJoinHash`, `isJpegFrame(buf)`. `start` pairs come out as `{ target, weapon }`.

- [ ] **Step 1: Copy verbatim** the three files into `net/` with the `gh api` command from the Global Constraints.
- [ ] **Step 2: Port the tests** `tests/{relayclient,netlink,netnames}.test.mjs` from the same SHAs into `test/`, changing only import paths (`../X.js` → `../net/X.js`, `../strings.js` → `../ui/strings.js`) and, in netnames, the pool (`STRINGS[lang]['net.funnyNames']`). Add `net.funnyNames` (en, de) so every pool assertion holds.
- [ ] **Step 3: Failing test** `test/netcodec.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeCode, decodeCode, parseMessage, isJpegFrame, readJoinHash, joinLinkFor, CODE_TTL, MSG_MAX, FRAME_MAX } from '../net/netcodec.js';

const ctx = { targets: new Set(['barrels', 'cards']), weapons: new Set(['bomb']), sources: new Set(['warmup', 'random']) };
const P = (o) => parseMessage(JSON.stringify(o), ctx);
const pairs = (n, extra = []) => [...Array.from({ length: n }, () => ({ t: 'barrels', w: 'bomb' })), ...extra];
const prog = { k: 0, shots: 3, down: 5, total: 21, ms: 9000 };
const lobby = { type: 'lobby', you: 0, scoring: 'shots', source: 'warmup', count: 7, players: [{ id: 0, name: 'A', ready: true }] };

test('code_RoundTripAndErrors', async () => {
  const sdp = 'v=0\r\no=- 1 2 IN IP4 127.0.0.1\r\n', h = await encodeCode('H', sdp, 1000);
  assert.match(h, /^B1H\./);
  assert.deepEqual(await decodeCode(h, 'H', 1010), { ok: true, t: 1000, sdp });
  assert.equal((await decodeCode(await encodeCode('G', sdp, 1000), 'G', 1000)).ok, true);
  assert.equal((await decodeCode(h, 'G', 1000)).error, 'role');
  assert.equal((await decodeCode(h, 'H', 1001 + CODE_TTL)).error, 'expired');
  assert.equal((await decodeCode('R6H.abc', 'H', 1000)).error, 'format');
  assert.equal((await decodeCode(h.replace('B1', 'B9'), 'H', 1000)).error, 'version');
  assert.equal((await decodeCode('x'.repeat(16001), 'H', 1000)).error, 'size');
});
test('parseMessage_HelloLobbyReady', () => {
  assert.deepEqual(P({ type: 'hello', name: ' Bob\u0007 ', custom: true }), { type: 'hello', name: 'Bob', custom: true });
  assert.equal(P({ ...lobby, players: [...lobby.players, { id: 1, name: 'B', ready: false }], you: 1 }).players.length, 2);
  for (const bad of [{ scoring: 'x' }, { source: 'nope' }, { count: 4 }, { count: 11 }, { you: 1 }, { players: [] },
    { players: [{ id: 0, name: 'A', ready: true }, { id: 0, name: 'B', ready: true }] }]) assert.equal(P({ ...lobby, ...bad }), null, JSON.stringify(bad));
});
test('parseMessage_Start_FiveToTenKnownPairs', () => {
  assert.deepEqual(P({ type: 'start', scoring: 'clock', pairs: pairs(5) }).pairs[0], { target: 'barrels', weapon: 'bomb' });
  for (const p of [pairs(4), pairs(11), pairs(4, [{ t: 'jenga', w: 'bomb' }]), pairs(4, [{ t: 'cards', w: 'laser' }])])
    assert.equal(P({ type: 'start', scoring: 'shots', pairs: p }), null);
});
test('parseMessage_ProgDone_Ranges', () => {
  assert.deepEqual(P({ type: 'prog', ...prog, extra: 1 }), { type: 'prog', ...prog });
  assert.deepEqual(P({ type: 'done', ...prog, destroyed: false, id: 1 }), { type: 'done', ...prog, destroyed: false, id: 1 });
  assert.equal(P({ type: 'done', ...prog }), null);
  for (const bad of [{ k: 10 }, { shots: -1 }, { shots: 1000 }, { total: 0 }, { down: 22 }, { ms: 600001 }, { ms: NaN }])
    assert.equal(P({ type: 'prog', ...prog, ...bad }), null, JSON.stringify(bad));
});
test('parseMessage_SmallAndGarbage', () => {
  assert.deepEqual([P({ type: 'go', k: 3 }), P({ type: 'deny', reason: 'full' }), P({ type: 'back' }), P({ type: 'bye' })],
    [{ type: 'go', k: 3 }, { type: 'deny', reason: 'full' }, { type: 'back' }, { type: 'bye' }]);
  for (const raw of [null, '', '[]', '{', 'x'.repeat(MSG_MAX + 1), '{"type":"__proto__"}', '{"type":"eval"}']) assert.equal(parseMessage(raw, ctx), null);
});
test('isJpegFrame_MagicAndSize', () => {
  const jpeg = (n) => { const b = new Uint8Array(n); b.set([0xff, 0xd8, 0xff]); return b.buffer; };
  assert.equal(isJpegFrame(jpeg(100)), true);
  assert.equal(isJpegFrame(jpeg(FRAME_MAX + 1)), false);
  assert.equal(isJpegFrame(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer), false);
});
test('joinLink_RoundTrip', () => assert.equal(readJoinHash(new URL(joinLinkFor('https://x.y', '/', 'B1H.a b')).hash), 'B1H.a b'));
```

- [ ] **Step 4:** Run `node --test test/netcodec.test.mjs test/netlink.test.mjs` → FAIL.
- [ ] **Step 5: Implement `net/netcodec.js`.**
  - Header comment: Barrel Blast's own duel codec. It copies the helpers and the code, name and join-link bodies from game-rhyflitzer `netcodec.js` @ 2638ec3; the `B` prefix and the missing region are ours.
  - Copy its `b64url`, `fromB64url`, `through`, `deflate` and `inflate` unchanged (its lines 99–129), and at the end its `JOIN_PREFIX`, `joinLinkFor` and `readJoinHash` unchanged.
  - Between them:

```js
import { SCORINGS, MATCH } from '../match/rounds.js';

export const CODE_VERSION = 1, CODE_TTL = 600, CODE_SKEW = 60, CODE_MAX = 16000, MSG_MAX = 4096, NAME_MAX = 24;
export const FRAME_MAX = 48000;   // bytes of one JPEG frame on the pose channel
const K_MAX = MATCH.maxPairs - 1, int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, bool = (v) => typeof v === 'boolean';

// encodeCode / decodeCode / cleanName: Rhyflitzer's bodies (its lines 135-187) with only these changes: the prefix is
// `B${CODE_VERSION}${role}.` (decode regex /^B(\d+)([HG])\.(.+)$/); the payload is { t, s } with no `g` (region),
// so encode takes (role, sdp, nowSec), decode drops the `g` check and returns { ok: true, t, sdp }.

// parseProgress, parseDone, parseLobby (+ parsePlayer): write them to the spec's message table (the tests pin
// the ranges); each returns a fresh object built field by field ({ type, ... } as in the tests), or null.
function parseStart(m, ctx) {
  if (!SCORINGS.includes(m.scoring) || !Array.isArray(m.pairs) || m.pairs.length < MATCH.minPairs || m.pairs.length > MATCH.maxPairs) return null;
  const pairs = m.pairs.map((p) => (p && ctx.targets.has(p.t) && ctx.weapons.has(p.w) ? { target: p.t, weapon: p.w } : null));
  return pairs.every(Boolean) ? { type: 'start', scoring: m.scoring, pairs } : null;
}

const VALIDATORS = {
  hello: (m) => { const name = cleanName(m.name); return name ? { type: 'hello', name, custom: m.custom === true } : null; },
  deny: (m) => (['full', 'started'].includes(m.reason) ? { type: 'deny', reason: m.reason } : null),
  lobby: parseLobby,
  ready: (m) => (bool(m.on) ? { type: 'ready', on: m.on } : null),
  start: parseStart,
  go: (m) => (int(m.k, 0, K_MAX) ? { type: 'go', k: m.k } : null),
  prog: (m) => { const p = parseProgress(m); return p ? { type: 'prog', ...p } : null; },
  done: parseDone,
  back: () => ({ type: 'back' }),
  bye: () => ({ type: 'bye' }),
};

// a fresh object with only known fields, or null; never throws, never evals
export function parseMessage(raw, ctx) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MSG_MAX) return null;
  let msg;
  try { msg = JSON.parse(raw); } catch (e) { return null; }
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return null;
  const validate = Object.prototype.hasOwnProperty.call(VALIDATORS, msg.type) ? VALIDATORS[msg.type] : null;
  return validate ? validate(msg, ctx) : null;
}

export function isJpegFrame(buf) {
  if (!(buf instanceof ArrayBuffer) || buf.byteLength < 4 || buf.byteLength > FRAME_MAX) return false;
  const b = new Uint8Array(buf, 0, 3);
  return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
}
```

- [ ] **Step 6: ADR and notes.** `docs/adr/0001-signaling-relay.md`, adapted from game-tschau-sepp's ADR 0001: the shared relay as the documented exception to the stack's "no signaling server" rule, game `barrel-shooter`, prefix `BBL`, the copies by SHA, "Connect without server" always visible. `AGENT-NOTES.md` (`# Agent notes`, `## Duel relay (ADR 0001)`): don't remove the relay; the `net/` copies are verbatim (fix them in game-rhyflitzer, copy over); validate with `decodeCode` / `parseMessage` / `isJpegFrame`; tests never contact the relay.
- [ ] **Step 7:** Run `node --test test/*.test.mjs`. Expected: everything passes. Diffing each `net/` copy against its `gh api` source must print nothing.
- [ ] **Step 8: Commit**: `git add net/ test/netcodec.test.mjs test/relayclient.test.mjs test/netlink.test.mjs test/netnames.test.mjs ui/strings.js docs/adr/0001-signaling-relay.md AGENT-NOTES.md && git commit -m "feat(net): relay client, WebRTC link and duel codec from Rhyflitzer (#122)"`

### Task 6: Lobby rules, Online tab and lobby UI (dev only)

**Files:**
- Create: `match/lobby.js`, `test/lobby.test.mjs`
- Modify: `index.html`, `ui/strings.js` (the spec's keys `net.name` … `net.lost`)

**Interfaces:** `match/lobby.js` exports `HOST 0`, `GUEST 1`, `createLobby(hostName, { scoring, source, count })`, `admitHello(lobby, name, running, { custom, pool, rnd })` → `{ lobby } | { deny }`, `removeGuest`, `setGuestReady(lobby, on)`, `setSettings`, `canStart`, `lobbyMessage(lobby, you)`. `index.html` adds `NET = { role, link, relay, room, lobby, you }`, `netCtx`, `netMessage(peerId, raw)`, `netPeerState(peerId, state)`, `openLobby`, `netLeave`.

- [ ] **Step 1: Failing test** `test/lobby.test.mjs`:

```js
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { HOST, GUEST, createLobby, admitHello, removeGuest, setGuestReady, setSettings, canStart, lobbyMessage } from '../match/lobby.js';

const S = { scoring: 'shots', source: 'warmup', count: 7 };
const two = () => admitHello(createLobby('Ann', S), 'Bob', false).lobby;
test('createLobby_HostOnlyReady', () => assert.deepEqual(createLobby('Ann', S).players, [{ id: HOST, name: 'Ann', ready: true }]));
test('admitHello_Free_GuestNotReady', () => assert.deepEqual(two().players[1], { id: GUEST, name: 'Bob', ready: false }));
test('admitHello_FullOrRunning_Denied', () => {
  assert.deepEqual(admitHello(two(), 'Cid', false), { deny: 'full' });
  assert.deepEqual(admitHello(createLobby('Ann', S), 'Bob', true), { deny: 'started' });
});
test('admitHello_NameClash_PoolNameUnlessCustom', () => {
  assert.equal(admitHello(createLobby('Ann', S), 'ann', false, { custom: false, pool: ['Ann', 'Zed'], rnd: () => 0 }).lobby.players[1].name, 'Zed');
  assert.equal(admitHello(createLobby('Ann', S), 'Ann', false, { custom: true, pool: ['Zed'] }).lobby.players[1].name, 'Ann');
});
test('setSettings_ClearsGuestReady', () => {
  const ready = setGuestReady(two(), true);
  assert.equal(canStart(ready), true);
  const changed = setSettings(ready, { ...S, scoring: 'clock' });
  assert.equal(changed.settings.scoring, 'clock'); assert.equal(canStart(changed), false);
});
test('removeGuest_HostOnly', () => assert.equal(removeGuest(two()).players.length, 1));
test('lobbyMessage_Guest', () => assert.deepEqual(lobbyMessage(two(), GUEST),
  { type: 'lobby', you: 1, scoring: 'shots', source: 'warmup', count: 7, players: [{ id: 0, name: 'Ann', ready: true }, { id: 1, name: 'Bob', ready: false }] }));
```

- [ ] **Step 2: Implement** `match/lobby.js` to the test (header: `// The duel lobby (#122): exactly two players; host 0 sets scoring and combinations, guest 1 gets ready. Pure.`). Every function returns a new lobby `{ settings, players: [{ id, name, ready }] }`. The host is always ready. `admitHello` denies `started` before `full`, and swaps a non-custom guest name that equals the host's (case-insensitive) for `uniqueFunnyName(pool, [hostName], rnd)` from `../net/netnames.js`. `setSettings` un-readies the guest. `canStart` needs two players, both ready. Run the test. Expected: it passes.

- [ ] **Step 3: Strings.** Add the spec's `net.*` keys. The `de` texts use real UTF-8 umlauts and „…" quotes.
- [ ] **Step 4: Wiring in `index.html`** (behaviour: the spec's "Online flow", Connect and Lobby bullets).
  - Imports from `./net/relayclient.js`, `./net/netlink.js` (`createLink`, `HOST_ID`, `STUN`), `./net/netnames.js`, `./net/netcodec.js` and `./match/lobby.js`. Add the relay constants, `const DEV = new URLSearchParams(location.search).get('dev') === '1';`, and `netIce()` (`[]` for `?netice=none`, else `STUN`). `#duel-tab-online` shows only if `DEV`.
  - `#duel-online` ports Rhyflitzer's `#mp` dialog and flow (`index.html` @ 2638ec3: markup lines 950–998, logic `openMp` … `netRelayAnswer` plus the guest side) with `duel-net-*` ids: name + 🎲 (`rerollName`, `parsePool(tr('net.funnyNames'))`), Create / Join, room box, "Connect without server" (offer / answer, Copy, invite link, code clock), status line. Simplify it: one guest (`relay.create(1)`, one manual offer), no region, errors mapped to the `net.*` keys. Every relay `signal.data` and pasted code goes through `decodeCode` before `hostAccept` / `guestAnswer`. A `#join=` hash at boot opens Online → Join.
  - Channel `open`: close the relay; the guest sends `hello`; the host either sends `deny` and closes that peer, or sends `lobbyMessage(lobby, GUEST)` and runs `openLobby()`.
  - `#duel-lobby`: room line, two player rows (👑, ✔, `net.you`), scoring / source / count (disabled for the guest), `#duel-net-start` (host, enabled by `canStart`), `#duel-net-ready` (guest, `aria-pressed`), `#duel-net-leave`, status line. Every host change goes through `setSettings` and resends the lobby. Guest Ready → `{ type: 'ready', on }` → `setGuestReady` → resend.
  - `netCtx()` = Sets of the `#target` `data-mode`s, the `#ammo` `data-type`s, and the `TEMPLATES` ids plus `'random'`. `netMessage(peerId, raw)` drops anything `parseMessage(raw, netCtx())` refuses. The host takes `hello` / `ready` / `prog` / `done` / `bye` only from peer 1; the guest takes the rest only from `HOST_ID`. Until Task 7, `start` / `go` / `prog` / `done` only log under `DEV`.
  - `netPeerState`: a guest losing the host (`failed` / `closed` / `disconnected` / `timeout`) → `net.lost`, back to the dialog. A host losing peer 1 → `removeGuest`, `net.waiting`, the invite again. `netLeave()`: `bye`, `closeAll()`, close the relay, reset `NET`, hide the panels.
- [ ] **Step 5:** Run `node --test test/*.test.mjs`. Expected: everything passes.
- [ ] **Step 6: Browser check.** Port 8784, two pages at `/?dev=1&netice=none`, relay blocked.
  A: 🏆 → Online → `Ann` → Create a contest → Connect without server. B: `Bob` → Join → Connect without server → paste A's offer → Make my answer. A: paste the answer → Connect. Expect both lobbies within 20 s. A picks Clock + Random 8 → shown disabled on B. B Ready → A's Start enabled. A changes the count → B un-readied. B Leave → `net.waiting` on A. Screenshot both lobbies; stop the server.
- [ ] **Step 7: Commit**: `git add match/lobby.js test/lobby.test.mjs index.html ui/strings.js && git commit -m "feat(duel): online lobby with room codes and manual codes, dev only (#122)"`

## Phase 4: Online duel

### Task 7: Online combinations and the opponent progress half

**Files:**
- Modify: `match/rounds.js`, `test/rounds.test.mjs`, `index.html`, `ui/strings.js` (`net.oppDone`, `net.oppPlaying`, `net.waitOpp`, `net.youDone`)

**Interfaces:**
- Adds to `match/rounds.js`: `overdue(startedAt, now)`, `fallbackResult(lastProg)`.
- `index.html`: `startOnlineDuel(pairs, scoring)`, `hostGo(k)`, `onGo(k)`, `onProgress(m)`, `onDone(m)`, `checkStep()`, `paintOpponent()`, `oppPeer()`.
- Player 0 is the host, 1 the guest. My side is always `left`.

- [ ] **Step 1: Failing tests**, appended to `test/rounds.test.mjs` (extend its import):

```js
test('overdue_PastLimitSettleGrace_True', () => {
  const limit = MATCH.timeLimitMs + MATCH.settleMs + MATCH.graceMs;
  assert.equal(overdue(1000, 1000 + limit), false);
  assert.equal(overdue(1000, 1001 + limit), true);
});
test('fallbackResult_LastProgress_NotDestroyedAtLimit', () => {
  assert.deepEqual(fallbackResult({ k: 0, shots: 4, down: 9, total: 21, ms: 5 }), { destroyed: false, shots: 4, down: 9, total: 21, ms: MATCH.timeLimitMs });
  assert.deepEqual(fallbackResult(null), { destroyed: false, shots: 0, down: 0, total: 1, ms: MATCH.timeLimitMs });
});
```

  Implement them after `nextStep`:

```js
// online: the host gives up waiting for a result this long after `go`
export function overdue(startedAt, now) { return now - startedAt > MATCH.timeLimitMs + MATCH.settleMs + MATCH.graceMs; }
// online: the result that stands in for one that never came
export function fallbackResult(last) {
  return { destroyed: false, shots: last?.shots ?? 0, down: last?.down ?? 0, total: last?.total ?? 1, ms: MATCH.timeLimitMs };
}
```

- [ ] **Step 2: Strings.** Add the four keys.
- [ ] **Step 3: Start.**
  - Host Start: `pairs = buildRound({ ...lobby.settings, targets: shownTargets(), weapons: weaponPool(allWeapons(), visibleWeapons(hiddenWeapons)), rng: Math.random })`; send `{ type: 'start', scoring, pairs: pairs.map((p) => ({ t: p.target, w: p.weapon })) }`; `startOnlineDuel(pairs, scoring)`; `hostGo(0)`.
  - Guest: a parsed `start` → `startOnlineDuel(m.pairs, m.scoring)`. A raw `type === 'start'` that `parseMessage` refuses means another build → `net.version`, `netLeave()`.
  - `startOnlineDuel`: `DUEL = { ...DUEL, active: true, online: true, names, scoring, duel: createDuel(...), k: 0, me: NET.role === 'H' ? 0 : 1, oppProg: null, progAt: 0, frameAt: 0, frameBusy: false, frameUrl: null }` (numbers, not `undefined`: `frameDue(undefined)` is never due). Then `body.duel`, `setViewSide('left')`, `layoutDuel()`, other half `net.waitOpp`.
  - `hostGo(k)`: send `{ type: 'go', k }`, then `onGo(k)`. `onGo(k)`: hide the board; set `k`, `oppProg = null`, `goAt = performance.now()`; `setAmmo` / `selectTarget` / Jenga line; `goTurn()` directly (no Go button).
- [ ] **Step 4: Progress, results, steps.**
  - `updateDuel`, while playing online: `if (frameDue(now, DUEL.progAt, 250)) { DUEL.progAt = now; NET.link.send(oppPeer(), { type: 'prog', k, shots, down, total, ms }); }` (`oppPeer()` = `1` on the host, `HOST_ID` on the guest).
  - Online `endTurn`: `recordResult` for `DUEL.me`, send `{ type: 'done', k, ...result }`, show `net.youDone` over my half's capture, `checkStep()`.
  - `onProgress(m)` (only `m.k === DUEL.k`): `oppProg = m`, `paintOpponent()`: name, `🎯 down/total`, `💥 shots`, `⏱ formatSeconds(ms)`, and a bar for `down / downNeeded(total)` capped at 100 %.
  - `onDone(m)` (only `m.k === DUEL.k`): the player is `m.id` when the guest receives one (the host's fallback for the guest), else the opponent. `recordResult`, `net.oppDone`, `checkStep()`.
  - `checkStep()`: on the host, when `nextStep` is set, `showBoard()` with `duel.nextIn` counting down `MATCH.boardMs`, then `hostGo(step.go)` or `showFinal('')`. On the guest, `bothDone` → `showBoard()` (no button), and `showFinal('')` after the last one.
  - Host watchdog in `updateDuel` (also while not playing): online host, no guest result for `k`, `overdue(DUEL.goAt, now)` → record `fallbackResult(DUEL.oppProg)`, send `{ type: 'done', k, ...r, id: 1 }`, `checkStep()`.
  - Rematch: the host's `#duel-rematch` sends `back` and `openLobby()` with `setGuestReady(false)`. The guest's Rematch is hidden; on `back` it closes the final board and opens the lobby.
  - Leaving: `#duel-quit` / Leave → `netLeave()` + `leaveDuel()`. A `bye` or lost peer mid-duel → `showFinal(tr('net.left'))` (or `net.lost`) + `netLeave()`.
  - Dev hook: `__bsDuel.forceOverdue = () => { DUEL.goAt = -1e9; }`.
- [ ] **Step 5:** Run `node --test test/*.test.mjs`. Expected: everything passes.
- [ ] **Step 6: Browser check.** Port 8785, the Task 6 setup.
  `warmup`, Fewest tries, B Ready, A Start → both on Barrels · Basketball after the countdown. A throws once → B's card shows 💥 1 within 1 s. `endTurn(true)` on A then B → board on both, pair 2 within 5 s. `endTurn(false)` on A, then `forceOverdue()` on A → fallback, both move on. Close B → A's final board says "Opponent left". Screenshots: both pages mid-combination at 1280×720, A at 390×844. Stop the server.
- [ ] **Step 7: Commit**: `git add match/rounds.js test/rounds.test.mjs index.html ui/strings.js && git commit -m "feat(duel): online duel with the opponent's live progress (#122)"`

### Task 8: Opponent frames, release the online mode, docs

**Files:**
- Modify: `index.html`, `ui/strings.js` (the `hint.duel.*` text), `README.md`, `CHANGELOG.md`

**Interfaces:**
- Consumes: `isJpegFrame`, `FRAME_MAX`, `captureCanvas`, `frameDue`, netlink `sendPose` / `onPose`.
- Produces: `sendBlob(blob)`, `onFrame(peerId, buf)`.

- [ ] **Step 1: Send.** In `updateDuel`, while I play online (and for 2 s after my turn ends): `if (frameDue(now, DUEL.frameAt, 500) && !DUEL.frameBusy) { DUEL.frameAt = now; DUEL.frameBusy = true; captureCanvas(320, (c) => (c.toBlob ? c.toBlob(sendBlob, 'image/jpeg', 0.6) : (DUEL.frameBusy = false))); }`

```js
function sendBlob(blob) {
  DUEL.frameBusy = false;
  if (!blob || blob.size > FRAME_MAX || !DUEL.online) return;
  blob.arrayBuffer().then((buf) => NET.link?.sendPose(oppPeer(), buf));
}
function onFrame(peerId, buf) {
  if (!DUEL.online || peerId !== oppPeer() || !isJpegFrame(buf)) return;
  if (DUEL.frameUrl) URL.revokeObjectURL(DUEL.frameUrl);
  DUEL.frameUrl = URL.createObjectURL(new Blob([buf], { type: 'image/jpeg' }));
  const img = document.getElementById('duel-other-img');
  img.src = DUEL.frameUrl; img.hidden = false;
}
```

- [ ] **Step 2: Receive.** Pass `onPose: onFrame` in Task 6's `createLink` call. `leaveDuel()` revokes `DUEL.frameUrl`, clears the `img` `src` and hides the `img`.
- [ ] **Step 3: Release.**
  - The Online tab is always shown; `DEV` keeps only the `__bs*` hooks.
  - Change `hint.duel.desk` / `hint.duel.touch` (en and de) to add "… on one device or online (room code)" / „… auf einem Gerät oder online (Raumcode)". Keep the `hint.desk` / `hint.touch` texts in step.
- [ ] **Step 4: Docs.**
  - README (the Contest row addition and the `## Contest online: how it connects` section) and CHANGELOG: the Phase 4 texts in the spec's "Docs text" section.
- [ ] **Step 5:** Run `node --test test/*.test.mjs`. Expected: everything passes.
- [ ] **Step 6: Browser check (screenshot gate).** Port 8786, two pages, relay blocked.
  Without `dev` the Online tab shows. With `dev=1&netice=none`, mid-pair, A throws → within 2 s B's `#duel-other-img` has a `blob:` `src` with `naturalWidth` ≤ 320. `NET.link.sendPose(1, new Uint8Array([1, 2, 3, 4]).buffer)` from A (expose `NET` under `DEV`) → B ignores it, no console error. Leave → the `img` has no `src`. Screenshots: both pages at 1280×720, B at 390×844 and 844×390, attached to the PR. Stop the server.
- [ ] **Step 7: Commit**: `git add index.html ui/strings.js README.md CHANGELOG.md && git commit -m "feat(duel): live opponent frames and online duel for everyone (#122)"`
