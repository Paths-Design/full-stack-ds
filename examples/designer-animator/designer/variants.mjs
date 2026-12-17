import button from '../../../packages/ds-contracts/components/Button/Button.contract.json' with { type: 'json' };
import notice from '../../../packages/ds-contracts/components/AlertNotice/AlertNotice.contract.json' with { type: 'json' };
import badge from '../../../packages/ds-contracts/components/Badge/Badge.contract.json' with { type: 'json' };
import { starters } from '../../declarative-app/starters.mjs';

// Project adapters specify which contract capabilities this editor can round-trip.
// Title and Body are actual components in the default Vue slot, not Vue named slots.
function register(contract, mapping) {
  const { name, variants } = contract;
  const defaults = { label: name, ...mapping.defaults };
  const fields = (mapping.order ?? Object.keys(variants)).map((key) => ({ key, options: variants[key] }));
  for (const key of mapping.flags ?? []) {
    if (!contract.props.designed.members.some((p) => p.name === key && p.propType.kind === 'boolean'))
      throw Error('Undeclared flag ' + key);
    fields.push({ key });
  }
  for (const f of fields)
    if (f.options ? !f.options.includes(defaults[f.key]) : typeof defaults[f.key] !== 'boolean')
      throw Error('Missing property default for ' + name + '.' + f.key);
  return {
    ...mapping,
    name,
    defaults,
    fields,
    variants,
    tag: contract.anatomy.dom.tag,
    id: 'definition.' + name.toLowerCase(),
    contentLabel: mapping.title ? 'Title' : 'Content',
  };
}
export const components = {
  button: register(button, {
    legacy: true,
    order: ['variant', 'size'],
    omitDefaults: ['size'],
    action: 'click',
    paintVariant: 'primary',
    flags: ['disabled'],
    defaults: { content: 'Continue', disabled: false, fill: 'accent', variant: 'primary', size: 'medium' },
  }),
  notice: register(notice, {
    action: 'dismiss',
    title: 'AlertNoticeTitle',
    flags: ['dismissible'],
    slot: { id: 'body', component: 'AlertNoticeBody', accepts: ['text', 'badge', 'button', 'frame'] },
    defaults: { content: 'Changes pending', status: 'info', level: 'section', dismissible: true, dismissLabel: 'Dismiss notice' },
  }),
  badge: register(badge, {
    defaults: { content: 'New', variant: 'tag', intent: 'info', size: 'md' },
  }),
};
// Preserve the richer, editable definitions. Other compositions are atomic
// instances, keyed independently of the freeform text and frame layer names.
const specialized = new Set(Object.values(components).map((entry) => entry.name));
for (const name of Object.keys(starters).sort()) {
  if (specialized.has(name)) continue;
  components['fsds-' + name] = {
    name,
    preset: name,
    id: 'definition.fsds-' + name.toLowerCase(),
    fields: [],
    variants: {},
    tag: 'div',
    defaults: { label: name, content: name },
  };
}
export const descriptor = (type) => (Object.hasOwn(components, type) ? components[type] : undefined);
export const variants = components.button.variants;
export function checkInstance(layer) {
  const spec = descriptor(layer.type);
  if (!spec) throw Error('Unsupported component');
  for (const { key, options } of spec.fields) {
    if (options ? !options.includes(layer[key]) : typeof layer[key] !== 'boolean')
      throw Error(options ? 'Unsupported ' + spec.name + ' ' + key : 'Expected a boolean for ' + key);
  }
  return spec;
}
export function accepts(container, type) {
  const slot = descriptor(container?.type)?.slot;
  return container?.type === 'frame' || (!!slot && (!type || slot.accepts.includes(type)));
}
export const canPaint = (l) =>
  !descriptor(l.type) || (descriptor(l.type).paintVariant === l.variant && l.variant !== undefined);
