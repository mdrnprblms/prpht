// Sets every ?v= from the contents of the file it points at, so a changed file is always fetched afresh and
// nobody picks numbers by hand. Run it after any change:  node tools/stamp.mjs     (--check only reports)
// If a merge conflicts on a ?v=, keep either side and run it again.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const text = f => readFileSync(join(root, f), 'utf8');
const TEXT = /\.(js|css|html|webmanifest|svg)$/;
const digest = files => {
  const h = createHash('sha256');
  // line endings differ between computers and must not count
  for (const f of files) h.update(TEXT.test(f) ? text(f).replace(/\r\n/g, '\n') : readFileSync(join(root, f)));
  return h.digest('hex').slice(0, 8);
};

const check = process.argv.includes('--check');
const stale = [];
function put(file, change) {
  const before = text(file);
  const after = change(before);
  if (after === before) return;
  stale.push(file);
  if (!check) writeFileSync(join(root, file), after);
}

// Two files load a list of others and give them all one version: a change to any of them changes it.
function lateFiles(file) {
  const list = text(file).match(/\[\s*'(?:data|rules)',[^\]]*\]/);
  if (!list) throw new Error(`${file}: the list of scripts starting with 'data' or 'rules' was not found`);
  return [...list[0].matchAll(/'([\w-]+)'/g)].map(m => `app/${m[1]}.js`);
}
for (const file of ['app/beta.js', 'app/login.js']) {
  const v = digest(lateFiles(file));
  put(file, s => s.replace(/(\.js\?v=)[\w]+(?=[`'"])/g, `$1${v}`));
}

// Then the pages, after everything they point at is settled.
for (const file of [
  'index.html',
  'privacy/index.html',
  'investors/index.html',
  'beta/manifest.webmanifest',
  'beta/index.html',
  'beta/admin.html',
  'beta/terms.html',
  'beta/privacy.html',
  'app/index.html',
  'join/index.html',
])
  put(file, s =>
    s.replace(/(["'])([^"'?]+)\?v=\w+\1/g, (whole, quote, path) => {
      const target = normalize(join(dirname(file), path)).replace(/\\/g, '/');
      if (!existsSync(join(root, target))) throw new Error(`${file} points at ${path}, which does not exist`);
      return `${quote}${path}?v=${digest([target])}${quote}`;
    }),
  );

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  if (!stale.length) console.log('Versions are up to date.');
  else if (!check) console.log('Updated ' + stale.join(', '));
  else {
    console.error('Out of date: ' + stale.join(', ') + '\nRun: node tools/stamp.mjs');
    process.exit(1);
  }
}
