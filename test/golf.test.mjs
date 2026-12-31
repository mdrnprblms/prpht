// Mini golf holes: every one can be finished, and the same seed gives the same hole and the same putts.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CELL, COLS, HZ, dice, makeHole, putt, roll, solve, step } from '../src/golf-course.js';

const holes = Array.from({ length: 60 }, (_, i) => makeHole('test' + i, i % 3));

test('every hole can be finished, without giving away a hole in one', () => {
  for (const h of holes) {
    const { putts, aces } = solve(h);
    assert.ok(putts > 0 && aces <= 2);
    assert.ok(h.par >= 2 && h.par <= 5);
  }
});

test('the same seed is the same hole, and the same putt ends in the same place', () => {
  assert.deepEqual(makeHole('again', 2), makeHole('again', 2));
  const h = makeHole('again', 2);
  assert.deepEqual(roll(h, h.tee, 0.6, -0.8), roll(h, h.tee, 0.6, -0.8));
});

test('the ball always stays on the course and comes to rest', () => {
  const r = dice('putts');
  for (const h of holes)
    for (let i = 0; i < 40; i++) {
      const x = r() * 2 - 1,
        y = r() * 2 - 1,
        d = Math.max(1, Math.sqrt(x * x + y * y)),
        b = putt(h.tee, x / d, y / d);
      let now = 'roll',
        n = 0;
      while ((now === 'roll' || now === 'hit') && n < HZ * 12) {
        now = step(h, b, n++);
        const cell = Math.floor(b.y / CELL) * COLS + Math.floor(b.x / CELL);
        assert.ok(b.x > 0 && b.x < COLS * CELL && h.order.has(cell), 'left the course');
      }
      assert.ok(n < HZ * 12, 'still rolling after twelve seconds');
    }
});
