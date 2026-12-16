// Title music (#174): one Suno song as background music. Pure rules: no Web Audio, no DOM;
// the store is passed in. index.html owns the <audio> element and routes it through a GainNode.

export const MUSIC = {
  src: './music/barrel-blast-titel.mp3',
  gain: 0.22,          // LOUDNESS: full-scale level of the music bus (1 = the file as encoded, -16 LUFS); tune by ear
  defaultVolume: 0.6,  // the slider's start position, 0..1; 0.6 * 0.22 = 0.13
  duck: 0.4,           // factor while a round is being played (the issue: quieter while throwing)
  rampSeconds: 0.6,    // gain changes glide, no clicks
  storageKey: 'barrel-blast-music',
};

export function clampVolume(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return MUSIC.defaultVolume;
  return Math.min(1, Math.max(0, n));
}

// the gain the music bus should have right now
export function musicGain({ on, volume, ducked }) {
  if (!on) return 0;
  return MUSIC.gain * clampVolume(volume) * (ducked ? MUSIC.duck : 1);
}

export function parseMusic(raw) {
  const fallback = { on: true, volume: MUSIC.defaultVolume };
  if (!raw) return fallback;
  try {
    const o = JSON.parse(raw);
    return { on: o.on !== false, volume: clampVolume(o.volume === undefined ? MUSIC.defaultVolume : o.volume) };
  } catch (e) { return fallback; }
}

export function loadMusic(store) {
  if (!store) return parseMusic(null);
  try { return parseMusic(store.getItem(MUSIC.storageKey)); } catch (e) { return parseMusic(null); }
}

export function saveMusic(store, state) {
  if (!store) return;
  try { store.setItem(MUSIC.storageKey, JSON.stringify({ on: !!state.on, volume: clampVolume(state.volume) })); } catch (e) { /* storage blocked or full: the choice lasts for this visit only */ }
}
