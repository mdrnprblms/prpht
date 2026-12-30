import { test } from 'node:test';
import assert from 'node:assert/strict';
import './browser.mjs';
import { API } from '../src/api.js';
import { S } from '../src/state.js';
import { likes, loadLikes, syncLikes, toggleLike } from '../src/likes.js';

let server = [],
  offline = false;
API.signedInAs = () => 'me';
API.rpc = async (fn, a) => {
  await null;
  if (offline) throw new TypeError('Failed to fetch');
  if (fn === 'my_likes') return structuredClone(server);
  if (a.p_bet.event === 'bad') throw Object.assign(new Error('that bet cannot be liked'), { status: 400 });
  server = server.filter(l => l.key !== a.p_bet.key);
  if (a.p_on) server.unshift(a.p_bet);
};
const like = event => ({ key: event, event, selection: 'x' });
const keys = list => list.map(l => l.key).join();

test('likes are kept by the server', async () => {
  // what this phone had before, newest first
  localStorage.setItem('prpht-likes:me', JSON.stringify([like('b'), like('a')]));
  loadLikes();
  assert.ok(S.liked.has('a'));
  await syncLikes();
  assert.equal(keys(server), 'b,a');

  // without a connection the heart still changes, and is sent later, even after closing the app
  offline = true;
  toggleLike(like('c'));
  toggleLike(like('a'));
  await syncLikes().catch(() => {});
  assert.equal(keys(likes()), 'c,b');
  loadLikes();
  assert.equal(keys(likes()), 'c,b');
  offline = false;
  await syncLikes();
  assert.equal(keys(server), 'c,b');

  // tapped twice quickly, and one the server refuses
  toggleLike(like('d'));
  toggleLike(like('d'));
  toggleLike(like('bad'));
  await syncLikes();
  assert.equal(keys(likes()), 'c,b');
  assert.equal(keys(server), 'c,b');

  // from another phone
  server.unshift(like('z'));
  await syncLikes();
  assert.ok(S.liked.has('z'));
});
