// Installed-package consumer, project-owned runtime and save/rebuild witness.
import assert from 'node:assert/strict';
import {
  readFileSync,
  writeFileSync,
  mkdirSync,
  copyFileSync,
  cpSync,
  mkdtempSync,
  realpathSync,
} from 'node:fs';
import { resolve, join } from 'node:path';
import { createHash } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { chromium } from '@playwright/test';
import { startProject, attachProject } from './runtime/project.mjs';
import { serve } from './serve.mjs';
import { session } from './host.mjs';
import { project } from './model.mjs';
import { emit } from './emit.mjs';
const repo = resolve(import.meta.dirname, '../../..');
const example = resolve(process.argv[2] || '');
assert(process.argv[2], 'Pass a saved Designer project directory');
const out = mkdtempSync(join(resolve(process.argv[3] || tmpdir()), 'runtime-'));
console.log(out);
const folder = join(out, 'project'),
  packs = join(out, 'packs');
mkdirSync(folder);
mkdirSync(packs);
const commands = [];
function run(command, args, cwd) {
  const result = spawnSync(command, args, {
    cwd,
    encoding: 'utf8',
    env: { ...process.env, npm_config_ignore_scripts: 'true' },
  });
  const entry = {
    command: [command, ...args],
    cwd,
    exit: result.status,
    stdout: result.stdout,
    stderr: result.stderr,
  };
  commands.push(entry);
  writeFileSync(join(out, 'commands.json'), JSON.stringify(commands, null, 2));
  assert.equal(result.status, 0, entry.stderr + '\n' + entry.stdout);
  return result.stdout;
}
// Pack copies to keep prepack lifecycle operations outside shared repository sources.
const archives = {};
for (const name of ['ds-iconography', 'ds-tokens', 'ds-vue']) {
  const source = join(repo, 'packages', name),
    temp = join(out, name);
  mkdirSync(temp);
  const manifest = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'));
  delete manifest.scripts;
  delete manifest.devDependencies;
  if (manifest.dependencies?.['@fsds/iconography'])
    manifest.dependencies['@fsds/iconography'] = archives['@fsds/iconography'];
  for (const file of manifest.files) {
    mkdirSync(resolve(join(temp, file), '..'), { recursive: true });
    cpSync(join(source, file), join(temp, file), { recursive: true });
  }
  writeFileSync(join(temp, 'package.json'), JSON.stringify(manifest));
  archives[manifest.name] =
    'file:' + join(packs, run('npm', ['pack', '--ignore-scripts', '--pack-destination', packs], temp).trim());
}
for (const name of ['design.json', 'Design.vue']) copyFileSync(join(example, name), join(folder, name));
for (const name of ['main.mjs', 'project.css'])
  copyFileSync(new URL('./runtime/' + name, import.meta.url), join(folder, name));
