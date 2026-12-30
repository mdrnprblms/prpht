import js from '@eslint/js';
import globals from 'globals';

const rules = {
  'no-template-curly-in-string': 'error',
  'no-unused-vars': ['error', { args: 'none', caughtErrors: 'none' }],
  'no-empty': ['error', { allowEmptyCatch: true }],
};
export default [
  { ignores: ['node_modules/', 'app/*.js', 'src/data.js'] }, // app/*.js is built from src/
  js.configs.recommended,
  { files: ['src/*.js'], languageOptions: { globals: { ...globals.browser, DEMO_VERSION: 'readonly' } }, rules },
  {
    files: ['beta/*.js', 'join/*.js', 'site/*.js'],
    languageOptions: { sourceType: 'script', globals: { ...globals.browser, ...globals.serviceworker } },
    rules,
  },
  { files: ['*.js', 'tools/*.mjs'], languageOptions: { globals: globals.node } },
  { files: ['test/*.mjs'], languageOptions: { globals: { ...globals.node, ...globals.browser } } },
];
