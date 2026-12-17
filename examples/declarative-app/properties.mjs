// Contract fields are projected onto actual usage nodes. The editor can only
// address these leaves. A slot in the anatomy alone is not a Vue slot outlet.
const title = (key) => key.replace(/([a-z])([A-Z])/g, '$1 $2').replace(/^./, (c) => c.toUpperCase());
const copy = new Set([
  'title',
  'label',
  'content',
  'text',
  'summary',
  'alt',
  'placeholder',
  'caption',
  'initials',
  'ariaLabel',
  'dismissLabel',
  'emptyMessage',
  'searchLabel',
  'triggerLabel',
  'pageLabel',
  'previousLabel',
  'nextLabel',
  'commitLabel',
  'fieldLabel',
  'showMoreLabel',
  'showLessLabel',
  'expandText',
  'collapseText',
  'separator',
  'code',
  'language',
  'empty',
  'description',
  'progressLabel',
  'skipLabel',
  'finishLabel',
]);
const limits = {
  value: [0, 100],
  length: [1, 12],
  lines: [1, 100],
  maxLines: [1, 100],
  pageCount: [1, 100],
  width: [1, 4096],
  height: [1, 4096],
  duration: [100, 60000],
  showAfterMs: [0, 60000],
};
const reserved = new Set([
  'open',
  'defaultOpen',
  'checked',
  'expanded',
  'autoStart',
  'autoPlay',
  'multiple',
  'ariaExpanded',
  'ariaPressed',
  'ariaHidden',
  'validating',
  'disabledDates',
  'unmountInactive',
]);
function properties(contract, props, prefix, native) {
  const fields = [];
  const members = ['designed', 'constrained', 'styled'].flatMap((k) => contract.props?.[k]?.members ?? []);
  // A variant can be declared on the contract without a separate prop member.
  for (const key of Object.keys(contract.variants ?? {})) {
    if (!members.some((m) => m.name === key)) members.push({ name: key });
  }
  for (const member of members) {
    const key = member.name;
    if (native && (Object.hasOwn(props, key) || key === 'defaultChecked')) continue;
    const type = member.propType?.kind ?? member.type;
    const options = contract.variants?.[key] ?? contract.types?.[member.propType?.to ?? member.type]?.values;
    const base = props[key] ?? member.default;
    const field = { key: prefix + key, label: title(key), description: member.description };
    const choice =
      Object.hasOwn(contract.variants ?? {}, key) ||
      !['type', 'as', 'target', 'rel', 'loading'].includes(key);
    if (choice && Array.isArray(options) && options.length && options.every((v) => typeof v === 'string')) {
      fields.push({ ...field, kind: 'choice', options, base: options.includes(base) ? base : undefined });
    } else if (type === 'boolean' && !reserved.has(key)) {
      fields.push({ ...field, kind: 'boolean', base: base === true });
    } else if (
      (type === 'number' || typeof base === 'number') &&
      Object.hasOwn(limits, key) &&
      (key !== 'value' || contract.name === 'Progress')
    ) {
      const [min, max] = limits[key];
      fields.push({ ...field, kind: 'number', min, max, base });
    } else if (
      (copy.has(key) || (contract.name === 'Avatar' && key === 'name')) &&
      (type === 'string' || typeof base === 'string')
    ) {
      const allowEmpty = contract.name === 'Image' && key === 'alt';
      fields.push({ ...field, kind: 'text', base, allowEmpty });
    }
  }
  return fields;
}

