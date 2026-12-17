import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { chromium } from '@playwright/test';
import { loadVisualFixture } from './visual/index.mjs';
import { study } from './project.mjs';
import { compile, compileBanner } from './compile.mjs';
import { edit } from './document.mjs';
import { digest, openPage, savePage, serialize } from './store.mjs';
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
  await control.fill('0');
  await page.emulateMedia({ reducedMotion: 'reduce' });
  await page.waitForFunction(
    () =>
      new DOMMatrix(getComputedStyle(document.querySelector('[data-node="node.buttonA"]')).transform).m41 ===
      20,
  );
  report.reduced = await x();
  assert.equal(report.reduced, 20);
  await page.emulateMedia({ reducedMotion: 'no-preference' });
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
  // Persist a local parameter edit and compile from a fresh read, without any runtime overlay.
  const savedPath = join(folder, 'page.jsonl');
  const first = project.records.slice(0, 2);
  writeFileSync(savedPath, serialize(first), { flag: 'wx' });
  const tx = edit(
    first,
    project.context,
    'tx.save',
    ['label', 'disabled'].map((parameterId, i) => ({
      id: 'op.' + parameterId,
      owner: { kind: 'composition', compositionId: 'composition.A' },
      kind: 'set-binding',
      address: { kind: 'parameter', nodeId: 'node.buttonA', parameterId },
      binding: i
        ? { kind: 'literal', valueType: 'boolean', value: true }
        : { kind: 'literal', valueType: 'string', value: 'Saved' },
    })),
  );
  savePage(savedPath, project.context, openPage(savedPath, project.context).hash, tx);
  const saved = await open(
    'saved',
    await compile(
      study({ ...project.plan, documentRevision: 2 }, openPage(savedPath, project.context).records),
    ),
  );
  const instance = saved.getByRole('button', { name: 'Saved', exact: true });
  assert.equal(await instance.isDisabled(), true);
  await saved.getByRole('slider').fill('100');
  const sibling = saved.getByRole('button', { name: 'Continue', exact: true });
  assert.equal(await sibling.isEnabled(), true);
  await sibling.evaluate((n) =>
    n.addEventListener('click', () => (n.dataset.clicked = 'yes'), { once: true }),
  );
  await sibling.press('Enter');
  assert.equal(await sibling.getAttribute('data-clicked'), 'yes');
  report.saved = { first: 'Saved', disabled: true, sibling: 'Continue', keyboardClick: true };
  const generated = await open('regenerated', regenerated);
  const observe = async (n) => {
    getComputedStyle(n).getPropertyValue('border-radius');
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
  const clipped = loadVisualFixture();
  for (const i of [1, 4]) clipped.records[i].action.operations[0].root.clipContent = true;
  for (const change of clipped.changes)
    for (const source of change.sourceChanges)
      for (const op of source.operations)
        if (op.kind === 'create-definition') op.definition.body.nodes[0].clipContent = true;
  const clipPage = await open('clipped', await compileBanner(clipped), 'button[data-instance]');
  const overflow = (n) => getComputedStyle(n).overflow;
  report.clipping = [
    await banner.locator('.frame').evaluate(overflow),
    await clipPage.locator('.frame').evaluate(overflow),
    await clipPage.locator('[data-node="node.banner/body.bannerButton"]').evaluate(overflow),
  ];
  assert.deepEqual(report.clipping, ['visible', 'hidden', 'hidden']);
  // A separate authored 1 s linear clip. Preserve the original 20-tick token fixture.
  const oneSecond = structuredClone(project.records.slice(0, 2));
  const doc = oneSecond[1].action.document;
  doc.scenes[0].durationTicks = 1000;
  doc.sequences[0].occurrences[0].sourceOutTicks = 1000;
  doc.sequences[0].occurrences[1].atTicks = 1000;
  const key = doc.tracks[0].keyframes[0];
  key.at = { kind: 'ticks', ticks: 1000 };
  key.value = { kind: 'literal', valueType: 'dimension', value: { value: 100, unit: 'px' } };
  const reversal = await open('reverse', await compile(study(project.plan, oneSecond)));
  await reversal.clock.install({ time: new Date('2026-01-01T00:00:00Z') });
  await reversal.clock.pauseAt(new Date('2026-01-01T00:00:02Z'));
  await reversal.getByRole('slider').fill('400');
  const offset = () =>
    reversal
      .locator('[data-node="node.buttonA"]')
      .evaluate((n) => new DOMMatrix(getComputedStyle(n).transform).m41);
  report.reverse = [await offset()];
  await reversal.getByRole('button', { name: 'Reverse' }).evaluate((n) => n.click());
  for (const elapsed of [200, 200]) {
    await reversal.clock.fastForward(elapsed);
    report.reverse.push(await offset());
  }
  assert.deepEqual(report.reverse, [40, 20, 0]);
  await reversal.reload();
  assert.equal(await offset(), 0);
  writeFileSync(join(folder, 'report.json'), JSON.stringify(report, null, 2));
  console.log(report);
} finally {
  await browser.close();
}
