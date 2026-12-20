import test from 'node:test';
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { deriveInventory, assertCompleteInventory, TARGETS, readAuthority } from './index.mjs';
import { mkdtempSync, mkdirSync, readFileSync, writeFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const fixture = () => ({
  registry: { targets: TARGETS.map(id => ({ id, ...(id === 'jetpack-compose' ? { components: ['Input'] } : {}) })) },
  contracts: [
    { path: 'Input.contract.json', contract: { name: 'Input', props: { designed: { members: [{ name: 'value' }, { name: 'onChange', propType: { kind: 'callback' } }] }, passthrough: { extends: 'input' } }, channels: { value: { value: 'value', onChange: 'onChange' } }, futureExtension: { '/~': false }, empty: [] }, sidecars: [{ path: 'Input.tokens.json', kind: 'tokens', declaration: { color: { resolvesTo: 'semantic.color' } } }] },
    { path: 'Icon.contract.json', contract: { name: 'Icon', a11y: { decorative: true } } },
  ], sources: [{ path: 'fsds.targets.json', sha256: 'fixture' }], derivationSha256: 'fixture',
});
test('every component projection is explicit and sidecars/unfamiliar/empty declarations retain coordinates', () => {
  const a = fixture(), inventory = deriveInventory(a);
  assert.equal(inventory.projections.length, 12);
  assert.equal(inventory.publicApi.find(p => p.name === 'onChange').kind, 'callback');
  assert.deepEqual(inventory.targets.find(t => t.id === 'jetpack-compose').omitted, ['Icon']);
  assert.equal(inventory.projections.find(p => p.target === 'jetpack-compose' && p.component === 'Icon').admission, 'omitted');
  assert.ok(inventory.projections.every(p => p.verification === 'unverified'));
  assert.equal(inventory.declarations.find(d => d.source.pointer === '/futureExtension/~1~0').declaration, false);
  assert.deepEqual(inventory.declarations.find(d => d.source.pointer === '/empty').declaration, []);
  assert.equal(inventory.declarations.find(d => d.source.path === 'Input.tokens.json').source.pointer, '/color/resolvesTo');
  assert.equal(assertCompleteInventory(inventory, a), true);
});
for (const [name, mutate] of Object.entries({
  missing: i => i.declarations.pop(),
  duplicate: i => i.declarations.push(i.declarations[0]),
  substituted: i => { i.declarations[0].declaration = 'invented'; },
  stale: i => { i.sources[0].sha256 = 'stale'; },
  omittedTarget: i => i.targets.pop(),
  falseAdmission: i => { i.projections[0].admission = 'omitted'; },
  fabricatedPass: i => { i.projections[0].verification = 'pass'; },
  missingDiagnostics: i => { i.diagnostics = []; },
})) test(`reject ${name} inventory`, () => {
  const a = fixture();
  a.contracts[0].contract.channels.value.onChange = 'missingCallback';
  const i = deriveInventory(a);
  mutate(i);
  assert.throws(() => assertCompleteInventory(i, a), /differs from current authority/);
});
for (const [name, mutate, expected] of [
  ['missing target', a => a.registry.targets.pop(), /missing native target/],
  ['duplicate target', a => a.registry.targets.push(a.registry.targets[0]), /duplicate registered target/],
  ['unknown component', a => a.registry.targets[0].components = ['Unknown'], /unknown allowlisted component/],
  ['duplicate allowlist', a => a.registry.targets[0].components = ['Icon', 'Icon'], /duplicate allowlist/],
  ['duplicate component', a => a.contracts.push(a.contracts[0]), /duplicate component/],
  ['empty corpus', a => a.contracts = [], /empty contract corpus/],
]) test(`reject authority ${name}`, () => {
  const a = fixture(); mutate(a); assert.throws(() => deriveInventory(a), expected);
});
test('diagnostics bind dangling channel and form references to exact source pointers', () => {
  const a = fixture(), c = a.contracts[0].contract;
  c.channels.value.onChange = 'absent';
  c.form = { name: { prop: 'name' }, serialization: { valueSource: 'channel:absent' } };
  c.props.designed.members.push({ name: 'value' });
  const diagnostics = deriveInventory(a).diagnostics;
  assert.deepEqual(diagnostics.map(d => d.source.pointer), ['/props/designed/members/2', '/channels/value/onChange', '/form/name/prop', '/form/serialization/valueSource']);
  assert.ok(diagnostics.every(d => d.component === 'Input' && d.source.path === 'Input.contract.json'));
});
test('current authority changes invalidate an unchanged inventory', () => {
  const a = fixture(), i = deriveInventory(a);
  a.contracts[0].contract.futureExtension['/~'] = true;
  assert.throws(() => assertCompleteInventory(i, a), /differs from current authority/);
});
test('authoritative filesystem loader discovers only owned layout and fingerprints sources', async () => {
  const repo = mkdtempSync(join(tmpdir(), 'native-inventory-'));
  try {
    mkdirSync(join(repo, 'packages/ds-codegen/src'), { recursive: true });
    writeFileSync(join(repo, 'packages/ds-codegen/src/contracts-fs.ts'), 'export function listComponentContracts(root: string) { return [{name:"Input",absPath:root+"/components/Input/Input.contract.json"}]; }');
    mkdirSync(join(repo, 'packages/ds-contracts/components/Input'), { recursive: true });
    writeFileSync(join(repo, 'packages/ds-contracts/components/Input/Input.contract.json'), JSON.stringify({name:'Input'}));
    writeFileSync(join(repo, 'packages/ds-contracts/components/Input/Input.tokens.json'), '{"color":false}');
    writeFileSync(join(repo, 'fsds.targets.json'), JSON.stringify({ targets: TARGETS.map(id => ({id})) }));
    const authority = await readAuthority(repo);
    assert.equal(authority.contracts.length, 1);
    assert.equal(authority.contracts[0].sidecars.length, 1);
    assert.equal(authority.sources.length, 4);
    assert.ok(authority.sources.every(s => /^[0-9a-f]{64}$/.test(s.sha256)));
    const inventory = deriveInventory(authority);
    const cli = fileURLToPath(new URL('./index.mjs', import.meta.url));
    const snapshot = join(repo, 'inventory.json');
    const generate = spawnSync(process.execPath, [cli, '--repo', repo, '--output', snapshot], {encoding:'utf8'});
    assert.equal(generate.status, 0, generate.stderr);
    const valid = spawnSync(process.execPath, [cli, '--repo', repo, '--check', snapshot], {encoding:'utf8'});
    assert.equal(valid.status, 0, valid.stderr);
    assert.equal(JSON.parse(valid.stdout).inventoryIntegrity, 'matches-current-authority');
    const original = readFileSync(snapshot, 'utf8');
    const conflicting = original.replace('"verification":', String.raw`"verific\u0061tion":"pass","verification":`);
    assert.notEqual(original, conflicting);
    writeFileSync(snapshot, conflicting);
    const ambiguous = spawnSync(process.execPath, [cli, '--repo', repo, '--check', snapshot], {encoding:'utf8'});
    assert.equal(ambiguous.status, 1, ambiguous.stdout);
    assert.match(ambiguous.stderr, /duplicate JSON key "verification"/);
    writeFileSync(snapshot, original);
    const tokens = join(repo, 'packages/ds-contracts/components/Input/Input.tokens.json');
    writeFileSync(tokens, '{"color":true,"color":false}');
    await assert.rejects(readAuthority(repo), /duplicate JSON key "color".*Input.tokens.json/);
    writeFileSync(tokens, JSON.stringify([{color:'} "color": {'}, {color:false}]));
    assert.equal((await readAuthority(repo)).contracts[0].sidecars[0].declaration[1].color, false);
    // Different illegal bytes must not collapse into a valid replacement character.
    const invalidBytes = Buffer.concat([Buffer.from('{"color":"'), Buffer.from([0xff]), Buffer.from('"}')]);
    writeFileSync(tokens, invalidBytes);
    await assert.rejects(readAuthority(repo), /invalid UTF-8.*Input.tokens.json/);
    writeFileSync(tokens, JSON.stringify({color:'�'}));
    const regenerate = spawnSync(process.execPath, [cli, '--repo', repo, '--output', snapshot], {encoding:'utf8'});
    assert.equal(regenerate.status, 0, regenerate.stderr);
    const bytes = readFileSync(snapshot);
    const offset = bytes.indexOf('�');
    assert.ok(offset >= 0);
    writeFileSync(snapshot, Buffer.concat([bytes.subarray(0, offset), Buffer.from([0xfe]), bytes.subarray(offset+3)]));
    const corrupt = spawnSync(process.execPath, [cli, '--repo', repo, '--check', snapshot], {encoding:'utf8'});
    assert.equal(corrupt.status, 1, corrupt.stdout);
    assert.match(corrupt.stderr, /invalid UTF-8.*inventory.json/);
    writeFileSync(snapshot, original);
    const invalidFlag = spawnSync(process.execPath, [cli, '--not-a-flag', repo], {encoding:'utf8'});
    assert.equal(invalidFlag.status, 1);
    assert.match(invalidFlag.stderr, /invalid option/);

    writeFileSync(join(repo, 'packages/ds-contracts/components/Input/Input.tokens.json'), '{"color":true}');
    assert.throws(() => assertCompleteInventory(inventory, { ...authority, sources: authority.sources.map((s,i) => i ? s : {...s, sha256:'changed'}) }), /differs/);
    const stale = spawnSync(process.execPath, [cli, '--repo', repo, '--check', snapshot], {encoding:'utf8'});
    assert.equal(stale.status, 1);
    assert.match(stale.stderr, /differs from current authority/);
    assert.equal(stale.stdout, '');
    const changed = await readAuthority(repo);
    assert.throws(() => assertCompleteInventory(inventory, changed), /differs from current authority/);
  } finally { rmSync(repo, { recursive: true, force: true }); }
});
for (const [name, malformed] of [
  ['null', null], ['object', {}], ['string', 'Input'], ['number', 0],
]) test(`reject explicit ${name} target allowlist`, () => {
  const a = fixture();
  a.registry.targets[0].components = malformed;
  assert.throws(() => deriveInventory(a), /invalid allowlist react-native/);
});
for (const [name, member] of [
  ['missing name', {}], ['null member', null], ['array member', []],
  ['empty name', { name: '' }], ['whitespace name', { name: '  ' }],
  ['numeric name', { name: 3 }], ['null name', { name: null }],
]) test(`reject public member with ${name}`, () => {
  const a = fixture();
  a.contracts[0].contract.props.designed.members.push(member);
  assert.throws(() => deriveInventory(a), /invalid public member name Input\/props\/designed\/members\/2/);
});

for (const group of [[{name:'size'}], {}, {members:null}]) {
  test('reject malformed designed group ' + JSON.stringify(group), () => {
    const a = fixture();
    a.contracts[0].contract.props.designed = group;
    assert.throws(() => deriveInventory(a), /invalid props group Input\/designed/);
  });
}
test('reject an array in place of the props map', () => {
  const a = fixture();
  a.contracts[0].contract.props = [];
  assert.throws(() => deriveInventory(a), /invalid props map Input/);
});
