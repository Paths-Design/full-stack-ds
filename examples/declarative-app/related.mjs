// Public, read-only example rows. The offline document never receives a workspace,
// an account, or any of the server's editor operations.
function check(ok, message) {
  if (!ok) throw Error(message);
}
const own = (object, name) => Object.hasOwn(object, name);
const keysEqual = (value, keys) =>
  value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  Object.keys(value).length === keys.length &&
  keys.every((key) => own(value, key));
const slug = (value) => typeof value === 'string' && /^[a-z0-9][a-z0-9-]*$/.test(value);
const identifier = (value) =>
  typeof value === 'string' &&
  /^[a-z]+$/.test(value) &&
  !['constructor', 'owner', 'account', 'revision', 'id', 'parentlabel'].includes(value);

export function childrenOf(primary, resources) {
  const options = [];
  for (const [name, def] of Object.entries(resources)) {
    const chain = new Set();
    const params = [];
    let family = name;
    while (family !== primary) {
      check(
        identifier(family) && !chain.has(family) && own(resources, family),
        'Invalid related resource chain',
      );
      chain.add(family);
      const { parent, parentParam } = resources[family];
      check(identifier(parentParam) && !params.includes(parentParam), 'Invalid related parameter');
      params.unshift(parentParam);
      family = parent;
    }
    const fields = Object.keys(def.fields);
    check(
      name !== primary &&
        def.permissions.read === 'owner' &&
        fields.length &&
        fields.every(
          (key) =>
            identifier(key) &&
            !params.includes(key) &&
            ['date', 'text', 'boolean'].includes(def.fields[key].type),
        ),
      'Invalid related fields or permissions',
    );
    options.push({
      resource: name,
      parent: def.parent,
      param: def.parentParam,
      params,
      columns: [...fields, 'id', ...params],
    });
  }
  return options;
}

// The complete ordered parameter tuple is the identity. Local IDs may recur
// in another branch and hyphens inside IDs must not collapse two paths.
const tuple = (parts) => parts.map((value) => value.length + '-' + value).join('-');
export const rowKey = (keys, row) => tuple(keys.map((key) => row[key]));
const concrete = (entry, row) =>
  'related-' + tuple([entry.page.name, ...entry.params.map((key) => row[key]), row.id]);

export function publicRows(def, option, rows, parents) {
  const result = [];
  const seen = new Set();
  const keys = [...option.params, 'id'];
  check(Array.isArray(rows), 'Expected example rows');
  for (const row of rows) {
    check(
      keysEqual(row, option.columns) && keys.every((key) => slug(row[key])),
      'Invalid example columns or ids',
    );
    const id = rowKey(keys, row);
    check(!seen.has(id), 'Duplicate example identity');
    seen.add(id);
    check(parents.has(rowKey(option.params, row)), 'Unknown example parent');
    const display = { ...row };
    for (const [key, rule] of Object.entries(def.fields)) {
      const value = row[key];
      if (rule.type === 'boolean') {
        check(typeof value === 'boolean', 'Invalid example boolean');
        display[key] = rule.labels?.[value] ?? String(value);
      } else {
        check(
          typeof value === 'string' &&
            value.trim() &&
            (rule.type === 'date'
              ? /^\d{4}-\d{2}-\d{2}$/.test(value) &&
                Number.isFinite(Date.parse(value)) &&
                new Date(value).toISOString().slice(0, 10) === value
              : value.length <= rule.max),
          'Invalid example field',
        );
      }
    }
    result.push(display);
  }
  return result;
}

export function linkParams(keys, parentKey) {
  return Object.fromEntries(
    keys.map((key) => [key, '{{' + (key === 'id' && parentKey ? parentKey : key) + '}}']),
  );
}

// Resolve a page and each of its immediate repeats in distinct scopes.
// Child data never becomes input to a second interpolation pass.
export function detailGraph(source, primaryRows, bind, mode = 'data') {
  const related = source.related ?? [];
  const templates = Array.isArray(source.detail) ? source.detail : [source.detail];
  const entries = templates.map((page) => ({
    page,
    resource: source.collection.resource,
    params: [],
    columns: Object.keys(source.collection.columns),
    rows: primaryRows,
  }));
  const sample = (columns) => Object.fromEntries(columns.map((key) => [key, 'sample']));
  for (const item of related) {
    const parent = entries.find((entry) => entry.page.name === item.parentPage);
    check(
      parent &&
        parent.resource === item.parent &&
        identifier(item.param) &&
        !parent.params.includes(item.param) &&
        JSON.stringify(item.params) === JSON.stringify([...parent.params, item.param]),
      'Invalid related page ancestry',
    );
    const visible = new Set(parent.rows.map((row) => rowKey([...parent.params, 'id'], row)));
    const rows =
      typeof mode === 'number'
        ? item.params.length <= mode
          ? [sample(item.columns)]
          : []
        : item.rows.filter((row) => visible.has(rowKey(item.params, row)));
    entries.push({ ...item, rows, parentEntry: parent });
  }
  function resolve(page, entry, row) {
    const children = entries.filter((candidate) => candidate.parentEntry === entry);
    function walk(node, context, child) {
      if (own(node, 'fsds.Stack')) {
        const stack = node['fsds.Stack'];
        const items = stack.props.children.flatMap((part) => {
          if (!own(part, '$each')) return [walk(part, context, child)];
          const target = children.find((next) => next.page.name === part.destination);
          check(
            !child && target && keysEqual(part, ['$each', 'empty', 'destination']),
            'Invalid related repeat',
          );
          const matches = target.rows.filter(
            (item) => rowKey(target.params, item) === rowKey([...entry.params, 'id'], row),
          );
          return matches.length
            ? matches.map((item) => walk(part.$each, item, target))
            : [bind(part.empty, {})];
        });
        return { ...node, 'fsds.Stack': { ...stack, props: { ...stack.props, children: items } } };
      }
      const button = node['fsds.Button'];
      if (!button?.goto) return bind(node, context);
      const up = !child && entry.parentEntry && button.goto === entry.parentPage;
      const target = up ? entry.parentEntry : child;
      if (target && button.goto === target.page.name) {
        const expected = linkParams([...target.params, 'id'], up && entry.param);
        check(
          keysEqual(button.params, Object.keys(expected)) &&
            Object.keys(expected).every((key) => button.params[key] === expected[key]),
          'Invalid related link parameters',
        );
        const { params, goto, ...body } = button;
        const values = bind(params, context);
        const name = target.parentEntry ? concrete(target, values) : bind(goto, values);
        return { ...node, 'fsds.Button': { ...bind(body, context), goto: name } };
      }
      check(
        !own(button, 'params') &&
          !related.some((item) => item.page.name === button.goto) &&
          !button.goto.startsWith('related-'),
        'Out-of-scope related link',
      );
      return bind(node, context);
    }
    return {
      ...page,
      name: entry.parentEntry ? concrete(entry, row) : bind(page.name, row),
      description: bind(page.description, row),
      tree: walk(page.tree, row),
    };
  }
  return {
    pages: () => entries.flatMap((entry) => entry.rows.map((row) => resolve(entry.page, entry, row))),
    frame(page) {
      const entry = entries.find((item) => item.page.name === page.name);
      const first = entry.rows[0];
      return { resolved: resolve(page, entry, first ?? sample(entry.columns)), present: !!first };
    },
  };
}
