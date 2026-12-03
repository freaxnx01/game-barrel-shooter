// Shift earthquake delay (#129): the quake starts only once Shift has been held alone for SHIFT_QUAKE_DELAY_MS.
// Another key pressed in that time (Shift+? for the help panel, a capital letter) cancels the quake for that
// Shift press. Pure: index.html feeds key events in and asks quakeShouldStart() each frame.

export const SHIFT_QUAKE_DELAY_MS = 200;
// downAt: when Shift went down (null = not held); blocked: no quake for this press (another key, or already started)
export const SHIFT_IDLE = Object.freeze({ downAt: null, blocked: false });

export function shiftAfter(state, event, now) {
  if (event.type === 'started') return { ...state, blocked: true };
  if (event.key === 'Shift') return shiftKeyAfter(state, event, now);
  if (event.type !== 'keydown' || state.downAt === null) return state;
  if (now - state.downAt >= SHIFT_QUAKE_DELAY_MS) return state;   // the quake was already due
  return { ...state, blocked: true };
}

function shiftKeyAfter(state, event, now) {
  if (event.type === 'keyup') return SHIFT_IDLE;
  if (state.downAt !== null) return state;   // auto-repeat
  return { downAt: now, blocked: false };
}

export function quakeShouldStart(state, now) {
  return state.downAt !== null && !state.blocked && now - state.downAt >= SHIFT_QUAKE_DELAY_MS;
}
