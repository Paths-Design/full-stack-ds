import test from 'node:test';
import assert from 'node:assert/strict';
import { read } from './schema.mjs';
import { study, sourceBytes, materialize, root } from './project.mjs';
import { projectSequence } from './projection.mjs';
import { edit, replay } from './document.mjs';
import { evaluate, selectScene, transport } from './motion.mjs';

const project = study();
const adapter = read(new URL('adapter.json', import.meta.url));
const node = project.document.nodes[1];
test('the pin selects a historical revision with exact types, ordered motion, cuts and terminal hold', () => {
  const { scenes } = projectSequence(project);
  const target = scenes[0].root.children[0];
  const second = scenes[1].root.children[0];
  assert.equal(project.records.at(-1).revision, 15);
  assert.equal(project.document.revision, 1);
  assert.equal(target.label, 'Next');
  assert.equal(second.label, 'Continue');
  assert.equal(second.props.disabled, false);
  assert.equal(selectScene(scenes, 99).scene.id, 'occurrence.A');
  assert.equal(selectScene(scenes, 100).scene.id, 'occurrence.B');
  assert.throws(() => selectScene(scenes, 200), /Outside/);
  assert.equal(evaluate(target, 10)['transform.translation.x'], 10);
  assert.equal(evaluate(target, 99)['transform.translation.x'], 20);
  assert.equal(evaluate(target.children[0], 19)['appearance.visible'], false);
  assert.equal(evaluate(target.children[0], 20)['appearance.visible'], true);
  assert.equal(node.properties['transform.translation.x'], undefined);
});

test('exposure is explicit, versioned, target-specific and checks real component options', () => {
  assert.throws(() => projectSequence(project, { ...adapter, unsafe: true }), /schema/);
  assert.throws(() => projectSequence(project, { ...adapter, disabled: 'label' }), /incompatible exposure/);
  assert.throws(
    () => projectSequence(project, { ...adapter, capabilities: adapter.capabilities.slice(1) }),
    /missing capability/,
  );
  assert.throws(
    () =>
      projectSequence(project, { ...adapter, definition: { ...adapter.definition, version: 'button.v1' } }),
    /unmapped definition/,
  );
  const records = structuredClone(project.records);
  records[1].action.document.nodes[1].parameterBindings.tone = {
    kind: 'literal',
    valueType: 'string',
    value: 'quiet',
  };
  assert.throws(() => projectSequence(study(project.plan, records)), /unsupported variant quiet/);
  const conflicting = materialize(
    project.context.project,
    project.plan,
    (p) => sourceBytes(root, p) + (p.endsWith('motion.tokens.json') ? ' ' : ''),
  );
  assert.throws(() => projectSequence(conflicting), /source content changed/);
  const candidate = structuredClone(project.plan);
  candidate.selection.sequenceId = 'unknown';
  assert.throws(() => projectSequence(study(candidate)), /unknown sequence/);
});

test('two instance edits project a distinct native disabled prop and label without changing defaults', () => {
  const operations = ['label', 'disabled'].map((key, i) => ({
    id: 'operation.' + key,
    kind: 'set-binding',
    owner: { kind: 'composition', compositionId: 'composition.A' },
    address: { kind: 'parameter', parameterId: key, nodeId: node.id },
    binding: { kind: 'literal', valueType: i ? 'boolean' : 'string', value: i ? true : 'Saved' },
  }));
  const records = edit(project.records.slice(0, 2), project.context, 'tx.instance', operations);
  const projected = projectSequence(study({ ...project.plan, documentRevision: 2 }, records));
  const [one, two] = projected.scenes.map((s) => s.root.children[0]);
  assert.deepEqual(
    [one.label, one.props.disabled, two.label, two.props.disabled],
    ['Saved', true, 'Continue', false],
  );
});

test('duplicate with motion uses separate instance, track and key identities', () => {
  const owner = { kind: 'composition', compositionId: 'composition.A' };
  const insert = structuredClone(project.records[10].action.operations[0]);
  const track = structuredClone(project.document.tracks[0]);
  track.id = 'track.copy';
  track.target.nodeId = insert.node.id;
  track.keyframes[0].id = 'key.copy';
  const records = edit(project.records.slice(0, 2), project.context, 'tx.duplicate', [
    insert,
    { kind: 'add-track', id: 'op.track', owner, track },
  ]);
  const copy = replay(records, project.context);
  assert.deepEqual(
    copy.tracks.map((t) => t.target.nodeId),
    ['node.buttonA', 'node.arrow', 'node.buttonC'],
  );
  assert.equal(copy.tracks[0].keyframes[0].id, 'key.arrival');
  assert.equal(copy.tracks[2].keyframes[0].id, 'key.copy');
  const bad = structuredClone(records);
  bad.at(-1).action.operations[1].track.keyframes[0].id = 'key.arrival';
  assert.throws(() => replay(bad, project.context), /duplicate keyframe/);
});

test('reduced motion uses each track policy independently and leaves base values untouched', () => {
  const records = structuredClone(project.records);
  records[1].action.document.tracks[1].reducedMotion = 'base';
  const node = projectSequence(study(project.plan, records)).scenes[0].root.children[0];
  assert.equal(evaluate(node, 0, true)['transform.translation.x'], 20);
  assert.equal(evaluate(node.children[0], 99, true)['appearance.visible'], false);
  assert.equal(evaluate(node, 0, false)['transform.translation.x'], 0);
  assert.equal(evaluate(node.children[0], 99, false)['appearance.visible'], true);
});

test('same-speed reversal reads the current playhead and preserves the base', () => {
  const before = structuredClone(project.document);
  const selected = projectSequence(project);
  assert.equal(selected.interruption, 'reverse-from-current');
  const target = selected.scenes[0].root.children[0];
  const samples = [0, 5, 10, 20].map(
    (elapsed) => evaluate(target, transport(10, elapsed, 1000, 100, true))['transform.translation.x'],
  );
  assert.deepEqual(samples, [10, 5, 0, 0]);
  assert.deepEqual(project.document, before);
  assert.throws(() => projectSequence(project, { ...adapter, interruption: 'unknown' }), /schema/);
});
