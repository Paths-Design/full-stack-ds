import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { resolve, relative, join } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';

const canonical = value => Array.isArray(value) ? value.map(canonical) : value && typeof value === 'object'
  ? Object.fromEntries(Object.keys(value).sort().map(k => [k, canonical(value[k])])) : value;
const digest = value => createHash('sha256').update(typeof value === 'string' ? value : JSON.stringify(canonical(value))).digest('hex');
const pointerKey = key => String(key).replaceAll('~', '~0').replaceAll('/', '~1');
const identityKey = key => encodeURIComponent(key);

export async function readAuthority(repo) {
  const root = resolve(repo), sources = [];
  const read = path => {
    const text = readFileSync(join(root, path), 'utf8');
    sources.push({ path, sha256: digest(text) });
    return text;
  };
  const discoveryPath = 'packages/ds-codegen/src/contracts-fs.ts';
  const ts = createRequire(join(root, 'packages/ds-codegen/package.json'))('typescript');
  const compiled = ts.transpileModule(read(discoveryPath), { compilerOptions: { module: ts.ModuleKind.ESNext, target: ts.ScriptTarget.ES2022 } }).outputText;
  const { listComponentContracts } = await import('data:text/javascript;base64,' + Buffer.from(compiled).toString('base64'));
  const registry = JSON.parse(read('fsds.targets.json'));
  const registered = registry.targets.map(t => t.id);
  assert.equal(new Set(registered).size, registered.length, 'duplicate registered targets');
  const directory = 'packages/ds-codegen/src/validation/frameworks';
  const admitted = readdirSync(join(root, directory)).filter(p => p.endsWith('.ts') && !p.endsWith('.test.ts'))
    .filter(p => /export\s+const\s+[A-Za-z0-9_]*AdmissionDescriptor\b/.test(read(join(directory, p))))
    .map(p => p.slice(0, -3));
  const aggregation = ts.createSourceFile('admission-descriptor.ts', read('packages/ds-codegen/src/validation/admission-descriptor.ts'), ts.ScriptTarget.Latest, true);
  const imported = new Map();
  let aggregateNames;
  for (const statement of aggregation.statements) {
    if (ts.isImportDeclaration(statement) && ts.isStringLiteral(statement.moduleSpecifier) && statement.moduleSpecifier.text.startsWith('./frameworks/')) {
      for (const item of statement.importClause?.namedBindings?.elements ?? []) imported.set(item.name.text, statement.moduleSpecifier.text.split('/').pop().replace(/\.js$/, ''));
    }
    if (ts.isVariableStatement(statement)) for (const variable of statement.declarationList.declarations) {
      if (ts.isIdentifier(variable.name) && variable.name.text === 'SELF_DECLARED_DESCRIPTORS') {
        assert.ok(variable.initializer && ts.isArrayLiteralExpression(variable.initializer), 'descriptor aggregation shape requires review');
        aggregateNames = variable.initializer.elements.map(element => {
          assert.ok(ts.isIdentifier(element) && imported.has(element.text), 'orphan aggregated admission descriptor');
          return imported.get(element.text);
        });
      }
    }
  }
  assert.ok(aggregateNames, 'admission descriptor aggregation absent');
  assert.deepEqual([...aggregateNames].sort(), [...admitted].sort(), 'orphan, duplicate or omitted admission descriptor');
  const targets = admitted.filter(id => id !== 'react-native').sort();
  assert.ok(targets.length > 0, 'no admitted web targets');
  for (const id of targets) assert.ok(registered.includes(id), `admitted target ${id} absent from registry`);
  const contracts = listComponentContracts(join(root, 'packages/ds-contracts')).map(entry => {
    const path = relative(root, entry.absPath).split('\\').join('/');
    const contract = JSON.parse(read(path));
    assert.equal(contract.name, entry.name, `discovery identity mismatch at ${path}`);
    return { contract, path };
  });
  assert.ok(contracts.length > 0, 'authoritative component corpus is empty');
  return { contracts, targets, derivationSha256: digest(readFileSync(fileURLToPath(import.meta.url), 'utf8')), sources: sources.sort((a, b) => a.path.localeCompare(b.path)) };
}

