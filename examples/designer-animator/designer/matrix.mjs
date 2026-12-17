// Exercise contract choices in actual compiled HTML, including the control inside its sizing box.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtempSync, copyFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { initialize, session } from './host.mjs';
import { compileFixture } from './fixture.mjs';
import { components } from './variants.mjs';
const root = mkdtempSync(join(process.argv[2] || tmpdir(), 'variants-'));
console.log(root);
for (const file of ['main.mjs', 'index.html'])
  copyFileSync(new URL('./project/' + file, import.meta.url), join(root, file));
initialize(root);
const dispatch = session(root);
let state = dispatch({ kind: 'read' });
const edit = (op) => {
  state = dispatch({ ...op, serial: state.serial });
  return state.selected;
};
const insert = (type, parentId) => edit({ kind: 'insert', type, parentId, x: 0, y: 0 });
const frame = insert('frame');
edit({ kind: 'patch', id: frame, changes: { direction: 'vertical', width: 480, height: 4000, padding: 16 } });
const pairs = [];
for (const [type, spec] of Object.entries(components)) {
  for (const { key, options } of spec.fields) {
    for (const value of options ?? [false, true]) {
      const id = insert(type, frame);
      edit({ kind: 'patch', id, changes: { [key]: value } });
      const fixed = pairs.length % 2 === 0;
      edit({ kind: 'sizing', id, mode: fixed ? 'fixed' : 'fill', width: 245 });
      pairs.push({ type, id, key, value, width: fixed ? 245 : 448 });
    }
  }
}
const row = insert('frame', frame);
edit({
  kind: 'patch',
  id: row,
  changes: { direction: 'horizontal', width: 432, height: 200, padding: 16, gap: 12 },
});
const children = ['notice', 'notice', 'badge', 'badge'].map((type) => insert(type, row));
edit({ kind: 'sizing', id: children[2], mode: 'fixed', width: 64 });
edit({ kind: 'review' });
edit({ kind: 'apply', review: state.review.id });
const url = await compileFixture(root, join(root, 'app.html'));
const browser = await chromium.launch();
const results = [];
try {
  const page = await browser.newPage({ viewport: { width: 720, height: 4096 } });
  await page.context().setOffline(true);
  await page.goto(url);
  await page.locator('[data-node]').first().waitFor();
  await page.screenshot({ path: join(root, 'properties.png') });
  for (const sample of pairs) {
    const control = page.locator('[data-node="' + sample.id + '"] > [data-fsds-component]');
    const facts = await control.evaluate((el) => ({
      name: el.dataset.fsdsComponent,
      classes: el.className.split(' '),
      width: el.getBoundingClientRect().width,
      disabled: el.matches(':disabled'),
      dismissible: !!el.querySelector('button'),
    }));
    results.push({ ...sample, actual: facts });
  }
  for (const { type, key, value, width, actual } of results) {
    assert.equal(actual.name, { badge: 'badge', button: 'button', notice: 'alert-notice' }[type]);
    if (typeof value === 'boolean') assert.equal(actual[key], value);
    else if (type === 'button' && key === 'size' && value === 'medium')
      assert(!actual.classes.some((c) => ['button--small', 'button--large'].includes(c)));
    else
      assert(
        actual.classes.includes(actual.name + '--' + value),
        type + ' ' + key + ' ' + value + ' ' + actual.classes,
      );
    assert.equal(actual.width, width, type + ' ' + key + ' ' + value);
  }
  const rules = session(root)({ kind: 'read' })
    .layers.filter((l) => l.parentId === row)
    .map((l) => l.widthMode);
  assert.deepEqual(rules, ['fill', 'fill', 'fixed', 'intrinsic']);
  const rows = [];
  const container = page.locator('[data-node="' + row + '"]');
  for (const width of [432, 320, 432]) {
    // Exercise the same mounted Stack without changing any authored sizing rules.
    await container.evaluate((el, width) => (el.style.width = width + 'px'), width);
    const controls = await container
      .locator(':scope > [data-node] > [data-fsds-component]')
      .evaluateAll((els) =>
        els.map((el) => {
          const { x, width } = el.getBoundingClientRect();
          return { x, width };
        }),
      );
    const [left, right, fixed, hug] = controls;
    assert.equal(fixed.width, 64);
    assert(hug.width > 0 && hug.width < 64);
    assert.equal(left.width, right.width);
    assert(Math.abs(left.width - (width - 32 - 3 * 12 - 64 - hug.width) / 2) <= 0.02);
    for (let i = 1; i < 4; i++) assert.equal(controls[i].x - controls[i - 1].x - controls[i - 1].width, 12);
    rows.push({ width, controls });
  }
  assert.deepEqual(rows[0], rows[2]);
  writeFileSync(join(root, 'rows.json'), JSON.stringify({ rules, rows }, null, 2));
  console.log('Measured controls and checked classes or behavior', results.length);
} finally {
  writeFileSync(join(root, 'matrix.json'), JSON.stringify(results, null, 2));
  await browser.close();
}
