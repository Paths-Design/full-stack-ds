import { elementFor } from './elements.mjs';

// Both renderers use the same physical units. No user text is inserted as markup,
// an expression, or a CSS value. Only admitted IDs, numbers and RGB hex enter styles.
export function style(l) {
  const box = {
    position: l.type === 'frame' ? 'relative' : 'absolute',
    left: l.x + 'px',
    top: l.y + 'px',
    opacity: String(l.opacity / 100),
    display: l.visible ? 'block' : 'none',
  };
  if (l.type === 'frame')
    return {
      ...box,
      width: l.width + 'px',
      height: l.height + 'px',
      overflow: 'hidden',
      'border-radius': l.radius + 'px',
      background: l.color,
      'font-family': 'system-ui, sans-serif',
      'font-size': '16px',
      color: '#000000',
      'line-height': 'normal',
      'color-scheme': 'light',
    };
  if (l.type === 'text')
    return {
      ...box,
      ...(l.element && l.element !== 'span' ? { margin: '0', 'font-style': 'normal' } : {}),
      'font-size': l.size + 'px',
      'font-weight': l.size >= 28 ? '650' : '400',
      'letter-spacing': l.size >= 28 ? '-0.035em' : 'normal',
      'line-height': '1.2',
      'white-space': 'pre',
      color: l.color,
    };
  return {
    ...box,
    width: 'max-content',
    '--fsds-button-design-root-background-fill': l.color,
    '--fsds-button-design-root-border-color': l.color,
    '--fsds-button-design-root-foreground-color': '#ffffff',
  };
}
export function emit(view) {
  const [frame, ...layers] = view.layers;
  const copy = Object.fromEntries(layers.map((l) => [l.id, l.content]));
  const out = [
    '<script setup>',
    "import Button from '@fsds/Button.vue'",
    "import '@fsds/tokens.css'",
    "import '@fsds/Button.css'",
    "defineEmits(['action'])",
    'const copy = ' + JSON.stringify(copy, null, 2).replaceAll('<', '\\u003c'),
    '</script>',
    '',
    '<template>',
  ];
  const attrs = (l) =>
    'data-node="' +
    l.id +
    '" style="' +
    Object.entries(style(l))
      .map(([k, v]) => k + ': ' + v)
      .join('; ') +
    '"';
  if (frame) {
    const root = elementFor('frame', frame.element);
    out.push('  <' + root + ' ' + attrs(frame) + '>');
    for (const l of layers) {
      const text = "{{ copy['" + l.id + "'] }}";
      const tag = elementFor(l.type, l.element);
      if (l.type === 'text') out.push('    <' + tag + ' ' + attrs(l) + '>' + text + '</' + tag + '>');
      else
        out.push(
          '    <div ' + attrs(l) + '>',
          '      <Button variant="primary"' +
            (l.disabled ? ' disabled' : '') +
            " @click=\"$emit('action', '" +
            l.id +
            '\')">' +
            text +
            '</Button>',
          '    </div>',
        );
    }
    out.push('  </' + root + '>');
  } else out.push('  <section />');
  return [...out, '</template>', ''].join('\n');
}
