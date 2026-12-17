import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { initialize, session, files, inspectRecovery, recover } from './host.mjs';

function setup() {
  const folder = mkdtempSync(join(tmpdir(), 'designer-persist-'));
  initialize(folder);
  const read = () => files.map((f) => readFileSync(join(folder, f), 'utf8'));
  const send = session(folder);
  const run = (kind, props = {}) => send({ kind, serial: send({ kind: 'read' }).serial, ...props });
  const frame = run('insert', { type: 'frame', x: 0, y: 0 }).selected;
  const button = run('insert', { type: 'button', x: 12, y: 20, parentId: frame }).selected;
  run('apply', { review: run('review').review.id });
  return { folder, read, run, button, base: read() };
}
function killSave(folder, button, at) {
  const code = `import {session} from ${JSON.stringify(new URL('./host.mjs', import.meta.url).href)};
    const send=session(${JSON.stringify(folder)},()=>{},{checkpoint(stage){if(stage===${JSON.stringify(at)})process.exit(73)}});
    const run=(kind,props={})=>send({kind,serial:send({kind:'read'}).serial,...props});
    run('patch',{id:${JSON.stringify(button)},changes:{content:'Saved after interruption'}});
    run('apply',{review:run('review').review.id});`;
  const child = spawnSync(process.execPath, ['--input-type=module', '-e', code], { encoding: 'utf8' });
  assert.equal(child.status, 73, child.stderr);
}
test('review exposes only affected instance and owned files; discard removes overlays without disk writes', () => {
  const { read, run, button, base } = setup();
  run('patch', { id: button, changes: { content: 'Preview only' } });
  const preview = run('read');
  const review = run('review').review;
  assert.deepEqual(review.impact.files, ['design.json', 'Design.vue']);
  assert.deepEqual(review.impact.instanceIds, [button]);
  assert.deepEqual(review.impact.nodeIds, [button]);
  assert.deepEqual(review.impact.tokenPaths, []);
  assert.equal(review.impact.owner, 'composition');
  assert.deepEqual(read(), base);
  assert.throws(() => run('discard', { serial: preview.serial - 1 }), /Stale/);
  const discarded = run('discard');
  assert.equal(discarded.dirty, false);
  assert.equal(discarded.undo, false);
  assert.equal(discarded.redo, false);
  assert.equal(discarded.layers.find((l) => l.id === button).content, 'Continue');
  assert.deepEqual(read(), base);
  assert.throws(() => run('apply', { review: review.id }), /Review/);
});
test('review attributes a shared paint edit to all bound instances and excludes literal paints', () => {
  const { run, button } = setup();
  const bound = run('duplicate', { id: button }).selected;
  const unbound = run('duplicate', { id: bound }).selected;
  run('patch', { id: unbound, changes: { fill: '#113355' } });
  run('apply', { review: run('review').review.id });
  run('token', { key: 'accent', value: '#445566' });
  const { impact } = run('review').review;
  assert.deepEqual(impact.tokenPaths, ['accent']);
  assert.deepEqual(new Set(impact.instanceIds), new Set([button, bound]));
  assert.deepEqual(impact.files, ['design.json', 'Design.vue']);
});
test('source or buffer conflicts retain pending overlay, preserve disk, and prohibit discard until reconciliation', () => {
  for (const conflict of ['source', 'buffer']) {
    const { folder, button } = setup();
    let dirty = false;
    const send = session(folder, () => {
      if (dirty) throw Error('Unsaved editor buffer');
    });
    const act = (kind, props = {}) => send({ kind, serial: send({ kind: 'read' }).serial, ...props });
    act('patch', { id: button, changes: { content: 'Pending local edit' } });
    const review = act('review').review;
    if (conflict === 'buffer') dirty = true;
    else writeFileSync(join(folder, 'Design.vue'), 'external source changed');
    const disk = files.map((f) => readFileSync(join(folder, f), 'utf8'));
    const before = act('read');
    assert.throws(() => act('apply', { review: review.id }), /conflict|buffer/);
    assert.throws(() => act('discard'), /conflict|buffer/);
    assert.deepEqual(act('read'), before);
    assert.deepEqual(
      files.map((f) => readFileSync(join(folder, f), 'utf8')),
      disk,
    );
    assert.equal(existsSync(join(folder, '.designer-pending')), false);
  }
});
test('each interrupted publication boundary is inspectable and recovers an entire explicitly selected revision', () => {
  const observed = [];
  for (const stage of ['prepared', 'staged', 'source', 'code', 'verified']) {
    for (const choice of ['previous', 'next']) {
      const { folder, button, read, base } = setup();
      killSave(folder, button, stage);
      assert.throws(() => session(folder), /Interrupted/);
      const inspection = inspectRecovery(folder);
      assert.equal(inspection.nextRevision, inspection.previousRevision + 1);
      const marker = JSON.parse(readFileSync(join(folder, '.designer-pending'), 'utf8'));
      assert.deepEqual(marker.previous, base);
      const selected = marker[choice];
      const result = recover(folder, choice);
      assert.equal(
        result.revision,
        choice === 'next' ? inspection.nextRevision : inspection.previousRevision,
      );
      assert.deepEqual(read(), selected);
      assert.equal(existsSync(join(folder, '.designer-pending')), false);
      const state = session(folder)({ kind: 'read' });
      assert.equal(
        state.layers.find((l) => l.id === button).content,
        choice === 'next' ? 'Saved after interruption' : 'Continue',
      );
      observed.push({ folder, stage, choice, inspection, result });
    }
  }
  console.log('Recovery artifacts', JSON.stringify(observed));
});
test('external changes and dirty buffers prevent recovery without replacing any files or marker', () => {
  for (const conflict of ['source', 'buffer']) {
    const { folder, button, read } = setup();
    killSave(folder, button, 'source');
    const marker = readFileSync(join(folder, '.designer-pending'), 'utf8');
    if (conflict === 'source') writeFileSync(join(folder, 'Design.vue'), 'external source');
    const before = read();
    const guard = () => {
      if (conflict === 'buffer') throw Error('Unsaved editor buffer');
    };
    assert.throws(() => recover(folder, 'next', guard), /conflict|buffer/);
    assert.deepEqual(read(), before);
    assert.equal(readFileSync(join(folder, '.designer-pending'), 'utf8'), marker);
  }
});
test('interruption during recovery retains a repeatable marker and invalid choice cannot mutate', () => {
  const { folder, button, read } = setup();
  killSave(folder, button, 'source');
  const before = read();
  assert.throws(() => recover(folder, 'automatic'), /Choose/);
  assert.deepEqual(read(), before);
  assert.throws(
    () =>
      recover(
        folder,
        'previous',
        () => {},
        () => {
          throw Error('interrupted');
        },
      ),
    /interrupted/,
  );
  assert(existsSync(join(folder, '.designer-pending')));
  const result = recover(folder, 'next');
  assert.equal(result.choice, 'next');
  assert.equal(
    session(folder)({ kind: 'read' }).layers.find((l) => l.id === button).content,
    'Saved after interruption',
  );
});

test('malformed or mismatched recovery evidence cannot authorize replacement', () => {
  for (const mutation of ['syntax', 'pair', 'generated', 'canonical']) {
    const { folder, button, read } = setup();
    killSave(folder, button, 'source');
    const path = join(folder, '.designer-pending');
    const marker = JSON.parse(readFileSync(path, 'utf8'));
    if (mutation === 'syntax') writeFileSync(path, 'partial');
    if (mutation === 'pair') {
      marker.next = ['only one file'];
      writeFileSync(path, JSON.stringify(marker));
    }
    if (mutation === 'generated') {
      marker.next[1] = 'unrelated component';
      writeFileSync(path, JSON.stringify(marker));
    }
    if (mutation === 'canonical') {
      marker.next[0] = ' ' + marker.next[0];
      writeFileSync(path, JSON.stringify(marker));
    }
    const before = read(),
      evidence = readFileSync(path, 'utf8');
    assert.throws(() => recover(folder, 'next'));
    assert.deepEqual(read(), before);
    assert.equal(readFileSync(path, 'utf8'), evidence);
  }
});
