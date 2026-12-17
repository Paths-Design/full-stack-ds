import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, copyFileSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { initialize, session } from './host.mjs';
import { serve } from './serve.mjs';
import { compileFixture } from './fixture.mjs';

const out = mkdtempSync(join(process.argv[2] || tmpdir(), 'layout-'));
console.log(out);
const root = join(out, 'project');
mkdirSync(root);
for (const file of ['main.mjs', 'index.html'])
  copyFileSync(new URL('./project/' + file, import.meta.url), join(root, file));
initialize(root);
const browser = await chromium.launch();
const host = await serve(root);
const page = await browser.newPage({ viewport: { width: 1460, height: 950 } });
page.setDefaultTimeout(3500);
const errors = [],
  ops = [];
page.on('pageerror', (e) => errors.push(e.message));
page.on('request', (r) => {
  if (r.method() === 'POST') ops.push(r.postDataJSON());
});
const shot = (name) => page.screenshot({ path: join(out, name + '.png') });
const label = (name) => page.getByLabel(name, { exact: true });
const layer = (name) => page.locator('.layer').filter({ has: page.getByText(name, { exact: true }) });
const byId = (id) => page.locator('[data-node="' + id + '"]');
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
async function frame(name, width, height, direction, padding, gap, fill) {
  await add('frame', name);
  await set('width', width);
  await set('height', height);
  await change(() => click(direction + ' layout'));
  await set('padding', padding);
  await set('gap', gap);
  if (fill) await choose('Fill binding', fill);
}
const text = (name, copy, size, tag) => add('text', name, copy, size, tag);
const order = async (name) =>
  byId(ids[name])
    .locator(':scope > [data-node]')
    .evaluateAll((els) => els.map((el) => el.dataset.node));
