// Editable source stays intact. Expansion and pointer evaluation happen in a separate projection.
const object = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const own = Object.hasOwn;
const token = (x) => object(x) && (own(x, '$value') || own(x, '$ref'));
const alias = (x) => typeof x === 'string' && /^\{[^{}]+\}$/.test(x);
const fail = (path, message) => {
  throw Error(path + ': ' + message);
};
const finite = Number.isFinite;

const composites = {
  border: { color: 'color', width: 'dimension', style: 'strokeStyle' },
  transition: { duration: 'duration', delay: 'duration', timingFunction: 'cubicBezier' },
  shadow: {
    color: 'color',
    offsetX: 'dimension',
    offsetY: 'dimension',
    blur: 'dimension',
    spread: 'dimension',
  },
  typography: {
    fontFamily: 'fontFamily',
    fontSize: 'dimension',
    fontWeight: 'fontWeight',
    letterSpacing: 'dimension',
    lineHeight: 'number',
  },
};

function valid(type, v) {
  if (type === 'shadow' && Array.isArray(v)) return v.length && v.every((x) => valid('shadow', x));
  if (own(composites, type))
    return object(v) && Object.entries(composites[type]).every(([k, t]) => valid(t, v[k]));
  switch (type) {
    case 'number':
      return finite(v);
    case 'duration':
    case 'dimension':
      return (
        object(v) && finite(v.value) && (type === 'duration' ? ['ms', 's'] : ['px', 'rem']).includes(v.unit)
      );
    case 'cubicBezier':
      return Array.isArray(v) && v.length === 4 && v.every(finite) && [v[0], v[2]].every(unit);
    case 'color':
      return (
        object(v) &&
        v.colorSpace === 'srgb' &&
        Array.isArray(v.components) &&
        v.components.length === 3 &&
        v.components.every(unit) &&
        (v.alpha === undefined || unit(v.alpha))
      );
    case 'strokeStyle':
      return ['solid', 'dashed', 'dotted', 'double', 'groove', 'ridge', 'outset', 'inset'].includes(v);
    case 'fontFamily':
      return [v].flat().length > 0 && [v].flat().every((s) => typeof s === 'string' && s.length);
    case 'fontWeight':
      return finite(v) && v >= 1 && v <= 1000;
    case 'gradient':
      return (
        Array.isArray(v) &&
        v.length &&
        v.every((x) => object(x) && valid('color', x.color) && unit(x.position))
      );
    default:
      return false;
  }
}
const unit = (x) => finite(x) && x >= 0 && x <= 1;

function merge(a, b) {
  if (!object(a) || !object(b) || token(a) || token(b)) return structuredClone(b);
  return {
    ...a,
    ...Object.fromEntries(
      Object.entries(b).map(([key, v]) => [
        key,
        own(a, key) && !key.startsWith('$') ? merge(a[key], v) : structuredClone(v),
      ]),
    ),
  };
}

