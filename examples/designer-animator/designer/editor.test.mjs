import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, symlinkSync, renameSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { session, initialize, files } from './host.mjs';
import { blank, project, edit } from './model.mjs';
import { serve } from './serve.mjs';

function setup() {
  const dir = mkdtempSync(join(tmpdir(), 'designer-test-'));
  initialize(dir);
  const read = () => files.map((f) => readFileSync(join(dir, f), 'utf8'));
  return { dir, read };
}
function user(dir, guard) {
  const send = session(dir, guard);
  return (kind, props = {}) => send({ serial: send({ kind: 'read' }).serial, kind, ...props });
}
const insert = (type) => ({ type, x: 0, y: 0 });
const patch = (id, changes) => ({ id, changes });
const save = (run) => run('apply', { review: run('review').review.id });
test('rejected intents cannot partially change either the host history or the files', () => {
  const { dir, read } = setup(),
    run = user(dir);
  const frame = run('insert', insert('frame')).selected;
  const id = run('insert', insert('button')).selected;
  save(run);
  const initial = read(),
    state = run('read');
  for (const [kind, data, re] of [
    ['patch', patch(id, { label: 'Poison', width: 20 }), /Unsupported edit/],
    ['patch', patch(id, { id: frame }), /Unsupported edit/],
    ['patch', patch(frame, { width: -10 }), /integer/],
    ['patch', patch(id, { x: Infinity }), /integer/],
    ['patch', patch(id, { fill: 'url(https://example.invalid)' }), /hex/],
    ['patch', patch(id, { disabled: 'false' }), /boolean/],
    ['remove', { id: frame }, /child layers/],
    ['insert', insert('frame'), /frame/],
    ['token', { key: '__proto__', value: '#ffffff' }, /Unknown token/],
    ['patch', { ...patch(id, { label: 'Stale' }), serial: 1 }, /Stale/],
    ['apply', { review: 'forged' }, /Review/],
  ]) {
    assert.throws(() => run(kind, data), re);
    assert.deepEqual(run('read'), state);
    assert.deepEqual(read(), initial);
  }
});
test('layer and ancestor locks reject direct and indirect edits, including token edits', () => {
  const { dir, read } = setup(),
    run = user(dir);
  const frame = run('insert', insert('frame')).selected;
  const id = run('insert', insert('button')).selected;
  run('lock', { id });
  save(run);
  const reopen = user(dir),
    before = read();
  for (const [kind, data] of [
    ['patch', patch(id, { visible: false })],
    ['remove', { id }],
    ['duplicate', { id }],
    ['token', { key: 'accent', value: '#ffffff' }],
  ]) {
    assert.throws(() => reopen(kind, data), /locked|Unlock/);
  }
  reopen('lock', { id });
  reopen('lock', { id: frame });
  assert.throws(() => reopen('lock', { id }), /Unlock/);
  assert.throws(() => reopen('insert', insert('text')), /unlock/);
  assert.throws(() => reopen('patch', patch(id, { x: 8 })), /Unlock/);
  assert.deepEqual(read(), before);
});
test('one history step restores identity and paint, with no durable overlays', () => {
  const { dir, read } = setup(),
    run = user(dir);
  run('insert', insert('frame'));
  const id = run('insert', insert('text')).selected;
  run('patch', patch(id, { content: 'Sample', fill: '#109270', x: 44 }));
  const before = run('read');
  run('remove', { id });
  assert.deepEqual(run('undo').layers, before.layers);
  assert.equal(run('redo').layers.length, 1);
  run('undo');
  run('patch', patch(id, { label: 'Revised' }));
  assert.throws(() => run('redo'), /history/);
  save(run);
  const reopened = user(dir)('read');
  assert.equal(reopened.layers[1].id, id);
  assert.equal(reopened.layers[1].color, '#109270');
  assert.equal(reopened.undo, false);
  assert.equal(reopened.dirty, false);
  assert.deepEqual(Object.keys(JSON.parse(read()[0])).sort(), [
    'document',
    'format',
    'locked',
    'title',
    'tokens',
  ]);
});
test('a review is bound to a revision, both files and the workspace guard', () => {
  for (const file of [...files, 'buffer']) {
    const { dir, read } = setup();
    let dirty = false;
    const run = user(dir, () => {
      if (dirty) throw Error('dirty buffer');
    });
    const first = run('review').review;
    run('insert', insert('frame'));
    assert.throws(() => run('apply', { review: first.id }), /Review/);
    const next = run('review').review;
    if (file === 'buffer') dirty = true;
    else writeFileSync(join(dir, file), 'external edit');
    const before = read();
    assert.throws(() => run('apply', { review: next.id }), /conflict|dirty buffer/);
    assert.deepEqual(read(), before);
    console.log(file, 'refused and both files retained');
  }
});
test('two sessions cannot silently overwrite one another', () => {
  const { dir, read } = setup(),
    a = user(dir),
    b = user(dir);
  a('insert', insert('frame'));
  b('insert', insert('frame'));
  const review = b('review').review;
  save(a);
  const before = read();
  assert.throws(() => b('apply', { review: review.id }), /conflict/);
  assert.deepEqual(read(), before);
  assert.throws(() => b('review'), /conflict/);
});
test('external source drift, interrupted saves and links block publication', () => {
  for (const problem of ['pending', 'external', 'symlink']) {
    const { dir, read } = setup(),
      path = join(dir, 'Design.vue');
    if (problem === 'pending') writeFileSync(join(dir, '.designer-pending'), 'partial');
    if (problem === 'external') writeFileSync(path, 'unmanaged code');
    if (problem === 'symlink') {
      renameSync(path, path + '.other');
      symlinkSync(path + '.other', path);
    }
    const before = read();
    assert.throws(() => session(dir), /Interrupted|differs|regular/);
    assert.deepEqual(read(), before);
  }
});
test('unmapped contracts and external motion are rejected instead of being dropped', () => {
  const source = edit(blank(), { kind: 'insert', ...insert('frame') }).source;
  for (const mutate of [
    (s) =>
      s.document.scenes.push({
        id: 'scene.a',
        label: 'Scene',
        compositionId: 'composition.screen',
        durationTicks: 20,
      }),
    (s) => (s.document.nodes[0].fills[0].color.sourceId = 'other'),
    (s) => s.document.nodes[0].children.push({ nodeId: s.document.nodes[0].id }),
    (s) => (s.document.nodes[0].properties['sizing.width'].value.unit = 'rem'),
    (s) => (s.document.nodes[0].defaultProfileRef.profileId = 'other'),
    (s) => s.locked.push('node.unknown'),
    (s) => (s.document.nodes[0].properties['appearance.opacity'].value = 2),
    (s) => (s.format = 'unrecognized'),
  ]) {
    const altered = structuredClone(source);
    mutate(altered);
    assert.throws(() => project(altered), /Unsupported|unresolved|schema|integer/);
  }
});
test('content stays data through Vue parsing, including closing tags and template syntax', () => {
  const { dir, read } = setup(),
    run = user(dir);
  run('insert', insert('frame'));
  const id = run('insert', insert('text')).selected;
  const content = '</script><script>alert(1)</script>{{ hello }} & "';
  run('patch', patch(id, { content }));
  save(run);
  assert(!read()[1].includes('<script>alert'));
  assert.equal(user(dir)('read').layers[1].content, content);
});
test('ambiguous source spelling and duplicate keys cannot be silently rewritten', () => {
  const { dir, read } = setup();
  writeFileSync(join(dir, 'design.json'), read()[0].replace('{', '{"title":"duplicate",'));
  const initial = read();
  assert.throws(() => session(dir), /canonical/);
  assert.deepEqual(read(), initial);
});
test('loopback rejects cross-origin and unkeyed mutation with unchanged sources', async () => {
  const { dir, read } = setup(),
    before = read();
  const host = await serve(dir);
  try {
    for (const origin of [host.url, 'https://example.invalid']) {
      const response = await fetch(host.url + '/editor', {
        method: 'POST',
        headers: { origin, 'content-type': 'application/json' },
        body: JSON.stringify({ kind: 'apply' }),
      });
      assert.equal(response.status, 403);
    }
    assert.deepEqual(read(), before);
  } finally {
    host.close();
  }
});

