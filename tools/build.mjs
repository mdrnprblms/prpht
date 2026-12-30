// Makes what the pages load, from src/:  npm run build     (--check only reports what is out of date)
//   1. joins the files each page needs into one, in app/. Those are published as they are, so commit them too.
//   2. sets every ?v= in the pages from the contents of the file it points at, so a changed file is always fetched afresh.
// If a merge conflicts in app/*.js or on a ?v=, keep either side and run it again.
//   npm run dev  serves the site on this computer, with the scripts built afresh on every reload.
import { createHash } from 'node:crypto';
import { existsSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as esbuild from 'esbuild';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const read = f => readFileSync(join(root, f), 'utf8').replace(/\r\n/g, '\n'); // line endings differ between computers
const TEXT = /\.(js|css|html|webmanifest|svg)$/;
const made = new Map(); // what this run would write, by file
const text = f => made.get(f) ?? read(f);
const digest = f =>
  createHash('sha256')
    .update(TEXT.test(f) ? text(f) : readFileSync(join(root, f)))
    .digest('hex')
    .slice(0, 8);

const options = {
  absWorkingDir: root,
  bundle: true,
  format: 'iife',
  target: ['es2022', 'safari15'],
  charset: 'utf8',
  legalComments: 'none',
};

if (process.argv.includes('--serve')) {
  const site = await esbuild.context({
    ...options,
    entryPoints: ['src/beta.js', 'src/admin.js', 'src/demo.js', 'src/login.js'],
    outdir: 'app',
    sourcemap: 'inline',
    define: { DEMO_VERSION: '"dev"' },
  });
  const { port } = await site.serve({ servedir: root, host: '127.0.0.1' });
  console.log(`http://localhost:${port}/app/  and  http://localhost:${port}/beta/`);
} else {
  /* One file for each page: the beta, its admin page, the demo, and the demo's password screen, which loads the demo. */
  async function bundle(name, define) {
    const { outputFiles } = await esbuild.build({
      ...options,
      entryPoints: [`src/${name}.js`],
      minify: true,
      write: false,
      define,
    });
    made.set(`app/${name}.js`, `/* Built from src/ by npm run build. Change it there. */\n${outputFiles[0].text}`);
  }
  await Promise.all(['beta', 'admin', 'demo'].map(name => bundle(name)));
  await bundle('login', { DEMO_VERSION: JSON.stringify(digest('app/demo.js')) });

  for (const file of [
    'index.html',
    'privacy/index.html',
    'investors/index.html',
    'beta/manifest.webmanifest', // before the pages that point at it
    'beta/index.html',
    'beta/admin.html',
    'beta/terms.html',
    'beta/privacy.html',
    'app/index.html',
    'join/index.html',
  ])
    made.set(
      file,
      text(file).replace(/(["'])([^"'?]+)\?v=\w+\1/g, (whole, quote, path) => {
        const target = normalize(join(dirname(file), path)).replace(/\\/g, '/');
        if (!made.has(target) && !existsSync(join(root, target)))
          throw new Error(`${file} points at ${path}, which does not exist`);
        return `${quote}${path}?v=${digest(target)}${quote}`;
      }),
    );

  const check = process.argv.includes('--check');
  const stale = [...made].filter(([file, now]) => !existsSync(join(root, file)) || read(file) !== now);
  if (!check) for (const [file, now] of stale) writeFileSync(join(root, file), now);
  if (!stale.length) console.log('The built files are up to date.');
  else if (!check) console.log('Updated ' + stale.map(([file]) => file).join(', '));
  else {
    console.error('Out of date: ' + stale.map(([file]) => file).join(', ') + '\nRun: npm run build');
    process.exit(1);
  }
}
