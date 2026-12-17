import { test } from 'node:test';
import assert from 'node:assert/strict';
import { editProblem, hostWarning } from './compatibility.mjs';
const stale = {
  layers: [
    { id: 'f', type: 'frame', x: 0, y: 0 },
    { id: 'b', type: 'button', content: 'Save', disabled: false, x: 10, y: 20 },
  ],
};
test('old hosts reject newer edits before transport while preserving established edits and save', () => {
  for (const op of [
    { kind: 'reset', id: 'b', key: 'content' },
    { kind: 'sizing', id: 'b', mode: 'fill' },
    { kind: 'patch', id: 'b', changes: { variant: 'outline' } },
    { kind: 'patch', id: 'b', changes: { size: 'large' } },
    { kind: 'insert', type: 'notice' },
    { kind: 'insert', type: 'badge' },
    { kind: 'discard' },
  ])
    assert.equal(editProblem(stale, op), hostWarning);
  for (const op of [
    { kind: 'read' },
    { kind: 'patch', id: 'b', changes: { content: 'Save now' } },
    { kind: 'patch', id: 'b', changes: { disabled: true } },
    { kind: 'patch', id: 'b', changes: { x: 13, y: 25 } },
    { kind: 'insert', type: 'button' },
    { kind: 'review' },
    { kind: 'apply' },
  ])
    assert.equal(editProblem(stale, op), '');
});
test('present fields support older Stack-era properties and current protocol delegates validation', () => {
  const stack = { layers: [{ ...stale.layers[1], variant: 'primary', size: 'medium' }] };
  assert.equal(
    editProblem(stack, { kind: 'patch', id: 'b', changes: { variant: 'outline', size: 'large' } }),
    '',
  );
  assert.equal(editProblem(stack, { kind: 'reset', id: 'b', key: 'variant' }), hostWarning);
  for (const kind of ['patch', 'reset', 'sizing', 'insert', 'discard'])
    assert.equal(editProblem({ ...stale, designerProtocol: 1 }, { kind }), '');
  assert.match(hostWarning, /Save your current changes, then restart/);
});
