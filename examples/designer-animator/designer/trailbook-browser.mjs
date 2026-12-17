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

const out = mkdtempSync(join(process.argv.slice(2).find((arg) => arg !== '--ide') ?? tmpdir(), 'trailbook-'));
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
const page = await browser.newPage({ viewport: { width: 1050, height: 1000 } });
const shot = (name) => page.screenshot({ path: join(out, name + '.png'), animations: 'disabled' });
page.on('pageerror', (e) => report.errors.push(e.message));
page.on('console', (event) => {
  if (event.type() === 'error') report.errors.push(event.text());
});
page.setDefaultTimeout(6000);
const button = (name) => page.getByRole('button', { name, exact: true });
const click = (name) => button(name).click();
const preview = page.getByRole('main', { name: 'App preview' });
const color = 'rgb(113, 66, 158)';
const accent = '#71429E';
try {
  await page.goto(host.url);
  await expect(page.locator('.page-file')).toContainText('pages/index.json');
  await expect(page.locator('.page-paper')).toContainText('Fern Hollow');
  await shot('home');
  await click('Library');
  await click('Theme');
  await click('Night');
  await click('Edit Control Radius');
  const radius = page.getByLabel('Control Radius value', { exact: true });
  await radius.fill('0');
  await expect(button('Apply')).toBeDisabled();
  await radius.fill('27');
  await click('Apply');
  await expect(button('Edit Control Radius')).toContainText('27 px');
  await click('Preview');
  const first = button('Details →').first();
  await expect(first).toHaveCSS('background-color', 'rgb(181, 223, 174)');
  await expect(first).toHaveCSS('border-top-left-radius', '27px');
  report.nightRadius = await first.evaluate((el) => getComputedStyle(el).borderTopLeftRadius);
  await click('Day / Night');
  await expect(first).toHaveCSS('border-top-left-radius', '27px');
  await click('Back to editing');
  await click('Undo');
  await expect(page.locator('.save-status')).toHaveText('Saved');
  await click('Day');
  await click('Edit Accent');
  await page.getByLabel('Accent value', { exact: true }).fill(accent);
  await shot('theme');
  await click('Apply');
  await expect(page.locator('.save-status')).toHaveText('Unsaved');
  await expect(button('Edit Accent')).toContainText(accent);
  await click('Preview');
  await expect(preview).toContainText('Fern Hollow');
  await expect(button('Details →').first()).toHaveCSS('background-color', color);
  report.draft = await button('Details →')
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  await shot('draft');
  await click('Level: All');
  await expect(button('Details →')).toHaveCount(1);
  await click('Reset');
  await expect(button('Details →')).toHaveCount(3);
  await click('Day / Night');
  await expect(button('Details →').first()).not.toHaveCSS('background-color', color);
  await click('Day / Night');
  await expect(button('Details →').first()).toHaveCSS('background-color', color);
  await click('Plan a hike');
  await expect(preview).toContainText('Where are you headed?');
  await shot('route');
  await click('Back to editing');
  await expect(button('Edit Accent')).toContainText(accent);
  assert.deepEqual(disk(), before);
  await click('Review & save');
  await expect(page.getByRole('dialog')).toContainText('app.json / themes/day/accent');
  await click('Apply & save');
  await expect(page.locator('.save-status')).toHaveText('Saved');
  await expect(page.getByText('Saved to app.json', { exact: true })).toBeVisible();
  await click('Add component');
  await expect(page.getByLabel('Search library', { exact: true })).toBeVisible();
  const after = disk();
  assert.deepEqual(
    Object.keys(after).filter((key) => before[key] !== after[key]),
    ['app.json'],
  );
  assert.equal(
    after['app.json'],
    before['app.json'].replace(JSON.parse(before['app.json']).themes.day.accent, accent),
  );
  writeFileSync(join(out, 'app.json'), after['app.json']);
  await page.reload();
  await page.getByRole('combobox', { name: 'Edit page' }).click();
  await page.getByRole('option', { name: 'hikes/[id].json', exact: true }).click();
  await expect(page.locator('.page-file')).toContainText('hikes/[id].json');
  await click('Preview');
  await expect(preview).toContainText('Fern Hollow');
  await click('Plan this hike');
  await expect(preview.locator('input').first()).toHaveValue('Fern Hollow');
  await shot('assignment');
  report.assigned = await preview.locator('input').first().inputValue();
  const job = spawnSync(process.execPath, ['build.mjs'], { cwd: join(folder, 'vue'), encoding: 'utf8' });
  writeFileSync(join(out, 'build.log'), job.stdout + job.stderr + '\nexit ' + job.status);
  assert.equal(job.status, 0, job.stderr);
  const artifact = join(out, 'Trailbook.html');
  copyFileSync(join(folder, 'dist/Trailbook.html'), artifact);
  await page.context().setOffline(true);
  await page.goto(pathToFileURL(artifact).href);
  await expect(button('Details →').first()).toHaveCSS('background-color', color);
  report.rebuilt = await button('Details →')
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  await shot('built');
  await click('Day / Night');
  await expect(button('Details →').first()).toHaveCSS('background-color', 'rgb(181, 223, 174)');
  report.night = await button('Details →')
    .first()
    .evaluate((el) => getComputedStyle(el).backgroundColor);
  if (process.argv.includes('--ide')) {
    // No file is selected. The command itself must open the populated home.
    const { workbench } = await import('./workbench.mjs');
    const workspace = join(out, 'workbench');
    mkdirSync(workspace);
    await workbench(workspace, folder, '.page-paper', async (d, window) => {
      await expect(d.locator('.page-file')).toContainText('pages/index.json');
      const press = (name) => d.getByRole('button', { name, exact: true }).click();
      await press('Library');
      await press('Theme');
      await press('Edit Accent');
      await expect(d.getByLabel('Accent value', { exact: true })).toHaveValue(accent);
      await d.getByLabel('Accent value', { exact: true }).fill('#951367');
      await press('Apply');
      await expect(d.locator('.save-status')).toHaveText('Unsaved');
      await window.screenshot({ path: join(out, 'ide-theme.png') });
      await press('Preview');
      const preview = d.locator('.app-preview');
      const action = preview.getByRole('button', { name: 'Details →', exact: true }).first();
      await expect(action).toHaveCSS('background-color', 'rgb(149, 19, 103)');
      report.ideDraft = await action.evaluate((el) => getComputedStyle(el).backgroundColor);
      await action.click();
      await expect(preview).toContainText('Plan this hike');
      await window.screenshot({ path: join(out, 'ide-preview.png') });
      await press('Back to editing');
      await press('Undo');
      await expect(d.locator('.save-status')).toHaveText('Saved');
      assert.deepEqual(disk(), after);
    });
  }
  assert.deepEqual(report.errors, []);
  console.log(report);
} catch (error) {
  await shot('failure');
  throw error;
} finally {
  writeFileSync(join(out, 'observations.json'), JSON.stringify(report, null, 2));
  await browser.close();
  host.close();
}