// Portable page nodes keep their existing fields and bindings. Only additional
// presentation overrides opt that instance into the Vue capability.
const nativeKeys = {
  Text: ['variant', 'size', 'weight'],
  Button: ['variant'],
  Field: ['name'],
  Input: ['name', 'placeholder'],
  Switch: ['name', 'defaultChecked'],
  Divider: [],
};
export function projectProperties(name, tree, contracts) {
  const rows = [];
  function row(key, label, depth, component) {
    const entity = { key, label, depth, component, fields: [] };
    rows.push(entity);
    return entity;
  }
  function visit(node, path, depth, slot) {
    if (Array.isArray(node)) {
      node.forEach((item, i) => visit(item, [...path, i], depth, slot ? slot + ' ' + (i + 1) : ''));
      return;
    }
    if (typeof node === 'string') {
      const key = path.join('/');
      const entry = row(key, slot || 'Text', depth, 'Text');
      entry.fields.push({ key, label: 'Content', kind: 'text', base: node });
      return;
    }
    if (!node || typeof node !== 'object') return;
    const [[ref, body]] = Object.entries(node);
    const [component, part] = ref.slice(5).split('.');
    const at = [...path, ref];
    const props = body.props ?? {};
    const entry = row(
      at.join('/'),
      slot && slot !== 'Content' ? slot : part ? title(part) : component,
      depth,
      ref.slice(5),
    );
    if (!part) {
      entry.fields = properties(contracts[component], props, entry.key + '/props/', false);
      // Data collections keep identifiers, destinations, values and counts intact.
      for (const key of ['options', 'steps', 'slides', 'pages', 'profile', 'author', 'stats']) {
        const data = props[key];
        if (!data || typeof data !== 'object') continue;
        for (const [index, item] of Object.entries(data)) {
          // The title and description slots address the first step. Keep one
          // control per value, including when opening a saved step address.
          if (component === 'Walkthrough' && key === 'steps' && index === '0') continue;
          const fields = [];
          const prefix = entry.key + '/props/' + key + '/' + index;
          if (typeof item === 'string' && ['slides', 'pages', 'options'].includes(key))
            fields.push({ key: prefix, label: 'Content', kind: 'text', base: item });
          if (item && typeof item === 'object') {
            for (const [prop, value] of Object.entries(item))
              if (['title', 'label', 'description', 'text'].includes(prop) && typeof value === 'string')
                fields.push({ key: prefix + '/' + prop, label: title(prop), kind: 'text', base: value });
          }
          if (
            !Array.isArray(data) &&
            typeof item === 'string' &&
            [
              'name',
              'handle',
              'username',
              'first_name',
              'last_name',
              'full_name',
              'occupation',
              'bio',
            ].includes(index)
          )
            entry.fields.push({
              key: prefix,
              label: title(index.replaceAll('_', ' ')),
              kind: 'text',
              base: item,
            });
          if (fields.length) row(prefix, title(key) + ' ' + (+index + 1), depth + 1, 'Item').fields = fields;
        }
      }
    }
    function child(label, value, keys) {
      if (typeof value === 'string') {
        const field = { key: keys.join('/'), label, kind: 'text', base: value };
        if (component === 'Walkthrough' && keys.at(-2) === 'slots') {
          const key = keys.at(-1);
          field.base = props.steps[0][key];
          field.alias = entry.key + '/props/steps/0/' + key;
          field.description = 'First step of the walkthrough';
        }
        entry.fields.push(field);
        if (!part && depth === 0)
          row(keys.join('/'), label, depth + 1, 'Text').fields = [entry.fields.at(-1)];
      } else visit(value, keys, depth + 1, label);
    }
    for (const [key, value] of Object.entries(body.slots ?? {})) {
      if (key !== 'footer') child(title(key), value, [...at, 'slots', key]);
    }
    if (props.children !== undefined) {
      const label = contracts[component]?.slots?.body && !part ? 'Body' : 'Content';
      const childPath = [...at, 'props', 'children'];
      if (Array.isArray(props.children)) visit(props.children, childPath, depth + 1, '');
      else child(label, props.children, childPath);
    }
    if (body.slots?.footer !== undefined) child('Footer', body.slots.footer, [...at, 'slots', 'footer']);
  }
  visit(tree, [], 0, '');
  const native = Object.hasOwn(nativeKeys, name)
    ? properties(contracts[name], Object.fromEntries(nativeKeys[name].map((k) => [k, true])), 'props/', true)
    : [];
  return { tree, rows, native };
}

export function fieldsFor(spec, native) {
  if (native) return spec.native;
  return spec.rows.flatMap((row) =>
    row.fields.flatMap((f) => (f.alias ? [f, { ...f, key: f.alias, alias: f.key }] : [f])),
  );
}
function ensure(condition) {
  if (!condition) throw Error('Unsupported FSDS property, slot or value. Check the component definition.');
}
export function validateEdits(spec, edits, native = false) {
  ensure(
    spec &&
      edits &&
      typeof edits === 'object' &&
      !Array.isArray(edits) &&
      Object.keys(edits).length === 2 &&
      edits.definition === spec.definition &&
      edits.values &&
      typeof edits.values === 'object' &&
      !Array.isArray(edits.values) &&
      Object.keys(edits.values).length,
  );
  const fields = fieldsFor(spec, native);
  for (const [key, value] of Object.entries(edits.values)) {
    const f = fields.find((field) => field.key === key);
    ensure(
      f &&
        (f.kind === 'choice'
          ? f.options.includes(value)
          : f.kind === 'text'
            ? typeof value === 'string' && (value.trim() || (f.allowEmpty && value === '')) && value.length <= 4096
            : f.kind === 'boolean'
              ? typeof value === 'boolean'
              : Number.isSafeInteger(value) && value >= f.min && value <= f.max),
    );
  }
}
export function changeProperty(spec, edits, op, native = false) {
  const field = fieldsFor(spec, native).find((f) => f.key === op.key);
  ensure(
    field &&
      (op.reset === true
        ? !Object.hasOwn(op, 'value')
        : Object.hasOwn(op, 'value') && op.value !== undefined),
  );
  const values = { ...edits?.values };
  if (field.alias) delete values[field.alias];
  if (op.reset === true || op.value === field.base) delete values[op.key];
  else values[op.key] = op.value;
  if (!Object.keys(values).length) return;
  const next = { definition: spec.definition, values };
  validateEdits(spec, next, native);
  return next;
}
export function materialize(spec, edits, native = false) {
  const tree = applyValues(spec, edits, native);
  if (edits && !native) {
    const tour = tree['fsds.Walkthrough'];
    if (tour) {
      for (const key of ['title', 'description']) {
        const path = 'fsds.Walkthrough/slots/' + key;
        if (Object.hasOwn(edits.values, path)) tour.props.steps[0][key] = tour.slots[key];
      }
    }
  }
  return tree;
}

export function applyValues(spec, edits, native = false) {
  if (!edits) return native ? {} : spec.tree;
  validateEdits(spec, edits, native);
  const tree = native ? { props: {} } : JSON.parse(JSON.stringify(spec.tree));
  for (const [path, value] of Object.entries(edits.values)) {
    const keys = path.split('/');
    const last = keys.pop();
    let target = tree;
    for (const key of keys) {
      if (key === 'props' && !Object.hasOwn(target, key)) target.props = {};
      target = target[key];
    }
    target[last] = value;
  }
  return native ? tree.props : tree;
}
