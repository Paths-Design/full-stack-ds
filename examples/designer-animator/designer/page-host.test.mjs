import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  readFileSync,
  existsSync,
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
import { root, discover, readSource, publish, locationFor, match } from '../../declarative-app/routes.mjs';
import { createRuntime } from '../../declarative-app/runtime.mjs';
import { starters } from '../../declarative-app/starters.mjs';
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

test('one flow per published template, connected by actual navigation names', (t) => {
  const { dir } = fixture(t);
  const { read, run, apply, layers } = open(dir, 'index.json');
  const { flow } = read();
  assert.equal(flow.root, 'home');
  assert.equal(flow.frames.length, editablePages(dir).length);
  const detail = flow.frames.find((f) => f.detail);
  assert.equal(detail.path, '/hikes/:id');
  assert.equal(detail.title, 'Fern Hollow');
  assert.equal(layers.find((l) => l.repeat && l.goto).goto, detail.name);
  const parent = layers[0].id;
  const id = run('insert', { component: 'Button', parent, index: 1 }).selected;
  const before = read();
  for (const destination of ['../other.json', detail.file, 'trips/[id].json']) {
    assert.throws(() => run('link', { id, destination }), /destination|record/);
    assert.deepEqual(read(), before);
  }
  run('link', { id, destination: 'review.json' });
  assert.equal(run('undo').layers.find((l) => l.id === id).action, 'theme');
  assert.equal(run('redo').layers.find((l) => l.id === id).goto, 'review');
  run('link', { id, action: 'none' });
  assert.equal(read().layers.find((l) => l.id === id).goto, undefined);
  run('undo');
  apply();
  const reopened = open(dir, 'index.json');
  assert.equal(reopened.layers.find((l) => l.id === id).goto, 'review');
  assert.equal(reopened.run('preview', { root: true }).page, 'home');
  const s = open(dir, detail.file);
  const assign = s.layers.find((l) => l.set);
  assert.throws(() => s.run('link', { id: assign.id, action: 'none' }), /assigns/);
  const linked = s.run('link', { id: assign.id, destination: 'pack.json' });
  assert.deepEqual(linked.layers.find((l) => l.id === assign.id).set, { route: '{{name}}' });
  assert.equal(s.run('preview', { root: true }).page, 'home');
});
test('record, aggregate and empty scopes stay distinct through literal and bound slot edits', (t) => {
  const { dir } = fixture(t);
  const { read, run, apply, layers } = open(dir, 'index.json');
  const row = layers.find((l) => l.repeat && l.goto);
  const title = layers.find((l) => l.label === 'Find a day hike');
  const empty = layers.find((l) => l.empty);
  assert(title.available.includes('total'));
  assert(!title.available.includes('name'));
  assert.deepEqual(empty.available, []);
  const key = 'children';
  for (const [id, value] of [
    [empty.id, '{{total}}'],
    [row.id, '{{total}}'],
    [title.id, '{{name}}'],
    [row.id, '{{name}'],
    [row.id, '{{toString}}'],
  ])
    assert.throws(() => run('variable', { id, key, value }), /unavailable|placeholders/);
  assert.equal(read().dirty, false);
  run('variable', { id: row.id, key, value: 'See {{name}}' });
  run('variable', { id: title.id, key, value: 'Explore {{total}} hikes' });
  const id = run('insert', { parent: row.parent, index: 0, component: 'Dialog' }).selected;
  const slot = 'fsds.Dialog/slots/title';
  run('property', { id, key: slot, value: 'Trip {{name}}' });
  assert(JSON.stringify(read().tree).includes('Trip {{name}}'));
  run('variable', { id, key: slot, value: 'Trip {{name}}' });
  assert.throws(() => run('property', { id, key: slot, value: 'Lost' }), /variable picker/);
  assert.throws(() => run('variable', { id, key: slot, value: '{{total}}' }), /unavailable/);
  apply();
  const source = open(dir, 'index.json').run('preview').source;
  const rendered = compile(source, {}, starters);
  const home = JSON.stringify(rendered.pages.find((p) => p.name === source.start));
  assert(home.includes('Explore ' + source.items.length + ' hikes'));
  for (const record of source.items) {
    assert(home.includes('Trip ' + record.name));
    assert(home.includes('See ' + record.name));
  }
  assert(!home.includes('{{name}}'));
  source.items[0].name = '{{area}}';
  assert(JSON.stringify(compile(source, {}, starters).pages).includes('Trip {{area}}'));
  const reset = run('property', { id, key: slot, reset: true }).layers.find((l) => l.id === id);
  assert.equal(reset.variables, undefined);
});
test('design values, ancestor locks, duplicate and removal survive a source round trip', (t) => {
  const { dir } = fixture(t);
  const { run, read, apply, layers } = open(dir);
  const root = layers[0].id;
  const id = layers.find((l) => l.ref === 'fsds.Text').id;
  const change = (id, key, value) => run('design', { id, key, value });
  change(id, 'as', 'h2');
  change(id, 'name', 'Summary');
  change(id, 'opacity', 0.65);
  change(root, 'locked', true);
  const before = read();
  for (const op of [
    { kind: 'duplicate', id },
    { kind: 'delete', id },
    { kind: 'insert', parent: root, index: 0, component: 'Text' },
    { kind: 'design', id, key: 'locked', value: false },
  ])
    assert.throws(() => run(op.kind, op), /Unlock/);
  assert.deepEqual(read(), before);
  change(root, 'locked', false);
  const clone = run('duplicate', { id }).selected;
  assert.notEqual(clone, id);
  assert.equal(read().layers.find((l) => l.id === clone).label, 'Summary');
  run('delete', { id: clone });
  apply();
  assert.deepEqual(open(dir).layers.find((l) => l.id === id).design, {
    as: 'h2',
    name: 'Summary',
    opacity: 0.65,
  });
});

