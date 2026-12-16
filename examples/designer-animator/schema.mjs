import { createRequire } from 'node:module';
import { readdirSync, readFileSync } from 'node:fs';

const require = createRequire(new URL('../../packages/ds-codegen/package.json', import.meta.url));
const Ajv = require('ajv/dist/2020.js').default;
const model = new URL('../../packages/ds-contracts/document-model/', import.meta.url);
export const examples = new URL('examples/', model);
export const read = (url) => JSON.parse(readFileSync(url, 'utf8'));

const compiler = new Ajv({ strict: true, allErrors: true });
const ids = new Map();
for (const folder of [model, new URL('./', import.meta.url)]) {
  for (const name of readdirSync(folder).filter((file) => file.endsWith('.schema.json'))) {
    const schema = read(new URL(name, folder));
    const key = name.slice(0, -'.schema.json'.length);
    if (ids.has(key)) throw new Error('Duplicate schema ' + key);
    compiler.addSchema(schema);
    ids.set(key, schema.$id);
  }
}

export function validate(name, value) {
  const check = compiler.getSchema(ids.get(name));
  if (!check) throw new Error('Unknown schema ' + name);
  if (!check(value)) {
    const issues = check.errors.filter((e) => !['const', 'oneOf'].includes(e.keyword));
    throw new Error(
      name + ' schema: ' + compiler.errorsText((issues.length ? issues : check.errors).slice(-5)),
    );
  }
  return value;
}
