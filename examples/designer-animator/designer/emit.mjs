import { children, flows } from './tree.mjs';
import { checkInstance, descriptor, canPaint } from './variants.mjs';
import { elementFor } from './elements.mjs';
import { starters } from '../../declarative-app/starters.mjs';
import { applyValues, materialize } from '../../declarative-app/properties.mjs';
import { bindingStyle } from '../../declarative-app/bindings.mjs';
import { createStarter } from '../../declarative-app/vue/starter-runtime.mjs';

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
      'white-space': descriptor(parent?.type)?.slot ? 'pre-wrap' : 'pre',
      ...(descriptor(parent?.type)?.slot ? { 'overflow-wrap': 'anywhere' } : {}),
      color: l.color,
    };
  const spec = descriptor(l.type);
  if (l.widthMode === 'fill') {
    box['min-width'] = '0';
    if (parent?.direction === 'horizontal') box.flex = '1 1 0px';
    else box.width = '100%';
  } else box.width = l.widthMode === 'fixed' ? l.fixedWidth + 'px' : 'max-content';
  // Percentage-sized roots such as Divider and Skeleton collapse inside a
  // max-content box. Give the composition a bounded canvas on both surfaces.
  if (spec?.preset && !stretches(l)) {
    box.width = 'min(320px, 100%)';
    box['overflow-wrap'] = 'anywhere';
  }
  if (spec?.slot)
    Object.assign(box, {
      'overflow-wrap': 'anywhere',
      'max-width': l.widthMode === 'fixed' ? 'none' : '100%',
    });
  if (canPaint(l))
    Object.assign(box, {
      '--fsds-button-design-root-background-fill': l.color,
      '--fsds-button-design-root-border-color': l.color,
      '--fsds-button-design-root-foreground-color': '#ffffff',
    });
  return box;
}
// The actual control must fill the measured node, including its interactive surface.
export const stretches = (layer) => layer.widthMode === 'fixed' || layer.widthMode === 'fill';
export function emit(view) {
  return renderExport(view, createStarter.toString(), materialize);
}

export function matchesEmbeddedRenderer(view, code, factory, adapter) {
  if (adapter !== undefined) return renderExport(view, factory, materialize, adapter) === code;
  if (view.layers.some((l) => l.bindings)) return false;
  return renderExport(view, factory, applyValues) === code;
}

