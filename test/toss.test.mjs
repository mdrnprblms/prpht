// The table's coin: it always lands the way the server said, soon, and it is not a crooked coin.
import test from 'node:test';
import assert from 'node:assert/strict';
import { HZ, aim, faceUp, lying, settle, step, thrown } from '../src/tavern-toss.js';

const throws = Array.from({ length: 80 }, (_, i) => ({
  from: i % 2 ? 'heads' : 'tails',
  power: ((i * 7) % 20) / 19,
  dx: (((i * 3) % 11) - 5) / 10,
  wait: ((i * 13) % 60) / 100, // seconds before the server answers
}));

test('it comes down showing what the server said, flat and in good time', () => {
  for (const { from, power, dx, wait } of throws)
    for (const face of ['heads', 'tails']) {
      const c = thrown(lying(from), power, dx);
      for (let k = 0; k < wait * HZ; k++) step(c, true);
      const go = aim(c, face),
        { c: end, time } = settle(go.c);
      assert.ok(!go.c.done, 'found a throw that gets there');
      assert.equal(faceUp(end), face);
      assert.ok(end.done && Math.abs(end.r[8]) > 0.9999);
      assert.ok(time < 3);
      // only nudged, so nothing jumps when the answer comes
      assert.ok(Math.hypot(...go.c.l.map((x, i) => x - c.l[i])) <= 0.19 * Math.hypot(...c.l));
      assert.deepEqual(go.c.p, c.p);
      assert.ok(Math.abs(end.p[0] + go.stray[0]) <= 0.451 && Math.abs(end.p[1] + go.stray[1]) <= 0.281);
    }
});

test('with no answer it stays in the air, however long that takes', () => {
  const c = thrown(lying(), 0);
  for (let k = 0; k < 10 * HZ; k++) step(c, true);
  assert.ok(c.p[2] > 2);
});

test('left alone it lands either way about as often', () => {
  const heads = throws
    .concat(throws.map(t => ({ ...t, power: t.power * 0.97 + 0.013 })))
    .filter(t => faceUp(settle(thrown(lying(t.from), t.power, t.dx)).c) === 'heads').length;
  assert.ok(heads > 50 && heads < 110, `${heads} of 160`);
});