const point = async (name) => byId(ids[name]).boundingBox();
async function drag(name, dest, dy) {
  const a = await point(name),
    b = await point(dest);
  await page.mouse.move(a.x + a.width / 2, a.y + a.height / 2);
  await page.mouse.down();
  await page.mouse.move(b.x + 40, b.y + dy, { steps: 16 });
  await page.locator('.drop-line').waitFor();
  await shot('drop');
  await change(() => page.mouse.up());
}
async function inspect() {
  return page.locator('[data-node]').evaluateAll((els) => {
    const root = els[0].getBoundingClientRect();
    return els.map((el) => {
      const r = el.getBoundingClientRect(),
        css = getComputedStyle(el),
        button = el.querySelector(':scope > button');
      return {
        id: el.dataset.node,
        parent: el.parentElement.dataset.node ?? null,
        tag: el.localName,
        x: r.x - root.x,
        y: r.y - root.y,
        width: r.width,
        height: r.height,
        display: css.display,
        direction: css.flexDirection,
        padding: css.padding,
        gap: css.gap,
        button: button?.className ?? null,
        text: el.children.length && !button ? null : el.innerText,
      };
    });
  });
}
try {
  await page.goto(host.url);
  await page.getByText(/Add frame/).click();
  await label('width').waitFor();
  await set('Document name', 'Trail journal');
  await nameLayer('Trail card');
  await set('width', 800);
  await set('height', 456);
  await click('Fit screen (1)');
  await choose('HTML element', 'article');
  await change(() => click('vertical layout'));
  await set('padding', 28);
  await set('gap', 16);
  await text('Eyebrow', 'FIELD NOTES    /    01', 13, 'small');
  await choose('Fill binding', 'accent');
  await text('Heading', 'Along the coast', 40, 'h1');
  await frame('Routes', 744, 300, 'horizontal', 0, 20);
  await frame('Headlands', 362, 280, 'vertical', 24, 14, 'sage');
  await text('Distance', '01     /     6.8 MILES', 13, 'small');
  await text('Route name', 'Marin Headlands', 30, 'h2');
  await text('Terrain', 'Ocean bluffs and cypress groves.', 16, 'p');
  await add('Button', 'Explore', 'Explore trails');
  await choose('Button size', 'large');
  await add('Button', 'Save', 'Save for later');
  await choose('Button variant', 'outline');
  await layer('Routes').click();
  await frame('Grove', 362, 280, 'vertical', 24, 14, 'peach');
  await text('Elevation', '02     /     3.2 MILES', 13, 'small');
  await text('Trail name', 'Redwood grove', 30, 'h2');
  await text('Summary', 'A shaded path along the creek.', 16, 'p');
  await add('Button', 'Details', 'View route');
  await choose('Button variant', 'secondary');
  await drag('Save', 'Grove', 240);
  assert.deepEqual(
    await order('Grove'),
    ['Elevation', 'Trail name', 'Summary', 'Details', 'Save'].map((n) => ids[n]),
  );
  await change(() => click('Undo'));
  assert.equal((await order('Headlands')).at(-1), ids.Save);
  await change(() => click('Redo'));
  await drag('Save', 'Grove', 125);
  assert.deepEqual((await order('Grove')).slice(-2), [ids.Save, ids.Details]);
  await change(() => page.getByText('↓ Later', { exact: true }).click());
  assert.deepEqual((await order('Grove')).slice(-2), [ids.Details, ids.Save]);
  // A Layers drop reparents the same instance. Undo and preserve the intended reading order.
  await change(() => layer('Save').dragTo(layer('Headlands')));
  assert.equal((await order('Headlands')).at(-1), ids.Save);
  await change(() => click('Undo'));
  assert.equal((await order('Grove')).at(-1), ids.Save);
  // Free captures local positions. Convert back via undo, including at non-unit zoom.
  await layer('Grove').click();
  const old = await point('Save');
  await change(() => click('freeform layout'));
  const after = await point('Save');
  assert(Math.abs(after.x - old.x) <= 0.5 && Math.abs(after.y - old.y) <= 0.5);
  await click('Zoom out');
  const grove = await point('Grove'),
    src = await point('Explore');
  await page.mouse.move(src.x + 10, src.y + 10);
  await page.mouse.down();
  await page.mouse.move(grove.x + 50, grove.y + 45, { steps: 12 });
  await change(() => page.mouse.up());
  assert.equal(await label('x').inputValue(), '50');
  assert.equal(await label('y').inputValue(), '44');
  assert.equal((await order('Grove')).at(-1), ids.Explore);
  await change(() => click('Undo'));
  assert.equal((await order('Headlands')).at(-1), ids.Explore);
  await change(() => click('Undo'));
  await click('Fit screen (1)');
  assert.equal(await byId(ids.Grove).evaluate((el) => getComputedStyle(el).display), 'flex');
  await layer('Grove').click();
  await choose('Distribution', 'space-between');
  assert((await point('Save')).y > old.y + 12);
  await change(() => click('Undo'));
  await page.getByLabel('Toggle Headlands', { exact: true }).click();
  assert.equal(await layer('Explore').count(), 0);
  await label('Search layers').fill('explre');
  assert.equal(await page.locator('.row').first().getAttribute('data-layer'), ids.Explore);
  await page.locator('.row .layer').first().click();
  await shot('search');
  await label('Search layers').fill('');
  assert.equal(await layer('Explore').count(), 0);
  await page.getByLabel('Toggle Headlands', { exact: true }).click();
  await page.getByText('Library', { exact: true }).click();
  await label('Search library').fill('buton');
  assert.equal(await page.locator('.library button').count(), 1);
  await label('Search library').fill('');
  await page.getByText('Layers', { exact: true }).click();
  const rev = await revision();
  await click('Inspect component states');
  const sheet = page.getByRole('dialog', { name: 'Component states' });
  await sheet.waitFor();
  assert.equal(await sheet.locator('.specimens button').count(), 6);
  assert(await sheet.getByRole('button', { name: 'Disabled' }).isDisabled());
  assert(await label('Read only example').evaluate((el) => el.readOnly));
  assert.equal(await label('Error sample').getAttribute('aria-invalid'), 'true');
  assert.equal(await label('Empty sample').inputValue(), '');
  assert(await label('Overflow sample').evaluate((el) => el.scrollWidth > el.clientWidth));
  const sample = sheet.locator('.samples button').first();
  assert.equal(await label('Filled sample').inputValue(), 'Along the Pacific');
  assert.equal(await label('Success sample').inputValue(), 'Trail journal');
  assert.equal(await label('Warning sample').inputValue(), 'Along the Pac…');
  assert.equal(await sheet.locator('.case-Warning span[id]').innerText(), 'Close to the limit');
  assert.equal(await sheet.locator('.case-Success span[id]').innerText(), 'Title available');
  const live = sheet.locator('.state-name');
  assert.equal(await live.innerText(), 'Rest');
  await shot('states');
  await sample.hover();
  assert.equal(await live.innerText(), 'Hover');
  await page.mouse.down();
  assert.equal(await live.innerText(), 'Active');
  await page.mouse.up();
  await page.mouse.move(0, 0);
  await sheet.getByRole('button', { name: 'Done' }).focus();
  await page.keyboard.press('Tab');
  assert.equal(await live.innerText(), 'Focus');
  await page.keyboard.down('Space');
  assert(await sample.evaluate((el) => el.matches(':active')));
  assert.equal(await live.innerText(), 'Active');
  await page.keyboard.up('Space');
  assert.equal(await live.innerText(), 'Focus');
  await label('Filled sample').fill('Local sample only');
  await sheet.getByRole('button', { name: 'Done' }).click();
  assert.equal(await revision(), rev);
  await layer('Routes').click();
  await page.mouse.move(0, 0);
  assert.equal(await page.locator('.frame-edge').count(), 1);
  await shot('designer');
  const geometry = await inspect();
  const get = (name) => geometry.find((l) => l.id === ids[name]);
  assert.equal(get('Routes').display, 'flex');
  assert.equal(get('Routes').direction, 'row');
  assert.equal(get('Grove').direction, 'column');
  assert.equal(get('Grove').x - get('Headlands').x - get('Headlands').width, 20);
  assert.equal(get('Distance').x - get('Headlands').x, 24);
  assert.equal(get('Route name').y - get('Distance').y - get('Distance').height, 14);
  assert.match(get('Explore').button, /button--large/);
  assert.match(get('Save').button, /button--outline/);
  assert.equal(get('Save').parent, ids.Grove);
  await click('Review code and save');
  await page.getByText('Apply & save').click();
  await page.getByText('Saved to project').waitFor();
  const json = readFileSync(join(root, 'design.json'), 'utf8');
  assert(!json.includes('Local sample only'));
  const source = JSON.parse(json);
  assert.deepEqual(
    source.document.nodes.map((n) => n.id),
    geometry.map((n) => n.id),
  );
  assert.equal(source.document.nodes.find((n) => n.id === ids.Grove).children.at(-1).nodeId, ids.Save);
  const vue = readFileSync(join(root, 'Design.vue'), 'utf8');
  assert.match(vue, /<Stack as="article" variant="vertical"/);
  assert.equal(vue.match(/<Stack /g).length, 4);
  assert.equal(session(root)({ kind: 'read' }).layers.find((l) => l.id === ids.Save).parentId, ids.Grove);
  await page.reload();
  await page.locator('.selection').waitFor();
  await click('Preview');
  await page.locator('.preview').waitFor();
  assert.equal(await page.locator('.frame-edge').count(), 0);
  assert.deepEqual(await inspect(), geometry);
  const preview = await byId(ids['Trail card']).screenshot({ path: join(out, 'preview.png') });
  const url = await compileFixture(root, join(out, 'app.html'));
  await page.context().setOffline(true);
  await page.goto(url);
  await page.locator('article.stack').waitFor();
  const actual = await inspect();
  assert.deepEqual(actual, geometry);
  const built = await page.locator('article').screenshot({ path: join(out, 'built.png') });
  assert(preview.equals(built), 'Compiled frame differs from preview');
  const tree = await page.locator('article').ariaSnapshot();
  const names = ['Explore trails', 'View route', 'Save for later'];
  const tabs = [];
  for (const name of names) {
    await page.keyboard.press('Tab');
    tabs.push(await page.locator(':focus').innerText());
    assert.equal(tabs.at(-1), name);
  }
  await page.keyboard.press('Enter');
  const action = await page.locator('output').innerText();
  assert.equal(action, 'Activated ' + ids.Save);
  assert.deepEqual(errors, []);
  const report = {
    root,
    ids,
    tree,
    tabs,
    action,
    actual,
    geometry,
    moves: ops.filter((op) => op.kind === 'move'),
    revision: source.document.revision,
    errors,
  };
  writeFileSync(join(out, 'runtime.json'), JSON.stringify(report, null, 2));
  console.log(tree);
  console.log('Tab', tabs, 'action', action, 'pixel match', preview.equals(built));
} catch (error) {
  console.error(ops.slice(-4), errors, await page.locator('.toast').allInnerTexts());
  await shot('failure');
  throw error;
} finally {
  await browser.close();
  host.close();
}
