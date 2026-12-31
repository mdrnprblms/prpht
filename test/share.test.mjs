// What a shared picture says. It is public, so it must not carry the stake or what it returns.
import './browser.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { accaWords, betWords, plainWords } = await import('../src/share.js');

const bet = { selection: 'Arsenal', match: 'Arsenal v Chelsea', league: 'Premier League', price: 1.5 };
test('a bet is worded by its market', () => {
  assert.equal(betWords(bet).title, 'Arsenal to win');
  assert.equal(betWords({ ...bet, selection: 'Draw' }).title, 'It ends in a draw');
  assert.equal(betWords({ ...bet, market: 'Winner' }).title, 'Arsenal');
  assert.equal(betWords(bet).odds, '1/2');
});
test('the date is written out, not "Today"', () => {
  const { small } = betWords({ ...bet, starts: new Date(2027, 0, 2, 15, 0).toISOString() });
  assert.match(small, /^Premier League · Sat 2 Jan.* 15:00$/);
});
test('a long shot lists its legs and multiplies its prices', () => {
  const a = accaWords({
    title: 'Underdog uprising',
    legs: [
      { selection: 'Draw', match: 'Leeds v Hull', price: 3 },
      { selection: 'Everton', match: 'Liverpool v Everton', price: 4 },
    ],
  });
  assert.equal(a.odds, '11/1');
  assert.deepEqual(a.legs[0], ['Draw: Leeds v Hull', '2/1']);
});
test('no stake, return or invite code goes out', () => {
  const all = JSON.stringify([betWords(bet), accaWords({ title: 'Long', legs: [bet, bet] }), plainWords('Come on')]);
  assert.doesNotMatch(all, /£|return|code|stake/i);
});
