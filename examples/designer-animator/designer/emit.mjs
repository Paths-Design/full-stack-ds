import { children, flows } from './tree.mjs';
import { checkButton } from './variants.mjs';
import { elementFor } from './elements.mjs';

// Both renderers use the same physical units. No user text is inserted as markup,
// an expression, or a CSS value. Only admitted IDs, numbers and RGB hex enter styles.
export function style(l, parent) {
  const box = {
    position: !parent ? 'relative' : 'absolute',
    left: l.x + 'px',
    top: l.y + 'px',
    opacity: String(l.opacity / 100),
    display: l.visible ? 'block' : 'none',
  };
  if (flows(parent)) {
    delete box.left;
    delete box.top;
    box.position = 'relative';
    box.flex = '0 0 auto';
  }
  if (flows(l) && l.visible) delete box.display;
  if (l.type === 'frame')
    return {
      ...box,
      ...(flows(l)
        ? {
            padding: l.padding + 'px',
            gap: l.gap + 'px',
            'align-items': 'flex-start',
            'justify-content': l.distribution === 'start' ? 'flex-start' : 'space-between',
          }
        : {}),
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
    ...(l.variant && l.variant !== 'primary'
      ? {}
      : {
          '--fsds-button-design-root-background-fill': l.color,
          '--fsds-button-design-root-border-color': l.color,
          '--fsds-button-design-root-foreground-color': '#ffffff',
        }),
  };
}
export function emit(view) {
  const [frame, ...layers] = view.layers;
  const copy = Object.fromEntries(layers.map((l) => [l.id, l.content]));
  const out = [
    '<script setup>',
    ...(view.layers.some(flows) ? ["import Stack from '@fsds/Stack.vue'"] : []),
    "import Button from '@fsds/Button.vue'",
    "import '@fsds/tokens.css'",
    "import '@fsds/Button.css'",
    "defineEmits(['action'])",
    'const copy = ' + JSON.stringify(copy, null, 2).replaceAll('<', '\\u003c'),
    '</script>',
    '',
    '<template>',
  ];
  const attrs = (l, parent) =>
    'data-node="' +
    l.id +
    '" style="' +
    Object.entries(style(l, parent))
      .map(([k, v]) => k + ': ' + v)
      .join('; ') +
    '"';
  function render(l, parent, indent) {
    const tag = elementFor(l.type, l.element);
    const a = attrs(l, parent);
    const text = "{{ copy['" + l.id + "'] }}";
    if (l.type === 'frame') {
      const open = flows(l) ? '<Stack as="' + tag + '" variant="' + l.direction + '"' : '<' + tag;
      out.push(indent + open + ' ' + a + '>');
      for (const item of children(layers, l.id)) render(item, l, indent + '  ');
      out.push(indent + '</' + (flows(l) ? 'Stack' : tag) + '>');
    } else if (l.type === 'text') out.push(indent + '<' + tag + ' ' + a + '>' + text + '</' + tag + '>');
    else {
      checkButton(l);
      out.push(
        indent + '<div ' + a + '>',
        indent +
          '  <Button variant="' +
          l.variant +
          '"' +
          (l.size === 'medium' ? '' : ' size="' + l.size + '"') +
          (l.disabled ? ' disabled' : '') +
          " @click=\"$emit('action', '" +
          l.id +
          '\')">' +
          text +
          '</Button>',
        indent + '</div>',
      );
    }
  }
  if (frame) render(frame, undefined, '  ');
  else out.push('  <section />');
  return [...out, '</template>', ''].join('\n');
}
