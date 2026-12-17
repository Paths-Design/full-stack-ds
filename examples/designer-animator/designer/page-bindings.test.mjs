import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { tmpdir } from 'node:os';
import { root, discover } from '../../declarative-app/routes.mjs';
import { pageSession } from './page-host.mjs';

function fixture(t, guard) {
  const dir = mkdtempSync(join(tmpdir(), 'page-bindings-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const paths = ['app.json', 'resources.json', ...Object.keys(discover().files).map((p) => 'pages/' + p)];
  for (const path of paths) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    copyFileSync(join(root, path), join(dir, path));
  }
  const disk = () => Object.fromEntries(paths.map((path) => [path, readFileSync(join(dir, path), 'utf8')]));
  const open = () => {
    const send = pageSession(dir, 'route.json', guard);
    const read = () => send({ kind: 'read' });
    const run = (kind, op = {}) => send({ kind, serial: read().serial, ...op });
    return { read, run, apply: () => run('apply', { review: run('review').review.id }) };
  };
  return { dir, disk, open };
}
const slot = 'button.design.root.shape.radius';
const linked = { kind: 'token', sourceId: 'project.layout', path: 'controlRadius', valueType: 'dimension' };
const color = { kind: 'token', sourceId: 'project.palette', path: 'accent', valueType: 'color' };

test('instance and project edits save together, reopen and preserve every unrelated byte', (t) => {
  const s = fixture(t);
  let host = s.open();
  const before = s.disk();
  const button = host.read().layers.find((l) => l.ref === 'fsds.Button');
  assert(button);
  const bind = () => host.run('binding', { id: button.id, slot, binding: linked });
  bind();
  host.run('shared', { id: button.id, sourceId: 'project.layout', path: 'controlRadius', value: 19 });
  host.run('shared', {
    id: button.id,
    sourceId: 'project.palette',
    path: 'accent',
    mode: 'night',
    value: '#123456',
  });
  assert.equal(host.read().themes.night.accent, '#123456');
  assert.equal(host.read().themes.day.accent, JSON.parse(before['app.json']).themes.day.accent);
  assert.equal(host.read().layout.controlRadius, 19);
  assert.equal(host.run('undo').themes.night.accent, JSON.parse(before['app.json']).themes.night.accent);
  assert.equal(host.run('redo').themes.night.accent, '#123456');
  const review = host.run('review').review;
  assert.equal(review.shellOriginal, before['app.json']);
  assert.equal(JSON.parse(review.shellSource).layout.controlRadius, 19);
  assert.equal(review.original, before['pages/route.json']);
  assert.equal(review.edits.length, 3);
  assert.deepEqual(s.disk(), before);
  host.run('apply', { review: review.id });
  const after = s.disk();
  assert.deepEqual(
    Object.keys(before)
      .filter((path) => before[path] !== after[path])
      .sort(),
    ['app.json', 'pages/route.json'],
  );
  assert.equal(
    after['app.json'],
    before['app.json']
      .replace('"controlRadius": 12', '"controlRadius": 19')
      .replace('"accent": "#B5DFAE"', '"accent": "#123456"'),
  );
  host = s.open();
  assert.equal(host.read().dirty, false);
  assert.deepEqual(host.read().layers.find((l) => l.id === button.id).bindings[slot], linked);
  assert.equal(host.read().layout.controlRadius, 19);
  host.run('binding', { id: button.id, slot, reset: true });
  host.apply();
  assert.equal(s.disk()['pages/route.json'], before['pages/route.json']);
  assert(!readdirSync(s.dir).some((name) => name.startsWith('.designer')));
});

test('shared-only save retains the page exactly and rejects disk or guard conflicts before writing', (t) => {
  let dirty = false;
  const s = fixture(t, () => {
    if (dirty) throw Error('Unsaved app buffer');
  });
  const host = s.open();
  const before = s.disk();
  const id = host.read().layers.find((l) => l.ref === 'fsds.Button').id;
  host.run('shared', { id, sourceId: 'project.palette', path: 'accent', mode: 'day', value: '#abcdef' });
  const review = host.run('review').review;
  dirty = true;
  assert.throws(() => host.run('apply', { review: review.id }), /Unsaved app buffer/);
  assert.deepEqual(s.disk(), before);
  dirty = false;
  host.run('apply', { review: review.id });
  assert.equal(s.disk()['pages/route.json'], before['pages/route.json']);
  const other = s.open();
  other.run('shared', { id, sourceId: 'project.layout', path: 'controlRadius', value: 21 });
  const approval = other.run('review').review;
  writeFileSync(join(s.dir, 'app.json'), s.disk()['app.json'] + '\n');
  const changed = s.disk();
  assert.throws(() => other.run('apply', { review: approval.id }), /changed on disk/);
  assert.deepEqual(s.disk(), changed);
});

test('malformed and foreign binding operations leave both draft and disk unchanged', (t) => {
  const s = fixture(t),
    host = s.open();
  const original = host.read(),
    bytes = s.disk();
  const id = original.layers.find((l) => l.ref === 'fsds.Button').id;
  for (const op of [
    { kind: 'binding', id, slot: '__proto__', binding: linked },
    { kind: 'binding', id, slot, binding: color },
    { kind: 'binding', id: 'foreign', slot, binding: linked },
    {
      kind: 'shared',
      id,
      sourceId: 'project.palette',
      path: 'accent',
      mode: 'day',
      value: 'url(https://example.com)',
    },
    { kind: 'shared', id, sourceId: 'project.layout', path: '__proto__', value: 12 },
    {
      kind: 'shared',
      id: original.layers[0].id,
      sourceId: 'project.layout',
      path: 'controlRadius',
      value: 12,
    },
  ]) {
    assert.throws(() => host.run(op.kind, op));
    assert.deepEqual(host.read(), original);
    assert.deepEqual(s.disk(), bytes);
  }
  writeFileSync(join(s.dir, '.designer-page-pending'), '{}');
  assert.throws(() => s.open(), /Interrupted page save/);
});

test('Library themes, navigation and Preview use the current page and never publish drafts', (t) => {
  const s = fixture(t);
  const host = s.open();
  const before = s.disk();
  const pages = host.read().pages;
  assert(pages.includes('index.json') && pages.includes('hikes/[id].json'));
  for (const file of ['../app.json', 'constructor', 'hikes/[parent]/trips/[id].json'])
    assert.throws(() => host.run('page', { file }), /editable page/);
  const next = host.run('page', { file: 'index.json' });
  assert.equal(next.file, 'index.json');
  const change = { sourceId: 'project.palette', mode: 'day', path: 'accent', value: '#253894' };
  assert.throws(() => host.run('shared', { ...change, path: 'constructor' }), /Unsupported/);
  assert.throws(() => host.run('shared', { ...change, value: 'url(remote)' }), /Unsupported/);
  assert.throws(() => host.run('shared', { ...change, id: 'unknown' }), /supported component/);
  const original = host.read().themes.day.accent;
  host.run('shared', change);
  assert.throws(() => host.run('page', { file: 'route.json' }), /Save or discard/);
  const preview = host.run('preview');
  assert.equal(preview.source.themes.day.accent, change.value);
  assert.equal(preview.page, preview.source.start);
  assert.equal(host.run('undo').themes.day.accent, original);
  assert.equal(host.run('redo').themes.day.accent, change.value);
  assert.deepEqual(s.disk(), before);
  host.apply();
  const after = s.disk();
  assert.deepEqual(
    Object.keys(after).filter((file) => after[file] !== before[file]),
    ['app.json'],
  );
  assert.equal(s.open().read().themes.day.accent, change.value);
  const detail = host.run('page', { file: 'hikes/[id].json' });
  assert(!detail.undo && !detail.redo && !detail.dirty);
  const dynamic = host.run('preview');
  assert(!dynamic.page.includes('{{'));
  assert(dynamic.page.includes(dynamic.source.items[0].id));
  const text = detail.layers.find(
    (l) => l.ref === 'fsds.Text' && l.fields.some((f) => f.key === 'children' && !f.value.includes('{{')),
  );
  host.run('patch', { id: text.id, key: 'children', value: 'Preview only' });
  assert(JSON.stringify(host.run('preview').source.detail).includes('Preview only'));
  assert.deepEqual(s.disk(), after);
  host.apply();
  assert.deepEqual(
    Object.keys(after).filter((file) => after[file] !== s.disk()[file]),
    ['pages/hikes/[id].json'],
  );
});
