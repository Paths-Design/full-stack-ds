import { test } from 'node:test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { root, discover, readSource } from '../../declarative-app/routes.mjs';
import { compile } from '../../declarative-app/validate.mjs';
import { pageSession } from './page-host.mjs';

function fixture(t, file = 'route.json') {
  const dir = mkdtempSync(join(tmpdir(), 'structure-source-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const files = ['app.json', 'resources.json', ...Object.keys(discover().files).map((f) => 'pages/' + f)];
  for (const name of files) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    copyFileSync(join(root, name), join(dir, name));
  }
  const target = join(dir, 'pages', file);
  const before = Object.fromEntries(files.map((f) => [f, readFileSync(join(dir, f), 'utf8')]));
  const send = pageSession(dir, file);
  const read = () => send({ kind: 'read' });
  const run = (kind, props = {}) => send({ kind, serial: read().serial, ...props });
  const save = () => run('apply', { review: run('review').review.id });
  const disk = () => JSON.parse(readFileSync(target, 'utf8'));
  const find = (predicate) => {
    const layer = read().layers.find(predicate);
    assert(layer);
    return layer;
  };
  const unchanged = () => {
    for (const name of files.filter((f) => f !== 'pages/' + file))
      assert.equal(readFileSync(join(dir, name), 'utf8'), before[name], name);
  };
  return { dir, target, before, read, run, save, disk, find, unchanged };
}
const get = (obj, id) => id.split('/').reduce((node, key) => node[key], obj);
const rootLayer = (s) => s.find((l) => l.depth === 0);
const parentOf = (s, layer) =>
  s.find((l) => l.id === layer.id.split('/props/children/').slice(0, -1).join('/props/children/'));
function moveExpected(page, id, parent, index) {
  const path = id.split('/');
  const source = get(page, path.slice(0, -2).join('/'));
  const at = Number(path.at(-2));
  const destination = get(page, parent).props.children;
  const [node] = source.splice(at, 1);
  destination.splice(index - (source === destination && at < index ? 1 : 0), 0, node);
}

test('moves a whole Field across Stacks, preserving its control, bytes outside structure and history approval', (t) => {
  const s = fixture(t);
  // An escaped, unrelated literal must survive a structural save byte-for-byte.
  const original = readFileSync(s.target, 'utf8').replace('"description": "P', '"description": "\\u0050');
  writeFileSync(s.target, original);
  const send = pageSession(s.dir, 'route.json');
  const read = () => send({ kind: 'read' });
  const run = (kind, props = {}) => send({ kind, serial: read().serial, ...props });
  const field = read().layers.find((l) => l.ref === 'fsds.Field' && l.name === 'route');
  const back = read().layers.find((l) => l.goto === 'home');
  assert(field && back);
  const parent = back.id.split('/props/children/').slice(0, -1).join('/props/children/');
  const expected = JSON.parse(original);
  moveExpected(expected, field.id, parent, 1);
  const moved = run('move', { id: field.id, parent, index: 1 });
  const selected = moved.layers.find((l) => l.id === moved.selected);
  assert.equal(selected?.name, 'route');
  assert.equal(selected?.ref, 'fsds.Field');
  assert(moved.layers.some((l) => l.id.startsWith(selected.id + '/slots/control/') && l.name === 'route'));
  const approval = run('review').review.id;
  assert.equal(run('undo').dirty, false);
  assert.equal(run('redo').dirty, true);
  assert.throws(() => run('apply', { review: approval }));
  run('apply', { review: run('review').review.id });
  assert.deepEqual(s.disk(), expected);
  assert.equal(
    readFileSync(s.target, 'utf8').slice(0, original.indexOf('"tree"')),
    original.slice(0, original.indexOf('"tree"')),
  );
  assert.equal(read().undo, false);
  s.unchanged();
  compile(readSource(s.dir));
});

test('moves an existing bound action subtree without resolving its raw bindings into sample records', (t) => {
  const s = fixture(t, 'index.json');
  const expected = s.disk();
  const action = s.find((l) => l.action === 'filter');
  const group = parentOf(s, action);
  const dest = rootLayer(s);
  const subtree = structuredClone(get(expected, group.id));
  const index = get(expected, dest.id).props.children.length;
  moveExpected(expected, group.id, dest.id, index);
  const moved = s.run('move', { id: group.id, parent: dest.id, index });
  assert.deepEqual(get(expected, moved.selected), subtree);
  assert.equal(moved.layers.find((l) => l.action === 'filter').label, '{{facet}}: {{filter}}');
  s.save();
  assert.deepEqual(s.disk(), expected);
  s.unchanged();
  const compiled = compile(readSource(s.dir));
  assert(compiled.pages.length);
  assert.equal(JSON.stringify(s.disk()).match(/\{\{facet\}\}/g)?.length, 1);
});

test('library inserts use admitted defaults and pair Input and Switch with unique complete Fields', (t) => {
  const s = fixture(t);
  for (const component of ['Text', 'Stack', 'Button', 'Input', 'Switch', 'Divider', 'Panorama', 'Input']) {
    const parent = rootLayer(s);
    const state = s.run('insert', { component, parent: parent.id, index: 0 });
    const selected = state.layers.find((l) => l.id === state.selected);
    assert.equal(
      selected?.ref,
      component === 'Input' || component === 'Switch'
        ? 'fsds.Field'
        : component === 'Panorama'
          ? 'app.Panorama'
          : 'fsds.' + component,
    );
    if (component === 'Input' || component === 'Switch') {
      const control = state.layers.find((l) => l.id.startsWith(selected.id + '/slots/control/'));
      assert.equal(control?.ref, 'fsds.' + component);
      assert.equal(control.name, selected.name);
      assert.equal(state.layers.filter((l) => l.ref === 'fsds.Field' && l.name === selected.name).length, 1);
    }
    if (component === 'Button') assert.equal(selected.action, 'theme');
    if (component === 'Stack')
      assert(
        state.layers.some((l) => l.ref === 'fsds.Text' && l.id.startsWith(selected.id + '/props/children/')),
      );
  }
  s.save();
  s.unchanged();
  compile(readSource(s.dir));
});

test('rejects slot detachment, root moves, cycles, bad indices, unsupported inserts and crossing lexical repeat contexts', (t) => {
  const s = fixture(t, 'index.json');
  const before = s.read();
  const root = rootLayer(s);
  const repeated = s.find((l) => l.ref === 'fsds.Stack' && l.repeat);
  const detail = s.find((l) => l.goto === 'trail-{{id}}');
  const empty = s.find((l) => l.empty);
  const inner = s.find((l) => l.ref === 'fsds.Stack' && l.repeat && l.id !== repeated.id);
  for (const op of [
    { kind: 'move', id: root.id, parent: inner.id, index: 0 },
    { kind: 'move', id: inner.id, parent: inner.id, index: 0 },
    { kind: 'move', id: detail.id, parent: root.id, index: 0 },
    { kind: 'move', id: empty.id, parent: root.id, index: 0 },
    { kind: 'move', id: inner.id, parent: root.id, index: 0 },
    ...[-1, 0.5, 999999, '0'].map((index) => ({ kind: 'insert', component: 'Text', parent: root.id, index })),
    { kind: 'insert', component: 'Field', parent: root.id, index: 0 },
    { kind: 'insert', component: 'Text', parent: detail.id, index: 0 },
  ]) {
    assert.throws(() => s.run(op.kind, op), JSON.stringify(op));
    assert.deepEqual(s.read(), before);
  }
  const f = fixture(t);
  const control = f.find((l) => l.ref === 'fsds.Input' && l.name === 'route');
  assert.throws(() => f.run('move', { id: control.id, parent: rootLayer(f).id, index: 0 }));
  // An inserted Stack contains one Text, so taking that Text out would empty it.
  const inserted = f.run('insert', { component: 'Stack', parent: rootLayer(f).id, index: 0 });
  const child = inserted.layers.find((l) => l.id.startsWith(inserted.selected + '/props/children/'));
  assert(child);
  assert.throws(() => f.run('move', { id: child.id, parent: rootLayer(f).id, index: 0 }));
});

test('structural drafts reject stale serials and disk conflicts without leaking writes', (t) => {
  const s = fixture(t);
  const oldSerial = s.read().serial;
  s.run('insert', { component: 'Text', parent: rootLayer(s).id, index: 0 });
  assert.throws(() =>
    s.run('insert', { component: 'Divider', parent: rootLayer(s).id, index: 0, serial: oldSerial }),
  );
  const approval = s.run('review').review.id;
  writeFileSync(join(s.dir, 'resources.json'), '\n', { flag: 'a' });
  assert.throws(() => s.run('apply', { review: approval }), /changed on disk/);
  assert.equal(readFileSync(s.target, 'utf8'), s.before['pages/route.json']);
  assert.equal(s.read().dirty, true);
});

test('same-Stack insertion boundaries count before removal and repeat reorders retain authored templates', (t) => {
  const s = fixture(t, 'index.json');
  let expected = s.disk();
  const filter = s.find((l) => l.action === 'filter');
  const actions = parentOf(s, filter);
  const end = get(expected, actions.id).props.children.length;
  moveExpected(expected, filter.id, actions.id, end);
  let state = s.run('move', { id: filter.id, parent: actions.id, index: end });
  assert.equal(state.layers.find((l) => l.id === state.selected)?.action, 'filter');
  s.save();
  assert.deepEqual(s.disk(), expected);
  const moved = s.find((l) => l.action === 'filter');
  moveExpected(expected, moved.id, actions.id, 0);
  s.run('move', { id: moved.id, parent: actions.id, index: 0 });
  s.save();
  assert.deepEqual(s.disk(), expected);
  assert.deepEqual(expected, JSON.parse(s.before['pages/index.json']));
  const repeatedTitle = s.find((l) => l.label === '{{name}}' && l.repeat);
  const group = parentOf(s, repeatedTitle);
  moveExpected(expected, repeatedTitle.id, group.id, 0);
  state = s.run('move', { id: repeatedTitle.id, parent: group.id, index: 0 });
  assert.equal(state.layers.find((l) => l.id === state.selected)?.label, '{{name}}');
  s.save();
  assert.deepEqual(s.disk(), expected);
  s.unchanged();
  compile(readSource(s.dir));
  const app = join(s.dir, 'app.json');
  writeFileSync(app, JSON.stringify({ ...discover(s.dir).app, items: [] }));
  compile(readSource(s.dir));
  const reopened = pageSession(s.dir, 'index.json')({ kind: 'read' });
  assert(reopened.layers.some((l) => l.label === '{{name}}' && l.repeat));
  assert(reopened.layers.some((l) => l.empty));
});
