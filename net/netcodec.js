// netcodec.js — #122: Barrel Blast's own contest codec: connection codes, the reliable messages, the frame check.
// It copies the helpers and the code, name and join-link bodies from game-rhyflitzer `netcodec.js` @ 2638ec3; the `B`
// prefix, the missing region and the message validators are ours. Pure module: no DOM, no three.js, no RTCPeerConnection.
// Nothing here ever throws and nothing is ever eval'd: a bad code or a bad message comes back as a named error or null.
// Spec: docs/superpowers/specs/2026-12-02-issue-122-multiplayer-design.md ("Messages")

import { SCORINGS, MATCH } from '../match/rounds.js';
import { JTURN, ONLINE_GAMES } from '../match/jenga-turns.js';
import { JPOSE } from './jengapose.js';

export const CODE_VERSION = 1, CODE_TTL = 600, CODE_SKEW = 60, CODE_MAX = 16000, MSG_MAX = 4096, NAME_MAX = 24;
export const FRAME_MAX = 48000;   // bytes of one JPEG frame on the pose channel
const K_MAX = MATCH.maxPairs - 1, int = (v, lo, hi) => Number.isInteger(v) && v >= lo && v <= hi, bool = (v) => typeof v === 'boolean';
const SHOTS_MAX = 999, PIECES_MAX = 5000, MS_MAX = 600000;

// ---- base64url ----
const b64url = (bytes) => btoa(String.fromCharCode(...bytes)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');

function fromB64url(text) {
  if (!/^[A-Za-z0-9_-]+$/.test(text)) return null;
  const padded = text.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - text.length % 4) % 4);
  try {
    const raw = atob(padded);
    return Uint8Array.from(raw, (c) => c.charCodeAt(0));
  } catch (e) {
    return null;
  }
}

// ---- deflate-raw, via the streams the browser and node both ship ----
async function through(stream, bytes) {
  const chunks = [];
  const sink = new WritableStream({ write(chunk) { chunks.push(chunk); } });
  const done = stream.readable.pipeTo(sink);
  const writer = stream.writable.getWriter();
  await writer.write(bytes);
  await writer.close();
  await done;
  const size = chunks.reduce((n, c) => n + c.length, 0), out = new Uint8Array(size);
  let at = 0;
  for (const c of chunks) { out.set(c, at); at += c.length; }
  return out;
}

const deflate = (bytes) => through(new CompressionStream('deflate-raw'), bytes);
const inflate = (bytes) => through(new DecompressionStream('deflate-raw'), bytes);

// ---- connection codes ----
// encodeCode(role, sdp, nowSec) — 'B1H.<base64url>' for the host, 'B1G.…' for the guest, or null when this browser has
// no working deflate-raw stream: then there is no code to show, and the caller says so. Like decodeCode, this never throws.
export async function encodeCode(role, sdp, nowSec) {
  const bytes = new TextEncoder().encode(JSON.stringify({ t: nowSec, s: sdp }));
  let packed;
  try {
    packed = await deflate(bytes);
  } catch (e) {
    return null;
  }
  return `B${CODE_VERSION}${role}.${b64url(packed)}`;
}

// decodeCode(code, expectRole, nowSec) — { ok: true, t, sdp } or { ok: false, error } with
// error ∈ size | format | version | role | expired. Never throws.
export async function decodeCode(code, expectRole, nowSec) {
  if (typeof code !== 'string') return { ok: false, error: 'format' };
  if (code.length > CODE_MAX) return { ok: false, error: 'size' };

  const parts = code.trim().match(/^B(\d+)([HG])\.(.+)$/);
  if (!parts) return { ok: false, error: 'format' };
  if (Number(parts[1]) !== CODE_VERSION) return { ok: false, error: 'version' };
  if (parts[2] !== expectRole) return { ok: false, error: 'role' };

  const bytes = fromB64url(parts[3]);
  if (!bytes) return { ok: false, error: 'format' };

  let payload;
  try {
    payload = JSON.parse(new TextDecoder().decode(await inflate(bytes)));
  } catch (e) {
    return { ok: false, error: 'format' };
  }
  if (!payload || typeof payload !== 'object') return { ok: false, error: 'format' };
  if (!Number.isFinite(payload.t) || typeof payload.s !== 'string' || !payload.s.startsWith('v=0')) return { ok: false, error: 'format' };

  const age = nowSec - payload.t;
  if (age > CODE_TTL || age < -CODE_SKEW) return { ok: false, error: 'expired' };

  return { ok: true, t: payload.t, sdp: payload.s };
}

// ---- player names ----
// cleanName(raw) — the name as it may be shown: control characters out, trimmed, 1..24 characters, else null
export function cleanName(raw) {
  if (typeof raw !== 'string') return null;
  const name = raw.replace(/[\u0000-\u001f\u007f-\u009f]/g, '').trim();
  return name.length >= 1 && name.length <= NAME_MAX ? name : null;
}

// ---- reliable contest messages ----
// Every validator reads only the fields it knows and returns a fresh object built field by field, or null.

// prog fields: the running pair k, tries so far, pieces down of total, ms since "Go!"
function parseProgress(m) {
  if (!int(m.k, 0, K_MAX) || !int(m.shots, 0, SHOTS_MAX) || !int(m.total, 1, PIECES_MAX) || !int(m.down, 0, m.total) || !int(m.ms, 0, MS_MAX)) return null;
  return { k: m.k, shots: m.shots, down: m.down, total: m.total, ms: m.ms };
}

// done = the prog fields plus destroyed; the host may add id (0/1) to relay a stand-in result
function parseDone(m) {
  const p = parseProgress(m);
  if (!p || !bool(m.destroyed)) return null;
  if (m.id !== undefined && !int(m.id, 0, 1)) return null;
  const done = { type: 'done', ...p, destroyed: m.destroyed };
  if (m.id !== undefined) done.id = m.id;
  return done;
}