export function deriveInventory({ contracts, targets, sources = [], derivationSha256 = null }) {
  assert.ok(contracts.length && targets.length, 'inventory requires contracts and targets');
  assert.equal(new Set(targets).size, targets.length, 'duplicate target');
  assert.equal(new Set(contracts.map(c => c.contract.name)).size, contracts.length, 'duplicate component');
  const obligations = [], diagnostics = [];
  const addDiagnostic = (component, pointer, message) => diagnostics.push({ component, pointer, message });
  for (const { contract: c, path } of [...contracts].sort((a, b) => a.contract.name.localeCompare(b.contract.name))) {
    const rows = [], propNames = new Set(), parts = new Set(c.anatomy?.parts ?? []);
    const add = (kind, key, pointer, value) => rows.push({ kind, key, pointer, declaration: value, declarationSha256: digest(value) });
    add('component', 'mount', '', { name: c.name, layer: c.layer });
    for (const [bucket, group] of Object.entries(c.props ?? {})) {
      for (const [index, prop] of (group.members ?? []).entries()) {
        const pointer = `/props/${pointerKey(bucket)}/members/${index}`;
        if (propNames.has(prop.name)) addDiagnostic(c.name, pointer, `duplicate prop ${prop.name}`);
        propNames.add(prop.name);
        add('prop', prop.name, pointer, prop);
        if (prop.propType?.kind === 'callback' || /=>/.test(typeof prop.type === 'string' ? prop.type : '')) add('callback', prop.name, pointer, prop);
      }
    }
    for (const [name, value] of Object.entries(c.slots ?? {})) add('slot', name, `/slots/${pointerKey(name)}`, value);
    for (const [name, channel] of Object.entries(c.channels ?? {})) {
      add('channel', name, `/channels/${pointerKey(name)}`, channel);
      for (const field of ['value', 'defaultValue', 'onChange']) {
        if (channel[field] && !propNames.has(channel[field])) addDiagnostic(c.name, `/channels/${pointerKey(name)}/${field}`, `undeclared prop ${channel[field]}`);
      }
    }
    const walk = (value, pointer, key, kind) => {
      if (Array.isArray(value)) {
        const keys = new Map();
        value.forEach((child, index) => {
          const semantic = child && typeof child === 'object' ? child.id ?? child.name ?? child.key : undefined;
          const sameSemantic = semantic === undefined ? [] : value.filter(item => item && typeof item === "object" && (item.id ?? item.name ?? item.key) === semantic);
          const childKey = sameSemantic.length > 1 ? `${semantic}@${digest(child)}` : semantic ?? digest(child);
          const occurrence = keys.get(childKey) ?? 0;
          keys.set(childKey, occurrence + 1);
          if (occurrence && ["state", "a11y"].includes(kind)) addDiagnostic(c.name, `${pointer}/${index}`, `duplicate ${kind} entry ${childKey}`);
          const uniqueKey = occurrence ? `${childKey}#${occurrence + 1}` : String(childKey);
          walk(child, `${pointer}/${index}`, `${key}/${identityKey(uniqueKey)}`, kind);
        });
      } else if (value && typeof value === 'object') {
        for (const [field, child] of Object.entries(value)) walk(child, `${pointer}/${pointerKey(field)}`, `${key}/${identityKey(field)}`, kind);
      } else add(kind, key, pointer, value);
    };
    for (const [section, kind] of Object.entries({ types: 'type', dataModel: 'data-model', states: 'state', form: 'form', a11y: 'a11y', messages: 'i18n', rtl: 'i18n', ssr: 'behavior', variants: 'behavior', events: 'behavior', stateMachine: 'behavior', focus: 'behavior', surface: 'behavior', portal: 'behavior', dismissal: 'behavior', interaction: 'behavior', formControl: 'behavior', compositeControl: 'behavior', dateGrid: 'behavior', transfer: 'behavior', sequence: 'behavior', relationships: 'a11y', motion: 'behavior', anatomy: 'behavior', a2ui: 'behavior' })) {
      if (c[section] !== undefined) walk(c[section], `/${section}`, section, kind);
    }
    for (const [dimension, spec] of Object.entries(c.states?.dimensions ?? {})) {
      if (spec.initial !== undefined && Array.isArray(spec.values) && !spec.values.includes(spec.initial)) addDiagnostic(c.name, `/states/dimensions/${pointerKey(dimension)}/initial`, `undeclared initial state ${spec.initial}`);
    }
    for (const key of ['name', 'formProp', 'required']) {
      const ref = c.form?.[key]?.prop;
      if (ref && !propNames.has(ref)) addDiagnostic(c.name, `/form/${key}/prop`, `undeclared prop ${ref}`);
    }
    const source = c.form?.serialization?.valueSource;
    if (source?.startsWith('channel:') && !c.channels?.[source.slice(8)]) addDiagnostic(c.name, '/form/serialization/valueSource', `undeclared channel ${source.slice(8)}`);
    if (source?.startsWith('prop:') && !propNames.has(source.slice(5))) addDiagnostic(c.name, '/form/serialization/valueSource', `undeclared prop ${source.slice(5)}`);
    if (c.form?.participates && (!c.form.name || !source)) addDiagnostic(c.name, '/form', 'participating form requires name and serialization source');
    if (c.form?.participates === false && (c.form.name || source)) addDiagnostic(c.name, '/form', 'nonparticipating form declares submission');
    const refs = (node, pointer) => {
      if (!node || typeof node !== 'object') return;
      if (node.part && !parts.has(node.part)) addDiagnostic(c.name, `${pointer}/part`, `undeclared anatomy part ${node.part}`);
      for (const [key, child] of Object.entries(node)) {
        if (typeof child === 'string' && ['bindings', 'events'].some(k => pointer.endsWith('/' + k))) {
          const match = /^(prop|channel):([A-Za-z_$][\w$]*)/.exec(child);
          if (match && !(match[1] === 'prop' ? propNames.has(match[2]) : Object.hasOwn(c.channels ?? {}, match[2]))) addDiagnostic(c.name, `${pointer}/${pointerKey(key)}`, `undeclared ${match[1]} ${match[2]}`);
        }
        refs(child, `${pointer}/${pointerKey(key)}`);
      }
    };
    refs(c.anatomy?.dom, '/anatomy/dom');
    for (const target of [...targets].sort()) {
      for (const row of rows) obligations.push({ id: [target, c.name, row.kind, identityKey(row.key)].join(':'), target, component: c.name, source: { path, pointer: row.pointer }, kind: row.kind, declaration: row.declaration, declarationSha256: row.declarationSha256, verification: 'unverified' });
    }
  }
  const ids = obligations.map(o => o.id);
  assert.equal(new Set(ids).size, ids.length, 'duplicate obligation IDs');
  obligations.sort((a, b) => a.id.localeCompare(b.id));
    return { schemaVersion: 1, coverageClaim: 'declarations only; runtime coverage unverified', targets: [...targets].sort(), components: contracts.map(c => c.contract.name).sort(), derivationSha256, sources, obligations, diagnostics };
}

