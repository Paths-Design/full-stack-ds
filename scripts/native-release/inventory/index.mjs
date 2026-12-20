import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, existsSync, writeFileSync } from 'node:fs';
import { resolve, join, relative } from 'node:path';
import { pathToFileURL } from 'node:url';

export const TARGETS = ['react-native', 'swiftui', 'jetpack-compose', 'gpui', 'unity', 'godot'];
const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(key => [key, canonical(value[key])])) : value;
const hash = value => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(canonical(value))).digest('hex');
const escape = value => String(value).replaceAll('~', '~0').replaceAll('/', '~1');
const kindOf = section => ({ props: 'prop', channels: 'channel', slots: 'slot', types: 'type', messages: 'localization', rtl: 'localization', a11y: 'accessibility', relationships: 'accessibility', tokens: 'token', styles: 'style' })[section] ?? section;

function readUtf8(path) {
  const bytes = readFileSync(path);
  // Preserve any BOM so hashing reflects exactly the bytes supplied.
  try { return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(bytes); }
  catch (cause) { throw new Error('invalid UTF-8 in ' + path, { cause }); }
}

function parseInventoryJson(text, path) {
  const parsed = JSON.parse(text);
  // JSON.parse validates syntax but retains only the last spelling of each key.
  // Consume whole strings so braces and colons inside values cannot affect scope.
  const objects = [];
  for (const [token, colon] of text.matchAll(/[{}]|"(?:[^"\\]|\\.)*"(\s*:)?/g)) {
    if (token === '{') objects.push(new Set());
    else if (token === '}') objects.pop();
    else if (colon) {
      const key = JSON.parse(token.slice(0, -colon.length));
      const keys = objects.at(-1);
      if (keys.has(key)) throw new Error('duplicate JSON key ' + JSON.stringify(key) + ' in ' + path);
      keys.add(key);
    }
  }
  return parsed;
}

export async function readAuthority(repo) {
  const root = resolve(repo), sources = [];
  const read = path => {
    const text = readUtf8(join(root, path));
    sources.push({ path, sha256: hash(text) });
    return parseInventoryJson(text, path);
  };
  // Node 22.19+ type stripping executes the owning discovery function directly.
  const discovery = 'packages/ds-codegen/src/contracts-fs.ts';
  sources.push({ path: discovery, sha256: hash(readUtf8(join(root, discovery))) });
  const { listComponentContracts } = await import(`${pathToFileURL(join(root, discovery)).href}?sha256=${sources[0].sha256}`);
  const registry = read('fsds.targets.json');
  const contracts = listComponentContracts(join(root, 'packages/ds-contracts')).map(entry => {
    const path = relative(root, entry.absPath).split('\\').join('/');
    const contract = read(path);
    assert.equal(contract.name, entry.name, `contract identity differs at ${path}`);
    const sidecars = [];
    for (const suffix of ['tokens', 'styles']) {
      const sidecarPath = path.replace('.contract.json', `.${suffix}.json`);
      if (existsSync(join(root, sidecarPath))) sidecars.push({ path: sidecarPath, kind: suffix, declaration: read(sidecarPath) });
    }
    return { path, contract, sidecars };
  });
  return { registry, contracts, sources: sources.sort((a, b) => a.path.localeCompare(b.path)), derivationSha256: hash(readUtf8(new URL('./index.mjs', import.meta.url))) };
}

