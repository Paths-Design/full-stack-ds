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
const peer = await serve(folder);
const observer = await browser.newPage();
observer.on('pageerror', (e) => report.errors.push(e.message));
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
  const originalButton = canvas.getByRole('button', { name: 'Details →', exact: true }).first();
  await originalButton.click();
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
  await expect(d.getByRole('button', { name: /Play flow|Flow start/i })).toHaveCount(0);
  await expect(d.getByText('Flow start', { exact: true })).toHaveCount(0);
  await expect(d.getByRole('button', { name: 'Preview', exact: true })).toHaveCount(1);
  await expect(
    d.locator('.page-toolbar').getByRole('button', { name: 'Preview', exact: true }),
  ).toBeVisible();
  await press('Preview');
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
  await press('Layers');
  await press('Prototype');
  await press('Fit canvas');
  const home = d.locator('[data-flow-frame="index.json"]');
  const coordsOf = (el) => el.evaluate((e) => ({ x: parseFloat(e.style.left), y: parseFloat(e.style.top) }));
  const boardFile = join(folder, '.designer-flow.json');
  const readBoard = () => JSON.parse(readFileSync(boardFile, 'utf8')).positions;
  const dragFrame = async (frame, dx, dy, cancel = false) => {
    const box = await frame.boundingBox(),
      origin = await coordsOf(frame);
    const scale = box.width / (await frame.evaluate((el) => el.offsetWidth));
    const x = box.x + box.width * 0.45,
      y = box.y + box.height * 0.35;
    await window.mouse.move(x, y);
    await window.mouse.down();
    await window.mouse.move(x + dx, y + dy, { steps: 8 });
    const moved = { x: origin.x + Math.round(dx / scale), y: origin.y + Math.round(dy / scale) };
    const actual = await coordsOf(frame);
    assert(
      Math.abs(actual.x - moved.x) <= 1 && Math.abs(actual.y - moved.y) <= 1,
      JSON.stringify({ actual, moved, scale }),
    );
    if (cancel) await window.keyboard.press('Escape');
    await window.mouse.up();
    await expect.poll(() => coordsOf(frame)).toEqual(cancel ? origin : actual);
    return actual;
  };
  const atRest = disk(),
    oldWire = await wire.getAttribute('d'),
    fixed = await coordsOf(detail);
  await dragFrame(home, 20, 15, true);
  assert.equal(await wire.getAttribute('d'), oldWire);
  assert(!readdirSync(folder).includes('.designer-flow.json'));
  report.home = await dragFrame(home, -28, -16);
  await expect.poll(() => readdirSync(folder)).toContain('.designer-flow.json');
  assert.deepEqual(readBoard()['index.json'], report.home);
  assert.deepEqual(await coordsOf(detail), fixed);
  assert.notEqual(await wire.getAttribute('d'), oldWire);
  assert.deepEqual(disk(), atRest);
  await expect(d.locator('.save-status')).toHaveText('Saved');
  await press('Edit frame hikes/[id].json');
  await expect(canvas.getByRole('button', { name: 'Plan this hike' })).toBeVisible();
  await press('Prototype');
  await press('New page');
  await expect(select('Link from')).toContainText('index.json');
  const title = d.getByLabel('Page title', { exact: true });
  await title.fill('Field guide');
  report.input = await title.evaluate((el) => {
    const style = getComputedStyle(el);
    return { text: style.color, background: style.backgroundColor };
  });
  assert.deepEqual(report.input, { text: 'rgb(239, 239, 241)', background: 'rgb(35, 37, 41)' });
  await expect(d.getByLabel('Route', { exact: true })).toHaveValue('field-guide');
  await d.getByLabel('Button label', { exact: true }).fill('Open guide');
  await snap('creation');
  await press('Add & connect');
  const next = d.locator('[data-flow-frame="field-guide.json"]');
  await expect(next).toBeVisible();
  await expect(
    d.locator('[data-flow-source="index.json"][data-flow-destination="field-guide.json"]'),
  ).toHaveCount(1);
  await press('Undo');
  await expect(next).toHaveCount(0);
  await press('Redo');
  await expect(next).toBeVisible();
  await press('Fit canvas');
  report.created = await dragFrame(next, 42, 20);
  await press('Preview');
  await preview.getByRole('button', { name: 'Open guide' }).click();
  await expect(preview.locator('h1')).toHaveText('Field guide');
  await preview.getByRole('button', { name: 'Back', exact: true }).click();
  await expect(preview.locator('h2')).toHaveText('Find a day hike');
  await press('Back to editing');
  assert.deepEqual(disk(), atRest);
  assert(!readdirSync(join(folder, 'pages')).includes('field-guide.json'));
  assert(!readBoard()['field-guide.json']);
  await snap('connected');
  // A second, independent host sees the saved project while this one has a draft.
  await observer.goto(peer.url);
  const other = observer.locator('.app-preview');
  const play = (name) => observer.getByRole('button', { name, exact: true }).click();
  await play('Preview');
  await expect(other.locator('h2')).toHaveText('Find a day hike');
  await expect(other.getByRole('button', { name: 'Open guide' })).toHaveCount(0);
  await play('Plan a hike');
  await play('Day / Night');
  const route = other.locator('input').first();
  await route.fill('Redwood trail');
  await press('Review & save');
  await expect(d.getByText('New page · pages/field-guide.json')).toBeVisible();
  await snap('review-create');
  await press('Apply & save');
  await expect(d.locator('.save-status')).toHaveText('Saved');
  assert.deepEqual(readBoard()['field-guide.json'], report.created);
  await expect(observer.getByText('Reloaded from disk', { exact: true })).toBeVisible({ timeout: 10000 });
  await expect(route).toHaveValue('Redwood trail');
  await expect(other.locator('[data-theme]').first()).toHaveAttribute('data-theme', 'night');
  report.peer = { route: await route.inputValue(), theme: 'night' };
  await observer.screenshot({ path: join(out, 'other-host.png') });
  await play('Back');
  await expect(other.getByRole('button', { name: 'Open guide' })).toBeVisible();
  copyFileSync(boardFile, join(out, 'layout.json'));
  copyFileSync(join(folder, 'pages/field-guide.json'), join(out, 'field-guide.json'));
  await press('Edit frame field-guide.json');
  await expect(canvas.locator('h1')).toHaveText('Field guide');
  const published = disk()['pages/index.json'];
  const changed = published.replace('"Open guide"', '"Read guide"');
  assert.notEqual(changed, published);
  writeFileSync(join(out, 'published.json'), published);
  await press('Prototype');
  if (ide) writeFileSync(join(out, 'workbench/edit-guide'), 'sync');
  else writeFileSync(join(folder, 'pages/index.json'), changed);
  await expect(home.getByRole('button', { name: 'Read guide' })).toBeVisible({ timeout: 15000 });
  if (ide) {
    assert.equal(readFileSync(join(out, 'workbench/received.json'), 'utf8'), published);
    assert.equal(readFileSync(join(out, 'workbench/edited.json'), 'utf8'), changed);
  }
  assert.equal(disk()['pages/index.json'], changed);
  assert.deepEqual(await coordsOf(home), report.home);
  await snap('synced-board');
  await expect(other.getByRole('button', { name: 'Read guide' })).toBeVisible({ timeout: 10000 });
  await observer.close();
  await press('Preview');
  await preview.getByRole('button', { name: 'Read guide' }).click();
  await expect(preview.locator('h1')).toHaveText('Field guide');
  const guide = join(folder, 'pages/field-guide.json');
  const raw = readFileSync(guide, 'utf8');
  writeFileSync(guide, '{');
  await expect(d.locator('.sync-warning')).toContainText('Sync paused');
  await expect(preview.locator('h1')).toHaveText('Field guide');
  const revised = raw.replaceAll('Field guide', 'Trail guide');
  writeFileSync(guide, revised);
  await expect(preview.locator('h1')).toHaveText('Trail guide');
  await expect(d.locator('.sync-warning')).toHaveCount(0);
  await snap('live-preview');
  await press('Back to editing');
  await press('Edit frame field-guide.json');
  await canvas.locator('h1').click();
  await content.fill('Local draft');
  await content.press('Tab');
  await expect(canvas.locator('h1')).toHaveText('Local draft');
  writeFileSync(guide, raw);
  await expect(d.locator('.sync-warning')).toContainText('Your draft is still here');
  await expect(canvas.locator('h1')).toHaveText('Local draft');
  assert.equal(readFileSync(guide, 'utf8'), raw);
  await snap('conflict');
  await press('Reload…');
  await d.getByRole('dialog').getByRole('button', { name: 'Discard', exact: true }).click();
  await expect(canvas.locator('h1')).toHaveText('Field guide');
  await expect(d.locator('.save-status')).toHaveText('Saved');
  report.sync = {
    source: ide ? 'VS Code WorkspaceEdit' : 'disk',
    button: 'Read guide',
    preview: 'Trail guide',
    retained: 'Local draft',
    reloaded: 'Field guide',
  };

  // Author a second collection template on a nested path. No fixture writes
  // between opening New page and exercising the rebuilt offline file.
  const collectionFile = 'guides/notes/[id].json';
  const notes = join(folder, 'pages', collectionFile);
  const original = disk();
  await press('Prototype');
  await press('New page');
  const choose = async (name, value) => {
    await select(name).click();
    await d.getByRole('option', { name: value, exact: true }).click();
  };
  await choose('Page type', 'hikes · Collection detail');
  await title.fill('Field notes');
  await d.getByLabel('Route', { exact: true }).fill('guides/notes');
  await expect(select('Link from')).toContainText('index.json');
  await expect(select('Heading field')).toContainText('{{name}}');
  await choose('Body field', '{{description}}');
  await d.getByLabel('Button label', { exact: true }).fill('Notes');
  await expect(d.getByText('pages/' + collectionFile, { exact: true })).toBeVisible();
  await snap('detail-creation');
  await press('Add & connect');
  const frame = d.locator('[data-flow-frame="' + collectionFile + '"]');
  await expect(frame).toBeVisible();
  await expect(
    d.locator('[data-flow-source="index.json"][data-flow-destination="' + collectionFile + '"]'),
  ).toHaveCount(1);
  await press('Undo');
  await expect(frame).toHaveCount(0);
  await press('Redo');
  await expect(frame).toBeVisible();
  await press('Fit canvas');
  await expect(frame.locator('.flow-head')).toContainText('Field notes');
  report.board = await frames.evaluateAll((nodes) =>
    nodes.map((node) => {
      const { x, y, width, height } = node.getBoundingClientRect();
      return { file: node.dataset.flowFrame, x, y, width, height };
    }),
  );
  for (const [i, a] of report.board.entries())
    for (const b of report.board.slice(i + 1)) {
      assert(
        a.x + a.width <= b.x || b.x + b.width <= a.x || a.y + a.height <= b.y || b.y + b.height <= a.y,
        'Overlapping frames ' + a.file + ' and ' + b.file,
      );
    }
  await snap('detail-connected');
  await press('Preview');
  await preview.getByRole('button', { name: 'Notes', exact: true }).nth(1).click();
  await expect(preview.locator('h1')).toHaveText('Mirror Tarn');
  await expect(preview.getByText('Field notes', { exact: true })).toBeVisible();
  await snap('detail-draft');
  await press('Back to editing');
  assert.deepEqual(disk(), original);
  assert(!readdirSync(join(folder, 'pages')).includes('guides'));
  await press('Review & save');
  await expect(d.getByText('New page · pages/' + collectionFile)).toBeVisible();
  await snap('detail-review');
  await press('Apply & save');
  await expect(d.locator('.save-status')).toHaveText('Saved');
  const saved = JSON.parse(readFileSync(notes, 'utf8'));
  assert.equal(saved.operation, 'hikes.get');
  assert.equal(saved.name, 'guides-notes-{{id}}');
  const index = JSON.parse(disk()['pages/index.json']);
  const links = index.tree['fsds.Stack'].props.children.find((c) => c.$each).$each['fsds.Stack'].props
    .children;
  assert.deepEqual(links.pop(), {
    'fsds.Button': { props: { variant: 'secondary', children: 'Notes' }, goto: saved.name },
  });
  assert.deepEqual(index, JSON.parse(original['pages/index.json']));
  copyFileSync(notes, join(out, '[id].json'));
  await press('Edit frame ' + collectionFile);
  await expect(canvas.locator('h1')).toHaveText('Fern Hollow');
  await press('Preview');
  await expect(preview.locator('h1')).toHaveText('Fern Hollow');
  await expect(preview.getByText('Field notes', { exact: true })).toBeVisible();
  await press('Back to editing');
  report.dynamic = { file: collectionFile, name: saved.name, operation: saved.operation, offline: [] };
}
try {
  if (ide) {
    const { workbench } = await import('./workbench.mjs');
    const workspace = join(out, 'workbench');
    mkdirSync(workspace);
    await workbench(workspace, folder, '.page-paper', design, 'index.json');
  } else {
    await page.goto(host.url);
    await design(page, page);
  }
  await page.goto(host.url);
  await page.getByRole('button', { name: 'Prototype', exact: true }).click();
  await expect(page.locator('[data-flow-frame]')).toHaveCount(7);
  await expect(page.locator('[data-flow-frame="guides/notes/[id].json"] h1')).toHaveText('Fern Hollow');
  for (const [file, point] of [
    ['index.json', report.home],
    ['field-guide.json', report.created],
  ]) {
    const position = await page
      .locator('[data-flow-frame="' + file + '"]')
      .evaluate((e) => ({ x: parseFloat(e.style.left), y: parseFloat(e.style.top) }));
    assert.deepEqual(position, point);
  }
  await shot('reopened-board');
  const after = disk();
  assert.deepEqual(
    Object.keys(after).filter((k) => after[k] !== before[k]),
    ['pages/index.json'],
  );
  const source = JSON.parse(after['pages/index.json']);
  const repeat = source.tree['fsds.Stack'].props.children.find((c) => c.$each).$each;
  const added = repeat['fsds.Stack'].props.children.at(-2)['fsds.Button'];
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
  await page.goto(pathToFileURL(artifact).href);
  await button('Read guide').click();
  await expect(page.locator('h1')).toHaveText('Field guide');
  await shot('built-guide');
  await button('Back').click();
  await expect(page.locator('h2')).toHaveText('Find a day hike');
  report.records = [];
  for (const item of JSON.parse(before['app.json']).items) {
    await page.goto(pathToFileURL(artifact).href);
    await expect(page.locator('h2')).toHaveText('Find a day hike');
    const row = page
      .getByText(item.name, { exact: true })
      .locator('xpath=ancestor::*[.//button[normalize-space()="Notes"]][1]');
    await row.getByRole('button', { name: 'Notes', exact: true }).click();
    await expect(page.locator('h1')).toHaveText(item.name);
    await expect(page.getByText('Field notes', { exact: true })).toBeVisible();
    await expect(page.getByText(item.description, { exact: true })).toBeVisible();
    await shot('notes-' + item.id);
    report.dynamic.offline.push({
      id: item.id,
      heading: await page.locator('h1').textContent(),
      body: item.description,
    });
    await button('Back').click();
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
  peer.close();
}
