import { test } from 'node:test';
import { parse } from 'vue/compiler-sfc';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { readCatalog } from './catalog-build.mjs';
import { filterLibrary, libraryRows } from './library.mjs';
import { library, dropProblem } from './structure.mjs';
import { pageSession } from './page-host.mjs';
import { root, discover, publish } from '../../declarative-app/routes.mjs';
import { starters } from '../../declarative-app/starters.mjs';
import { createRuntime } from '../../declarative-app/runtime.mjs';
import { initialize, session } from './host.mjs';

const catalog = readCatalog();
const rows = libraryRows(catalog, library);
function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'fsds-roster-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  return dir;
}
test('discovery respects canonical filenames, optional usage and identity on a fresh build', (t) => {
  const dir = fixture(t);
  const folder = join(dir, 'components', 'Example');
  mkdirSync(folder, { recursive: true });
  writeFileSync(join(folder, 'Other.contract.json'), '{}');
  assert.throws(() => readCatalog(dir), /Missing FSDS/);
  const contract = join(folder, 'Example.contract.json');
  writeFileSync(
    contract,
    JSON.stringify({ name: 'Example', category: 'structure', layer: 'compound', description: 'Tree' }),
  );
  const example = readCatalog(dir)[0];
  assert.equal(example.name, 'Example');
  assert.deepEqual(example.examples, []);
  const sample = { name: 'sample', tree: { 'fsds.Example': {} } };
  writeFileSync(join(folder, 'Example.usage.jsonl'), JSON.stringify(sample) + '\n');
  assert.deepEqual(readCatalog(dir)[0].examples[0].tree, sample.tree);
  writeFileSync(contract, '{"name":"Bad"}');
  assert.throws(() => readCatalog(dir), /Mismatched/);
});

test('each FSDS component is unique, searchable by name and category, and independent of insert recipes', () => {
  assert.deepEqual(
    rows
      .filter((r) => r.contract)
      .map((r) => r.contract.name)
      .sort(),
    catalog.map((c) => c.name).sort(),
  );
  for (const c of catalog) {
    assert.equal(filterLibrary(rows, c.name, '')[0]?.contract?.name, c.name);
    assert(filterLibrary(rows, '', c.category).some((r) => r.contract === c));
  }
  assert.equal(filterLibrary(rows, 'dialgo', '')[0].name, 'Dialog');
  assert.equal(filterLibrary(rows, 'text field', '')[0].name, 'TextField');
  assert.equal(filterLibrary(rows, 'buton', '')[0].name, 'Button');
  assert(filterLibrary(rows, 'dismissed', 'surface').some((r) => r.name === 'Dialog'));
  assert.deepEqual(
    filterLibrary(rows, '', 'insert').map((r) => r.recipe),
    library,
  );
  assert.throws(() => libraryRows(catalog, [{ contract: 'Missing' }]), /Missing/);
  assert.throws(() => libraryRows(catalog, [{ contract: 'Button' }, { contract: 'Button' }]), /duplicate/);
});

