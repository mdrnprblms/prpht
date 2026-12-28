// The app's files are classic scripts that share one global scope, so what one file declares the others may use.
const { readdirSync, readFileSync } = require('node:fs');
const js = require('@eslint/js');
const globals = require('globals');

const shared = {};
for (const f of readdirSync('app').filter(f => f.endsWith('.js'))) {
  const source = readFileSync(`app/${f}`, 'utf8');
  for (const m of source.matchAll(/^(?:async )?(?:function|class|const|let|var)\s+([\w$]+(?:\s*,\s*[\w$]+)*)/gm))
    for (const name of m[1].split(',')) shared[name.trim()] = 'writable';
  for (const m of source.matchAll(/\bwindow\.([\w$]+)\s*=(?!=)/g)) shared[m[1]] = 'writable';
}

module.exports = [
  { ignores: ['node_modules/', 'app/data.js'] },
  js.configs.recommended,
  {
    files: ['app/*.js', 'beta/*.js', 'join/*.js'],
    languageOptions: {
      sourceType: 'script',
      globals: { ...globals.browser, ...globals.serviceworker, ...shared, module: 'readonly' },
    },
    rules: {
      'no-unused-vars': ['error', { vars: 'local', args: 'none', caughtErrors: 'none' }],
      'no-redeclare': 'off', // beta files deliberately replace the demo's functions
      'no-unassigned-vars': 'off', // a variable declared in one file may be set in another
      'no-empty': ['error', { allowEmptyCatch: true }],
    },
  },
  { files: ['*.js', 'tools/*.mjs', 'test/*.mjs'], languageOptions: { globals: globals.node } },
];
