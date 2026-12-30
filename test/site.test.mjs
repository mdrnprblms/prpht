// The pages hold together: everything they point at exists, and every script can be read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { build } from 'esbuild';
import { listening } from './browser.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(root, f), 'utf8');
const PAGES = [
  'index.html',
  'privacy/index.html',
  'investors/index.html',
  '404.html',
  'app/index.html',
  'join/index.html',
  ...readdirSync(join(root, 'beta'))
    .filter(f => f.endsWith('.html'))
    .map(f => `beta/${f}`),
];
const outside = path => /^(https?:|mailto:|sms:|data:|#|\/\/)/.test(path) || !path;

function missing(file, paths) {
  return paths
    .map(p => p.replace(/[?#].*/, ''))
    .filter(p => !outside(p))
    .filter(p => !existsSync(join(root, p.startsWith('/') ? '' : dirname(file), p)));
}

for (const page of PAGES)
  test(`${page} points only at files that exist`, () => {
    const paths = [...read(page).matchAll(/\s(?:src|href)="([^"$]*)"/g)].map(m => m[1]);
    assert.deepEqual(missing(page, paths), []);
  });

for (const page of PAGES)
  test(`${page} runs only the site's own scripts, from files`, () => {
    const html = read(page);
    const policy = html.match(/<meta http-equiv="Content-Security-Policy" content="([^"]+)">/)?.[1] ?? '';
    // the policy covers only what comes after it
    assert.ok(
      policy && html.indexOf('Content-Security-Policy') < html.search(/<(script|style|link)\b/),
      'has a policy, first',
    );
    assert.match(policy, /^default-src 'self';/);
    assert.match(policy, /object-src 'none'; base-uri 'none'; form-action 'self'$/);
    // the beta also runs Cloudflare's check that a person is signing in
    const scripts = policy.match(/script-src ([^;]+)/)?.[1];
    assert.equal(scripts, page === 'beta/index.html' ? "'self' https://challenges.cloudflare.com" : undefined);
    assert.doesNotMatch(policy, /unsafe-eval/);
    assert.doesNotMatch(
      html,
      /<script(?![^>]*\ssrc=)[^>]*>|\son[a-z]+="|javascript:/,
      'the policy would block this script',
    );
  });

test('the stylesheet points only at files that exist', () => {
  const paths = [...read('app/style.css').matchAll(/url\(["']?([^"')]+)["']?\)/g)].map(m => m[1]);
  assert.deepEqual(missing('app/style.css', paths), []);
});

test('the home screen icons exist', () => {
  const icons = JSON.parse(read('beta/manifest.webmanifest')).icons.map(i => i.src);
  assert.ok(icons.length);
  assert.deepEqual(missing('beta/manifest.webmanifest', icons), []);
});

test('the sport icons and demo photos exist', () => {
  const list = (file, name) => read(file).match(new RegExp(`const ${name} = \\{([^}]*)\\}`))[1];
  const values = s => [...s.matchAll(/:\s*'([^']+)'/g)].map(m => m[1]);
  const files = [
    ...values(list('src/helpers.js', 'SPORT_ASSET')).map(s => `icon-${s}.svg`),
    ...values(list('src/demo-groups.js', 'DEMO_PHOTOS')).map(s => `dp-${s}.jpg`),
  ];
  assert.ok(files.length > 6);
  assert.deepEqual(
    files.filter(f => !existsSync(join(root, f))),
    [],
  );
});

const ENTRIES = ['beta', 'admin', 'demo', 'login']; // the ones that start a page
const SOURCES = readdirSync(join(root, 'src'))
  .filter(f => f.endsWith('.js'))
  .map(f => f.slice(0, -3));
/* Every file that ends up in what a page loads. */
async function reached(...entries) {
  const { metafile } = await build({
    absWorkingDir: root,
    entryPoints: entries.map(e => `src/${e}.js`),
    bundle: true,
    write: false,
    metafile: true,
    outdir: 'app',
    logLevel: 'error',
  });
  return Object.keys(metafile.inputs).map(f => f.slice('src/'.length, -3));
}

test('every file in src/ is used by a page', async () => {
  const used = await reached(...ENTRIES);
  assert.deepEqual(
    SOURCES.filter(f => !used.includes(f)),
    [],
  );
});

test('no file imports one that starts a page', () => {
  const starts = new RegExp(`from './(${ENTRIES.join('|')})\\.js'`);
  assert.deepEqual(
    SOURCES.filter(f => starts.test(read(`src/${f}.js`))),
    [],
  );
});

test('the beta loads nothing made for the demo', async () => {
  assert.deepEqual(
    (await reached('beta', 'admin')).filter(f => /^(data|demo.*)$/.test(f)),
    [],
  );
});

test('importing a file starts nothing: only the files that start a page do that', async () => {
  // these two are needed before sign-in, and the demo's parts are only ever loaded by the demo
  const early = ['install', 'saved'];
  for (const f of early) await import(`../src/${f}.js`);
  listening.length = 0;
  for (const f of SOURCES.filter(f => !ENTRIES.includes(f) && !early.includes(f) && !f.startsWith('demo-')))
    await import(`../src/${f}.js`);
  assert.deepEqual(listening, []);
});
