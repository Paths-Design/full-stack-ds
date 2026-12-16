import { banner } from './project.mjs';
import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { loadVisualFixture, replayVisual } from './index.mjs';
const folder = new URL(
  '../../../packages/ds-contracts/document-model/examples/visual-authoring/',
  import.meta.url,
);
const read = (name) => JSON.parse(readFileSync(new URL(name, folder), 'utf8'));

test('replay derives the final authored sources and page from initial state and operations', () => {
  const input = loadVisualFixture();
  const before = structuredClone(input),
    result = replayVisual(input);
  for (const name of ['project', 'document', 'tokens', 'definitions'])
    assert.deepEqual(result[name], read(name + '.json'), name);
  assert.deepEqual(input, before, 'successful replay must preserve inputs');
  assert.equal(result.correspondence.length, 2);
  assert.equal(result.document.nodes[1].properties['transform.translation.x'].value.value, 900);
});

test('each authored expectation revision is reachable without consuming final snapshots', () => {
  const input = loadVisualFixture();
  for (const step of read('expectations.json').steps) {
    const records = input.records.filter(
      (record) => record.kind === 'header' || record.revision <= step.afterRevision,
    );
    const ids = new Set(records.map((record) => record.projectChangeId).filter(Boolean));
    const state = replayVisual({
      ...input,
      records,
      changes: input.changes.filter((change) => ids.has(change.id)),
    });
    assert.equal(state.document.revision, step.afterRevision);
    assert.equal(state.project.revision, step.projectRevision);
    assert.equal(state.tokens.revision, step.tokenRevision);
    assert.equal(state.definitions.revision, step.definitionRevision);
  }
});

test('accepted extraction before-image restores exact authored subtree and redo identities', () => {
  const input = loadVisualFixture(),
    history = read('extraction-history.json');
  const undo = replayVisual({
    ...input,
    records: [...input.records, ...history.pageTransactions.slice(0, 2)],
    changes: [...input.changes, ...history.projectChanges.slice(0, 2)],
  });
  const before = history.pageTransactions[1].action.operations[0].subtree;
  assert.deepEqual(
    undo.document.nodes.filter((node) => before.nodeIds.includes(node.id)),
    before.nodes,
  );
  assert.equal(
    undo.definitions.definitions.some((def) => def.id === 'definition.banner'),
    false,
  );
  const redo = replayVisual({
    ...input,
    records: [...input.records, ...history.pageTransactions],
    changes: [...input.changes, ...history.projectChanges],
  });
  assert.equal(redo.document.revision, 20);
  assert.equal(redo.project.revision, 'p9');
  assert.deepEqual(
    redo.definitions.definitions.find((def) => def.id === 'definition.banner'),
    { ...read('banner.definition.json'), label: 'Frame' },
  );
});

const hostile = [
  [
    'stale page revision',
    (input) => {
      input.records[2].expectedRevision = 0;
    },
  ],
  [
    'foreign operation owner',
    (input) => {
      input.records[3].action.operations[0].owner.compositionId = 'composition.button';
    },
  ],
  [
    'source revision mismatch',
    (input) => {
      input.changes[0].sourceChanges[0].expectedRevision = 'stale';
    },
  ],
  [
    'missing dependency selection',
    (input) => {
      input.changes[0].dependencyUpdates = [];
    },
  ],
  [
    'unconsumed coordinated change',
    (input) => {
      delete input.records[8].projectChangeId;
    },
  ],
  [
    'wrong correspondence mapping',
    (input) => {
      const entries = input.changes[3].correspondence[0].entries;
      [entries[0].bodyNodeId, entries[1].bodyNodeId] = [entries[1].bodyNodeId, entries[0].bodyNodeId];
    },
  ],
  [
    'definition body no longer matches original',
    (input) => {
      input.changes[3].sourceChanges[0].operations[0].definition.body.nodes[1].content = 'Different';
    },
  ],
  [
    'scoped token applied to text foreground',
    (input) => {
      input.records[12].action.operations[0].binding.path = 'action-bg-primary';
    },
  ],
  [
    'reused identity',
    (input) => {
      input.records[5].action.operations[0].node.id = 'node.banner';
    },
  ],
  [
    'participant actor mismatch',
    (input) => {
      input.changes[0].actor.id = 'other';
    },
  ],
];
for (const [name, mutate] of hostile)
  test(name + ' refuses without mutating proposed inputs', () => {
    const input = loadVisualFixture();
    mutate(input);
    const before = structuredClone(input);
    assert.throws(() => replayVisual(input));
    assert.deepEqual(input, before);
  });