test('all contracts have a recipe but missing, forged and inherited names cannot edit either draft', (t) => {
  const send = pageSession(root, 'route.json'),
    before = send({ kind: 'read' });
  const parent = before.layers[0];
  const names = catalog.map((c) => c.name).sort();
  assert.deepEqual(Object.keys(starters).sort(), names);
  assert.deepEqual(
    rows
      .filter((r) => r.recipe?.contract)
      .map((r) => r.name)
      .sort(),
    names,
  );
  const reference = filterLibrary(libraryRows([...catalog, { name: 'FakeControl' }], library), '', 'inspect');
  assert.deepEqual(
    reference.map((item) => item.name),
    ['FakeControl'],
  );
  reference.push(
    ...['__proto__', 'constructor', 'Dialog.title', 'dialog', 'fsds.Dialog'].map((name) => ({ name })),
  );
  for (const item of reference) {
    const op = { kind: 'insert', component: item.name, index: 0, parent: parent.id, serial: before.serial };
    assert.match(dropProblem(op, undefined, parent), /Unsupported library/);
    assert.throws(() => send(op), /Unsupported library/);
  }
  assert.deepEqual(send({ kind: 'read' }), before);
  const dir = fixture(t);
  initialize(dir);
  const screen = session(dir);
  const frame = screen({
    kind: 'insert',
    type: 'frame',
    serial: screen({ kind: 'read' }).serial,
    x: 0,
    y: 0,
    width: 400,
    height: 320,
  });
  const prior = screen({ kind: 'read' });
  const disk = readFileSync(join(dir, 'design.json'));
  for (const { name } of reference)
    assert.throws(
      () =>
        screen({
          kind: 'insert',
          type: 'fsds-' + name,
          serial: frame.serial,
          x: 4,
          y: 4,
          parentId: frame.selected,
        }),
      /Unknown layer/,
    );
  assert.deepEqual(screen({ kind: 'read' }), prior);
  assert.deepEqual(readFileSync(join(dir, 'design.json')), disk);
});

test('a Vue starter is a closed reference, never a prop, event, navigation or control escape', () => {
  const input = discover();
  const children = input.files['route.json'].tree['fsds.Stack'].props.children;
  const node = { 'fsds.Dialog': { usage: 'starter' } };
  children.push(node);
  assert.throws(() => publish(input), /unsupported usage/);
  const { source } = publish(input, starters);
  const raw = JSON.stringify(source);
  assert.throws(() => createRuntime(raw), /unsupported usage/);
  const run = createRuntime(raw, starters);
  const before = run('read');
  for (const forged of [
    { 'fsds.Missing': { usage: 'starter' } },
    { 'fsds.constructor': { usage: 'starter' } },
    { 'fsds.Dialog': { usage: 'alternative' } },
    { 'fsds.Dialog': { usage: 'starter', props: { open: true, onClick: 'handler' } } },
    { 'fsds.Dialog': { usage: 'starter', goto: 'home' } },
    { 'fsds.Dialog': { usage: 'starter', slots: {} } },
    { 'fsds.Dialog': { usage: 'starter' }, 'fsds.Divider': {} },
  ]) {
    children[children.length - 1] = forged;
    assert.throws(() => publish(input, starters), /fsds\.|unsupported/);
    const next = JSON.parse(raw);
    next.pages.find((p) => p.name === 'route').tree['fsds.Stack'].props.children.push(forged);
    assert.throws(() => run('replace', JSON.stringify(next)));
    assert.equal(run('read'), before);
  }
  children.pop();
  children.find((n) => n['fsds.Field'])['fsds.Field'].slots.control = node;
  assert.throws(() => publish(input, starters), /fsds.Dialog/);
  assert.equal(run('reset').pages.length, before.pages.length);
  assert(JSON.stringify(run('sort').pages).includes('"fsds.Dialog":{"usage":"starter"}'));
});

test('page and shared library templates use FSDS controls, including conditional branches', () => {
  for (const filename of ['PageEditor.vue', 'LibraryList.vue']) {
    const source = readFileSync(new URL(filename, import.meta.url), 'utf8');
    const { descriptor, errors } = parse(source, { filename });
    assert.deepEqual(errors, []);
    const tags = new Set();
    function visit(node, parent) {
      if (node.type === 1) {
        tags.add(node.tag);
        assert(
          !['button', 'input', 'select', 'details', 'dialog', 'label'].includes(node.tag),
          filename + ' raw ' + node.tag,
        );
        if (node.tag === 'textarea') assert.equal(parent.tag, 'Label');
        assert(
          !node.props.some(
            (p) => p.name === 'data-fsds-component' || p.arg?.content === 'data-fsds-component',
          ),
        );
      }
      for (const child of node.children ?? []) visit(child, node);
    }
    visit(descriptor.template.ast);
    for (const component of ['Stack', 'Button', 'Select', 'Dialog'])
      assert(tags.has(component), filename + ' needs ' + component);
  }
});
