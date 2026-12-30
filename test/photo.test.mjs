// Opening a chosen photo: the second way in when a phone refuses the first, and the same photo chosen twice.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../app/helpers.js', import.meta.url), 'utf8');
const part = source.slice(source.indexOf('const UNREADABLE'), source.indexOf('async function squarePhoto'));
function load(quick, shows) {
  const freed = [];
  class Image {
    set src(url) {
      if (shows) Object.assign(this, { width: 40, height: 30 });
      queueMicrotask(() => (shows ? this.onload() : this.onerror(new Error('no'))));
    }
  }
  const URL = { createObjectURL: () => 'blob:1', revokeObjectURL: u => freed.push(u) };
  const box = { createImageBitmap: quick, Image, URL };
  vm.runInNewContext(part + ';globalThis.T = { openPhoto, takeFile }', box);
  return { ...box.T, freed };
}
const refuse = async () => {
  throw new Error('Cannot decode the data');
};

test('the quick way is used when it works', async () => {
  const { openPhoto, freed } = load(async () => 'bitmap', true);
  assert.equal(await openPhoto({}), 'bitmap');
  assert.equal(freed.length, 0);
});
test('a photo the quick way refuses is opened as a picture', async () => {
  const { openPhoto, freed } = load(refuse, true);
  assert.equal((await openPhoto({})).width, 40);
  assert.deepEqual(freed, ['blob:1']);
});
test('a file that is not a photo says so plainly', async () => {
  const { openPhoto, freed } = load(refuse, false);
  await assert.rejects(openPhoto({}), /^Error: That photo could not be read/);
  assert.deepEqual(freed, ['blob:1']);
});
test('the picker is emptied, so the same photo can be chosen again', () => {
  const input = { files: ['a'], value: 'C:\\fakepath\\a.jpg' };
  assert.equal(load(refuse, true).takeFile(input), 'a');
  assert.equal(input.value, '');
});
