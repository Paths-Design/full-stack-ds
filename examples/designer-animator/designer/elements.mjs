import { descriptor } from './variants.mjs';
// The web adapter owns the HTML vocabulary. The motion/visual graph only sees stable node IDs.
export const elements = {
  frame: ['section', 'article', 'aside', 'nav', 'header', 'footer', 'div'],
  text: ['span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'small', 'strong', 'em', 'blockquote'],
};

export function elementFor(type, tag) {
  const spec = descriptor(type);
  const allowed = spec ? [spec.tag] : Object.hasOwn(elements, type) ? elements[type] : null;
  if (!allowed) throw Error('Unsupported layer type');
  if (tag === undefined) return allowed[0];
  if (!allowed.includes(tag)) throw Error('Unsupported HTML element for ' + type);
  return tag;
}