test('web semantics belong to layer ids, survive duplication and disappear when reset', () => {
  const { dir, read } = setup(),
    run = user(dir);
  const frame = run('insert', insert('frame')).selected;
  const id = run('insert', insert('text')).selected;
  const button = run('insert', insert('button')).selected;
  save(run);
  const legacy = read();
  assert(!Object.hasOwn(JSON.parse(legacy[0]), 'html'));
  const session2 = user(dir);
  session2('patch', patch(frame, { element: 'article' }));
  session2('patch', patch(id, { element: 'h2' }));
  const copy = session2('duplicate', { id }).selected;
  assert.equal(session2('read').layers.at(-1).element, 'h2');
  session2('patch', patch(copy, { element: 'p' }));
  session2('patch', patch(id, { label: 'Display name' }));
  save(session2);
  assert.deepEqual(JSON.parse(read()[0]).html, { [frame]: 'article', [id]: 'h2', [copy]: 'p' });
  assert.match(read()[1], /<article data-node=/);
  assert.match(read()[1], /<h2 data-node=/);
  assert.match(read()[1], /<p data-node=/);
  assert.equal(user(dir)('read').layers[2].id, button);
  session2('remove', { id: copy });
  session2('patch', patch(frame, { element: 'section' }));
  session2('patch', patch(id, { element: 'span' }));
  save(session2);
  assert.equal(read()[1], legacy[1]);
  assert(!Object.hasOwn(JSON.parse(read()[0]), 'html'));
});

