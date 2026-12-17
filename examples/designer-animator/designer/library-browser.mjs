// Compare the rendered list with live filesystem discovery, not the bundle's own projection.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { expect } from '@playwright/test';
import { listComponentContracts, findComponentUsage } from '../../../packages/ds-codegen/src/contracts-fs.ts';

export async function inspectLibrary(d, window, out, target) {
  const entries = listComponentContracts(resolve(import.meta.dirname, '../../../packages/ds-contracts'));
  const expected = entries.map((e) => JSON.parse(readFileSync(e.absPath, 'utf8')));
  const status = d.locator(target === 'screen' ? '.meta' : '.save-status');
  const state = await status.innerText();
  const shot = (name) =>
    window.screenshot({ path: join(out, target + '-' + name + '.png'), animations: 'disabled' });
  const search = d.getByLabel('Search library', { exact: true });
  const filter = d.getByLabel('Filter library', { exact: true });
  const rows = d.locator('.catalog-row[data-contract]');
  const names = () => rows.evaluateAll((els) => els.map((el) => el.dataset.contract));
  const listed = await names();
  assert.deepEqual([...listed].sort(), entries.map((e) => e.name).sort());
  const inserted = await d
    .locator('.catalog-row[data-contract][data-insertable=true]')
    .evaluateAll((els) => els.map((el) => el.dataset.contract).sort());
  assert.deepEqual(
    inserted,
    target === 'screen'
      ? ['AlertNotice', 'Badge', 'Button']
      : ['Button', 'Divider', 'Input', 'Switch', 'Text'],
  );
  await shot('library');
  const labels = await d
    .locator('.catalog-row .palette-list b, .catalog-row .reference span')
    .evaluateAll((els) =>
      els.map((el) => ({
        name: el.innerText,
        height: el.offsetHeight,
        line: parseFloat(getComputedStyle(el).lineHeight),
        width: el.offsetWidth,
        scrollWidth: el.scrollWidth,
      })),
    );
  assert(labels.length >= expected.length - inserted.length);
  const clipped = labels.filter(
    (l) => !l.width || !l.height || l.height > Math.ceil(l.line) || l.scrollWidth > l.width + 1,
  );
  assert.deepEqual(clipped, [], 'Library names must fit on one line: ' + JSON.stringify(clipped));
  await d.getByRole('region', { name: 'Library results' }).press('ArrowDown');
  assert.equal(await status.innerText(), state);
  const inspected = [];
  if (target !== 'vscode') {
    for (const [i, c] of expected.entries()) {
      await d.getByRole('button', { name: 'Inspect ' + c.name, exact: true }).click();
      const panel = d.getByRole('dialog', { name: c.name, exact: true });
      await expect(panel).toBeVisible();
      await expect(panel).toContainText(c.description);
      const usage = findComponentUsage(entries[i]);
      const samples = usage
        ? readFileSync(usage.absPath, 'utf8')
            .split('\n')
            .filter((l) => l.trim())
            .map((line) => JSON.parse(line))
        : [];
      await expect(panel.locator('option')).toHaveCount(samples.length);
      for (const [index, sample] of samples.entries()) {
        if (index) await panel.getByLabel('Usage example').selectOption({ index });
        assert.deepEqual(JSON.parse(await panel.locator('code').textContent()), sample.tree);
      }
      if (c.name === 'Field' && target === 'page')
        await expect(panel).toContainText('Insert Input or Switch');
      inspected.push({ name: c.name, examples: samples.length });
      await panel.getByRole('button', { name: 'Close component details' }).click();
      await expect(panel).not.toBeVisible();
    }
  }
  const categories = {};
  for (const category of new Set(expected.map((c) => c.category))) {
    await filter.selectOption(category);
    const members = expected
      .filter((c) => c.category === category)
      .map((c) => c.name)
      .sort();
    await expect(rows).toHaveCount(members.length);
    const actual = await names();
    assert.deepEqual([...actual].sort(), members);
    categories[category] = actual;
  }
  await filter.selectOption('surface');
  await shot('surfaces');
  await filter.selectOption('');
  if (target === 'screen') {
    await search.fill('Text');
    await expect(d.locator('.catalog-row').first()).toHaveAttribute('data-contract', 'Text');
    await expect(d.locator('.library button').filter({ hasText: /text layer/i })).toBeVisible();
  }
  await search.fill('dialgo');
  await expect(rows.first()).toHaveAttribute('data-contract', 'Dialog');
  const entry = entries.find((c) => c.name === 'Dialog');
  const samples = readFileSync(findComponentUsage(entry).absPath, 'utf8')
    .trim()
    .split('\n')
    .map((line) => JSON.parse(line));
  const dialog = d.getByRole('dialog', { name: 'Dialog', exact: true });
  await d.getByRole('button', { name: 'Inspect Dialog', exact: true }).click();
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText('Reference only');
  await expect(dialog).toContainText(expected.find((c) => c.name === 'Dialog').description);
  await expect(dialog.getByText('size', { exact: true })).toBeVisible();
  await expect(dialog.getByText('footer', { exact: true })).toBeVisible();
  const choices = dialog.getByLabel('Usage example');
  await expect(choices.locator('option')).toHaveCount(samples.length);
  for (const [i, s] of samples.entries()) {
    await choices.selectOption({ index: i });
    await expect(dialog.locator('pre code')).toHaveText(JSON.stringify(s.tree, null, 2));
    assert.deepEqual(JSON.parse(await dialog.locator('pre code').textContent()), s.tree);
  }
  await shot('dialog');
  await choices.press('Escape');
  await expect(dialog).not.toBeVisible();
  await search.fill('zzzzzzzzzzzzz');
  await expect(d.getByText(/No matching items/)).toBeVisible();
  await search.fill('');
  await filter.selectOption('insert');
  await expect(rows).toHaveCount(inserted.length);
  await filter.selectOption('');
  await expect(rows).toHaveCount(entries.length);
  assert.equal(await status.innerText(), state);
  const result = {
    target,
    labels,
    inspected,
    listed,
    inserted,
    categories,
    examples: samples.map((x) => x.name),
    state,
  };
  writeFileSync(join(out, target + '-catalog.json'), JSON.stringify(result, null, 2));
  console.log('FSDS Library', target, listed.length, inserted, result.examples, state);
}
