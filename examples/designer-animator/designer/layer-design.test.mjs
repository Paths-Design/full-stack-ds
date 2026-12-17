import test from 'node:test';
import assert from 'node:assert/strict';
import { validateDesign, changeDesign, layerAttributes } from '../../declarative-app/layer-design.mjs';
test('layer values round trip without introducing component style overrides', () => {
  const design = {
    name: 'Introduction',
    locked: true,
    opacity: 0.4,
    as: 'article',
    layout: 'free',
    width: 'fixed',
    widthValue: 600,
    height: 'fixed',
    heightValue: 400,
    gap: 12,
    padding: 20,
    radius: 16,
    align: 'center',
  };
  validateDesign('fsds.Stack', JSON.parse(JSON.stringify(design)));
  assert.deepEqual(layerAttributes('fsds.Stack', design), {
    as: 'article',
    style: {
      opacity: 0.4,
      width: '600px',
      height: '400px',
      position: 'relative',
      display: 'block',
      minHeight: '0px',
      gap: '12px',
      padding: '20px',
      borderRadius: '16px',
      alignItems: 'center',
    },
  });
  assert.deepEqual(layerAttributes('fsds.Button', { locked: true, name: 'Next' }), {});
  assert.deepEqual(
    layerAttributes('fsds.Text', { as: 'h2', position: 'absolute', x: -30, y: 42, hidden: true }),
    { as: 'h2', style: { position: 'absolute', left: '-30px', top: '42px', display: 'none' } },
  );
  assert.deepEqual(layerAttributes('fsds.Text', undefined, true), {
    style: { position: 'absolute', left: '0px', top: '0px' },
  });
  assert.deepEqual(layerAttributes('fsds.Text', { position: 'flow' }, true), {});
  assert.deepEqual(layerAttributes('fsds.Stack', undefined), {});
});
test('setting, clearing and resetting retain unrelated values', () => {
  const before = { locked: true, opacity: 0.5 };
  const next = changeDesign('fsds.Button', before, { key: 'locked', value: false });
  assert.deepEqual(next, { locked: false, opacity: 0.5 });
  assert.deepEqual(before, { locked: true, opacity: 0.5 });
  assert.deepEqual(changeDesign('fsds.Button', next, { key: 'locked', reset: true }), { opacity: 0.5 });
  assert.equal(changeDesign('fsds.Text', { opacity: 0.5 }, { key: 'opacity', reset: true }), undefined);
});
test('invalid and executable values fail before reaching rendered attributes', () => {
  for (const ref of ['fsds.Button', 'fsds.Stack', 'fsds.Text', 'app.Panorama']) {
    for (const d of [
      {},
      [],
      null,
      { style: 'color:red' },
      { onclick: 'alert(1)' },
      { opacity: NaN },
      { opacity: Infinity },
      { opacity: -1 },
      { opacity: 2 },
      { width: 'url(bad)' },
      { widthValue: 8193 },
      { heightValue: 0 },
      { hidden: 'true' },
      { locked: 1 },
      { name: ' ' },
      { x: '3px' },
      { x: 32769 },
      { y: -32769 },
      { y: 0.5 },
      JSON.parse('{"__proto__":{}}'),
    ])
      assert.throws(() => validateDesign(ref, d), /Unsupported/, JSON.stringify(d));
  }
  for (const d of [
    { as: 'script' },
    { as: 'a' },
    { as: 'input' },
    { padding: -1 },
    { gap: 'auto' },
    { layout: 'grid' },
    { radius: 2049 },
    { align: 'bogus' },
  ])
    assert.throws(() => validateDesign('fsds.Stack', d), /Unsupported/);
  for (const d of [{ as: 'div' }, { gap: 1 }, { radius: 4 }, { padding: 3 }, { layout: 'free' }])
    assert.throws(() => validateDesign('fsds.Button', d), /Unsupported/);
  for (const op of [
    { key: 'style', reset: true },
    { key: 'as', reset: true },
    { key: 'name', value: 'x', reset: true },
    { key: 'locked', reset: false },
    { key: 'opacity' },
    { key: 'opacity', value: undefined },
  ])
    assert.throws(() => changeDesign('fsds.Button', undefined, op), /Unsupported/);
});
