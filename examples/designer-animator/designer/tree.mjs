import { descriptor } from './variants.mjs';
// The projected view is preorder. The document's ordered child edges own parentage.
export function children(layers, id) {
  return layers.filter((l) => l.parentId === id);
}
export function ancestors(layers, layer) {
  const result = [];
  while (layer?.parentId) {
    layer = layers.find((l) => l.id === layer.parentId);
    if (!layer || result.includes(layer)) throw Error('Unsupported parent chain');
    result.push(layer);
  }
  return result;
}
export function locked(layers, l) {
  return !!l && (l.locked || ancestors(layers, l).some((a) => a.locked));
}
export function preorder(layers) {
  const output = [];
  function visit(l) {
    if (output.includes(l)) throw Error('Unsupported cycle');
    output.push(l);
    for (const child of children(layers, l.id)) visit(child);
  }
  if (layers.length) visit(layers[0]);
  if (output.length !== layers.length) throw Error('Unsupported frame hierarchy');
  return output;
}
export function flows(frame) {
  return (
    !!descriptor(frame?.type)?.slot || frame?.direction === 'horizontal' || frame?.direction === 'vertical'
  );
}
