import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readAuthority, deriveInventory, assertCompleteInventory, summarize } from './obligations.mjs';

function fixture() {
  return { targets: ['react', 'lit'], contracts: [{ path: 'Example.contract.json', contract: {
    name: 'Example', layer: 'compound', anatomy: { parts: ['root'], dom: { tag: 'input', part: 'root', bindings: { value: 'channel:value.value' } } },
    props: { designed: { members: [{ name: 'name', type: 'string' }, { name: 'value', type: 'string' }, { name: 'onChange', propType: { kind: 'callback' } }] } },
    channels: { value: { value: 'value', onChange: 'onChange' } }, slots: { label: { required: true } },
    states: { dimensions: { validation: { values: ['valid', 'invalid'], initial: 'valid' } } },
    form: { participates: true, name: { prop: 'name' }, serialization: { valueSource: 'channel:value', valueType: 'string' } },
    a11y: { role: 'textbox' }, rtl: { mirror: true }, messages: { label: { prop: 'name' } },
  } }] };
}

test('derives all declaration classes and leaves their runtime status unverified', () => {
  const inventory = deriveInventory(fixture());
  assert.equal(inventory.diagnostics.length, 0);
  assert.equal(summarize(inventory).componentTargetPairs, 2);
  for (const kind of ['component', 'prop', 'callback', 'channel', 'slot', 'state', 'behavior', 'form', 'a11y', 'i18n']) assert.ok(inventory.obligations.some(o => o.kind === kind), kind);
  assert.ok(inventory.obligations.every(o => o.source.path === 'Example.contract.json' && o.verification === 'unverified'));
  assert.equal(summarize(inventory).verifiedObligations, 0);
});

test('prop identity is stable when declaration order changes, while source pointer changes', () => {
  const authority = fixture(), before = deriveInventory(authority);
  authority.contracts[0].contract.props.designed.members.reverse();
  const after = deriveInventory(authority);
  const prop = i => i.obligations.find(o => o.id === 'react:Example:prop:name');
  assert.equal(prop(before).id, prop(after).id);
  assert.equal(prop(before).declarationSha256, prop(after).declarationSha256);
  assert.notEqual(prop(before).source.pointer, prop(after).source.pointer);
});

test('derivation is deterministic across component and target order', () => {
  const authority = fixture();
  assert.deepEqual(deriveInventory(authority), deriveInventory({ ...authority, targets: [...authority.targets].reverse() }));
});

for (const kind of ['component', 'target', 'prop']) test('rejects duplicate ' + kind, () => {
  const authority = fixture();
  if (kind === 'component') authority.contracts.push(structuredClone(authority.contracts[0]));
  if (kind === 'target') authority.targets.push('react');
  if (kind === 'prop') authority.contracts[0].contract.props.designed.members.push({ name: 'name', type: 'string' });
  assert.throws(() => deriveInventory(authority), /duplicate/);
});

for (const kind of ['component', 'target', 'obligation', 'orphan', 'changed', 'diagnostics', 'sources']) test('detects incomplete or altered inventory ' + kind, () => {
  const authority = fixture(), inventory = deriveInventory(authority);
  if (kind === 'component') inventory.components.pop();
  if (kind === 'target') inventory.targets.pop();
  if (kind === 'obligation') inventory.obligations.pop();
  if (kind === 'orphan') inventory.obligations.push({ ...inventory.obligations[0], id: 'orphan' });
  if (kind === 'changed') inventory.obligations[0].declarationSha256 = '0'.repeat(64);
  if (kind === 'diagnostics') inventory.diagnostics.push({ pointer: '/fake' });
  if (kind === 'sources') inventory.sources.push({ path: 'fake', sha256: '0'.repeat(64) });
  assert.throws(() => assertCompleteInventory(inventory, authority), /omitted|orphan|changed/);
});

for (const [label, mutate, pointer] of [
  ['dangling form prop', c => { c.form.name.prop = 'missing'; }, '/form/name/prop'],
  ['dangling serialized prop', c => { c.form.serialization.valueSource = 'prop:missing'; }, '/form/serialization/valueSource'],
  ['dangling serialized channel', c => { c.form.serialization.valueSource = 'channel:missing'; }, '/form/serialization/valueSource'],
  ['dangling callback', c => { c.channels.value.onChange = 'missing'; }, '/channels/value/onChange'],
  ['dangling DOM binding', c => { c.anatomy.dom.bindings.value = 'prop:missing'; }, '/anatomy/dom/bindings/value'],
  ['orphan anatomy part', c => { c.anatomy.dom.part = 'missing'; }, '/anatomy/dom/part'],
  ['contradictory participation', c => { c.form.participates = false; }, '/form'],
  ['missing submission source', c => { delete c.form.serialization; }, '/form'],
  ['unknown initial state', c => { c.states.dimensions.validation.initial = 'missing'; }, '/states/dimensions/validation/initial'],
  ['duplicate state', c => { c.states.dimensions.validation.values.push('valid'); }, '/states/dimensions/validation/values/2'],
]) test('records ' + label, () => {
  const authority = fixture(); mutate(authority.contracts[0].contract);
  const { diagnostics } = deriveInventory(authority);
  assert.ok(diagnostics.some(d => d.pointer === pointer), JSON.stringify(diagnostics));
});

test('real authoritative corpus is fully represented in every admitted web target', async () => {
  const authority = await readAuthority(resolve('.'));
  const inventory = deriveInventory(authority);
  assert.ok(authority.sources.some(s => s.path.endsWith('contracts-fs.ts')));
  assert.ok(authority.sources.some(s => s.path === 'fsds.targets.json'));
  assert.equal(inventory.components.length, authority.contracts.length);
  assert.equal(inventory.obligations.filter(o => o.kind === 'component').length, authority.contracts.length * authority.targets.length);
  assertCompleteInventory(inventory, authority);
  assert.deepEqual(new Set(inventory.targets), new Set(['react', 'vue', 'svelte', 'angular', 'lit']));
  assert.ok(inventory.obligations.some(o => o.id === 'react:Progress:prop:formatValue'));
  assert.ok(inventory.obligations.some(o => o.id === 'lit:OTP:callback:onComplete'));
});
