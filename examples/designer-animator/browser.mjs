import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { chromium } from '@playwright/test';
import { study } from './project.mjs';
import { compile, compileBanner } from './compile.mjs';
import { digest } from './store.mjs';
import { emitRadius, editBrand } from './upstream/radius.mjs';

const folder = mkdtempSync(join(process.argv[2] ?? tmpdir(), 'designer-'));
console.log('Artifacts', folder);
const project = study();
const html = await compile(project);
const edited = structuredClone(project.records);
edited[2].action.operations[0].binding.value.value = 9;
assert.equal(await compile(study(project.plan, edited)), html);
const changed = await compile(study({ ...project.plan, documentRevision: 2 }, edited));
assert.notEqual(html, changed);
const radius = emitRadius(folder);
const componentOnly = await compile(project, undefined, radius.file);
assert.match(
  componentOnly,
  /--fsds-button-size-radius:\s*var\(--fsds-semantic-shape-control-radius-default,/,
);
const regenerated = await compile(project, undefined, radius.file, editBrand(folder));
const report = { folder, radius, html: digest(html), changed: digest(changed), samples: [] };
const browser = await chromium.launch({ headless: true });
try {
  async function open(name, content, selector = '[data-node="node.buttonA"]') {
    const path = join(folder, name + '.html');
    writeFileSync(path, content, { flag: 'wx' });
    const page = await browser.newPage({ viewport: { width: 960, height: 640 } });
    page.on('pageerror', (e) => {
      throw e;
    });
    await page.goto(pathToFileURL(path).href);
    await page.locator(selector).waitFor({ timeout: 5000 });
    return page;
  }
  const page = await open('study', html);
  const button = page.locator('button[data-instance]');
  const x = () =>
    page
      .locator('[data-node="node.buttonA"]')
      .evaluate((n) => new DOMMatrix(getComputedStyle(n).transform).m41);
  const width = await page.locator('.frame').evaluate((n) => n.getBoundingClientRect().width);
  assert.equal(width, 480);
  const control = page.getByRole('slider');
  for (const [ticks, position, arrow] of [
    [0, 0, 'hidden'],
    [10, 10, 'hidden'],
    [19, 19, 'hidden'],
    [20, 20, 'visible'],
    [99, 20, 'visible'],
  ]) {
    await control.fill(String(ticks));
    const observed = await x();
    const visibility = await page
      .locator('[data-node="node.arrow"]')
      .evaluate((n) => getComputedStyle(n).visibility);
    assert.equal(observed, position);
    assert.equal(visibility, arrow);
    report.samples.push({ ticks, observed, visibility });
  }
  await page.screenshot({ path: join(folder, 'arrival.png') });
  await control.fill('100');
  assert.equal(await button.getAttribute('data-instance'), 'node.buttonB');
  assert.equal(await button.innerText(), 'Continue');
  assert.equal(
    await page.locator('[data-node="node.buttonB"]').evaluate((n) => getComputedStyle(n).opacity),
    '0.8',
  );
  const updated = await open('revision-2', changed);
  assert.equal(
    await updated
      .locator('[data-node="node.buttonA"]')
      .evaluate((n) => new DOMMatrix(getComputedStyle(n).transform).m41),
    9,
  );
  const generated = await open('regenerated', regenerated);
  const observe = async (n) => {
    getComputedStyle(n).borderRadius;
    await Promise.all(n.getAnimations().map((a) => a.finished));
    return getComputedStyle(n).borderRadius;
  };
  const target = generated.locator('button[data-instance]');
  report.baseline = await button.evaluate(observe);
  report.inherited = await target.evaluate(observe);
  const masked = await open('component-only', componentOnly);
  report.componentOnly = await masked.locator('button[data-instance]').evaluate(observe);
  assert.equal(report.componentOnly, '8px');
  assert.equal(report.baseline, '8px');
  assert.equal(report.inherited, '13px');
  assert.notEqual(report.inherited, report.baseline);
  await target.evaluate((n) => n.style.setProperty('--fsds-button-design-root-shape-radius', '17px'));
  report.overlay = await target.evaluate(observe);
  assert.equal(report.overlay, '17px');
  await target.evaluate((n) => n.style.removeProperty('--fsds-button-design-root-shape-radius'));
  assert.equal(await target.evaluate(observe), report.inherited);
  await generated.reload();
  assert.equal(await target.evaluate(observe), report.inherited);
  const banner = await open('banner', await compileBanner(), 'button[data-instance]');
  const action = banner.getByRole('button', { name: 'Button', exact: true });
  report.banner = await action.evaluate((n) => {
    const rect = n.getBoundingClientRect();
    const frame = n.closest('.frame').getBoundingClientRect();
    const css = getComputedStyle(n);
    return {
      label: n.innerText,
      x: rect.x - frame.x,
      width: rect.width,
      height: rect.height,
      frame: frame.width,
      radius: css.borderRadius,
      fill: css.backgroundColor,
      foreground: css.color,
    };
  });
  assert.deepEqual(report.banner, {
    label: 'Button',
    x: 672,
    width: 128,
    height: 36,
    frame: 800,
    radius: '12px',
    fill: 'rgb(17, 17, 17)',
    foreground: 'rgb(255, 255, 255)',
  });
  assert.equal(await banner.locator('.frame > span').innerText(), 'Banner Title');
  await banner.screenshot({ path: join(folder, 'banner.png') });
  writeFileSync(join(folder, 'report.json'), JSON.stringify(report, null, 2));
  console.log(report);
} finally {
  await browser.close();
}
