import { test } from 'node:test';
import assert from 'node:assert/strict';
import './browser.mjs';
import { readFileSync, readdirSync } from 'node:fs';
import { API } from '../src/api.js';

const asked = [];
let reply = () => ({});
API.rpc = async (fn, args) => {
  asked.push([fn, args?.p_want]);
  return fn === 'whats_new' ? reply(args.p_want) : null;
};
const { News, useNews } = await import('../src/news.js');
useNews();
const last = () => asked.at(-1)[1];

test('one request for everything due, saying what is already here', async () => {
  let on = 4000,
    id = 'a',
    usable = true;
  const got = [];
  News.part('inbox', { every: () => 8000, take: d => void got.push(d), after: c => void got.push(c) });
  News.part('thread', {
    every: () => on,
    id: () => (on ? id : assert.fail('only when it is wanted')),
    take: d => (usable ? void got.push(d) : false),
  });
  reply = () => ({ inbox: { hash: 'h1', data: 1 }, thread: { hash: 't1', data: 2 } });
  await News.ask();
  assert.deepEqual(last(), { inbox: { seen: null }, thread: { seen: null, id: 'a' } });
  assert.deepEqual(got.splice(0), [1, true, 2]);

  const count = asked.length;
  await News.ask();
  assert.equal(asked.length, count, 'nothing is due yet');

  // unchanged
  reply = () => ({});
  await News.ask(true);
  assert.deepEqual(last(), { inbox: { seen: 'h1' }, thread: { seen: 't1', id: 'a' } });
  assert.deepEqual(got.splice(0), [false]);

  // another chat starts afresh; a part that is not wanted is left out
  id = 'b';
  await News.ask();
  assert.deepEqual(last(), { thread: { seen: null, id: 'b' } });
  on = 0;
  await News.ask(true);
  assert.deepEqual(last(), { inbox: { seen: 'h1' } });
  on = 4000;

  // one that could not be used, or could not be read, is asked for in full again
  usable = false;
  reply = () => ({ thread: { hash: 't2', data: 3 }, inbox: { error: 'no' } });
  await News.ask(true);
  await News.ask(true);
  assert.deepEqual(last(), { inbox: { seen: 'h1' }, thread: { seen: null, id: 'b' } });
  got.length = 0;
  usable = true;

  // read directly since: what was here before no longer counts
  await API.rpc('inbox');
  reply = () => ({});
  await News.ask(true);
  assert.equal(last().inbox.seen, null);

  // something was sent while the question was on its way: the answer is out of date
  got.length = 0;
  reply = () => (API.rpc('send_message'), { inbox: { hash: 'h3', data: 9 } });
  await News.ask(true);
  assert.deepEqual(got, []);
  reply = () => ({});
  await News.ask();
  assert.ok(last().inbox, 'and it is asked again at once');
});

test('nothing else asks on a timer', () => {
  const src = new URL('../src/', import.meta.url);
  // the clock of a game, the multiplier's live curve, the reminder, the update check, the saved copy, the demo's odds
  const known = { 'background.js': 1, 'demo.js': 1, 'news.js': 1, 'quick.js': 1, 'safer.js': 1, 'saved.js': 1 };
  Object.assign(known, { 'server-games.js': 1, 'update.js': 1 });
  for (const f of readdirSync(src).filter(f => f.endsWith('.js'))) {
    const n = readFileSync(new URL(f, src), 'utf8').split('setInterval(').length - 1;
    assert.equal(n, known[f] || 0, `${f}: ask through news.js instead`);
  }
});
