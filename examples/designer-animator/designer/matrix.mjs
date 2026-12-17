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
  console.log('Measured controls and checked classes or behavior', results.length);
} finally {
  writeFileSync(join(root, 'matrix.json'), JSON.stringify(results, null, 2));
  await browser.close();
}
