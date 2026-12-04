// #152: the wave is wired into index.html: button last in Powers (after the gravity well), key `-`,
// one try per throw and none while a wave runs, one running wave, removed with the wet look on rebuild
// and reset, reported by the dev bridge, waited for by the pair-fit hook, in the random pool.
// Spec: docs/superpowers/specs/2026-12-04-issue-152-wave-design.md
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WEAPON_GROUPS } from '../ui/weapon-visibility.js';
import { WEAPONS_ADDED } from '../ui/whats-new.js';
import { STRINGS } from '../ui/strings.js';
import { RANDOM } from '../ui/random-mode.js';
import { BREAK } from '../targets/vases.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fnBody = (name) => { const i = html.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return html.slice(i, html.indexOf('\n}', i)); };

test('weaponGroups_Powers_EndsWithWaveAfterGravity', () => {
  const powers = WEAPON_GROUPS.find((g) => g.id === 'powers').weapons;
  assert.equal(powers.at(-1), 'wave');
  assert.equal(powers.at(-2), 'gravity');
});
test('indexHtml_WaveButton_LastInPowers_KeyMinus', () => {
  const m = html.match(/<button data-type="gravity">.*?<\/button>\n    <button data-type="wave">.*?<span class="nm" data-i18n="weapon\.wave">Wave<\/span> <span style="opacity:0\.5">-<\/span><\/button>\n  <\/div>/);
  assert.ok(m, 'wave button follows gravity and closes the Powers group with key -');
});
test('indexHtml_MinusKey_PicksWave', () => {
  assert.match(html, /if \(k === '-'\) pickAmmo\('wave'\);/);
});
test('indexHtml_ShootBall_WaveCountsOneTry_NoneWhileAWaveRuns', () => {
  assert.match(fnBody('shootBall'), /if \(type === 'wave'\) \{ if \(wave\) return; spawnWave\(power\); shots\+\+; updateHud\(\); return; \}/);
});
test('indexHtml_ImportsTheWaveModule', () => {
  assert.match(html, /import \{[^}]*\bwavePush\b[^}]*\} from '\.\/weapons\/wave\.js';/);
});
test('indexHtml_RebuildAndReset_ClearWave', () => {
  assert.match(fnBody('buildTargets'), /clearWave\(\);/);
  assert.match(fnBody('reset'), /clearWave\(\);/);
  assert.match(fnBody('clearWave'), /removeWave\(\);[\s\S]*dryPieces\(\);/);
});
test('indexHtml_Animate_UpdatesWaveAndWet', () => {
  const body = fnBody('animate');
  assert.match(body, /if \(wells\.length\) updateWells\(dt\);\n\s*if \(wave\) updateWave\(dt\);\n\s*if \(wetMaterials\.size\) updateWet\(dt\);/);
});
test('indexHtml_PushWave_EveryDynamicBody_ForceNotImpulse', () => {
  const body = fnBody('pushWave');
  assert.match(body, /for \(const body of phys\.bodies\(\)\)/);
  assert.match(body, /if \(body\.mass <= 0\) continue;/);
  assert.match(body, /phys\.applyForce\(body, f\.x, f\.y, f\.z\)/);
  assert.match(body, /WAVE\.damping/);
  assert.doesNotMatch(body, /applyImpulse/);
});
test('indexHtml_UpdateWave_SoaksOnceAtTheBreak_RemovesWhenDone', () => {
  const body = fnBody('updateWave');
  assert.match(body, /if \(w\.phase === 'done'\) \{ removeWave\(\); return; \}/);
  assert.match(body, /if \(w\.phase === 'out' && !w\.soaked\) \{ w\.soaked = true; soakPieces\(\); \}/);
});
test('indexHtml_RemoveWave_DisposesGeometryAndMaterial', () => {
  const body = fnBody('removeWave');
  assert.match(body, /scene\.remove\(wave\.group\)/);
  assert.match(body, /geometry\.dispose\(\)/);
  assert.match(body, /material\.dispose\(\)/);
  assert.match(body, /wave = null;/);
});
test('indexHtml_WaveMaterial_StandardShaderPatchedInTheVertexStageOnly', () => {
  const body = fnBody('waveMaterial');
  assert.match(body, /new THREE\.MeshStandardMaterial\(/);
  assert.match(body, /onBeforeCompile/);
  assert.match(body, /#include <begin_vertex>/);
  assert.doesNotMatch(body, /fragmentShader/);
  assert.match(body, /userData\.uniforms = shader\.uniforms/);
});
test('indexHtml_DryPieces_RestoresTheOriginalRoughness', () => {
  assert.match(fnBody('dryPieces'), /for \(const \[m, orig\] of wetMaterials\) m\.roughness = orig; wetMaterials\.clear\(\);/);
});
test('indexHtml_DevStats_ReportWaveAndWet', () => {
  assert.match(html, /wave: wave \? wave\.phase : null, wet: wetMaterials\.size,/);
});
test('indexHtml_FitHook_BusyWhileAWaveRuns', () => {
  assert.match(html, /busy: hurricanes\.length > 0 \|\| wells\.length > 0 \|\| transits\.length > 0 \|\| wave !== null \|\|/);
});
test('random_WaveInThePool', () => { assert.ok(!RANDOM.excludedWeapons.includes('wave')); });
test('vases_WaveNotABreakTool', () => { assert.ok(!BREAK.tools.includes('wave')); });
test('whatsNew_Wave_Dated', () => { assert.match(WEAPONS_ADDED.wave, /^\d{4}-\d{2}-\d{2}$/); });
test('strings_Wave_EnDe', () => {
  for (const key of ['weapon.wave', 'help.tx.wave', 'help.in.holdSpot']) {
    assert.ok(STRINGS.en[key], `${key} en`); assert.ok(STRINGS.de[key], `${key} de`);
  }
  assert.equal(STRINGS.en['weapon.wave'], 'Wave');
  assert.equal(STRINGS.de['weapon.wave'], 'Welle');
});
