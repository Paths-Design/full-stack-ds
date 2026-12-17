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
import { root } from '../../declarative-app/routes.mjs';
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

test('reference entries cannot grant insert authority or modify either draft', (t) => {
  const send = pageSession(root, 'route.json'),
    before = send({ kind: 'read' });
  const parent = before.layers[0];
  const reference = filterLibrary(rows, '', 'inspect');
  assert(reference.some((r) => r.name === 'Dialog'));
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
  assert.throws(
    () =>
      screen({ kind: 'insert', type: 'dialog', serial: frame.serial, x: 4, y: 4, parentId: frame.selected }),
    /Unknown layer/,
  );
  assert.deepEqual(screen({ kind: 'read' }), prior);
  assert.deepEqual(readFileSync(join(dir, 'design.json')), disk);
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
