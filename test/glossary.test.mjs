// Guard for docs/glossary.md: no martial words in what a player sees. Every EN and DE value in
// ui/strings.js (except the ⚙ settings.* keys, the one allowed exception) and the visible text of the
// index.html markup (text, title, aria-label, placeholder, alt) must avoid the words below.
// Code identifiers (weapon.<id> keys, data-type ids, ammoType, shots, duel.*) are not checked.
//
// "fire" is checked as a whole word: no legitimate player text uses it ("fireworks" / "Feuerwerk"
// would not match the whole-word pattern). "Ziel" and "target" are checked as nouns only: the verb
// "zielen" / "aim" stays, and a whole-word match does not hit "zielen".
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS } from '../ui/strings.js';

const FORBIDDEN = [
  'weapons?', 'waffen?', 'shots?', 'shoot(?:s|ing)?', 'schuss', 'schüsse', 'schiessen', 'fire', 'feuern',
  'ammo', 'munition', 'arsenal', 'grenades?', 'granaten?', 'sniper', 'zielfernrohr', 'melee', 'nahkampf',
  'duels?', 'duelle?', 'kombination(?:en)?', 'combinations?', 'destroyed', 'zerstört', 'ziele?', 'targets?',
  'revanche', 'rematch(?:es)?', 'gegner(?:s|n)?', 'opponents?',
];
const WORD = new RegExp(`(?<![\\p{L}])(?:${FORBIDDEN.join('|')})(?![\\p{L}])`, 'iu');
const SYMBOLS = ['⚔', '🔫'];

// {placeholders} are filled in by translate() and never shown, so {shots} is fine
export function forbiddenIn(text) {
  const shown = text.replace(/\{\w+\}/g, '');
  const m = shown.match(WORD);
  if (m) return m[0];
  return SYMBOLS.find((s) => shown.includes(s)) ?? null;
}

const isSettingsKey = (key) => key.startsWith('settings.');

test('forbiddenIn_Words_CaseInsensitiveWholeWords', () => {
  assert.equal(forbiddenIn('Shots: 3'), 'Shots');
  assert.equal(forbiddenIn('Duell-Lobby'), 'Duell');
  assert.equal(forbiddenIn('gleiches Ziel'), 'Ziel');
  assert.equal(forbiddenIn('⚔ 1/7'), '⚔');
  assert.equal(forbiddenIn('Revanche'), 'Revanche');
  assert.equal(forbiddenIn('Warte auf einen Gegner…'), 'Gegner');
  assert.equal(forbiddenIn('Mit der Maus zielen'), null);
  assert.equal(forbiddenIn('Aim with mouse, click to throw'), null);
  assert.equal(forbiddenIn('Firecracker'), null);
  assert.equal(forbiddenIn('💥 {shots} · ⏱ {time}'), null);
});

test('STRINGS_PlayerText_NoMartialWords', () => {
  const hits = [];
  for (const lang of Object.keys(STRINGS)) {
    for (const [key, value] of Object.entries(STRINGS[lang])) {
      if (isSettingsKey(key)) continue;
      const w = forbiddenIn(value);
      if (w) hits.push(`${lang} ${key}: "${w}"`);
    }
  }
  assert.deepEqual(hits, []);
});

// The caption over the groups had no function once "All weapons" was gone (#156): the groups explain themselves.
test('STRINGS_SettingsPanel_NoCaptionOverTheGroups', () => {
  assert.equal(STRINGS.en['settings.weapons'], undefined);
  assert.equal(STRINGS.de['settings.weapons'], undefined);
  assert.doesNotMatch(readFileSync(new URL('../index.html', import.meta.url), 'utf8'), /settings-sub|data-i18n="settings\.weapons"/);
});

// the markup without scripts, styles and comments: text nodes and the visible attributes per tag
const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8')
  .replace(/<script\b[\s\S]*?<\/script>/g, '')
  .replace(/<style\b[\s\S]*?<\/style>/g, '')
  .replace(/<!--[\s\S]*?-->/g, '');
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"');

function markupTexts() {
  const out = [];
  for (const m of html.matchAll(/<(\/?)(\w+)([^>]*)>([^<]*)/g)) {
    const [, closing, , attrs, text] = m;
    const key = (name) => attrs.match(new RegExp(`\\b${name}="([^"]*)"`))?.[1] ?? '';
    if (!closing) {
      for (const [attr, i18n] of [['title', 'data-i18n-title'], ['aria-label', 'data-i18n-aria'], ['placeholder', ''], ['alt', '']]) {
        const v = attrs.match(new RegExp(`(?:^|\\s)${attr}="([^"]*)"`))?.[1];
        if (v && !(i18n && isSettingsKey(key(i18n)))) out.push({ where: `${attr} of <${m[2]}${attrs.slice(0, 40)}`, text: decode(v) });
      }
    }
    const t = text.trim();
    if (t && !(!closing && isSettingsKey(key('data-i18n')))) out.push({ where: `text after <${closing}${m[2]}${attrs.slice(0, 40)}`, text: decode(t) });
  }
  return out;
}

test('indexHtml_VisibleMarkupText_NoMartialWords', () => {
  const texts = markupTexts();
  assert.ok(texts.length > 100, `only ${texts.length} texts found`);
  const hits = texts.map(({ where, text }) => [where, forbiddenIn(text)]).filter(([, w]) => w).map(([where, w]) => `${where}: "${w}"`);
  assert.deepEqual(hits, []);
});

test('manifest_Description_NoMartialWords', () => {
  const manifest = JSON.parse(readFileSync(new URL('../manifest.webmanifest', import.meta.url), 'utf8'));
  assert.equal(forbiddenIn(manifest.description), null);
});

// the renamed tools and groups from the glossary's "Tool names" and "Groups" tables
test('STRINGS_GlossaryNames_ToolsAndGroups', () => {
  const want = {
    'weapon.grenade': ['Firecracker', 'Böller'], 'weapon.f16': ['Jet', 'Düsenjet'], 'weapon.sniper': ['Spyglass', 'Fernrohr'],
    'weapon.cannonball': ['Iron ball', 'Eisenkugel'], 'weapon.spear': ['Javelin', 'Speer'],
    'group.explosives': ['Blasting', 'Sprengen'], 'group.heavy': ['Heavyweights', 'Schwergewichte'],
    'hud.shots': ['Tries: {n}', 'Versuche: {n}'], 'jenga.shoot': ['🎯 Throw', '🎯 Werfen'], 'random.destroyed': ['💥 Down!', '💥 Umgefallen!'],
  };
  for (const [key, [en, de]] of Object.entries(want)) {
    assert.equal(STRINGS.en[key], en, key);
    assert.equal(STRINGS.de[key], de, key);
  }
});
