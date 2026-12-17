import {
  readFileSync,
  writeFileSync,
  lstatSync,
  renameSync,
  unlinkSync,
  realpathSync,
  existsSync,
} from 'node:fs';
import { join } from 'node:path';
import { randomUUID } from 'node:crypto';
import { parse, compileScript } from 'vue/compiler-sfc';
import { check } from '../graph.mjs';
import { digest } from '../store.mjs';
import { blank, edit, project } from './model.mjs';
import { emit, matchesEmbeddedRenderer } from './emit.mjs';

const json = (s) => JSON.stringify(s, null, 2) + '\n';
export const files = ['design.json', 'Design.vue'];
const signature = (pair) => digest(JSON.stringify(pair));
function bytes(source) {
  const code = emit(project(source));
  const { descriptor, errors } = parse(code, { filename: files[1] });
  check(!errors.length, 'Invalid Vue component');
  compileScript(descriptor, { id: 'design', inlineTemplate: true });
  return [json(source), code];
}
function read(dir) {
  return files.map((f) => {
    const path = join(dir, f);
    const stat = lstatSync(path);
    check(
      stat.isFile() && stat.nlink === 1 && stat.size < 1024 * 1024,
      'Expected a small regular project file',
    );
    return readFileSync(path, 'utf8');
  });
}
export function initialize(dir) {
  const pair = bytes(blank());
  check(
    files.every((f) => !existsSync(join(dir, f))),
    'Project already exists',
  );
  files.forEach((f, i) => writeFileSync(join(dir, f), pair[i], { flag: 'wx' }));
}

// Two renames are not a filesystem transaction. Serialize cooperating publishers,
// stage both files before replacing either, restore a failed second write only
// when the first is still ours. An interrupted publish leaves a recovery lock.
function publish(dir, base, next, guard, checkpoint = () => {}) {
  const path = join(dir, '.designer-pending');
  const names = files.map((f) => join(dir, f));
  const tmp = names.map((f) => f + '.' + randomUUID());
  let cleanup = true;
  writeFileSync(path, json({ previous: base, next }), { flag: 'wx', flush: true, mode: 0o600 });
  checkpoint('prepared');
  try {
    next.forEach((s, i) => writeFileSync(tmp[i], s, { flag: 'wx', flush: true }));
    checkpoint('staged');
    guard();
    check(
      signature(read(dir)) === signature(base),
      'Project conflict. Review the files on disk before reloading.',
    );
    renameSync(tmp[0], names[0]);
    cleanup = false;
    checkpoint('source');
    try {
      check(read(dir)[1] === base[1], 'Code changed during publication');
      renameSync(tmp[1], names[1]);
    } catch (error) {
      check(read(dir)[0] === next[0], 'Conflict during recovery');
      writeFileSync(tmp[0], base[0], { flag: 'wx', flush: true });
      renameSync(tmp[0], names[0]);
      cleanup = true;
      throw error;
    }
    checkpoint('code');
    check(signature(read(dir)) === signature(next), 'Conflict after publication');
    checkpoint('verified');
    cleanup = true;
  } finally {
    if (cleanup) {
      for (const p of tmp) if (existsSync(p)) unlinkSync(p);
      unlinkSync(path);
    }
  }
}
// Screen exports embed the factory source. Recognize only this exact renderer
// and require every other byte to match a reconstruction from the validated JSON.
function compatibleExport(source, code) {
  const start = code.indexOf('function createStarter(');
  if (start < 0) return false;
  const scoped = code.slice(start, start + 4905);
  if (digest(scoped) === '9958f532945326b067536213498e9afeb16341d267bb43293eb272940ee9b32c') {
    const offset = code.indexOf('function bindSurface(');
    const adapter = offset < 0 ? '' : code.slice(offset, offset + 1022);
    if (adapter && digest(adapter) !== '227639dfd865939276f11a379bfca5c1b407ff4e72788d7ceabf7f1a180ec584')
      return false;
    return matchesEmbeddedRenderer(project(source), code, scoped, adapter);
  }
  const factory = code.slice(start, start + 4728);
  return (
    digest(factory) === 'ad3ea69df6a51d8f5406da98ae303a766c5b1430eafb57a5ff0df0ebbe735a91' &&
    matchesEmbeddedRenderer(project(source), code, factory)
  );
}

