import test from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { edit, parsePage, replay } from './document.mjs';
import { study, materialize, sourceBytes, root } from './project.mjs';
import { resolveNode } from './graph.mjs';
import { digest, finishRecovery, openPage, recovery, savePage, serialize } from './store.mjs';
import { TokenDocument, resolveTokens } from './tokens/index.mjs';

const { records, context, plan } = study();
const initial = records.slice(0, 2);
const base = replay(initial, context);
const owner = { kind: 'composition', compositionId: 'composition.A' };
const label = {
  id: 'op.label',
  kind: 'set-binding',
  owner,
  address: { nodeId: 'node.buttonA', kind: 'parameter', parameterId: 'label' },
  binding: { kind: 'literal', valueType: 'string', value: 'Saved' },
};
const changed = edit(initial, context, 'tx.label', [label]);

test('selected revision and isolated instance override survive the authored history', () => {
  const last = replay(records, context);
  assert.deepEqual({ ...last, revision: 1 }, base);
  assert.equal(replay(records, context, 2).nodes[1].properties['transform.translation.x'].value.value, 5);
  assert.equal(
    replay(records, context, 6).tracks.some((t) => t.id === 'track.buttonX'),
    false,
  );
  assert.deepEqual(replay(records, context, 8).nodes[1].slotBindings, [{ slotId: 'leading', nodeIds: [] }]);
  assert.deepEqual(replay(records, context, 14).nodes[1].slotBindings, []);
  assert.equal(replay(records, context, 10).nodes.at(-1).id, 'node.buttonC');
  const next = replay(changed, context);
  const first = resolveNode(next.nodes[1], context);
  assert.equal(first.parameters.label, 'Saved');
  assert.equal(first.resolved['appearance.opacity'], 0.4);
  assert.equal(resolveNode(next.nodes[4], context).parameters.label, 'Continue');
  assert.equal(resolveNode(next.nodes[4], context).resolved['appearance.opacity'], 0.8);
  assert.equal(first.definition.parameters[0].defaultBinding.value, 'Continue');
  assert.equal(base.nodes[1].parameterBindings.label.value, 'Next');
});

const hostile = [
  ['stale', (r) => (r[3].expectedRevision = 0), /stale revision/],
  ['foreign owner', (r) => (r[2].action.operations[0].owner.compositionId = 'composition.B'), /foreign node/],
  ['forged undo', (r) => (r[3].action.operations[0] = { ...label, id: 'op.forged' }), /inexact compensation/],
  ['invalid redo', (r) => (r[12].action.history.ofTransactionId = 'tx.remove'), /history conflict/],
  ['invalid key', (r) => (r[4].action.operations[0].keyframe.id = 'key.absent'), /unknown keyframe/],
  [
    'missing token',
    (r) => (r[1].action.document.tracks[0].keyframes[0].value.path = 'motion.absent'),
    /unresolved token/,
  ],
  [
    'unknown property',
    (r) => (r[2].action.operations[0].address.property = 'unknown.property'),
    /unexposed property/,
  ],
  [
    'unmapped version',
    (r) => (r[1].action.document.nodes[1].definitionRef.version = 'button.v1'),
    /unavailable definition/,
  ],
  ['node cycle', (r) => (r[1].action.document.nodes[0].children[0].nodeId = 'node.frameA'), /invalid edge/],
  ['orphan', (r) => (r[1].action.document.nodes[1].slotBindings = []), /unreachable/],
  ['repeated node', (r) => (r[10].action.operations[0].node.id = 'node.arrow'), /reused identity/],
  [
    'duplicate writer',
    (r) => {
      const tracks = r[1].action.document.tracks;
      tracks.push({ ...tracks[0], id: 'track.other' });
    },
    /competing tracks/,
  ],
  [
    'foreign track',
    (r) => (r[1].action.document.tracks[0].target.nodeId = 'node.buttonB'),
    /foreign motion target/,
  ],
  [
    'invalid cut',
    (r) => (r[1].action.document.sequences[0].occurrences[1].atTicks = 99),
    /occurrence bounds/,
  ],
  ['overlong key', (r) => (r[1].action.document.tracks[1].keyframes[0].at.ticks = 101), /key time/],
  ['computed value', (r) => (r[1].action.document.nodes[1].computed = 42), /schema/],
];
for (const [name, mutate, error] of hostile)
  test('reject ' + name + ' atomically', () => {
    const input = structuredClone(records);
    mutate(input);
    const before = structuredClone(input);
    assert.throws(() => replay(input, context), error);
    assert.deepEqual(input, before);
  });
test('mixed transaction fails without partial publication', () => {
  const input = structuredClone(initial);
  assert.throws(
    () =>
      edit(input, context, 'tx.mixed', [
        label,
        { ...label, id: 'op.other', owner: { ...owner, compositionId: 'composition.B' } },
      ]),
    /foreign node/,
  );
  assert.deepEqual(input, initial);
  assert.throws(() => replay(records, context, 16), /unavailable revision/);
  assert.throws(() => parsePage(serialize(records).slice(0, -1)), /Incomplete/);
  const stale = structuredClone(plan);
  stale.dependencyRevisions[0].revision = 'newer';
  assert.throws(
    () => materialize(context.project, stale, (p) => sourceBytes(root, p)),
    /wrong source revision/,
  );
  assert.throws(() => sourceBytes(root, '/etc/hosts'), /outside project/);
});

