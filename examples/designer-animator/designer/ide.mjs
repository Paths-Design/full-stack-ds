// Run only against a new, disposable workspace with an isolated VS Code profile.
import { chromium } from '@playwright/test';
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, writeFileSync, mkdirSync, copyFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { setTimeout as delay } from 'node:timers/promises';
import { tmpdir } from 'node:os';
import assert from 'node:assert/strict';
import { compileFixture } from './fixture.mjs';
import { initialize } from './host.mjs';
const out = mkdtempSync(join(process.argv[2] || tmpdir(), 'ide-'));
console.log(out);
const folder = join(out, 'screen'),
  profile = join(out, 'profile');
mkdirSync(folder);
mkdirSync(join(profile, 'User'), { recursive: true });
writeFileSync(
  join(profile, 'User', 'settings.json'),
  JSON.stringify({
    'workbench.startupEditor': 'none',
    'telemetry.telemetryLevel': 'off',
    'update.mode': 'none',
    'chat.disableAIFeatures': true,
    'workbench.tips.enabled': false,
    'window.restoreWindows': 'none',
    'extensions.autoUpdate': false,
  }),
);
const sample = process.argv[3];
const packageProject =
  sample && JSON.parse(readFileSync(join(sample, 'design.json'), 'utf8')).target === 'vue-package';
if (sample) {
  for (const f of ['design.json', 'Design.vue']) copyFileSync(join(sample, f), join(folder, f));
} else initialize(folder);
for (const f of ['main.mjs', 'index.html'])
  copyFileSync(new URL('project/' + f, import.meta.url), join(folder, f));
