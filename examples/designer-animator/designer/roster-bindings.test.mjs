import assert from 'node:assert/strict';
import { test } from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve } from 'node:path';
import { listComponentContracts } from '../../../packages/ds-codegen/src/contracts-fs.ts';
import { designFields, starters } from '../../declarative-app/starters.mjs';
import {
  bindingFields,
  bindingStyle,
  changeBinding,
  literalBinding,
  referenceBinding,
} from '../../declarative-app/bindings.mjs';

test('an unfamiliar contract needs a typed binding and a Vue property read', () => {
  const name = 'TestSurface';
  const styles = {
    root: {
      color: {
        literal: 'red',
        design: { slot: 'test-surface.design.root.ink', property: 'foreground.color' },
      },
      padding: {
        literal: '8px',
        design: { slot: 'test-surface.design.root.space', property: 'spacing.padding' },
      },
      'font-weight': {
        literal: '400',
        design: { slot: 'test-surface.design.root.weight', property: 'typography.weight' },
      },
    },
  };
  const css =
    '.surface { --fsds-test-surface-design-root-ink: red; padding: var(--fsds-test-surface-design-root-space); font-weight: var(--fsds-test-surface-design-root-weight) }';
  assert.deepEqual(
    designFields({ name, styles }, css).map((f) => f.slot),
    ['test-surface.design.root.space'],
  );
  assert.deepEqual(designFields({ name, styles }, ''), []);
  assert.throws(
    () => designFields({ name, styles: { root: { color: styles.root.padding } } }, css),
    /does not bind/,
  );
});

test('all consumed color and dimension slots round-trip independently by contract identity', () => {
  const root = resolve(import.meta.dirname, '../../../packages/ds-contracts');
  const { require: load } = createRequire(resolve(root, '../ds-tokens/package.json'))('tsx/cjs/api');
  const { DESIGN_PROPERTIES } = load(
    '../../../packages/ds-codegen/src/design-properties.ts',
    import.meta.url,
  );
  const names = listComponentContracts(root).map((entry) => entry.name);
  assert.deepEqual(Object.keys(starters).sort(), names.sort());
  const tally = { color: 0, dimension: 0 };
  for (const name of names) {
    const fields = bindingFields(name);
    assert(fields.length, name);
    const styles = JSON.parse(readFileSync(resolve(root, 'components', name, name + '.styles.json'), 'utf8'));
    const css = readFileSync(resolve(root, '../ds-vue/src/components', name, name + '.css'), 'utf8');
    const expected = Object.values(styles)
      .flatMap((block) => Object.entries(block))
      .filter(
        ([key, entry]) => entry.design && ['color', 'dimension'].includes(DESIGN_PROPERTIES[key].valueType),
      )
      .map(([, entry]) => entry.design.slot)
      .sort();
    assert.deepEqual(fields.map((f) => f.slot).sort(), expected, name);
    assert.equal(new Set(fields.map((f) => f.cssVar)).size, fields.length, name);
    assert.equal(new Set(fields.map((f) => f.stateLabel + ' / ' + f.label)).size, fields.length, name);
    const palette = { accent: '#02468a' },
      layout = { gap: 13 };
    for (const f of fields) {
      assert(!/condition [0-9a-f]{12}/i.test(f.stateLabel), f.stateLabel);
      assert(css.includes('var(' + f.cssVar + ','), f.slot);
      const isColor = f.valueType === 'color';
      const binding = referenceBinding(f.valueType, isColor ? 'accent' : 'gap');
      const next = changeBinding(name, undefined, { slot: f.slot, binding });
      const applied = bindingStyle(name, JSON.parse(JSON.stringify(next)), palette, layout);
      assert.deepEqual(applied, { [f.cssVar]: isColor ? palette.accent : '13px' }, f.slot);
      const bad = isColor ? literalBinding('dimension', 15) : literalBinding('color', '#112233');
      assert.throws(() => changeBinding(name, next, { slot: f.slot, binding: bad }), /Unsupported/, f.slot);
      assert.equal(changeBinding(name, next, { slot: f.slot, reset: true }), undefined, f.slot);
      tally[f.valueType]++;
    }
  }
  console.log({ contracts: names.length, ...tally });
});
