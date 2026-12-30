// Every button names something that exists, in the one register of taps (ACTIONS, in hooks.js).
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parse } from 'espree';

const src = join(dirname(fileURLToPath(import.meta.url)), '..', 'src');
const files = readdirSync(src).filter(f => f.endsWith('.js'));
const source = Object.fromEntries(files.map(f => [f, readFileSync(join(src, f), 'utf8')]));

function* nodes(node) {
  if (!node || typeof node !== 'object') return;
  if (node.type) yield node;
  for (const child of Object.values(node)) yield* nodes(child);
}
const names = object => object.properties.filter(p => p.key).map(p => p.key.name ?? p.key.value);
const isActions = n => n.type === 'Identifier' && n.name === 'ACTIONS';

/* What each file registers: ACTIONS.name = , Object.assign(ACTIONS, {}) and addActions('group', {} or actions). */
function registered(file) {
  const all = [...nodes(parse(source[file], { ecmaVersion: 'latest', sourceType: 'module' }))],
    out = [];
  const listed = all.find(
    n => n.type === 'VariableDeclarator' && n.id.name === 'actions' && n.init?.type === 'ObjectExpression',
  )?.init;
  // stories.js adds its own to the group's
  const lent =
    file === 'group-actions.js'
      ? [...nodes(parse(source['stories.js'], { ecmaVersion: 'latest', sourceType: 'module' }))]
      : [];
  for (const n of all) {
    if (
      n.type === 'AssignmentExpression' &&
      n.left.type === 'MemberExpression' &&
      !n.left.computed &&
      isActions(n.left.object)
    )
      out.push(n.left.property.name ?? n.left.property.value);
    if (n.type !== 'CallExpression') continue;
    if (n.callee.property?.name === 'assign' && isActions(n.arguments[0])) out.push(...names(n.arguments[1]));
    if (n.callee.name === 'addActions') {
      const [group, given] = n.arguments,
        extra = lent.filter(x => x.callee?.property?.name === 'assign' && x.arguments[0].property?.name === 'actions');
      const own = [...names(given.type === 'ObjectExpression' ? given : listed)];
      for (const x of extra) own.push(...names(x.arguments[1]));
      out.push(...own.map(name => `${group.value}.${name}`));
    }
  }
  return out;
}

const register = new Set(files.flatMap(registered));

test('every button names an action that exists', () => {
  const asked = files.flatMap(f =>
    [...source[f].matchAll(/data-act=\\?["']?([\w.]+)["'\]]/g)].map(m => ({ f, name: m[1] })),
  );
  assert.ok(asked.length > 80);
  assert.deepEqual(
    asked.filter(a => !register.has(a.name)),
    [],
  );
});

test('groups named in part by the code have actions', () => {
  const groups = files.flatMap(f => [...source[f].matchAll(/data-act="([\w]+)\.\$\{/g)].map(m => m[1]));
  assert.ok(groups.length > 4);
  for (const g of groups)
    assert.ok(
      [...register].some(name => name.startsWith(g + '.')),
      g,
    );
});

test('no button uses an attribute of its own', () => {
  const old = /data-(soc|grp|beta|fy|promo|template|copy|liar|pause|mini|quick|duel)=|data-out="(again|drop)"/;
  assert.deepEqual(
    files.filter(f => old.test(source[f])),
    [],
  );
});
