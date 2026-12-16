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
import { emit } from './emit.mjs';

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
function publish(dir, base, next, guard) {
  const path = join(dir, '.designer-pending');
  const names = files.map((f) => join(dir, f));
  const tmp = names.map((f) => f + '.' + randomUUID());
  let cleanup = true;
  writeFileSync(path, json({ previous: base, next }), { flag: 'wx', flush: true, mode: 0o600 });
  try {
    next.forEach((s, i) => writeFileSync(tmp[i], s, { flag: 'wx', flush: true }));
    guard();
    check(
      signature(read(dir)) === signature(base),
      'Project conflict. Review the files on disk before reloading.',
    );
    renameSync(tmp[0], names[0]);
    cleanup = false;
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
    check(signature(read(dir)) === signature(next), 'Conflict after publication');
    cleanup = true;
  } finally {
    if (cleanup) {
      for (const p of tmp) if (existsSync(p)) unlinkSync(p);
      unlinkSync(path);
    }
  }
}
export function session(folder, guard = () => {}) {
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
    bytes(source)[1] === base[1],
    'Design.vue differs from design.json. Resolve the external edit first.',
  );
  let review,
    selected,
    serial = 0;
  const past = [],
    future = [];
  const state = () => ({
    ...project(source),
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
      return { ...state(), review: { id: review.id, before: base[1], after: next[1], json: next[0] } };
    }
    if (op.kind === 'apply') {
      check(review && review.id === op.review, 'Review the current changes first');
      publish(dir, base, review.next, verify);
      base = review.next;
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
