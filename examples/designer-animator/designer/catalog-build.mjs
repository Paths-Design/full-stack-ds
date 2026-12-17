// Only the editor build reads the repository. The webview gets a projection
// of the contracts and inert usage examples, never filesystem access.
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { findComponentUsage, listComponentContracts } from '../../../packages/ds-codegen/src/contracts-fs.ts';

export function readCatalog(
  root = resolve(import.meta.dirname, '../../../packages/ds-contracts'),
  watch = () => {},
) {
  const contracts = listComponentContracts(root);
  if (!contracts.length) throw Error('Missing FSDS component contracts in ' + root);
  return contracts.map((entry) => {
    watch(entry.absPath);
    const { name, description, layer, category, variants, slots } = JSON.parse(
      readFileSync(entry.absPath, 'utf8'),
    );
    if (name !== entry.name) throw Error('Mismatched component name in ' + entry.relPath);
    const usage = findComponentUsage(entry);
    const examples = [];
    if (usage) {
      watch(usage.absPath);
      for (const line of readFileSync(usage.absPath, 'utf8').split('\n')) {
        if (!line.trim()) continue;
        const { name, description, tree } = JSON.parse(line);
        examples.push({ name, description, tree });
      }
    }
    return {
      name,
      description,
      layer,
      category,
      variants: variants ?? {},
      slots: Object.entries(slots ?? {}).map(([name, slot]) => ({ name, required: !!slot.required })),
      examples,
    };
  });
}

export const catalogPlugin = {
  name: 'designer-contracts',
  resolveId(id) {
    if (id === 'virtual:fsds-catalog') return '\0' + id;
  },
  load(id) {
    if (id === '\0virtual:fsds-catalog') {
      const entries = readCatalog(undefined, (file) => this.addWatchFile(file));
      return 'export default ' + JSON.stringify(entries);
    }
  },
};