test('layer kind, locks and the tag allowlist constrain HTML at authoring and disk boundaries', () => {
  const { dir, read } = setup(),
    run = user(dir);
  const root = run('insert', insert('frame')).selected;
  const id = run('insert', insert('text')).selected;
  const button = run('insert', insert('button')).selected;
  save(run);
  const initial = read();
  for (const [node, tag] of [
    [id, 'script'],
    [root, 'p'],
    [id, 'span onclick="x"'],
    [button, 'a'],
    [id, null],
    [id, ['h1']],
    [id, 'article'],
    [id, 'constructor'],
  ]) {
    assert.throws(() => run('patch', patch(node, { element: tag })), /Unsupported HTML/);
    assert.throws(() => project({ ...JSON.parse(initial[0]), html: { [node]: tag } }), /Unsupported HTML/);
  }
  assert.throws(() => project({ ...JSON.parse(initial[0]), html: { 'node.missing': 'p' } }), /Unsupported/);
  run('lock', { id });
  assert.throws(() => run('patch', patch(id, { element: 'h1' })), /locked/);
  assert.deepEqual(read(), initial);
});

import { rankRecord, search, levenshtein } from './search.mjs';
test('name-only fuzzy matches, ordered literal fields, token deduplication and stable ties', () => {
  const r = (name, tags = [], category = '') => ({ name, tags, category });
  const score = (q, ...data) => rankRecord(q, r(...data));
  assert.equal(levenshtein('kitten', 'sitting'), 3);
  assert.equal(score('buton', 'Button'), (2 * 5) / 6);
  assert(score('buton', 'Button') > score('buton', 'Button Group'));
  assert.equal(score('buton', 'Submit', ['button'], 'button'), 0);
  assert.equal(score('buton', 'Save Save', ['button']), 0);
  assert.equal(score('butongroup', 'Button Group'), 10 / 11);
  assert.equal(score('ax', 'ab'), 0);
  assert.equal(score('btn', 'button'), 0);
  assert.equal(score('!!!', 'Button'), 0);
  assert(score('submit', 'Save', ['submit']) > score('submit', 'Submitter'));
  assert(score('tag', 'Save', ['tag'], 'type') > score('tag', 'Save', ['type'], 'tag'));
  const items = [r('Button Group'), r('Button'), r('Button'), r('Icon', ['action'])];
  assert.deepEqual(
    search(items, 'buton', (x) => x),
    [items[1], items[2], items[0]],
  );
  assert.equal(search(items, 'buton', (x) => x)[0], items[1]);
  assert.equal(
    search(items, '', (x) => x),
    items,
  );
});
test('nested frames persist a single ordered tree across history, cloning and instance edits', () => {
  const { dir, read } = setup(),
    run = user(dir);
  const root = run('insert', insert('frame')).selected;
  const inside = (type, parentId) => run('insert', { ...insert(type), parentId }).selected;
  const a = inside('frame', root),
    b = inside('frame', root);
  assert.deepEqual(
    run('read')
      .layers.slice(1)
      .map((l) => l.label),
    ['Frame 2', 'Frame 3'],
  );
  const text = inside('text', a),
    button = inside('button', b);
  run('patch', patch(a, { direction: 'vertical', gap: 12, padding: 16, element: 'article' }));
  run('patch', patch(button, { size: 'large', variant: 'outline' }));
  const move = { id: button, parentId: a, beforeId: text };
  const moved = run('move', move);
  assert.deepEqual(
    moved.layers.map((l) => l.id),
    [root, a, button, text, b],
  );
  assert.equal(run('undo').layers.find((l) => l.id === button).parentId, b);
  assert.equal(run('redo').layers.find((l) => l.id === button).parentId, a);
  save(run);
  const [raw, vue] = read(),
    data = JSON.parse(raw);
  const group = data.document.nodes[1];
  assert.deepEqual(group.children, [{ nodeId: button }, { nodeId: text }]);
  assert.deepEqual(data.instances[button], { size: 'large', variant: 'outline' });
  assert.equal(group.layout.axis, 'vertical');
  assert.equal(group.layout.padding.value.value, 16);
  assert.equal(group.layout.gap.value.value, 12);
  assert.match(vue, /<Stack as="article" variant="vertical"/);
  assert.match(vue, /<Button variant="outline" size="large"/);
  assert(vue.indexOf('data-node="' + button) < vue.indexOf('data-node="' + text));
  const opened = user(dir);
  assert.deepEqual(opened('read').layers, moved.layers);
  const copy = opened('duplicate', { id: a });
  const cloned = copy.layers.filter((l) => l.parentId === copy.selected);
  assert.deepEqual(
    cloned.map((l) => l.type),
    ['button', 'text'],
  );
  assert(!cloned.some((l) => [button, text].includes(l.id)));
  assert.equal(cloned[0].variant, 'outline');
  const result = opened('move', { id: a, parentId: b, x: 20, y: 30 });
  assert.equal(result.layers.find((l) => l.id === button).parentId, a);
  assert.equal(result.layers.find((l) => l.id === a).parentId, b);
});
test('illegal tree edits fail without source or history mutations', () => {
  const { dir, read } = setup(),
    run = user(dir);
  const root = run('insert', insert('frame')).selected;
  const add = (type, parentId) => run('insert', { ...insert(type), parentId }).selected;
  const f = add('frame', root),
    g = add('frame', f),
    t = add('text', g),
    b = add('button', root);
  run('patch', patch(g, { direction: 'horizontal' }));
  save(run);
  const before = read();
  function refuse(kind, payload, re) {
    const state = run('read');
    assert.throws(() => run(kind, payload), re);
    assert.deepEqual(run('read'), state);
    assert.deepEqual(read(), before);
  }
  refuse('move', { id: root, parentId: f }, /root/);
  refuse('move', { id: f, parentId: g, x: 30, y: 30 }, /cycle/);
  refuse('move', { id: f, parentId: t }, /frame/);
  refuse('move', { id: b, parentId: f, beforeId: t }, /insertion/);
  refuse('patch', patch(g, { parentId: root }), /Unsupported/);
  refuse('patch', patch(f, { direction: 'grid' }), /schema/);
  refuse('patch', patch(b, { variant: 'primary" x="' }), /variant/);
  refuse('patch', patch(t, { x: 20 }), /Stack/);
  refuse('freeform', { id: g, positions: [] }, /position/);
  refuse('freeform', { id: g, positions: [{ id: b, x: 20, y: 30 }] }, /placement/);
  refuse('patch', patch(g, { direction: 'freeform' }), /positions/);
  refuse('remove', { id: f }, /child/);
  run('lock', { id: f });
  refuse('move', { id: t, parentId: root, x: 30, y: 30 }, /Unlock/);
  refuse('move', { id: b, parentId: g }, /unlock/);
  refuse('token', { key: 'ink', value: '#000000' }, /Unlock/);
  refuse('insert', { ...insert('frame'), parentId: g }, /unlock/);
  run('lock', { id: f });
  run('lock', { id: t });
  refuse('freeform', { id: g, positions: [{ id: t, x: 1, y: 2 }] }, /Unlock/);
  refuse('move', { id: g, parentId: root, x: 0, y: 0 }, /Unlock/);
  const data = JSON.parse(before[0]);
  data.document.nodes[0].children.push({ nodeId: t });
  assert.throws(() => project(data), /duplicate/);
});
