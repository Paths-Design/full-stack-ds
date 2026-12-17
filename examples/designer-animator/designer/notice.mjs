import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { initialize } from './host.mjs';
import { serve } from './serve.mjs';
import { compileFixture } from './fixture.mjs';

const out = mkdtempSync(join(process.argv[2] || tmpdir(), 'notice-'));
console.log(out);
const root = join(out, 'project');
mkdirSync(root);
for (const file of ['main.mjs', 'index.html'])
  copyFileSync(new URL('./project/' + file, import.meta.url), join(root, file));
initialize(root);
const browser = await chromium.launch();
const host = await serve(root);
const page = await browser.newPage({ viewport: { width: 1460, height: 950 } });
page.setDefaultTimeout(5500);
const errors = [],
  ops = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('request', (r) => {
  if (r.method() === 'POST') ops.push(r.postDataJSON());
});
const shot = (name) => page.screenshot({ path: join(out, name + '.png') });
const label = (name) => page.getByLabel(name, { exact: true });
const layer = (name) => page.locator('.layer').filter({ has: page.getByText(name, { exact: true }) });

const click = (title) => page.getByTitle(title, { exact: true }).click();
const revision = () => page.locator('.meta').innerText();
async function change(fn) {
  const prev = await revision();
  await fn();
  await page.waitForFunction((prev) => document.querySelector('.meta').innerText !== prev, prev);
}
async function set(name, value) {
  if ((await label(name).inputValue()) === String(value)) return;
  await change(async () => {
    await label(name).fill(String(value));
    await label(name).press('Enter');
  });
}
async function choose(name, value) {
  const box = page.getByRole('combobox', { name, exact: true });
  await box.click();
  await change(() => page.locator('[role="option"][data-value="' + value + '"]').click());
}
const ids = {};
async function nameLayer(name) {
  await set('Layer name', name);
  ids[name] = await page.locator('.row.chosen').getAttribute('data-layer');
}
async function add(kind, name, copy, size, tag) {
  await page.getByText('Library', { exact: true }).click();
  await change(() =>
    page
      .locator('.library .button')
      .filter({ hasText: kind === 'text' ? /^text layer$/i : kind })
      .click(),
  );
  await nameLayer(name);
  if (copy) await set('Content', copy);
  if (size) await set('Font size', size);
  if (tag) await choose('HTML element', tag);
}

