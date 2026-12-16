import { readFileSync } from 'node:fs';
import { isDeepStrictEqual as equal } from 'node:util';
import { resolveTokens } from '../tokens/index.mjs';
import { validate } from '../schema.mjs';
const copy = structuredClone;
const assert = (condition, message) => {
  if (!condition) throw new Error(message);
};
const unique = (items, name) => assert(new Set(items).size === items.length, 'Duplicate ' + name);
const find = (items, id) => {
  const item = items.find((value) => value.id === id);
  assert(item, 'Missing identity ' + id);
  return item;
};
const translation = (key) => key.startsWith('transform.translation.');
const zero = () => ({ kind: 'literal', valueType: 'dimension', value: { value: 0, unit: 'px' } });

/** Loads initial inputs and proposed operations, never the expected final snapshots. */
export function loadVisualFixture(
  folder = new URL(
    '../../../packages/ds-contracts/document-model/examples/visual-authoring/',
    import.meta.url,
  ),
) {
  const read = (name) => JSON.parse(readFileSync(new URL(name, folder), 'utf8'));
  return {
    project: read('initial-project.json'),
    document: read('initial-document.json'),
    tokens: read('initial-tokens.json'),
    definitions: read('initial-definitions.json'),
    records: readFileSync(new URL('page.jsonl', folder), 'utf8').trim().split('\n').map(JSON.parse),
    changes: read('project-changes.json'),
  };
}
function resolveDefinition(state, ref) {
  assert(ref.sourceId === state.definitions.id, 'Unknown definition source');
  const def = find(state.definitions.definitions, ref.definitionId);
  assert(def.version === ref.version, 'Definition version mismatch');
  return def;
}
function bind(state, node, address, binding) {
  assert(!address.partId, 'Unsupported part address');
  if (binding.kind === 'token') {
    const token = state.tokens.tokens[binding.path];
    assert(
      binding.sourceId === state.tokens.id && token?.$type === binding.valueType,
      'Missing or incompatible token',
    );
    const scope = token.$extensions?.['org.full-stack-ds.editor']?.eligibility;
    const def = node.definitionRef ? resolveDefinition(state, node.definitionRef) : undefined;
    const effective = def ? find(def.body.nodes, def.body.rootNodeId) : node;
    const role =
      address.kind === 'paint'
        ? effective.kind === 'text'
          ? 'foreground'
          : 'fill'
        : address.kind === 'corner'
          ? 'radius'
          : address.property;
    assert(
      !scope ||
        ((!scope.roles || scope.roles.includes(role)) &&
          (!scope.nodeKinds || scope.nodeKinds.includes(effective.kind))),
      'Token eligibility refused',
    );
  }
  if (address.kind === 'property') node.properties[address.property] = copy(binding);
  else if (address.kind === 'corner') {
    assert(node.corners, 'Missing corners');
    node.corners[address.property] = copy(binding);
  } else if (address.kind === 'paint')
    find(node.fills ?? [], address.paintId)[address.property] = copy(binding);
  else throw new Error('Unsupported address ' + address.kind);
}
function subtree(nodes, rootNodeId) {
  const result = [];
  const visit = (id) => {
    assert(!result.some((n) => n.id === id), 'Repeated structural child or cycle');
    const node = find(nodes, id);
    result.push(copy(node));
    for (const edge of node.children) visit(edge.nodeId);
  };
  visit(rootNodeId);
  return { rootNodeId, nodeIds: result.map((n) => n.id), nodes: result };
}
function graph(state) {
  const doc = state.document;
  unique(
    doc.nodes.map((n) => n.id),
    'page node',
  );
  unique(
    doc.compositions.map((c) => c.id),
    'composition',
  );
  const owners = [];
  resolveTokens(state.tokens.tokens);
  const sources = state.project.sources;
  unique(
    sources.map((s) => s.id),
    'manifest source',
  );
  for (const source of [state.definitions, state.tokens])
    assert(find(sources, source.id).revision === source.revision, 'Manifest revision mismatch');
  for (const composition of doc.compositions) {
    unique(composition.nodeIds, 'member');
    assert(
      equal([...subtree(doc.nodes, composition.rootNodeId).nodeIds].sort(), [...composition.nodeIds].sort()),
      'Composition membership mismatch',
    );
    owners.push(...composition.nodeIds);
  }
  unique(owners, 'node owner');
  assert(equal(owners.sort(), doc.nodes.map((n) => n.id).sort()), 'Unowned page node');
  unique(
    state.definitions.definitions.map((d) => d.id),
    'definition',
  );
  for (const def of state.definitions.definitions)
    if (def.body) {
      unique(
        def.body.nodes.map((n) => n.id),
        'body node',
      );
      const reached = subtree(def.body.nodes, def.body.rootNodeId).nodeIds;
      assert(
        equal([...reached].sort(), [...def.body.nodeIds].sort()) && reached.length === def.body.nodes.length,
        'Definition body membership mismatch',
      );
    }
  const visit = (ref, stack = []) => {
    const def = resolveDefinition(state, ref);
    assert(!stack.includes(def.id), 'Recursive definition');
    for (const node of def.body?.nodes ?? [])
      if (node.definitionRef) visit(node.definitionRef, [...stack, def.id]);
  };
  const scan = (value) => {
    if (!value || typeof value !== 'object') return;
    if (value.kind === 'token')
      assert(
        value.sourceId === state.tokens.id && state.tokens.tokens[value.path]?.$type === value.valueType,
        'Dangling token',
      );
    if (value.definitionRef) visit(value.definitionRef);
    for (const child of Object.values(value)) scan(child);
  };
  scan(doc.nodes);
  scan(state.definitions.definitions);
}
function sourceOperations(state, change, accepted) {
  unique(
    change.sourceChanges.map((c) => c.sourceId),
    'source participant',
  );
  unique(
    change.dependencyUpdates.map((c) => c.sourceId),
    'dependency selection',
  );
  assert(change.sourceChanges.length === change.dependencyUpdates.length, 'Incomplete dependency selection');
  for (const update of change.sourceChanges) {
    const source = update.kind === 'tokens' ? state.tokens : state.definitions;
    const manifest = find(state.project.sources, update.sourceId);
    const selection = change.dependencyUpdates.find((d) => d.sourceId === update.sourceId);
    assert(
      source.id === update.sourceId &&
        source.revision === update.expectedRevision &&
        manifest.revision === update.expectedRevision,
      'Stale source revision',
    );
    assert(
      selection?.fromRevision === update.expectedRevision &&
        selection.toRevision === update.revision &&
        update.revision !== update.expectedRevision,
      'Missing dependency update',
    );
    unique(
      update.operations.map((o) => o.id),
      'source operation',
    );
    for (const op of update.operations) {
      if (op.kind === 'create-token') {
        assert(!Object.hasOwn(source.tokens, op.name), 'Token collision');
        source.tokens[op.name] = copy(op.token);
      } else if (op.kind === 'create-definition') {
        assert(!source.definitions.some((d) => d.id === op.definition.id), 'Definition collision');
        source.definitions.push(copy(op.definition));
      } else if (op.kind === 'rename-definition') find(source.definitions, op.definitionId).label = op.label;
      else if (op.kind === 'set-definition-binding') {
        const def = find(source.definitions, op.definitionId);
        bind(state, find(def.body.nodes, op.address.nodeId), op.address, op.binding);
      } else if (op.kind === 'remove-created-definition' || op.kind === 'remove-created-token') {
        const original = accepted.get(op.createdByProjectChangeId);
        assert(change.history.kind === 'undo' && original, 'Inverse lacks accepted creation');
        assert(
          original.sourceChanges
            .flatMap((c) => c.operations)
            .some((o) =>
              op.kind === 'remove-created-token'
                ? o.kind === 'create-token' && o.name === op.name
                : o.kind === 'create-definition' && o.definition.id === op.definitionId,
            ),
          'Creation identity mismatch',
        );
        if (op.kind === 'remove-created-token') {
          assert(Object.hasOwn(source.tokens, op.name), 'Missing token');
          delete source.tokens[op.name];
        } else {
          find(source.definitions, op.definitionId);
          source.definitions = source.definitions.filter((d) => d.id !== op.definitionId);
        }
      } else throw new Error('Unsupported source operation ' + op.kind);
    }
    source.revision = update.revision;
    manifest.revision = update.revision;
  }
}
function pageOperation(state, op, change, history) {
  const doc = state.document;
  assert(op.owner.kind === 'composition', 'Unsupported owner');
  if (op.kind === 'create-composition') {
    assert(
      op.owner.compositionId === op.composition.id &&
        op.composition.rootNodeId === op.root.id &&
        equal(op.composition.nodeIds, [op.root.id]),
      'Creation owner mismatch',
    );
    assert(
      !doc.compositions.some((c) => c.id === op.composition.id) &&
        !doc.nodes.some((n) => n.id === op.root.id),
      'Creation identity collision',
    );
    doc.compositions.push(copy(op.composition));
    doc.nodes.push(copy(op.root));
    return;
  }
  const composition = find(doc.compositions, op.owner.compositionId);
  const id = op.nodeId ?? op.address?.nodeId ?? op.destination?.parentNodeId;
  assert(composition.nodeIds.includes(id), 'Foreign node owner');
  const node = find(doc.nodes, id);
  if (op.kind === 'insert-node' || op.kind === 'insert-instance') {
    assert(
      node.kind === 'frame' && !Object.hasOwn(op.destination, 'slotId'),
      'Unsupported insertion destination',
    );
    assert(!doc.nodes.some((n) => n.id === op.node.id), 'Node identity collision');
    assert(
      Number.isInteger(op.destination.index) &&
        op.destination.index >= 0 &&
        op.destination.index <= node.children.length,
      'Invalid insertion index',
    );
    node.children.splice(op.destination.index, 0, { nodeId: op.node.id });
    doc.nodes.push(copy(op.node));
    composition.nodeIds.push(op.node.id);
  } else if (op.kind === 'rename-node') node.label = op.label;
  else if (op.kind === 'replace-text') {
    assert(node.kind === 'text', 'Expected text');
    node.content = op.content;
  } else if (op.kind === 'set-binding') {
    assert(node.kind !== 'definition-placement', 'Definition owns appearance');
    bind(state, node, op.address, op.binding);
  } else if (op.kind === 'set-corners') node.corners = copy(op.corners);
  else if (op.kind === 'set-layout') node.layout = copy(op.layout);
  else if (op.kind === 'set-paint') {
    node.fills ??= [];
    const index = node.fills.findIndex((p) => p.id === op.paint.id);
    if (index < 0) node.fills.push(copy(op.paint));
    else node.fills[index] = copy(op.paint);
  } else if (op.kind === 'extract-definition') {
    assert(
      change?.sourceChanges.some((s) =>
        s.operations.some(
          (o) => o.kind === 'create-definition' && o.definition.id === op.definitionRef.definitionId,
        ),
      ) && node.kind === 'frame',
      'Extraction requires coordinated frame',
    );
    assert(doc.tracks.length === 0, 'Animated extraction unsupported');
    const receipt = find(change.correspondence, op.correspondenceId),
      original = subtree(doc.nodes, node.id),
      def = resolveDefinition(state, op.definitionRef);
    assert(
      receipt.compositionId === composition.id &&
        receipt.oldRootNodeId === node.id &&
        receipt.retainedPlacementId === node.id &&
        equal(receipt.definitionRef, op.definitionRef),
      'Extraction receipt ownership mismatch',
    );
    assert(
      receipt.entries.every((e) => !doc.nodes.some((n) => n.id === e.bodyNodeId)),
      'Body identities must be fresh',
    );
    unique(
      receipt.entries.map((e) => e.oldNodeId),
      'old correspondence',
    );
    unique(
      receipt.entries.map((e) => e.bodyNodeId),
      'body correspondence',
    );
    assert(
      equal(receipt.entries.map((e) => e.oldNodeId).sort(), [...original.nodeIds].sort()),
      'Incomplete correspondence',
    );
    const mapping = new Map(receipt.entries.map((e) => [e.oldNodeId, e.bodyNodeId]));
    const bodyNodes = original.nodes.map((old) => {
      const body = copy(old);
      body.id = mapping.get(old.id);
      body.children = old.children.map((c) => ({ ...c, nodeId: mapping.get(c.nodeId) }));
      if (old.id === node.id) {
        for (const key of Object.keys(body.properties)) if (translation(key)) delete body.properties[key];
        body.properties['transform.translation.x'] = zero();
        body.properties['transform.translation.y'] = zero();
      }
      return body;
    });
    assert(
      equal(def.body, {
        rootNodeId: mapping.get(node.id),
        nodeIds: bodyNodes.map((n) => n.id),
        nodes: bodyNodes,
      }),
      'Extraction body differs from authored subtree',
    );
    history.set(change.id, { beforeRevision: doc.revision, subtree: original, receipt: copy(receipt) });
    const placement = {
      id: node.id,
      kind: 'definition-placement',
      label: node.label,
      defaultProfileRef: copy(node.defaultProfileRef),
      properties: Object.fromEntries(Object.entries(node.properties).filter(([key]) => translation(key))),
      children: [],
      definitionRef: copy(op.definitionRef),
    };
    doc.nodes = doc.nodes
      .filter((n) => n.id === node.id || !original.nodeIds.includes(n.id))
      .map((n) => (n.id === node.id ? placement : n));
    composition.nodeIds = composition.nodeIds.filter(
      (member) => member === node.id || !original.nodeIds.includes(member),
    );
  } else if (op.kind === 'restore-extracted-subtree') {
    const saved = history.get(op.extractionProjectChangeId);
    assert(
      saved &&
        saved.beforeRevision === op.beforeRevision &&
        equal(saved.subtree, op.subtree) &&
        saved.receipt.id === op.correspondenceId &&
        saved.receipt.compositionId === composition.id,
      'Untrusted extraction before-image',
    );
    assert(
      node.kind === 'definition-placement' && equal(node.definitionRef, op.definitionRef),
      'Restoration placement mismatch',
    );
    assert(
      equal(
        change.correspondence.find((r) => r.id === op.correspondenceId),
        saved.receipt,
      ),
      'Restoration correspondence mismatch',
    );
    assert(
      node.label === saved.subtree.nodes[0].label &&
        equal(
          node.properties,
          Object.fromEntries(
            Object.entries(saved.subtree.nodes[0].properties).filter(([key]) => translation(key)),
          ),
        ),
      'Placement changed after extraction',
    );
    doc.nodes.splice(doc.nodes.indexOf(node), 1, ...copy(op.subtree.nodes));
    composition.nodeIds.splice(composition.nodeIds.indexOf(node.id), 1, ...op.subtree.nodeIds);
  } else throw new Error('Unsupported page operation ' + op.kind);
}
/** Pure in-memory replay: refusal leaves every caller-owned input unchanged. */
export function replayVisual({ project, document, tokens, definitions, records, changes = [] }) {
  const state = copy({ project, document, tokens, definitions }),
    accepted = new Map(),
    history = new Map(),
    transactionIds = new Set(),
    used = new Set();
  const undo = [],
    redo = [];
  const check = () => {
    validate('project', state.project);
    validate('document', state.document);
    validate('authoring-token', state.tokens);
    validate('definition-source', state.definitions);
    graph(state);
  };
  check();
  assert(records.length && records[0].kind === 'header', 'Missing page header');
  for (const record of records) validate('page-record', record);
  const header = records[0];
  assert(
    header.projectId === project.id &&
      header.pageId === document.pageId &&
      document.projectId === project.id &&
      header.initialRevision === document.revision,
    'Header identity or revision mismatch',
  );
  unique(
    changes.map((c) => c.id),
    'project change',
  );
  for (const change of changes) validate('project-change', change);
  for (const tx of records.slice(1)) {
    assert(tx.kind === 'transaction' && tx.action.kind === 'edit', 'Unsupported page record');
    assert(!transactionIds.has(tx.transactionId), 'Duplicate transaction');
    transactionIds.add(tx.transactionId);
    assert(
      tx.expectedRevision === state.document.revision && tx.revision === tx.expectedRevision + 1,
      'Stale page revision',
    );
    const change = tx.projectChangeId ? find(changes, tx.projectChangeId) : undefined;
    const action = tx.action.history;
    const authored = () =>
      copy({
        nodes: [...state.document.nodes].sort((a, b) => a.id.localeCompare(b.id)),
        compositions: state.document.compositions,
        tokens: state.tokens.tokens,
        definitions: state.definitions.definitions,
      });
    const previous = authored();
    let target;
    if (action.kind === 'edit') redo.length = 0;
    else {
      target = (action.kind === 'undo' ? undo : redo).pop();
      assert(
        target && target.tx === action.ofTransactionId && target.change === change?.history.ofProjectChangeId,
        'Invalid compensation target',
      );
      assert(
        change &&
          tx.action.operations.length === 1 &&
          ['extract-definition', 'restore-extracted-subtree', 'rename-node'].includes(
            tx.action.operations[0].kind,
          ),
        'Unsupported visual compensation',
      );
    }
    (action.kind === 'undo' ? redo : undo).push({ tx: tx.transactionId, change: change?.id, previous });
    if (change) {
      assert(
        !used.has(change.id) &&
          change.projectId === project.id &&
          change.expectedProjectRevision === state.project.revision &&
          change.projectRevision !== change.expectedProjectRevision,
        'Stale project revision',
      );
      assert(
        equal(change.actor, tx.actor) && change.history.kind === tx.action.history.kind,
        'Participant actor or history mismatch',
      );
      assert(
        equal(change.pageTransactions, [
          {
            pageId: document.pageId,
            transactionId: tx.transactionId,
            expectedRevision: tx.expectedRevision,
            revision: tx.revision,
          },
        ]),
        'Incomplete page participants',
      );
      sourceOperations(state, change, accepted);
    }
    unique(
      tx.action.operations.map((op) => op.id),
      'operation',
    );
    for (const op of tx.action.operations) pageOperation(state, op, change, history);
    if (target) assert(equal(authored(), target.previous), 'Visual inverse did not restore authored state');
    state.document.revision = tx.revision;
    if (change) {
      state.project.revision = change.projectRevision;
      accepted.set(change.id, change);
      used.add(change.id);
    }
    check();
  }
  assert(used.size === changes.length, 'Unconsumed project change');
  return { ...state, correspondence: [...history.values()].map((entry) => entry.receipt) };
}