test('one drag commits the final sample, rename and compensation preserve motion references', () => {
  const drag = structuredClone(records[2].action.operations[0]);
  const samples = Array.from({ length: 10 }, (_, i) => i + 1);
  drag.binding.value.value = samples.at(-1);
  const rename = { id: 'op.name', owner, kind: 'rename-node', nodeId: 'node.buttonA', label: 'Action' };
  let page = edit(initial, context, 'tx.drag', [drag]);
  page = edit(page, context, 'tx.rename', [rename]);
  const saved = replay(page, context);
  page = edit(page, context, 'tx.backName', [{ ...rename, id: 'op.backName', label: 'Button A' }], {
    kind: 'undo',
    ofTransactionId: 'tx.rename',
  });
  page = edit(page, context, 'tx.backDrag', [records[3].action.operations[0]], {
    kind: 'undo',
    ofTransactionId: 'tx.drag',
  });
  assert.deepEqual({ ...replay(page, context), revision: 1 }, base);
  page = edit(page, context, 'tx.redrag', [{ ...drag, id: 'op.redrag' }], {
    kind: 'redo',
    ofTransactionId: 'tx.backDrag',
  });
  page = edit(page, context, 'tx.renameAgain', [{ ...rename, id: 'op.again' }], {
    kind: 'redo',
    ofTransactionId: 'tx.backName',
  });
  assert.deepEqual({ ...replay(parsePage(serialize(page)), context), revision: 3 }, saved);
  assert.equal(saved.tracks[0].target.nodeId, saved.nodes[1].id);
});

function file(t) {
  const dir = mkdtempSync(join(tmpdir(), 'designer-page-'));
  t.after(() => rmSync(dir, { force: true, recursive: true }));
  const path = join(dir, 'page.jsonl');
  writeFileSync(path, serialize(initial));
  return path;
}

test('reopen saved instance, reject stale source and attempts to rewrite history', (t) => {
  const path = file(t);
  const old = openPage(path, context);
  const updated = savePage(path, context, old.hash, changed);
  assert.equal(openPage(path, context).document.nodes[1].parameterBindings.label.value, 'Saved');
  assert.equal(recovery(path, context).status, 'clean');
  assert.throws(() => savePage(path, context, old.hash, changed), /conflict/);
  assert.throws(() => savePage(path, context, updated.hash, records), /history rewrite/);
  assert.equal(readFileSync(path, 'utf8'), serialize(changed));
});

test('interruption before rename leaves a valid old page and an inspectable pending change', (t) => {
  const path = file(t);
  assert.throws(
    () =>
      savePage(path, context, openPage(path, context).hash, changed, () => {
        throw Error('interrupted');
      }),
    /interrupted/,
  );
  const result = recovery(path, context);
  assert.equal(result.status, 'pending');
  assert.deepEqual(result.current.document, base);
  assert.deepEqual(result.document, replay(changed, context));
  writeFileSync(path, serialize(records));
  assert.equal(recovery(path, context).status, 'conflict');
  assert.equal(openPage(path, context).document.revision, 15);
  writeFileSync(path + '.pending', '{');
  assert.equal(recovery(path, context).status, 'damaged');
});

test('editable tokens reject invalid replacements, collisions and stale imports', () => {
  const source = { motion: { arrival: { $type: 'duration', $value: { value: 240, unit: 'ms' } } } };
  const doc = new TokenDocument(source);
  const stage = doc.stageImport(source);
  assert.deepEqual(stage.collisions, ['motion.arrival']);
  assert.throws(() => doc.applyImport(stage), /explicit decision/);
  assert.throws(() => doc.replaceValue('motion.arrival', '240ms'), /invalid/);
  assert.deepEqual(doc.exportSource(), source);
  doc.replaceValue('motion.arrival', { value: 400, unit: 'ms' });
  assert.throws(() => doc.applyImport(stage, 'replace'), /stale/);
  assert.throws(() => resolveTokens({ a: { $extends: '{b}' }, b: { $extends: '{a}' } }), /cycle/);
  assert.throws(() => resolveTokens({ a: { $type: 'number', $ref: '#/a/$value' } }), /cycle/);
});

test('only the reviewed pending bytes can be published after interruption', (t) => {
  const path = file(t);
  const start = openPage(path, context);
  assert.throws(
    () =>
      savePage(path, context, start.hash, changed, () => {
        throw Error('cut');
      }),
    /cut/,
  );
  const pending = recovery(path, context);
  assert.throws(() => finishRecovery(path, context, start.hash, 'wrong'), /different pending/);
  assert.deepEqual(openPage(path, context), start);
  const committed = finishRecovery(path, context, start.hash, digest(serialize(pending.records)));
  assert.equal(committed.document.nodes[1].parameterBindings.label.value, 'Saved');
  assert.equal(recovery(path, context).status, 'clean');
});

test('an external write after journal preparation wins and preserves both revisions for inspection', (t) => {
  const path = file(t);
  const start = openPage(path, context);
  assert.throws(
    () => savePage(path, context, start.hash, changed, () => writeFileSync(path, serialize(records))),
    /source conflict/,
  );
  const pending = recovery(path, context);
  assert.equal(pending.status, 'conflict');
  assert.throws(() => finishRecovery(path, context, start.hash, digest(serialize(changed))), /conflict/);
  assert.deepEqual(pending.records, changed);
  assert.deepEqual(openPage(path, context).records, records);
});
