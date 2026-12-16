// The web adapter owns the HTML vocabulary. The motion/visual graph only sees stable node IDs.
export const elements = {
  frame: ['section', 'article', 'aside', 'nav', 'header', 'footer', 'div'],
  text: ['span', 'p', 'h1', 'h2', 'h3', 'h4', 'h5', 'h6', 'small', 'strong', 'em', 'blockquote'],
  button: ['button'],
};

export function elementFor(type, tag) {
  if (!Object.hasOwn(elements, type)) throw Error('Unsupported layer type');
  const allowed = elements[type];
  if (tag === undefined) return allowed[0];
  if (!allowed.includes(tag)) throw Error('Unsupported HTML element for ' + type);
  return tag;
}