writeFileSync(
  join(folder, 'index.html'),
  '<!doctype html><html lang="en"><head><meta charset="utf-8"><title>Independent Designer consumer</title></head><body><div id="app"></div><script type="module" src="./main.mjs"></script></body></html>',
);
writeFileSync(
  join(folder, 'package.json'),
  JSON.stringify({
    name: 'designer-independent-consumer',
    private: true,
    type: 'module',
    packageManager: JSON.parse(readFileSync(join(repo, 'package.json'))).packageManager,
    dependencies: { ...archives, vue: '3.5.34', vite: '8.0.13', '@vitejs/plugin-vue': '6.0.6' },
  }),
);
run('pnpm', ['install', '--prefer-offline', '--ignore-scripts'], folder);
writeFileSync(
  join(folder, 'vite.config.mjs'),
  "import {defineConfig} from 'vite';import vue from '@vitejs/plugin-vue';export default defineConfig({plugins:[vue()]})\n",
);
run('pnpm', ['exec', 'vite', 'build'], folder);
writeFileSync(
  join(folder, 'tsconfig.json'),
  JSON.stringify({
    compilerOptions: {
      strict: true,
      allowJs: true,
      checkJs: true,
      noEmit: true,
      target: 'ES2022',
      module: 'ESNext',
      moduleResolution: 'Bundler',
      types: ['vite/client'],
    },
    include: ['Design.vue', 'main.mjs'],
  }),
);
function checkConsumer() {
  const inputs = run(
    join(repo, 'packages/ds-vue/node_modules/.bin/vue-tsc'),
    ['--project', join(folder, 'tsconfig.json'), '--listFilesOnly'],
    folder,
  ).split(/\r?\n/);
  assert(inputs.includes(join(folder, 'Design.vue')) && inputs.includes(join(folder, 'main.mjs')));
  assert(
    inputs.some(
      (p) =>
        p.startsWith(folder + '/node_modules/') && p.includes('/@fsds/vue/') && p.endsWith('/index.d.ts'),
    ),
  );
  run(
    join(repo, 'packages/ds-vue/node_modules/.bin/vue-tsc'),
    ['--project', join(folder, 'tsconfig.json'), '--pretty', 'false'],
    folder,
  );
}
const required = createRequire(join(folder, 'package.json'));
assert(realpathSync(required.resolve('@fsds/vue')).startsWith(folder));
assert(!realpathSync(required.resolve('@fsds/vue')).includes('/packages/ds-vue/'));
const report = { out, folder, package: required.resolve('@fsds/vue'), commands, observations: [] };
if (process.argv[4] === '--prepare') {
  checkConsumer();
  console.log('Prepared', folder);
  process.exit(0);
}
const browser = await chromium.launch();
let owned, editor;
try {
  owned = await startProject(folder);
  const attached = await attachProject(owned.url, folder);
  await assert.rejects(attachProject(owned.url, out), /Different project folder/);
  report.url = owned.url;
  report.ownership = [owned.ownership, attached.ownership];
  const page = await browser.newPage({ viewport: { width: 1000, height: 900 } });
  page.setDefaultTimeout(10000);
  await page.goto(owned.url);
  await page.locator('#designer-runtime[data-state="current"]').waitFor();
  assert(
    (await page.locator('[data-fsds-component="alert-notice"]').count()) > 0,
    'Sample must contain real Notice instances',
  );
  assert.match(await page.locator('#designer-runtime').innerText(), /^Saved \d+ · Rendered \d+ · current$/);
  const dismiss = page.getByRole('button', { name: 'Fermer le message' }).first();
  await dismiss.click();
  const action = JSON.parse(await page.locator('#application-action').innerText());
  assert.deepEqual(action, [
    JSON.parse(readFileSync(join(folder, 'design.json'))).document.nodes.find(
      (n) => n.definitionRef?.definitionId === 'definition.alertnotice',
    ).id,
  ]);
  report.observations.push({
    kind: 'initial',
    status: await owned.status(),
    action,
    provider: await dismiss.innerText(),
    font: await dismiss.evaluate((el) => getComputedStyle(el.closest('[role=alert]')).fontFamily),
    border: await dismiss.evaluate((el) => getComputedStyle(el.closest('[role=alert]')).borderWidth),
  });
  assert.equal(report.observations[0].border, '3px');
  assert.match(report.observations[0].font, /Georgia/);
  const computedFill = await dismiss.evaluate(
    (el) => getComputedStyle(el.closest('[role=alert]')).backgroundColor,
  );
  report.observations[0].computedFill = computedFill;
  assert.equal(computedFill, 'rgb(234, 216, 255)');
  await page.screenshot({ path: join(out, 'current.png') });
  editor = await serve(folder, attached);
  const designer = await browser.newPage({ viewport: { width: 1460, height: 950 } });
  designer.setDefaultTimeout(7000);
  await designer.goto(editor.url);
  const selected = '.row.chosen[data-layer="' + action[0] + '"]';
  await designer
    .locator('.layer')
    .filter({ has: designer.getByText('Published', { exact: true }) })
    .click();
  await designer.locator(selected).waitFor();
  const snapshot = () =>
    ['design.json', 'Design.vue', 'main.mjs'].map((n) =>
      createHash('sha256')
        .update(readFileSync(join(folder, n)))
        .digest('hex'),
    );
  const prior = snapshot();
  const [peer] = await Promise.all([
    designer.context().waitForEvent('page'),
    designer.getByRole('link', { name: /Animator/ }).click(),
  ]);
  peer.setDefaultTimeout(7000);
  const inspect = async () => {
    await peer.locator('[data-selection="' + action[0] + '"]').waitFor();
    assert.equal(await peer.locator('[aria-current=true]').getAttribute('data-target'), action[0]);
    assert.equal(await peer.locator('h1').innerText(), 'Saved');
  };
  await inspect();
  const link = new URL(peer.url());
  link.searchParams.set('revision', '0');
  assert.equal((await fetch(link)).status, 400);
  await peer.getByRole('link', { name: 'Draft', exact: true }).click();
  assert.equal(await peer.locator('h1').innerText(), 'Changes pending');
  await peer.getByRole('link', { name: 'Published', exact: true }).click();
  await inspect();
  await peer.screenshot({ path: join(out, 'animator.png') });
  await peer.getByRole('link', { name: /Open in Designer/ }).click();
  await peer.locator(selected).waitFor();
  await peer.close();
  assert.deepEqual(snapshot(), prior);
  report.observations.push({
    kind: 'animator-return',
    selected: action[0],
    title: 'Saved',
    staleRevision: 400,
    unchanged: prior,
  });
  await designer.getByRole('button', { name: 'Saved project' }).click();
  const app = designer.frameLocator('iframe[title="Saved project"]');
  await app.locator('#designer-runtime[data-state="current"]').waitFor();
  const bounds = await designer.locator('iframe[title="Saved project"]').boundingBox();
  const toolbar = await designer.locator('header.bar').boundingBox();
  assert.equal(bounds.y, toolbar.y + toolbar.height);
  assert.equal(bounds.y + bounds.height, designer.viewportSize().height);
  report.projectViewport = { bounds, toolbar };
  const control = app.getByRole('button', { name: 'Fermer le message' }).first();
  assert.equal(
    await control.evaluate((el) => getComputedStyle(el.closest('[role=alert]')).backgroundColor),
    computedFill,
  );
  await control.click();
  assert.deepEqual(JSON.parse(await app.locator('#application-action').innerText()), action);
  await designer.screenshot({ path: join(out, 'embedded.png') });
  await designer.getByRole('button', { name: 'Back to editing' }).click();
  await designer.locator(selected).waitFor();
  await designer.close();
  editor.close();
  editor = null;
  report.observations.push({ kind: 'embedded', computedFill, action });
  await attached.close();
  assert.equal((await fetch(owned.url)).status, 200);
  report.observations.push({ kind: 'attached-close', stillServing: true });
  // Save through the same host used by Designer, then observe the application HMR.
  const dispatch = session(folder);
  let state = dispatch({ kind: 'read' });
  const text = state.layers.find((l) => l.type === 'text');
  assert(text, 'Sample must contain editable text');
  state = dispatch({
    kind: 'patch',
    id: text.id,
    changes: { content: 'Saved in independent application' },
    serial: state.serial,
  });
  state = dispatch({ kind: 'review', serial: state.serial });
  state = dispatch({ kind: 'apply', review: state.review.id, serial: state.serial });
  await page.getByText('Saved in independent application', { exact: true }).waitFor();
  await page
    .locator('#designer-runtime[data-state="current"][data-revision="' + state.revision + '"]')
    .waitFor();
  assert.equal((await owned.status()).renderedRevision, state.revision);
  report.observations.push({ kind: 'saved', id: text.id, status: await owned.status() });

  // A valid host publication can still be unbuildable in the caller's project.
  // Change only an application-owned import in this isolated fixture, then repair it.
  const caller = join(folder, 'main.mjs'),
    good = readFileSync(caller, 'utf8');
  const pair = snapshot().slice(0, 2);
  try {
    writeFileSync(caller, "import './missing-app-dependency.mjs';\n" + good);
    await page.locator('#designer-runtime[data-state="failed"]').waitFor();
    const failure = await owned.status();
    assert.equal(failure.matches, true);
    assert.equal(failure.savedRevision, state.revision);
    assert.match(failure.error, /missing-app-dependency/);
    assert.throws(() => run('pnpm', ['exec', 'vite', 'build'], folder), /missing-app-dependency/);
    assert.equal(commands.at(-1).exit, 1);
    assert.deepEqual(snapshot().slice(0, 2), pair);
    report.observations.push({
      kind: 'saved-but-project-build-failed',
      status: failure,
      pair,
      exit: commands.at(-1).exit,
    });
    await page.screenshot({ path: join(out, 'application-error.png') });
  } finally {
    writeFileSync(caller, good);
  }
  run('pnpm', ['exec', 'vite', 'build'], folder);
  // Vite reloads the entry itself. Wait for that navigation and the exact mounted document.
  await page
    .locator('#designer-runtime[data-state="current"][data-revision="' + state.revision + '"]')
    .waitFor();
  assert.deepEqual(snapshot().slice(0, 2), pair);
  report.observations.push({ kind: 'application-repaired', status: await owned.status(), pair });
  const sourcePath = join(folder, 'Design.vue'),
    savedSource = readFileSync(sourcePath, 'utf8');
  writeFileSync(sourcePath, savedSource + '\n');
  await page.locator('#designer-runtime[data-state="stale"]').waitFor();
  const drift = await owned.status();
  assert.equal(drift.matches, false);
  assert.equal(drift.savedRevision, drift.renderedRevision);
  report.observations.push({ kind: 'same-revision-drift', status: drift });
  writeFileSync(sourcePath, savedSource);
  await page.locator('#designer-runtime[data-state="current"]').waitFor();
  const before = JSON.parse(readFileSync(join(folder, 'design.json'), 'utf8'));
  // Keep one real client on the old mount while replacing both files coherently.
  const frozen = await browser.newPage();
  frozen.setDefaultTimeout(5000);
  await frozen.routeWebSocket('**/*', () => {});
  await frozen.goto(owned.url);
  await frozen.locator('#designer-runtime[data-state="current"]').waitFor();
  const branch = structuredClone(before);
  branch.document.nodes.find((n) => n.id === text.id).content = 'External replacement';
  const replacePair = (source) => {
    writeFileSync(join(folder, 'design.json'), JSON.stringify(source, null, 2) + '\n');
    writeFileSync(sourcePath, emit(project(source)));
  };
  replacePair(branch);
  await page.getByText('External replacement', { exact: true }).waitFor();
  await page.locator('#designer-runtime[data-state="current"]').waitFor();
  await frozen.getByText('Saved in independent application', { exact: true }).waitFor();
  const witness = async (p) =>
    p.evaluate(() => ({
      badge: document.getElementById('designer-runtime').innerText,
      content: document.querySelector('article').innerText,
      source: document.querySelector('[data-design-revision]').dataset.designSource,
    }));
  try {
    await frozen.locator('#designer-runtime[data-state="stale"]').waitFor();
  } finally {
    report.observations.push({
      kind: 'same-revision-replacement',
      stale: await witness(frozen),
      current: await witness(page),
      status: await owned.status(),
    });
    await frozen.screenshot({ path: join(out, 'missed-update.png') });
  }
  assert.notEqual((await witness(frozen)).source, (await witness(page)).source);
  assert.equal((await witness(page)).source, (await owned.status()).sourceHash);
  await frozen.close();
  replacePair(before);
  await page.getByText('Saved in independent application', { exact: true }).waitFor();
  await page.locator('#designer-runtime[data-state="current"]').waitFor();
  const rendered = before.document.revision;
  before.document.revision++;
  writeFileSync(join(folder, 'design.json'), JSON.stringify(before, null, 2) + '\n');
  await page.locator('#designer-runtime[data-state="stale"]').waitFor();
  const stale = await owned.status();
  assert.equal(stale.renderedRevision, rendered);
  assert.equal(stale.savedRevision, rendered + 1);
  report.observations.push({ kind: 'json-alone-is-stale', status: stale });
  writeFileSync(join(folder, 'Design.vue'), '<template><div></template>');
  await page.locator('#designer-runtime[data-state="failed"]').waitFor();
  const failed = await owned.status();
  assert(failed.error);
  assert.equal(failed.savedRevision, rendered + 1);
  assert.equal(failed.renderedRevision, rendered);
  report.observations.push({ kind: 'compile-failure', status: failed });
  await page.screenshot({ path: join(out, 'failed.png') });
  // This is an explicit external repair of both source files, not a rollback performed by the editor.
  writeFileSync(join(folder, 'Design.vue'), emit(project(before)));
  await page.locator('#designer-runtime[data-state="current"]').waitFor();
  assert.equal((await owned.status()).renderedRevision, rendered + 1);
  await page.reload();
  await page.locator('#designer-runtime[data-state="current"]').waitFor();
  assert.equal(await page.getByText('Saved in independent application', { exact: true }).count(), 1);
  report.observations.push({ kind: 'recovered', status: await owned.status() });
  await page.screenshot({ path: join(out, 'recovered.png') });
  await dismiss.click();
  assert.deepEqual(JSON.parse(await page.locator('#application-action').innerText()), action);
  assert.equal(snapshot()[2], prior[2]);
  report.observations.push({ kind: 'action-after-reload', action, entry: prior[2] });
  checkConsumer();
  report.aria = await page.locator('#app').ariaSnapshot();
  const url = owned.url;
  await owned.close();
  owned = null;
  await assert.rejects(fetch(url));
  report.observations.push({ kind: 'started-close', stopped: true });
  report.hashes = Object.fromEntries(
    ['design.json', 'Design.vue'].map((n) => [
      n,
      createHash('sha256')
        .update(readFileSync(join(folder, n)))
        .digest('hex'),
    ]),
  );
} finally {
  editor?.close();
  if (owned) await owned.close();
  await browser.close();
  writeFileSync(join(out, 'runtime.json'), JSON.stringify(report, null, 2));
}
console.log(out);
console.log(JSON.stringify(report.observations, null, 2));