function renderExport(view, factory, resolveTree, adapter) {
  const [frame, ...layers] = view.layers;
  const copy = Object.fromEntries(layers.map((l) => [l.id, l.content]));
  const names = new Set();
  const presets = new Set(view.layers.map((l) => descriptor(l.type)?.preset).filter(Boolean));
  const bound = layers.filter((l) => l.bindings);
  const palette = (mode) =>
    JSON.stringify(
      Object.fromEntries(
        bound.map((l) => [
          l.id,
          bindingStyle(
            descriptor(l.type).name,
            l.bindings,
            view.appearance.themes[mode],
            view.appearance.layout,
          ),
        ]),
      ),
    );
  const paint = (id) => "(appearanceProps.theme === 'night' ? night : day)['" + id + "']";
  const customized = new Map();
  for (const layer of layers)
    if (layer.edits || (descriptor(layer.type)?.preset && layer.bindings)) {
      const name = descriptor(layer.type).preset;
      customized.set(layer.id, {
        name,
        boundId: layer.bindings && layer.id,
        tag: 'Instance' + customized.size,
        tree: { [name]: resolveTree(starters[name], layer.edits) },
      });
    }
  for (const l of view.layers) {
    const spec = descriptor(l.type);
    if (l.type === 'frame' && flows(l)) names.add('Stack');
    if (spec && !spec.preset) {
      names.add(spec.name);
      if (spec.title) names.add(spec.title);
      if (spec.slot) names.add(spec.slot.component);
    }
  }
  const out = [
    ...(view.target ? ['<script>', 'export const designRevision = ' + view.revision, '</script>'] : []),
    '<script setup>',
    ...(view.target
      ? [
          ...(names.size ? ['import { ' + [...names].join(', ') + " } from '@fsds/vue'"] : []),
          "import '@fsds/tokens/tokens.css'",
          "import '@fsds/vue/styles.css'",
        ]
      : [
          ...(view.layers.some(flows) ? ["import Stack from '@fsds/Stack.vue'"] : []),
          "import Button from '@fsds/Button.vue'",
          "import '@fsds/tokens.css'",
          "import '@fsds/Button.css'",
        ]),
    ...(presets.size ? ["import * as Vue from 'vue'", "import * as FSDS from '@fsds/vue'"] : []),
    ...(bound.length
      ? [
          "const appearanceProps = defineProps({ theme: { type: String, default: 'day' } })",
          'const day = ' + palette('day'),
          'const night = ' + palette('night'),
        ]
      : []),
    ...(presets.size
      ? [
          ...(adapter && bound.some((l) => descriptor(l.type).preset)
            ? [
                '/** @type {(vue: typeof Vue, fsds: typeof FSDS, name: string, readStyle: () => Record<string,string>) => typeof FSDS} */',
                'const bindSurface = ' + adapter,
              ]
            : []),
          ...(customized.size
            ? [
                adapter !== undefined
                  ? "/** @type {(vue: typeof Vue, fsds: typeof FSDS, starters: Record<string, Record<string, object>>) => import('vue').Component} */"
                  : "/** @type {(vue: typeof Vue, fsds: typeof FSDS, starters: Record<string, Record<string, object>>, readStyle?: () => Record<string,string>) => import('vue').Component} */",
                'const makeStarter = ' + factory,
              ]
            : []),
          'const Starter = ' +
            (customized.size ? 'makeStarter' : '(' + factory + ')') +
            '(Vue, FSDS, ' +
            JSON.stringify(
              Object.fromEntries([...presets].map((name) => [name, starters[name].tree])),
            ).replaceAll('<', '\\u003c') +
            ')',
          ...Array.from(
            customized.values(),
            ({ tag, tree, name, boundId }) =>
              'const ' +
              tag +
              ' = makeStarter(Vue, ' +
              (adapter && boundId
                ? "bindSurface(Vue, FSDS, '" + name + "', () => " + paint(boundId) + ')'
                : 'FSDS') +
              ', ' +
              JSON.stringify(tree).replaceAll('<', '\\u003c') +
              (!adapter && boundId ? ', () => ' + paint(boundId) : '') +
              ')',
          ),
        ]
      : []),
    "defineEmits(['action'])",
    'const copy = ' + JSON.stringify(copy, null, 2).replaceAll('<', '\\u003c'),
    '</script>',
    '',
    '<template>',
  ];
  const attrs = (l, parent) =>
    (view.target && !parent ? 'data-design-revision="' + view.revision + '" ' : '') +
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
      const spec = checkInstance(l);
      const props = spec.fields
        .map(({ key, options }) => {
          if (!options) return l[key] ? ' ' + key : '';
          if (spec.omitDefaults?.includes(key) && l[key] === spec.defaults[key]) return '';
          return ' ' + key + '="' + l[key] + '"';
        })
        .join('');
      const event = spec.action ? ' @' + spec.action + "=\"$emit('action', '" + l.id + '\')"' : '';
      const open =
        indent +
        '  <' +
        spec.name +
        props +
        event +
        (l.bindings
          ? ' :style="[' + paint(l.id) + (stretches(l) ? ",{width:'100%'}" : '') + ']"'
          : stretches(l)
            ? ' style="width: 100%"'
            : '') +
        '>';
      const close = '</' + spec.name + '>';
      out.push(indent + '<div ' + a + '>');
      if (spec.preset)
        out.push(
          indent + '  <' + (customized.get(l.id)?.tag ?? 'Starter') + ' name="' + spec.preset + '" />',
        );
      else if (spec.slot) {
        out.push(open, indent + '    <' + spec.title + '>' + text + '</' + spec.title + '>');
        const items = children(layers, l.id);
        if (items.length) {
          out.push(indent + '    <' + spec.slot.component + '>');
          for (const child of items) render(child, l, indent + '      ');
          out.push(indent + '    </' + spec.slot.component + '>');
        }
        out.push(indent + '  ' + close);
      } else out.push(open + text + close);
      out.push(indent + '</div>');
    }
  }
  if (frame) render(frame, undefined, '  ');
  else out.push(view.target ? '  <section data-design-revision="' + view.revision + '" />' : '  <section />');
  return [...out, '</template>', ''].join('\n');
}
