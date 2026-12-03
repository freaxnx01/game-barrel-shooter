import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { STRINGS } from '../ui/strings.js';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const i18nJs = readFileSync(new URL('../i18n.js', import.meta.url), 'utf8');
const readme = readFileSync(new URL('../README.md', import.meta.url), 'utf8');
const captures = (re) => [...html.matchAll(re)].map((m) => m[1]);

test('indexHtml_EveryI18nAttribute_KeyInTable', () => {
  const keys = captures(/data-i18n(?:-title|-aria)?="([^"]+)"/g);
  assert.ok(keys.length > 100, `only ${keys.length} keys`);
  for (const k of keys) assert.ok(k in STRINGS.en, k);
});
test('indexHtml_EveryTargetButton_Translated', () => {
  const btns = [...html.matchAll(/<button data-mode="([a-z]+)"([^>]*)>/g)];
  assert.ok(btns.length >= 33);
  for (const [, mode, rest] of btns) assert.ok(rest.includes(`data-i18n="target.${mode}"`), mode);
});
test('indexHtml_EveryWeaponButton_Translated', () => {
  const btns = [...html.matchAll(/<button data-type="([a-z0-9]+)"[^>]*>(.*?)<\/button>/g)];
  assert.ok(btns.length >= 30);
  for (const [, type, inner] of btns) assert.ok(inner.includes(`<span class="nm" data-i18n="weapon.${type}">`), type);
});
test('indexHtml_BridgesGroup_TowerBridgeButtonTranslated', () => {
  assert.match(html, /<div class="glabel" data-i18n="group\.bridges">Bridges<\/div>\s*<div class="btns">\s*<button data-mode="towerbridge" data-i18n="target\.towerbridge">Tower Bridge<\/button>/);
  assert.equal(STRINGS.de['group.bridges'], 'Brücken');
  assert.equal(STRINGS.de['target.towerbridge'], 'Tower Bridge');
});
test('indexHtml_BridgesGroup_GoldenGateButtonAfterTowerBridge', () => {
  assert.match(html, /<button data-mode="towerbridge" data-i18n="target\.towerbridge">Tower Bridge<\/button>\s*<button data-mode="goldengate" data-i18n="target\.goldengate">Golden Gate<\/button>\s*<\/div>/);
  assert.equal(STRINGS.en['target.goldengate'], 'Golden Gate');
  assert.equal(STRINGS.de['target.goldengate'], 'Golden Gate');
});
test('indexHtml_EveryGroupLabel_Translated', () => {
  const labels = [...html.matchAll(/<div class="glabel"([^>]*)>/g)];
  assert.equal(labels.length, 10);   // + Bridges (#116)
  for (const [, rest] of labels) assert.match(rest, /data-i18n="group\.\w+"/);
});
test('indexHtml_MobileCss_KeepsWeaponNames', () => {
  assert.ok(html.includes('.ammo button span:not(.dot):not(.nm) { display: none; }'));
});
test('indexHtml_I18nScript_LoadsRightAfterVersionJs', () => {
  assert.match(html, /<script src="\.\/version\.js"><\/script>\n<script src="\.\/i18n\.js"><\/script>/);
});
test('i18nJs_ToggleClick_BlursTheButton', () => {
  assert.ok(i18nJs.includes('var STORAGE_KEY = "gg-lang";'));
  assert.ok(i18nJs.includes('if (typeof btn.blur === "function") btn.blur();'));
});
test('indexHtml_EveryTrCall_KeyInTable', () => {
  const keys = captures(/\btr\('([\w.]+)'/g);
  assert.ok(keys.length >= 20, `only ${keys.length} tr() calls`);
  for (const k of keys) assert.ok(k in STRINGS.en, k);
});
test('indexHtml_ScriptEnglishLiterals_Gone', () => {
  for (const s of ["'Barrels down'", "'Shots: '", "'Blocks pulled'", "`Tower fell!", "'Boom '", "'✋ Push'", "'🔫 Shoot'",
    "'Record a video'", "'Recording failed'", "'Recording started'", "'Video saved'", "'Video recording is not supported",
    "'Random: every shot", "could not be loaded"]) assert.ok(!html.includes(s), s);
});
test('indexHtml_LanguageChange_Relabels', () => {
  assert.match(html, /addEventListener\('gg-langchange', relabel\);\s*relabel\(\);\s*applyWeaponVisibility\(\);\s*newBadgesReady = true;\s*syncNewBadges\(\);\s*animate\(\);/);
  assert.match(html, /import \{ t as tr, applyI18n, counterKey, paintKey \} from '\.\/ui\/strings\.js';/);
});
test('indexHtml_SettingsPanel_TitleAndDialogNameTranslated', () => {
  assert.match(html, /<button id="mob-settings"[^>]*data-i18n-title="settings\.title"/);
  assert.match(html, /<div class="settings" id="settings"[^>]*data-i18n-aria="settings\.aria"/);
});
test('indexHtml_SettingsPanel_RelabelsAndFollowsAutoPlay', () => {
  assert.ok(!html.includes("const LAST_ONE_HINT"), 'last-one hint resolved once at load');
  assert.match(html, /function relabel\(\) \{[\s\S]*?if \(sheetOpen === 'settings'\) buildSettings\(\);[\s\S]*?\n\}/);
  assert.match(html, /settingsGroupsEl\.addEventListener\('change', \(e\) => \{\s*if \(autoPlay\) \{ syncSettings\(\); return; \}/);
});
test('indexHtml_SettingsPanel_AllWeaponsRowAboveGroupsFollowsAutoPlay', () => {
  assert.ok(html.indexOf('id="settings-all"') > 0 && html.indexOf('id="settings-all"') < html.indexOf('id="settings-groups"'));
  assert.match(html, /tr\('settings\.all'\)/);
  assert.match(html, /settingsAllEl\.addEventListener\('change', \(\) => \{\s*if \(autoPlay\) \{ syncSettings\(\); return; \}[\s\S]*?hideAllExcept\(ammoType\)[\s\S]*?showAll\(\)/);
});

const between = (open, close) => { const a = html.indexOf(open); return html.slice(a, html.indexOf(close, a)); };

test('indexHtml_PrivacyLink_InSettingsPanelNotInGameNav', () => {
  const settings = between('<div class="settings" id="settings"', '<div class="settings" id="privacy"');
  assert.match(settings, /<button type="button" id="privacy-open"[^>]*data-i18n="privacy\.link"/);
  const nav = between('<nav id="game-nav"', '</nav>');
  assert.ok(!/privacy|datenschutz/i.test(nav), 'no privacy link in #game-nav');
});
test('indexHtml_PrivacyPanel_DialogWithBackAndClose', () => {
  assert.match(html, /<div class="settings" id="privacy" role="dialog"[^>]*data-i18n-aria="privacy\.aria"/);
  assert.match(html, /<button type="button" id="privacy-back"[^>]*data-i18n-aria="privacy\.back"/);
  assert.match(html, /<button type="button" id="privacy-close"[^>]*data-i18n-aria="settings\.close"/);
  for (const k of ['privacy.stats', 'privacy.local', 'privacy.cdn']) assert.ok(html.includes(`data-i18n="${k}"`), k);
});
test('indexHtml_ApplySheet_TogglesPrivacyPanel', () => {
  assert.match(html, /privacyEl\.classList\.toggle\('open', sheetOpen === 'privacy'\);/);
  assert.ok(html.includes("applySheet('open-privacy')"));
});
test('strings_PrivacyNotice_NamesUmamiAndGermany', () => {
  assert.match(STRINGS.en['privacy.stats'], /Umami/);
  assert.match(STRINGS.en['privacy.stats'], /Germany/);
  assert.match(STRINGS.de['privacy.stats'], /Umami/);
  assert.match(STRINGS.de['privacy.stats'], /Deutschland/);
  assert.equal(STRINGS.de['privacy.link'], 'Datenschutz');
  assert.equal(STRINGS.en['privacy.link'], 'Privacy');
});
test('indexHtml_UmamiSnippet_StaysPageViewsOnly', () => {
  const tag = html.match(/<script defer src="https:\/\/stats\.freaxnx01\.ch\/g\.js"[^>]*><\/script>/)[0];
  for (const a of ['data-domains="barrel-shooter.freax.games"', 'data-exclude-search="true"', 'data-exclude-hash="true"', 'data-do-not-track="true"']) assert.ok(tag.includes(a), a);
  assert.ok(!/umami\.track|data-umami-event/.test(html), 'a custom event needs a new notice text');
});
test('privacyNotice_EveryExternalScriptHost_Named', () => {
  // Hosts the page loads code from: <script src>, the import map and dynamic import().
  const hosts = new Set([
    ...captures(/<script[^>]*\ssrc="https:\/\/([^/"]+)/g),
    ...captures(/"[\w-]+": "https:\/\/([^/"]+)/g),
    ...captures(/import\('https:\/\/([^/']+)/g),
  ]);
  const NAMED = { 'stats.freaxnx01.ch': 'Umami', 'cdn.jsdelivr.net': 'jsDelivr', 'esm.sh': 'esm.sh', 'buttons.github.io': 'GitHub' };
  assert.deepEqual([...hosts].sort(), Object.keys(NAMED).sort(), 'a new external host needs a line in the privacy notice');
  for (const lang of ['en', 'de']) {
    const notice = ['privacy.stats', 'privacy.cdn'].map(k => STRINGS[lang][k]).join(' ');
    for (const name of Object.values(NAMED)) assert.ok(notice.includes(name), `${lang}: ${name}`);
  }
});
test('indexHtml_HelpPanel_ButtonPanelAndShortLineTranslated', () => {
  assert.match(html, /<button id="mob-help"[^>]*aria-controls="help"[^>]*data-i18n-title="mob\.help"/);
  assert.match(html, /<div class="settings help" id="help"[^>]*data-i18n-aria="help\.aria"/);
  assert.match(html, /<span data-i18n="help\.title">/);
  assert.match(html, /<button type="button" id="help-close"[^>]*data-i18n-aria="help\.close"/);
  assert.match(html, /<div class="hint" id="hint"><span data-i18n="hint\.short">[^<]*<\/span><\/div>/);
});
test('indexHtml_HelpPanel_WiredIntoSheetAndRelabel', () => {
  assert.match(html, /helpEl\.classList\.toggle\('open', sheetOpen === 'help'\);/);
  assert.match(html, /getElementById\('mob-help'\)\.addEventListener\('click', \(\) => \{ buildHelp\(\); applySheet\('toggle-help'\); \}\)/);
  assert.match(html, /if \(sheetOpen === 'help'\) buildHelp\(\);/);
  assert.match(html, /setTimeout\(\(\) => hintEl\.classList\.add\('gone'\), HINT_FADE_MS\)/);
  assert.ok(!html.includes('hint.show') && !html.includes("classList.toggle('show')"), 'old text toggle gone');
  assert.ok(!/\.hint-desk|\.hint-touch/.test(html), 'old hint spans gone');
});
test('indexHtml_HelpPanel_QuestionMarkAndF1NotH', () => {
  assert.match(html, /if \(!isHelpKey\(e\) \|\| isTyping\(e\)\) return;\s*e\.preventDefault\(\);/);   // F1 must not open the browser help
  assert.match(html, /if \(k === 'h'\) pickAmmo\('hammer'\)/);   // the hammer keeps H
});
test('indexHtml_HelpPanel_PhoneFooterHoldsReloadAndIosLine', () => {
  const panel = html.slice(html.indexOf('<div class="settings help" id="help"'), html.indexOf('<button id="reset"'));
  assert.match(panel, /<div class="help-foot">.*class="hint-ios" data-i18n="hint\.ios".*class="hint-reload" data-i18n="hint\.reload"/);
  assert.match(html, /html\.ios-browser \.help-foot \.hint-ios \{ display: block; \}/);
  assert.ok(html.indexOf('id="help"') > html.indexOf('id="privacy"'), '#help after #privacy');
});

// #122 phase 4: online play contacts the relay and Google's STUN servers; they are connections, not scripts
test('privacyNotice_OnlineContest_NamesRelayAndStunHosts', () => {
  const relay = /const RELAY_URL = 'wss:\/\/([^/']+)\//.exec(html)[1];
  const netlink = readFileSync(new URL('../net/netlink.js', import.meta.url), 'utf8');
  const stun = [...netlink.matchAll(/stun:([\w.-]+):\d+/g)].map((m) => m[1]);
  assert.equal(relay, 'relay.freaxnx01.ch');
  assert.ok(stun.length > 0);
  assert.ok(html.includes('data-i18n="privacy.online"'), 'privacy.online paragraph');
  for (const [lang, country] of [['en', 'Germany'], ['de', 'Deutschland']]) {
    const notice = STRINGS[lang]['privacy.online'];
    for (const word of [relay, country, 'Google', 'STUN', ...stun]) assert.ok(notice.includes(word), `${lang}: ${word}`);
  }
  const privacy = readme.slice(readme.indexOf('## Privacy'), readme.indexOf('\n## ', readme.indexOf('## Privacy') + 5));
  for (const word of [relay, 'Germany', 'STUN']) assert.ok(privacy.includes(word), `README: ${word}`);
});
