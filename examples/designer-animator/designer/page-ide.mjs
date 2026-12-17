// Real extension, real compiler, disposable clone of the app inputs. No user profile or remote data.
import assert from 'node:assert/strict';
import { spawnSync } from 'node:child_process';
import {
  copyFileSync,
  readFileSync,
  writeFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  existsSync,
} from 'node:fs';
import { tmpdir } from 'node:os';
import { resolve, join, dirname } from 'node:path';
import { createHash } from 'node:crypto';
import { setTimeout as delay } from 'node:timers/promises';
import { expect } from '@playwright/test';
import { readSource, root, discover } from '../../declarative-app/routes.mjs';
import { starters } from '../../declarative-app/starters.mjs';
import { workbench } from './workbench.mjs';
import { editStructure, checkStructure, expectedStructure } from './structure-ide.mjs';
import { exercise } from './consumer.mjs';

const out = mkdtempSync(
  join(process.argv.slice(2).find((arg) => arg !== '--structure') || tmpdir(), 'page-ide-'),
);
const scratch = resolve(root, '../../tmp');
mkdirSync(scratch, { recursive: true });
const folder = mkdtempSync(join(scratch, 'trailbook-'));
console.log({ out, folder });
const hash = (data) => createHash('sha256').update(data).digest('hex');
const structural = process.argv.includes('--structure');
const page = structural ? 'pages/hikes/[id].json' : 'pages/route.json';
const inputs = [
  'app.json',
  'resources.json',
  ...Object.keys(discover().files).map((f) => 'pages/' + f),
  'shell.css',
  ...readdirSync(root).filter((f) => f.endsWith('.mjs')),
  'vue/main.js',
  'vue/render.js',
  'vue/starter.js',
  'vue/starter-runtime.mjs',
  'vue/build.mjs',
  'vue/package.json',
];
for (const path of inputs) {
  mkdirSync(dirname(join(folder, path)), { recursive: true });
  copyFileSync(join(root, path), join(folder, path));
}
function files() {
  return Object.fromEntries(
    readdirSync(folder, { recursive: true, withFileTypes: true })
      .filter((f) => f.isFile() && !f.parentPath.startsWith(join(folder, 'dist')))
      .map((f) => [
        join(f.parentPath, f.name).slice(folder.length + 1),
        hash(readFileSync(join(f.parentPath, f.name))),
      ]),
  );
}
const read = () => readFileSync(join(folder, page), 'utf8');
const original = read(),
  originalFiles = files();
const previous = 'Pick a destination and a meeting point for your group.';
const revised = 'Choose a trail and a meeting point for your group.';
const reverse = !structural && original.includes('"children": "' + revised + '"');
const [before, after, oldVariant, newVariant] = reverse
  ? [revised, previous, 'outline', 'secondary']
  : [previous, revised, 'secondary', 'outline'];
const expected = structural
  ? JSON.stringify(expectedStructure(original), null, 2) + '\n'
  : original
      .replace('"children": "' + before + '"', '"children": "' + after + '"')
      .replace('"variant": "' + oldVariant + '"', '"variant": "' + newVariant + '"');
