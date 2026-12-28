// The shared helpers: retrying a lost reply, the wording of a failure, pence, and where the roulette ball stops.
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const read = f => readFileSync(new URL(`../app/${f}.js`, import.meta.url), 'utf8');
const box = { TypeError, setTimeout: f => f(), localStorage: { getItem: () => null }, Date, console };
vm.runInNewContext(read('api') + ';globalThis.API = API', box);
const { API } = box;
const rules = { module: { exports: {} }, crypto, TextEncoder, setTimeout };
vm.runInNewContext(read('rules') + ';globalThis.T = { WHEEL, wheelSpin, pounds, shuffle }', rules);
const { WHEEL, wheelSpin, pounds, shuffle } = rules.T;

test('a lost reply is asked for once more with the same details', async () => {
  const calls = [];
  API.rpc = async (fn, args) => {
    calls.push([fn, args]);
    if (calls.length === 1) throw new TypeError('Failed to fetch');
    return 'done';
  };
  const args = { p_key: 'k' };
  assert.equal(await API.sure('play', args), 'done');
  assert.equal(calls.length, 2);
  assert.equal(calls[1][1], args);
});

test('a refusal from the server is not asked again', async () => {
  let n = 0;
  API.rpc = async () => {
    n++;
    throw new Error('insufficient funds');
  };
  await assert.rejects(API.sure('play', {}), /insufficient/);
  assert.equal(n, 1);
});

test('what a failure says', () => {
  assert.equal(API.why(new TypeError('x')), 'No connection. Try again.');
  assert.equal(API.why(new Error('insufficient funds')), 'Not enough balance');
  assert.equal(API.why(new Error('insufficient funds'), 'No'), 'No');
  assert.equal(API.why(new Error('match is over')), 'Match is over');
});

test('the ball always stops on the pocket the server chose', () => {
  let at = { rot: 0, ball: 0 };
  for (const pocket of WHEEL) {
    const next = wheelSpin(at.rot, at.ball, pocket);
    const off = (next.ball - next.rot - (WHEEL.indexOf(pocket) * 360) / 37) % 360;
    assert.ok(Math.min(Math.abs(off), 360 - Math.abs(off)) < 1e-6, `pocket ${pocket}`);
    assert.ok(next.ball <= at.ball - 6 * 360, 'at least six turns the other way');
    at = next;
  }
});

test('pence and shuffling', () => {
  assert.equal(pounds(150), '£1.50');
  const list = [1, 2, 3, 4, 5];
  assert.deepEqual([...shuffle(list)].sort(), list);
  assert.deepEqual(list, [1, 2, 3, 4, 5], 'the original is left alone');
});