export function deriveInventory({ registry, contracts, sources = [], derivationSha256 = null }) {
  assert.ok(Array.isArray(registry?.targets), 'registry targets missing');
  assert.equal(new Set(registry.targets.map(t => t.id)).size, registry.targets.length, 'duplicate registered target');
  assert.ok(contracts.length, 'empty contract corpus');
  const names = contracts.map(c => c.contract.name);
  assert.ok(names.every(n => typeof n === 'string' && n), 'component name missing');
  assert.equal(new Set(names).size, names.length, 'duplicate component');
  const targets = TARGETS.map(id => {
    const target = registry.targets.find(t => t.id === id);
    assert.ok(target, `missing native target ${id}`);
    const admitted = Object.hasOwn(target, 'components') ? target.components : names;
    assert.ok(Array.isArray(admitted), `invalid allowlist ${id}`);
    assert.equal(new Set(admitted).size, admitted.length, `duplicate allowlist entry ${id}`);
    for (const name of admitted) assert.ok(names.includes(name), `unknown allowlisted component ${id}/${name}`);
    return { id, admitted: [...admitted].sort(), omitted: names.filter(n => !admitted.includes(n)).sort() };
  });
  const declarations = [], diagnostics = [], publicApi = [];
  for (const { path, contract: c, sidecars = [] } of [...contracts].sort((a, b) => a.contract.name.localeCompare(b.contract.name))) {
    const diagnostic = (pointer, message) => diagnostics.push({ component: c.name, source: { path, pointer }, message });
    const props = new Set();
    if (Object.hasOwn(c, 'props')) {
      assert.ok(c.props && typeof c.props === 'object' && !Array.isArray(c.props), 'invalid props map ' + c.name);
    }
    for (const [bucket, group] of Object.entries(c.props ?? {})) {
      assert.ok(group && typeof group === 'object' && !Array.isArray(group) && (bucket === 'passthrough' ? !Object.hasOwn(group, 'members') : Array.isArray(group.members)), `invalid props group ${c.name}/${bucket}`);
      for (const [index, prop] of (group.members ?? []).entries()) {
        assert.ok(prop && typeof prop === 'object' && !Array.isArray(prop) && typeof prop.name === 'string' && prop.name.trim().length > 0, `invalid public member name ${c.name}/props/${bucket}/members/${index}`);
        if (props.has(prop.name)) diagnostic(`/props/${escape(bucket)}/members/${index}`, `duplicate prop ${prop.name}`);
        props.add(prop.name);
        publicApi.push({ component: c.name, name: prop.name, kind: prop.propType?.kind === 'callback' ? 'callback' : 'prop', source: { path, pointer: `/props/${escape(bucket)}/members/${index}` }, declaration: prop });
      }
    }
    for (const [channel, value] of Object.entries(c.channels ?? {})) {
      for (const field of ['value', 'defaultValue', 'onChange']) {
        if (value[field] && !props.has(value[field])) diagnostic(`/channels/${escape(channel)}/${field}`, `undeclared prop ${value[field]}`);
      }
    }
    for (const field of ['name', 'required', 'formProp']) {
      const prop = c.form?.[field]?.prop;
      if (prop && !props.has(prop)) diagnostic(`/form/${field}/prop`, `undeclared prop ${prop}`);
    }
    const valueSource = c.form?.serialization?.valueSource;
    if (valueSource?.startsWith('channel:') && !Object.hasOwn(c.channels ?? {}, valueSource.slice(8))) diagnostic('/form/serialization/valueSource', `undeclared channel ${valueSource.slice(8)}`);
    if (valueSource?.startsWith('prop:') && !props.has(valueSource.slice(5))) diagnostic('/form/serialization/valueSource', `undeclared prop ${valueSource.slice(5)}`);
    // Keep unfamiliar sections and empty declarations so schema additions cannot silently disappear.
    const walk = (value, pointer, sourcePath, kind) => {
      if (value && typeof value === 'object' && Object.keys(value).length) {
        for (const [key, child] of Object.entries(value)) walk(child, `${pointer}/${escape(key)}`, sourcePath, kind);
      } else declarations.push({ id: `${c.name}:${sourcePath}#${pointer}`, component: c.name, kind, source: { path: sourcePath, pointer }, declaration: value, declarationSha256: hash(value) });
    };
    for (const [section, value] of Object.entries(c)) walk(value, `/${escape(section)}`, path, kindOf(section));
    for (const sidecar of sidecars) walk(sidecar.declaration, '', sidecar.path, kindOf(sidecar.kind));
  }
  declarations.sort((a, b) => a.id.localeCompare(b.id));
  const projections = targets.flatMap(target => names.slice().sort().map(component => ({ target: target.id, component, admission: target.admitted.includes(component) ? 'admitted' : 'omitted', verification: 'unverified' })));
  return structuredClone({ schemaVersion: 1, claim: 'Source declarations and registry admission only. Runtime behavior remains unverified.', derivationSha256, sources, components: names.slice().sort(), targets, publicApi, declarations, projections, diagnostics });
}

export function assertCompleteInventory(inventory, authority) {
  assert.deepEqual(inventory, deriveInventory(authority), 'inventory differs from current authority (missing, duplicate, stale, substituted or fabricated records)');
  return true;
}
export function summarize(inventory) {
  return { components: inventory.components.length, declarations: inventory.declarations.length, publicApiMembers: inventory.publicApi.length, callbacks: inventory.publicApi.filter(p => p.kind === 'callback').length, targets: inventory.targets.map(t => ({ id: t.id, admitted: t.admitted.length, omitted: t.omitted })), diagnostics: inventory.diagnostics, verifiedRuntimeObligations: 0 };
}
if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const options = new Map();
    for (let i = 2; i < process.argv.length; i += 2) {
      const key = process.argv[i], value = process.argv[i + 1];
      assert.ok(['--repo', '--output', '--check'].includes(key) && value && !value.startsWith('--') && !options.has(key), `invalid option ${key}`);
      options.set(key, value);
    }
    const authority = await readAuthority(options.get('--repo') ?? process.cwd());
    const inventory = deriveInventory(authority);
    if (options.has('--check')) assertCompleteInventory(parseInventoryJson(readUtf8(resolve(options.get('--check'))), options.get('--check')), authority);
    if (options.has('--output')) writeFileSync(resolve(options.get('--output')), `${JSON.stringify(inventory, null, 2)}\n`);
    console.log(JSON.stringify({ ...summarize(inventory), inventoryIntegrity: options.has('--check') ? 'matches-current-authority' : 'not-checked' }, null, 2));
    process.exitCode = inventory.diagnostics.length ? 1 : 0;
  } catch (error) { console.error(error.stack); process.exitCode = 1; }
}
