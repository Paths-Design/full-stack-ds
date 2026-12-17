// Playwright mouse gestures through the actual workbench webview. Verify
// original raw bindings separately from the rendered, expanded examples.
import { inspectChrome, inspectLibrary } from './library-browser.mjs';
import assert from 'node:assert/strict';
import { expect } from '@playwright/test';
import { join } from 'node:path';
import { writeFileSync } from 'node:fs';
import { starters } from '../../declarative-app/starters.mjs';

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
  actions.push({
    'fsds.Button': { props: { variant: 'outline', children: 'Switch theme' }, action: 'theme' },
  });
  sheet.push({
    'fsds.Dialog': {
      usage: 'starter',
      bindings: {
        'dialog.design.modal.shape.radius': {
          kind: 'literal',
          valueType: 'dimension',
          value: { value: 17, unit: 'px' },
        },
      },
      edits: {
        definition: starters.Dialog.definition,
        values: {
          'fsds.Dialog/props/size': 'lg',
          'fsds.Dialog/slots/title': 'Trail briefing',
          'fsds.Dialog/slots/footer/fsds.Button/props/children': 'Back to trail',
        },
      },
    },
  });
  return doc;
}

export async function editStructure(d, w, out) {
  const canvas = d.locator('.page-paper');
  const sheet = canvas.locator('.trail-sheet');
  const shot = (name) => w.screenshot({ path: join(out, name + '.png') });
  const library = d.getByRole('button', { name: 'Library', exact: true });
  await inspectChrome(d, out, 'vscode', 'layers');
  await d.getByRole('button', { name: 'Add component', exact: true }).click();
  await inspectLibrary(d, w, out, 'vscode');
  const search = d.getByLabel('Search library', { exact: true });
  await search.fill('divder');
  const divider = d.getByRole('button', { name: 'Insert Divider' });
  async function drag(source, name, cancel = false, target = sheet) {
    await d.locator('body').evaluate(() => {
      window.__designerDragTrace = [];
      if (window.__designerTraceInstalled) return;
      window.__designerTraceInstalled = true;
      for (const type of [
        'pointerdown',
        'pointermove',
        'pointerup',
        'pointercancel',
        'gotpointercapture',
        'lostpointercapture',
        'blur',
      ]) {
        window.addEventListener(
          type,
          (event) => {
            const hit = document.elementFromPoint(event.clientX ?? -1, event.clientY ?? -1);
            window.__designerDragTrace.push({
              type,
              time: performance.now(),
              x: event.clientX,
              y: event.clientY,
              pointerId: event.pointerId,
              buttons: event.buttons,
              layer: hit?.closest('[data-layer]')?.dataset.layer,
              row: hit?.closest('[data-row]')?.dataset.row,
              component: hit?.closest('[data-component]')?.dataset.component,
              target: event.target?.tagName,
              capture: document.documentElement.hasPointerCapture?.(event.pointerId),
              cue: document.querySelector('.drag-item')?.textContent,
            });
          },
          true,
        );
      }
    });
    await target.scrollIntoViewIfNeeded();
    await source.scrollIntoViewIfNeeded();
    const a = await source.boundingBox();
    assert(a);
    const start = await source.evaluate((el) => {
      const rect = el.getBoundingClientRect();
      let left = Math.max(0, rect.left),
        top = Math.max(0, rect.top);
      let right = Math.min(innerWidth, rect.right),
        bottom = Math.min(innerHeight, rect.bottom);
      for (let parent = el.parentElement; parent; parent = parent.parentElement) {
        const style = getComputedStyle(parent),
          r = parent.getBoundingClientRect();
        if (/(auto|scroll|hidden|clip)/.test(style.overflowX)) {
          left = Math.max(left, r.left);
          right = Math.min(right, r.right);
        }
        if (/(auto|scroll|hidden|clip)/.test(style.overflowY)) {
          top = Math.max(top, r.top);
          bottom = Math.min(bottom, r.bottom);
        }
      }
      const x = (left + right) / 2,
        y = (top + bottom) / 2;
      const hit = document.elementFromPoint(x, y);
      return {
        x: x - rect.left,
        y: y - rect.top,
        visible: left < right && top < bottom && (el === hit || el.contains(hit)),
        layer: el.closest('[data-layer]')?.dataset.layer,
        component: el.closest('[data-component]')?.dataset.component,
        hit: hit?.closest('[data-layer]')?.dataset.layer,
      };
    });
    assert(start.visible, name + ' source is clipped or covered ' + JSON.stringify(start));
    let trace;
    try {
      await w.mouse.move(a.x + start.x, a.y + start.y);
      await w.mouse.down();
      const vertical = target === sheet;
      async function aim(steps) {
        const b = await target.boundingBox();
        assert(b);
        await w.mouse.move(
          b.x + (vertical ? b.width / 2 : b.width - 6),
          b.y + (vertical ? b.height - 9 : b.height / 2),
          { steps },
        );
        await expect(d.locator('.drop-bar')).toBeVisible();
        await expect(d.locator('.drag-cue.invalid')).toHaveCount(0);
      }
      await aim(18);
      if (cancel) {
        // Change layout while the pointer is stationary, without a window resize.
        const geometry = await target.evaluate(async (el) => {
          const pane = el.closest('.page-workspace');
          const before = pane.style.paddingTop;
          const measure = () => ({
            stack: el.getBoundingClientRect().top,
            cue: document.querySelector('.drop-box')?.getBoundingClientRect().top,
          });
          const settle = () =>
            new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done())));
          const initial = measure();
          try {
            pane.style.paddingTop = parseFloat(getComputedStyle(pane).paddingTop) + 14 + 'px';
            await settle();
            return { initial, shifted: measure() };
          } finally {
            pane.style.paddingTop = before;
            await settle();
          }
        });
        writeFileSync(join(out, 'reflow.json'), JSON.stringify(geometry, null, 2));
        assert(Math.abs(geometry.initial.stack - geometry.shifted.stack) > 5, 'The Stack must actually move');
        assert(
          Math.abs(geometry.shifted.stack - geometry.shifted.cue) < 1,
          'Stationary cue must track the Stack',
        );
      }
      await shot(name);
      // A workbench resize during capture can move the intended Stack away.
      // Steer to its live bounds before releasing and verify the actual target.
      await aim(1);
      const outline = await d.locator('.drop-box').boundingBox();
      const live = await target.boundingBox();
      assert(outline && live);
      for (const edge of ['x', 'y', 'width', 'height'])
        assert(Math.abs(outline[edge] - live[edge]) < 1, name + ' drop target drifted at ' + edge);
      if (cancel) await w.keyboard.press('Escape');
      await w.mouse.up();
      await expect(d.locator('.drag-cue')).toHaveCount(0);
    } finally {
      trace = await d.locator('body').evaluate(() => window.__designerDragTrace);
      writeFileSync(join(out, name + '-events.json'), JSON.stringify({ start, events: trace }, null, 2));
    }
    const down = trace.find((event) => event.type === 'pointerdown');
    assert(down && (start.layer || start.component), 'Identify the actual drag source');
    assert.equal(down.component, start.component, name + ' started on a different component');
    assert(
      trace.some((event) => event.type === 'gotpointercapture' && event.pointerId === down.pointerId),
      'Missing capture',
    );
    assert.equal(down.layer, start.layer, name + ' started on a different layer');
    assert(
      trace.some((event) => event.type === 'pointerup'),
      name + ' missed pointer release',
    );
  }
  await drag(divider, 'cancel-drag', true);
  await expect(d.locator('.save-status')).toHaveText('Saved');
  await drag(divider, 'insert');
  await expect(sheet.locator(':scope > [data-layer]')).toHaveCount(3);
  await search.fill('');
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
  await expect(d.locator('.page-inspector')).toContainText('Set route to {{name}}');
  await shot('designer');
  await library.click();
  await drag(d.getByRole('button', { name: 'Insert Button' }), 'insert-button');
  const added = sheet.getByRole('button', { name: 'Switch theme', exact: true });
  await expect(added).toHaveCount(1);
  await drag(added, 'move-button', false, canvas.locator('.trail-actions'));
  await expect(added).toHaveCount(0);
  await expect(d.locator('.page-inspector')).toContainText('Action · theme');
  await shot('button');
  await library.click();
  await d.getByLabel('Search library', { exact: true }).fill('dialgo');
  await drag(d.getByRole('button', { name: 'Insert Dialog', exact: true }), 'insert-dialog');
  await expect(d.locator('.page-inspector')).toContainText('fsds.Dialog');
  const radius = d.locator('[data-binding="dialog.design.modal.shape.radius"]');
  await radius.getByRole('combobox').click();
  await radius.locator('[role="option"][data-value="custom"]').click();
  await radius.getByLabel('Corner radius value', { exact: true }).fill('17');
  await radius.getByRole('button', { name: 'Apply Corner radius' }).click();
  await expect(radius).toContainText('17 px');
  await shot('appearance');
  const properties = d.locator('.contract-properties');
  await properties.getByRole('combobox', { name: 'Size', exact: true }).click();
  await properties.locator('[role="option"][data-value="lg"]').click();
  await expect(properties.getByLabel('Reset Size', { exact: true })).toBeVisible();
  await d.getByRole('button', { name: 'Layers', exact: true }).click();
  for (const [slot, label, copy] of [
    ['title', 'Title', 'Trail briefing'],
    ['footer', 'Content', 'Back to trail'],
  ]) {
    await d
      .locator('[data-part^="fsds.Dialog/slots/' + slot + '"]')
      .first()
      .click();
    const field = properties.getByLabel(label, { exact: true });
    await field.fill(copy);
    await field.press('Enter');
    await expect(field).toHaveValue(copy);
  }
  await shot('properties');
  await checkStructure(d);
  await plan.click();
  await d.getByRole('button', { name: 'Review & save' }).click();
  await expect(d.locator('.change code')).toHaveText([
    'Insert Divider',
    'Move {{distance}}  ·  ↑ {{gain}}  ·  {{duration}}',
    'Move Plan this hike',
    'Insert Button',
    'Move Switch theme',
    'Insert Dialog',
    'fsds.Dialog / dialog.design.modal.shape.radius',
    'fsds.Dialog / fsds.Dialog/props/size',
    'fsds.Dialog / fsds.Dialog/slots/title',
    'fsds.Dialog / fsds.Dialog/slots/footer/fsds.Button/props/children',
  ]);
  await expect(d.getByText('Compare page JSON')).toBeVisible();
  await inspectChrome(d, out, 'vscode', 'review');
  await d.getByText('Compare page JSON').click();
  await expect(d.getByText('On disk', { exact: true })).toBeVisible();
  await expect(d.getByText('On save', { exact: true })).toBeVisible();
  await d.getByText('Compare page JSON').click();
}

export async function checkStructure(d) {
  await expect(d.locator('.page-paper .trail-actions button')).toHaveText(['← All hikes', 'Switch theme']);
  const sheet = d.locator('.page-paper .trail-sheet');
  await expect(sheet.getByRole('button', { name: 'Plan this hike' })).toHaveCount(1);
  await expect(sheet.locator(':scope > [data-layer]')).toHaveCount(6);
  await expect(sheet.locator('[data-usage="Dialog"] [data-fsds-component="button"]')).toHaveText(
    'Open Dialog',
  );
  const tags = await sheet
    .locator(':scope > [data-layer]')
    .evaluateAll((nodes) => nodes.map((node) => node.dataset.layer.split('/').at(-1)));
  assert.deepEqual(tags, [
    'fsds.Text',
    'fsds.Text',
    'fsds.Divider',
    'fsds.Text',
    'fsds.Button',
    'fsds.Dialog',
  ]);
}