export function assertCompleteInventory(inventory, authority) {
  const expected = deriveInventory(authority);
  assert.deepEqual(inventory.sources, expected.sources, 'changed authority source fingerprints');
  assert.deepEqual(inventory.diagnostics, expected.diagnostics, 'omitted or changed diagnostics');
  assert.deepEqual(inventory.targets, expected.targets, 'omitted or orphan target');
  assert.deepEqual(inventory.components, expected.components, 'omitted or orphan component');
  assert.deepEqual(inventory.obligations, expected.obligations, 'omitted, duplicate, orphan or changed obligation');
  assert.deepEqual(inventory, expected, 'inventory differs from authoritative derivation');
  return true;
}

export function summarize(inventory) {
  const counts = {};
  for (const row of inventory.obligations) counts[row.kind] = (counts[row.kind] ?? 0) + 1;
  return { components: inventory.components.length, targets: inventory.targets.length, componentTargetPairs: inventory.components.length * inventory.targets.length, obligations: inventory.obligations.length, kinds: counts, diagnostics: inventory.diagnostics.length, verifiedObligations: 0 };
}

if (process.argv[1] && import.meta.url === pathToFileURL(resolve(process.argv[1])).href) {
  try {
    const args = process.argv.slice(2), repoIndex = args.indexOf('--repo');
    for (let i = 0; i < args.length; i += 2) {
      assert.ok(['--repo', '--output', '--check'].includes(args[i]), `unknown option ${args[i]}`);
      assert.ok(args[i + 1] && !args[i + 1].startsWith('--'), `missing argument for ${args[i]}`);
    }
    const repo = repoIndex >= 0 ? args[repoIndex + 1] : process.cwd();
    const authority = await readAuthority(repo);
    const inventory = deriveInventory(authority);
    const checkIndex = args.indexOf('--check');
    if (checkIndex >= 0) assertCompleteInventory(JSON.parse(readFileSync(resolve(args[checkIndex + 1]), 'utf8')), authority);
    const outputIndex = args.indexOf('--output');
    if (outputIndex >= 0) writeFileSync(resolve(args[outputIndex + 1]), JSON.stringify(inventory, null, 2) + '\n');
    console.log(JSON.stringify({ ...summarize(inventory), findings: inventory.diagnostics }, null, 2));
    process.exitCode = inventory.diagnostics.length ? 1 : 0;
  } catch (error) { console.error(error.stack); process.exitCode = 1; }
}