test('forged inverse authored before-image refuses', () => {
  const input = loadVisualFixture(),
    history = read('extraction-history.json');
  history.pageTransactions[1].action.operations[0].subtree.nodes[0].properties['transform.translation.x'] = {
    kind: 'literal',
    valueType: 'dimension',
    value: { value: 0, unit: 'px' },
  };
  const proposal = {
    ...input,
    records: [...input.records, ...history.pageTransactions.slice(0, 2)],
    changes: [...input.changes, ...history.projectChanges.slice(0, 2)],
  };
  const before = structuredClone(proposal);
  assert.throws(() => replayVisual(proposal), /before-image/);
  assert.deepEqual(proposal, before);
});

test('undo cannot cite a different page or project history entry', () => {
  for (const scope of ['page', 'project']) {
    const input = loadVisualFixture(),
      history = read('extraction-history.json');
    if (scope === 'page') history.pageTransactions[0].action.history.ofTransactionId = 'tx.extractBanner';
    else history.projectChanges[0].history.ofProjectChangeId = 'change.banner';
    assert.throws(
      () =>
        replayVisual({
          ...input,
          records: [...input.records, history.pageTransactions[0]],
          changes: [...input.changes, history.projectChanges[0]],
        }),
      /Invalid compensation target/,
    );
  }
});

test('an explicit versioned body exposure turns the chosen nested use into a Button', () => {
  const adapter = JSON.parse(readFileSync(new URL('../banner.json', import.meta.url)));
  const fixture = loadVisualFixture();
  const first = banner(fixture, adapter);
  assert.equal(first.root.children[1].design.radius, 12);
  assert.equal(first.root.children[1].id, 'node.banner/body.bannerButton');
  for (const [change, error] of [
    [(v) => (v.binding.definition.version = 'example-v2'), /unmapped visual definition/],
    [(v) => (v.binding.labelNodeId = 'body.bannerTitle'), /incompatible label/],
    [(v) => (v.binding.backgroundPaintId = 'paint.foreground'), /unsupported paint/],
    [(v) => (v.plan.dependencyRevisions[0].revision = 't2'), /wrong visual dependency/],
    [(v) => (v.plan.documentRevision = 16), /wrong visual revision/],
    [(v) => (v.binding.component = 'Text'), /schema/],
  ]) {
    const bad = structuredClone(adapter);
    change(bad);
    assert.throws(() => banner(fixture, bad), error);
  }
});
test('a correctly cited undo with a different label still fails', () => {
  const input = loadVisualFixture(),
    history = read('extraction-history.json');
  history.pageTransactions[0].action.operations[0].label = 'Other';
  assert.throws(
    () =>
      replayVisual({
        ...input,
        records: [...input.records, history.pageTransactions[0]],
        changes: [...input.changes, history.projectChanges[0]],
      }),
    /Visual inverse/,
  );
});

test('an insertion with an unsupported slot never falls back to ordinary children', () => {
  const input = loadVisualFixture();
  input.records[3].action.operations[0].destination.slotId = 'slot.nonexistent';
  const before = structuredClone(input);
  assert.throws(() => replayVisual(input), /Unsupported insertion destination/);
  assert.deepEqual(input, before);
});

test('clipping survives visual extraction on both the root and the nested placement', () => {
  for (const clipContent of [true, false]) {
    const input = loadVisualFixture();
    for (const i of [1, 4]) input.records[i].action.operations[0].root.clipContent = clipContent;
    for (const change of input.changes)
      for (const source of change.sourceChanges)
        for (const op of source.operations)
          if (op.kind === 'create-definition') op.definition.body.nodes[0].clipContent = clipContent;
    const result = banner(input);
    assert.equal(result.root.clipContent, clipContent);
    assert.equal(result.root.children[1].clipContent, clipContent);
  }
});
