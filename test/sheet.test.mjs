import test from 'node:test';
import assert from 'node:assert/strict';
import { sheetAfter } from '../ui/sheet.js';

test('sheetAfter_OpenAmmo_ShowsAmmo', () => {
  assert.equal(sheetAfter(null, 'open-ammo'), 'ammo');
});
test('sheetAfter_OpenTargetWhileAmmoOpen_SwitchesToTarget', () => {
  assert.equal(sheetAfter('ammo', 'open-target'), 'target');
});
test('sheetAfter_CloseEvents_Close', () => {
  for (const ev of ['backdrop', 'pick', 'escape', 'layout-change']) {
    assert.equal(sheetAfter('ammo', ev), null, ev);
    assert.equal(sheetAfter(null, ev), null, ev);
  }
});
test('sheetAfter_UnknownEvent_KeepsState', () => {
  assert.equal(sheetAfter('target', 'nonsense'), 'target');
  assert.equal(sheetAfter(null, 'nonsense'), null);
});
test('sheetAfter_PickKeepOpen_KeepsAmmoOpen', () => {
  assert.equal(sheetAfter('ammo', 'pick-keep-open'), 'ammo');
});
test('sheetAfter_PickKeepOpenWhileClosed_StaysClosed', () => {
  assert.equal(sheetAfter(null, 'pick-keep-open'), null);
});
test('sheetAfter_PickAfterKeepOpen_Closes', () => {
  assert.equal(sheetAfter(sheetAfter('ammo', 'pick-keep-open'), 'pick'), null);
});
test('sheetAfter_OpenSettings_ShowsSettings', () => {
  assert.equal(sheetAfter(null, 'open-settings'), 'settings');
  assert.equal(sheetAfter('ammo', 'open-settings'), 'settings');
});
test('sheetAfter_SettingsOpenAndCloseEvents_Close', () => {
  for (const ev of ['close', 'backdrop', 'escape', 'layout-change']) assert.equal(sheetAfter('settings', ev), null, ev);
});
test('sheetAfter_SettingsOpenAndPickKeepOpen_StaysOpen', () => {
  assert.equal(sheetAfter('settings', 'pick-keep-open'), 'settings');
});
test('sheetAfter_OpenPrivacy_ShowsPrivacyFromSettingsOrClosed', () => {
  assert.equal(sheetAfter('settings', 'open-privacy'), 'privacy');
  assert.equal(sheetAfter(null, 'open-privacy'), 'privacy');
});
test('sheetAfter_PrivacyOpenAndCloseEvents_Close', () => {
  for (const ev of ['close', 'backdrop', 'escape', 'layout-change']) assert.equal(sheetAfter('privacy', ev), null, ev);
});
test('sheetAfter_PrivacyThenOpenSettings_GoesBackToSettings', () => {
  assert.equal(sheetAfter('privacy', 'open-settings'), 'settings');
});
test('sheetAfter_OpenHelp_ShowsHelpFromAnyState', () => {
  for (const open of [null, 'ammo', 'target', 'settings', 'privacy', 'help']) assert.equal(sheetAfter(open, 'open-help'), 'help', String(open));
});
test('sheetAfter_ToggleHelp_OpensThenCloses', () => {
  assert.equal(sheetAfter(null, 'toggle-help'), 'help');
  assert.equal(sheetAfter('settings', 'toggle-help'), 'help');
  assert.equal(sheetAfter('help', 'toggle-help'), null);
});
test('sheetAfter_HelpOpen_CloseEventsClose', () => {
  for (const ev of ['close', 'backdrop', 'escape', 'layout-change']) assert.equal(sheetAfter('help', ev), null, ev);
});
