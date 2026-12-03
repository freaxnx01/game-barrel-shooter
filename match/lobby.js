// The contest lobby (#122): exactly two players; host 0 sets scoring and pairs, guest 1 gets ready. Pure.
// Every function returns a new lobby { settings: { scoring, source, count, game }, players: [{ id, name, ready }] }.
// Spec: docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md ("Online flow", Lobby)
import { uniqueFunnyName } from '../net/netnames.js';

export const HOST = 0;
export const GUEST = 1;

const sameName = (a, b) => a.trim().toLowerCase() === b.trim().toLowerCase();
const hostOf = (lobby) => lobby.players.find((p) => p.id === HOST);

// game: the lobby's Game choice (#141), 'contest' or 'jenga'
export function createLobby(hostName, { scoring, source, count, game = 'contest' }) {
  return { settings: { scoring, source, count, game }, players: [{ id: HOST, name: hostName, ready: true }] };
}

// admitHello(lobby, name, running, { custom, pool, rnd }) — { lobby } with the guest in (not ready), or { deny }.
// A pool name (not typed by the guest) that clashes with the host's is swapped for a free one.
export function admitHello(lobby, name, running, { custom = false, pool = [], rnd = Math.random } = {}) {
  if (running) return { deny: 'started' };
  if (lobby.players.length >= 2) return { deny: 'full' };
  const hostName = hostOf(lobby).name;
  const guestName = !custom && pool.length && sameName(name, hostName) ? uniqueFunnyName(pool, [hostName], rnd) : name;
  return { lobby: { ...lobby, players: [...lobby.players, { id: GUEST, name: guestName, ready: false }] } };
}

export function removeGuest(lobby) {
  return { ...lobby, players: lobby.players.filter((p) => p.id === HOST) };
}

export function setGuestReady(lobby, on) {
  return { ...lobby, players: lobby.players.map((p) => (p.id === GUEST ? { ...p, ready: on } : p)) };
}

// a changed setting un-readies the guest: they agreed to the old ones
export function setSettings(lobby, { scoring, source, count, game = 'contest' }) {
  return setGuestReady({ ...lobby, settings: { scoring, source, count, game } }, false);
}

export function canStart(lobby) {
  return lobby.players.length === 2 && lobby.players.every((p) => p.ready);
}

// the `lobby` message for player `you` (netcodec.js parseLobby reads it)
export function lobbyMessage(lobby, you) {
  const { scoring, source, count, game = 'contest' } = lobby.settings;
  return { type: 'lobby', you, scoring, source, count, game, players: lobby.players.map(({ id, name, ready }) => ({ id, name, ready })) };
}