const cli = process.env.DESIGNER_CODE || '/Applications/Visual Studio Code.app/Contents/MacOS/Code';
const proc = spawn(
  cli,
  [
    '--user-data-dir=' + profile,
    '--extensions-dir=' + join(out, 'extensions'),
    '--disable-updates',
    '--skip-welcome',
    '--skip-release-notes',
    '--new-window',
    '--remote-debugging-port=0',
    '--extensionDevelopmentPath=' + join(import.meta.dirname, 'extension'),
    '--extensionTestsPath=' + join(import.meta.dirname, 'extension', 'smoke.cjs'),
    folder,
  ],
  { stdio: ['ignore', 'pipe', 'pipe'], env: { ...process.env, DESIGNER_SMOKE_DIR: folder } },
);
let endpoint;
proc.stdout.on('data', (d) => process.stdout.write(d));
proc.stderr.on('data', (d) => {
  process.stderr.write(d);
  endpoint ??= String(d).match(
    /DevTools listening on (ws:\/\/127\.0\.0\.1:\d+\/devtools\/browser\/[\w-]+)/,
  )?.[1];
});
let browser, window;
try {
  const portFile = join(profile, 'DevToolsActivePort');
  for (let i = 0; i < 100 && !endpoint && proc.exitCode === null; i++) {
    if (existsSync(portFile)) {
      const [port, path] = readFileSync(portFile, 'utf8').split('\n');
      if (port && path) endpoint = 'ws://127.0.0.1:' + port + path;
    }
    await delay(150);
  }
  assert(endpoint, 'No debugging endpoint on the disposable Code window');
  browser = await chromium.connectOverCDP(endpoint);
  let designer;
  for (let i = 0; i < 160 && !designer && proc.exitCode === null; i++) {
    window = browser
      .contexts()[0]
      ?.pages()
      .find((p) => p.url().includes('workbench'));
    if (window) {
      const manage = window.getByText('Manage', { exact: true }).first();
      if (
        (await manage.isVisible()) &&
        (await window.getByText(/Restricted Mode is intended/).isVisible()) &&
        !(await window.getByText('Trust', { exact: true }).first().isVisible())
      ) {
        await manage.click({ timeout: 1500 });
        await delay(400);
      }
      const trust = window.getByRole('button', { name: /^(Yes, I trust the authors|Trust)$/i }).first();
      if ((await trust.isVisible()) && existsSync(join(out, 'workspace-ok'))) {
        const text = await window.locator('body').innerText();
        assert(existsSync(join(out, 'workspace-ok')), 'Unexpected trust prompt');
        console.log('Trust UI', text.slice(0, 700));
        await trust.click({ timeout: 2000 });
      }
      for (const f of window.frames()) {
        if (
          f.url().startsWith('vscode-webview:') &&
          (await f.locator(sample ? '.selection' : '.intro button').count())
        ) {
          designer = f;
          break;
        }
      }
    }
    await delay(150);
  }
  assert(designer, 'Missing Designer webview');
  if (packageProject) {
    await designer.locator('.layer').filter({ hasText: 'Published' }).click({ timeout: 4000 });
    const input = designer.getByLabel('Title', { exact: true });
    await input.fill('Saved in VS Code');
    await input.press('Enter');
    await designer.getByRole('heading', { name: 'Saved in VS Code' }).waitFor({ timeout: 4000 });
    await window.screenshot({ path: join(out, 'instance.png') });
    await designer.locator('.layer').filter({ hasText: 'Trail card' }).click();
  } else if (sample) {
    await designer.locator('.layer').filter({ hasText: 'Heading' }).click({ timeout: 4000 });
    const headingId = await designer.locator('.row.chosen').getAttribute('data-layer');
    const picker = designer.getByRole('combobox', { name: 'HTML element' });
    await picker.click({ timeout: 4000 });
    await designer.locator('[role="option"][data-value="h2"]').click({ timeout: 4000 });
    await designer.locator('article > h2[data-node="' + headingId + '"]').waitFor({ timeout: 4000 });
    await window.screenshot({ path: join(out, 'semantics.png') });
    const input = designer.getByLabel('Content', { exact: true });
    await input.fill('Along the Pacific', { timeout: 4000 });
    await input.press('Enter');
    await designer.getByText('Along the Pacific', { exact: true }).waitFor({ timeout: 4000 });
    await designer.locator('.layer').filter({ hasText: 'Trail card' }).click();
  } else await designer.locator('.intro button').click({ timeout: 4000 });
  const title = designer.getByLabel('Layer name', { exact: true });
  await title.fill('From VS Code', { timeout: 4000 });
  await title.press('Enter');
  await designer.locator('.layer').getByText('From VS Code').waitFor({ timeout: 4000 });
  await designer.getByTitle('Review code and save').click();
  await designer.getByText('Apply & save').click();
  await designer.getByText('Saved to project').waitFor({ timeout: 4000 });
  await window.screenshot({ path: join(out, 'vscode.png') });
  const doc = JSON.parse(readFileSync(join(folder, 'design.json'), 'utf8')).document;
  assert.equal(doc.nodes[0].label, 'From VS Code');
  assert(readFileSync(join(folder, 'Design.vue'), 'utf8').includes(doc.nodes[0].id));
  if (packageProject) {
    const original = JSON.parse(readFileSync(join(sample, 'design.json'), 'utf8')).document;
    const first = original.nodes.find((n) => n.label === 'Published');
    first.parameterBindings.content.value = 'Saved in VS Code';
    original.nodes[0].label = 'From VS Code';
    assert.deepEqual(doc.nodes, original.nodes);
  } else if (sample) {
    assert.equal(doc.nodes[2].content, 'Along the Pacific');
    assert.equal(JSON.parse(readFileSync(join(folder, 'design.json'), 'utf8')).html[doc.nodes[2].id], 'h2');
    assert(readFileSync(join(folder, 'Design.vue'), 'utf8').includes('Along the Pacific'));
  }
  console.log('Code wrote', doc.nodes[0].label, 'revision', doc.revision);
  for (const file of ['main.mjs', 'index.html'])
    assert.deepEqual(
      readFileSync(join(folder, file)),
      readFileSync(new URL('project/' + file, import.meta.url)),
    );
  // Exercise a real unsaved VS Code document while a reviewed change is pending.
  const saved = readFileSync(join(folder, 'Design.vue'));
  const design = readFileSync(join(folder, 'design.json'));
  await title.fill('Do not publish', { timeout: 4000 });
  await title.press('Enter');
  await designer.locator('.layer').getByText('Do not publish').waitFor({ timeout: 4000 });
  await designer.getByTitle('Review code and save').click();
  await designer.getByText('Apply & save').waitFor({ timeout: 4000 });
  writeFileSync(join(out, 'check-buffer'), 'begin');
  for (let i = 0; i < 100 && !existsSync(join(out, 'dirty')); i++) await delay(50);
  assert(existsSync(join(out, 'dirty')), 'Expected an unsaved editor buffer');
  await designer.getByText('Apply & save').click();
  await designer.getByText('Save or discard the unsaved editor buffer first.').waitFor({ timeout: 4000 });
  assert.deepEqual(readFileSync(join(folder, 'Design.vue')), saved);
  assert.deepEqual(readFileSync(join(folder, 'design.json')), design);
  await window.screenshot({ path: join(out, 'conflict.png') });
  console.log('Dirty VS Code buffer refused, both files retained');
} catch (error) {
  if (window && !window.isClosed()) {
    console.error((await window.locator('body').innerText()).slice(0, 1100));
    console.error(window.frames().map((f) => f.url().slice(0, 75)));
    await window.screenshot({ path: join(out, 'failure.png') });
  }
  throw error;
} finally {
  await browser?.close();
  writeFileSync(join(out, 'end'), 'stop');
  for (let i = 0; i < 40 && proc.exitCode === null; i++) await delay(125);
  if (proc.exitCode === null) proc.kill();
}