export function session(folder, guard = () => {}, options = {}) {
  const dir = realpathSync(folder);
  const verify = () => {
    check(realpathSync(folder) === dir, 'Workspace changed');
    guard();
  };
  verify();
  check(
    !existsSync(join(dir, '.designer-pending')),
    'Interrupted save. Inspect .designer-pending before opening.',
  );
  let base = read(dir);
  let source = JSON.parse(base[0]);
  check(json(source) === base[0], 'Expected canonical design.json. Review external changes before editing.');
  check(
    bytes(source)[1] === base[1] || compatibleExport(source, base[1]),
    'Design.vue differs from design.json. Resolve the external edit first.',
  );
  let review,
    selected,
    serial = 0;
  const past = [],
    future = [];
  const state = () => ({
    ...project(source),
    designerProtocol: 1,
    folder: dir,
    serial,
    selected,
    dirty: json(source) !== base[0],
    undo: !!past.length,
    redo: !!future.length,
  });
  const current = () => ({ source, selected });
  return (op) => {
    if (op.kind === 'read') return state();
    check(op.serial === serial, 'Stale editor request');
    if (op.kind === 'review') {
      verify();
      check(
        signature(read(dir)) === signature(base),
        'Project conflict. Review the files on disk before reloading.',
      );
      const next = bytes(source);
      review = { id: randomUUID(), next };
      return {
        ...state(),
        review: { id: review.id, before: base[1], after: next[1], json: next[0], impact: impact(base, next) },
      };
    }
    if (op.kind === 'apply') {
      check(review && review.id === op.review, 'Review the current changes first');
      publish(dir, base, review.next, verify, options.checkpoint);
      base = review.next;
    } else if (op.kind === 'discard') {
      verify();
      check(
        signature(read(dir)) === signature(base),
        'Project conflict. Preserve pending edits before reconciling.',
      );
      source = JSON.parse(base[0]);
      const restored = project(source);
      selected = restored.layers.some((l) => l.id === selected) ? selected : undefined;
      past.length = 0;
      future.length = 0;
    } else {
      if (op.kind === 'undo' || op.kind === 'redo') {
        const [from, to] = op.kind === 'undo' ? [past, future] : [future, past];
        check(from.length, 'No history');
        const prev = from.at(-1);
        const restored = structuredClone(prev.source);
        restored.document.revision = source.document.revision + 1;
        project(restored);
        to.push(current());
        from.pop();
        source = restored;
        selected = prev.selected;
      } else {
        const change = edit(source, op);
        past.push(current());
        if (past.length > 100) past.shift();
        future.length = 0;
        source = change.source;
        selected =
          change.selection ?? (project(source).layers.some((l) => l.id === selected) ? selected : undefined);
      }
    }
    review = undefined;
    serial++;
    return state();
  };
}

