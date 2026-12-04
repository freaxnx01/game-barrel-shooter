// #122: Barrel Blast's own contest codec: connection codes (B1H. / B1G.), the reliable messages, the frame check.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { encodeCode, decodeCode, parseMessage, isJpegFrame, readJoinHash, joinLinkFor, CODE_TTL, MSG_MAX, FRAME_MAX } from '../net/netcodec.js';
import { normalizeRoom } from '../net/relayclient.js';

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
test('parseMessage_Next_RunningPairIndexOnly', () => {
  assert.deepEqual(P({ type: 'next', k: 0 }), { type: 'next', k: 0 });
  assert.deepEqual(P({ type: 'next', k: 9, extra: 1 }), { type: 'next', k: 9 });
  for (const k of [-1, 10, 1.5, '2', undefined]) assert.equal(P({ type: 'next', k }), null, String(k));
});
test('isJpegFrame_MagicAndSize', () => {
  const jpeg = (n) => { const b = new Uint8Array(n); b.set([0xff, 0xd8, 0xff]); return b.buffer; };
  assert.equal(isJpegFrame(jpeg(100)), true);
  assert.equal(isJpegFrame(jpeg(FRAME_MAX + 1)), false);
  assert.equal(isJpegFrame(new Uint8Array([0x89, 0x50, 0x4e, 0x47]).buffer), false);
});
test('joinLink_RoundTrip', () => assert.equal(readJoinHash(new URL(joinLinkFor('https://x.y', '/', 'B1H.a b')).hash), 'B1H.a b'));
test('joinLink_RoomCode_RoundTripAndNormalizes', () => {
  const back = readJoinHash(new URL(joinLinkFor('https://barrel-shooter.freax.games', '/', 'BBL-1234')).hash);
  assert.equal(back, 'BBL-1234');
  assert.equal(normalizeRoom(back, 'BBL'), 'BBL-1234');
  assert.equal(normalizeRoom('B1H.abcDEF_12-x', 'BBL'), null);   // a code by hand never reads as a room
  assert.equal(new URL(joinLinkFor('https://x.y', '/', 'BBL-1234')).search, '');
});
test('parseMessage_Lobby_GameOptionalDefaultsToContest', () => {
  assert.equal(P(lobby).game, 'contest');
  assert.equal(P({ ...lobby, game: 'jenga' }).game, 'jenga');
  assert.equal(P({ ...lobby, game: 'chess' }), null);
});
test('parseMessage_JengaMessages_Ranges', () => {
  assert.deepEqual(P({ type: 'jstart', first: 1 }), { type: 'jstart', first: 1 });
  assert.equal(P({ type: 'jstart', first: 2 }), null);
  const turn = { type: 'jturn', n: 3, player: 0, phase: 'move', left: 60000, out: 4 };
  assert.deepEqual(P(turn), turn);
  for (const bad of [{ n: 1000 }, { phase: 'over' }, { left: 60001 }, { left: 1.5 }]) assert.equal(P({ ...turn, ...bad }), null, JSON.stringify(bad));
  assert.deepEqual(P({ type: 'jhold', n: 3, on: true, i: 53, s: -1 }), { type: 'jhold', n: 3, on: true, i: 53, s: -1 });
  assert.deepEqual(P({ type: 'jhold', n: 3, on: false, i: 99 }), { type: 'jhold', n: 3, on: false });
  for (const bad of [{ i: 64 }, { s: 0 }, { i: undefined }, { on: 'yes' }]) assert.equal(P({ type: 'jhold', n: 3, on: true, i: 1, s: 1, ...bad }), null, JSON.stringify(bad));
  assert.deepEqual(P({ type: 'jover', loser: 1, why: 'time' }), { type: 'jover', loser: 1, why: 'time' });
  assert.equal(P({ type: 'jover', loser: 1, why: 'left' }), null);
});
