// Opening a chosen photo: the second way in when a phone refuses the first, and the same photo chosen twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import './browser.mjs';
import { openPhoto, takeFile } from '../src/helpers.js';

function load(quick, shows) {
  const freed = [];
  globalThis.Image = class {
    set src(url) {
      if (shows) Object.assign(this, { width: 40, height: 30 });
      queueMicrotask(() => (shows ? this.onload() : this.onerror(new Error('no'))));
    }
  };
  globalThis.createImageBitmap = quick;
  URL.createObjectURL = () => 'blob:1';
  URL.revokeObjectURL = u => freed.push(u);
  return freed;
}
const refuse = async () => {
  throw new Error('Cannot decode the data');
};

test('the quick way is used when it works', async () => {
  const freed = load(async () => 'bitmap', true);
  assert.equal(await openPhoto({}), 'bitmap');
  assert.equal(freed.length, 0);
});
test('a photo the quick way refuses is opened as a picture', async () => {
  const freed = load(refuse, true);
  assert.equal((await openPhoto({})).width, 40);
  assert.deepEqual(freed, ['blob:1']);
});
test('a file that is not a photo says so plainly', async () => {
  const freed = load(refuse, false);
  await assert.rejects(openPhoto({}), /^Error: That photo could not be read/);
  assert.deepEqual(freed, ['blob:1']);
});
test('the picker is emptied, so the same photo can be chosen again', () => {
  const input = { files: ['a'], value: 'C:\\fakepath\\a.jpg' };
  assert.equal(takeFile(input), 'a');
  assert.equal(input.value, '');
});
