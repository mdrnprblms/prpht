// What other members can put on your screen, or into your requests.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = f => readFileSync(new URL('../app/' + f, import.meta.url), 'utf8');

test('Only a plain file in a folder reaches a storage address', async () => {
  const asked = [];
  const session = { access: 'a.e30.c', refresh: 'r', expires: Date.now() + 9e6, until: Date.now() + 9e6 };
  const box = {
    localStorage: { getItem: () => JSON.stringify(session), setItem() {}, removeItem() {} },
    fetch: async url => (
      asked.push(url),
      { ok: true, status: 200, json: async () => ({ signedURL: '/x' }), text: async () => '{"signedURL":"/x"}' }
    ),
  };
  Object.assign(box, { atob, URL, setTimeout, clearTimeout, AbortController, AbortSignal, console, window: box });
  vm.runInNewContext(source('brand.js') + source('api.js') + ';this.API = API', box);
  const uid = '11111111-2222-4333-8444-555555555555';
  for (const bad of [
    '/../../../../auth/v1/logout',
    '/../x.jpg',
    '/%2e%2e/x.jpg',
    '/a/b.jpg',
    '/a.jpg?x=1',
    '/a.jpg#x',
    '/',
  ])
    await assert.rejects(box.API.signed(uid + bad, 'avatars'), /not available/, bad);
  assert.equal(asked.length, 0, 'nothing was sent');
  await box.API.signed(uid + '/logo.png', 'avatars');
  assert.ok(asked.at(-1).endsWith('/storage/v1/object/sign/avatars/' + uid + '/logo.png'));
});

test('Opponent names are escaped wherever the games draw them', () => {
  const games = source('games.js');
  const drawn = games.slice(games.indexOf('const header ='));
  assert.match(drawn, /<small>\$\{esc\(label\)\}<\/small>/);
  assert.doesNotMatch(drawn, /\$\{(m\.label|m\.opponent|name)(\.toUpperCase\(\))?\}/);
});
