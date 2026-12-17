// Exercise the actual library buttons, disk hosts and both Vue build paths.
// Only disposable copies of the example inputs are edited.
import assert from 'node:assert/strict';
import { chromium, expect } from '@playwright/test';
import { copyFileSync, cpSync, mkdirSync, mkdtempSync, readdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { tmpdir } from 'node:os';
import { spawnSync } from 'node:child_process';
import { bindingFields, referenceBinding } from '../../declarative-app/bindings.mjs';
import { observeBindings } from './observe-bindings.mjs';
import { root } from '../../declarative-app/routes.mjs';
import { readCatalog } from './catalog-build.mjs';
import { initialize, session } from './host.mjs';
import { serve } from './serve.mjs';
import { compileFixture } from './fixture.mjs';

const out = mkdtempSync(join(process.argv[2] || tmpdir(), 'insert-'));
const write = (file, data) => writeFileSync(join(out, file), JSON.stringify(data, null, 2));
const entries = readCatalog().map((c) => c.name);
const overlays = ['Dialog', 'Sheet', 'Command', 'Toast', 'Walkthrough'];
const names = [...overlays, ...entries.filter((name) => !overlays.includes(name))];
const componentId = (name) => name.replace(/([a-z])([A-Z])/g, '$1-$2').toLowerCase();
const component = (name) => '[data-fsds-component="' + componentId(name) + '"]';
const report = { names, errors: [], requests: [] };
console.log(out);
const browser = await chromium.launch();

async function scenario(screen) {
  const mode = screen ? 'screen' : 'page';
  const proof = (report[mode] = { inserted: [], reopened: [], compiled: [], opened: [] });
  const scratch = resolve(root, '../../tmp');
  mkdirSync(scratch, { recursive: true });
  const folder = screen ? join(out, 'project') : mkdtempSync(join(scratch, 'insert-'));
  const file = 'route.json';
  if (screen) {
    cpSync(join(import.meta.dirname, 'project'), folder, { recursive: true });
    initialize(folder);
    const send = session(folder);
    const frame = send({ kind: 'insert', type: 'frame', x: 0, y: 0, width: 680, height: 4096, serial: 0 });
    const flow = send({
      kind: 'patch',
      id: frame.selected,
      changes: { direction: 'vertical' },
      serial: frame.serial,
    });
    const { review } = send({ kind: 'review', serial: flow.serial });
    send({ kind: 'apply', review: review.id, serial: flow.serial });
  } else {
    for (const item of readdirSync(root).filter((n) => /\.(json|css|mjs)$/.test(n)))
      copyFileSync(join(root, item), join(folder, item));
    cpSync(join(root, 'pages'), join(folder, 'pages'), { recursive: true });
    mkdirSync(join(folder, 'vue'));
    for (const item of readdirSync(join(root, 'vue')).filter((n) => /\.(json|m?js)$/.test(n)))
      copyFileSync(join(root, 'vue', item), join(folder, 'vue', item));
  }
  const host = await serve(folder, undefined, screen ? undefined : file);
  const page = await browser.newPage({ viewport: { width: 1350, height: 900 } });
  page.setDefaultTimeout(5000);
  page.on('pageerror', (err) => report.errors.push(err.stack));
  page.on('console', (msg) => {
    if (msg.type() === 'error') report.errors.push(msg.text());
  });
  page.on('request', (req) => {
    if (/^https?:/.test(req.url()) && !req.url().startsWith(host.url + '/')) report.requests.push(req.url());
  });
  const shot = (label) =>
    page.screenshot({ path: join(out, mode + '-' + label + '.png'), animations: 'disabled' });
  const pick = (name) => page.getByRole('button', { name, exact: true });
  const ids = new Map();
  const inspector = page.locator('.contract-properties');
  async function edit(action, kind = 'property') {
    const response = page.waitForResponse(
      (r) => r.url() === host.url + '/editor' && r.request().postDataJSON().kind === kind,
    );
    await action();
    const data = await (await response).json();
    assert(!data.error, data.error);
    return data.state;
  }
  async function choose(label, value) {
    await inspector.getByRole('combobox', { name: label, exact: true }).click();
    await edit(() => inspector.locator('[role="option"][data-value="' + value + '"]').click());
    await expect(inspector.getByLabel('Reset ' + label, { exact: true })).toBeVisible();
  }
  const selectedColor = '#7042AF';
  const tokens = ['Button', 'Card', 'Dialog'];
  const design = (name) => name.toLowerCase() + '.design.' + (name === 'Dialog' ? 'modal' : 'root');
  const field = (name, property) => page.locator('[data-binding="' + design(name) + '.' + property + '"]');
  async function bind(name) {
    const fill = field(name, 'background.fill'),
      radius = field(name, 'shape.radius');
    const option = (row, value) => row.locator('[role="option"][data-value="' + value + '"]');
    await fill.getByRole('combobox').click();
    await edit(() => option(fill, 'accent').click(), 'binding');
    // Bind foreground separately. Changing background must not infer a text color.
    const text = field(name, 'foreground.color');
    await text.getByRole('combobox').click();
    await edit(() => option(text, 'paper').click(), 'binding');
    const reset = fill.getByRole('button', { name: 'Reset Fill' });
    await expect(reset).toBeVisible();
    await edit(() => reset.click(), 'binding');
    await expect(reset).toHaveCount(0);
    await fill.getByRole('combobox').click();
    await edit(() => option(fill, 'accent').click(), 'binding');
    await radius.getByRole('combobox').click();
    await option(radius, 'custom').click();
    await radius.getByLabel('Corner radius value', { exact: true }).fill('17');
    await edit(() => radius.getByRole('button', { name: 'Apply Corner radius' }).click(), 'binding');
    if (name === 'Card') {
      await fill.getByRole('button', { name: 'Edit shared token for Fill' }).click();
      await fill.getByLabel('Shared Fill value', { exact: true }).fill(selectedColor);
      await shot('shared');
      await edit(() => fill.getByRole('button', { name: 'Save shared token for Fill' }).click(), 'shared');
      await expect(fill).toContainText(selectedColor, { ignoreCase: true });
    }
    await expect(radius).toContainText('17 px');
    if (name === 'Button') {
      const state = page.getByRole('combobox', { name: 'Appearance state' });
      await state.click();
      await page.locator('.design-bindings [role="option"][data-value="hover"]').click();
      const hover = page.locator('[data-binding="button.design.hover.background.fill"]');
      await hover.getByRole('combobox').click();
      await option(hover, 'custom').click();
      await hover.getByLabel('Fill value', { exact: true }).fill('#B34722');
      await edit(() => hover.getByRole('button', { name: 'Apply Fill' }).click(), 'binding');
      await state.click();
      await page.locator('.design-bindings [role="option"][data-value="rest"]').click();
      await expect(fill.getByRole('button', { name: 'Reset Fill' })).toBeVisible();
    }
  }
  const samples = new Map();
  const typography = new Map();
  const source = (name) => {
    const fields = bindingFields(name);
    const colors = fields.filter((f) => f.valueType === 'color');
    // The starter's actual variant determines the visible consumer. These
    // are fixture expectations, independent of Designer's projection.
    const variant = {
      AlertNotice: screen ? '.alert-notice--info' : '.alert-notice--success',
      Skeleton: 'shape',
      Stat: '--up',
      Tabs: '--pills __tab--active',
    }[name];
    if (variant) return colors.find((f) => f.state === variant);
    const fill = colors.find((f) => f.cssProperty === 'background-color' && /^[a-zA-Z]+$/.test(f.state));
    return fill ?? colors[0] ?? fields[0];
  };
  async function sample(name, id, f = source(name), target = samples) {
    assert(f, name);
    const path = f.valueType === 'color' ? 'accent' : 'gap';
    const row = page.locator('[data-binding="' + f.slot + '"]');
    if (!(await row.count())) {
      await page.getByRole('combobox', { name: 'Appearance state' }).click();
      await page.locator('.design-bindings').getByRole('option', { name: f.stateLabel, exact: true }).click();
    }
    await row.getByRole('combobox').click();
    const state = await edit(
      () => row.locator('[role="option"][data-value="' + path + '"]').click(),
      'binding',
    );
    const binding = state.layers.find((l) => l.id === id).bindings[f.slot];
    assert.deepEqual(binding, referenceBinding(f.valueType, path), name);
    const dimension =
      binding.valueType === 'dimension' ? (screen ? state.appearance : state).layout[path] + 'px' : undefined;
    target.set(name, { ...f, binding, dimension });
  }
  const description = 'Plan the trail together';
  const layer = (name) =>
    page.locator((screen ? '[data-node="' : '.page-paper [data-layer="') + ids.get(name) + '"]');
  async function check(name, loc, list) {
    const overlay = overlays.includes(name);
    const target = overlay
      ? loc.getByText('Open ' + name, { exact: true })
      : loc.locator('xpath=descendant-or-self::*[@data-fsds-component="' + componentId(name) + '"]');
    await expect(target.first(), mode + ' ' + name).toBeVisible();
    const record = await target.first().evaluate((el) => ({
      component: el.closest('[data-fsds-component]')?.dataset.fsdsComponent,
      role: el.getAttribute('role') ?? el.localName,
      text: el.innerText?.slice(0, 70),
      width: el.getBoundingClientRect().width,
    }));
    if (overlay) assert.equal(record.component, 'button');
    list.push({ name, ...record });
  }
  try {
    await page.goto(host.url);
    if (screen) await pick('Switch theme').click();
    if (!screen) await pick('Add component').click();
    for (const name of names) {
      if (screen) await pick('Library').click();
      const row = page.locator('.catalog-row[data-contract="' + name + '"]');
      const response = page.waitForResponse(
        (r) => r.url() === host.url + '/editor' && r.request().postDataJSON().kind === 'insert',
      );
      await row.locator(screen ? '.library button' : '.palette-list button').click();
      const { state, error } = await (await response).json();
      assert(!error, name + ' ' + error);
      assert(state.dirty && state.selected);
      ids.set(name, state.selected);
      await check(name, layer(name), proof.inserted);
      if (tokens.includes(name)) await bind(name);
      else {
        // A native form control is inserted as a labeled Field. Select its child.
        const control = state.layers.find((l) => l.field === state.selected && l.ref === 'fsds.' + name);
        if (control) {
          await pick('Layers').click();
          await page.locator('[data-row="' + control.id + '"]').click();
        }
        await sample(name, control?.id ?? state.selected);
        if (!screen && name === 'Text') {
          // Trailbook supplies the body size. The instance must still be able to override it.
          const size = bindingFields(name).find((f) => f.state === '--md' && f.cssProperty === 'font-size');
          assert(size);
          await sample(name, state.selected, size, typography);
        }
        if (control) {
          await page.locator('[data-row="' + state.selected + '"]').click();
          await pick('Library').click();
        }
      }
      write(mode + '-samples.json', Object.fromEntries(samples));
      if (name === 'Card') {
        await choose('Density', 'inset');
        const toggle = inspector.getByRole('checkbox', { name: 'Interactive', exact: true });
        await expect(toggle).toBeChecked();
        await edit(() => toggle.locator('..').click());
        await expect(toggle).not.toBeChecked();
        await shot('properties');
        if (!screen) await pick('Layers').click();
        await page.locator('[data-part$="fsds.Card.description"]').click();
        const selected = page.locator('[data-part$="fsds.Card.description"]');
        await expect(selected).toHaveAttribute('aria-pressed', 'true');
        await selected.press('Tab');
        await page.keyboard.press('Shift+Tab');
        await expect(selected).toBeFocused();
        proof.selection = await selected.evaluate((el) => {
          const css = getComputedStyle(el);
          return {
            shadow: css.boxShadow,
            border: css.borderInlineStartWidth,
            radius: css.borderRadius,
            background: css.backgroundColor,
            focus: css.outline,
            focused: el.matches(':focus-visible'),
          };
        });
        await shot('slot-focus');
        assert.equal(proof.selection.shadow, 'none');
        assert.equal(proof.selection.border, '0px');
        assert(proof.selection.focused && proof.selection.focus.includes('solid'));
        assert.notEqual(proof.selection.background, 'rgba(0, 0, 0, 0)');
        const input = inspector.getByLabel('Content', { exact: true });
        await input.fill(description);
        await edit(() => input.press('Enter'));
        await expect(layer(name)).toContainText(description);
        await shot('slot');
        if (!screen) await pick('Library').click();
      }
      if (name === 'Tabs') await choose('Appearance', 'pills');
      if (name === 'Walkthrough') {
        for (const [label, text] of [
          ['Title', 'Trail orientation'],
          ['Description', 'Start at the trailhead.'],
          ['Next Label', 'Continue along the trail'],
          ['Progress Label', 'Trail guide'],
        ]) {
          const field = inspector.getByLabel(label, { exact: true });
          await field.fill(text);
          await edit(() => field.press('Enter'));
          await expect(field).toHaveValue(text);
        }
      }
      if (name === 'Image') {
        const alt = inspector.getByLabel('Alt', { exact: true });
        await expect(alt).not.toHaveValue('');
        await alt.fill('');
        await edit(() => alt.press('Enter'));
        await expect(inspector.getByLabel('Reset Alt', { exact: true })).toBeVisible();
      }
      if (name === 'Progress') {
        const value = inspector.getByLabel('Value', { exact: true });
        await value.fill('72');
        await edit(() => value.press('Enter'));
        await expect(value).toHaveValue('72');
      }
      if (name === 'Card' || name === 'Tabs') await shot(name);
    }
    assert.equal(new Set(ids.values()).size, entries.length);
    if (screen) await page.getByTitle('Review code and save', { exact: true }).click();
    else await pick('Review & save').click();
    await pick('Apply & save').click();
    await expect(
      page.getByText(screen ? 'Saved to project' : 'Saved to pages/' + file, { exact: true }),
    ).toBeVisible();
    await page.reload();
    for (const name of names) await check(name, layer(name), proof.reopened);
    await expect(layer('Card')).toContainText(description);
    let url;
    if (screen) {
      const result = spawnSync(process.execPath, [join(import.meta.dirname, 'check.mjs'), folder], {
        encoding: 'utf8',
      });
      write('consumer-check.json', { exit: result.status, stdout: result.stdout, stderr: result.stderr });
      assert.equal(result.status, 0, result.stdout + result.stderr);
      url = await compileFixture(folder, join(out, 'screen.html'));
    } else {
      const result = spawnSync(process.execPath, ['build.mjs'], {
        cwd: join(folder, 'vue'),
        encoding: 'utf8',
      });
      write('build.json', { exit: result.status, stdout: result.stdout, stderr: result.stderr });
      assert.equal(result.status, 0, result.stderr);
      copyFileSync(join(folder, 'app.json'), join(out, 'app.json'));
      copyFileSync(join(folder, 'pages', file), join(out, file));
      copyFileSync(join(folder, 'dist/Trailbook.html'), join(out, 'Trailbook.html'));
      url = pathToFileURL(join(out, 'Trailbook.html')).href;
    }
    await page.emulateMedia({ colorScheme: 'light' });
    await page.context().setOffline(true);
    await page.goto(url);
    if (!screen) await pick('Plan a hike').click();
    const children = page.locator('.trail-sheet > *');
    const offset = screen ? 0 : (await children.count()) - names.length;
    assert(offset >= 0);
    for (const [i, name] of names.entries())
      await check(name, screen ? layer(name) : children.nth(offset + i), proof.compiled);
    const compiled = (name) => (screen ? layer(name) : children.nth(offset + names.indexOf(name)));
    const measure = async (target, expected) => {
      await page.mouse.move(0, 0);
      await expect(target).toHaveCSS('background-color', expected);
      await expect(target).toHaveCSS('border-top-left-radius', '17px');
      return target.evaluate((el) => ({
        fill: getComputedStyle(el).backgroundColor,
        radius: getComputedStyle(el).borderTopLeftRadius,
        html: el.outerHTML.slice(0, 270),
      }));
    };
    proof.bindings = [];
    const observe = async (theme, expected) => {
      const record = { theme };
      proof.bindings.push(record);
      record.roster = await observeBindings(page, samples, compiled, expected);
      if (!screen) {
        [record.typography] = await observeBindings(page, typography, compiled, expected);
        write(mode + '-observations.json', proof.bindings);
        assert.equal(record.typography.consumer?.probe, '37px', JSON.stringify(record.typography));
      }
      write(mode + '-observations.json', proof.bindings);
      for (const name of ['Button', 'Card']) {
        record[name] = await measure(
          compiled(name)
            .locator('xpath=descendant-or-self::*[@data-fsds-component="' + componentId(name) + '"]')
            .first(),
          expected,
        );
      }
      const button = compiled('Button')
        .getByRole('button')
        .or(compiled('Button').and(page.getByRole('button')))
        .first();
      await button.hover();
      await expect(button).toHaveCSS('background-color', 'rgb(179, 71, 34)');
      record.hover = await button.evaluate((el) => getComputedStyle(el).backgroundColor);
      await page.mouse.move(0, 0);
      await expect(button).toHaveCSS('background-color', expected);
      await pick('Open Dialog').click();
      const dialog = page.locator(component('Dialog')).getByRole('dialog');
      record.Dialog = await measure(dialog, expected);
      await shot('bindings-' + theme);
      if (screen && theme === 'night') {
        await page.emulateMedia({ colorScheme: 'light' });
        await expect(dialog).toHaveCSS('background-color', 'rgb(112, 66, 175)');
        await page.emulateMedia({ colorScheme: 'dark' });
        record.liveDialog = await measure(dialog, expected);
      }
      await page.keyboard.press('Escape');
      await expect(dialog).not.toBeVisible();
    };
    await observe('day', 'rgb(112, 66, 175)');
    if (screen) await page.emulateMedia({ colorScheme: 'dark' });
    else await pick('Day / Night').click();
    await observe('night', screen ? 'rgb(145, 205, 180)' : 'rgb(181, 223, 174)');
    if (screen) await page.emulateMedia({ colorScheme: 'light' });
    else await pick('Day / Night').click();
    await observe('day', 'rgb(112, 66, 175)');
    for (const record of proof.bindings) {
      const failures = record.roster.filter((r) => !r.consumer);
      assert.deepEqual(
        failures.map((r) => r.name),
        [],
        mode + ' ' + record.theme + ' ' + JSON.stringify(failures.map((r) => r.name)),
      );
      assert.equal(record.roster.length + tokens.length, entries.length);
    }
    for (const name of overlays) {
      const panel = page.locator(component(name));
      await pick('Open ' + name).click();
      // Toast keeps the empty live region mounted after its status is dismissed.
      const surface =
        name === 'Toast'
          ? panel.getByRole('status')
          : name === 'Walkthrough'
            ? panel
            : panel.getByRole('dialog');
      await expect(surface).toBeVisible();
      const text = await surface.innerText();
      assert(text.trim(), name);
      proof.opened.push({ name, text });
      await shot(name);
      if (name === 'Walkthrough') {
        const previous = panel.locator('.walkthrough__prev');
        const next = panel.locator('.walkthrough__next');
        await expect(panel).toContainText('Trail orientation');
        await expect(panel).toContainText('Start at the trailhead.');
        await expect(panel).toContainText('Trail guide');
        await expect(previous).toBeDisabled();
        await expect(next).toHaveAccessibleName('Continue along the trail');
        await next.click();
        await expect(panel).toContainText('Browse your projects');
        await expect(previous).toBeEnabled();
        proof.nextStep = await panel.innerText();
        await previous.click();
        await expect(panel).toContainText('Trail orientation');
        await expect(previous).toBeDisabled();
      }
      if (name === 'Walkthrough') await panel.locator('.walkthrough__skip').click();
      else if (name === 'Toast') await panel.locator('button').last().click();
      else await page.keyboard.press('Escape');
      await expect(surface).not.toBeVisible();
    }
    const tabs = page.locator(component('Tabs'));
    // Carousel also renders Card for every slide. Scope to this exact inserted instance.
    const compiledLayer = (name) => (screen ? layer(name) : children.nth(offset + names.indexOf(name)));
    const card = compiledLayer('Card').locator(component('Card'));
    await expect(card).toHaveClass(/card--inset/);
    await expect(card).not.toHaveClass(/card--interactive/);
    await expect(card).toContainText(description);
    await expect(tabs).toHaveClass(/tabs--pills/);
    const progress = compiledLayer('Progress').locator(component('Progress'));
    await expect(progress).toHaveAttribute('aria-valuenow', '72');
    const image = compiledLayer('Image').locator('img');
    await expect(image).toHaveAttribute('alt', '');
    proof.edited = {
      alt: await image.getAttribute('alt'),
      card: await card.getAttribute('class'),
      copy: await card.innerText(),
      tabs: await tabs.getAttribute('class'),
      value: await progress.getAttribute('aria-valuenow'),
    };
    await tabs.getByRole('tab').nth(1).click();
    await expect(tabs.getByRole('tab').nth(1)).toHaveAttribute('aria-selected', 'true');
    proof.secondTab = await tabs.getByRole('tabpanel').innerText();
    assert(proof.secondTab.trim());
    console.log(
      mode,
      proof.inserted.length,
      proof.reopened.length,
      proof.compiled.length,
      proof.opened.length,
    );
  } catch (error) {
    await shot('failure');
    throw error;
  } finally {
    await page.close();
    host.close();
  }
}
try {
  for (const screen of [false, true]) {
    try {
      await scenario(screen);
    } catch (err) {
      report.errors.push(err.stack);
      console.error(err);
    }
  }
  assert.deepEqual(report.requests, []);
  assert.deepEqual(report.errors, []);
} finally {
  write('insertion.json', report);
  await browser.close();
}