function parsePlayer(p) {
  if (!p || typeof p !== 'object' || !int(p.id, 0, 1) || !bool(p.ready)) return null;
  const name = cleanName(p.name);
  return name ? { id: p.id, name, ready: p.ready } : null;
}

function parseLobby(m, ctx) {
  if (!int(m.you, 0, 1) || !SCORINGS.includes(m.scoring) || !ctx.sources.has(m.source) || !int(m.count, MATCH.minPairs, MATCH.maxPairs)) return null;
  if (!Array.isArray(m.players) || m.players.length < 1 || m.players.length > 2) return null;
  const players = m.players.map(parsePlayer);
  if (!players.every(Boolean) || new Set(players.map((p) => p.id)).size !== players.length) return null;
  if (!players.some((p) => p.id === m.you)) return null;
  const game = m.game === undefined ? 'contest' : m.game;   // #141: a build without the Game choice sends none
  if (!ONLINE_GAMES.includes(game)) return null;
  return { type: 'lobby', you: m.you, scoring: m.scoring, source: m.source, count: m.count, game, players };
}

function parseStart(m, ctx) {
  if (!SCORINGS.includes(m.scoring) || !Array.isArray(m.pairs) || m.pairs.length < MATCH.minPairs || m.pairs.length > MATCH.maxPairs) return null;
  const pairs = m.pairs.map((p) => (p && ctx.targets.has(p.t) && ctx.weapons.has(p.w) ? { target: p.t, weapon: p.w } : null));
  return pairs.every(Boolean) ? { type: 'start', scoring: m.scoring, pairs } : null;
}

// ---- online Jenga (#141) ----
const TURN_MAX = 999;
function parseJHold(m) {
  if (!int(m.n, 0, TURN_MAX) || !bool(m.on)) return null;
  if (!m.on) return { type: 'jhold', n: m.n, on: false };
  if (!int(m.i, 0, JPOSE.maxBlocks - 1) || (m.s !== 1 && m.s !== -1)) return null;
  return { type: 'jhold', n: m.n, on: true, i: m.i, s: m.s };
}
function parseJTurn(m) {
  if (!int(m.n, 0, TURN_MAX) || !int(m.player, 0, 1) || !['move', 'settle'].includes(m.phase)) return null;
  if (!int(m.left, 0, JTURN.limitMs) || !int(m.out, 0, JPOSE.maxBlocks)) return null;
  return { type: 'jturn', n: m.n, player: m.player, phase: m.phase, left: m.left, out: m.out };
}

const VALIDATORS = {
  hello: (m) => { const name = cleanName(m.name); return name ? { type: 'hello', name, custom: m.custom === true } : null; },
  deny: (m) => (['full', 'started'].includes(m.reason) ? { type: 'deny', reason: m.reason } : null),
  lobby: parseLobby,
  ready: (m) => (bool(m.on) ? { type: 'ready', on: m.on } : null),
  start: parseStart,
  go: (m) => (int(m.k, 0, K_MAX) ? { type: 'go', k: m.k } : null),
  next: (m) => (int(m.k, 0, K_MAX) ? { type: 'next', k: m.k } : null),   // #154: "I pressed Next on board k"
  prog: (m) => { const p = parseProgress(m); return p ? { type: 'prog', ...p } : null; },
  done: parseDone,
  back: () => ({ type: 'back' }),
  bye: () => ({ type: 'bye' }),
  jstart: (m) => (int(m.first, 0, 1) ? { type: 'jstart', first: m.first } : null),
  jturn: parseJTurn,
  jhold: parseJHold,
  jover: (m) => (int(m.loser, 0, 1) && ['fell', 'time'].includes(m.why) ? { type: 'jover', loser: m.loser, why: m.why } : null),
};

// parseMessage(raw, ctx) — a fresh object with only known fields, or null; never throws, never evals.
// ctx = { targets: Set, weapons: Set, sources: Set } of this build's ids.
export function parseMessage(raw, ctx) {
  if (typeof raw !== 'string' || raw.length === 0 || raw.length > MSG_MAX) return null;
  let msg;
  try { msg = JSON.parse(raw); } catch (e) { return null; }
  if (!msg || typeof msg !== 'object' || Array.isArray(msg)) return null;
  const validate = Object.prototype.hasOwnProperty.call(VALIDATORS, msg.type) ? VALIDATORS[msg.type] : null;
  return validate ? validate(msg, ctx) : null;
}

// isJpegFrame(buf) — an ArrayBuffer of 4..FRAME_MAX bytes that starts like a JPEG (FF D8 FF)
export function isJpegFrame(buf) {
  if (!(buf instanceof ArrayBuffer) || buf.byteLength < 4 || buf.byteLength > FRAME_MAX) return false;
  const b = new Uint8Array(buf, 0, 3);
  return b[0] === 0xff && b[1] === 0xd8 && b[2] === 0xff;
}

// ---- the invite link (#980) ----
const JOIN_PREFIX = '#join=';
export function joinLinkFor(origin, pathname, code) { return `${origin}${pathname}${JOIN_PREFIX}${encodeURIComponent(code)}`; }
// readJoinHash(hash) — the code a `#join=` fragment carries, or null; decodeCode judges the code itself
export function readJoinHash(hash) {
  if (typeof hash !== 'string' || !hash.startsWith(JOIN_PREFIX)) return null;
  let code = hash.slice(JOIN_PREFIX.length);
  try { code = decodeURIComponent(code); } catch (e) { /* a broken escape: hand the raw text on */ }
  return code.trim() || null;
}
