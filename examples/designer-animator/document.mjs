import { isDeepStrictEqual as same } from 'node:util';
import { validate } from './schema.mjs';
import { inspectGraph, check } from './graph.mjs';

function apply(document, operation, state, history) {
  const op = operation;
  const composition = document.compositions.find((c) => c.id === op.owner.compositionId);
  check(composition, 'unknown composition');
  function local(id) {
    check(composition.nodeIds.includes(id), 'foreign node ' + id);
    return document.nodes.find((n) => n.id === id);
  }
  const node = op.nodeId && local(op.nodeId);
  switch (op.kind) {
    case 'rename-node':
      node.label = op.label;
      break;
    case 'replace-text':
      check(node.kind === 'text', 'expected text');
      node.content = op.content;
      break;
    case 'set-binding':
    case 'reset-binding': {
      const address = op.address;
      const target = local(address.nodeId);
      check(!address.partId && ['property', 'parameter'].includes(address.kind), 'unsupported address');
      const fields = address.kind === 'parameter' ? target.parameterBindings : target.properties;
      const key = address.parameterId ?? address.property;
      check(fields && !Object.hasOwn(Object.prototype, key), 'invalid address ' + key);
      if (op.kind === 'set-binding') fields[key] = op.binding;
      else {
        check(Object.hasOwn(fields, key), 'missing binding ' + key);
        delete fields[key];
      }
      break;
    }
    case 'supply-slot':
    case 'reset-slot': {
      check(node.kind === 'component-instance', 'expected instance');
      const index = node.slotBindings.findIndex((s) => s.slotId === op.slotId);
      if (index >= 0) {
        for (const id of node.slotBindings[index].nodeIds) state.detached.add(id);
        node.slotBindings.splice(index, 1);
      }
      if (op.kind === 'supply-slot') {
        for (const id of op.nodeIds) {
          local(id);
          state.detached.delete(id);
        }
        node.slotBindings.splice(index < 0 ? node.slotBindings.length : index, 0, {
          slotId: op.slotId,
          nodeIds: op.nodeIds,
        });
      } else check(index >= 0, 'missing slot');
      break;
    }
    case 'insert-node':
    case 'insert-instance': {
      const { parentNodeId, index } = op.destination;
      const parent = local(parentNodeId);
      check(
        parent.kind === 'frame' && index <= parent.children.length && !op.destination.slotId,
        'invalid destination',
      );
      check(!state.used.has(op.node.id) || history.kind === 'redo', 'reused identity ' + op.node.id);
      check(op.kind !== 'insert-instance' || op.node.kind === 'component-instance', 'expected instance');
      state.used.add(op.node.id);
      document.nodes.push(op.node);
      composition.nodeIds.push(op.node.id);
      parent.children.splice(index, 0, { nodeId: op.node.id });
      break;
    }
    case 'remove-inserted-node': {
      const insert = state.entries.get(op.insertTransactionId);
      check(
        history.kind === 'undo' &&
          op.insertTransactionId === history.ofTransactionId &&
          insert?.operations.some(
            (o) => ['insert-node', 'insert-instance'].includes(o.kind) && o.node.id === op.nodeId,
          ),
        'wrong insertion',
      );
      for (const parent of document.nodes)
        parent.children = parent.children.filter((c) => c.nodeId !== node.id);
      document.nodes = document.nodes.filter((n) => n.id !== node.id);
      composition.nodeIds = composition.nodeIds.filter((id) => id !== node.id);
      break;
    }
    case 'add-track':
    case 'remove-track':
    case 'edit-keyframe':
    case 'add-keyframe':
    case 'remove-keyframe': {
      const sceneId = op.sceneId ?? op.track.sceneId;
      check(
        document.scenes.some((s) => s.id === sceneId && s.compositionId === composition.id),
        'foreign scene',
      );
      if (op.kind === 'add-track') {
        // The operation contains no index. Recover the exact pre-removal timeline row.
        const order = state.entries.get(history.ofTransactionId)?.trackOrder;
        const position = order?.indexOf(op.track.id) ?? -1;
        document.tracks.splice(position < 0 ? document.tracks.length : position, 0, op.track);
        break;
      }
      const track = document.tracks.find((t) => t.id === op.trackId && t.sceneId === sceneId);
      check(track, 'foreign track');
      if (op.kind === 'add-keyframe') track.keyframes.push(op.keyframe);
      else if (op.kind !== 'remove-track') {
        const i = track.keyframes.findIndex((k) => k.id === (op.keyframeId ?? op.keyframe.id));
        check(i >= 0, 'unknown keyframe');
        if (op.kind === 'edit-keyframe') track.keyframes[i] = op.keyframe;
        else track.keyframes.splice(i, 1);
      }
      if (op.kind === 'remove-track' || !track.keyframes.length)
        document.tracks = document.tracks.filter((t) => t.id !== track.id);
      break;
    }
    default:
      throw Error('Unsupported page operation ' + op.kind);
  }
}

