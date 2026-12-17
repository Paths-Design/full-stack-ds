import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { initialize, session } from './host.mjs';
import { project } from './model.mjs';
import { components } from './variants.mjs';
import { emit } from './emit.mjs';
import { readCatalog } from './catalog-build.mjs';

test('instance edits are independent, protected, reviewed, and emitted as safe Vue data', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'screen-instance-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  initialize(dir);
  let send = session(dir);
  const run = (kind, args = {}) => send({ kind, serial: send({ kind: 'read' }).serial, ...args });
  const parentId = run('insert', { type: 'frame', x: 0, y: 0 }).selected;
  const add = () => run('insert', { type: 'fsds-Dialog', parentId, x: 4, y: 4 }).selected;
  const id = add(),
    other = add();
  run('apply', { review: run('review').review.id });
  const key = 'fsds.Dialog/slots/title';
  const value = 'Review </script><script>alert(1)</script>';
  const patch = () => run('property', { id, key, value });
  const state = patch();
  assert.equal(state.layers.find((l) => l.id === other).edits, undefined);
  assert.equal(run('undo').layers.find((l) => l.id === id).edits, undefined);
  assert.equal(run('redo').layers.find((l) => l.id === id).edits.values[key], value);
  const { review } = run('review');
  assert.deepEqual(review.impact.instanceIds, [id]);
  assert(!review.after.includes(value));
  assert(review.after.includes('\\u003c/script>'));
  run('apply', { review: review.id });
  send = session(dir);
  assert.equal(run('read').layers.find((l) => l.id === id).edits.values[key], value);
  const before = run('read');
  assert.throws(() => run('patch', { id, changes: { edits: {} } }), /Unsupported/);
  assert.throws(
    () => run('property', { id, key: 'fsds.Dialog/props/onOpenChange', value: 'go' }),
    /Unsupported/,
  );
  assert.deepEqual(run('read'), before);
  run('lock', { id: parentId });
  assert.throws(patch, /locked|Unlock/);
  run('lock', { id: parentId });
  run('property', { id, key, reset: true });
  assert(!JSON.parse(run('review').review.json).edits);
});

test('every FSDS screen instance moves between Stacks, saves and reopens with its definition', (t) => {
  const folder = mkdtempSync(join(tmpdir(), 'designer-insert-'));
  t.after(() => rmSync(folder, { recursive: true, force: true }));
  initialize(folder);
  let send = session(folder);
  const run = (kind, op = {}) => send({ kind, serial: send({ kind: 'read' }).serial, ...op });
  const add = (type, parentId) => run('insert', { type, parentId, x: 0, y: 0 }).selected;
  const root = add('frame');
  const left = add('frame', root),
    right = add('frame', root);
  run('patch', { id: left, changes: { direction: 'vertical' } });
  run('patch', { id: right, changes: { direction: 'vertical' } });
  assert.deepEqual(
    Object.values(components)
      .map((c) => c.name)
      .sort(),
    readCatalog()
      .map((c) => c.name)
      .sort(),
  );
  const inserted = [];
  for (const [type, descriptor] of Object.entries(components)) {
    const id = add(type, left);
    const before = run('read').layers.find((l) => l.id === id);
    const after = run('move', { id, parentId: right }).layers.find((l) => l.id === id);
    assert.equal(after.parentId, right);
    assert.equal(after.type, type);
    assert.equal(after.content, before.content);
    inserted.push({ id, type, definition: descriptor.id });
  }
  const reviewed = run('review');
  run('apply', { review: reviewed.review.id });
  const json = JSON.parse(readFileSync(join(folder, 'design.json'), 'utf8'));
  const code = readFileSync(join(folder, 'Design.vue'), 'utf8');
  assert.equal(code, emit(project(json)));
  for (const item of inserted) {
    const node = json.document.nodes.find((n) => n.id === item.id);
    assert.equal(node.kind, 'component-instance');
    assert.equal(node.definitionRef.definitionId, item.definition);
    if (components[item.type].preset)
      assert(code.includes('<Starter name="' + components[item.type].name + '" />'));
  }
  send = session(folder);
  const reopened = run('read');
  assert.equal(reopened.dirty, false);
  assert.deepEqual(
    reopened.layers.map((l) => l.id),
    project(json).layers.map((l) => l.id),
  );
  const preset = inserted.find((item) => components[item.type].preset);
  const disk = () => [
    readFileSync(join(folder, 'design.json'), 'utf8'),
    readFileSync(join(folder, 'Design.vue'), 'utf8'),
  ];
  const bytes = disk();
  for (const op of [
    { kind: 'insert', type: 'fsds-Missing', parentId: right, x: 0, y: 0 },
    { kind: 'patch', id: preset.id, changes: { content: '<script>bad</script>' } },
    { kind: 'patch', id: preset.id, changes: { name: 'Button' } },
    { kind: 'move', id: preset.id, parentId: preset.id },
    { kind: 'remove', id: preset.id, serial: -1 },
  ]) {
    assert.throws(() => run(op.kind, op));
    assert.deepEqual(run('read'), reopened);
    assert.deepEqual(disk(), bytes);
  }
  run('lock', { id: right });
  assert.throws(() => add('fsds-Dialog', right), /unlocked|Unlock|locked/);
  assert.deepEqual(disk(), bytes);
});
