// Online Jenga (#141): the turn rules the host runs every frame. Pure. move → settle → move (other player) | over.
// Spec: docs/superpowers/specs/2026-12-03-issue-141-online-jenga-design.md
import { startSettle, settleStep } from '../ui/random-mode.js';

export const JTURN = Object.freeze({ limitMs: 60000, warnMs: 10000 });
export const ONLINE_GAMES = Object.freeze(['contest', 'jenga']);   // the lobby's Game choice

export function createJengaMatch({ first, now, out = 0 }) {
  return { n: 0, player: first, phase: 'move', turnAt: now, out, settle: null, loser: null, why: null };
}

// one frame: out = blocks pulled so far, fallen = hasFallen (jengaOver), maxSpeed = piecesMaxSpeed()
export function jengaTurnStep(s, { now, out, fallen, maxSpeed }) {
  if (s.phase === 'over') return s;
  if (fallen) return { ...s, phase: 'over', settle: null, loser: s.player, why: 'fell' };
  if (s.phase === 'move') {
    if (out > s.out) return { ...s, phase: 'settle', out, settle: startSettle(now, out), frozenLeft: timeLeftMs(s, now) };
    if (now - s.turnAt >= JTURN.limitMs) return { ...s, phase: 'over', loser: s.player, why: 'time' };
    return s;
  }
  const settle = settleStep(s.settle, { now, down: out, maxSpeed });
  if (!settle.done) return { ...s, out, settle };
  return { n: s.n + 1, player: 1 - s.player, phase: 'move', turnAt: now, out, settle: null, loser: null, why: null };
}

export function mayHold(s, player) { return s.phase === 'move' && s.player === player; }

// the turn clock: counts down in move, frozen in settle, 0 when over
export function timeLeftMs(s, now) {
  if (s.phase === 'settle') return s.frozenLeft;
  if (s.phase === 'over') return 0;
  return Math.max(0, JTURN.limitMs - (now - s.turnAt));
}

export function turnChanged(a, b) { return a.n !== b.n || a.phase !== b.phase || a.player !== b.player; }

export function turnMessage(s, now) {
  return { type: 'jturn', n: s.n, player: s.player, phase: s.phase, left: Math.round(timeLeftMs(s, now)), out: s.out };
}
export function overMessage(s) { return { type: 'jover', loser: s.loser, why: s.why }; }
