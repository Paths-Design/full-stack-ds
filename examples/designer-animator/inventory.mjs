import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';
import { root } from './project.mjs';
import { read } from './schema.mjs';

// Inventory is evidence of named source and files only. It makes no rendering claim.
const path = join(root, 'packages/ds-contracts/components');
const roles = {
  hierarchy: ['NavTree', 'Tree', 'TreeView', 'Layer'],
  inspector: ['Input', 'Label', 'Select', 'NumberInput', 'Slider', 'ColorPicker', 'Accordion'],
  commands: ['Button', 'IconButton', 'Toolbar', 'Menu', 'Tooltip', 'Popover', 'Dialog', 'Tabs'],
  workspace: ['Canvas', 'Timeline', 'Splitter', 'Inspector'],
};
const names = readdirSync(path);
const adapters = read(join(root, 'examples/designer-animator/adapter.json'));
const report = {};
for (const [role, choices] of Object.entries(roles)) {
  report[role] = choices.map((name) => {
    const folder = join(path, name);
    const contract = join(folder, name + '.contract.json');
    const usage = join(folder, name + '.usage.jsonl');
    return {
      name,
      contract: names.includes(name) && existsSync(contract) && read(contract).name === name,
      examples: existsSync(usage) ? readFileSync(usage, 'utf8').trim().split('\n').filter(Boolean).length : 0,
      vue: existsSync(join(root, 'packages/ds-vue/src/components', name, name + '.vue')),
      mapped: adapters.component === name,
    };
  });
}
console.log(JSON.stringify(report, null, 2));
