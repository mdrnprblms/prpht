// The pages hold together: everything they point at exists, and every script can be read.
import test from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import vm from 'node:vm';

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
    ...values(list('app/helpers.js', 'SPORT_ASSET')).map(s => `icon-${s}.svg`),
    ...values(list('app/demo-groups.js', 'DEMO_PHOTOS')).map(s => `dp-${s}.jpg`),
  ];
  assert.ok(files.length > 6);
  assert.deepEqual(
    files.filter(f => !existsSync(join(root, f))),
    [],
  );
});

test('scripts loaded after sign-in exist', () => {
  for (const file of ['app/beta.js', 'app/login.js']) {
    const names = [
      ...read(file)
        .match(/\[\s*'(?:data|rules)',[^\]]*\]/)[0]
        .matchAll(/'([\w-]+)'/g),
    ].map(m => m[1]);
    assert.ok(names.length > 3);
    assert.deepEqual(
      names.filter(n => !existsSync(join(root, 'app', n + '.js'))),
      [],
      file,
    );
  }
});

test('every script can be read', () => {
  for (const f of [...readdirSync(join(root, 'app')).map(f => `app/${f}`), 'beta/sw.js', 'join/join.js'].filter(f =>
    f.endsWith('.js'),
  ))
    assert.doesNotThrow(() => new vm.Script(read(f), { filename: f }), f);
});

test('every script in app/ is loaded by something', () => {
  const lists = read('app/beta.js') + read('app/login.js'); // each names the files it loads, without the .js
  const pages = PAGES.map(read).join('');
  const lost = readdirSync(join(root, 'app'))
    .filter(f => f.endsWith('.js'))
    .filter(f => !lists.includes(`'${f.slice(0, -3)}'`) && !pages.includes(`${f}?`) && !pages.includes(`${f}"`));
  assert.deepEqual(lost, []);
});

test('the beta loads nothing made for the demo', () => {
  const list = read('app/beta.js').match(/\[\s*'rules',[^\]]*\]/)[0];
  assert.doesNotMatch(list, /'(data|demo[\w-]*)'/);
});
