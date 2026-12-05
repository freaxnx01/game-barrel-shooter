// Material table and contact pairs for the physics backends.
// Values carried over from the original cannon-es ContactMaterial pairs.
// Pure module: no engine, no DOM.

export const DEFAULT_CONTACT = { friction: 0.3, restitution: 0 };

export const MATERIALS = ['ground', 'barrel', 'ball', 'heavy', 'card', 'stone', 'masonry', 'jenga', 'rubber', 'domino', 'porcelain', 'drystone', 'crate'];

export const CONTACT_PAIRS = [
  ['heavy', 'ground', { friction: 0.6, restitution: 0.15 }],
  ['heavy', 'barrel', { friction: 0.4, restitution: 0.1 }],
  ['ground', 'barrel', { friction: 0.5, restitution: 0.15 }],
  ['barrel', 'barrel', { friction: 0.45, restitution: 0.1 }],
  ['ball', 'ground', { friction: 0.4, restitution: 0.75 }],
  ['ball', 'barrel', { friction: 0.3, restitution: 0.4 }],
  ['card', 'ground', { friction: 0.9, restitution: 0.0 }],
  ['card', 'card', { friction: 0.8, restitution: 0.0 }],
  ['card', 'ball', { friction: 0.4, restitution: 0.1 }],
  ['stone', 'ground', { friction: 0.8, restitution: 0.0 }],
  ['stone', 'stone', { friction: 0.7, restitution: 0.0 }],
  ['stone', 'ball', { friction: 0.4, restitution: 0.2 }],
  ['stone', 'heavy', { friction: 0.5, restitution: 0.05 }],
  // block-built stone buildings: lower friction than 'stone' so a hit can push loaded
  // blocks out of a wall on crashcat (#22)
  ['masonry', 'ground', { friction: 0.45, restitution: 0.0 }],
  ['masonry', 'masonry', { friction: 0.35, restitution: 0.0 }],
  ['masonry', 'ball', { friction: 0.4, restitution: 0.2 }],
  ['masonry', 'heavy', { friction: 0.5, restitution: 0.05 }],
  // dry-stone blocks (#162/#163): Fortress and Pyramid pieces slide off each other instead of holding
  // each other in; tools meet them like masonry
  ['drystone', 'drystone', { friction: 0.15, restitution: 0.0 }],
  ['drystone', 'ground', { friction: 0.3, restitution: 0.0 }],
  ['drystone', 'ball', { friction: 0.4, restitution: 0.2 }],
  ['drystone', 'heavy', { friction: 0.5, restitution: 0.05 }],
  // Jenga blocks: slippery wood so a held block slides out under the capped push; the
  // bottom layer sticks on the grippier ground. Tuned with test/harness/jenga.html (#34)
  ['jenga', 'jenga', { friction: 0.03, restitution: 0.0 }],
  ['jenga', 'ground', { friction: 0.5, restitution: 0.0 }],
  ['jenga', 'ball', { friction: 0.4, restitution: 0.2 }],
  ['jenga', 'heavy', { friction: 0.5, restitution: 0.05 }],
  ['jenga', 'barrel', { friction: 0.4, restitution: 0.1 }],
  // tyre wall: grippy rubber that bounces a little, so stacks stand and hit tyres hop away
  ['rubber', 'rubber', { friction: 0.9, restitution: 0.25 }],
  ['rubber', 'ground', { friction: 0.9, restitution: 0.3 }],
  ['rubber', 'ball', { friction: 0.6, restitution: 0.5 }],
  ['rubber', 'heavy', { friction: 0.6, restitution: 0.2 }],
  ['rubber', 'barrel', { friction: 0.6, restitution: 0.2 }],
  // dominoes: grippy on the ground so a bottom does not slide out, smooth against each other so a
  // falling tile tips the next one instead of sticking to it (#111)
  ['domino', 'ground', { friction: 0.8, restitution: 0.0 }],
  ['domino', 'domino', { friction: 0.25, restitution: 0.0 }],
  ['domino', 'ball', { friction: 0.4, restitution: 0.2 }],
  ['domino', 'heavy', { friction: 0.5, restitution: 0.05 }],
  // porcelain vases (#127): hard and a little bouncy; the boards between the rows are 'stone'
  ['porcelain', 'ground', { friction: 0.5, restitution: 0.25 }],
  ['porcelain', 'porcelain', { friction: 0.4, restitution: 0.2 }],
  ['porcelain', 'stone', { friction: 0.5, restitution: 0.1 }],
  ['porcelain', 'ball', { friction: 0.4, restitution: 0.3 }],
  ['porcelain', 'heavy', { friction: 0.4, restitution: 0.1 }],
  // wooden crates (#169): dry planed wood, so a hit crate slides out of its column and a ground-row
  // crate can be pushed off its spot (the wall must not be "too stable", #162/#163)
  ['crate', 'crate', { friction: 0.4, restitution: 0.0 }],
  ['crate', 'ground', { friction: 0.4, restitution: 0.0 }],
  ['crate', 'ball', { friction: 0.4, restitution: 0.2 }],
  ['crate', 'heavy', { friction: 0.5, restitution: 0.05 }],
];

const lookup = new Map();
for (const [a, b, c] of CONTACT_PAIRS) {
  lookup.set(key(a, b), c);
}

function key(a, b) {
  return a <= b ? `${a}|${b}` : `${b}|${a}`;
}

export function contactFor(a, b) {
  return lookup.get(key(a, b)) ?? DEFAULT_CONTACT;
}
