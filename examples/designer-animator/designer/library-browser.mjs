// Compare the rendered list with live filesystem discovery, not the bundle's own projection.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve, join } from 'node:path';
import { expect } from '@playwright/test';
import { listComponentContracts, findComponentUsage } from '../../../packages/ds-codegen/src/contracts-fs.ts';

// Exercise the generated Select through its combobox and listbox, including closed state.
async function choose(scope, name, value, labels) {
  const trigger = scope.getByRole('combobox', { name, exact: true });
  await trigger.click();
  const list = scope.getByRole('listbox');
  if (labels) await expect(list.getByRole('option')).toHaveText(labels);
  await list.locator('[role="option"][data-value="' + value + '"]').click();
  await expect(trigger).toHaveAttribute('aria-expanded', 'false');
}
export async function inspectChrome(d, out, target, step) {
  const roots =
    target === 'screen' ? '.catalog, .contract-dialog' : '.page-toolbar, .page-sidebar, .designer-dialog';
  const controls = await d.locator(roots).evaluateAll((els) =>
    els.flatMap((el) =>
      Array.from(
        el.querySelectorAll('button, input, textarea, select, [role="dialog"], details'),
        (node) => ({
          name:
            node.getAttribute('aria-label') ||
            node.getAttribute('aria-labelledby') ||
            node.textContent.trim().slice(0, 55),
          role: node.matches('.dialog__closeButton')
            ? 'dismiss'
            : node.getAttribute('role') || node.localName,
          element: node.localName,
          inputType: node.getAttribute('type'),
          component: node.dataset.fsdsComponent ?? null,
          owner: node.parentElement?.closest('[data-fsds-component]')?.dataset.fsdsComponent,
          labelComponent: node.labels?.[0]?.dataset.fsdsComponent,
          classes: node.className,
        }),
      ),
    ),
  );
  writeFileSync(join(out, target + '-' + step + '-controls.json'), JSON.stringify(controls, null, 2));
  assert(controls.length > 0);
  // A Label provides the accessible label. It cannot turn a native textarea into an FSDS input.
  for (const control of controls) {
    if (control.role === 'textarea') {
      assert.equal(control.component, null);
      assert.equal(control.labelComponent, 'label');
    } else if (control.role === 'input' && control.inputType === 'checkbox') {
      // FSDS Checkbox renders the owning label and a nested native input.
      assert.equal(control.owner, 'checkbox');
      assert.equal(control.labelComponent, 'checkbox');
      assert.equal(control.classes, 'checkbox__input');
    } else if (control.role === 'combobox' || control.role === 'option') {
      assert.equal(control.owner, 'select');
    } else if (control.role === 'dialog' || control.role === 'dismiss') {
      assert.equal(control.owner, 'dialog');
    } else {
      assert(['button', 'input', 'details'].includes(control.role));
      assert.equal(control.component, control.role, JSON.stringify(control));
    }
  }
  if (step === 'layers') {
    assert(controls.some((c) => c.name === 'Add component' && c.component === 'button'));
    assert(controls.some((c) => c.name === 'Search layers' && c.component === 'input'));
    await expect(d.locator('aside.page-inspector.stack')).toBeVisible();
    await expect(d.locator('.page-inspector h2').first()).toHaveAttribute('data-fsds-component', 'text');
    await expect(d.locator('nav.stack .page-layer').first()).toHaveAttribute('data-fsds-component', 'button');
  }
  if (step === 'library') {
    assert(controls.some((c) => c.name === 'Filter library' && c.owner === 'select'));
    assert(controls.some((c) => c.name === 'Inspect Dialog' && c.component === 'button'));
  }
  if (step === 'review') {
    assert(
      controls.some((c) => c.element === 'textarea' && c.name === 'Content' && c.labelComponent === 'label'),
    );
    assert(controls.some((c) => c.component === 'details'));
    assert(controls.some((c) => c.name === 'Apply & save' && c.component === 'button'));
  }
}
export async function inspectLibrary(d, window, out, target) {
  const entries = listComponentContracts(resolve(import.meta.dirname, '../../../packages/ds-contracts'));
  const expected = entries.map((e) => JSON.parse(readFileSync(e.absPath, 'utf8')));
  const status = d.locator(target === 'screen' ? '.meta' : '.save-status');
  const state = await status.innerText();
  const shot = (name) =>
    window.screenshot({ path: join(out, target + '-' + name + '.png'), animations: 'disabled' });
  const search = d.getByLabel('Search library', { exact: true });
  const filter = (value) => choose(d, 'Filter library', value);
  const rows = d.locator('.catalog-row[data-contract]');
  const names = () => rows.evaluateAll((els) => els.map((el) => el.dataset.contract));
  const listed = await names();
  assert.deepEqual([...listed].sort(), entries.map((e) => e.name).sort());
  const inserted = await d
    .locator('.catalog-row[data-contract][data-insertable=true]')
    .evaluateAll((els) => els.map((el) => el.dataset.contract).sort());
  assert.deepEqual(inserted, entries.map((e) => e.name).sort());
  await inspectChrome(d, out, target, 'library');
  await shot('library');
  const labels = await d
    .locator('.catalog-row[data-contract] button:first-child b, .catalog-row[data-contract] .contract-name')
    .evaluateAll((els) =>
      els.map((el) => ({
        name: el.innerText,
        height: el.offsetHeight,
        line: parseFloat(getComputedStyle(el).lineHeight),
        width: el.offsetWidth,
        scrollWidth: el.scrollWidth,
      })),
    );
  assert.equal(labels.length, expected.length);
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
      if (!samples.length) await expect(panel.getByRole('combobox')).toHaveCount(0);
      for (const [index, sample] of samples.entries()) {
        await choose(panel, 'Usage example', index, index === 0 ? samples.map((s) => s.name) : undefined);
        assert.deepEqual(JSON.parse(await panel.locator('code').textContent()), sample.tree);
      }
      if (c.name === 'Field' && target === 'page')
        await expect(panel).toContainText('Insert Input or Switch');
      inspected.push({ name: c.name, examples: samples.length });
      await panel.getByRole('button', { name: 'Close dialog' }).click();
      await expect(panel).not.toBeVisible();
    }
  }
  const categories = {};
  for (const category of new Set(expected.map((c) => c.category))) {
    await filter(category);
    const members = expected
      .filter((c) => c.category === category)
      .map((c) => c.name)
      .sort();
    await expect(rows).toHaveCount(members.length);
    const actual = await names();
    assert.deepEqual([...actual].sort(), members);
    categories[category] = actual;
  }
  await filter('surface');
  await shot('surfaces');
  await filter('');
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
  await expect(dialog).toContainText('Insert from Library');
  await expect(dialog).toContainText(expected.find((c) => c.name === 'Dialog').description);
  await expect(dialog.getByText('size', { exact: true })).toBeVisible();
  await expect(dialog.getByText('footer', { exact: true })).toBeVisible();
  const choices = dialog.getByLabel('Usage example');
  await inspectChrome(d, out, target, 'contract');
  for (const [i, s] of samples.entries()) {
    await choose(
      dialog,
      'Usage example',
      i,
      samples.map((s) => s.name),
    );
    await expect(dialog.locator('pre code')).toHaveText(JSON.stringify(s.tree, null, 2));
    assert.deepEqual(JSON.parse(await dialog.locator('pre code').textContent()), s.tree);
  }
  await shot('dialog');
  await choices.click();
  await expect(dialog.getByRole('listbox')).toBeVisible();
  await choices.press('Escape');
  await expect(dialog).toBeVisible();
  await expect(choices).toHaveAttribute('aria-expanded', 'false');
  await choices.press('Escape');
  await expect(dialog).not.toBeVisible();
  await expect(d.getByRole('button', { name: 'Inspect Dialog', exact: true })).toBeFocused();
  await search.fill('zzzzzzzzzzzzz');
  await expect(d.getByText(/No matching items/)).toBeVisible();
  await search.fill('');
  await expect(d.locator('.catalog-row[data-insertable=false]')).toHaveCount(0);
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
