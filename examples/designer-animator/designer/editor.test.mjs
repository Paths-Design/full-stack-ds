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
