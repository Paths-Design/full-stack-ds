import { test } from 'node:test';
import assert from 'node:assert/strict';
import { blank, edit, project } from './model.mjs';
import { emit } from './emit.mjs';
import { components } from './variants.mjs';

function setup() {
  let source = blank();
  function run(op) {
    const result = edit(source, op);
    source = result.source;
    return result.selection;
  }
  const add = (type, parentId) => run({ kind: 'insert', type, parentId, x: 0, y: 0 });
  const root = add('frame');
  run({ kind: 'patch', id: root, changes: { direction: 'vertical', width: 480 } });
  return { add, run, root, read: () => structuredClone(source) };
}
test('contract fields round-trip independently with reset, slot order and typed overrides', () => {
  const { add, root, run, read } = setup();
  const first = add('notice', root),
    second = add('notice', root);
  const unchanged = read().document.nodes.at(-1);
  const text = add('text', first),
    badge = add('badge', first),
    button = add('button', root);
  const snapshot = () => read().document.nodes.find((n) => n.id === first);
  run({ kind: 'patch', id: first, changes: { content: 'Saved', dismissible: false, status: 'success' } });
  assert.equal(snapshot().parameterBindings.content.value, 'Saved');
  assert.equal(snapshot().parameterBindings.dismissible.value, false);
  assert.deepEqual(snapshot().slotBindings, [{ slotId: 'body', nodeIds: [text, badge] }]);
  run({ kind: 'move', id: badge, parentId: first, beforeId: text });
  assert.deepEqual(snapshot().slotBindings[0].nodeIds, [badge, text]);
  run({ kind: 'move', id: button, parentId: first });
  const clone = run({ kind: 'duplicate', id: first });
  const ids = read().document.nodes.find((n) => n.id === clone).slotBindings[0].nodeIds;
  assert.equal(new Set([...ids, text, badge, button]).size, 6);
  for (const [id, spec] of [
    [first, components.notice],
    [badge, components.badge],
    [button, components.button],
  ]) {
    for (const { key, options } of spec.fields) {
      for (const value of options ?? [true, false]) {
        run({ kind: 'patch', id, changes: { [key]: value } });
        const view = project(read());
        assert.equal(view.layers.find((l) => l.id === id)[key], value);
        assert(emit(view).includes('<' + spec.name + ' '));
      }
      run({ kind: 'reset', id, key });
      assert.equal(project(read()).layers.find((l) => l.id === id)[key], spec.defaults[key]);
    }
  }
  assert.deepEqual(
    read().document.nodes.find((n) => n.id === second),
    unchanged,
  );
  assert.deepEqual(snapshot().parameterBindings, {
    content: { kind: 'literal', valueType: 'string', value: 'Saved' },
  });
  run({ kind: 'reset', id: first, key: 'content' });
  assert.deepEqual(snapshot().parameterBindings, {});
});
test('unknown source data, unsafe actions, cycles, invalid slots and invalid sizing cannot erase intent', () => {
  const { add, root, run, read } = setup();
  const first = add('notice', root),
    child = add('frame', first);
  const original = read();
  for (const op of [
    { kind: 'insert', parentId: first, type: 'notice', x: 0, y: 0 },
    { kind: 'move', id: first, parentId: child },
    { kind: 'patch', id: first, changes: { action: 'run' } },
    { kind: 'patch', id: first, changes: { dismissible: 'true' } },
    { kind: 'patch', id: first, changes: { level: 'anything' } },
    { kind: 'sizing', id: first, mode: 'fixed', width: -1 },
    { kind: 'sizing', id: first, mode: 'cover' },
  ]) {
    assert.throws(() => run(op), /slot|cycle|Unsupported|boolean|integer|width mode/);
    assert.deepEqual(read(), original);
  }
  for (const mutate of [
    (n) => (n.definitionRef.version = 'wrong'),
    (n) => (n.definitionRef.definitionId = 'wrong'),
    (n) => (n.slotBindings[0].slotId = 'missing'),
    (n) => n.slotBindings[0].nodeIds.push(child),
    (n) => (n.parameterBindings.other = { kind: 'literal', valueType: 'string', value: 'unmapped' }),
    (n) => (n.layoutItem.fixedWidth = 120),
  ]) {
    const source = read();
    mutate(source.document.nodes[1]);
    assert.throws(() => project(source), /Unsupported|schema/);
  }
  const code = () => emit(project(read()));
  run({ kind: 'patch', id: first, changes: { content: '</script><h1>not markup</h1>' } });
  assert(!code().includes('<h1>not markup'));
  run({ kind: 'sizing', id: first, mode: 'fixed', width: 175 });
  assert.match(code(), /width: 175px/);
  run({ kind: 'sizing', id: first, mode: 'fill' });
  assert.equal(read().document.nodes[1].layoutItem.fixedWidth, undefined);
  run({ kind: 'lock', id: first });
  assert.throws(() => run({ kind: 'patch', id: child, changes: { label: 'Locked' } }), /Unlock/);
});
