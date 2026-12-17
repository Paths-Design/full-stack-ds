import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { initialize, session } from './host.mjs';
import {
  literalBinding,
  referenceBinding,
  bindingStyle,
  bindingFields,
} from '../../declarative-app/bindings.mjs';

test('typed overrides stay local and shared changes respect linked consumers and locks', (t) => {
  const dir = mkdtempSync(join(tmpdir(), 'designer-theme-'));
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  initialize(dir);
  let send = session(dir);
  const run = (kind, args = {}) => send({ kind, serial: send({ kind: 'read' }).serial, ...args });
  const save = () => run('apply', { review: run('review').review.id });
  const add = (type, parentId) => run('insert', { type, parentId, x: 0, y: 0 }).selected;
  const parent = add('frame'),
    id = add('button', parent),
    card = add('fsds-Card', parent),
    dialog = add('fsds-Dialog', parent),
    peer = add('button', parent);
  const slot = 'button.design.root.background.fill',
    link = referenceBinding('color', 'accent');
  const layers = () => run('read').layers;
  const row = (id) => layers().find((l) => l.id === id);
  const change = () =>
    run('shared', { id, sourceId: link.sourceId, path: 'accent', mode: 'night', value: '#575443' });
  run('binding', { id, slot, binding: link });
  run('binding', { id: card, slot: 'card.design.root.background.fill', binding: link });
  run('binding', {
    id: dialog,
    slot: 'dialog.design.modal.background.fill',
    binding: literalBinding('color', '#5c3456'),
  });
  assert.equal(row(peer).bindings, undefined);
  save();
  run('lock', { id: card });
  assert.throws(change, /Unlock/);
  assert.throws(() => run('token', { key: 'accent', value: '#444444' }), /Unlock/);
  run('lock', { id: card });
  const before = run('read').appearance;
  change();
  const review = run('review').review;
  assert.deepEqual(new Set(review.impact.instanceIds), new Set([id, card]));
  assert.deepEqual(review.impact.tokenPaths, ['night.accent']);
  assert.equal(run('undo').appearance.themes.night.accent, before.themes.night.accent);
  assert.equal(run('redo').appearance.themes.night.accent, '#575443');
  save();
  send = session(dir);
  const { appearance } = run('read');
  assert.equal(appearance.themes.day.accent, before.themes.day.accent);
  assert.deepEqual(row(id).bindings[slot], link);
  assert.equal(
    bindingStyle('Button', row(id).bindings, appearance.themes.night, appearance.layout)[
      '--fsds-button-design-root-background-fill'
    ],
    '#575443',
  );
  assert.equal(
    bindingStyle('Dialog', row(dialog).bindings, appearance.themes.night, appearance.layout)[
      '--fsds-dialog-design-modal-background-fill'
    ],
    '#5c3456',
  );
  const snapshot = run('read');
  for (const binding of [
    { ...link, path: 'constructor' },
    { ...link, sourceId: 'unowned' },
    { ...link, cssVar: '--attack' },
    literalBinding('dimension', 12),
    { kind: 'literal', valueType: 'color', value: 'url(x)' },
  ]) {
    assert.throws(() => run('binding', { id, slot, binding }));
  }
  assert.throws(() => run('patch', { id, changes: { bindings: {} } }), /Unsupported/);
  assert.throws(() => run('binding', { id: card, slot, binding: link }));
  assert.throws(() => run('binding', { id, slot, binding: referenceBinding('color', 'sky') }));
  assert.deepEqual(run('read'), snapshot);
  run('binding', { id, slot, reset: true });
  assert.equal(row(id).bindings, undefined);
  assert.deepEqual(row(card).bindings['card.design.root.background.fill'], link);
});
test('state fields come from consumed CSS and remain separate from rest', () => {
  const fields = bindingFields('Button');
  const rest = fields.find((f) => f.state === 'rest' && f.label === 'Fill');
  const hover = fields.find((f) => f.state === 'hover' && f.label === 'Fill');
  assert.deepEqual(
    bindingStyle('Button', {
      [rest.slot]: literalBinding('color', '#123456'),
      [hover.slot]: literalBinding('color', '#abcdef'),
    }),
    {
      '--fsds-button-design-root-background-fill': '#123456',
      '--fsds-button-design-hover-background-fill': '#abcdef',
    },
  );
  assert(bindingFields('Text').some((f) => f.cssProperty === 'color'));
  assert.deepEqual(bindingFields('Missing'), []);
});
