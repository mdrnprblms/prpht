import { test } from 'node:test';
import assert from 'node:assert/strict';
import { STYLES } from '../src/fancy.js';

const as = name => STYLES.find(s => s[0] === name)[1];

test('every text style keeps one thing for each letter it is given', () => {
  const text = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ abcdefghijklmnopqrstuvwxyz 0123456789';
  for (const [name, style] of STYLES) {
    const out = [...style(text)].filter(c => !/\p{Mn}/u.test(c));
    assert.equal(out.length, text.length, name);
    assert.ok(
      !out.includes(undefined) && !/\p{Cn}/u.test(out.join('')),
      `${name} uses a character that does not exist`,
    );
  }
});

test('the letters come out as expected', () => {
  assert.equal(as('Bold')('Ab1'), '𝐀𝐛𝟏');
  assert.equal(as('Outline')('CHz'), 'ℂℍ𝕫');
  assert.equal(as('Bubbles')('a0 9'), 'ⓐ⓪ ⑨');
  assert.equal(as('Upside down')('Hi!'), '¡ᴉH');
});
