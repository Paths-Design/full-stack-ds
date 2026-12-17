// Exercise the actual library buttons, disk hosts and both Vue build paths.
// Only disposable copies of the example inputs are edited.
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { root } from '../../declarative-app/routes.mjs';
import { readCatalog } from './catalog-build.mjs';
import { initialize, session } from './host.mjs';
import { serve } from './serve.mjs';
import { compileFixture } from './fixture.mjs';

const out = mkdtempSync(join(process.argv[2] || tmpdir(), 'insert-'));
const write = (file, data) => writeFileSync(join(out, file), JSON.stringify(data, null, 2));
const entries = readCatalog().map((c) => c.name);
const overlays = ['Dialog', 'Sheet', 'Command', 'Toast', 'Walkthrough'];
const names = [...overlays, ...entries.filter((name) => !overlays.includes(name))];
const componentId = (name) => name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
const component = (name) => '[data-fsds-component="' + componentId(name) + '"]';
const report = { names, errors: [], requests: [] };
console.log(out);
const browser = await chromium.launch();

async function scenario(screen) {
  const mode = screen ? 'screen' : 'page';
  const proof = (report[mode] = { inserted: [], reopened: [], compiled: [], opened: [] });
  const scratch = resolve(root, '../../tmp');
  mkdirSync(scratch, { recursive: true });
  const folder = screen ? join(out, 'project') : mkdtempSync(join(scratch, 'insert-'));
  const file = 'route.json';
  if (screen) {
    cpSync(join(import.meta.dirname, 'project'), folder, { recursive: true });
    initialize(folder);
    const send = session(folder);
    const frame = send({ kind: 'insert', type: 'frame', x: 0, y: 0, width: 680, height: 4096, serial: 0 });
    const flow = send({
      kind: 'patch',
      id: frame.selected,
      changes: { direction: 'vertical' },
      serial: frame.serial,
    });
    const { review } = send({ kind: 'review', serial: flow.serial });
    send({ kind: 'apply', review: review.id, serial: flow.serial });
  } else {
    for (const item of readdirSync(root).filter((n) => /\.(json|css|mjs)$/.test(n)))
      copyFileSync(join(root, item), join(folder, item));
    cpSync(join(root, 'pages'), join(folder, 'pages'), { recursive: true });
    mkdirSync(join(folder, 'vue'));
    for (const item of readdirSync(join(root, 'vue')).filter((n) => /\.(json|m?js)$/.test(n)))
      copyFileSync(join(root, 'vue', item), join(folder, 'vue', item));
  }
  const host = await serve(folder, undefined, screen ? undefined : file);
  const page = await browser.newPage({ viewport: { width: 1350, height: 900 } });
  page.setDefaultTimeout(5000);
  page.on('pageerror', (err) => report.errors.push(err.stack));
  page.on('console', (msg) => {
    if (msg.type() === 'error') report.errors.push(msg.text());
  });
  page.on('request', (req) => {
    if (/^https?:/.test(req.url()) && !req.url().startsWith(host.url + '/')) report.requests.push(req.url());
  });
  const shot = (label) =>
    page.screenshot({ path: join(out, mode + '-' + label + '.png'), animations: 'disabled' });
  const pick = (name) => page.getByRole('button', { name, exact: true });
  const ids = new Map();
  const layer = (name) =>
    page.locator((screen ? '[data-node="' : '.page-paper [data-layer="') + ids.get(name) + '"]');
  async function check(name, loc, list) {
    const overlay = overlays.includes(name);
    const target = overlay
      ? loc.getByText('Open ' + name, { exact: true })
      : loc.locator('xpath=descendant-or-self::*[@data-fsds-component="' + componentId(name) + '"]');
    await expect(target.first(), mode + ' ' + name).toBeVisible();
    const record = await target.first().evaluate((el) => ({
      component: el.closest('[data-fsds-component]')?.dataset.fsdsComponent,
      role: el.getAttribute('role') ?? el.localName,
      text: el.innerText?.slice(0, 70),
      width: el.getBoundingClientRect().width,
    }));
    if (overlay) assert.equal(record.component, 'button');
    list.push({ name, ...record });
  }
  try {
    await page.goto(host.url);
    if (!screen) await pick('Add component').click();
    for (const name of names) {
      if (screen) await pick('Library').click();
      const row = page.locator('.catalog-row[data-contract="' + name + '"]');
      const response = page.waitForResponse(
        (r) => r.url() === host.url + '/editor' && r.request().postDataJSON().kind === 'insert',
      );
      await row.locator(screen ? '.library button' : '.palette-list button').click();
      const { state, error } = await (await response).json();
      assert(!error, name + ' ' + error);
      assert(state.dirty && state.selected);
      ids.set(name, state.selected);
      await check(name, layer(name), proof.inserted);
      if (name === 'Card' || name === 'Tabs') await shot(name);
    }
    assert.equal(new Set(ids.values()).size, entries.length);
    if (screen) await page.getByTitle('Review code and save', { exact: true }).click();
    else await pick('Review & save').click();
    await pick('Apply & save').click();
    await expect(
      page.getByText(screen ? 'Saved to project' : 'Saved to pages/' + file, { exact: true }),
    ).toBeVisible();
    await page.reload();
    for (const name of names) await check(name, layer(name), proof.reopened);
    let url;
    if (screen) {
      const result = spawnSync(process.execPath, [join(import.meta.dirname, 'check.mjs'), folder], {
        encoding: 'utf8',
      });
      write('consumer-check.json', { exit: result.status, stdout: result.stdout, stderr: result.stderr });
      assert.equal(result.status, 0, result.stdout + result.stderr);
      url = await compileFixture(folder, join(out, 'screen.html'));
    } else {
      const result = spawnSync(process.execPath, ['build.mjs'], {
        cwd: join(folder, 'vue'),
        encoding: 'utf8',
      });
      write('build.json', { exit: result.status, stdout: result.stdout, stderr: result.stderr });
      assert.equal(result.status, 0, result.stderr);
      copyFileSync(join(folder, 'pages', file), join(out, file));
      copyFileSync(join(folder, 'dist/Trailbook.html'), join(out, 'Trailbook.html'));
      url = pathToFileURL(join(out, 'Trailbook.html')).href;
    }
    await page.context().setOffline(true);
    await page.goto(url);
    if (!screen) await pick('Plan a hike').click();
    const children = page.locator('.trail-sheet > *');
    const offset = screen ? 0 : (await children.count()) - names.length;
    assert(offset >= 0);
    for (const [i, name] of names.entries())
      await check(name, screen ? layer(name) : children.nth(offset + i), proof.compiled);
    for (const name of overlays) {
      const panel = page.locator(component(name));
      await pick('Open ' + name).click();
      // Toast keeps the empty live region mounted after its status is dismissed.
      const surface =
        name === 'Toast'
          ? panel.getByRole('status')
          : name === 'Walkthrough'
            ? panel
            : panel.getByRole('dialog');
      await expect(surface).toBeVisible();
      const text = await surface.innerText();
      assert(text.trim(), name);
      proof.opened.push({ name, text });
      await shot(name);
      if (name === 'Walkthrough') await panel.locator('.walkthrough__skip').click();
      else if (name === 'Toast') await panel.locator('button').last().click();
      else await page.keyboard.press('Escape');
      await expect(surface).not.toBeVisible();
    }
    const tabs = page.locator(component('Tabs'));
    await tabs.getByRole('tab').nth(1).click();
    await expect(tabs.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true');
    proof.secondTab = await tabs.getByRole('tabpanel').innerText();
    assert(proof.secondTab.trim());
    console.log(
      mode,
      proof.inserted.length,
      proof.reopened.length,
      proof.compiled.length,
      proof.opened.length,
    );
  } catch (error) {
    await shot('failure');
    throw error;
  } finally {
    await page.close();
    host.close();
  }
}
try {
  for (const screen of [false, true]) {
    try {
      await scenario(screen);
    } catch (err) {
      report.errors.push(err.stack);
      console.error(err);
    }
  }
  assert.deepEqual(report.requests, []);
  assert.deepEqual(report.errors, []);
} finally {
  write('insertion.json', report);
  await browser.close();
}
