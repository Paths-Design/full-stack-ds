import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readFileSync,
  writeFileSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  linkSync,
  symlinkSync,
  readdirSync,
} from 'node:fs';
import { join, dirname } from 'node:path';
import { tmpdir } from 'node:os';
import { root, discover, readSource } from '../../declarative-app/routes.mjs';
import { compile } from '../../declarative-app/validate.mjs';
import { pageSession, editablePages } from './page-host.mjs';

function fixture(t) {
  const dir = mkdtempSync(join(tmpdir(), 'page-source-'));
  t.after(() => rmSync(dir, { recursive: true }));
  const target = join(dir, 'pages/route.json');
  for (const name of [
    'app.json',
    'resources.json',
    ...Object.keys(discover().files).map((f) => 'pages/' + f),
  ]) {
    mkdirSync(dirname(join(dir, name)), { recursive: true });
    copyFileSync(join(root, name), join(dir, name));
  }
  const read = () => readFileSync(target, 'utf8');
  return { dir, target, read };
}
function open(folder, file = 'route.json', guard) {
  const send = pageSession(folder, file, guard);
  const read = () => send({ kind: 'read' });
  const run = (kind, props = {}) => send({ kind, serial: read().serial, ...props });
  const patch = (layer, key, value) => run('patch', { id: layer.id, key, value });
  const apply = () => run('apply', { review: run('review').review.id });
  return { run, read, patch, apply, layers: read().layers };
}
test('only published Vue templates are selectable', (t) => {
  const { dir } = fixture(t);
  const names = editablePages(dir);
  assert.deepEqual(names, ['hikes/[id].json', 'index.json', 'pack.json', 'review.json', 'route.json']);
  for (const file of names) assert(open(dir, file).layers.length > 1);
  const other = Object.keys(discover(dir).files).filter((f) => !names.includes(f));
  assert(other.length);
  for (const file of other) assert.throws(() => open(dir, file), /Server-only/);
  for (const file of ['../app.json', '/route.json', 'constructor', 'toString'])
    assert.throws(() => open(dir, file), /discovered/);
});
test('a reviewed field edit preserves line endings, escaped literals, field names, destinations and all other bytes', (t) => {
  const { dir, target, read } = fixture(t);
  const text = read().replaceAll('\n', '\r\n').replace('"Back"', '"B\\u0061ck"');
  writeFileSync(target, text);
  const { run, patch, apply, layers } = open(dir);
  const back = layers.find((l) => l.goto === 'home');
  const label = layers.find((l) => l.ref === 'fsds.Field' && l.name === 'route');
  const input = layers.find((l) => l.ref === 'fsds.Input' && l.name === 'route');
  patch(back, 'children', 'previous');
  assert.equal(patch(back, 'children', 'Back').dirty, false);
  const newLabel = 'Find "our" trail 🥾';
  patch(label, 'label', newLabel);
  patch(input, 'placeholder', 'Choose a destination');
  assert.equal(run('review').review.edits.length, 2);
  assert.equal(read(), text);
  assert.equal(apply().dirty, false);
  assert.equal(
    read(),
    text
      .replace('"Trail or destination"', JSON.stringify(newLabel))
      .replace('"e.g. Heather Lake"', '"Choose a destination"'),
  );
  assert(!readdirSync(dirname(target)).some((f) => f.startsWith('.designer')));
  assert.equal(open(dir).layers.find((l) => l.id === label.id).label, newLabel);
});
test('no hidden operation or stale approval can rewrite behavior or replay a save', (t) => {
  const { dir, read } = fixture(t);
  const original = read(),
    { layers, run, patch, apply } = open(dir);
  const back = layers.find((l) => l.goto === 'home');
  for (const key of ['goto', 'set', 'action', 'name', 'href', 'disabled', '__proto__', 'path'])
    assert.throws(() => patch(back, key, 'test'), /Read-only/);
  assert.throws(() => patch(back, 'variant', 'not-a-variant'), /Unsupported/);
  assert.throws(() => patch(back, 'children', ' '), /Enter/);
  assert.throws(() => run('replace', { text: '{}' }), /Unsupported/);
  assert.throws(() => run('apply'), /Review/);
  patch(back, 'children', 'Home');
  const { review, serial } = run('review');
  assert.deepEqual(review.edits, [{ path: back.id + '/props/children', before: 'Back', after: 'Home' }]);
  assert.equal(run('undo').dirty, false);
  assert.throws(() => run('apply', { review: review.id, serial }), /Stale/);
  assert.equal(run('redo').dirty, true);
  assert.throws(() => run('apply', { review: review.id }), /Review/);
  assert.equal(run('discard').dirty, false);
  assert.equal(read(), original);
  patch(back, 'children', 'Start over');
  assert.equal(apply().undo, false);
  assert.equal(read(), original.replace('"Back"', '"Start over"'));
  assert.throws(() => run('apply', { review: review.id }), /Review/);
});
test('a single authored repeat or detail edit retains raw bindings across records and empty datasets', (t) => {
  const { dir } = fixture(t);
  for (const file of ['index.json', 'hikes/[id].json']) {
    const { layers, patch, apply } = open(dir, file);
    const title = layers.find((l) => l.label === '{{name}}');
    assert(title);
    assert.equal(title.repeat, file === 'index.json');
    for (const value of ['Fern Hollow', '{{id}}', '{{name}} {{name}}', '{{name}} {{other}}'])
      assert.throws(() => patch(title, 'children', value), /bindings/);
    const next = 'Trail · {{name}}';
    patch(title, 'children', next);
    apply();
    assert.equal(open(dir, file).layers.find((l) => l.id === title.id).label, next);
    const source = readSource(dir);
    const compiled = compile(source);
    for (const { name } of source.items) assert(JSON.stringify(compiled.pages).includes('Trail · ' + name));
  }
  const app = join(dir, 'app.json');
  writeFileSync(app, JSON.stringify({ ...discover(dir).app, items: [] }));
  const home = open(dir, 'index.json');
  const empty = home.layers.find((l) => l.empty && l.ref === 'fsds.Text');
  home.patch(empty, 'children', 'Nothing to explore yet');
  home.apply();
  assert(JSON.stringify(compile(readSource(dir)).pages).includes('Nothing to explore yet'));
  assert(open(dir, 'hikes/[id].json').layers.some((l) => l.label === 'Trail · {{name}}'));
});
test('rejects external changes after review, including dependency drift and a second writer', (t) => {
  for (const file of [
    'app.json',
    'resources.json',
    'pages/route.json',
    'pages/pack.json',
    'pages/hikes/[id].json',
  ]) {
    const { dir, read } = fixture(t);
    const { layers, run, patch } = open(dir);
    patch(
      layers.find((l) => l.goto === 'home'),
      'children',
      'Home',
    );
    const { id } = run('review').review;
    writeFileSync(join(dir, file), '\n', { flag: 'a' });
    const external = read();
    assert.throws(() => run('apply', { review: id }), /changed on disk/);
    assert.equal(read(), external);
    assert.equal(run('read').dirty, true);
  }
  const { dir, read } = fixture(t);
  const first = open(dir),
    second = open(dir);
  for (const s of [first, second])
    s.patch(
      s.layers.find((l) => l.goto === 'home'),
      'children',
      s === first ? 'One' : 'Two',
    );
  first.apply();
  assert.throws(() => second.apply(), /changed on disk/);
  assert(read().includes('"One"'));
});
test('guards are rechecked during replacement and ambiguous or linked sources are refused', (t) => {
  const { dir, read, target } = fixture(t);
  const original = read();
  const { layers, patch, run } = open(dir, 'route.json', () => {
    if (readdirSync(dirname(target)).some((f) => f.startsWith('.designer'))) throw Error('Dirty buffer');
  });
  patch(
    layers.find((l) => l.goto === 'home'),
    'children',
    'Home',
  );
  const { id } = run('review').review;
  assert.throws(() => run('apply', { review: id }), /Dirty buffer/);
  assert.equal(read(), original);
  assert(!readdirSync(dirname(target)).some((f) => f.startsWith('.designer')));
  writeFileSync(target, original.replace('"name": "route"', '"name": "other", "name": "route"'));
  assert.throws(() => open(dir), /Duplicate JSON property/);
  writeFileSync(target, original);
  linkSync(target, join(dir, 'alias'));
  assert.throws(() => open(dir), /unlinked/);
  const other = fixture(t);
  symlinkSync(target, join(other.dir, 'pages', 'other.json'));
  assert.throws(() => open(other.dir), /Linked page/);
});
