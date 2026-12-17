// Exercise both a pre-contract inspector payload and today's component host.
import { inspectChrome, inspectLibrary } from './library-browser.mjs';
import { chromium, expect } from '@playwright/test';
import { mkdtempSync, writeFileSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { initialize, session } from './host.mjs';
import { serve } from './serve.mjs';
import { editablePages } from './page-host.mjs';
import { root, readSource } from '../../declarative-app/routes.mjs';

const out = mkdtempSync(join(process.argv[2] || tmpdir(), 'inspect-'));
console.log(out);
initialize(out);
const send = session(out);
const run = (op) => send({ ...op, serial: send({ kind: 'read' }).serial });
run({ kind: 'insert', type: 'frame', x: 0, y: 0, width: 600, height: 400 });
const id = run({ kind: 'insert', type: 'button', x: 50, y: 60 }).selected;
run({ kind: 'patch', id, changes: { content: 'Save for later' } });
run({ kind: 'apply', review: run({ kind: 'review' }).review.id });
const browser = await chromium.launch();
const errors = [],
  events = [],
  templates = [];
async function inspect(host, fn) {
  const page = await browser.newPage({ viewport: { width: 1200, height: 850 } });
  page.setDefaultTimeout(4000);
  page.on('pageerror', (err) => errors.push(String(err)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  try {
    await fn(page, () => page.goto(host.url));
  } catch (e) {
    await page.screenshot({ path: join(out, 'failure.png') });
    throw e;
  } finally {
    await page.close();
    host.close();
  }
}
// A workbench resize can move the Stack without dispatching a pointermove.
// Keep the pointer still as the canvas shifts under it and then away.
async function inspectResize(page, canvas) {
  const item = page.getByRole('button', { name: 'Insert Divider' });
  const stack = canvas.locator('.trail-sheet');
  const box = page.locator('.drop-box');
  const a = await item.boundingBox(),
    b = await stack.boundingBox();
  assert(a && b);
  const viewport = page.viewportSize();
  const pointer = { x: b.x + 10, y: b.y + b.height - 10 };
  const trace = { pointer, frames: [] };
  async function observe(width, inside) {
    await page.setViewportSize({ ...viewport, width });
    await page.evaluate(
      () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
    );
    const sheet = await stack.boundingBox();
    const target = (await box.count()) ? await box.boundingBox() : null;
    trace.frames.push({ width, sheet, target });
    writeFileSync(join(out, 'resize.json'), JSON.stringify(trace, null, 2));
    assert.equal(pointer.x > sheet.x && pointer.x < sheet.x + sheet.width, inside);
    if (inside) {
      assert(
        target && Math.abs(target.x - sheet.x) < 1 && Math.abs(target.width - sheet.width) < 1,
        'Drop outline must follow the current Stack',
      );
    } else {
      assert.equal(target, null, 'No drop target under the pointer');
      await expect(page.locator('.drop-bar')).toHaveCount(0);
    }
  }
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(pointer.x, pointer.y, { steps: 12 });
  await expect(box).toBeVisible();
  await observe(viewport.width, true);
  await observe(viewport.width - 160, true);
  await observe(viewport.width + 420, false);
  await page.mouse.up();
  await expect(page.locator('.drag-cue')).toHaveCount(0);
  await page.setViewportSize(viewport);
  await expect(page.locator('.save-status')).toHaveText('Saved');
}
try {
  for (const legacy of [true, false])
    await inspect(await serve(out), async (page, open) => {
      await page.route('**/editor', async (route) => {
        const op = route.request().postDataJSON();
        const response = await route.fetch(),
          json = await response.json();
        if (legacy && json.state) {
          delete json.state.designerProtocol;
          for (const l of json.state.layers)
            for (const k of ['element', 'parentId', 'variant', 'size', 'widthMode']) delete l[k];
        }
        events.push({ legacy, op, error: json.error });
        await route.fulfill({ response, json });
      });
      await open();
      await page.locator('[data-layer="' + id + '"] .layer').click();
      if (!legacy) {
        const count = events.length;
        await page.getByRole('button', { name: 'Library', exact: true }).click();
        await inspectLibrary(page, page, out, 'screen');
        await page.getByRole('button', { name: 'Layers', exact: true }).click();
        assert.equal(events.length, count, 'Browsing the library issued an editor command');
      }
      const combo = (name) => page.getByRole('combobox', { name: 'Button ' + name });
      const content = page.getByLabel('Content', { exact: true });
      const reset = page.getByRole('button', { name: 'Reset content' });
      await expect(content).toHaveValue('Save for later');
      if (legacy) {
        await expect(page.getByText(/This Designer host is outdated/)).toBeVisible();
        for (const name of ['size', 'variant']) await expect(combo(name)).toBeDisabled();
        await expect(reset).toHaveCount(0);
        await content.fill('Save draft');
        await content.press('Enter');
        await expect(page.locator('[data-node="' + id + '"]')).toHaveText('Save draft');
        assert.deepEqual(
          events.map((e) => e.op.kind),
          ['read', 'patch'],
        );
        assert.deepEqual(events[1].op.changes, { content: 'Save draft' });
      } else {
        await expect(page.getByText(/This Designer host is outdated/)).toHaveCount(0);
        await reset.click();
        await expect(content).toHaveValue('Continue');
        for (const [k, v] of [
          ['variant', 'outline'],
          ['size', 'large'],
        ]) {
          await combo(k).click();
          await page.locator('[role="option"][data-value="' + v + '"]').click();
          await expect(combo(k)).toContainText(new RegExp(v, 'i'));
          await page.getByRole('button', { name: 'Reset ' + k, exact: true }).click();
          await expect(combo(k)).toContainText(k === 'size' ? 'Medium' : 'Primary');
        }
        await page.locator('.instance-controls .checkbox__indicator').click();
        await expect(page.getByRole('checkbox', { name: 'Disabled' })).toBeChecked();
        await page.getByRole('button', { name: 'Reset disabled', exact: true }).click();
        await expect(page.getByRole('checkbox', { name: 'Disabled' })).not.toBeChecked();
        assert.deepEqual(
          events.filter((e) => e.op.kind === 'reset').map((e) => e.op.key),
          ['content', 'variant', 'size', 'disabled'],
        );
      }
      await page.screenshot({ path: join(out, legacy ? 'older.png' : 'current.png') });
    });
  assert(events.every((e) => !e.error));
  const source = readSource();
  for (const file of editablePages(root)) {
    const original = readFileSync(join(root, 'pages', file));
    await inspect(await serve(root, undefined, file), async (page, open) => {
      await open();
      const canvas = page.locator('.page-paper');
      await expect(canvas.locator('h1')).toHaveCount(1);
      await expect(page.locator('.canvas-title')).toContainText(await canvas.locator('h1').innerText());
      if (file === 'route.json') {
        await inspectChrome(page, out, 'page', 'layers');
        await page.screenshot({ path: join(out, 'route-day.png'), animations: 'disabled' });
        const browsing = [];
        const record = (r) => {
          if (r.method() === 'POST') browsing.push(r.postDataJSON());
        };
        page.on('request', record);
        await page.getByRole('button', { name: 'Add component', exact: true }).click();
        await inspectResize(page, canvas);
        await inspectLibrary(page, page, out, 'page');
        await page.getByRole('button', { name: 'Layers', exact: true }).click();
        page.off('request', record);
        assert.deepEqual(browsing, []);
        const row = (name) => page.locator('.page-layer').filter({ hasText: name });
        const route = canvas.locator('.trail-group input[name="route"]');
        await expect(route).toHaveCount(0);
        await row('Trail or destination').dragTo(row(/^group$/));
        await expect(route).toHaveCount(1);
        const inspector = page.locator('.page-inspector');
        await expect(inspector).toContainText('3 of 3');
        await inspector.getByRole('button', { name: /Earlier/ }).press('Enter');
        await expect(inspector).toContainText('2 of 3');
        await expect(canvas.locator('.trail-group input')).toHaveCount(2);
        await page.screenshot({ path: join(out, 'field-moved.png'), animations: 'disabled' });
        await inspectChrome(page, out, 'page', 'order');
        await page.getByRole('combobox', { name: 'Parent Stack' }).click();
        await page.getByRole('option', { name: '1 · sheet', exact: true }).click();
        await expect(route).toHaveCount(0);
        await expect(canvas.locator('.trail-sheet input[name="route"]')).toHaveCount(1);
        await page.getByRole('button', { name: 'Library', exact: true }).click();
        for (const item of ['Input', 'Switch']) {
          await page
            .getByRole('button', { name: 'Insert ' + item, exact: true })
            .dragTo(canvas.locator('.trail-group'));
          await expect(inspector).toContainText('fsds.Field');
        }
        const group = canvas.locator('.trail-group');
        await expect(group.getByRole('textbox', { name: 'New field' })).toHaveCount(1);
        await expect(group.getByRole('switch', { name: 'New switch' })).toHaveCount(1);
        await page.screenshot({ path: join(out, 'field-inserts.png'), animations: 'disabled' });
        await page.getByRole('button', { name: 'Discard changes' }).click();
        await inspectChrome(page, out, 'page', 'discard');
        await page
          .getByRole('dialog', { name: 'Discard changes' })
          .getByRole('button', { name: 'Discard', exact: true })
          .click();
        await expect(page.locator('.save-status')).toHaveText('Saved');
        await expect(canvas.getByRole('textbox', { name: 'New field' })).toHaveCount(0);
        await expect(canvas.getByRole('switch', { name: 'New switch' })).toHaveCount(0);
        await page.getByRole('button', { name: 'Layers', exact: true }).click();
      }
      await page.getByRole('button', { name: 'Switch preview theme' }).click();
      await expect(canvas).toHaveAttribute('data-theme', 'night');
      const summary = {
        file,
        layers: await page.locator('.page-layer').count(),
        title: await canvas.locator('h1').innerText(),
      };
      assert(summary.layers > 0);
      templates.push(summary);
      if (file === 'index.json') {
        const rows = canvas.getByRole('button', { name: 'Details →' });
        await expect(rows).toHaveCount(source.items.length);
        await rows.first().dragTo(page.locator('.page-layer').first());
        await expect(page.getByRole('alert')).toHaveText(
          'Keep the layer inside its original list or empty state.',
        );
        await expect(page.locator('.save-status')).toHaveText('Saved');
        await expect(rows).toHaveCount(source.items.length);
        await page.screenshot({ path: join(out, 'scope-guard.png'), animations: 'disabled' });
        await rows.last().click();
        await expect(page.locator('.page-inspector')).toContainText('Repeated template');
        const content = page.getByLabel('Content', { exact: true });
        await content.fill('View trail');
        await content.press('Enter');
        await expect(canvas.getByRole('button', { name: 'View trail' })).toHaveCount(source.items.length);
        await page.getByRole('button', { name: 'Undo', exact: true }).click();
        await expect(rows).toHaveCount(source.items.length);
        await page.getByRole('button', { name: 'Redo', exact: true }).click();
        await page.getByRole('button', { name: 'Discard changes' }).click();
        await page.getByRole('button', { name: 'Discard', exact: true }).click();
        await expect(rows).toHaveCount(source.items.length);
        await expect(canvas.locator('img')).toHaveJSProperty('complete', true);
        assert(await canvas.locator('img').evaluate((img) => img.naturalWidth > 0));
      }
      if (file === 'hikes/[id].json') assert.equal(summary.title, source.items[0].name);
      await page.screenshot({
        animations: 'disabled',
        path: join(out, file.split('/').pop().replace('.json', '.png')),
      });
    });
    assert.deepEqual(readFileSync(join(root, 'pages', file)), original);
  }
  assert.deepEqual(errors, []);
  console.log('Supported resets, legacy operations and Vue pages', templates);
} finally {
  writeFileSync(join(out, 'events.json'), JSON.stringify({ events, templates, errors }, null, 2));
  await browser.close();
}
