import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync, copyFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { preview } from 'vite';
import { initialize } from './host.mjs';
import { project } from './model.mjs';
import { emit } from './emit.mjs';
import { serve } from './serve.mjs';
import { compileFixture } from './fixture.mjs';

const out = mkdtempSync(join(process.argv[2] || tmpdir(), 'screen-'));
console.log(out);
const root = join(out, 'project');
mkdirSync(root);
for (const f of ['main.mjs', 'index.html'])
  copyFileSync(new URL('project/' + f, import.meta.url), join(root, f));
initialize(root);
const read = (f) => readFileSync(join(root, f), 'utf8');
const main = read('main.mjs');
const app = await serve(root);
const browser = await chromium.launch();
let built;
const page = await browser.newPage({ viewport: { width: 1400, height: 900 } });
const errors = [];
for (const event of ['pageerror', 'console'])
  page.on(event, (m) => {
    if (event === 'pageerror' || m.type() === 'error') {
      errors.push(String(m));
      console.error(String(m));
    }
  });
page.setDefaultTimeout(4000);
const shot = (name) => page.screenshot({ path: join(out, name + '.png') });
const click = (name) => page.getByTitle(name, { exact: true }).click();
const input = (name) => page.getByLabel(name, { exact: true });
const set = async (name, v) => {
  const el = input(name);
  await el.fill(String(v));
  await el.press('Enter');
  await settled();
};
const choose = async (name, value) => {
  const control = page.getByRole('combobox', { name, exact: true });
  await control.click();
  await page.locator('[role="option"][data-value="' + value + '"]').click();
  await settled();
  assert.equal(await control.getAttribute('aria-expanded'), 'false');
};
const verifySemantics = async () => {
  const article = page.getByRole('article');
  assert.equal(await article.count(), 1);
  assert.equal(await article.getByRole('heading', { name: 'Along the coast', level: 1 }).count(), 1);
  assert.equal(
    await article.locator('p').innerText(),
    'A day on the headlands, from the pines to the Pacific.',
  );
  assert.equal(await article.locator('small').innerText(), 'FIELD NOTES     /     01');
  assert.equal(await article.locator('button[data-fsds-component="button"]').count(), 2);
  assert.equal(await article.locator('section').count(), 0);
};
const rev = () => page.locator('.meta').innerText();
const settled = async () => {
  await page.waitForTimeout(80);
  assert.equal(
    await page
      .locator('.toast')
      .filter({ hasText: /Expected|refused|invalid|Unsupported/i })
      .count(),
    0,
  );
};
const library = async (type) => {
  await page.getByText('Library', { exact: true }).click();
  await page
    .locator('.library button')
    .filter({ hasText: type === 'text' ? /^text layer$/i : type })
    .click();
  await page.locator('.row.chosen').waitFor();
  await settled();
};
const layer = (label) => page.locator('.layer').filter({ hasText: label });
const snapshot = () =>
  page.locator('[data-node]').evaluateAll((els) => {
    const base = els[0].getBoundingClientRect();
    return els.map((el) => {
      const r = el.getBoundingClientRect(),
        button = el.querySelector(':scope > button'),
        c = getComputedStyle(button || el);
      return {
        id: el.dataset.node,
        text: el === els[0] ? '' : el.innerText,
        x: r.x - base.x,
        y: r.y - base.y,
        w: r.width,
        h: r.height,
        fill: c.backgroundColor,
        ink: c.color,
        size: c.fontSize,
        opacity: c.opacity,
        radius: c.borderRadius,
        disabled: button?.disabled ?? null,
      };
    });
  });