const url = await compileFixture(folder, join(out, 'app.html'));
const consumer = await chromium.launch();
try {
  const page = await consumer.newPage({ offline: true, viewport: { width: 720, height: 440 } });
  await page.goto(url);
  const doc = JSON.parse(readFileSync(join(folder, 'design.json'), 'utf8')).document;
  await page.locator(sample ? 'article[data-node]' : 'section[data-node]').waitFor({ timeout: 4000 });
  if (packageProject) {
    const alerts = page.getByRole('alert');
    assert.equal(await alerts.count(), 2);
    assert.equal(await alerts.nth(0).getByRole('heading').innerText(), 'Saved in VS Code');
    assert.equal(await alerts.nth(1).getByRole('heading').innerText(), 'Changes pending');
    await alerts.nth(0).getByRole('button').click();
    assert.equal(
      await page.locator('output').innerText(),
      'Activated ' + doc.nodes.find((n) => n.label === 'Published').id,
    );
  } else if (sample) {
    const input = JSON.parse(readFileSync(join(sample, 'design.json'), 'utf8')).document;
    assert.deepEqual(
      doc.nodes.map((l) => l.id),
      input.nodes.map((l) => l.id),
    );
    assert.equal(input.nodes[2].content, 'Along the coast');
    assert.equal(await page.getByRole('heading', { level: 2, name: 'Along the Pacific' }).count(), 1);
    assert.equal(
      await page.locator('[data-node="' + input.nodes[2].id + '"]').innerText(),
      'Along the Pacific',
    );
    assert.deepEqual(
      doc.nodes.map((n) => n.children),
      input.nodes.map((n) => n.children),
    );
    const action = page.getByRole('button', { name: 'Explore trails' });
    await action.press('Enter');
    assert.equal(
      await page.locator('output').innerText(),
      'Activated ' + input.nodes.find((n) => n.parameterBindings?.label.value === 'Explore trails').id,
    );
  }
  const state = { url, revision: doc.revision, consumer: await page.locator('main').innerText() };
  console.log(state);
  writeFileSync(join(out, 'runtime.json'), JSON.stringify(state, null, 2));
  await page.screenshot({ path: join(out, 'consumer.png') });
} finally {
  await consumer.close();
}
