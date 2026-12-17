// Replay the default page and editing cycle against disposable, rebuildable inputs.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { copyFileSync, mkdirSync, mkdtempSync, readFileSync, writeFileSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { root, discover } from '../../declarative-app/routes.mjs';
import { serve } from './serve.mjs';

const out = mkdtempSync(join(process.argv.slice(2).find((arg) => arg !== '--ide') ?? tmpdir(), 'page-flow-'));
const scratch = resolve(root, '../../tmp');
mkdirSync(scratch, { recursive: true });
const folder = mkdtempSync(join(scratch, 'trailbook-'));
console.log({ out, folder });
const files = [
  'app.json',
  'resources.json',
  ...Object.keys(discover().files).map((n) => 'pages/' + n),
  'shell.css',
  ...readdirSync(root).filter((n) => n.endsWith('.mjs')),
  ...readdirSync(join(root, 'vue'))
    .filter((n) => /\.(json|m?js)$/.test(n))
    .map((n) => 'vue/' + n),
];
for (const name of files) {
  mkdirSync(dirname(join(folder, name)), { recursive: true });
  copyFileSync(join(root, name), join(folder, name));
}
const disk = () => Object.fromEntries(files.map((f) => [f, readFileSync(join(folder, f), 'utf8')]));
const before = disk();
const report = { errors: [] };
const host = await serve(folder);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1472, height: 1000 } });
const shot = (name) => page.screenshot({ path: join(out, name + '.png'), animations: 'disabled' });
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('console', (event) => {
  if (event.type() === 'error') report.errors.push(event.text());
});
page.setDefaultTimeout(15000);