// Compensation restores authored ordering, including timeline rows.
function snapshot(document) {
  const { revision: _revision, ...authored } = document;
  return structuredClone(authored);
}

export function parsePage(text) {
  if (!text.endsWith('\n')) throw Error('Incomplete page record');
  return text
    .slice(0, -1)
    .split('\n')
    .map((line) => JSON.parse(line));
}

export function replay(records, context, revision = records.length - 1) {
  const header = validate('page-record', records[0]);
  check(
    header.kind === 'header' &&
      context.project.id === header.projectId &&
      context.project.pages.some((p) => p.id === header.pageId),
    'page identity',
  );
  check(Number.isSafeInteger(revision) && revision >= 1 && revision < records.length, 'unavailable revision');
  const state = { entries: new Map(), used: new Set(), detached: new Set() };
  const ids = new Set();
  const undo = [],
    redo = [];
  let document;
  for (let i = 1; i <= revision; i++) {
    const tx = validate('page-record', structuredClone(records[i]));
    const { transactionId: id, action } = tx;
    check(
      tx.kind === 'transaction' && tx.expectedRevision === i - 1 && tx.revision === i,
      'stale revision ' + i,
    );
    check(!state.entries.has(id), 'duplicate transaction ' + id);
    if (i === 1) {
      check(!tx.projectChangeId && action.kind === 'initialize', 'expected initialization');
      document = action.document;
      check(
        document.revision === i &&
          document.pageId === header.pageId &&
          document.projectId === header.projectId,
        'wrong initial document',
      );
      state.used = new Set(document.nodes.map((n) => n.id));
      state.entries.set(id, { operations: [] });
    } else {
      check(action.kind === 'edit' && !tx.projectChangeId, 'expected standalone edit');
      const { history, operations } = action;
      const before = snapshot(document);
      const trackOrder = document.tracks.map((t) => t.id);
      const target = state.entries.get(history.ofTransactionId);
      if (history.kind === 'edit') redo.length = 0;
      else {
        const stack = history.kind === 'undo' ? undo : redo;
        check(target && stack.pop() === history.ofTransactionId, 'history conflict');
      }
      for (const op of operations) {
        check(!ids.has(op.id), 'duplicate operation ' + op.id);
        ids.add(op.id);
        apply(document, op, state, history);
      }
      if (target) check(same(snapshot(document), target.before), 'inexact compensation');
      (history.kind === 'undo' ? redo : undo).push(id);
      state.entries.set(id, { before, operations, trackOrder });
      document.revision = i;
    }
    validate('document', document);
    inspectGraph(document, context, state.detached);
  }
  return document;
}

export function edit(records, context, transactionId, operations, history = { kind: 'edit' }) {
  const revision = records.length;
  const next = [
    ...records,
    {
      kind: 'transaction',
      transactionId,
      expectedRevision: revision - 1,
      revision,
      actor: { kind: 'human', id: 'author.local' },
      action: { kind: 'edit', operations, history },
    },
  ];
  replay(next, context);
  return next;
}