test('saved sources hot reload as a unit, keep last good on errors and require a decision on conflict', (t) => {
  const { dir, target, read } = fixture(t);
  const session = open(dir);
  const original = read();
  const updated = original.replace('Where are you headed?', 'Saved in IDE');
  assert.notEqual(updated, original);
  const pristine = session.read();
  assert.deepEqual(session.run('sync'), { unchanged: true });
  for (const bad of ['{', original.replace('"goto": "home"', '"goto": "missing"')]) {
    writeFileSync(target, bad);
    assert.throws(() => session.run('sync'));
    assert.deepEqual(session.read(), pristine);
  }
  writeFileSync(target, updated);
  const fresh = session.run('sync', { preview: true });
  assert.equal(fresh.pageSource, updated);
  assert(fresh.previewSource.pages.some((page) => JSON.stringify(page).includes('Saved in IDE')));
  assert.throws(() => session.run('undo', { serial: pristine.serial }), /Stale/);
  const second = open(dir);
  session.patch(
    fresh.layers.find((l) => l.label === 'Saved in IDE'),
    'children',
    'My draft',
  );
  const id = session.run('review').review.id;
  second.run('position', { file: 'index.json', x: -44, y: 81 });
  const layout = session.run('sync');
  assert(layout.layoutOnly && layout.dirty && layout.positions['index.json'].x === -44);
  writeFileSync(target, original);
  assert.deepEqual(session.run('sync'), { conflict: true });
  assert.throws(() => session.run('reload'), /Confirm/);
  assert.throws(() => session.run('apply', { review: id }), /changed on disk/);
  assert(session.read().pageSource.includes('My draft'));
  assert.equal(read(), original);
  const reloaded = session.run('reload', { discard: true });
  assert(!reloaded.dirty && !reloaded.undo && reloaded.pageSource === original);
  assert.throws(() => session.run('apply', { review: id }), /Review/);
});
const create = { slug: 'field-guide', title: 'Field guide', label: 'Open guide' };
test('a detail template alone cannot make a static page reachable without records', (t) => {
  const { dir } = fixture(t);
  const session = open(dir, 'hikes/[id].json');
  assert.throws(() => session.run('createPage', create), /static page/);
  assert(!session.read().dirty);
});
test('a frame position persists independently of unsaved page edits and stale sessions cannot overwrite it', (t) => {
  const { dir, read } = fixture(t);
  const source = read();
  const session = open(dir),
    stale = open(dir);
  const move = { file: 'index.json', x: -122, y: 318 };
  const path = join(dir, '.designer-flow.json');
  for (const bad of [
    { x: NaN },
    { y: Infinity },
    { x: 1.3 },
    { y: -1e12 },
    { file: '../app.json' },
    { file: 'trips/[id].json' },
  ])
    assert.throws(() => session.run('position', { ...move, ...bad }), /valid frame/);
  assert(!readdirSync(dir).includes('.designer-flow.json'));
  const heading = session.layers.find((l) => l.ref === 'fsds.Text');
  session.patch(heading, 'children', 'Still drafting');
  assert(session.run('position', move).dirty);
  const point = { x: -122, y: 318 };
  const expected = { 'index.json': point };
  assert.deepEqual(JSON.parse(readFileSync(path, 'utf8')), { version: 1, positions: expected });
  assert.equal(read(), source);
  assert.throws(() => stale.run('position', { ...move, x: 456 }), /Board changed/);
  assert.deepEqual(open(dir, 'pack.json').read().positions, expected);
  session.run('discard');
  assert.deepEqual(session.read().positions, expected);
  assert.equal(session.run('arrange').dirty, false);
  assert.deepEqual(open(dir).read().positions, {});
});
test('a malformed or linked board cannot overwrite files or block source reads', (t) => {
  const { dir, target, read } = fixture(t);
  const source = read();
  const path = join(dir, '.designer-flow.json');
  for (const setup of [
    () => symlinkSync(target, path),
    () => writeFileSync(path, '{"version":2,"positions":{}}'),
  ]) {
    setup();
    const session = open(dir);
    assert.match(session.read().boardError, /Check the file/);
    assert.throws(() => session.run('position', { file: 'pack.json', x: 12, y: 4 }), /Check the file/);
    assert.equal(read(), source);
    rmSync(path);
  }
});
test('stage page and incoming button together, preview both, undo, discard and publish only reviewed bytes', (t) => {
  const { dir, read } = fixture(t);
  const original = read();
  const session = open(dir);
  const file = create.slug + '.json';
  const staged = session.run('createPage', create);
  assert.equal(staged.newFile, file);
  assert.equal(staged.layers.at(-1).goto, create.slug);
  assert.equal(staged.layers.at(-1).label, create.label);
  assert(
    staged.flow.frames.some((f) => f.file === file && f.title === create.title && f.path === '/field-guide'),
  );
  assert.equal(
    session.run('preview').source.pages.find((p) => p.name === create.slug).description,
    create.title,
  );
  assert(!editablePages(dir).includes(file));
  assert.throws(() => session.run('link', { id: staged.selected, action: 'none' }), /unreachable/);
  assert.equal(session.run('undo').dirty, false);
  assert(!session.read().pages.includes(file));
  assert.equal(session.run('redo').newFile, file);
  session.run('position', { file, x: -1, y: 82 });
  assert(!session.run('discard').pages.includes(file));
  assert(!readdirSync(dir).includes('.designer-flow.json'));
  assert.equal(read(), original);
  session.run('createPage', create);
  const review = session.run('review').review;
  session.run('position', { file, x: 42, y: -7 });
  assert.throws(() => session.run('apply', { review: review.id }), /Review/);
  const saved = session.apply();
  assert(!saved.dirty && !saved.newFile);
  assert.equal(read(), review.source);
  const object = JSON.parse(read());
  const incoming = object.tree['fsds.Stack'].props.children.pop();
  assert.deepEqual(incoming, {
    'fsds.Button': { props: { variant: 'secondary', children: create.label }, goto: create.slug },
  });
  assert.deepEqual(object, JSON.parse(original));
  assert.equal(readFileSync(join(dir, 'pages', file), 'utf8'), review.creation.source);
  const reopened = open(dir, file);
  assert.deepEqual(reopened.read().positions[file], { x: 42, y: -7 });
  assert.equal(reopened.layers.at(-1).goto, 'route');
  assert.equal(reopened.run('preview').page, create.slug);
});
test('creation rejects invalid or conflicting routes, locked origins and competing files without publishing a partial graph', (t) => {
  const { dir, read } = fixture(t);
  const original = read();
  const { run, layers } = open(dir);
  for (const slug of [
    '../x',
    'a/b',
    'a\\b',
    'home',
    'pack',
    'route',
    'index',
    'Route',
    '[id]',
    'trail-abc',
    'a.json',
    '',
    'a'.repeat(65),
  ])
    assert.throws(
      () => run('createPage', { ...create, slug }),
      /Use a lowercase|already exists|Reserved name/,
    );
  for (const invalid of [{ label: ' ' }, { title: '{{name}}' }, { title: 3 }])
    assert.throws(() => run('createPage', { ...create, ...invalid }), /Enter a title/);
  run('design', { id: layers[0].id, key: 'locked', value: true });
  assert.throws(() => run('createPage', create), /Unlock/);
  run('undo');
  run('createPage', create);
  const { review } = run('review');
  const path = join(dir, 'pages', review.creation.file);
  writeFileSync(path, '{}');
  assert.throws(() => run('apply', { review: review.id }), /changed on disk/);
  assert.equal(readFileSync(path, 'utf8'), '{}');
  assert.equal(read(), original);
});

