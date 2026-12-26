import test from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { readAuthority, deriveInventory, assertCompleteInventory, summarize } from './obligations.mjs';

function fixture() {
  return { targets: ['react', 'lit'], contracts: [{ path: 'Example.contract.json', contract: {
    name: 'Example', layer: 'compound', anatomy: { parts: ['root'], dom: { tag: 'input', part: 'root', bindings: { value: 'channel:value.value' } } },
    props: { designed: { members: [{ name: 'name', type: 'string' }, { name: 'value', type: 'string' }, { name: 'onChange', propType: { kind: 'callback', params: [{ name: 'value', type: {kind: 'string'} }], returns: {kind: 'void'} } }] } },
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
  const expected = {
    target: 'target react',
    component: 'component Example',
    prop: 'obligation lit:Example:prop:name',
  };
  assert.throws(() => deriveInventory(authority), error => {
    assert.ok(error.message.includes('duplicate ' + expected[kind]), error.message);
    if (kind === 'prop') {
      assert.match(error.message, /Example\.contract\.json#\/props\/designed\/members\/0/);
      assert.match(error.message, /Example\.contract\.json#\/props\/designed\/members\/3/);
    }
    return true;
  });
});

test('malformed duplicates still identify the receipt row and the original declaration', () => {
  const authority = fixture(), inventory = deriveInventory(authority);
  const first = inventory.obligations[0];
  const index = inventory.obligations.length;
  inventory.obligations.push({id: first.id});
  assert.throws(() => assertCompleteInventory(inventory, authority), error => {
    assert.ok(error.message.includes('duplicate obligation ' + first.id));
    assert.ok(error.message.includes('/obligations/0 (Example.contract.json#'));
    assert.ok(error.message.includes('/obligations/' + index + ' (missing source)'));
    return true;
  });
  for (const row of [null, {}, {id: ''}]) {
    inventory.obligations[index] = row;
    assert.throws(() => assertCompleteInventory(inventory, authority),
      error => error.message.includes('omitted obligation ID at /obligations/' + index));
  }
});

test('refused receipts locate a duplicate or missing obligation at its declaration', () => {
  const authority = fixture();
  for (const kind of ['omitted', 'duplicate']) {
    const inventory = deriveInventory(authority);
    const prop = inventory.obligations.find(o => o.id === 'lit:Example:prop:name');
    if (kind === 'omitted') inventory.obligations.splice(inventory.obligations.indexOf(prop), 1);
    else inventory.obligations.push(structuredClone(prop));
    assert.throws(() => assertCompleteInventory(inventory, authority), error => {
      assert.ok(error.message.includes(kind + ' obligation lit:Example:prop:name'), error.message);
      assert.match(error.message, /Example\.contract\.json#\/props\/designed\/members\/0/);
      return true;
    });
  }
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

for (const section of ['pagedSet', 'fieldAssociation', 'morphology', 'textOverflow', 'keyframes']) test('inventories semantic section ' + section, () => {
  const authority = fixture(); authority.contracts[0].contract[section] = { witness: 'must survive' };
  const inventory = deriveInventory(authority);
  assert.ok(inventory.obligations.some(o => o.source.pointer === '/' + section + '/witness'));
});
for (const [name, mutate, pointer] of [
  ['boolean value in string channel', c => { c.channels.value.valueType = 'string'; c.props.designed.members[1].type = 'boolean'; }, '/channels/value/value'],
  ['number callback in string channel', c => { c.channels.value.valueType = 'string'; c.props.designed.members[2].propType = { kind: 'callback', params: [{ name: 'next', type: { kind: 'number' } }], returns: { kind: 'void' } }; }, '/channels/value/onChange'],
  ['undeclared structural reference', c => { c.props.designed.members[1].propType = { kind: 'ref', to: 'MissingType' }; }, '/props/designed/members/1/propType/to'],
  ['missing content prop', c => { c.anatomy.dom.content = 'prop:missing'; }, '/anatomy/dom/content'],
  ['unclassified semantic section', c => { c.newSemanticFeature = { required: true }; }, '/newSemanticFeature'],
]) test('detects peer regression ' + name, () => {
  const authority = fixture(); mutate(authority.contracts[0].contract);
  assert.ok(deriveInventory(authority).diagnostics.some(d => d.pointer === pointer), pointer);
});

test('resolves named union aliases, nullable values and callback signatures', () => {
  const authority = fixture(), c = authority.contracts[0].contract;
  c.types = { NullableText: { kind: 'union', of: [{ kind: 'string' }, { kind: 'literal', value: null }] } };
  c.props.designed.members[1].propType = { kind: 'ref', to: 'NullableText' };
  c.props.designed.members[2].propType = { kind: 'callback', params: [{ name: 'next', type: { kind: 'ref', to: 'NullableText' } }] };
  c.channels.value.valueType = 'string | null';
  assert.deepEqual(deriveInventory(authority).diagnostics, []);
});

test('checks nested content bindings and nested type references while preserving literal attributes', () => {
  const authority = fixture(), c = authority.contracts[0].contract;
  c.anatomy.dom.attrs = { title: 'prop:literal-text' };
  c.anatomy.dom.content = { transform: 'highlight', source: 'prop:missing' };
  c.props.designed.members[1].propType = { kind: 'array', items: { kind: 'ref', to: 'MissingItem' } };
  const issues = deriveInventory(authority).diagnostics;
  assert.ok(issues.some(d => d.pointer === '/anatomy/dom/content/source'));
  assert.ok(issues.some(d => d.pointer === '/props/designed/members/1/propType/items/to'));
  assert.ok(!issues.some(d => d.pointer.includes('/attrs/')));
});

test('detects incompatible array channel elements', () => {
  const authority = fixture(), c = authority.contracts[0].contract;
  c.props.designed.members[1].propType = { kind: 'array', items: { kind: 'number' } };
  c.channels.value.valueType = 'string[]';
  assert.ok(deriveInventory(authority).diagnostics.some(d => d.pointer === '/channels/value/value'));
});

test('records empty semantic sections instead of silently losing their source coordinate', () => {
  const authority = fixture(); authority.contracts[0].contract.keyframes = [];
  assert.ok(deriveInventory(authority).obligations.some(o => o.source.pointer === '/keyframes'));
});

for (const field of ['lengthProp', 'modeProp', 'completionProp']) test('rejects dangling segmented policy ' + field, () => {
  const authority = fixture(), c = authority.contracts[0].contract;
  c.compositeControl = { channel: 'value', segmentPolicy: { lengthProp: 'value', modeProp: 'value', completionProp: 'onChange', [field]: 'missing' } };
  assert.ok(deriveInventory(authority).diagnostics.some(d => d.pointer === '/compositeControl/segmentPolicy/' + field && /undeclared prop/.test(d.message)));
});

test('checks segmented policy count and completion types and inventories the policy references', () => {
  const authority = fixture(), c = authority.contracts[0].contract;
  c.compositeControl = { channel: 'value', segmentPolicy: { lengthProp: 'value', modeProp: 'value', completionProp: 'onChange' } };
  c.props.designed.members[2].propType = { kind: 'callback', params: [{ name: 'next', type: { kind: 'number' } }] };
  const inventory = deriveInventory(authority);
  assert.ok(inventory.diagnostics.some(d => d.pointer === '/compositeControl/segmentPolicy/lengthProp'));
  assert.ok(inventory.diagnostics.some(d => d.pointer === '/compositeControl/segmentPolicy/completionProp'));
  for (const field of ['lengthProp', 'modeProp', 'completionProp']) assert.ok(inventory.obligations.some(o => o.source.pointer === '/compositeControl/segmentPolicy/' + field));
});

test('checks legacy callback parameter types', () => {
  const authority = fixture(), c = authority.contracts[0].contract;
  c.props.designed.members[2] = { name: 'onChange', type: '(next: number) => void' };
  c.channels.value.valueType = 'string';
  assert.ok(deriveInventory(authority).diagnostics.some(d => d.pointer === '/channels/value/onChange'));
});

for (const [name, mutate, pointer] of [
  ['unresolvable declared channel domain', c => { c.channels.value.valueType = 'MissingType'; }, '/channels/value/valueType'],
  ['unchecked public channel value', c => { c.props.designed.members[1] = { name: 'value', type: 'any' }; }, '/channels/value/value'],
  ['non-callable change prop', c => { c.props.designed.members[2] = { name: 'onChange', type: 'boolean' }; }, '/channels/value/onChange'],
  ['change callback with no payload', c => { c.props.designed.members[2] = { name: 'onChange', propType: {kind: 'callback', params: [], returns: {kind: 'void'}} }; }, '/channels/value/onChange'],
  ['unresolved legacy payload type', c => { c.props.designed.members[2] = { name: 'onChange', type: '(next: MissingType) => void' }; }, '/channels/value/onChange'],
  ['completion alias to change', c => { c.compositeControl = { channel: 'value', segmentPolicy: { lengthProp: 'value', modeProp: 'value', completionProp: 'onChange' } }; }, '/compositeControl/segmentPolicy/completionProp'],
]) test('rejects ' + name + ' at its authority pointer', () => {
  const authority = fixture(), c = authority.contracts[0].contract;
  c.channels.value.valueType = 'string';
  mutate(c);
  const problems = deriveInventory(authority).diagnostics;
  assert.ok(problems.some(problem => problem.pointer === pointer), JSON.stringify(problems));
});

for (const field of ['value', 'defaultValue']) {
  test('a widened ' + field + ' cannot supply a narrower channel', () => {
    const authority = fixture(), c = authority.contracts[0].contract;
    const channel = c.channels.value;
    channel.valueType = 'string';
    if (field === 'defaultValue') {
      channel.defaultValue = 'initial';
      c.props.designed.members.push({ name: 'initial', type: 'string | number' });
    } else {
      c.props.designed.members[1].type = 'string | number';
    }
    const issues = deriveInventory(authority).diagnostics;
    assert.ok(issues.some(d => d.pointer === '/channels/value/' + field), JSON.stringify(issues));
  });
}

test('a change handler accepting additional inputs can handle every channel payload', () => {
  const authority = fixture(), c = authority.contracts[0].contract;
  c.channels.value.valueType = 'string';
  c.props.designed.members[2] = { name: 'onChange', type: '(next: string | number) => void' };
  assert.deepEqual(deriveInventory(authority).diagnostics, []);
});

for (const [name, path] of [
  ['Status', ['children', 0, 'bindings', 'name', 'source']],
  ['Image', ['cssVariableBindings', '--fsds-image-prop-aspect-ratio', 'source']],
  ['Image', ['cssVariableBindings', '--fsds-image-prop-object-fit']],
]) test('finds a dangling ' + name + ' binding in ' + path.join('/'), async () => {
  const { contracts } = await readAuthority(resolve('.'));
  const record = contracts.find(row => row.contract.name === name);
  const node = path.slice(0, -1).reduce((child, key) => child[key], record.contract.anatomy.dom);
  assert.match(node[path.at(-1)], /^prop:/);
  node[path.at(-1)] = 'prop:missing';
  const issues = deriveInventory({ contracts: [record], targets: ['react'] }).diagnostics;
  const pointer = '/anatomy/dom/' + path.join('/');
  assert.ok(issues.some(d => d.pointer === pointer && d.message === 'undeclared prop missing'), JSON.stringify(issues));
});

test('mapped literal output and fallback are not source references', () => {
  const authority = fixture(), c = authority.contracts[0].contract;
  c.anatomy.dom.bindings.title = { kind: 'map', source: 'prop:name', values: { example: 'prop:literal' }, fallback: 'prop:literal' };
  assert.deepEqual(deriveInventory(authority).diagnostics, []);
});
