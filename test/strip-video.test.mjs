import { test } from 'node:test';
import assert from 'node:assert/strict';
import { withoutLocation } from '../src/strip-video.js';

const box = (type, ...bodies) => {
  const body = Buffer.concat(bodies.map(b => Buffer.from(b)));
  const head = Buffer.alloc(8);
  head.writeUInt32BE(body.length + 8);
  head.write(type, 4, 'latin1');
  return Buffer.concat([head, body]);
};
const video = type =>
  new Blob(
    [
      box('ftyp', 'isom'),
      box('mdat', 'picture and sound'),
      box('moov', box('mvhd', 'times'), box('udta', '+51.5074-000.1278/'), box('trak', box('meta', 'secret phone'))),
    ],
    { type },
  );

test('location and device details are blanked and nothing moves', async () => {
  for (const type of ['video/mp4', 'video/quicktime']) {
    const before = video(type);
    const after = await withoutLocation(before);
    const text = Buffer.from(await after.arrayBuffer()).toString('latin1');
    assert.equal(after.size, before.size);
    assert.equal(after.type, type);
    assert.ok(!text.includes('51.5074') && !text.includes('secret phone'));
    assert.ok(text.includes('picture and sound') && text.includes('times'));
  }
});

test('other files are left alone, and one that cannot be read is not sent', async () => {
  const webm = new Blob(['anything'], { type: 'video/webm' });
  assert.equal(await withoutLocation(webm), webm);
  await assert.rejects(withoutLocation(new Blob(['not a video at all'], { type: 'video/mp4' })));
});
