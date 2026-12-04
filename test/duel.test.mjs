// Duel wiring in index.html (#122): the 🏆 contest dialog, the locks while a duel runs, the canvas capture
// hook and the strings from the spec's "Strings" table. The rules themselves are tested in rounds.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS } from '../ui/strings.js';
import { TEMPLATES, playableTemplates } from '../match/rounds.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const spec = readFileSync(new URL('../docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md', import.meta.url), 'utf8');
const fnBody = (name) => { const i = html.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return html.slice(i, html.indexOf('\n}', i)); };
const handler = (start) => { const i = html.indexOf(start); assert.ok(i >= 0, start); return html.slice(i, html.indexOf('});', i)); };
const specRows = () => [...spec.matchAll(/^\| `([\w.]+)` \| (.*?) \| (.*?) \|$/gm)].map(([, key, en, de]) => ({ key, en, de }));
const rowsBetween = (first, last) => { const rows = specRows(); return rows.slice(rows.findIndex((r) => r.key === first), rows.findIndex((r) => r.key === last) + 1); };

test('STRINGS_DuelKeysFromSpec_DialogToLeaveNo_ExactTexts', () => {
  const rows = rowsBetween('duel.btn', 'duel.leaveNo');
  assert.equal(rows.length, 28);
  for (const { key, en, de } of rows) {
    assert.equal(STRINGS.en[key], en, key);
    assert.equal(STRINGS.de[key], de, key);
  }
});
test('STRINGS_DuelTemplates_OneNamePerTemplate', () => {
  for (const tpl of TEMPLATES) assert.ok(`duel.tpl.${tpl.id}` in STRINGS.en, tpl.id);
});
test('playableTemplates_IndexHtml_BridgesPlayableNow', () => {
  const ids = playableTemplates([...html.matchAll(/data-mode="([a-z]+)"/g)].map((m) => m[1])).map((t) => t.id);
  assert.deepEqual(ids, TEMPLATES.map((t) => t.id));
  assert.ok(ids.includes('bridges'));
});
test('indexHtml_DuelButton_InTopBarBeforeRecord', () => {
  assert.match(html, /<button id="mob-duel" type="button" aria-controls="duel"[^>]*data-i18n-title="duel\.btn" data-i18n-aria="duel\.btn"[^>]*>🏆<\/button>\s*<button id="mob-rec"/);
});
test('indexHtml_DuelMarkup_EveryElementPresent', () => {
  for (const id of ['duel', 'duel-tab-local', 'duel-tab-online', 'duel-local', 'duel-p1', 'duel-p2', 'duel-source', 'duel-count', 'duel-start', 'duel-back',
    'duel-bar', 'duel-combo', 'duel-pair', 'duel-hud', 'duel-quit', 'duel-other', 'duel-other-img', 'duel-other-card', 'duel-other-result',
    'duel-turn', 'duel-turn-text', 'duel-go', 'duel-count-down', 'duel-confirm', 'duel-leave-yes', 'duel-leave-no']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /<div id="duel" class="duel-overlay" role="dialog" aria-modal="true"[^>]*hidden>/);
  assert.doesNotMatch(html, /<button id="duel-tab-online"[^>]*hidden>/);   // phase 4 (Task 8): Online for everyone, no ?dev=1
  assert.equal([...html.matchAll(/name="duel-scoring" value="(shots|clock)"/g)].length, 2);
  assert.match(html, /<input id="duel-p1"[^>]*maxlength="24"/);
  assert.match(html, /<input id="duel-p2"[^>]*maxlength="24"/);
  const count = /<select id="duel-count"[^>]*>([\s\S]*?)<\/select>/.exec(html)[1];
  assert.deepEqual([...count.matchAll(/<option value="(\d+)"/g)].map((m) => Number(m[1])), [5, 6, 7, 8, 9, 10]);
  assert.match(count, /<option value="7" selected>/);
});
test('indexHtml_DuelCss_HidesTheListsAndButtons', () => {
  const rule = /body\.duel ([^{]+)\{ display: none !important; \}/.exec(html);
  assert.ok(rule, 'body.duel hide rule');
  for (const sel of ['#mob-target', '#mob-weapon', '#mob-paint', '#mob-jenga-shoot', '#jenga-shoot', '#mob-jenga-dir', '#jenga-dir', '#mob-random', '#mob-duel', '#reset', '#autoplay', '#act-quake', '.hud', '#target', '#ammo']) {
    assert.ok(rule[1].includes(`body.duel ${sel}`) || rule[0].startsWith(`body.duel ${sel}`), sel);
  }
});
test('indexHtml_Locks_ListsRandomAutoPlayQuakeResetReturnInDuel', () => {
  assert.match(handler("targetEl.addEventListener('click'"), /^targetEl\.addEventListener\('click', \(e\) => \{\s*if \(inDuel\(\)\) return;/);
  assert.match(handler("ammoEl.addEventListener('click'"), /^ammoEl\.addEventListener\('click', \(e\) => \{\s*if \(inDuel\(\)\) return;/);
  assert.match(handler("randomBtn.addEventListener('click'"), /\{\s*if \(inDuel\(\)\) return;/);
  assert.match(handler("autoPlayEl.addEventListener('click'"), /\{\s*if \(inDuel\(\)\) return;/);
  assert.match(html, /holdButton\(document\.getElementById\('act-quake'\), \(\) => \{\s*if \(inDuel\(\) \|\| autoPlay \|\| quakeActive\) return;/);
  assert.match(html, /document\.getElementById\('reset'\)\.addEventListener\('click', \(\) => \{ if \(!inDuel\(\)\) reset\(\); \}\);/);
  assert.match(html, /const k = e\.key\.toLowerCase\(\);\s*if \(inDuel\(\)\) \{ duelKey\(e, k\); return; \}/);
  assert.match(fnBody('applyWeaponVisibility'), /if \(next !== ammoType && !inDuel\(\)\) setAmmo\(next\);/);
});
test('indexHtml_DuelKey_OnlyDetonateCutPullWhilePlaying', () => {
  const body = fnBody('duelKey');
  assert.match(body, /Escape/);
  assert.match(body, /if \(!duelPlaying\(\)\) return;/);
  assert.match(body, /detonateRemoteCharges\(\)/);
  assert.match(body, /cutTether\(\)/);
  assert.ok(!/pickAmmo|reset\(\)|quakeActive = true|selectTarget/.test(body), 'no weapon, target, reset or quake in a duel');
});
test('indexHtml_CanvasPointerdown_NoShotOutsideAPlayingTurn', () => {
  const body = handler("canvas.addEventListener('pointerdown'");
  const guard = body.indexOf('if (inDuel() && !duelCanShoot()) return;');
  assert.ok(guard > body.indexOf('orbiting = true') && guard < body.indexOf('charging = true'), 'after orbit, before the charge');
});
test('indexHtml_CaptureHook_RightAfterTheRender', () => {
  assert.match(html, /renderer\.render\(scene, camera\);\s*if \(scoped\) drawScopeDisc\(\);\s*runCapture\(\);/);
  assert.ok(html.indexOf('function runCapture(') < html.indexOf('// ---------- Loop ----------'));
  assert.match(html, /import \{ fullRect, halfRect, toNdc, frameSize \} from '\.\/ui\/split-layout\.js';/);
});
test('indexHtml_UpdateDuel_InTheLoopBeforeRandomMode', () => {
  assert.match(html, /updateDuel\(now\);\s*updateRandomMode\(\);/);
  const body = fnBody('updateDuel');
  assert.match(body, /playEnd\(\{ scoring: DUEL\.scoring, mode: targetMode, shots, down, total: barrels\.length, towerFell: jengaOver,/);
});
// #135: the turn ends only after the collapse settled; no throws meanwhile, the clock stops at the end
test('indexHtml_UpdateDuel_SettlesBeforeTheTurnEnds', () => {
  const body = fnBody('updateDuel');
  assert.match(body, /if \(DUEL\.settle\) \{ settleDuel\(now, down\); return; \}/);
  assert.match(body, /if \(end\) startDuelSettle\(end, now, down\);/);
  assert.ok(!body.includes('endTurn('), 'the turn ends from settleDuel only');
  const settle = fnBody('settleDuel');
  assert.match(settle, /settleStep\(DUEL\.settle, \{ now, down, maxSpeed: piecesMaxSpeed\(\) \}\)/);
  assert.match(settle, /settledDestroyed\(\{ destroyed: DUEL\.settle\.destroyed, mode: targetMode, down, total: barrels\.length, towerFell: jengaOver \}\)/);
  assert.match(settle, /endTurn\(\{ destroyed, ms: DUEL\.settle\.ms \}\)/);
});
test('indexHtml_DuelCanShoot_NotWhileSettling', () => {
  assert.match(html, /function duelCanShoot\(\) \{ return duelPlaying\(\) && !DUEL\.settle && /);
});
test('indexHtml_StartPlay_ClearsTheSettle', () => {
  assert.match(fnBody('startPlay'), /DUEL\.settle = null;/);
  assert.match(fnBody('endTurn'), /DUEL\.settle = null;/);
});
test('indexHtml_StartLocalDuel_PoolFromTheHostsVisibleWeapons', () => {
  const body = fnBody('startLocalDuel');
  assert.match(body, /stopRandomMode\(\); stopAutoPlay\(\); cancelCharge\(\);/);
  assert.match(body, /buildRound\(\{ source, count, targets: shownTargets\(\), weapons: weaponPool\(allWeapons\(\), visibleWeapons\(hiddenWeapons\)\), rng: Math\.random \}\)/);
});
test('indexHtml_BeginTurn_SameWeaponAndTargetJengaShoots', () => {
  const body = fnBody('beginTurn');
  assert.match(body, /setViewSide\(player \? 'right' : 'left'\)/);
  assert.match(body, /setAmmo\(pair\.weapon\);\s*selectTarget\(pair\.target\);/);
  assert.match(body, /jengaShoot = true;/);
});
test('indexHtml_LeaveDuel_ClearsTimersAndRestoresTheFullView', () => {
  const body = fnBody('leaveDuel');
  assert.match(body, /DUEL\.timers\.forEach\(clearTimeout\)/);
  assert.match(body, /setViewSide\(null\)/);
  assert.match(body, /classList\.remove\('duel'\)/);
  assert.match(body, /applyWeaponVisibility\(\)/);
  assert.match(body, /reset\(\)/);
});
test('indexHtml_DevHook_DuelOnlyWithDev', () => {
  assert.match(html, /if \(devAudio\) window\.__bsDuel = \{ state: \(\) => DUEL, endTurn: \(d\) => endTurn\(\{ destroyed: d \}\) \};/);
});
test('indexHtml_Relabel_RepaintsTheDuel', () => {
  assert.match(fnBody('relabel'), /relabelDuel\(\);/);
});
test('indexHtml_TypingInTheDialog_NoHotkeys', () => {
  assert.match(html, /const k = e\.key\.toLowerCase\(\);\s*if \(inDuel\(\)\) \{ duelKey\(e, k\); return; \}\s*if \(isTyping\(e\)\) return;/);
});

// Task 4: the combination board, the final scoreboard, the hint and the docs
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const changelog = readFileSync(new URL('../CHANGELOG.md', import.meta.url), 'utf8');
const docsText = (phase) => { const i = spec.indexOf(phase, spec.indexOf('## Docs text')); return spec.slice(i, spec.indexOf('Phase 4 (Task 8):', i)); };
const backticked = (block) => [...block.matchAll(/`(\| \*\*Contest[\s\S]*?\|)`|CHANGELOG: `([^`]+)`/g)].map((m) => m[1] || m[2]);

test('STRINGS_DuelKeysFromSpec_BoardToHints_ExactTexts', () => {
  const rows = rowsBetween('duel.board', 'hint.duel.touch');
  assert.equal(rows.length, 12);
  for (const { key, en, de } of rows) {
    assert.equal(STRINGS.en[key], en, key);
    assert.equal(STRINGS.de[key], de, key);
  }
});
test('indexHtml_BoardAndFinal_MarkupPresent', () => {
  for (const id of ['duel-board', 'duel-board-title', 'duel-board-pair', 'duel-board-row0', 'duel-board-row1', 'duel-board-points', 'duel-board-next',
    'duel-final', 'duel-final-title', 'duel-final-table', 'duel-rematch', 'duel-final-leave', 'duel-final-note']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(html, /<button id="duel-board-next"[^>]*data-i18n="duel\.nextBtn"/);
  assert.match(html, /<button id="duel-rematch"[^>]*data-i18n="duel\.rematch"/);
});
test('indexHtml_ResultText_ShotsTimeOrShare', () => {
  const body = fnBody('resultText');
  assert.match(body, /tr\('duel\.cellShots'/);
  assert.match(body, /tr\('duel\.cellTime'/);
  assert.match(body, /tr\('duel\.cellMiss'/);
});
test('indexHtml_ShowBoard_WinnerAndPointsFromTheRules', () => {
  const body = fnBody('paintBoard');
  assert.match(body, /combinationWinner\(DUEL\.scoring, /);
  assert.match(body, /standings\(DUEL\.duel\)\.points/);
  assert.match(fnBody('showBoard'), /DUEL\.phase = 'board';/);
});
test('indexHtml_NextCombination_FinalShowsTheScoreboard', () => {
  assert.match(fnBody('nextCombination'), /if \(step\.final\) \{ showFinal\(''\); return; \}/);
  const body = fnBody('showFinal');
  assert.match(body, /DUEL\.phase = 'final';/);
  assert.match(body, /setViewSide\(null\)/);
  assert.match(fnBody('paintFinal'), /standings\(DUEL\.duel\)/);
});
test('indexHtml_Rematch_SameSettingsNewPairs', () => {
  assert.match(fnBody('rematchLocal'), /startLocalDuel\(duelSettings\)/);
  assert.match(fnBody('startLocalDuel'), /if \(!inDuel\(\)\) jengaShootBefore = jengaShoot;/);
});
test('indexHtml_LeaveDuel_HidesBoardAndFinal', () => {
  assert.match(fnBody('leaveDuel'), /duelBoardEl, duelFinalEl/);
});
test('docs_Phase2_ReadmeRowsAndChangelogFromSpec', () => {
  const texts = backticked(docsText('Phase 2 (Task 4):'));
  assert.equal(texts.length, 3);
  assert.ok(readme.includes(texts[0].slice(0, -2)), 'README desktop row');   // phase 4 appends the Online text before the closing |
  assert.ok(readme.includes(texts[1]), 'README phone row');
  const unreleased = changelog.slice(changelog.indexOf('## [Unreleased]'), changelog.indexOf('\n## [', changelog.indexOf('## [Unreleased]') + 5));
  assert.ok(unreleased.includes('- ' + texts[2]), 'CHANGELOG Unreleased');
});

// Phase 4, Task 7: the online contest itself (host-authoritative, my half left, the other player's progress right)
test('STRINGS_OnlineContestKeysFromSpec_OppDoneToYouDone_ExactTexts', () => {
  const rows = rowsBetween('net.oppDone', 'net.youDone');
  assert.equal(rows.length, 4);
  for (const { key, en, de } of rows) {
    assert.equal(STRINGS.en[key], en, key);
    assert.equal(STRINGS.de[key], de, key);
  }
});
test('indexHtml_HostStart_PairsFromTheHostsPoolThenGoZero', () => {
  const body = handler("byId('duel-net-start').addEventListener('click'");
  assert.match(body, /canStart\(ONLINE\.lobby\)/);
  assert.match(body, /hostStartContest\(\)/);
  const start = fnBody('hostStartContest');
  assert.match(start, /buildRound\(\{ \.\.\.ONLINE\.lobby\.settings, targets: shownTargets\(\), weapons: weaponPool\(allWeapons\(\), visibleWeapons\(hiddenWeapons\)\), rng: Math\.random \}\)/);
  assert.match(start, /type: 'start', scoring, pairs: pairs\.map\(\(p\) => \(\{ t: p\.target, w: p\.weapon \}\)\)/);
  assert.match(start, /startOnlineDuel\(pairs, scoring\);\s*hostGo\(0\);/);
});
test('indexHtml_StartOnlineDuel_MyHalfLeftNumbersNotUndefined', () => {
  const body = fnBody('startOnlineDuel');
  assert.match(body, /online: true/);
  assert.match(body, /progAt: 0, goAt: 0, frameAt: 0, frameBusy: false, frameUrl: null, framesUntil: 0/);
  assert.match(fnBody('beginTurn'), /if \(DUEL\.online\) setViewSide\('left'\);/);
});
test('indexHtml_OnGo_OnlyTheNextPairThenTheCountdown', () => {
  const body = fnBody('onGo');
  assert.match(body, /k === DUEL\.k \+ 1/);
  assert.match(body, /beginTurn\(DUEL\.me\);\s*goTurn\(\);/);
  assert.match(fnBody('hostGo'), /ONLINE\.link\.send\(GUEST, \{ type: 'go', k \}\);\s*onGo\(k\);/);
});
test('indexHtml_UpdateDuel_OnlineBeforeThePlayingGuard', () => {
  const body = fnBody('updateDuel');
  assert.ok(body.indexOf('if (DUEL.online) updateOnline(now);') < body.indexOf('if (!duelPlaying()) return;'));
  const online = fnBody('updateOnline');
  assert.match(online, /frameDue\(now, DUEL\.progAt, PROG_MS\)/);
  assert.match(online, /if \(ONLINE\.role === 'H'\) watchGuest\(now\);/);
});
test('indexHtml_WatchGuest_FallbackAfterOverdueSentWithId', () => {
  const body = fnBody('watchGuest');
  assert.match(body, /overdue\(DUEL\.goAt, now\)/);
  assert.match(body, /fallbackResult\(DUEL\.oppProg\)/);
  assert.match(body, /\{ type: 'done', k: DUEL\.k, \.\.\.r, id: GUEST \}/);
});
test('indexHtml_EndTurn_OnlineSendsTheWireResultNoPicture', () => {
  const body = fnBody('endTurn');
  assert.match(body, /DUEL\.online \? wireResult\(result\) : result/);
  assert.ok(body.indexOf('if (DUEL.online) { onlineTurnDone(k); return; }') < body.indexOf('captureCanvas('));
  assert.match(fnBody('onlineTurnDone'), /type: 'done', k, \.\.\.DUEL\.duel\.results\[k\]\[DUEL\.me\]/);
});
test('indexHtml_OnDone_RunningPairOnlyIdOnlyFromTheHost', () => {
  const body = fnBody('onDone');
  assert.match(body, /m\.k !== DUEL\.k/);
  assert.match(body, /ONLINE\.role === 'G' && m\.id !== undefined \? m\.id : 1 - DUEL\.me/);
  assert.match(body, /checkStep\(\)/);
});
test('indexHtml_NetMessage_UnknownStartMeansAnotherVersion', () => {
  const body = fnBody('netMessage');
  assert.match(body, /rawType\(raw\) === 'start'/);
  assert.match(body, /netBackToDialog\('net\.version'\)/);
});
test('indexHtml_PeerGoneMidContest_FinalBoardWithNote', () => {
  const body = fnBody('onlineGone');
  assert.match(body, /fallbackResult\(DUEL\.oppProg\)/);
  assert.match(body, /showFinal\(tr\(key\)\)/);
  assert.match(body, /netLeave\(\)/);
  assert.match(fnBody('netPeerState'), /if \(DUEL\.online && DUEL\.active\) \{ onlineGone\(/);
});
test('indexHtml_EscapeDuringOnlineContest_DoesNotLeave', () => {
  assert.match(html, /addEventListener\('keydown', \(e\) => \{ if \(e\.key === 'Escape' && ONLINE\.role && duelLobbyEl\.hidden && !inDuel\(\) && !JG\.active\) netLeave\(\); \}\);/);   // #141: nor during online Jenga
});
test('indexHtml_Rematch_OnlineGoesBackToTheLobbyUnready', () => {
  const body = fnBody('rematchOnline');
  assert.match(body, /\{ type: 'back' \}/);
  assert.match(body, /setGuestReady\(ONLINE\.lobby, false\)/);
  assert.match(html, /byId\('duel-rematch'\)\.addEventListener\('click', blurAfter\(\(\) => \(DUEL\.online \? rematchOnline\(\) : rematchLocal\(\)\)\)\);/);
});
test('indexHtml_OpponentHalf_ProgressPanelMarkup', () => {
  for (const id of ['duel-other-panel', 'duel-other-name', 'duel-other-nums', 'duel-other-bar', 'duel-board-nextin']) assert.match(html, new RegExp(`id="${id}"`), id);
  assert.match(fnBody('paintOpponent'), /downNeeded\(/);
});

// Phase 4, Task 8: the other player's screen as frames, the online contest for everyone, docs
test('indexHtml_OnlineTab_ReleasedNoDevGate', () => {
  assert.ok(!html.includes("byId('duel-tab-online').hidden = !DEV"), 'the Online tab shows without ?dev=1');
  assert.match(html, /const linked = readJoinHash\(location\.hash\);/);
  assert.match(html, /joinLinkFor\(location\.origin, location\.pathname, byId\('duel-net-code'\)\.value\)/);   // the invite no longer carries ?dev=1
});
test('indexHtml_Frames_SentWhileIPlayAndShortlyAfter', () => {
  const online = fnBody('updateOnline');
  assert.match(online, /if \(\(duelPlaying\(\) \|\| now < DUEL\.framesUntil\) && frameDue\(now, DUEL\.frameAt, FRAME\.ms\) && !DUEL\.frameBusy\) sendFrame\(now\);/);
  const send = fnBody('sendFrame');
  assert.match(send, /captureCanvas\(FRAME\.w, /);
  assert.match(send, /toDataURL\('image\/jpeg', DUEL\.frameQ\)/);   // toBlob waits for idle time: ~1.2 s per frame in the #122 live check
  assert.match(send, /DUEL\.frameQ = nextFrameQuality\(DUEL\.frameQ, buf\.byteLength\);/);
  assert.match(fnBody('onlineTurnDone'), /DUEL\.framesUntil = performance\.now\(\) \+ FRAME\.tailMs;/);
  const jpeg = fnBody('sendJpeg');
  assert.match(jpeg, /buf\.byteLength > FRAME_MAX/);
  assert.match(jpeg, /sendPose\(oppPeer\(\), buf\)/);
  assert.ok(!/FRAME_MS|FRAME_W\b|FRAME_TAIL_MS/.test(html), 'the old constants are gone');
});
test('indexHtml_FrameStats_CountedPerContest', () => {
  assert.match(fnBody('startOnlineDuel'), /frameQ: FRAME\.q, frameStats: \{ tx: 0, txBytes: 0, encMs: 0, rx: 0, rxBytes: 0 \}/);
  assert.match(fnBody('onFrame'), /DUEL\.frameStats\.rx\+\+; DUEL\.frameStats\.rxBytes \+= buf\.byteLength;/);
});
test('indexHtml_OnFrame_OnlyJpegFromTheOtherPlayerOldUrlRevoked', () => {
  const body = fnBody('onFrame');
  assert.match(body, /peerId !== oppPeer\(\) \|\| !isJpegFrame\(buf\)/);
  assert.match(body, /URL\.revokeObjectURL\(DUEL\.frameUrl\)/);
  assert.match(body, /URL\.createObjectURL\(new Blob\(\[buf\], \{ type: 'image\/jpeg' \}\)\)/);
  assert.match(html, /createLink\(\{ iceServers: netIce\(\), onMessage: netMessage, onPose: netPose, onPeerState: netPeerState \}\)/);   // #141: netPose hands frames to onFrame (online-jenga.test.mjs)
  const leave = fnBody('leaveDuel');
  assert.match(leave, /if \(DUEL\.frameUrl\) URL\.revokeObjectURL\(DUEL\.frameUrl\);/);
  assert.match(leave, /duelOtherImg\.removeAttribute\('src'\);/);
});
const docsText4 = () => { const i = spec.indexOf('Phase 4 (Task 8):', spec.indexOf('## Docs text')); return spec.slice(i, spec.indexOf('\n## ', i)); };
test('docs_Phase4_ReadmeRowSectionAndChangelogFromSpec', () => {
  const block = docsText4();
  const row = /append `([^`]+)`/.exec(block)[1];
  const log = /CHANGELOG: `([^`]+)`/.exec(block)[1];
  assert.ok(readme.includes('| **Contest** | 🏆 in the top bar: two players get the same object and tool' ) && readme.includes(row + ' |'), 'README Contest row');
  const section = readme.slice(readme.indexOf('## Contest online: how it connects'));
  assert.ok(readme.includes('## Contest online: how it connects'), 'README section');
  for (const word of ['relay.freaxnx01.ch', 'WebRTC', 'STUN', 'docs/adr/0001-signaling-relay.md']) assert.ok(section.slice(0, section.indexOf('\n## ', 5)).includes(word), word);
  const unreleased = changelog.slice(changelog.indexOf('## [Unreleased]'), changelog.indexOf('\n## [', changelog.indexOf('## [Unreleased]') + 5));
  assert.ok(unreleased.includes(log), 'CHANGELOG Unreleased');
});
test('indexHtml_PaintFinal_LeftBeforeAnyPair_NoteIsTheTitle', () => {
  const body = fnBody('paintFinal');
  assert.match(body, /const none = !DUEL\.duel\.results\.some\(\(row\) => row\.every\(Boolean\)\);/);
  assert.match(body, /DUEL\.note && none \? DUEL\.note : st\.winner === null \? tr\('duel\.draw'\)/);
  assert.match(body, /byId\('duel-final-note'\)\.hidden = !DUEL\.note \|\| none;/);
});

// #153: the room code's Copy copies an invite link; the link opens Online → Join with the room filled in
test('indexHtml_RoomCopy_CopiesTheInviteLink', () => {
  assert.match(html, /<button id="duel-net-roomcopy" type="button" data-i18n="net\.copyLink" hidden>/);
  assert.match(html, /byId\('duel-net-roomcopy'\)\.addEventListener\('click', \(e\) => netCopy\(joinLinkFor\(location\.origin, location\.pathname, ONLINE\.room \|\| ''\), e\.currentTarget\)\);/);
  assert.match(fnBody('netCopy'), /tr\(btn\.dataset\.i18n\)/);
});
test('indexHtml_JoinLink_RoomFirstThenManualNoAutoConnect', () => {
  const body = fnBody('openJoinLink');
  assert.match(body, /const linked = readJoinHash\(location\.hash\);/);
  assert.match(body, /if \(inDuel\(\) \|\| JG\.active \|\| ONLINE\.role\) return;/);
  assert.ok(body.indexOf('normalizeRoom(linked, RELAY_PREFIX)') < body.indexOf('netGuestManual()'));
  assert.ok(!/netRelayOpen|netGuestJoin/.test(body + fnBody('netGuestLinked')), 'the link alone never connects');
  assert.match(html, /addEventListener\('hashchange', openJoinLink\);/);
  assert.ok(!/location\.(href|search)[^;]*joinLinkFor|joinLinkFor\([^)]*location\.(href|search)/.test(html));
});
test('indexHtml_NetGuestJoin_TakesTheNameIfStillEditable', () => {
  assert.match(fnBody('netGuestJoin'), /if \(!byId\('duel-net-name'\)\.disabled\) netTakeName\(\);/);
  const linked = fnBody('netGuestLinked');
  assert.match(linked, /ONLINE\.role = 'G';/);
  assert.match(linked, /byId\('duel-net-roomfield'\)\.value = room;/);
});
test('indexHtml_RoomShare_PhonesOnlyWithTheSameLink', () => {
  assert.match(html, /<button id="duel-net-roomshare" type="button" data-i18n="net\.share" hidden>Share<\/button>/);
  assert.match(fnBody('canShare'), /typeof navigator\.share === 'function' && matchMedia\('\(pointer: coarse\)'\)\.matches/);
  assert.match(fnBody('netShowRoomCode'), /byId\('duel-net-roomshare'\)\.hidden = !canShare\(\);/);
  assert.match(fnBody('netShowRoomField'), /'duel-net-roomshare'/);
  const h = handler("byId('duel-net-roomshare').addEventListener('click'");
  assert.match(h, /navigator\.share\(\{ title: document\.title, text: tr\('net\.shareText', \{ code: ONLINE\.room \}\), url: joinLinkFor\(location\.origin, location\.pathname, ONLINE\.room\) \}\)\.catch\(/);   // handler() stops at the first '});'
});
test('STRINGS_ShareKeys_EnAndDe', () => {
  assert.deepEqual([STRINGS.en['net.share'], STRINGS.de['net.share']], ['Share', 'Teilen']);
  assert.equal(STRINGS.de['net.shareText'], 'Mach mit bei meinem Wettkampf in Barrel Blast, Raum {code}');
});

// #154: online the board waits until both pressed Next; ✔ per player; Leave on the board
test('indexHtml_CheckStep_ShowsTheBoardNoTimer', () => {
  const body = fnBody('checkStep');
  assert.match(body, /showBoard\(\);/);
  assert.ok(!/duelLater|boardMs|hostGo|showFinal/.test(body), body);
  assert.ok(!html.includes('function countNextIn('));
  assert.ok(!html.includes("'duel.nextIn'"));
});
test('indexHtml_Next_LocalOneButtonOnlineMarks', () => {
  assert.match(html, /byId\('duel-board-next'\)\.addEventListener\('click', blurAfter\(\(\) => \(DUEL\.online \? onlineNext\(\) : nextCombination\(\)\)\)\);/);
  const mine = fnBody('onlineNext');
  assert.match(mine, /DUEL\.nextMarks\[DUEL\.me\] = true;/);
  assert.match(mine, /netSend\(\{ type: 'next', k: DUEL\.k \}\);/);
  assert.match(mine, /advanceBoard\(\);/);
  const theirs = fnBody('onNext');
  assert.match(theirs, /!DUEL\.online \|\| !DUEL\.active \|\| m\.k !== DUEL\.k/);
  assert.match(theirs, /DUEL\.nextMarks\[1 - DUEL\.me\] = true;/);
  assert.match(fnBody('netHostMessage'), /msg\.type === 'next'\) \{ onNext\(msg\); return; \}/);
  assert.match(fnBody('netGuestMessage'), /msg\.type === 'next'\) \{ onNext\(msg\); return; \}/);
});
test('indexHtml_AdvanceBoard_FinalOnBothGoOnlyFromTheHost', () => {
  const body = fnBody('advanceBoard');
  assert.match(body, /const step = boardStep\(DUEL\.duel, DUEL\.k, DUEL\.nextMarks\);/);
  assert.match(body, /if \(step\.final\) \{ showFinal\(''\); return; \}/);
  assert.match(body, /if \(ONLINE\.role === 'H'\) hostGo\(step\.go\);/);
  assert.match(fnBody('onGo'), /nextMarks: \[false, false\]/);
  assert.match(fnBody('startOnlineDuel'), /nextMarks: \[false, false\]/);
});
test('indexHtml_PaintBoard_TicksWaitAndLeaveOnlineOnly', () => {
  const body = fnBody('paintBoard');
  assert.match(body, /DUEL\.online && DUEL\.nextMarks\[p\] \? ' ✔' : ''/);
  assert.match(body, /tr\('net\.waitOpp', \{ name: playerName\(1 - DUEL\.me\) \}\)/);
  assert.match(body, /byId\('duel-board-leave'\)\.hidden = !DUEL\.online;/);
  assert.match(body, /byId\('duel-board-next'\)\.disabled = DUEL\.online && DUEL\.nextMarks\[DUEL\.me\];/);
  assert.match(html, /<button id="duel-board-leave" type="button" data-i18n="net\.leave" hidden>Leave<\/button>/);
  assert.match(html, /byId\('duel-board-leave'\)\.addEventListener\('click', blurAfter\(\(\) => \{ duelConfirmEl\.hidden = false; \}\)\);/);
});
