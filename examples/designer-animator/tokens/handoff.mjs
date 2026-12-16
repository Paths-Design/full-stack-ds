import assert from 'node:assert/strict';
import { join } from 'node:path';
import { read } from '../schema.mjs';
import { TokenDocument } from './index.mjs';

const folder = process.env.DESIGNER_HANDOFF;
if (!folder) throw Error('Set DESIGNER_HANDOFF to the retained handoff folder');
const source = read(join(folder, 'examples/tokens.tokens.json'));
const expectations = read(join(folder, 'examples/token-expectations.json'));
const designer = new TokenDocument(source);
const animator = new TokenDocument(designer.exportSource());
const returned = new TokenDocument(animator.exportSource());
assert.deepEqual(returned.exportSource(), source);
const before = returned.resolve();
assert.deepEqual(
  [...new Set([...before.values()].map((x) => x.type))].sort(),
  expectations.coverage_types.toSorted(),
);
for (const [path, v] of Object.entries(expectations.resolved_samples))
  assert.deepEqual(before.get(path)?.value, v, path);
const { new_value: color, expected_alias_paths: aliases, unchanged_duration: duration } = expectations.edit;
returned.replaceValue('palette.accent', color);
const after = returned.resolve();
for (const path of aliases) assert.deepEqual(after.get(path).value, color, path);
for (const path of ['stroke.border', 'effects.shadow']) assert.deepEqual(after.get(path).value.color, color);
assert.deepEqual(after.get('effects.gradient').value[1].color, color);
assert.equal(after.get('scalar.accentRed').value, 0.72);
assert.deepEqual(after.get('motion.duration').value, duration);
const expected = structuredClone(source);
expected.palette.accent.$value = color;
assert.deepEqual(returned.exportSource(), expected);
console.log(
  'Source round trip and palette edit',
  before.get('scalar.accentRed'),
  after.get('scalar.accentRed'),
  duration,
);

for (const c of expectations.negative_cases) {
  const bad = structuredClone(source);
  if (c.name === 'import name collision') {
    const stage = returned.stageImport(bad);
    assert.ok(stage.collisions.includes('palette.accent'));
    assert.throws(() => returned.applyImport(stage), /explicit decision/);
    assert.deepEqual(returned.exportSource(), expected);
    returned.applyImport(stage, 'replace');
    assert.deepEqual(returned.exportSource(), source);
    console.log(c.name, 'reviewed and replaced');
    continue;
  }
  const path = (c.replace_path ?? c.rename_path).slice(1).split('/');
  const key = path.pop();
  const target = path.reduce((o, k) => o[k], bad);
  assert.ok(Object.hasOwn(target, key));
  if (c.rename_path) {
    target[c.new_name] = target[key];
    delete target[key];
  } else target[key] = c.value;
  assert.notDeepEqual(bad, source);
  const revision = designer.revision;
  assert.throws(
    () => designer.stageImport(bad),
    (error) => {
      console.log(c.name, error.message);
      return error.message.includes(path[0]) || (c.name === 'alias cycle' && error.message.includes('cycle'));
    },
  );
  assert.deepEqual(designer.exportSource(), source);
  assert.equal(designer.revision, revision);
}
