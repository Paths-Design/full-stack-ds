// Authored Vue layout values stay distinct from component token bindings.
export const semanticElements = {
  'fsds.Text': ['p', 'span', 'div', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6'],
  'fsds.Stack': ['div', 'section', 'article', 'aside', 'header', 'footer', 'main', 'nav'],
};
const generic = new Set([
  'name',
  'hidden',
  'locked',
  'opacity',
  'width',
  'widthValue',
  'height',
  'heightValue',
  'position',
  'x',
  'y',
]);
const stack = new Set(['layout', 'gap', 'padding', 'radius', 'align']);
const record = (value) =>
  value &&
  typeof value === 'object' &&
  !Array.isArray(value) &&
  [null, Object.prototype].includes(Object.getPrototypeOf(value));
function requireDesign(ok) {
  if (!ok) throw Error('Unsupported layer design property or value.');
}
const number = (value, min, max, integer = true) =>
  typeof value === 'number' &&
  Number.isFinite(value) &&
  (!integer || Number.isInteger(value)) &&
  value >= min &&
  value <= max;
export function validateDesign(ref, design) {
  requireDesign(typeof ref === 'string' && (/^fsds\.[A-Z][A-Za-z0-9]*$/.test(ref) || ref === 'app.Panorama'));
  if (design === undefined) return;
  requireDesign(record(design) && Object.keys(design).length > 0);
  for (const [key, value] of Object.entries(design)) {
    requireDesign(
      generic.has(key) || (key === 'as' && semanticElements[ref]) || (ref === 'fsds.Stack' && stack.has(key)),
    );
    switch (key) {
      case 'name':
        requireDesign(
          typeof value === 'string' &&
            value.trim().length > 0 &&
            value.length <= 120 &&
            Array.from(value).every((character) => character.charCodeAt(0) >= 32),
        );
        break;
      case 'hidden':
      case 'locked':
        requireDesign(typeof value === 'boolean');
        break;
      case 'opacity':
        requireDesign(number(value, 0, 1, false));
        break;
      case 'as':
        requireDesign(semanticElements[ref].includes(value));
        break;
      case 'width':
      case 'height':
        requireDesign(['hug', 'fill', 'fixed'].includes(value));
        break;
      case 'widthValue':
      case 'heightValue':
        requireDesign(number(value, 1, 8192));
        break;
      case 'layout':
        requireDesign(['auto', 'free'].includes(value));
        break;
      case 'align':
        requireDesign(['start', 'center', 'end', 'stretch'].includes(value));
        break;
      case 'gap':
      case 'padding':
      case 'radius':
        requireDesign(number(value, 0, 2048));
        break;
      case 'position':
        requireDesign(['flow', 'absolute'].includes(value));
        break;
      case 'x':
      case 'y':
        requireDesign(number(value, -32768, 32768));
        break;
      default:
        requireDesign(false);
    }
  }
}
export function changeDesign(ref, previous, op) {
  validateDesign(ref, previous);
  requireDesign(record(op) && typeof op.key === 'string');
  const keys = Object.keys(op).sort().join(' ');
  requireDesign(keys === 'key value' || (keys === 'key reset' && op.reset === true));
  // Reset must receive the same key validation as setting a value.
  requireDesign(
    generic.has(op.key) ||
      (op.key === 'as' && semanticElements[ref]) ||
      (ref === 'fsds.Stack' && stack.has(op.key)),
  );
  const next = { ...previous };
  if (op.reset === true) delete next[op.key];
  else next[op.key] = op.value;
  if (!Object.keys(next).length) return;
  validateDesign(ref, next);
  return next;
}
export function layerAttributes(ref, design, freeParent = false) {
  validateDesign(ref, design);
  if (!design && !freeParent) return {};
  const d = design ?? {};
  const style = {};
  if (d.opacity !== undefined) style.opacity = d.opacity;
  for (const axis of ['width', 'height']) {
    if (d[axis])
      style[axis] =
        d[axis] === 'fixed'
          ? (d[axis + 'Value'] ?? (axis === 'width' ? 240 : 160)) + 'px'
          : d[axis] === 'fill'
            ? '100%'
            : axis === 'width'
              ? 'fit-content'
              : 'auto';
  }
  if (d.layout === 'free')
    Object.assign(style, {
      position: 'relative',
      display: 'block',
      minHeight: d.height === 'fixed' ? '0px' : '160px',
    });
  if (d.gap !== undefined) style.gap = d.gap + 'px';
  if (d.padding !== undefined) style.padding = d.padding + 'px';
  if (d.radius !== undefined) style.borderRadius = d.radius + 'px';
  if (d.align)
    style.alignItems = { start: 'flex-start', end: 'flex-end', center: 'center', stretch: 'stretch' }[
      d.align
    ];
  if (d.position === 'absolute' || (freeParent && d.position !== 'flow'))
    Object.assign(style, { position: 'absolute', left: (d.x ?? 0) + 'px', top: (d.y ?? 0) + 'px' });
  if (d.hidden) style.display = 'none';
  return { ...(d.as ? { as: d.as } : {}), ...(Object.keys(style).length ? { style } : {}) };
}
