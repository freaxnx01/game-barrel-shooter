// #157: the Powers tools carry a small icon inside their .dot span instead of a ball-like dot;
// the Balls group (and every other group) keeps its plain coloured dots.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../index.html', import.meta.url), 'utf8');
const POWERS = ['lightning', 'hurricane', 'magneto', 'laser', 'disruptor', 'sniper', 'beamer', 'tractor', 'gravity', 'wave'];
const BALLS = ['basketball', 'soccerball', 'tennisball', 'bowlingball', 'cannonball', 'medball', 'football'];

const buttonInner = (type) => {
  const m = html.match(new RegExp(`<button data-type="${type}"[^>]*>(.*?)</button>`));
  assert.ok(m, `button ${type}`);
  return m[1];
};
const dotSpan = (inner) => {
  const m = inner.match(/^<span class="dot(?: [\w-]+)?"[^>]*>(.*?)<\/span><span class="nm"/);
  assert.ok(m, `dot span before the name: ${inner.slice(0, 80)}`);
  return m[1];
};

test('indexHtml_EveryPowersButton_DotHoldsAnInlineSvgIcon', () => {
  for (const type of POWERS) {
    const dot = dotSpan(buttonInner(type));
    assert.match(dot, /^<svg [^>]*viewBox="0 0 16 16"[^>]*aria-hidden="true"/, `${type}: svg icon in .dot`);
    assert.match(dot, /<\/svg>$/, `${type}: svg closed inside .dot`);
  }
});

test('indexHtml_PowersIcons_AllDifferent', () => {
  const icons = POWERS.map((t) => dotSpan(buttonInner(t)));
  assert.equal(new Set(icons).size, POWERS.length, 'every power has its own shape');
});

test('indexHtml_BallsButtons_KeepPlainDots', () => {
  for (const type of BALLS) {
    const inner = buttonInner(type);
    assert.match(inner, /^<span class="dot" style="background:#[0-9a-f]{6}[^"]*"><\/span>/, `${type}: plain coloured dot`);
    assert.doesNotMatch(inner, /<svg/, `${type}: no icon`);
  }
});

test('indexHtml_OnlyPowersButtons_HaveIcons', () => {
  const withSvg = [...html.matchAll(/<button data-type="([a-z0-9]+)"[^>]*>(.*?)<\/button>/g)]
    .filter(([, , inner]) => inner.includes('<svg')).map(([, type]) => type);
  assert.deepEqual(withSvg.sort(), [...POWERS].sort());
});
