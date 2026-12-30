import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const read = f => readFileSync(new URL('../src/' + f, import.meta.url), 'utf8');

/* The app is not live until refresh() finishes, and a call that is in neither list waits until it is.
   One such call inside refresh() therefore waits on itself, and nothing can be saved again. */
test('nothing the catch-up asks for waits for the catch-up', () => {
  const saved = read('saved.js');
  const names = list => [
    ...saved.match(new RegExp(`const ${list} = new Set\\(\\[([^\\]]*)\\]`))[1].matchAll(/'(\w+)'/g),
  ];
  const allowed = new Set([...names('READS'), ...names('FREE')].map(m => m[1]));
  const app = read('beta.js');
  const body = app.slice(app.indexOf('async function refresh()'), app.indexOf('S.balance = me.balance'));
  const asked = [...body.matchAll(/rpc\('(\w+)'/g)].map(m => m[1]);
  assert.ok(asked.includes('my_account'));
  for (const fn of [...asked, 'claim_allowance']) assert.ok(allowed.has(fn), `${fn} would wait on itself`);
});
