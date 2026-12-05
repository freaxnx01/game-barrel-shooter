import { test } from 'node:test';
import assert from 'node:assert/strict';
import { CONTACT_PAIRS, DEFAULT_CONTACT, contactFor } from '../physics/materials.js';

test('contactFor_KnownPair_ReturnsTableValues', () => {
  assert.deepEqual(contactFor('ball', 'ground'), { friction: 0.4, restitution: 0.75 });
  assert.deepEqual(contactFor('stone', 'stone'), { friction: 0.7, restitution: 0.0 });
});
test('contactFor_ReversedOrder_SameResult', () => {
  assert.deepEqual(contactFor('ground', 'ball'), contactFor('ball', 'ground'));
});
test('contactFor_UnpairedMaterials_ReturnsCannonDefault', () => {
  assert.deepEqual(contactFor('card', 'barrel'), { friction: 0.3, restitution: 0 });
  assert.deepEqual(DEFAULT_CONTACT, { friction: 0.3, restitution: 0 });
});
test('contactFor_Masonry_SlipperierThanStone', () => {
  assert.deepEqual(contactFor('masonry', 'masonry'), { friction: 0.35, restitution: 0.0 });
  assert.deepEqual(contactFor('masonry', 'ground'), { friction: 0.45, restitution: 0.0 });
  assert.deepEqual(contactFor('masonry', 'ball'), contactFor('stone', 'ball'));
  assert.deepEqual(contactFor('masonry', 'heavy'), contactFor('stone', 'heavy'));
});
test('contactFor_Jenga_SlipperyWood', () => {
  assert.deepEqual(contactFor('jenga', 'jenga'), { friction: 0.03, restitution: 0.0 });
  assert.deepEqual(contactFor('jenga', 'ground'), { friction: 0.5, restitution: 0.0 });
  assert.deepEqual(contactFor('ball', 'jenga'), { friction: 0.4, restitution: 0.2 });
});
test('contactFor_Rubber_GrippyAndBouncy', () => {
  assert.deepEqual(contactFor('rubber', 'rubber'), { friction: 0.9, restitution: 0.25 });
  assert.deepEqual(contactFor('ground', 'rubber'), { friction: 0.9, restitution: 0.3 });
  assert.ok(contactFor('rubber', 'ball').restitution > contactFor('stone', 'ball').restitution);
});
test('contactFor_Domino_GripsTheGroundSlidesOnTiles', () => {
  assert.deepEqual(contactFor('domino', 'ground'), { friction: 0.8, restitution: 0.0 });
  assert.deepEqual(contactFor('domino', 'domino'), { friction: 0.25, restitution: 0.0 });
  assert.deepEqual(contactFor('ball', 'domino'), { friction: 0.4, restitution: 0.2 });
  assert.deepEqual(contactFor('heavy', 'domino'), { friction: 0.5, restitution: 0.05 });
});
test('contactFor_Porcelain_HardAndALittleBouncy', () => {
  assert.deepEqual(contactFor('porcelain', 'ground'), { friction: 0.5, restitution: 0.25 });
  assert.deepEqual(contactFor('porcelain', 'porcelain'), { friction: 0.4, restitution: 0.2 });
  assert.deepEqual(contactFor('porcelain', 'stone'), { friction: 0.5, restitution: 0.1 });
  assert.deepEqual(contactFor('ball', 'porcelain'), { friction: 0.4, restitution: 0.3 });
  assert.deepEqual(contactFor('heavy', 'porcelain'), { friction: 0.4, restitution: 0.1 });
});
test('contactFor_Crate_DryWoodThatSlides', () => {
  assert.deepEqual(contactFor('crate', 'crate'), { friction: 0.4, restitution: 0 });
  assert.deepEqual(contactFor('crate', 'ground'), { friction: 0.4, restitution: 0 });
  assert.deepEqual(contactFor('ball', 'crate'), { friction: 0.4, restitution: 0.2 });
  assert.deepEqual(contactFor('heavy', 'crate'), { friction: 0.5, restitution: 0.05 });
});
test('CONTACT_PAIRS_HasFortyFourPairs', () => assert.equal(CONTACT_PAIRS.length, 44));
test('contactFor_Drystone_SlipperierThanMasonry', () => {   // #162/#163: looser Fortress and Pyramid
  assert.deepEqual(contactFor('drystone', 'drystone'), { friction: 0.15, restitution: 0.0 });
  assert.deepEqual(contactFor('drystone', 'ground'), { friction: 0.3, restitution: 0.0 });
  assert.deepEqual(contactFor('drystone', 'ball'), contactFor('masonry', 'ball'));
  assert.deepEqual(contactFor('drystone', 'heavy'), contactFor('masonry', 'heavy'));
});
