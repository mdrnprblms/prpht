// security.txt must carry an expiry date, and is ignored by those who read it once that has passed.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

test('security.txt has a contact and has not expired', () => {
  const text = readFileSync(new URL('../.well-known/security.txt', import.meta.url), 'utf8');
  assert.match(text, /^Contact: mailto:\S+@\S+$/m);
  const left = new Date(text.match(/^Expires: (\S+)$/m)[1]) - Date.now();
  assert.ok(left > 0, 'expired: set a new date up to a year ahead');
});
