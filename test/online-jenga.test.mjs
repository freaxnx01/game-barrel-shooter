// Online Jenga wiring in index.html (#141): host physics and pose stream, guest playback and holds, turns, leaving.
// The rules are tested in jenga-turns.test.mjs, the packets in jengapose.test.mjs, the messages in netcodec.test.mjs.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fnBody = (name) => { const i = html.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return html.slice(i, html.indexOf('\n}', i)); };
const handler = (start) => { const i = html.indexOf(start); assert.ok(i >= 0, start); return html.slice(i, html.indexOf('});', i)); };

test('indexHtml_ImportsTheJengaModules', () => {
  assert.match(html, /import \{[^}]*createJengaMatch[^}]*jengaTurnStep[^}]*\} from '\.\/match\/jenga-turns\.js';/);
  assert.match(html, /import \{[^}]*encodeJengaPose[^}]*parseJengaPose[^}]*poseAt[^}]*\} from '\.\/net\/jengapose\.js';/);
});
test('animate_GuestSkipsPhysics_RunsOnlineJengaAfterDuel', () => {
  const body = fnBody('animate');
  assert.match(body, /if \(!\(JG\.active && JG\.role === 'G'\)\) phys\.step\(dt\);/);
  assert.doesNotMatch(body, /^\s*phys\.step\(dt\);/m);
  assert.match(body, /updateOnlineJenga\(now\);[^\n]*\n\s*updateDuel\(now\);/);
  assert.match(fnBody('updateJengaRules'), /^function updateJengaRules\(\) \{\s*if \(JG\.active && JG\.role === 'G'\) return;/);
});
test('pose_RoutedByJg_ParsedOnlyFromTheHost', () => {
  assert.match(fnBody('onlineLink'), /onPose: netPose/);
  assert.match(fnBody('netPose'), /if \(JG\.active\) jgOnPose\(peerId, buf\); else onFrame\(peerId, buf\);/);
  const on = fnBody('jgOnPose');
  assert.match(on, /JG\.role !== 'G' \|\| peerId !== HOST_ID/);
  assert.match(on, /parseJengaPose\(buf, barrels\.length\)/);
  assert.match(on, /if \(!snap\) \{ ONLINE\.bad\+\+; return; \}/);
});
test('hostFrame_TurnStep_ReleasesOnChange_PosesEvery50ms', () => {
  const body = fnBody('jgHostFrame');
  assert.match(body, /jengaTurnStep\(prev, \{ now, out, fallen: jengaOver, maxSpeed: piecesMaxSpeed\(\) \}\)/);
  assert.match(body, /if \(turnChanged\(prev, next\)\) \{\s*stopPush\(\);/);
  assert.match(body, /frameDue\(now, JG\.poseAt, JPOSE\.intervalMs\)/);
  assert.match(body, /sendPose\(GUEST, encodeJengaPose\(/);
});
test('holds_OneHoldPath_GuestHoldOnlyInItsTurn', () => {
  assert.match(fnBody('startPush'), /holdBlock\(index, holdSign\(jengaDir, b\.jenga\.axis, b\.body\.position, hit\.point, camera\.position\)\);/);
  assert.match(fnBody('inPushMode'), /\(!JG\.active \|\| jgMyTurn\(\)\)/);
  const hold = fnBody('jgOnHold');
  assert.match(hold, /!mayHold\(JG\.match, GUEST\) \|\| m\.n !== JG\.match\.n/);
  assert.match(hold, /barrels\[m\.i\]\?\.jenga/);
  assert.match(fnBody('jgPointerDown'), /holdSign\(jengaDir, b\.jenga\.axis, b\.mesh\.position, hit\.point, camera\.position\)/);
});
test('pointerAndKeys_JgFirst_OwnHoldOnly', () => {
  const down = handler("canvas.addEventListener('pointerdown'");
  assert.ok(down.indexOf('if (JG.active)') >= 0 && down.indexOf('if (JG.active)') < down.indexOf('inDuel()'), 'JG before the duel line');
  assert.match(handler("addEventListener('pointerup'"), /releaseOwnHold\(\);/);
  assert.match(handler("addEventListener('pointercancel'"), /releaseOwnHold\(\);/);
  assert.match(fnBody('cancelCharge'), /releaseOwnHold\(\);/);
  assert.match(fnBody('toggleJengaDir'), /releaseOwnHold\(\);/);
  assert.match(html, /const k = e\.key\.toLowerCase\(\);\s*if \(inDuel\(\)\) \{ duelKey\(e, k\); return; \}\s*if \(isTyping\(e\)\) return;\s*if \(JG\.active\) \{ jgKey\(e, k\); return; \}/);
  assert.match(html, /if \(e\.key === 'Shift' && JG\.active\) return;/);
  assert.match(html, /if \(e\.key === 'Escape' && ONLINE\.role && duelLobbyEl\.hidden && !inDuel\(\) && !JG\.active\) netLeave\(\);/);
});
test('locks_ListsRandomAutoPlayQuake_ReturnInJenga', () => {
  for (const start of ["targetEl.addEventListener('click'", "ammoEl.addEventListener('click'", "randomBtn.addEventListener('click'", "autoPlayEl.addEventListener('click'"])
    assert.match(handler(start), /if \(JG\.active\) return;/, start);
  assert.match(html, /holdButton\(document\.getElementById\('act-quake'\), \(\) => \{\s*if \(inDuel\(\) \|\| autoPlay \|\| quakeActive\) return;\s*if \(JG\.active\) return;/);
});
test('messages_StartTurnsEndLeave', () => {
  assert.match(handler("byId('duel-net-start').addEventListener('click'"), /settings\.game === 'jenga'\) hostStartJenga\(\); else hostStartContest\(\);/);
  assert.match(fnBody('netHostHello'), /admitHello\(ONLINE\.lobby, msg\.name, DUEL\.active \|\| JG\.active,/);
  const host = fnBody('netHostMessage');
  assert.match(host, /if \(msg\.type === 'jhold'\) \{ jgOnHold\(msg\); return; \}/);
  assert.match(host, /if \(msg\.type === 'bye'\) \{ if \(JG\.active\) \{ jgGone\('net\.left'\); return; \}/);
  const guest = fnBody('netGuestMessage');
  for (const re of [/msg\.type === 'jstart'\) \{ if \(!inDuel\(\) && !JG\.active\) startOnlineJenga\(msg\.first\); return; \}/, /msg\.type === 'jturn'\) \{ jgOnTurn\(msg\); return; \}/,
    /msg\.type === 'jover'\) \{ jgShowOver\(msg\.loser, msg\.why\); return; \}/, /msg\.type === 'back'\) \{ if \(JG\.active\) \{ jgEnd\(\); openLobby\(\); return; \}/,
    /if \(!DUEL\.online && !JG\.active\) openLobby\(\)/]) assert.match(guest, re);
  assert.match(fnBody('netMessage'), /rawType\(raw\) === 'start' \|\| rawType\(raw\) === 'jstart'/);
  assert.match(fnBody('netPeerState'), /if \(JG\.active\) \{ jgGone\(state === 'closed' \? 'net\.left' : 'net\.lost'\); return; \}/);
});
test('startAndEnd_RemembersAndRestoresTheObject', () => {
  const start = fnBody('startOnlineJenga');
  assert.match(start, /stopRandomMode\(\); stopAutoPlay\(\); cancelCharge\(\);/);
  assert.match(start, /selectTarget\('jenga'\)/);
  assert.match(start, /document\.body\.classList\.add\('jg'\)/);
  const end = fnBody('jgEnd');
  assert.match(end, /document\.body\.classList\.remove\('jg'\)/);
  assert.match(end, /selectTarget\(before\.mode\)/);
  assert.match(fnBody('jgGone'), /netLeave\(\);/);
});