function detailEdit(session) {
  const source = session.read().flow.frames.find((frame) => frame.file === 'index.json');
  return {
    slug: 'notes',
    folders: ['guides'],
    title: 'Field notes',
    label: 'Notes',
    binding: { resource: 'hikes', repeat: source.repeats[0], heading: 'name', body: 'description' },
  };
}

test('nested static and collection pages publish only on review and survive a new session and new records', (t) => {
  const { dir } = fixture(t);
  const entry = open(dir, 'index.json');
  const path = join(dir, 'pages/guides');
  const op = detailEdit(entry);
  const page = 'guides/notes/[id].json';
  const original = discover(dir);
  const pending = entry.run('createPage', op);
  assert.equal(pending.newFile, page);
  const destination = pending.flow.frames.find((frame) => frame.file === page);
  assert.equal(destination.path, '/guides/notes/:id');
  assert.equal(destination.title, original.app.items[0].name);
  const incoming = pending.layers.find((layer) => layer.goto === destination.name);
  assert.equal(incoming.parent, op.binding.repeat);
  assert(incoming.repeat);
  assert(!existsSync(path));
  const { review } = entry.run('review');
  entry.run('undo');
  assert.throws(() => entry.run('apply', { review: review.id }), /Review/);
  entry.run('redo');
  entry.run('discard');
  assert(!existsSync(path));
  assert.deepEqual(discover(dir), original);
  entry.run('createPage', op);
  entry.apply();
  const file = JSON.parse(readFileSync(join(dir, 'pages', page), 'utf8'));
  assert.equal(file.operation, 'hikes.get');
  assert.equal(file.name, 'guides-notes-{{id}}');
  const children = file.tree['fsds.Stack'].props.children;
  assert.equal(children[1]['fsds.Text'].props.children, '{{name}}');
  assert.equal(children[2]['fsds.Text'].props.children, '{{description}}');
  assert.equal(children.at(-1)['fsds.Button'].goto, 'home');
  const opened = open(dir, page);
  assert.equal(opened.run('preview').page, 'guides-notes-fern');
  assert.equal(opened.run('preview', { root: true }).page, 'home');
  const { routes, source } = publish(discover(dir));
  assert.equal(locationFor(routes, 'trail-mirror'), '/hikes/mirror');
  assert.equal(locationFor(routes, 'guides-notes-mirror'), '/guides/notes/mirror');
  const runtime = createRuntime(JSON.stringify(source));
  const empty = runtime('replace', '[]');
  assert(!empty.pages.some((p) => p.name.startsWith('guides-notes-')));
  const item = { ...source.items[0], id: 'new-place', name: 'Fresh {{id}}' };
  const next = runtime('replace', JSON.stringify({ ...original.app, items: [item] }));
  assert.match(
    JSON.stringify(next.pages.find((p) => p.name === 'guides-notes-new-place')),
    /Fresh \{\{id\}\}/,
  );
  assert.match(JSON.stringify(next.pages.find((p) => p.name === 'home')), /guides-notes-new-place/);
  assert(next.pages.some((p) => p.name === 'trail-new-place'));
  const nested = open(dir, 'route.json');
  nested.run('createPage', { ...create, folders: ['guides', 'info'] });
  nested.apply();
  const name = 'guides/info/field-guide.json';
  assert.equal(open(dir, name).run('preview').page, 'guides-info-field-guide');
  assert.equal(
    locationFor(publish(discover(dir)).routes, 'guides-info-field-guide'),
    '/guides/info/field-guide',
  );
});

