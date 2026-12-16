// Reproduce a fully clipped child in an unmodified, untagged screen.
// Keep this journey separate from the semantic output comparison.
import { chromium } from '@playwright/test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { initialize, session } from './host.mjs';
import { serve } from './serve.mjs';

const out = mkdtempSync(join(process.argv[2] || tmpdir(), 'recovery-'));
console.log(out);
initialize(out);
const send = session(out);
send({ kind: 'insert', serial: 0, type: 'frame', x: 0, y: 0, width: 666, height: 445 });
const id = send({ kind: 'insert', serial: 1, type: 'text', x: -274, y: 163 }).selected;
send({ kind: 'apply', serial: 2, review: send({ kind: 'review', serial: 2 }).review.id });
const read = () => JSON.parse(readFileSync(join(out, 'design.json'), 'utf8'));
const initial = read();
assert.equal(initial.html, undefined);
const host = await serve(out);
const browser = await chromium.launch();
const page = await browser.newPage({ viewport: { width: 1647, height: 2033 } });
page.setDefaultTimeout(4000);
const text = page.locator('[data-node="' + id + '"]');
const select = () => page.locator('[data-layer="' + id + '"] .layer').click();
const button = (title) => page.getByTitle(title, { exact: true });
const coord = (name) => page.getByLabel(name, { exact: true });
const inspect = async (x, y) => {
  await page.waitForFunction(
    ([id, x, y]) => {
      const el = document.querySelector('[data-node="' + id + '"]');
      return el?.style.left === x + 'px' && el.style.top === y + 'px';
    },
    [id, x, y],
  );
  assert.equal(await coord('x').inputValue(), String(x));
  assert.equal(await coord('y').inputValue(), String(y));
};
const drag = async (dx, dy, point) => {
  const b = await page.locator('.selection').boundingBox();
  const [a, c] = point ?? [b.x + b.width / 2, b.y + b.height / 2];
  await page.mouse.move(a, c);
  await page.mouse.down();
  await page.mouse.move(a + dx, c + dy, { steps: 15 });
  await page.mouse.up();
};
const shot = (name) => page.screenshot({ path: join(out, name + '.png') });
try {
  // A loopback host started before the editor bundle was rebuilt has no tag field.
  await page.route(
    '**/editor',
    async (route) => {
      const response = await route.fetch();
      const json = await response.json();
      for (const layer of json.state.layers) delete layer.element;
      await route.fulfill({ response, json });
    },
    { times: 1 },
  );
  await page.goto(host.url);
  await page.getByText('Restart the Designer host to edit HTML.').waitFor();
  assert.equal(await page.locator('section[data-node] > span[data-node]').count(), 1);
  await page.reload();
  await select();
  await inspect(-274, 163);
  assert.equal(await page.locator('.selection').getAttribute('data-recover'), id);
  await shot('clipped');
  await button('Preview').click();
  await page.locator('.preview').waitFor();
  assert.equal(await page.locator('.selection').count(), 0);
  assert.equal(await text.evaluate((el) => getComputedStyle(el.parentElement).overflow), 'hidden');
  assert(
    await text.evaluate((el) => {
      const r = el.getBoundingClientRect();
      return document.elementFromPoint(r.x + 5, r.y + 5) !== el;
    }),
  );
  await button('Preview').click();
  await button('Lock layer').click();
  await page.waitForFunction(() => document.querySelector('[title="Lock layer"]').ariaPressed === 'true');
  assert.equal(await page.locator('[data-recover]').count(), 0);
  assert(await page.getByText('Bring into frame', { exact: true }).isDisabled());
  await drag(314, 0);
  await select();
  await inspect(-274, 163);
  await button('Lock layer').click();
  await page.locator('[data-recover]').waitFor();
  await drag(314, 0);
  await inspect(40, 163);
  assert.equal(await page.locator('[data-recover]').count(), 0);
  await shot('inside');
  await button('Undo').click();
  await inspect(-274, 163);
  await button('Redo').click();
  await inspect(40, 163);
  await button('Undo').click();
  await inspect(-274, 163);
  // The reported pointer was over the dimension badge, below the outline.
  const badge = [261, 1012];
  assert(
    await page.evaluate(
      ([x, y]) => document.elementFromPoint(x, y).matches('.selection[data-recover] small'),
      badge,
    ),
  );
  await drag(314, 0, badge);
  await inspect(40, 163);
  const badgeX = Number(await coord('x').inputValue());
  await button('Undo').click();
  await inspect(-274, 163);
  await button('Zoom out').click();
  await drag(240, 8);
  await inspect(26, 173);
  await coord('x').fill('-2000');
  await coord('x').press('Enter');
  await inspect(-2000, 173);
  await page.getByText('Bring into frame', { exact: true }).click();
  await inspect(0, 173);
  await button('Review code and save').click();
  await page.getByText('Apply & save').click();
  await page.getByText('Saved to project').waitFor();
  await page.reload();
  await select();
  await inspect(0, 173);
  const reopened = read();
  assert.equal(reopened.document.nodes[1].id, id);
  assert.equal(reopened.document.nodes[0].clipContent, true);
  assert.equal(reopened.html, undefined);
  const result = {
    id,
    badge,
    badgeX,
    from: [-274, 163],
    drag: [314, 0],
    to: [40, 163],
    undo: [-274, 163],
    redo: [40, 163],
    at80Percent: [26, 173],
    offscreen: [-2000, 173],
    reopened: [0, 173],
    clipContent: true,
  };
  writeFileSync(join(out, 'runtime.json'), JSON.stringify(result, null, 2));
  console.log(result);
} catch (e) {
  await shot('failure');
  throw e;
} finally {
  await browser.close();
  host.close();
}
