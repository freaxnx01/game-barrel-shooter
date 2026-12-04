// Wave (#152): the pure motion, push, foam and wet-look module.
// Spec: docs/superpowers/specs/2026-12-04-issue-152-wave-design.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { WAVE, WET, waveHeight, breakTime, waveState, waveProfile, submersion, wavePush, foamSpawn, foamStep, wetRoughness } from '../weapons/wave.js';

const close = (a, b, eps = 1e-9) => assert.ok(Math.abs(a - b) < eps, `${a} vs ${b}`);
const W = (age, height = 4) => ({ centre: { x: 0, z: -6 }, dir: { x: 0, z: 1 }, height, age });

test('WAVE_Spec_Values', () => {
  assert.deepEqual(WAVE, { start: 16, speed: 7, breakAt: 1, runOut: 1.6, heightMin: 2.5, heightMax: 5, face: 2, body: 6, tail: 6, draft: 1, drag: 6, buoyancy: 1.5, damping: 0.96, foam: 240 });
  assert.deepEqual(WET, { duration: 4, roughness: 0.12 });
});
test('waveHeight_ChargeZeroToOne', () => { close(waveHeight(0), 2.5); close(waveHeight(1), 5); close(waveHeight(0.5), 3.75); });
test('waveState_RollBreakOutDone', () => {
  close(breakTime(), 17 / 7);
  const roll = waveState(1); assert.equal(roll.phase, 'roll'); close(roll.front, -9); close(roll.factor, 1);
  const out = waveState(breakTime() + 0.8); assert.equal(out.phase, 'out'); close(out.factor, 0.5);
  assert.equal(waveState(breakTime() + 1.6).phase, 'done');
});
test('waveProfile_AheadFaceBodyTail', () => {
  close(waveProfile(-0.1, 4), 0); close(waveProfile(1, 4), 2); close(waveProfile(2, 4), 4);
  close(waveProfile(5, 4), 4); close(waveProfile(8 + 3, 4), 2); close(waveProfile(14, 4), 0); close(waveProfile(20, 4), 0);
});
test('submersion_Clamps', () => { close(submersion(5, 4, 2), 0); close(submersion(3, 4, 2), 0.5); close(submersion(0, 4, 2), 1); });
test('wavePush_NullWhenDry_DragStopsAtWaterSpeed_BuoyancyWithMass', () => {
  const w = { ...W(2), ...waveState(2) };   // front 2 units short of the centre, at z = -8: z = -9 is 1 unit behind it (u = 1 → water 2 m)
  assert.equal(wavePush({ x: 0, y: 3, z: -9 }, { x: 0, y: 0, z: 0 }, 1, w, 1), null);
  const f = wavePush({ x: 0, y: 0, z: -9 }, { x: 0, y: 0, z: 0 }, 2, w, 1);
  close(f.z, 2 * WAVE.drag * 1 * WAVE.speed); close(f.x, 0); close(f.y, 2 * 9.82 * WAVE.buoyancy);
  const g = wavePush({ x: 0, y: 0, z: -9 }, { x: 0, y: 0, z: WAVE.speed }, 2, w, 1);
  close(g.z, 0);   // already moving with the water
});
test('foam_SpawnsOnTheCrest_FallsBack_Respawns', () => {
  const w = { ...W(1), ...waveState(1), halfWidth: 5 };
  const p = foamSpawn(() => 0.5, w, 1); close(p.x, 0); close(p.u, 0); close(p.y, 4);
  const q = foamStep({ x: 1, u: 0, y: 4 }, 1 / 60, w, 1, () => 0.5);
  assert.ok(q.u > 0 && q.y < 4);
  const r = foamStep({ x: 1, u: 3, y: -0.1 }, 1 / 60, w, 1, () => 0.25); close(r.u, 0); close(r.x, -2.5);
});
test('wetRoughness_StartsWetDriesBack', () => { close(wetRoughness(0.9, 0), 0.12); close(wetRoughness(0.9, 2), 0.51); close(wetRoughness(0.9, 4), 0.9); close(wetRoughness(0.05, 0), 0.05); });