test('empty collection can author a repeated template and later project each record', (t) => {
  const { dir } = fixture(t);
  const { app } = discover(dir);
  writeFileSync(join(dir, 'app.json'), JSON.stringify({ ...app, items: [] }));
  const s = open(dir, 'index.json');
  s.run('createPage', detailEdit(s));
  s.apply();
  const page = open(dir, 'guides/notes/[id].json');
  assert.equal(page.run('preview').page, 'home');
  const records = compile({ ...readSource(dir), items: app.items }).pages;
  for (const item of app.items) assert(records.some((p) => p.name === 'guides-notes-' + item.id));
});

test('reject invalid template scope, folders, shadowing, locks and a link placed after review', (t) => {
  const { dir } = fixture(t);
  const s = open(dir, 'index.json');
  const op = detailEdit(s);
  const original = discover(dir);
  for (const folders of [['..'], ['x/y'], [''], ['[id]'], ['.'], ['a\\b'], ['a.json'], [null], 'x']) {
    assert.throws(() => s.run('createPage', { ...op, folders }), /lowercase route/);
  }
  for (const patch of [
    { resource: 'trips' },
    { repeat: s.layers[0].id },
    { repeat: 'missing' },
    { heading: '__proto__' },
    { body: 'wrong' },
  ]) {
    assert.throws(
      () => s.run('createPage', { ...op, binding: { ...op.binding, ...patch } }),
      /collection|repeated/,
    );
  }
  assert.throws(() => s.run('createPage', { ...op, folders: [], slug: 'hikes' }), /already exists/);
  assert.throws(
    () => s.run('createPage', { ...create, slug: 'fern', folders: ['hikes'] }),
    /Shadowed record/,
  );
  assert.throws(() => s.run('createPage', { ...op, folders: ['trail'] }), /Ambiguous/);
  assert.equal(s.read().dirty, false);
  s.run('design', { id: op.binding.repeat, key: 'locked', value: true });
  assert.throws(() => s.run('createPage', op), /Unlock/);
  s.run('undo');
  s.run('createPage', op);
  const { review } = s.run('review');
  const outside = join(dir, 'other');
  mkdirSync(outside);
  symlinkSync(outside, join(dir, 'pages/guides'));
  assert.throws(() => s.run('apply', { review: review.id }), /Linked page/);
  assert.deepEqual(readdirSync(outside), []);
  assert.deepEqual(
    JSON.parse(readFileSync(join(dir, 'pages/index.json'), 'utf8')),
    original.files['index.json'],
  );
});

