// One tarot card a day: the same all day, and all of them before any comes round again.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { TAROT, dealDay } from '../src/tarot-cards.js';

const ids = Object.keys(TAROT);

test('every tarot card has a picture and says something either way up', () => {
  for (const id of ids) {
    assert.ok(existsSync(new URL(`../app/cards/${id}.jpg`, import.meta.url)), id);
    assert.ok(TAROT[id].name && TAROT[id].up && TAROT[id].down, id);
  }
});

test('the card stays the same all day, turned or not', () => {
  const a = dealDay(null, '2027-01-01');
  assert.equal(dealDay(a, '2027-01-01'), a);
  assert.equal(dealDay({ ...a, turned: true }, '2027-01-01').turned, true);
  assert.equal(dealDay({ ...a, turned: true }, '2027-01-02').turned, false, 'face down again tomorrow');
});

test('all the cards come up before any comes again, and never the same two days running', () => {
  let kept = null;
  const seen = [];
  for (let d = 0; d < ids.length * 20; d++) {
    kept = dealDay(kept, 'day' + d);
    assert.notEqual(kept.card, seen[seen.length - 1]);
    seen.push(kept.card);
  }
  assert.equal(new Set(seen.slice(0, ids.length)).size, ids.length);
  assert.deepEqual([...new Set(seen)].sort(), [...ids].sort());
});

test('new cards join the deck straight away, and today’s card stays', () => {
  const old = { day: 'x', card: 'fool', down: false, turned: true, left: ['moon'] }; // dealt from a smaller deck
  assert.equal(dealDay(old, 'x'), old);
  const next = dealDay(old, 'y');
  assert.notEqual(next.card, 'fool');
  assert.equal(next.left.length, ids.length - 2);
});

test('a card that is no longer there is dealt again', () => {
  const t = dealDay({ day: 'x', card: 'gone', down: false, turned: true, left: ['gone'] }, 'x');
  assert.ok(TAROT[t.card]);
  assert.equal(t.turned, false);
});