export function resolveTokens(source) {
  const expanding = new Set();
  const groups = new Map();
  function expand(g, path) {
    if (!object(g) || token(g)) fail(path, 'expected group');
    if (expanding.has(g)) fail(path, 'group extension cycle');
    if (groups.has(g)) return groups.get(g);
    expanding.add(g);
    let base = {};
    if (own(g, '$extends')) {
      if (!alias(g.$extends)) fail(path, 'malformed group extension');
      const parent = g.$extends
        .slice(1, -1)
        .split('.')
        .reduce((o, k) => (object(o) && own(o, k) ? o[k] : null), source);
      if (!object(parent) || token(parent)) fail(path, 'group extension target must be a group');
      base = expand(parent, g.$extends);
    }
    const entries = Object.entries(g).map(([key, v]) => {
      if (key.startsWith('$') && key !== '$root') {
        if (!['$type', '$extends', '$description', '$extensions', '$deprecated'].includes(key))
          fail(path, 'unsupported metadata ' + key);
        return [key, v];
      }
      const child = path ? path + '.' + key : key;
      if (!key || /[.{}]/.test(key)) fail(path, 'invalid name ' + key);
      if (token(v)) {
        if ((own(v, '$ref') && own(v, '$value')) || Object.keys(v).some((k) => !k.startsWith('$')))
          fail(child, 'ambiguous token');
        return [key, v];
      }
      if (key === '$root') fail(child, 'expected root token');
      return [key, expand(v, child)];
    });
    expanding.delete(g);
    const result = merge(base, Object.fromEntries(entries));
    groups.set(g, result);
    return result;
  }
  const tree = expand(source, '');
  const entries = new Map();
  function collect(g, path, type) {
    type = g.$type ?? type;
    if (token(g)) {
      if (typeof type !== 'string') fail(path, 'missing type');
      entries.set(path, { type, g });
    } else
      for (const [key, v] of Object.entries(g))
        if (!key.startsWith('$') || key === '$root') collect(v, path ? path + '.' + key : key, type);
  }
  collect(tree, '');
  const resolved = new Map(),
    active = new Set();
  function pointer(ref, path, type) {
    if (typeof ref !== 'string' || !ref.startsWith('#/') || /~(?![01])/.test(ref))
      fail(path, 'malformed pointer');
    const parts = ref
      .slice(2)
      .split('/')
      .map((s) => s.replaceAll('~1', '/').replaceAll('~0', '~'));
    const boundary = parts.indexOf('$value');
    if (boundary < 1) fail(path, 'unsupported pointer ' + ref);
    const target = parts.slice(0, boundary).join('.');
    let v = lookup(target, path, boundary === parts.length - 1 ? type : undefined);
    for (const k of parts.slice(boundary + 1)) {
      if ((!object(v) && !Array.isArray(v)) || !own(v, k) || (Array.isArray(v) && !/^([1-9]\d*|0)$/.test(k)))
        fail(path, 'missing pointer ' + ref);
      v = v[k];
    }
    return v;
  }
  function evaluate(v, path, type) {
    if (alias(v)) return lookup(v.slice(1, -1), path, type);
    if (Array.isArray(v))
      return v.map((x, i) => evaluate(x, path + '[' + i + ']', type === 'shadow' ? type : undefined));
    if (!object(v)) return v;
    if (own(v, '$ref')) return pointer(v.$ref, path, type);
    return Object.fromEntries(
      Object.entries(v).map(([key, x]) => [key, evaluate(x, path + '.' + key, composites[type]?.[key])]),
    );
  }
  function lookup(target, path, expected) {
    if (!entries.has(target)) fail(path, 'missing target ' + target);
    const { type, g } = entries.get(target);
    if (expected && expected !== type)
      fail(path, 'reference ' + target + ' has type ' + type + ', expected ' + expected);
    if (active.has(target)) fail(path, 'reference cycle ' + target);
    if (!resolved.has(target)) {
      active.add(target);
      const value = own(g, '$ref') ? pointer(g.$ref, target, type) : evaluate(g.$value, target, type);
      if (!valid(type, value)) fail(target, 'invalid or unsupported ' + type);
      resolved.set(target, { type, value });
      active.delete(target);
    }
    return structuredClone(resolved.get(target).value);
  }
  for (const path of entries.keys()) lookup(path, path);
  return resolved;
}

export class TokenDocument {
  #source;
  #revision = 0;
  #stages = new WeakMap();
  constructor(source) {
    resolveTokens(source);
    this.#source = structuredClone(source);
  }
  get revision() {
    return this.#revision;
  }
  exportSource() {
    return structuredClone(this.#source);
  }
  resolve() {
    return resolveTokens(this.#source);
  }
  replaceValue(path, value) {
    const copy = this.exportSource();
    const target = path.split('.').reduce((o, k) => (object(o) && own(o, k) ? o[k] : null), copy);
    if (!token(target) || !own(target, '$value')) fail(path, 'expected authored value');
    target.$value = structuredClone(value);
    resolveTokens(copy);
    this.#source = copy;
    this.#revision++;
  }
  stageImport(source) {
    const current = this.resolve();
    const collisions = [...resolveTokens(source).keys()].filter((p) => current.has(p));
    const candidate = merge(this.#source, source);
    const after = resolveTokens(candidate);
    for (const path of current.keys()) if (!after.has(path)) fail(path, 'structural collision');
    const stage = Object.freeze({ revision: this.revision, collisions: Object.freeze(collisions) });
    this.#stages.set(stage, candidate);
    return stage;
  }
  applyImport(stage, action) {
    if (!this.#stages.has(stage) || stage.revision !== this.revision)
      fail('import', 'unknown or stale stage');
    if (!['cancel', 'replace'].includes(action)) fail('import', 'explicit decision required');
    if (action === 'replace') {
      this.#source = this.#stages.get(stage);
      this.#revision++;
    }
    this.#stages.delete(stage);
  }
}
