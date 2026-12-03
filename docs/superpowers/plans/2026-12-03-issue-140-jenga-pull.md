# Jenga Pull Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** On the Jenga object, a held block can also be **pulled toward the player** (toward the camera), not only pushed away. A toggle `👉 Push / 👈 Pull` next to the Jenga throw toggle and the key **W** switch the direction; a pulled-out block counts like a pushed one.

**Architecture:** The pure module `targets/jenga.js` gains `pullSign`, `holdSign`, `nextDir` and `JENGA_DIRS` (no THREE, no DOM, `node --test`). `index.html` keeps a `jengaDir` next to `jengaShoot`, decides the hold's sign once with `holdSign` in `startPush()`, and shows the direction on two new buttons (`#jenga-dir` desktop, `#mob-jenga-dir` phone). `applyJengaPush`, `pushForce` and `isPulled` stay unchanged: a negative sign is already a pull.

**Tech Stack:** Vanilla ES modules, three.js 0.160 (import map in `index.html`), crashcat 0.0.5 via `physics/backend-crashcat.js`, `node --test`, headless Chromium + Playwright for the harness and the screenshot gate.

**Spec:** `docs/superpowers/specs/2026-12-03-issue-140-jenga-pull-design.md`

## Delivery: one part, one pipeline run

Two tasks, one PR: `feat(jenga): pull a block toward you as well as push (#140)`, body `Closes #140`.

## Global Constraints

