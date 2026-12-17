// Portable data checks. Only a host-supplied catalog can authorize a design slot.
const palette = [
  'accent',
  'surface',
  'ink',
  'contrast',
  'muted',
  'line',
  'paper',
  'sky',
  'sun',
  'far',
  'mid',
  'near',
  'pine',
];
const layout = ['controlRadius', 'radius', 'gap', 'tight', 'padding', 'inline', 'headline'];
export const tokenKeys = (type) => (type === 'color' ? palette : type === 'dimension' ? layout : []);
const source = (type) => (type === 'color' ? 'project.palette' : 'project.layout');
const record = (x) => x && typeof x === 'object' && !Array.isArray(x);
const keys = (v, fields) =>
  record(v) &&
  Object.keys(v).sort().join(' ') === fields &&
  fields.split(' ').every((k) => Object.hasOwn(v, k));
function ensure(ok) {
  if (!ok) throw Error('Unsupported component design binding or token value');
}
const hex = (value) => typeof value === 'string' && /^#[\da-f]{6}$/i.test(value);
const size = (value) => Number.isSafeInteger(value) && value >= 0 && value <= 2048;
export function referenceBinding(valueType, path) {
  ensure(tokenKeys(valueType).includes(path));
  return { kind: 'token', valueType, sourceId: source(valueType), path };
}
export function literalBinding(valueType, raw) {
  ensure(valueType === 'color' ? hex(raw) : valueType === 'dimension' && size(raw));
  const value =
    valueType === 'dimension'
      ? { value: raw, unit: 'px' }
      : {
          colorSpace: 'srgb',
          components: [1, 3, 5].map((i) => parseInt(raw.slice(i, i + 2), 16) / 255),
          alpha: 1,
        };
  return { kind: 'literal', valueType, value };
}
export function validateBindings(spec, bindings) {
  ensure(record(bindings) && Object.keys(bindings).length);
  for (const [slot, b] of Object.entries(bindings)) {
    const field = spec?.design?.find((f) => f.slot === slot);
    ensure(field && record(b) && field.valueType === b.valueType);
    if (b.kind === 'token') {
      ensure(
        keys(b, 'kind path sourceId valueType') &&
          b.sourceId === source(b.valueType) &&
          tokenKeys(b.valueType).includes(b.path),
      );
    } else {
      ensure(b.kind === 'literal' && keys(b, 'kind value valueType'));
      const v = b.value;
      if (b.valueType === 'dimension') ensure(keys(v, 'unit value') && size(v.value) && v.unit === 'px');
      else
        ensure(
          keys(v, 'alpha colorSpace components') &&
            v.colorSpace === 'srgb' &&
            v.alpha === 1 &&
            Array.isArray(v.components) &&
            v.components.length === 3 &&
            v.components.every((c) => Number.isFinite(c) && c >= 0 && c <= 1),
        );
    }
  }
}
export function bindingValue(b, theme, layout) {
  if (b.kind === 'token') {
    const value = (b.valueType === 'color' ? theme : layout)[b.path];
    ensure(b.valueType === 'color' ? hex(value) : size(value));
    return value;
  }
  return b.valueType === 'dimension'
    ? b.value.value
    : '#' +
        b.value.components
          .map((c) =>
            Math.round(c * 255)
              .toString(16)
              .padStart(2, '0'),
          )
          .join('');
}
export function changeShared({ themes, layout }, op) {
  const { sourceId, path, mode, value } = op;
  ensure(mode === 'day' || mode === 'night' || (mode === undefined && sourceId === 'project.layout'));
  if (sourceId === 'project.palette') {
    ensure(palette.includes(path) && Object.hasOwn(themes[mode], path) && hex(value));
    return { layout, themes: { ...themes, [mode]: { ...themes[mode], [path]: value } } };
  }
  ensure(
    sourceId === 'project.layout' &&
      tokenKeys('dimension').includes(path) &&
      Object.hasOwn(layout, path) &&
      size(value) &&
      value > 0,
  );
  return { themes, layout: { ...layout, [path]: value } };
}
