// #122 phase 3: the contest lobby rules (match/lobby.js). Pure.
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
  { type: 'lobby', you: 1, scoring: 'shots', source: 'warmup', count: 7, game: 'contest', players: [{ id: 0, name: 'Ann', ready: true }, { id: 1, name: 'Bob', ready: false }] }));
test('createLobby_GameDefaultsToContest_SetSettingsKeepsIt', () => {
  assert.equal(createLobby('Ann', S).settings.game, 'contest');
  const ready = setGuestReady(two(), true);
  const jenga = setSettings(ready, { ...S, game: 'jenga' });
  assert.equal(jenga.settings.game, 'jenga'); assert.equal(canStart(jenga), false);
  assert.equal(lobbyMessage(jenga, GUEST).game, 'jenga');
});