- No new dependencies; no build step. `targets/jenga.js` imports nothing.
- The key is **W** (T is the tractor tire, `index.html:4242`). Do not move any existing key.
- Glossary words in everything a player sees (`docs/glossary.md`): object, tool, throw, tries; no "shoot", "target", "weapon". German with Swiss spelling (ss) and real umlauts.
- Do not touch `net/*` (#122 phase 4 runs in parallel) or the contest code beyond the one `body.duel` CSS selector list.
- Docs in English; CHANGELOG under `## [Unreleased]` → `### Added`.
- Every commit ends with the repo's usual trailer lines if the session provides them.

## Review Focus

- **Sign once per hold:** `startPush()` computes the sign with `holdSign(jengaDir, …, camera.position)` and stores it in `pushState`; orbiting while holding must not flip it.
- **Switch lets go:** the direction button and W call `stopPush()` before flipping, like the throw toggle (`index.html:4065-4070`).
- **W only in hand mode:** `inPushMode()` gates it; in throw mode, on other objects, in a contest, while typing or in Auto-Play it is a no-op (no pickAmmo, no state change).
- **Visibility:** `#jenga-dir` / `#mob-jenga-dir` are visible only on Jenga in hand mode, hidden in `body.duel`, and the desktop button does not overlap `#cam-pad` or the 🎯 list at 1280×720.
- **Throw toggle label:** in throw mode it reads `✋ Pull` after pull was chosen, `✋ Push` otherwise.

---

### Task 1: Pull rules in the Jenga module

**Files:**
- Modify: `targets/jenga.js` (after `pushSign`)
- Test: `test/jenga.test.mjs`

**Interfaces:**
- Consumes: `pushSign(axis, center, hit)`, `pushForce(vAlong, mass)` (unchanged).
- Produces: `JENGA_DIRS = ['push', 'pull']`, `nextDir(dir)`, `pullSign(axis, center, eye)` → `-1 | 1`, `holdSign(dir, axis, center, hit, eye)` → `-1 | 1`.

- [ ] **Step 1: Write the failing tests** — extend the import of `test/jenga.test.mjs` with `JENGA_DIRS, nextDir, pullSign, holdSign` and append:

```js
test('pullSign_EyeOnPlusSide_PullsPlus', () => {
  assert.equal(pullSign([1, 0], { x: 0, z: 0 }, { x: 20, z: 3 }), 1);
  assert.equal(pullSign([1, 0], { x: 0, z: 0 }, { x: -20, z: 3 }), -1);
});
test('pullSign_AxisAcrossTheView_TieIsPlus', () => {
  assert.equal(pullSign([1, 0], { x: 0, z: 0 }, { x: 0, z: 26 }), 1);
});
test('pullSign_RotatedLayer_UsesTheLongAxis', () => {
  const axis = blockAxis(Math.PI / 2);   // [0, -1]: long axis along world z
  assert.equal(pullSign(axis, { x: 0, z: -6 }, { x: 0, z: 20 }), -1);
  assert.equal(pullSign(axis, { x: 0, z: -6 }, { x: 0, z: -30 }), 1);
});
test('holdSign_Push_IsPushSign_Pull_IsPullSign', () => {
  const axis = [1, 0], c = { x: 0, z: 0 }, hit = { x: 1.5, z: 0 }, eye = { x: 20, z: 0 };
  assert.equal(holdSign('push', axis, c, hit, eye), pushSign(axis, c, hit));   // -1: away from the touched +x end
  assert.equal(holdSign('pull', axis, c, hit, eye), pullSign(axis, c, eye));   // +1: toward the eye on +x
  assert.equal(holdSign('push', axis, c, hit, eye), -holdSign('pull', axis, c, hit, eye));
});
test('holdSign_UnknownDir_Pushes', () => {
  assert.equal(holdSign(undefined, [1, 0], { x: 0, z: 0 }, { x: 1.5, z: 0 }, { x: 20, z: 0 }), -1);
});
test('nextDir_Toggles', () => {
  assert.deepEqual([...JENGA_DIRS], ['push', 'pull']);
  assert.equal(nextDir('push'), 'pull');
  assert.equal(nextDir('pull'), 'push');
  assert.equal(nextDir(undefined), 'pull');
});
test('pushForce_PullSign_MirroredForce', () => {
  // applyJengaPush: f = sign * pushForce(vAlong * sign); at rest a pull is the push mirrored
  const sign = -1, v = 0;
  assert.equal(sign * pushForce(v * sign, JENGA.mass), -pushForce(0, JENGA.mass));
  // moving toward the eye at the target speed: no more force
  assert.equal(pushForce(-JENGA.pushSpeed * sign, JENGA.mass), 0);
});
```

- [ ] **Step 2: Run them** — `node --test test/jenga.test.mjs`. Expected: FAIL (`pullSign` is not exported).

- [ ] **Step 3: Implement** — in `targets/jenga.js`, after `pushSign`:

```js
// #140: the held block can also come toward the viewer.
export const JENGA_DIRS = Object.freeze(['push', 'pull']);
export function nextDir(dir) { return dir === 'pull' ? 'push' : 'pull'; }

// Pull toward the viewer: sign of (eye - centre) along the long axis; a tie (axis across the view) pulls +1.
export function pullSign(axis, center, eye) {
  return dotXZ(eye.x - center.x, eye.z - center.z, axis) < 0 ? -1 : 1;
}

// The sign a hold uses, decided once when it starts: push = away from the touch point (#34),
// pull = toward the eye (#140). pushForce and isPulled work for either sign.
export function holdSign(dir, axis, center, hit, eye) {
  return dir === 'pull' ? pullSign(axis, center, eye) : pushSign(axis, center, hit);
}
```

  Update the header comment of the module: "… the rules behind the push and pull force (#140) …".

- [ ] **Step 4: Run** — `node --test test/*.test.mjs`. Expected: everything passes.

- [ ] **Step 5: Commit**

```bash
git add targets/jenga.js test/jenga.test.mjs
git commit -m "feat(jenga): pull sign toward the viewer (#140)"
```

### Task 2: Direction toggle, key W, help, harness row, docs, screenshot gate

**Files:**
- Modify: `index.html` (CSS near lines 50-58, 184, 212, 327-332; markup near 455 and 627; import at 730; Jenga block near 4003-4071; key handler near 4215; `relabel()` near 5808)
- Modify: `ui/strings.js` (Jenga and help keys), `ui/help.js` (`special` groups)
- Modify: `test/help.test.mjs`, `test/duel.test.mjs` (hidden-in-contest selector list), `test/harness/jenga.html`
- Modify: `docs/glossary.md`, `README.md` (Jenga rows, desktop and touch), `CHANGELOG.md`

**Interfaces:**
- Consumes: `JENGA_DIRS`, `nextDir`, `holdSign` (Task 1).
- Produces in `index.html`: `let jengaDir = 'push'`, `syncJengaDir()`, `toggleJengaDir()`; `syncJengaToggle()` also syncs the direction buttons.

- [ ] **Step 1: Failing tests** — in `test/help.test.mjs` add:

```js
test('helpRows_JengaDirection_DeskKeyW_TouchArrows', () => {
  assert.ok(literalKeys('desk').includes('W'));
  assert.ok(!literalKeys('touch').includes('W'));
  for (const mode of HELP_MODES) {
    const special = helpRows(mode).find((g) => g.id === 'special').rows;
    assert.ok(special.some((r) => r.textKey === 'help.tx.jengaDir'), mode);
  }
});
test('strings_JengaDirection_BothLocales', () => {
  assert.equal(STRINGS.en['jenga.dirPush'], '👉 Push');
  assert.equal(STRINGS.de['jenga.dirPush'], '👉 Schieben');
  assert.equal(STRINGS.en['jenga.dirPull'], '👈 Pull');
  assert.equal(STRINGS.de['jenga.dirPull'], '👈 Ziehen');
  assert.equal(STRINGS.de['jenga.pullHand'], '✋ Ziehen');
  assert.match(STRINGS.de['help.tx.jenga'], /herausziehen/);
});
```

  In `test/duel.test.mjs` line 51 add `'#mob-jenga-dir', '#jenga-dir'` to the selector list. Run `node --test test/help.test.mjs test/duel.test.mjs` → FAIL.

- [ ] **Step 2: Strings** — in `ui/strings.js`:

```js
  'help.tx.jenga': ['Jenga: push or pull the block out', 'Jenga: den Klotz hinausschieben oder herausziehen'],
  'help.tx.jengaDir': ['Jenga: switch between push and pull', 'Jenga: zwischen Schieben und Ziehen wechseln'],
```

  and next to `jenga.shoot` / `jenga.push`:

```js
  'jenga.pullHand': ['✋ Pull', '✋ Ziehen'],          // throw-mode label when pull is the remembered direction (#140)
  'jenga.dirPush': ['👉 Push', '👉 Schieben'],
  'jenga.dirPull': ['👈 Pull', '👈 Ziehen'],
  'jenga.dirTitle': ['Push or pull the held block (W)', 'Gehaltenen Klotz schieben oder ziehen (W)'],
```

- [ ] **Step 3: Help rows** — `ui/help.js`: in `DESK` `special`, after `gesture('help.in.holdBlockDesk', 'help.tx.jenga')` add `lit('W', 'help.tx.jengaDir'),`; in `TOUCH` `special`, after `gesture('help.in.holdBlockTouch', 'help.tx.jenga')` add `lit('👉 · 👈', 'help.tx.jengaDir'),`.

- [ ] **Step 4: Markup and CSS** — markup: after `<button id="mob-jenga-shoot" hidden>🎯 Throw</button>` add `<button id="mob-jenga-dir" type="button" aria-pressed="false" hidden>👉 Push</button>`; after `<button id="jenga-shoot" hidden>🎯 Throw</button>` add `<button id="jenga-dir" type="button" aria-pressed="false" hidden>👉 Push</button>`. CSS:

```css
  #jenga-dir { position: fixed; top: calc(158px + var(--sa-t)); right: calc(20px + var(--sa-r)); }
```

  Add `#jenga-dir` to the shared button rule (`#reset, .target button, #autoplay, #jenga-shoot`) and its `:hover`; extend `#jenga-shoot[hidden], #mob-jenga-shoot[hidden]` with `#jenga-dir[hidden], #mob-jenga-dir[hidden]`; next to `#mob-jenga-shoot { display: none; }` add `#mob-jenga-dir { display: none; }`; in the mobile media block add `#jenga-dir` to `#jenga-shoot { display: none; }` and `#mob-jenga-dir:not([hidden]) { display: block; }`; add `#jenga-dir[aria-pressed="true"], #mob-bar #mob-jenga-dir[aria-pressed="true"] { background: rgba(245,239,228,0.28); border-color: rgba(245,239,228,0.7); }`; add `body.duel #mob-jenga-dir, body.duel #jenga-dir` to the contest hide list (line 212).

- [ ] **Step 5: Game logic** — import `JENGA_DIRS, nextDir, holdSign` with the other Jenga names (line 730). In the Jenga block:

```js
let jengaDir = 'push';    // #140: 'push' (away from the touch point) or 'pull' (toward the camera); Reset keeps it
const jengaDirEls = [document.getElementById('jenga-dir'), document.getElementById('mob-jenga-dir')];
```

  In `startPush()` replace the `pushSign(...)` call:

```js
  pushState = { index, sign: holdSign(jengaDir, b.jenga.axis, b.body.position, hit.point, camera.position) };
```

  Replace `syncJengaToggle()` and add the direction functions:

```js
function syncJengaToggle() {
  for (const el of jengaShootEls) {
    el.hidden = targetMode !== 'jenga';
    el.textContent = jengaShoot ? tr(jengaDir === 'pull' ? 'jenga.pullHand' : 'jenga.push') : tr('jenga.shoot');
  }
  syncJengaDir();
}
function syncJengaDir() {
  for (const el of jengaDirEls) {
    el.hidden = targetMode !== 'jenga' || jengaShoot;
    el.textContent = tr(jengaDir === 'pull' ? 'jenga.dirPull' : 'jenga.dirPush');
    el.title = tr('jenga.dirTitle');
    el.setAttribute('aria-pressed', String(jengaDir === 'pull'));
  }
}
// button or W: a held block is let go first, the next hold uses the new direction
function toggleJengaDir() {
  stopPush();
  jengaDir = nextDir(jengaDir);
  syncJengaToggle();
}
for (const el of jengaDirEls) el.addEventListener('click', () => { toggleJengaDir(); el.blur(); });
```

  `JENGA_DIRS` guards the state: the first line of `toggleJengaDir` is `if (!JENGA_DIRS.includes(jengaDir)) jengaDir = 'push';`. Key handler (after the `CUT_KEY` line, before `n`): `if (k === 'w' && inPushMode()) toggleJengaDir();`. `relabel()` already calls `syncJengaToggle()` (line 5813), so a language switch relabels both buttons.

- [ ] **Step 6: Harness row** — `test/harness/jenga.html`: import `pullSign`; add a `holdPull` next to `holdPush` and a check, run it after `pushSide()` in `main()`:

```js
// #140: the same capped force with the sign toward an eye on the block's -axis side
function holdPull(ctx, i, maxSeconds, onFrame) {
  const b = ctx.blocks[i];
  const eye = { x: b.home.x - b.axis[0] * 20, z: b.home.z - b.axis[1] * 20 };
  const sign = pullSign(b.axis, b.body.position, eye);
  let frames = 0;
  while (frames < maxSeconds / DT && !b.pulled) {
    applyPush(ctx, i, sign);
    ctx.phys.step(DT);
    markPulled(ctx);
    onFrame?.();
    frames++;
  }
  return { t: frames * DT, sign };
}
async function pullMiddle() {
  const ctx = await fresh();
  const i = idx(ctx, 9, 0), b = ctx.blocks[i];
  let above = 0;
  const { t, sign } = holdPull(ctx, i, 6, () => { above = Math.max(above, maxMovedOfLayer(ctx, 10)); });
  stepFrames(ctx, 120);
  const towardEye = ((b.body.position.x - b.home.x) * b.axis[0] + (b.body.position.z - b.home.z) * b.axis[1]) * sign > 0;
  const fell = fallen(ctx, -1);
  row(b.pulled && towardEye && sign === -1 && above < 0.1 && !fell, '6 pull-middle',
    `layer 9 middle pulled=${b.pulled} after ${t.toFixed(2)} s (limit 6), sign=${sign} (want -1), toward the eye=${towardEye}, layer 10 max move=${above.toFixed(4)} (limit 0.1), fallen=${fell}`);
  ctx.phys.destroy();
}
```

  Header comment: add "#140: row 6 pulls a block toward an eye on its −x side with the same force".

- [ ] **Step 7: Docs** — `docs/glossary.md` "UI wording": a row `| Jenga direction toggle | — | 👉 Push / 👉 Schieben, 👈 Pull / 👈 Ziehen (key W) | ✅ |`. README desktop Jenga row: "…away from where you pressed; with 👈 Pull (key W) it slides toward you instead; let go to stop…"; touch row: "…the 👉 Push / 👈 Pull button in the top bar switches the direction". CHANGELOG `### Added`:
  `- Jenga: pull a block toward you as well as push it away: the 👉 Push / 👈 Pull button under 🎯 Throw (phone: in the top bar) or the W key switches the direction; a pulled-out block counts like a pushed one (#140)`

- [ ] **Step 8: Run** — `node --test test/*.test.mjs`. Expected: everything passes, including `glossary.test.mjs`.

- [ ] **Step 9: Harness** — serve the repo (`python3 -m http.server 8790`), open `http://localhost:8790/test/harness/jenga.html` in headless Chromium, wait up to 120 s for the title. Expected `JENGA PASS` with rows 1-6. If row 6 fails while row 2 passes, record the numbers in the harness header and stop: the force is symmetric, so a difference is a bug in the sign, not in the tuning.

- [ ] **Step 10: Browser check and screenshot gate** — open `http://localhost:8790/index.html?dev=1` with the init script `{const o=performance.now.bind(performance);performance.now=()=>o()/8;}` before load. Pick Jenga. Check: `#jenga-dir` shows `👉 Push`; press `w` → `👈 Pull`, `aria-pressed="true"`; press `t` → the tool is the tractor tire and the direction is unchanged; click 🎯 Throw → the direction button hides and the throw toggle reads `✋ Pull`; back to hand mode; hold the left button on a middle block of a layer facing the camera for 4 s → it slides toward the camera and "Blocks pulled" reaches 1. Screenshots at 1280×720 (button column and a block half pulled toward the camera) and 390×844 (top bar with `👈 Pull`), attached to the PR. Stop the server.

- [ ] **Step 11: Commit**

```bash
git add index.html ui/strings.js ui/help.js test/help.test.mjs test/duel.test.mjs test/harness/jenga.html docs/glossary.md README.md CHANGELOG.md
git commit -m "feat(jenga): push or pull toggle and key W (#140)"
```
