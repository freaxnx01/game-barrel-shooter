import { test } from 'node:test';
import assert from 'node:assert/strict';
import { LANGS, STRINGS, translate, t, applyI18n, counterKey, paintKey } from '../ui/strings.js';
import { PAINT_COLORS } from '../weapons/paintball.js';

const placeholders = (s) => [...s.matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
function fakeEl(attrs) {
  return { attrs: { ...attrs }, textContent: 'old', getAttribute(n) { return this.attrs[n] ?? null; }, setAttribute(n, v) { this.attrs[n] = v; } };
}
const fakeRoot = (els) => ({ querySelectorAll: (sel) => els.filter((e) => sel.slice(1, -1) in e.attrs) });

test('STRINGS_BothLocales_SameKeys', () => {
  assert.deepEqual(LANGS, ['en', 'de']);
  assert.deepEqual(Object.keys(STRINGS.de).sort(), Object.keys(STRINGS.en).sort());
  assert.ok(Object.keys(STRINGS.en).length > 100);
});
test('STRINGS_EveryValue_NonEmptyString', () => {
  for (const lang of LANGS) for (const [k, v] of Object.entries(STRINGS[lang])) assert.ok(typeof v === 'string' && v.trim() !== '', `${lang} ${k}`);
});
test('STRINGS_EveryKey_SamePlaceholdersInBothLocales', () => {
  for (const k of Object.keys(STRINGS.en)) assert.deepEqual(placeholders(STRINGS.de[k]), placeholders(STRINGS.en[k]), k);
});
test('STRINGS_German_SwissSpellingWithoutEszett', () => {
  for (const [k, v] of Object.entries(STRINGS.de)) assert.ok(!v.includes('ß'), k);
});
test('STRINGS_PaintColours_EveryColourHasAKey', () => {
  for (const c of PAINT_COLORS) assert.ok(paintKey(c.name) in STRINGS.en, c.name);
});
test('translate_German_ReturnsGerman', () => {
  assert.equal(translate('de', 'target.tyres'), 'Reifenmauer');
  assert.equal(translate('de', 'weapon.bomb'), 'Bombe');
});
test('translate_English_ReturnsEnglish', () => {
  assert.equal(translate('en', 'target.tyres'), 'Tyre Wall');
});
test('translate_UnknownLanguage_FallsBackToEnglish', () => {
  assert.equal(translate('fr', 'btn.reset'), 'Reset');
  assert.equal(translate(undefined, 'btn.reset'), 'Reset');
});
test('translate_UnknownKey_ReturnsTheKey', () => {
  assert.equal(translate('de', 'no.such.key'), 'no.such.key');
});
test('translate_Vars_FillsEveryPlaceholder', () => {
  assert.equal(translate('de', 'hud.towerFell', { n: 7 }), 'Turm umgefallen! 7 Klötze gezogen');
  assert.equal(translate('en', 'hud.shots', { n: 0 }), 'Tries: 0');
});
test('translate_MissingVar_KeepsThePlaceholder', () => {
  assert.equal(translate('en', 'act.detonateN', {}), 'Detonate charge {n}');
});
test('t_GlobalLanguage_FollowsGgLang', () => {
  const saved = globalThis.GG_LANG;
  try {
    delete globalThis.GG_LANG;
    assert.equal(t('group.stone'), 'Stone');
    globalThis.GG_LANG = 'de';
    assert.equal(t('group.stone'), 'Stein');
  } finally { globalThis.GG_LANG = saved; }
});
test('applyI18n_TextTitleAria_SetFromTable', () => {
  const a = fakeEl({ 'data-i18n': 'btn.reset' });
  const b = fakeEl({ 'data-i18n-title': 'cam.zoomIn', title: 'Zoom in' });
  const c = fakeEl({ 'data-i18n-aria': 'cam.pad', 'aria-label': 'Camera' });
  applyI18n(fakeRoot([a, b, c]), 'de');
  assert.equal(a.textContent, 'Neustart');
  assert.equal(b.attrs.title, 'Hineinzoomen');
  assert.equal(c.attrs['aria-label'], 'Kamera');
  assert.equal(b.textContent, 'old');
});
test('counterKey_KnownModes_MatchTheirPieces', () => {
  assert.equal(counterKey('barrels'), 'hud.barrelsDown');
  assert.equal(counterKey('woodbarrels'), 'hud.barrelsDown');
  assert.equal(counterKey('bowling'), 'hud.pinsDown');
  assert.equal(counterKey('domino'), 'hud.dominoesDown');
  assert.equal(counterKey('jenga'), 'hud.blocksPulled');
});
test('counterKey_Bridges_PiecesDown', () => {
  assert.equal(counterKey('towerbridge'), 'hud.piecesDown');
  assert.equal(counterKey('goldengate'), 'hud.piecesDown');
  assert.equal(translate('en', 'hud.piecesDown'), 'Pieces down');
  assert.equal(translate('de', 'hud.piecesDown'), 'Teile umgefallen');
});
test('counterKey_OtherModes_BlocksDown', () => {
  for (const m of ['fortress', 'eiffel', 'chimney', 'unknown']) assert.equal(counterKey(m), 'hud.blocksDown');
});
test('paintKey_ColourName_LowercaseUnderPaint', () => {
  assert.equal(paintKey('Red'), 'paint.red');
});