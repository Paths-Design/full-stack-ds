import { starters } from '../../declarative-app/starters.mjs';

// Coordinates always refer to the authored tree at a specific host serial.
// A visual repeat can have many DOM instances but only one source position.
const nativeRecipes = [
  { name: 'Stack', icon: 'layers', detail: 'Vertical group' },
  { name: 'Text', contract: 'Text', icon: 'text', detail: 'Body copy' },
  { name: 'Button', contract: 'Button', icon: 'button', detail: 'Switch theme' },
  { name: 'Input', contract: 'Input', wrapper: 'Field', icon: 'input', detail: 'Labeled field' },
  { name: 'Switch', contract: 'Switch', wrapper: 'Field', icon: 'toggle', detail: 'Labeled switch' },
  { name: 'Field', contract: 'Field', icon: 'input', detail: 'Label and input' },
  { name: 'Divider', contract: 'Divider', icon: 'divider', detail: 'Separator' },
  { name: 'Panorama', icon: 'image', detail: 'Themed landscape' },
];

export const library = [
  ...nativeRecipes,
  ...Object.keys(starters)
    .filter((name) => !nativeRecipes.some((item) => item.contract === name))
    .sort()
    .map((name) => ({ name, contract: name, detail: 'Vue component', starter: true })),
];

export function dropProblem(op, layer, parent) {
  if (parent?.locked) return 'Unlock the destination first.';
  if (layer?.locked) return 'Unlock the layer first.';
  if (parent?.ref !== 'fsds.Stack') return 'Choose a Stack as the destination.';
  if (!Number.isInteger(op.index) || op.index < 0 || op.index > parent.count)
    return 'Invalid Stack position.';
  if (op.kind === 'insert') {
    if (!library.some((item) => item.name === op.component)) return 'Unsupported library component.';
    if (parent.repeat && ['Field', 'Input', 'Switch'].includes(op.component))
      return 'Fields require a unique name outside a repeating list.';
    return '';
  }
  if (!layer?.parent) return 'Move a complete Stack child, including its slots.';
  if (parent.id === layer.id || parent.id.startsWith(layer.id + '/')) return 'A Stack cannot contain itself.';
  if (layer.scope !== parent.scope) return 'Keep the layer inside its original list or empty state.';
  if (layer.parent === parent.id) {
    if (op.index === layer.index || op.index === layer.index + 1) return 'Layer is already here.';
  } else if (layer.onlyChild) return 'Add another layer before moving the last child of a Stack.';
  return '';
}

export function createComponent(component, source) {
  const text = {
    'fsds.Text': { props: { variant: 'body', size: 'md', weight: 'normal', children: 'New text' } },
  };
  switch (component) {
    case 'Text':
      return text;
    case 'Stack':
      return { 'fsds.Stack': { props: { variant: 'vertical', children: [text] } } };
    case 'Button':
      return { 'fsds.Button': { props: { variant: 'outline', children: 'Switch theme' }, action: 'theme' } };
    case 'Divider':
      return { 'fsds.Divider': {} };
    case 'Panorama':
      return { 'app.Panorama': {} };
    case 'Field':
    case 'Input':
    case 'Switch': {
      // A shared field name is a binding, so never borrow one from another page.
      const used = new Set();
      function visit(value) {
        if (!value || typeof value !== 'object') return;
        if (value['fsds.Field']) used.add(value['fsds.Field'].props.name);
        for (const child of Object.values(value)) visit(child);
      }
      visit(source);
      let n = 1;
      while (used.has('field' + n)) n++;
      const name = 'field' + n;
      const input = component !== 'Switch';
      return {
        'fsds.Field': {
          props: { name },
          slots: {
            label: input ? 'New field' : 'New switch',
            control: input
              ? { 'fsds.Input': { props: { name, placeholder: 'Enter a value' } } }
              : { 'fsds.Switch': { props: { name, defaultChecked: false } } },
          },
        },
      };
    }
    default:
      if (typeof component === 'string' && Object.hasOwn(starters, component))
        return { ['fsds.' + component]: { usage: 'starter' } };
      throw Error('Unsupported library component.');
  }
}
