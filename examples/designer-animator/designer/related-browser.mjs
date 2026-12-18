// Author both pages through the visible controls of a disposable Trailbook.
// The only subsequent build input is the JSON saved by Designer.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import {
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
  readdirSync,
  existsSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { spawnSync } from 'node:child_process';
import { root, discover } from '../../declarative-app/routes.mjs';
import { serve } from './serve.mjs';

const out = mkdtempSync(join(process.argv.slice(2).find((arg) => arg !== '--ide') ?? tmpdir(), 'related-'));
const scratch = resolve(root, '../../tmp');
mkdirSync(scratch, { recursive: true });
const folder = mkdtempSync(join(scratch, 'trailbook-'));
console.log({ out, folder });
const source = discover();
const files = [
  'app.json',
  'resources.json',
  'shell.css',
  ...Object.keys(source.files).map((f) => 'pages/' + f),
  ...readdirSync(root).filter((n) => n.endsWith('.mjs')),
  ...readdirSync(join(root, 'vue'))
    .filter((n) => /\.(json|m?js)$/.test(n))
    .map((n) => 'vue/' + n),
];
for (const file of files) {
  mkdirSync(dirname(join(folder, file)), { recursive: true });
  copyFileSync(join(root, file), join(folder, file));
}
const report = { observations: [], errors: [] };
const host = await serve(folder);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1480, height: 970 } });
page.on('pageerror', (e) => report.errors.push(e.message));
const journey = 'hikes/[parent]/journeys/[id].json';
const gear = 'hikes/[parent]/journeys/[plan]/gear/[id].json';
const hike = 'hikes/[id].json';
const press = (scope, name) => scope.getByRole('button', { name, exact: true }).click();
async function navigate(scope, stage, win) {
  const heading = scope.locator('h1');
  const check = async (title) => expect(heading).toHaveText(title);
  const button = (label) => scope.getByRole('button', { name: label, exact: true });
  const open = async (label, cta) => {
    const row = scope
      .getByText(label, { exact: true })
      .locator('xpath=ancestor::*[.//button[normalize-space()="' + cta + '"]][1]');
    await press(row, cta);
  };
  await check('Find a day hike');
  for (const [name, meeting, item, ready, exclude] of [
    ['Fern Hollow', 'Cedar bridge', 'Water filter', 'TO PACK', 'Trekking poles'],
    ['Mirror Tarn', 'Lake overlook', 'Trekking poles', 'PACKED', 'Water filter'],
  ]) {
    await open(name, 'Details →');
    await check(name);
    await expect(button('View trip')).toHaveCount(name === 'Fern Hollow' ? 2 : 1);
    await open(meeting, 'View trip');
    await check(meeting);
    await expect(scope.getByText(exclude, { exact: true })).toHaveCount(0);
    await expect(button('View item')).toHaveCount(name === 'Fern Hollow' ? 2 : 1);
    if (name === 'Fern Hollow') {
      await open('Trail map', 'View item');
      await check('Trail map');
      await press(scope, 'Back');
      await check(meeting);
    }
    await open(item, 'View item');
    await check(item);
    await expect(scope.getByText(ready, { exact: true })).toBeVisible();
    await expect(scope.getByText(exclude, { exact: true })).toHaveCount(0);
    const record = {
      stage,
      hike: name,
      child: await heading.innerText(),
      status: await scope.getByText(ready, { exact: true }).innerText(),
    };
    await win.screenshot({ path: join(out, stage + '-' + name.split(' ')[0] + '.png') });
    await press(scope, 'Back');
    await check(meeting);
    record.parent = await heading.innerText();
    await press(scope, 'Back');
    await check(name);
    record.returned = await heading.innerText();
    report.observations.push(record);
    if (name === 'Fern Hollow') {
      await open('West gate', 'View trip');
      await check('West gate');
      await expect(button('View item')).toHaveCount(0);
      await expect(scope.getByText('No items yet.', { exact: true })).toBeVisible();
      await press(scope, 'Back');
    }
    await press(scope, '← All hikes');
  }
  await open('Copper Peak', 'Details →');
  await expect(button('View trip')).toHaveCount(0);
  await expect(scope.getByText('No trips yet.', { exact: true })).toBeVisible();
  await press(scope, 'Plan this hike');
  await expect(scope.locator('input').first()).toHaveValue('Copper Peak');
}
async function author(d, win) {
  const snap = (name) => win.screenshot({ path: join(out, name + '.png'), animations: 'disabled' });
  const choose = async (name, value) => {
    await d.getByRole('combobox', { name, exact: true }).click();
    await d.getByRole('option', { name: value, exact: true }).click();
  };
  if (win !== page) win.on('pageerror', (error) => report.errors.push(error.message));
  await press(d, 'Prototype');
  for (const [origin, file, kind, slug, title, heading, body, label] of [
    [hike, journey, 'trips · Child of hikes', 'journeys', 'Trip details', 'meeting', 'date', 'View trip'],
    [journey, gear, 'items · Child of trips', 'gear', 'Gear details', 'item', 'ready', 'View item'],
  ]) {
    await press(d, 'New page');
    await choose('Page type', kind);
    await d.getByLabel('Page title', { exact: true }).fill(title);
    await d.getByLabel('Route', { exact: true }).fill(slug);
    const box = (name) => d.getByRole('combobox', { name, exact: true });
    await expect(box('Link from')).toContainText(origin);
    const field = '{{' + heading + '}}';
    if (!(await box('Heading field').innerText()).includes(field)) await choose('Heading field', field);
    await choose('Body field', '{{' + body + '}}');
    await d.getByLabel('Button label', { exact: true }).fill(label);
    for (const [name, expected] of [
      ['Page title', title],
      ['Route', slug],
      ['Button label', label],
    ]) {
      await expect(d.getByLabel(name, { exact: true })).toHaveValue(expected);
    }
    await expect(box('Body field')).toContainText('{{' + body + '}}');
    await expect(d.getByText('pages/' + file, { exact: true })).toBeVisible();
    await snap(slug + '-create');
    await press(d, 'Add & connect');
    await expect(d.locator('[data-flow-frame="' + file + '"]')).toBeVisible();
    await expect(
      d.locator('[data-flow-source="' + origin + '"][data-flow-destination="' + file + '"]'),
    ).toHaveCount(1);
    await press(d, 'Fit canvas');
    await snap(slug + '-board');
    if (file === gear) {
      await press(d, 'Preview');
      await navigate(d.locator('.app-preview'), 'draft', win);
      await press(d, 'Back to editing');
    }
    assert(!existsSync(join(folder, 'pages', file)));
    await press(d, 'Review & save');
    await expect(d.getByText('New page · pages/' + file)).toBeVisible();
    await snap(slug + '-review');
    await press(d, 'Apply & save');
    await expect(d.locator('.save-status')).toHaveText('Saved');
    assert(existsSync(join(folder, 'pages', file)));
    const updated = discover(folder).files;
    const repeat = updated[origin].tree['fsds.Stack'].props.children.at(-1);
    assert.equal(repeat.destination, updated[file].name);
    const incoming = repeat.$each['fsds.Stack'].props.children.at(-1)['fsds.Button'];
    assert.equal(incoming.props.children, label);
    assert.equal(updated[file].description, title);
  }
}
try {
  if (process.argv.includes('--ide')) {
    const { workbench } = await import('./workbench.mjs');
    mkdirSync(join(out, 'workbench'));
    await workbench(join(out, 'workbench'), folder, '.page-paper', author, 'index.json');
  } else {
    await page.goto(host.url);
    await author(page, page);
  }
  const saved = discover(folder);
  for (const name of files.filter((f) => f !== 'pages/' + hike))
    assert.deepEqual(readFileSync(join(root, name)), readFileSync(join(folder, name)), name);
  for (const [file, name] of [
    [hike, 'hike'],
    [journey, 'trip'],
    [gear, 'item'],
  ])
    copyFileSync(join(folder, 'pages', file), join(out, name + '.json'));
  assert.equal(saved.files[journey].operation, 'trips.get');
  assert.equal(saved.files[gear].operation, 'items.get');
  await page.goto(host.url);
  await press(page, 'Prototype');
  await press(page, 'Edit frame ' + gear);
  await expect(page.locator('.page-paper h1')).toHaveText('Water filter');
  await page.locator('.page-paper').getByRole('button', { name: 'Back', exact: true }).click();
  const properties = page.locator('.interactions');
  await expect(properties).toContainText('id ← {{plan}}');
  await expect(properties).toContainText('parent ← {{parent}}');
  await properties.scrollIntoViewIfNeeded();
  await page.screenshot({ path: join(out, 'parameters.png') });
  await press(page, 'Preview');
  await expect(page.locator('.app-preview h1')).toHaveText('Water filter');
  const job = spawnSync(process.execPath, ['build.mjs'], { cwd: join(folder, 'vue'), encoding: 'utf8' });
  writeFileSync(join(out, 'build.log'), job.stdout + job.stderr + '\nexit ' + job.status);
  assert.equal(job.status, 0, job.stderr);
  const file = join(out, 'Trailbook.html');
  copyFileSync(join(folder, 'dist/Trailbook.html'), file);
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(file).href);
  await navigate(page, 'offline', page);
  assert.deepEqual(report.errors, []);
  console.log(report);
} catch (error) {
  await page.screenshot({ path: join(out, 'failure.png') });
  throw error;
} finally {
  writeFileSync(join(out, 'observations.json'), JSON.stringify(report, null, 2));
  await browser.close();
  host.close();
}
