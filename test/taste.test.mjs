// The order of the For You feed.
import './browser.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
const { inOrder, readTaste, tasteOf, theirSide } = await import('../src/taste.js');
const { API } = await import('../src/api.js');

const now = Date.UTC(2027, 0, 10),
  day = n => new Date(now + n * 864e5).toISOString();
const row = (id, home, away, league, sport, when) => ({
  id,
  title: null,
  home,
  away,
  commence_time: day(when),
  sports: { title: league, sport },
});
const past = [
  row('p1', 'Arsenal', 'Leeds', 'Premier League', 'Football', -2),
  row('p2', 'Celtics', 'Lakers', 'NBA', 'Basketball', -2),
];
const bet = (r, selection, more = {}) => ({
  created_at: day(-3),
  legs: [{ selection, match: `${r.home} v ${r.away}`, starts: r.commence_time }],
  ...more,
});
const card = (id, a, b, league, sport, when, who = []) => ({
  id,
  sport,
  league,
  starts: day(when),
  picks: [{ name: a }, { name: 'Draw' }, { name: b }],
  who,
});
const feed = [
  card('snooker', 'Trump', 'Selby', 'Masters', 'Snooker', 0.1),
  card('friend', 'Bath', 'Sale', 'Premiership', 'Rugby', 1, ['Dee']),
  card('hoops', 'Heat', 'Bulls', 'NBA', 'Basketball', 1),
  card('leeds', 'Leeds', 'Hull', 'Premier League', 'Football', 2),
  card('arsenal', 'Spurs', 'Arsenal', 'Premier League', 'Football', 5),
  card('wolves', 'Wolves', 'Everton', 'Premier League', 'Football', 3),
];
const ids = list => list.map(f => f.id);

test('with no history: friends first, then the soonest', () => {
  assert.deepEqual(ids(inOrder(feed, new Map(), now)), ['friend', 'snooker', 'hoops', 'leeds', 'wolves', 'arsenal']);
});
test('a team someone backs leads, then its league, and the fifth card is something different', () => {
  const out = ids(inOrder(feed, tasteOf([bet(past[0], 'Arsenal')], [], past, now), now));
  assert.equal(out[0], 'arsenal');
  assert.ok(out.indexOf('leeds') < out.indexOf('wolves'));
  assert.equal(out[4], 'snooker');
  assert.deepEqual([...out].sort(), ids(feed).sort());
});
test('the card leads with the side they back', () => {
  const taste = tasteOf([bet(past[0], 'Arsenal')], [], past, now);
  assert.equal(theirSide(feed[4], taste), 'Arsenal');
  assert.equal(theirSide(feed[0], taste), undefined);
});
test('a like counts, less than a bet, and old ones fade', () => {
  const like = [{ key: 'p2', event: 'p2', selection: 'Celtics' }];
  const both = tasteOf([bet(past[0], 'Arsenal')], like, past, now);
  assert.ok(both.get('l:NBA') > 0 && both.get('l:NBA') < both.get('l:Premier League'));
  const old = tasteOf([bet(past[0], 'Arsenal', { created_at: day(-90) })], [], past, now);
  assert.ok(old.get('l:Premier League') < both.get('l:Premier League') / 4);
});
test('the stake and the result change nothing', () => {
  const small = tasteOf([bet(past[0], 'Arsenal', { stake: 5, status: 'lost', payout: 0 })], [], past, now);
  const large = tasteOf([bet(past[0], 'Arsenal', { stake: 100, status: 'won', payout: 900 })], [], past, now);
  assert.deepEqual(small, large);
});
test('a long shot counts as one bet, not one a leg', () => {
  const legs = past.flatMap(r => bet(r, 'Draw').legs);
  const t = tasteOf([{ created_at: day(0), legs }], [], past, now);
  assert.equal(t.get('s:Football') + t.get('s:Basketball'), 3);
});
test('it asks only for the events behind the bets, and copes with none', async () => {
  const asked = [];
  API.get = async path => (asked.push(decodeURIComponent(path)), past);
  assert.equal((await readTaste([])).size, 0);
  assert.equal(asked.length, 0);
  assert.ok((await readTaste([bet(past[0], 'Arsenal')])).has('t:Football:Arsenal'));
  assert.ok(asked[0].endsWith(`commence_time=in.("${past[0].commence_time}")`));
});