assert.notEqual(original, expected);
function write(name, data) {
  writeFileSync(join(out, name), data);
}
async function build(phase) {
  const digest = hash(JSON.stringify(readSource(folder, starters)));
  const job = spawnSync(process.execPath, ['build.mjs'], { cwd: join(folder, 'vue'), encoding: 'utf8' });
  write(phase + '-build.log', job.stdout + job.stderr + '\nexit ' + job.status + '\n');
  assert.equal(job.status, 0, job.stderr);
  const html = readFileSync(join(folder, 'dist/Trailbook.html'));
  assert(html.includes('name="source-sha256" content="' + digest + '"'));
  write(phase + '-Trailbook.html', html);
  write(phase + (structural ? '-detail.json' : '-route.json'), read());
  write(phase + '-files.json', JSON.stringify(files(), null, 2));
  console.log(phase, { digest, html: hash(html), pageHash: hash(read()) });
  return exercise(folder, out, phase === 'after', reverse, structural);
}
const baseline = await build('before');
assert.deepEqual(files(), originalFiles);
async function run(phase, fn) {
  const dir = join(out, phase);
  mkdirSync(dir);
  await workbench(
    dir,
    folder,
    '.page-paper',
    async (d, w) => {
      await expect(d.locator('.page-file')).toContainText(page);
      await fn(d, w, dir);
    },
    page.slice('pages/'.length),
  );
}
async function changeCopy(d, copy) {
  const paragraphs = d.locator('.page-paper .trail-sheet > p.text--body');
  const body = structural ? paragraphs.first() : paragraphs;
  await body.click();
  const content = d.getByLabel('Content', { exact: true });
  await content.fill(copy);
  await content.press('Enter');
  await expect(body).toHaveText(
    structural ? copy.replace('{{description}}', readSource(folder, starters).items[0].description) : copy,
  );
  await expect(content).toHaveValue(copy);
}
const back = (d) => d.locator('.page-paper').getByRole('button', { name: 'Back', exact: true });
const review = (d) => d.getByRole('button', { name: 'Review & save' }).click();
const apply = (d) => d.getByRole('button', { name: 'Apply & save' }).click();
await run('edit', async (d, w, dir) => {
  if (structural) await editStructure(d, w, out);
  else {
    await changeCopy(d, after);
    await back(d).click();
    await expect(d.locator('.page-inspector')).toContainText('Navigate to home');
    await d.getByRole('combobox', { name: 'Variant' }).click();
    await d.locator('[role="option"][data-value="' + newVariant + '"]').click();
    await expect(back(d)).toHaveClass(new RegExp('button--' + newVariant));
    await w.screenshot({ path: join(out, 'designer.png') });
    await review(d);
    await expect(d.locator('.change ins')).toHaveText([after, newVariant]);
    await expect(d.locator('.change del')).toHaveText([before, oldVariant]);
  }
  await w.screenshot({ path: join(out, 'review.png') });
  assert.equal(read(), original);
  await apply(d);
  await expect(d.getByText('Saved to ' + page, { exact: true })).toBeVisible();
  assert.equal(read(), expected);
  await w.screenshot({ path: join(out, 'saved.png') });
  writeFileSync(join(dir, 'check-saved'), 'begin');
  await expect.poll(() => existsSync(join(dir, 'buffer.json'))).toBe(true);
  assert.equal(readFileSync(join(dir, 'buffer.json'), 'utf8'), expected);
  await w.screenshot({ path: join(out, 'json-buffer.png') });
});
const savedFiles = { ...originalFiles, [page]: hash(expected) };
assert.deepEqual(files(), savedFiles);
const observed = await build('after');
assert.deepEqual(observed, baseline);
await run('reopen', async (d, w, dir) => {
  if (structural) await checkStructure(d);
  else {
    await expect(d.locator('.page-paper .trail-sheet > p.text--body')).toHaveText(after);
    await expect(back(d)).toHaveClass(new RegExp('button--' + newVariant));
  }
  await w.screenshot({ path: join(out, 'reopened.png') });
  const conflict = structural ? 'Never overwrite {{description}}' : 'Never overwrite a dirty buffer';
  await changeCopy(d, conflict);
  await review(d);
  await expect(d.locator('.change ins')).toHaveText([conflict]);
  writeFileSync(join(dir, 'check-buffer'), 'begin');
  for (let i = 0; i < 100 && !existsSync(join(dir, 'dirty')); i++) await delay(50);
  assert(existsSync(join(dir, 'dirty')));
  await apply(d);
  await expect(d.getByRole('alert')).toHaveText('Save or discard the unsaved editor buffer first.');
  assert.equal(read(), expected);
  await w.screenshot({ path: join(out, 'conflict.png') });
});
assert.deepEqual(files(), savedFiles);
console.log(
  'Only',
  page,
  'changed. Reopened in a fresh VS Code profile. Dirty buffer refused. Identical behavior.',
  observed.states,
);
