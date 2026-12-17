import { starters } from './starters.mjs';
import { validateBindings, bindingValue } from './binding-values.mjs';
export * from './binding-values.mjs';

export function bindingFields(name) {
  return Object.hasOwn(starters, name) ? (starters[name].design ?? []) : [];
}

export function changeBinding(name, bindings, op) {
  const field = bindingFields(name).find((f) => f.slot === op.slot);
  if (
    !field ||
    (Object.hasOwn(op, 'reset')
      ? op.reset !== true || Object.hasOwn(op, 'binding')
      : !Object.hasOwn(op, 'binding'))
  )
    throw Error('Unsupported design binding change');
  const next = { ...bindings };
  if (op.reset) delete next[field.slot];
  else next[field.slot] = op.binding;
  if (!Object.keys(next).length) return;
  validateBindings(starters[name], next);
  return next;
}

// Resolve at the consuming instance, including when it lives outside the
// application subtree (Dialog). Only trusted fields name CSS variables.
export function bindingStyle(name, bindings, theme, layout) {
  if (!bindings) return;
  validateBindings(starters[name], bindings);
  const style = {};
  for (const f of bindingFields(name)) {
    const b = bindings[f.slot];
    if (b) style[f.cssVar] = bindingValue(b, theme, layout) + (b.valueType === 'dimension' ? 'px' : '');
  }
  return style;
}
