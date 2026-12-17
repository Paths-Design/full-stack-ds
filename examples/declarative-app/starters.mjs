// Only the trusted host and build read contract files. The client receives
// JSON data, and can reference a starter by name without supplying its props.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { analyzeCssTokenConsumption } from '../../packages/ds-codegen/src/css-token-consumption.ts';
import { tokenKeys } from './binding-values.mjs';
import { projectProperties } from './properties.mjs';
import { resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { findComponentUsage, listComponentContracts } from '../../packages/ds-codegen/src/contracts-fs.ts';

const root = resolve(import.meta.dirname, '../../packages/ds-contracts');
const image =
  'data:image/svg+xml,' +
  encodeURIComponent(
    '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" width="320" height="180"><rect width="320" height="180" fill="#dbe8d8"/><circle cx="245" cy="54" r="24" fill="#ffc292"/><path d="M0 160 110 30 210 160 280 80 320 145V180H0Z" fill="#32695b"/></svg>',
  );
// Pin the named example for catalogs that don't use "default".
const examples = {
  Carousel: 'timed-pagination',
  CodeBlock: 'typescript-function',
  CodeSnippet: 'inline-code',
  NavList: 'vertical',
  NavTree: 'grouped-label',
  PageNavigator: 'page-field',
  Pagination: 'indicators',
  RadioGroup: 'brand-choice',
};
const paths = [];
const { require: load } = createRequire(resolve(root, '../ds-tokens/package.json'))('tsx/cjs/api');
const { buildDesignBindings } = load('../../packages/ds-codegen/src/design-properties.ts', import.meta.url);
const labels = {
  'background.fill': 'Fill',
  'foreground.color': 'Text color',
  'border.color': 'Border color',
  'shape.radius': 'Corner radius',
  'spacing.gap': 'Gap',
  'spacing.padding': 'Padding',
  'border.width': 'Border width',
  'focus.color': 'Focus ring',
};
// The design IR owns slot identity. Each selector stays independently
// addressable, including variants, child parts and compound state selectors.
const words = (value) =>
  value
    .replace(/([a-z])([A-Z])/g, '$1 $2')
    .replace(/[-._]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .replace(/^./, (letter) => letter.toUpperCase());

export function designFields(contract, css) {
  const reads = analyzeCssTokenConsumption([css]).roots;
  return buildDesignBindings(contract)
    .filter((b) => tokenKeys(b.valueType).length && reads.has(b.cssVar))
    .map((b) => {
      const state = b.selectorKey === 'root' ? 'rest' : b.selectorKey;
      // Hashed design slots are stable addresses, never user-facing names.
      const prefix = b.slot.split('.')[0];
      const qualifier = state
        .replaceAll('.' + prefix + '__', ' ')
        .replaceAll('.' + prefix + '--', ' ')
        .replaceAll('.' + prefix + '[', '[')
        .replaceAll('::', ' ')
        .replaceAll(':', ' ')
        .replace(/\[([\w-]+)="([^"]+)"\]/g, ' $1 $2 ')
        .replace(/\s+/g, ' ');
      return {
        slot: b.slot,
        label: labels[b.property] ?? words(b.cssProperty),
        state,
        stateLabel: state === 'rest' ? 'Rest' : words(qualifier),
        cssVar: b.cssVar,
        cssProperty: b.cssProperty,
        valueType: b.valueType,
        fallback: b.defaultValue,
        resolvesTo: b.resolvesTo,
      };
    });
}

function readDesign(contract) {
  const { name } = contract;
  const source = resolve(root, 'components', name, name + '.styles.json');
  const css = resolve(root, '../ds-vue/src/components', name, name + '.css');
  paths.push(source, css);
  return designFields(
    { ...contract, styles: JSON.parse(readFileSync(source, 'utf8')) },
    readFileSync(css, 'utf8'),
  );
}
function starter(entry) {
  const usage = findComponentUsage(entry);
  const name = entry.name;
  if (!usage) throw Error('Missing FSDS starter for ' + name);
  paths.push(usage.absPath);
  const rows = readFileSync(usage.absPath, 'utf8')
    .split('\n')
    .filter((s) => s.trim())
    .map((s) => JSON.parse(s));
  const sample = rows.find((row) => row.name === (examples[name] ?? 'default'));
  if (!sample) throw Error('Missing FSDS starter example for ' + name);
  // Replace external documentation assets and destinations with offline ones.
  const tree = JSON.parse(JSON.stringify(sample.tree), (key, value) => {
    if (['src', 'avatar', 'avatar_url'].includes(key)) return image;
    if (key === 'href') return '#';
    if (key === 'autoPlay') return false;
    if (key === 'open') return undefined;
    if (key === 'icon' && typeof value === 'object') return undefined;
    return value;
  });
  // ToggleSwitch's authored usage includes its accessible Field wrapper.
  const body = tree['fsds.' + name] ?? tree['fsds.Field']?.slots?.control?.['fsds.' + name];
  if (!body) throw Error('Mismatched FSDS starter for ' + name);
  if (name === 'Dialog') {
    body.slots.title = 'Review details';
    body.props.children['fsds.Text'].props.children = 'Review the details before continuing.';
    body.slots.footer['fsds.Button'].props = { variant: 'primary', children: 'Done' };
  }
  if (name === 'Select') {
    body.props.defaultOpen = false;
    body.props.options = [
      { value: 'one', label: 'First option' },
      { value: 'two', label: 'Second option' },
    ];
  }
  if (name === 'Checkbox') body.props.ariaLabel = 'Accept terms';
  if (name === 'Label') delete body.props.htmlFor;
  if (name === 'Tooltip')
    body.props.children[0]['fsds.Tooltip.trigger'].props = { children: 'More information' };
  return [name, tree];
}

const entries = listComponentContracts(root);
const contracts = Object.fromEntries(
  entries.map((entry) => {
    paths.push(entry.absPath);
    return [entry.name, JSON.parse(readFileSync(entry.absPath, 'utf8'))];
  }),
);
export const starters = Object.fromEntries(
  entries.map((entry) => {
    const [name, tree] = starter(entry);
    const model = projectProperties(name, tree, contracts);
    model.design = readDesign(contracts[name]);
    // Reject old array addresses if a new catalog reorders or replaces parts.
    model.definition = createHash('sha256').update(JSON.stringify(tree)).digest('hex');
    return [name, model];
  }),
);
if (!Object.keys(starters).length) throw Error('Missing FSDS contracts');

export const starterPlugin = {
  name: 'fsds-starters',
  load(id) {
    if (id !== fileURLToPath(import.meta.url)) return;
    for (const path of paths) this.addWatchFile(path);
    return 'export const starters = ' + JSON.stringify(starters);
  },
};