const ide = process.argv.includes('--ide');
async function design(d, window) {
  const press = (name) => d.getByRole('button', { name, exact: true }).click();
  const snap = (name) => window.screenshot({ path: join(out, name + '.png'), animations: 'disabled' });
  const canvas = d.locator('.page-paper');
  const select = (name) => d.getByRole('combobox', { name, exact: true });
  const save = async () => {
    await press('Review & save');
    await expect(d.getByText('Compare page JSON')).toBeVisible();
    await press('Apply & save');
    await expect(d.locator('.save-status')).toHaveText('Saved');
  };
  const headline = canvas.getByText('Find a day hike', { exact: true });
  await expect(headline).toBeVisible();
  // Keep space for the native stepper as well as the value in narrow webviews.
  report.fields = await d.locator('.layer-design input[type="number"]').evaluateAll((inputs) =>
    inputs.map((input) => {
      const style = getComputedStyle(input);
      const context = document.createElement('canvas').getContext('2d');
      context.font = style.font;
      const value = input.value || input.placeholder;
      const space = input.clientWidth - parseFloat(style.paddingLeft) - parseFloat(style.paddingRight);
      return { value, space, needed: Math.ceil(context.measureText(value).width) + 16 };
    }),
  );
  assert.deepEqual(
    report.fields.map((field) => field.value),
    ['100', 'Auto', 'Auto', 'Auto'],
  );
  for (const field of report.fields) assert(field.space >= field.needed, JSON.stringify(field));
  await snap('editor');
  await press('Review & save');
  await expect(d.locator('.page-source')).toBeVisible();
  assert.equal(await d.locator('.page-source').textContent(), before['pages/index.json']);
  await expect(d.getByRole('button', { name: 'Apply & save' })).toHaveCount(0);
  await press('Done');
  const opacity = d.getByLabel('Layer opacity', { exact: true });
  await opacity.fill('82');
  await opacity.press('Escape');
  await expect(opacity).toHaveValue('100');
  await opacity.fill('78');
  await opacity.press('Tab');
  await expect(canvas.locator('[data-picked]')).toHaveCSS('opacity', '0.78');
  await press('Undo');
  await expect(opacity).toHaveValue('100');
  await press('Collapse page');
  await expect(d.locator('.page-layer')).toHaveCount(1);
  await press('Expand page');
  await expect(d.locator('.page-layer').nth(1)).toBeVisible();
  await press('Switch editor theme');
  await expect(d.locator('.page-studio')).toHaveClass(/light/);
  await expect(canvas).toHaveAttribute('data-theme', 'day');
  await snap('light');
  await press('Switch editor theme');
  const stage = d.locator('.page-stage');
  const area = await stage.boundingBox();
  const paper = await canvas.boundingBox();
  assert(area && paper);
  const x = area.x + 3,
    y = area.y + 6;
  await window.mouse.click(x, y);
  await expect(canvas.locator('[data-picked]')).toHaveCount(0);
  const toggle = d.getByRole('checkbox', { name: 'Show grid' });
  await expect(toggle).not.toBeChecked();
  await snap('canvas');
  const indicator = d.locator('.page-grid-toggle .checkbox__indicator');
  await indicator.click();
  await expect(toggle).toBeChecked();
  await expect(d.locator('.page-studio')).toHaveClass(/grid-on/);
  await indicator.click();
  await expect(toggle).not.toBeChecked();
  await press('Pan tool');
  await window.mouse.move(x, y);
  await window.mouse.down();
  await window.mouse.move(x + 52, y + 37, { steps: 5 });
  await window.mouse.up();
  const moved = await canvas.boundingBox();
  assert(Math.abs(moved.x - paper.x - 52) < 1 && Math.abs(moved.y - paper.y - 37) < 1);
  const coords = d.getByLabel('Canvas position');
  await window.mouse.move(moved.x + 26, moved.y + 22);
  await expect(coords).toHaveText('26, 22');
  await press('Actual size');
  await press('Select tool');
  await expect(d.locator('.save-status')).toHaveText('Saved');
  const tools = await d.locator('.page-tools').boundingBox();
  const zoom = await d.locator('.page-zoom').boundingBox();
  assert(tools && zoom && tools.x + tools.width < zoom.x);
  report.workspace = { paper, moved, tools, zoom };
  await press('Zoom out');
  await expect(d.locator('.page-dock')).toContainText('83%');
  await press('Zoom in');
  await press('Pan tool');
  await press('Select tool');
  await headline.click();
  await select('HTML element').click();
  await d.getByRole('option', { name: 'h2', exact: true }).click();
  await expect(canvas.locator('h2')).toContainText('Find a day hike');
  await press('Undo');
  await expect(canvas.locator('h1')).toHaveText('Find a day hike');
  await press('Redo');
  await expect(canvas.locator('h2')).toHaveText('Find a day hike');
  const original = canvas.getByRole('button', { name: 'Details →', exact: true }).first();
  await original.click();
  await press('Component states');
  await expect(d.getByText('Button · Variant', { exact: true })).toBeVisible();
  await expect(d.getByLabel('Overflow sample', { exact: true })).toHaveValue(/Long trail/);
  await snap('states');
  await press('Done');
  await press('Add Button here');
  const content = d.getByLabel('Content', { exact: true });
  await expect(content).toHaveValue('Switch theme');
  await press('Bind variable to Content');
  const template = d.getByLabel('Variable template', { exact: true });
  await template.fill('Discover ');
  await select('Insert variable').click();
  await d.getByRole('option', { name: '{{name}}', exact: true }).click();
  await expect(template).toHaveValue('Discover {{name}}');
  await snap('variables');
  await press('Apply template');
  await expect(content).toHaveValue('Discover {{name}}');
  await expect(canvas.getByRole('button', { name: 'Discover Mirror Tarn' })).toHaveCount(1);
  await press('Prototype');
  const frames = d.locator('[data-flow-frame]');
  await expect(frames).toHaveCount(5);

  const pin = d.getByRole('button', { name: 'Connect Discover {{name}} from index.json', exact: true });
  await expect(pin).toBeVisible();
  const detail = d.locator('[data-flow-frame="hikes/[id].json"]');
  const id = await pin.getAttribute('data-flow-pin');
  const wire = d.locator('[data-flow-source="index.json"][data-flow-link="' + id + '"]');
  await expect(wire).toHaveCount(0);
  await press('Fit canvas');
  await snap('flow-before');
  async function connect(cancel = false) {
    const start = await pin.boundingBox(),
      end = await detail.boundingBox();
    assert(start && end);
    await window.mouse.move(start.x + start.width / 2, start.y + start.height / 2);
    await window.mouse.down();
    await window.mouse.move(end.x + end.width / 2, end.y + end.height / 2, { steps: 14 });
    await expect(detail).toHaveClass(/target/);
    if (cancel) await window.keyboard.press('Escape');
    await window.mouse.up();
  }
  await connect(true);
  await expect(wire).toHaveCount(0);
  await connect();
  await expect(wire).toHaveAttribute('data-flow-destination', 'hikes/[id].json');
  await expect(d.locator('.interactions')).toContainText('trail-{{id}}');
  await press('Remove connection');
  await expect(wire).toHaveCount(0);
  await press('Undo');
  await expect(wire).toHaveCount(1);
  report.edges = await d
    .locator('[data-flow-link]')
    .evaluateAll((nodes) => nodes.map((n) => ({ ...n.dataset, path: n.getAttribute('d') })));
  await snap('flow-after');
  await press('Play flow');
  const preview = d.locator('.app-preview');
  await expect(preview).toContainText('Find a day hike');
  await press('Discover Mirror Tarn');
  await expect(preview.locator('h1')).toHaveText('Mirror Tarn');
  await press('Plan this hike');
  await expect(preview.locator('input').first()).toHaveValue('Mirror Tarn');
  await press('Back to editing');
  assert.deepEqual(disk(), before);
  await save();
  await press('Edit frame hikes/[id].json');
  await expect(canvas.getByRole('button', { name: 'Plan this hike' })).toBeVisible();
  await press('Prototype');
  await expect(wire).toHaveCount(1);
  await press('Edit frame index.json');
  await expect(canvas.locator('h2')).toHaveText('Find a day hike');
  await press('Library');
  await press('Theme');
  await expect(d.getByRole('button', { name: 'Edit Accent', exact: true })).toBeVisible();
  await snap('reopened');
}
try {
  if (ide) {
    const { workbench } = await import('./workbench.mjs');
    const workspace = join(out, 'workbench');
    mkdirSync(workspace);
    await workbench(workspace, folder, '.page-paper', design);
  } else {
    await page.goto(host.url);
    await design(page, page);
  }
  const after = disk();
  assert.deepEqual(
    Object.keys(after).filter((k) => after[k] !== before[k]),
    ['pages/index.json'],
  );
  const source = JSON.parse(after['pages/index.json']);
  const repeat = source.tree['fsds.Stack'].props.children.find((c) => c.$each).$each;
  const added = repeat['fsds.Stack'].props.children.at(-1)['fsds.Button'];
  assert.equal(added.props.children, 'Discover {{name}}');
  assert.equal(added.goto, 'trail-{{id}}');
  assert(!Object.hasOwn(added, 'action'));
  report.added = added;
  writeFileSync(join(out, 'index.json'), after['pages/index.json']);
  const job = spawnSync(process.execPath, ['build.mjs'], { cwd: join(folder, 'vue'), encoding: 'utf8' });
  writeFileSync(join(out, 'build.log'), job.stdout + job.stderr + '\nexit ' + job.status);
  assert.equal(job.status, 0, job.stderr);
  const artifact = join(out, 'Trailbook.html');
  copyFileSync(join(folder, 'dist/Trailbook.html'), artifact);
  await page.context().setOffline(true);
  const button = (name) => page.getByRole('button', { name, exact: true });
  report.records = [];
  for (const item of JSON.parse(before['app.json']).items) {
    await page.goto(pathToFileURL(artifact).href);
    await expect(page.locator('h2')).toHaveText('Find a day hike');
    await button('Discover ' + item.name).click();
    await expect(page.locator('h1')).toHaveText(item.name);
    await shot('built-' + item.id);
    await button('Plan this hike').click();
    const field = page.locator('input').first();
    await expect(field).toHaveValue(item.name);
    report.records.push({ id: item.id, field: await field.inputValue() });
  }
  assert.deepEqual(report.errors, []);
  console.log({ out, added, records: report.records });
} catch (error) {
  await shot('failure');
  throw error;
} finally {
  writeFileSync(join(out, 'observations.json'), JSON.stringify(report, null, 2));
  await browser.close();
  host.close();
}