const report = { out, ids, widths: [], ops, errors };
const save = async () => {
  await click('Review code and save');
  await page.locator('.impact').waitFor();
  report.review = await page.locator('.impact').innerText();
  await shot('review');
  await page.getByText('Apply & save').click();
  await page.getByText('Saved to project').waitFor();
};
const alert = (i) => page.getByRole('alert').nth(i);
const measure = async (width) => {
  const rects = await page.getByRole('alert').evaluateAll((els) =>
    els.map((el) => {
      const b = el.getBoundingClientRect(),
        p = el.closest('article').getBoundingClientRect();
      return {
        width: b.width,
        x: b.left - p.left,
        y: b.top,
        bottom: b.bottom,
        overflow: el.scrollWidth - el.clientWidth,
      };
    }),
  );
  assert.equal(rects.length, 2);
  assert.equal(rects[1].y - rects[0].bottom, 12);
  for (const r of rects) {
    assert.equal(r.width, width - 32);
    assert.equal(r.x, 16);
    assert.equal(r.overflow, 0);
  }
  report.widths.push({ width, rects });
};
try {
  await page.goto(host.url);
  await page.getByText(/Add frame/).click();
  await label('width').waitFor();
  await set('Document name', 'Trail journal');
  await nameLayer('Trail card');
  await set('width', 480);
  await set('height', 590);
  await click('Fit screen (1)');
  await choose('HTML element', 'article');
  await change(() => click('vertical layout'));
  await add('text', 'Eyebrow', 'FIELD NOTES     /     01', 13, 'small');
  await choose('Fill binding', 'accent');
  await add('text', 'Heading', 'Along the coast', 36, 'h1');
  await add('AlertNotice', 'Published');
  await set('Title', 'Saved');
  await choose('AlertNotice status', 'success');
  await add('text', 'Summary', 'Your route is ready to share with the group.', 15, 'p');
  await add('Badge', 'Distance', '6.8 miles');
  await choose('Badge intent', 'success');
  await layer('Trail card').click();
  await add('AlertNotice', 'Draft');
  await choose('AlertNotice status', 'warning');
  await add('text', 'Note', 'Review your changes before you publish.', 15, 'p');
  await layer('Trail card').click();
  await add('Button', 'Explore', 'Explore trails');
  await measure(480);
  const explore = page.locator('[data-node="' + ids.Explore + '"] button');
  const natural = (await explore.boundingBox()).width;
  await change(() => label('Fill width').click());
  assert.equal((await explore.boundingBox()).width, 448);
  await change(() => click('Undo'));
  assert.equal((await explore.boundingBox()).width, natural);
  report.buttonWidths = { natural, fill: 448, undo: natural };
  await layer('Published').click();
  assert(await label('Dismissible').isChecked());
  await change(() => page.locator('.property-line .checkbox__indicator').click());
  assert(!(await label('Dismissible').isChecked()));
  assert.equal(await alert(0).getByRole('button').count(), 0);
  assert.equal(await alert(1).getByRole('button').count(), 1);
  await change(() => label('Reset dismissible').click());
  await change(() => label('Fixed width').click());
  await set('Fixed width value', 350);
  assert.equal((await alert(0).boundingBox()).width, 350);
  await change(() => label('Hug width').click());
  assert((await alert(0).boundingBox()).width < 448);
  await change(() => label('Fill width').click());
  await layer('Trail card').click();
  await set('width', 320);
  await measure(320);
  await layer('Published').click();
  await page.getByText(/Resolved · 288/).waitFor();
  await shot('narrow');
  await click('Inspect component states');
  await page.locator('.property-samples').first().waitFor();
  assert.equal(await page.locator('.property-samples > div').count(), 9);
  await shot('states');
  await page.getByRole('button', { name: 'Done' }).click();
  await layer('Trail card').click();
  await set('width', 480);
  await measure(480);
  await change(() => layer('Distance').dragTo(layer('Draft')));
  assert.equal(await alert(1).locator('[data-fsds-component="badge"]').count(), 1);
  await change(() => click('Undo'));
  assert.equal(await alert(0).locator('[data-fsds-component="badge"]').count(), 1);
  await layer('Published').click();
  await shot('designer');
  await save();
  const raw = () => readFileSync(join(root, 'design.json'), 'utf8');
  const before = raw();
  const doc = JSON.parse(before).document;
  const node = (name) => doc.nodes.find((n) => n.id === ids[name]);
  assert.deepEqual(node('Published').slotBindings, [
    { slotId: 'body', nodeIds: [ids.Summary, ids.Distance] },
  ]);
  assert.equal(node('Published').parameterBindings.content.value, 'Saved');
  assert.equal(node('Draft').parameterBindings.content, undefined);
  assert.equal(node('Published').layoutItem.widthMode, 'fill');
  assert.equal(node('Published').layoutItem.fixedWidth, undefined);
  await set('Title', 'Preview only');
  await click('Review code and save');
  page.once('dialog', (d) => d.accept());
  await page.getByText('Discard edits').click();
  await page.getByText('Changes discarded').waitFor();
  assert.equal(raw(), before);
  assert.equal(await alert(0).getByRole('heading').innerText(), 'Saved');
  await page.reload();
  await page.locator('article').waitFor();
  await click('Preview');
  await page.locator('.preview').waitFor();
  await measure(480);
  report.tree = await page.locator('article').ariaSnapshot();
  const preview = await page.locator('article').screenshot({ path: join(out, 'preview.png') });
  const url = await compileFixture(root, join(out, 'app.html'));
  await page.context().setOffline(true);
  await page.goto(url);
  await page.locator('article').waitFor();
  await measure(480);
  const built = await page.locator('article').screenshot({ path: join(out, 'built.png') });
  report.match = preview.equals(built);
  assert.equal(await page.locator('article').ariaSnapshot(), report.tree);
  assert.deepEqual(
    await page.locator('article [data-node]').evaluateAll((els) => els.map((e) => e.dataset.node)),
    doc.nodes.slice(1).map((n) => n.id),
  );
  assert.equal(await alert(1).getByRole('heading').innerText(), 'Changes pending');
  assert.equal(await alert(0).locator('[data-fsds-component="badge"]').innerText(), '6.8 miles');
  for (const name of ['Published', 'Draft', 'Explore']) {
    await page.keyboard.press('Tab');
    assert.equal(
      await page.locator(':focus').evaluate((el) => el.closest('[data-node]').dataset.node),
      ids[name],
    );
    await page.keyboard.press('Enter');
    assert.equal(await page.locator('output').innerText(), 'Activated ' + ids[name]);
  }
  await alert(0).getByRole('button').click();
  assert.equal(await page.locator('output').innerText(), 'Activated ' + ids.Published);
  assert.deepEqual(errors, []);
  assert(report.match, 'Preview and build must match');
  console.log(
    report.tree,
    report.widths.map((s) => s.rects[0].width),
    report.match,
  );
} catch (error) {
  await shot('failure');
  console.error((await page.locator('body').innerText()).slice(-680));
  throw error;
} finally {
  writeFileSync(join(out, 'runtime.json'), JSON.stringify(report, null, 2));
  await browser.close();
  host.close();
}
