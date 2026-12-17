// Observable consumer behavior before and after an authored page edit.
import { chromium, expect } from '@playwright/test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

export async function exercise(folder, out, edited = false, reverse = false, structural = false) {
  const changed = structural || (reverse ? !edited : edited);
  const app = JSON.parse(readFileSync(join(folder, 'app.json'), 'utf8'));
  const items = app.items;
  assert(items.length > 1, 'This scenario requires multiple hikes');
  const phase = edited ? 'after' : 'before';
  const browser = await chromium.launch();
  const page = await browser.newPage({ offline: true, viewport: { width: 390, height: 844 } });
  page.setDefaultTimeout(5000);
  const errors = [],
    results = { collections: [], details: [], navigation: [], states: [], replacements: [] };
  const proof = { phase, results, errors };
  page.on('pageerror', (error) => errors.push(error.message));
  const details = page.getByRole('button', { name: 'Details →', exact: true });
  const theme = page.getByRole('button', { name: 'Day / Night', exact: true });
  const route = page.getByRole('textbox', { name: 'Trail or destination', exact: true });
  const water = page.getByRole('switch', { name: 'Water and snacks', exact: true });
  const heading = (text) => expect(page.getByRole('heading')).toHaveText(text);
  const shot = (name) =>
    page.screenshot({ path: join(out, phase + '-' + name + '.png'), fullPage: true, animations: 'disabled' });
  async function go(name, destination) {
    await page.getByRole('button', { name, exact: true }).click();
    await heading(destination);
    results.navigation.push({ button: name, heading: destination });
    assert(
      await page.evaluate(() => document.documentElement.scrollWidth <= 390),
      'Unexpected horizontal overflow',
    );
  }
  async function names(expected) {
    await expect(details).toHaveCount(expected.length);
    const actual = await page
      .locator('.trail-panel > .trail-group')
      .evaluateAll((groups) => groups.map((group) => group.children[1].textContent));
    assert.deepEqual(
      actual,
      expected.map((item) => item.name),
    );
    results.collections.push(actual);
  }
  async function routeEdit() {
    await expect(
      page.getByText(
        changed
          ? 'Choose a trail and a meeting point for your group.'
          : 'Pick a destination and a meeting point for your group.',
        { exact: true },
      ),
    ).toBeVisible();
    const classes = await page.getByRole('button', { name: 'Back', exact: true }).getAttribute('class');
    assert(classes.split(/\s+/).includes(changed ? 'button--outline' : 'button--secondary'));
    proof.authored = {
      copy: await page.locator('.trail-sheet > p.text--body').innerText(),
      backClasses: classes,
    };
  }
  async function valueState() {
    return {
      route: await route.inputValue(),
      time: await page.locator('input[name="time"]').inputValue(),
      water: await water.isChecked(),
      map: await page.getByRole('switch', { name: 'Offline map', exact: true }).isChecked(),
      theme: await page.locator('[data-theme]').getAttribute('data-theme'),
    };
  }
  async function upload(value) {
    await page.locator('input[type="file"]').setInputFiles({
      name: 'replacement.json',
      mimeType: 'application/json',
      buffer: Buffer.from(JSON.stringify(value)),
    });
  }
  try {
    await page.goto(pathToFileURL(join(folder, 'dist/Trailbook.html')).href);
    await expect(page).toHaveTitle(app.title);
    proof.sourceDigest = await page.locator('meta[name="source-sha256"]').getAttribute('content');
    await heading('Find a day hike');
    await names(items);
    for (const mode of ['day', 'night']) {
      await expect(page.locator('[data-theme]')).toHaveAttribute('data-theme', mode);
      for (let i = 1; i <= app.collection.sort.length; i++) {
        await page.getByRole('button', { name: /^Sort: / }).click();
        const option = app.collection.sort[i % app.collection.sort.length];
        await expect(page.getByRole('button', { name: 'Sort: ' + option.label, exact: true })).toBeVisible();
        const expected = [...items];
        if (option.field === 'name')
          expected.sort((a, b) => (a.name < b.name ? -1 : a.name > b.name ? 1 : 0));
        if (option.field === 'distance') {
          const km = (value) => {
            const [, amount, unit] = /^(\d+(?:\.\d+)?)\s*(mi|km)$/i.exec(value);
            return +amount * (unit.toLowerCase() === 'mi' ? 1.609344 : 1);
          };
          expected.sort((a, b) => km(a.distance) - km(b.distance));
        }
        await names(expected);
      }
      await page.getByRole('button', { name: /^Level: / }).click();
      const matching = items.filter((item) => item.level === items[0].level);
      await names(matching);
      await expect(
        page.getByText(
          matching.length +
            ' of ' +
            items.length +
            ' hikes  ·  Areas: ' +
            new Set(matching.map((item) => item.area)).size,
          { exact: true },
        ),
      ).toBeVisible();
      await page.getByRole('button', { name: 'Reset', exact: true }).click();
      await names(items);
      await theme.click();
    }
    await shot('home');
    for (const [i, item] of items.entries()) {
      await details.nth(i).click();
      await heading(item.name);
      if (structural) {
        const sheet = page.locator('.trail-sheet');
        const group = page.locator('.trail-group');
        const facts = item.distance + '  ·  ↑ ' + item.gain + '  ·  ' + item.duration;
        await expect((edited ? sheet : group).getByText(facts, { exact: true })).toBeVisible();
        await expect(
          (edited ? sheet : page.locator('.trail-actions')).getByRole('button', { name: 'Plan this hike' }),
        ).toHaveCount(1);
        const order = await sheet.evaluate((el) => Array.from(el.children, (c) => [c.tagName, c.innerText]));
        assert.equal(order.length, edited ? 6 : 2);
        if (edited) {
          assert.deepEqual(order[2], ['HR', '']);
          assert.equal(order[3][1], facts.replace(/ +/g, ' '));
          assert.deepEqual(order[4], ['BUTTON', 'Plan this hike']);
          assert.equal(order[5][1], 'Open Dialog');
          await sheet.getByRole('button', { name: 'Open Dialog' }).click();
          const dialog = page.getByRole('dialog', { name: 'Trail briefing' });
          await expect(dialog).toHaveCSS('border-top-left-radius', '17px');
          await expect(dialog).toBeVisible();
          await expect(page.locator('[data-fsds-component="dialog"]')).toHaveClass(/dialog--lg/);
          await expect(dialog).toContainText('Review the details before continuing.');
          (proof.dialogs ??= []).push({
            name: item.name,
            text: await dialog.innerText(),
            radius: await dialog.evaluate((el) => getComputedStyle(el).borderTopLeftRadius),
          });
          if (!i) await shot('dialog');
          await dialog.getByRole('button', { name: 'Back to trail' }).click();
          await expect(dialog).not.toBeVisible();
        }
        (proof.structure ??= []).push({ name: item.name, order });
        if (edited) {
          const newlyAdded = page
            .locator('.trail-actions')
            .getByRole('button', { name: 'Switch theme', exact: true });
          const modes = [];
          for (const expected of ['night', 'day']) {
            await newlyAdded.click();
            const root = page.locator('[data-theme]');
            await expect(root).toHaveAttribute('data-theme', expected);
            modes.push(await root.getAttribute('data-theme'));
          }
          proof.structure.at(-1).switched = modes;
        }
        if (i === 0) await shot('detail');
      }
      await expect(page.getByText(item.description, { exact: true })).toBeVisible();
      await theme.click();
      const accent = app.themes.night.accent.match(/[0-9a-f]{2}/gi).map((hex) => parseInt(hex, 16));
      await expect(page.getByRole('button', { name: 'Plan this hike', exact: true })).toHaveCSS(
        'background-color',
        'rgb(' + accent.join(', ') + ')',
      );
      results.details.push({
        name: await page.getByRole('heading').innerText(),
        description: item.description,
        accent,
      });
      await go('Plan this hike', 'Where are you headed?');
      await expect(route).toHaveValue(item.name);
      await routeEdit();
      await theme.click();
      await expect(route).toHaveValue(item.name);
      await go('Back', 'Find a day hike');
    }
    await go('Plan a hike', 'Where are you headed?');
    await routeEdit();
    await shot('route');
    await route.fill('Heather Lake');
    await page.locator('input[name="time"]').fill('08:30');
    await go('Check your pack', 'Pack checklist');
    await expect(water).not.toBeChecked();
    await page.getByText('Water and snacks', { exact: true }).click();
    await expect(water).toBeChecked();
    await go('Review trip', 'Your day hike');
    const expected = { route: 'Heather Lake', time: '08:30', water: true, map: false, theme: 'day' };
    assert.deepEqual(await valueState(), expected);
    results.states.push(await valueState());
    await theme.click();
    assert.deepEqual(await valueState(), { ...expected, theme: 'night' });
    results.states.push(await valueState());
    await shot('review-night');
    const replacement = [...items]
      .reverse()
      .slice(0, 2)
      .map((item, i) => ({ ...item, id: 'replacement-' + i, name: 'Replacement trail ' + i }));
    await upload(replacement);
    await expect(page.getByRole('status')).toHaveText('Loaded replacement.json');
    assert.deepEqual(await valueState(), { ...expected, theme: 'night' });
    results.states.push(await valueState());
    await go('Return home', 'Find a day hike');
    await names(replacement);
    results.replacements.push({ count: replacement.length });
    await upload([{ id: 'invalid' }]);
    await expect(page.getByRole('status')).toHaveText('Cannot load JSON. Keeping the previous view.');
    await names(replacement);
    results.replacements.push({ invalidRetainsPrevious: true });
    await upload([]);
    await expect(details).toHaveCount(0);
    await expect(page.getByText('No hikes yet. Plan your own route below.', { exact: true })).toBeVisible();
    results.replacements.push({ empty: true });
    await upload(items);
    await names(items);
    await go('Open checklist', 'Pack checklist');
    await expect(water).toBeChecked();
    await go('Back', 'Where are you headed?');
    await expect(route).toHaveValue('Heather Lake');
    await route.fill('Snow Lake');
    await go('Back', 'Find a day hike');
    await go('Plan a hike', 'Where are you headed?');
    await expect(route).toHaveValue('Snow Lake');
    results.states.push({ routeAfterNavigation: await route.inputValue() });
    await page.reload();
    await go('Open checklist', 'Pack checklist');
    await expect(water).not.toBeChecked();
    results.states.push({ waterAfterReload: await water.isChecked() });
    assert.deepEqual(errors, []);
    proof.complete = true;
    return results;
  } catch (error) {
    proof.failure = error.stack;
    await shot('failure');
    throw error;
  } finally {
    writeFileSync(join(out, phase + '-behavior.json'), JSON.stringify(proof, null, 2));
    await browser.close();
  }
}
