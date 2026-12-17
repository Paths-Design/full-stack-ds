// Playwright mouse gestures through the actual workbench webview. Verify
// original raw bindings separately from the rendered, expanded examples.
import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { join } from 'node:path';

export function expectedStructure(original) {
  const doc = JSON.parse(original);
  const [, group, sheet, actions] = doc.tree['fsds.Stack'].props.children.map(
    (child) => child['fsds.Stack']?.props.children,
  );
  const facts = group.pop(),
    plan = actions.pop();
  assert.equal(facts['fsds.Text'].props.children, '{{distance}}  ·  ↑ {{gain}}  ·  {{duration}}');
  assert.deepEqual(plan['fsds.Button'].set, { route: '{{name}}' });
  sheet.push({ 'fsds.Divider': {} }, facts, plan);
  return doc;
}

export async function editStructure(d, w, out) {
  const canvas = d.locator('.page-paper');
  const sheet = canvas.locator('.trail-sheet');
  const shot = (name) => w.screenshot({ path: join(out, name + '.png') });
  const library = d.getByRole('button', { name: 'Library', exact: true });
  await library.click();
  const divider = d.getByRole('button', { name: 'Insert Divider' });
  async function drag(source, name, cancel = false) {
    await source.scrollIntoViewIfNeeded();
    await sheet.scrollIntoViewIfNeeded();
    const a = await source.boundingBox(),
      b = await sheet.boundingBox();
    assert(a && b);
    await w.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
    await w.mouse.down();
    await w.mouse.move(b.x + b.width / 2, b.y + b.height - 9, { steps: 18 });
    await expect(d.locator('.drop-bar')).toBeVisible();
    await expect(d.locator('.drag-cue.invalid')).toHaveCount(0);
    await shot(name);
    if (cancel) await w.keyboard.press('Escape');
    await w.mouse.up();
    await expect(d.locator('.drag-cue')).toHaveCount(0);
  }
  await drag(divider, 'cancel-drag', true);
  await expect(d.locator('.save-status')).toHaveText('Saved');
  await drag(divider, 'insert');
  await expect(sheet.locator(':scope > [data-layer]')).toHaveCount(3);
  const facts = canvas.locator('.trail-group > p.text--body');
  await drag(facts, 'move-binding');
  await expect(sheet.locator(':scope > [data-layer]')).toHaveCount(4);
  await expect(d.getByLabel('Content', { exact: true })).toHaveValue(
    '{{distance}}  ·  ↑ {{gain}}  ·  {{duration}}',
  );
  await d.getByRole('button', { name: 'Undo', exact: true }).click();
  await expect(facts).toHaveCount(1);
  await d.getByRole('button', { name: 'Redo', exact: true }).click();
  await expect(facts).toHaveCount(0);
  const plan = canvas.getByRole('button', { name: 'Plan this hike' });
  await drag(plan, 'move-action');
  await checkStructure(d);
  await expect(d.locator('.page-inspector')).toContainText('Set route to {{name}}');
  await shot('designer');
  await d.getByRole('button', { name: 'Review & save' }).click();
  await expect(d.locator('.change code')).toHaveText([
    'Insert Divider',
    'Move {{distance}}  ·  ↑ {{gain}}  ·  {{duration}}',
    'Move Plan this hike',
  ]);
  await expect(d.getByText('Compare page JSON')).toBeVisible();
}

export async function checkStructure(d) {
  const sheet = d.locator('.page-paper .trail-sheet');
  await expect(sheet.getByRole('button', { name: 'Plan this hike' })).toHaveCount(1);
  await expect(sheet.locator(':scope > [data-layer]')).toHaveCount(5);
  const tags = await sheet
    .locator(':scope > [data-layer]')
    .evaluateAll((nodes) => nodes.map((node) => node.dataset.layer.split('/').at(-1)));
  assert.deepEqual(tags, ['fsds.Text', 'fsds.Text', 'fsds.Divider', 'fsds.Text', 'fsds.Button']);
}