function impact(base, next) {
  const before = JSON.parse(base[0]),
    after = JSON.parse(next[0]);
  const original = new Map(before.document.nodes.map((n) => [n.id, n]));
  const updated = new Map(after.document.nodes.map((n) => [n.id, n]));
  const nodeIds = [...new Set([...original.keys(), ...updated.keys()])].filter(
    (id) =>
      json(original.get(id)) !== json(updated.get(id)) ||
      ['instances', 'edits', 'bindings', 'html', 'locked'].some((key) =>
        key === 'locked'
          ? before.locked.includes(id) !== after.locked.includes(id)
          : json(before[key]?.[id]) !== json(after[key]?.[id]),
      ),
  );
  const tokenPaths = [...new Set([...Object.keys(before.tokens), ...Object.keys(after.tokens)])].filter(
    (path) => json(before.tokens[path]) !== json(after.tokens[path]),
  );
  const previous = project(before).appearance,
    current = project(after).appearance;
  for (const [scope, a, b] of [
    ['night', previous.themes.night, current.themes.night],
    ['layout', previous.layout, current.layout],
  ]) {
    for (const key of Object.keys(b)) if (a[key] !== b[key]) tokenPaths.push(scope + '.' + key);
  }
  for (const [id, fields] of Object.entries(after.bindings ?? {})) {
    if (
      !nodeIds.includes(id) &&
      Object.values(fields).some(
        (b) =>
          b.kind === 'token' &&
          (b.sourceId === 'project.layout'
            ? tokenPaths.includes('layout.' + b.path)
            : tokenPaths.includes(b.path) || tokenPaths.includes('night.' + b.path)),
      )
    )
      nodeIds.push(id);
  }
  // A shared color can change the emitted component without changing its node record.
  const bindings = [...updated.values()]
    .filter((node) =>
      node.fills?.some((fill) => fill.color.kind === 'token' && tokenPaths.includes(fill.color.path)),
    )
    .map((node) => node.id);
  for (const id of bindings) if (!nodeIds.includes(id)) nodeIds.push(id);
  return {
    owner: 'composition',
    files: files.filter((_, i) => base[i] !== next[i]),
    nodeIds,
    instanceIds: nodeIds.filter((id) =>
      [original.get(id), updated.get(id)].some((n) => n?.kind === 'component-instance'),
    ),
    tokenPaths,
  };
}

function pending(dir) {
  const path = join(dir, '.designer-pending');
  const stat = lstatSync(path);
  check(
    stat.isFile() && stat.nlink === 1 && stat.size < 4 * 1024 * 1024,
    'Expected a small regular recovery marker',
  );
  const marker = JSON.parse(readFileSync(path, 'utf8'));
  for (const pair of [marker.previous, marker.next]) {
    check(
      Array.isArray(pair) && pair.length === 2 && pair.every((s) => typeof s === 'string'),
      'Invalid recovery pair',
    );
    const source = JSON.parse(pair[0]);
    check(
      json(source) === pair[0] && signature(bytes(source)) === signature(pair),
      'Invalid recovery source or generated code',
    );
  }
  const current = read(dir);
  check(
    current.every((s, i) => s === marker.previous[i] || s === marker.next[i]),
    'Recovery conflict. Files include external changes; preserve and reconcile them first.',
  );
  return { ...marker, current };
}

// Recovery is an explicit local operation. Reopening never chooses which revision
// to keep. A marker remains through interruption and is removed only after both
// files match the selected, independently validated source and generated pair.
export function inspectRecovery(folder, guard = () => {}) {
  const dir = realpathSync(folder);
  guard();
  const marker = pending(dir);
  return {
    previousRevision: JSON.parse(marker.previous[0]).document.revision,
    nextRevision: JSON.parse(marker.next[0]).document.revision,
    files: files.map((file, i) => ({
      file,
      revision: marker.current[i] === marker.next[i] ? 'next' : 'previous',
    })),
  };
}
export function recover(folder, choice, guard = () => {}, checkpoint = () => {}) {
  const dir = realpathSync(folder);
  const verify = () => {
    check(realpathSync(folder) === dir, 'Workspace changed');
    guard();
  };
  verify();
  check(choice === 'previous' || choice === 'next', 'Choose previous or next recovery revision');
  const marker = pending(dir),
    selected = marker[choice];
  const expected = [...marker.current];
  const temporary = files.map((f) => join(dir, f + '.recovery.' + randomUUID()));
  try {
    selected.forEach((s, i) => writeFileSync(temporary[i], s, { flag: 'wx', flush: true }));
    for (let i = 0; i < files.length; i++) {
      verify();
      check(signature(read(dir)) === signature(expected), 'Recovery conflict before replacement');
      renameSync(temporary[i], join(dir, files[i]));
      expected[i] = selected[i];
      checkpoint(files[i]);
    }
    verify();
    check(signature(read(dir)) === signature(selected), 'Recovery conflict after replacement');
    unlinkSync(join(dir, '.designer-pending'));
    return { choice, revision: JSON.parse(selected[0]).document.revision, files: [...files] };
  } finally {
    for (const path of temporary) if (existsSync(path)) unlinkSync(path);
  }
}
