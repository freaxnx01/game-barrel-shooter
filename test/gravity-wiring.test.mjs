// #145: the gravity well is wired into index.html: button last in Powers, key `.`, one try per
// click, a well per click in wells[], removed on rebuild and reset, reported by the dev bridge.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { WEAPON_GROUPS } from '../ui/weapon-visibility.js';
import { WEAPONS_ADDED } from '../ui/whats-new.js';
import { STRINGS } from '../ui/strings.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const fnBody = (name) => { const i = html.indexOf(`function ${name}(`); assert.ok(i >= 0, name); return html.slice(i, html.indexOf('\n}', i)); };

test('weaponGroups_Powers_GravityAfterTractorBeforeWave', () => {   // #152 appends the wave after it
  const powers = WEAPON_GROUPS.find((g) => g.id === 'powers').weapons;
  assert.equal(powers.at(-2), 'gravity');
  assert.equal(powers.at(-3), 'tractor');
});
test('indexHtml_GravityButton_BeforeTheWave_KeyDot', () => {
  const m = html.match(/<button data-type="gravity">.*?<span class="nm" data-i18n="weapon.gravity">Gravity well<\/span> <span style="opacity:0.5">\.<\/span><\/button>\n    <button data-type="wave">/);
  assert.ok(m, 'gravity button with key ., followed by the wave (#152)');
});
test('indexHtml_DotKey_PicksGravity', () => {
  assert.match(html, /if \(k === '\.'\) pickAmmo\('gravity'\);/);
});
test('indexHtml_ShootBall_GravityCountsOneTry', () => {
  assert.match(fnBody('shootBall'), /if \(type === 'gravity'\) \{ spawnGravityWell\(\); shots\+\+; updateHud\(\); return; \}/);
});
test('indexHtml_RebuildAndReset_ClearWells', () => {
  assert.match(fnBody('buildTargets'), /clearWells\(\);/);
  assert.match(fnBody('reset'), /clearWells\(\);/);
});
test('indexHtml_Animate_UpdatesWells', () => {
  assert.match(html, /if \(wells\.length\) updateWells\(dt\);/);
});
test('indexHtml_RemoveWell_DisposesGeometryAndMaterial', () => {
  const body = fnBody('removeWell');
  assert.match(body, /scene\.remove\(w\.group\)/);
  assert.match(body, /geometry\.dispose\(\)/);
  assert.match(body, /material\.dispose\(\)/);
});
test('indexHtml_DevStats_ReportWells', () => {
  assert.match(html, /wells: wells\.length,/);
});
test('whatsNew_Gravity_Dated', () => { assert.match(WEAPONS_ADDED.gravity, /^\d{4}-\d{2}-\d{2}$/); });
test('strings_Gravity_EnDe', () => {
  for (const key of ['weapon.gravity', 'help.tx.gravity', 'help.in.tapSpot']) {
    assert.ok(STRINGS.en[key], `${key} en`); assert.ok(STRINGS.de[key], `${key} de`);
  }
  assert.equal(STRINGS.en['weapon.gravity'], 'Gravity well');
  assert.equal(STRINGS.de['weapon.gravity'], 'Schwerkraft-Anomalie');
});