const hikeFile = 'hikes/[id].json';
const tripFile = 'hikes/[parent]/journeys/[id].json';
const gearFile = 'hikes/[parent]/journeys/[plan]/gear/[id].json';
const journey = {
  slug: 'journeys',
  title: 'Trip details',
  label: 'View trip',
  binding: { resource: 'trips', heading: 'meeting', body: 'date' },
};
const gear = {
  slug: 'gear',
  title: 'Gear details',
  label: 'View item',
  binding: { resource: 'items', heading: 'item', body: 'ready' },
};
function makeRelated(dir) {
  for (const [file, op] of [
    [hikeFile, journey],
    [tripFile, gear],
  ]) {
    const s = open(dir, file);
    s.run('createPage', op);
    s.apply();
  }
  return discover(dir);
}
test('review, undo, save and reopen a resource chain with parent-specific variables and navigation', (t) => {
  const { dir } = fixture(t);
  const before = discover(dir);
  const session = open(dir, hikeFile);
  const next = session.run('createPage', journey);
  assert.equal(next.newFile, tripFile);
  assert(
    next.layers.some(
      (layer) =>
        layer.goto === 'hikes-journeys' &&
        layer.repeat &&
        layer.available.includes('meeting') &&
        !layer.available.includes('name'),
    ),
  );
  assert.equal(session.run('undo').dirty, false);
  assert.equal(session.run('redo').newFile, tripFile);
  assert.equal(session.run('review').review.creation.file, tripFile);
  assert.deepEqual(discover(dir), before);
  session.apply();
  const parent = open(dir, tripFile);
  const draft = parent.run('createPage', gear);
  assert.equal(draft.newFile, gearFile);
  assert(
    draft.layers.some(
      (layer) => layer.repeat && layer.available.includes('item') && !layer.available.includes('meeting'),
    ),
  );
  assert.equal(
    parent.run('preview').page,
    parent.read().flow.frames.find((f) => f.file === tripFile).previewName,
  );
  parent.apply();
  const child = open(dir, gearFile);
  assert(child.layers.some((layer) => layer.goto === 'hikes-journeys' && layer.available.includes('plan')));
  const input = discover(dir);
  for (const [file, content] of Object.entries(before.files))
    if (file !== hikeFile) assert.deepEqual(input.files[file], content);
  const { source, routes } = publish(input, starters);
  assert.equal(
    locationFor(routes, 'hikes-journeys-gear', { parent: 'mirror', plan: 'sunrise', id: 'kit' }),
    '/hikes/mirror/journeys/sunrise/gear/kit',
  );
  assert.throws(() => locationFor(routes, 'hikes-journeys-gear', { plan: 'sunrise', id: 'kit' }), /Missing/);
  assert.throws(
    () => locationFor(routes, 'hikes-journeys-gear', { parent: 'fern', plan: 'dusk', id: 'kit' }),
    /Unknown related record/,
  );
  assert.throws(
    () => locationFor(routes, 'hikes-journeys-gear', { parent: 'mirror', plan: 'sunrise', id: 'map' }),
    /Unknown related record/,
  );
  assert.deepEqual(match(routes, '/hikes/mirror/journeys/sunrise/gear/kit').params, {
    parent: 'mirror',
    plan: 'sunrise',
    id: 'kit',
  });
  assert.equal(match(routes, '/hikes/mirror/journeys/sunrise/gear/map'), undefined);
  assert.equal(match(routes, '/hikes/fern/journeys/dusk/gear/kit'), undefined);
  const back = child.layers.find((layer) => layer.goto === 'hikes-journeys');
  assert.deepEqual(back.params, { parent: '{{parent}}', id: '{{plan}}' });
  assert.throws(() => child.run('link', { id: back.id, action: 'none' }), /Related links/);
  assert.throws(() => publish(input), /Vue related/);
  assert(!JSON.stringify(source).includes('Avery Chen'));
  assert(!JSON.stringify(source).includes('permissions'));
  const runtime = createRuntime(JSON.stringify(source), starters);
  const run = (id, title, expected) => {
    const { pages } = runtime('read');
    const byName = (name) => pages.find((p) => p.name === name);
    const body = (page) => page.tree['fsds.Stack'].props.children[1]['fsds.Stack'].props.children;
    const go = (page, label) =>
      body(page)
        .flatMap((n) => n['fsds.Stack']?.props.children ?? [n])
        .find((node) => node['fsds.Button']?.props.children === label)['fsds.Button'].goto;
    const root = byName('trail-' + id);
    const parent = byName(go(root, 'View trip'));
    assert.equal(body(parent)[1]['fsds.Text'].props.children, title);
    const child = byName(go(parent, 'View item'));
    assert.equal(body(child)[1]['fsds.Text'].props.children, expected);
    assert.equal(go(child, 'Back'), parent.name);
    assert.equal(go(parent, 'Back'), root.name);
    return child.name;
  };
  const first = run('fern', 'Cedar bridge', 'Water filter');
  assert.notEqual(first, run('mirror', 'Lake overlook', 'Trekking poles'));
  assert.equal(
    runtime('filter').pages.some((page) => JSON.stringify(page).includes('Trekking poles')),
    false,
  );
  assert.equal(
    runtime('replace', '[]').pages.some((p) => p.name.startsWith('related-')),
    false,
  );
  runtime('reset');
  run('mirror', 'Lake overlook', 'Trekking poles');
});
test('reject forged parent routes, unrelated collections, missing ancestors and mismatched navigation', (t) => {
  const { dir } = fixture(t);
  const host = open(dir, hikeFile);
  assert.throws(() => host.run('createPage', gear), /matching parent/);
  assert.throws(
    () => host.run('createPage', { ...journey, binding: { ...journey.binding, heading: 'item' } }),
    /column/,
  );
  assert.equal(host.read().dirty, false);
  const input = makeRelated(dir);
  function reject(change, reason) {
    const draft = structuredClone(input);
    change(draft);
    assert.throws(() => publish(draft, starters), reason);
  }
  reject((d) => {
    d.files[gearFile].parentPage = 'trail-{{id}}';
  }, /parent route/);
  reject((d) => {
    d.files[gearFile.replace('[plan]', '[wrong]')] = d.files[gearFile];
    delete d.files[gearFile];
  }, /parent route/);
  reject((d) => {
    d.records.resources.items.parent = 'items';
  }, /chain/);
  reject((d) => {
    d.records.examples.items[0].parent = 'copper';
  }, /Unknown example parent/);
  reject((d) => {
    d.records.examples.items[0].owner = 'other';
  }, /columns/);
  reject((d) => {
    d.records.examples.items.push(d.records.examples.items[0]);
  }, /Duplicate example/);
  reject((d) => {
    d.files[gearFile].tree['fsds.Stack'].props.children.at(-1)['fsds.Button'].params.id = '{{id}}';
  }, /parameters/);
  reject((d) => {
    d.records.examples.items = [];
    d.files[gearFile].tree['fsds.Stack'].props.children[1]['fsds.Text'].props.children = '{{meeting}}';
  }, /unknown binding/);
  reject((d) => {
    d.files[tripFile].tree['fsds.Stack'].props.children.at(-1).destination = 'hikes-journeys';
  }, /related repeat/);
  reject((d) => {
    d.records.examples.items.push({
      parent: 'fern',
      plan: 'dusk',
      id: 'book',
      item: 'Guidebook',
      ready: false,
    });
    d.files[tripFile].tree['fsds.Stack'].props.children.at(-1).empty['fsds.Text'].props.children = '{{item}}';
  }, /unknown binding/);
  const empty = structuredClone(input);
  empty.records.examples = {};
  assert(!JSON.stringify(compile(publish(empty, starters).source, {}, starters)).includes('Water filter'));
});
