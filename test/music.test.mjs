import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MUSIC, clampVolume, musicGain, parseMusic, loadMusic, saveMusic } from '../audio/music.js';

const memory = () => { const m = new Map(); return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v) }; };

test('clampVolume_OutOfRangeOrJunk_StaysInZeroToOne', () => {
  assert.equal(clampVolume(-1), 0);
  assert.equal(clampVolume(7), 1);
  assert.equal(clampVolume('0.5'), 0.5);
  assert.equal(clampVolume('abc'), MUSIC.defaultVolume);
});
test('musicGain_Off_IsSilent', () => {
  assert.equal(musicGain({ on: false, volume: 1, ducked: false }), 0);
});
test('musicGain_SliderScalesAndDuckLowers', () => {
  assert.equal(musicGain({ on: true, volume: 0, ducked: false }), 0);
  assert.equal(musicGain({ on: true, volume: 1, ducked: false }), MUSIC.gain);
  assert.ok(musicGain({ on: true, volume: 1, ducked: true }) < MUSIC.gain);
});
test('parseMusic_NothingOrGarbage_DefaultsOnAtModerateVolume', () => {
  assert.deepEqual(parseMusic(null), { on: true, volume: MUSIC.defaultVolume });
  assert.deepEqual(parseMusic('{nope'), { on: true, volume: MUSIC.defaultVolume });
});
test('saveMusic_ThenLoad_RoundTrips', () => {
  const s = memory();
  saveMusic(s, { on: false, volume: 0.25 });
  assert.deepEqual(loadMusic(s), { on: false, volume: 0.25 });
});
test('loadMusic_BlockedStorage_DoesNotThrow', () => {
  const blocked = { getItem() { throw new Error('x'); }, setItem() { throw new Error('x'); } };
  assert.equal(loadMusic(blocked).on, true);
  saveMusic(blocked, { on: true, volume: 1 });
  assert.equal(loadMusic(null).on, true);
});
