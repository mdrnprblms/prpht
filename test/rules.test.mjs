// The rules of the games and the bookmaker's board: no browser needed.
import test from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../src/rules.js';

const hand = (...ranks) => ranks.map(rank => ({ rank, suit: 'spades' }));

test('Farkle scoring', () => {
  const scores = { 1: 100, 5: 50, 111: 1000, 222: 200, 2222: 400, 123456: 1500, 222333: 500 };
  Object.assign(scores, { 12345: 500, 23456: 750, 123451: 600, 123455: 550, 234565: 800 });
  for (const dice of ['223344', '123452', '234566', '1234'])
    assert.equal(R.farkleScore([...dice].map(Number)), null, dice);
  assert.equal(R.farkleHasScoring([2, 2, 3, 3, 4, 4]), false);
  for (const [dice, score] of Object.entries(scores)) assert.equal(R.farkleScore([...dice].map(Number)), score, dice);
  assert.equal(R.farkleScore([2, 3]), null, 'dice that do not score cannot be kept');
  assert.equal(R.farkleHasScoring([2, 3, 4, 6]), false);
  assert.equal(R.farkleHasScoring([2, 3, 4, 5]), true);
});

test('Blackjack hands', () => {
  assert.equal(R.handScore(hand(1, 13)).total, 21);
  assert.equal(R.isNaturalHand(hand(1, 13)), true);
  assert.equal(R.isNaturalHand(hand(7, 7, 7)), false);
  assert.equal(R.handScore(hand(1, 1, 9)).total, 21);
  assert.equal(R.handScore(hand(10, 6, 9)).total, 25);
});

test('Roulette: 37 pockets, and every bet covers what it says', () => {
  assert.deepEqual(
    [...R.WHEEL].sort((a, b) => a - b),
    Array.from({ length: 37 }, (_, i) => i),
  );
  for (const [name, bet] of Object.entries(R.ROULETTE_BETS))
    assert.equal(R.WHEEL.filter(p => bet.wins(p)).length, bet.covers, name);
});

test('A deck has 52 different cards', () => {
  assert.equal(new Set(R.freshDeck().map(c => c.suit + c.rank)).size, 52);
});

test('The multiplier stays between 1 and 10', () => {
  for (const roll of [0, 0.5, 0.9, 0.999999]) {
    const at = R.crashPointFrom(roll);
    assert.ok(at >= 1 && at <= 10, `${roll} gave ${at}`);
  }
});