try {
  await page.goto(app.url);
  const start = page.getByText(/Add frame/);
  await start.waitFor();
  await shot('blank');
  await set('Document name', 'Trail journal');
  await start.click();
  await input('width').waitFor();
  await set('Layer name', 'Trail card');
  await set('Radius', 24);
  const box = await page.locator('section[data-node]').boundingBox();
  const place = async (type, x, y) => {
    await page.getByTitle(type).click();
    await page.mouse.click(box.x + x, box.y + y);
    await settled();
  };
  await place('Text (T)', 40, 38);
  await set('Content', 'FIELD NOTES     /     01');
  await set('Font size', 13);
  await choose('Fill binding', 'accent');
  await settled();
  await set('Layer name', 'Eyebrow');
  await library('text');
  await set('Content', 'Along the coast');
  await set('Font size', 46);
  await set('Layer name', 'Heading');
  await place('Text (T)', 35, 162);
  await set('Content', 'A day on the headlands, from the pines to the Pacific.');
  await set('Font size', 17);
  await choose('Fill binding', 'muted');
  await settled();
  await set('Layer name', 'Description');
  await layer('Heading').click();
  await input('Content').fill('Editing without Enter');
  await page.locator('span[data-node]').last().click();
  await page.getByText('Editing without Enter', { exact: true }).waitFor();
  assert.equal(await input('Layer name').inputValue(), 'Description');
  assert.equal(await input('Content').inputValue(), 'A day on the headlands, from the pines to the Pacific.');
  await click('Undo');
  await settled();
  assert.equal((await snapshot())[2].text, 'Along the coast');
  await page.locator('span[data-node]').last().click();
  const delayNudges = async (route) => {
    if (route.request().postDataJSON().kind === 'nudge')
      await new Promise((resolve) => setTimeout(resolve, 60));
    await route.continue();
  };
  await page.route('**/editor', delayNudges);
  for (let i = 0; i < 5; i++) await page.keyboard.press('ArrowRight');
  await page.waitForFunction(() => document.querySelectorAll('span[data-node]')[2].style.left === '40px');
  await page.unroute('**/editor', delayNudges);
  console.log(
    'Blur kept heading edit on heading, undo restored it. Five delayed nudges reached x=40 from 35.',
  );
  await place('Button (B)', 40, 226);
  await set('Content', 'Explore trails');
  await set('Layer name', 'Explore');
  await page.getByText('Duplicate', { exact: true }).click();
  await settled();
  await set('Content', 'Save for later');
  await set('Layer name', 'Save');
  await set('x', 190);
  await set('y', 226);
  await choose('Fill binding', 'ink');
  await settled();
  await page
    .locator('[data-node]')
    .filter({ hasText: /^Explore trails$/ })
    .last()
    .click();
  await settled();
  assert.equal(await input('Layer name').inputValue(), 'Explore');
  await page.getByText('Edit shared color').click();
  await set('Token accent', '#165b49');
  await page.getByText('Layers', { exact: true }).click();
  await click('Lock layer');
  await settled();
  assert(await input('Content').isDisabled());
  const before = await snapshot();
  assert.equal(before.at(-2).fill, 'rgb(22, 91, 73)');
  assert.equal(before.at(-1).fill, 'rgb(32, 33, 30)');
  assert.equal(before[1].ink, 'rgb(22, 91, 73)');
  assert.equal(before.at(-1).text, 'Save for later');
  await click('Lock layer');
  await settled();
  const drag = async (fromX, fromY, toX, toY) => {
    await page.mouse.move(fromX, fromY);
    await page.mouse.down();
    await page.mouse.move(toX, toY, { steps: 10 });
    await page.mouse.up();
    await settled();
  };
  await drag(box.x + 50, box.y + 235, box.x + 50, box.y + 267);
  assert.equal((await snapshot()).at(-2).y, 258);
  await click('Undo');
  await settled();
  assert.deepEqual(await snapshot(), before);
  await click('Redo');
  await settled();
  assert.equal((await snapshot()).at(-2).y, 258);
  await layer('Save').click();
  await set('y', 258);
  await click('Zoom out');
  assert.equal(await page.getByTitle('Actual size').innerText(), '80%');
  await click('Pan (H)');
  const initial = (await page.locator('section').boundingBox()).x;
  await drag(510, 420, 570, 435);
  assert.equal((await page.locator('section').boundingBox()).x - initial, 60);
  await click('Select (V)');
  await click('Fit screen (1)');
  await layer('Trail card').click();
  const handle = await page.locator('.handle').boundingBox();
  await drag(handle.x + 3, handle.y + 3, handle.x + 43, handle.y + 3);
  assert.equal(await input('width').inputValue(), '600');
  await click('Fit screen (1)');
  const plain = await snapshot();
  await choose('HTML element', 'article');
  await layer('Eyebrow').click();
  await choose('HTML element', 'small');
  await layer('Description').click();
  await choose('HTML element', 'p');
  await layer('Heading').click();
  await choose('HTML element', 'h1');
  await verifySemantics();
  assert.deepEqual(await snapshot(), plain, 'tag edits must preserve rendered metrics');
  await click('Undo');
  await settled();
  assert.equal(await page.locator('article h1').count(), 0);
  await click('Redo');
  await settled();
  await verifySemantics();
  await layer('Heading').click();
  await page.mouse.move(0, 0);
  await shot('designer');
  const tagPicker = page.getByRole('combobox', { name: 'HTML element' });
  await tagPicker.press('ArrowDown');
  await page.getByRole('listbox').waitFor();
  await shot('tags');
  await page.keyboard.press('Escape');
  await page.getByRole('listbox').waitFor({ state: 'hidden' });
  await verifySemantics();
  await input('Search layers').fill('Explore');
  assert.equal(await page.locator('.row').count(), 1);
  await input('Search layers').fill('');
  assert.equal(await page.locator('.row').count(), 6);
  await layer('Explore').click();
  const edited = await snapshot();
  assert.equal(edited[2].text, 'Along the coast');
  assert.equal(edited[2].size, '46px');
  assert.equal(edited[0].radius, '24px');
  assert.equal(edited[4].x, 40);
  assert.equal(edited[5].x, 190);
  await shot('instance');
  const controls = await page
    .locator('.bar,.panel,.intro')
    .evaluateAll((panels) =>
      Array.from(
        new Set(
          panels.flatMap((p) =>
            Array.from(p.querySelectorAll('[data-fsds-component]'), (el) => el.dataset.fsdsComponent),
          ),
        ),
      ).sort(),
    );
  assert.deepEqual(controls, ['button', 'checkbox', 'divider', 'icon', 'input', 'select']);
  const searchGlyph = page.locator('.field [data-fsds-component="icon"] svg[data-fsds-icon="search"]');
  assert(await searchGlyph.isVisible());
  const disabled = page.getByRole('checkbox', { name: 'Disabled' });
  await page.locator('.checkbox__indicator').click();
  await settled();
  assert(await disabled.isChecked());
  assert(await page.locator('article button').first().isDisabled());
  await page.locator('.checkbox__indicator').click();
  await settled();
  const enabled = page.locator('article button').first();
  assert(await enabled.isEnabled());
  // Re-enabling an FSDS Button transitions both foreground and background colors.
  await enabled.evaluate((el) => Promise.all(el.getAnimations().map((animation) => animation.finished)));
  assert.deepEqual(await snapshot(), edited);
  console.log('Mounted FSDS in editor', controls.join(', '));
  await page.getByRole('combobox', { name: 'Fill binding' }).press('Control+s');
  await page.getByText('Apply & save').waitFor();
  await shot('review');
  await page.getByText('Apply & save').click();
  await page.getByText('Saved to project').waitFor();
  const source = JSON.parse(read('design.json'));
  assert.equal(source.document.nodes.length, 6);
  assert.deepEqual(
    source.document.nodes.map((n) => source.html[n.id]),
    ['article', 'small', 'h1', 'p', undefined, undefined],
  );
  assert.equal(await page.locator('article').count(), 1);
  assert.equal(source.document.nodes[3].properties['transform.translation.x'].value.value, 40);
  assert.equal(source.document.nodes[4].fills[0].color.path, 'accent');
  assert.equal(read('main.mjs'), main);
  assert.equal(emit(project(source)), read('Design.vue'));
  console.log('Saved', await rev(), JSON.stringify(edited));
  await page.reload();
  await page.locator('.selection').waitFor();
  assert.deepEqual(await snapshot(), edited);
  assert.equal(await page.locator('.review[open]').count(), 0);
  await verifySemantics();
  await click('Switch theme');
  await page.setViewportSize({ width: 956, height: 900 });
  await page.evaluate(async () => {
    // Flush the theme styles before collecting the transitions started by the toggle.
    await new Promise(requestAnimationFrame);
    await Promise.all(document.getAnimations().map((a) => a.finished));
  });
  const lightColors = await page.evaluate(() =>
    Object.fromEntries(
      [
        '.bar input',
        '.bar button.primary',
        '.layer',
        '.properties .field input',
        '.tools .chosen',
        '.tools button:last-child',
      ].map((selector) => {
        const el = document.querySelector(selector);
        const { color, backgroundColor } = getComputedStyle(el);
        return [selector, [color, backgroundColor]];
      }),
    ),
  );
  console.log('Light controls', JSON.stringify(lightColors));
  await shot('narrow');
  for (const selector of ['.bar input', '.layer', '.properties .field input', '.tools button:last-child'])
    assert.equal(lightColors[selector][0], 'rgb(27, 27, 32)', selector);
  await page.setViewportSize({ width: 1400, height: 900 });
  await click('Preview');
  await page.locator('.preview').waitFor();
  await page.mouse.move(0, 0);
  await verifySemantics();
  const previewImage = await page
    .locator('article[data-node]')
    .screenshot({ path: join(out, 'preview-frame.png') });
  await page.getByRole('button', { name: 'Explore trails' }).click();
  await page.getByText('Activated ' + edited.at(-2).id).waitFor();
  await click('Preview');
  const offline = await compileFixture(root, join(out, 'app.html'));
  built = await preview({ root, configFile: false, preview: { host: '127.0.0.1', port: 0 } });
  await page.goto(built.resolvedUrls.local[0]);
  await page.locator('button[data-fsds-component]').first().waitFor();
  await verifySemantics();
  const actual = await snapshot();
  await shot('app');
  assert.deepEqual(actual, edited);
  const outputImage = await page
    .locator('article[data-node]')
    .screenshot({ path: join(out, 'built-frame.png') });
  assert(outputImage.equals(previewImage), 'Preview and output PNGs differ');
  console.log('Frame PNGs byte equal', true);
  const button = page.getByRole('button', { name: 'Explore trails' });
  await button.focus();
  await page.keyboard.press('Enter');
  const action = await page.locator('output').innerText();
  assert.equal(action, 'Activated ' + actual.at(-2).id);
  await page.context().setOffline(true);
  await page.goto(offline);
  await button.waitFor();
  await verifySemantics();
  assert.deepEqual(await snapshot(), edited);
  await page.getByRole('button', { name: 'Save for later' }).click();
  assert.equal(await page.locator('output').innerText(), 'Activated ' + actual.at(-1).id);
  assert.deepEqual(errors, []);
  const tree = await page.locator('article').ariaSnapshot();
  console.log(tree);
  const report = {
    root,
    offline,
    controls,
    tree,
    html: source.html,
    revision: source.document.revision,
    edited,
    actual,
    action,
    errors,
  };
  writeFileSync(join(out, 'runtime.json'), JSON.stringify(report, null, 2));
  console.log('Built', JSON.stringify({ action, errors }));
} catch (error) {
  await shot('failure');
  console.error((await page.locator('body').innerText()).slice(0, 1400));
  throw error;
} finally {
  await browser.close();
  app.close();
  await built?.close();
}
