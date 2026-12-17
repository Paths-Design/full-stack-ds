import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual as same } from 'node:util';
import { inspectGraph, check, value, index } from '../graph.mjs';
import { read, validate, examples } from '../schema.mjs';
import { resolveTokens } from '../tokens/index.mjs';

import { ancestors, children, locked, preorder, flows } from './tree.mjs';
import { components, descriptor, accepts, checkInstance } from './variants.mjs';
import { elementFor } from './elements.mjs';
import { bindingStyle, changeBinding, changeShared } from '../../declarative-app/bindings.mjs';
import { starters } from '../../declarative-app/starters.mjs';
import { changeProperty, validateEdits } from '../../declarative-app/properties.mjs';

const profiles = validate('default-profile', read(new URL('defaults.json', examples)));
const button = validate('definition', read(new URL('button.definition.json', examples)));
const palette = {
  paper: '#fffaf1',
  ink: '#20211e',
  accent: '#284dd9',
  sage: '#dbe8d8',
  peach: '#ffd6b9',
  muted: '#66665f',
};
const literal = (valueType, value) => ({ kind: 'literal', valueType, value });
const dimension = (n) => literal('dimension', { value: n, unit: 'px' });
const color = (hex) => {
  check(typeof hex === 'string' && /^#[0-9a-f]{6}$/i.test(hex), 'Expected a six-digit hex color');
  return { colorSpace: 'srgb', components: [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255) };
};
const hex = (c) =>
  '#' +
  c.components
    .map((x) =>
      Math.round(x * 255)
        .toString(16)
        .padStart(2, '0'),
    )
    .join('');
const numeric = (x, min, max) => {
  check(Number.isInteger(x) && x >= min && x <= max, 'Expected an integer from ' + min + ' to ' + max);
  return x;
};
const name = (s, max = 80) => {
  check(
    typeof s === 'string' && s.trim() && s.length <= max && ![...s].some((c) => c.charCodeAt(0) < 32),
    'Enter a single line of up to ' + max + ' characters',
  );
  return s;
};
const bool = (b) => {
  check(typeof b === 'boolean', 'Expected a boolean');
  return b;
};
const xKey = 'transform.translation.x',
  yKey = 'transform.translation.y',
  sizeKey = 'typography.fontSize';
const newId = () => 'node.' + randomUUID();
const defaults = {
  frame: {
    label: 'Frame',
    width: 560,
    height: 360,
    radius: 16,
    fill: 'paper',
    direction: 'freeform',
    gap: 12,
    padding: 16,
    distribution: 'start',
  },
  text: { label: 'Text', content: 'New text', size: 28, fill: 'ink' },
  ...Object.fromEntries(Object.entries(components).map(([type, spec]) => [type, spec.defaults])),
};
// Use the same versioned document definition and graph checks for each registration.
// The original Button definition is also consumed by the paper and motion examples.
const definitions = new Map();
for (const [type, spec] of Object.entries(components)) {
  const rootDefaults = {
    [xKey]: dimension(0),
    [yKey]: dimension(0),
    'appearance.visible': literal('boolean', true),
    'appearance.opacity': literal('number', 1),
  };
  const definition = spec.legacy
    ? button
    : validate('definition', {
        schemaVersion: '0.3.0',
        id: spec.id,
        version: 'designer-1',
        label: spec.name,
        parameters: [{ key: 'content' }, ...spec.fields].map(({ key, options }) => {
          const value = spec.defaults[key];
          return {
            id: key,
            label: key,
            valueType: typeof value,
            defaultBinding: literal(typeof value, value),
            ...(options ? { options } : {}),
          };
        }),
        parts: [
          {
            id: 'root',
            properties: Object.entries(rootDefaults).map(([property, defaultBinding]) => ({
              property,
              valueType: defaultBinding.valueType,
              defaultBinding,
              animatable: true,
              consumerId: type + '.root.' + property,
            })),
          },
        ],
        slots: spec.slot
          ? [
              {
                id: spec.slot.id,
                allowedNodeKinds: [
                  ...new Set(spec.slot.accepts.map((t) => (descriptor(t) ? 'component-instance' : t))),
                ],
                minItems: 0,
                maxItems: 149,
                fallback: { kind: 'empty' },
              },
            ]
          : [],
      });
  check(definition.id === spec.id && !definitions.has(spec.id), 'Invalid definition mapping');
  definitions.set(spec.id, definition);
}
export function blank() {
  return encode({ title: 'Untitled', revision: 0, colors: palette, layers: [] });
}

// The small view is disposable. Re-encoding must preserve the entire admitted source,
// including every edge, binding and identity. Unsupported input never opens for edit.
// The day palette is the existing screen token source. Persist night and
// layout values when the screen first acquires design bindings.
function screenTheme(colors, source) {
  const night = { paper: '#101F20', ink: '#EDF4DF', accent: '#91CDB4', muted: '#B2C7BC' };
  const layout = { controlRadius: 8, radius: 16, gap: 12, padding: 16 };
  if (source !== undefined) {
    for (const key of Object.keys(night)) {
      color(source.night[key]);
      night[key] = source.night[key];
    }
    for (const key of Object.keys(layout)) layout[key] = numeric(source.layout[key], 1, 2048);
  }
  return { themes: { day: colors, night }, layout };
}
function encode({ title, revision, colors, layers, target, appearance }) {
  const bindings = {};

  check(layers.length <= 150, 'This screen supports up to 150 layers');
  const tokens = Object.fromEntries(
    Object.keys(palette).map((k) => [k, { $type: 'color', $value: color(colors[k]) }]),
  );
  const html = {},
    edits = {},
    instances = {};
  check(same(layers, preorder(layers)), 'Unsupported layer order');
  const byId = index(layers);
  const nodes = layers.map((l, i) => {
    check(/^node\.[0-9a-f-]{36}$/.test(l.id), 'Unexpected layer ID');
    check(
      i === 0 ? l.type === 'frame' && l.parentId === undefined : accepts(byId.get(l.parentId), l.type),
      'Expected one root frame',
    );
    const tag = elementFor(l.type, l.element);
    if (tag !== elementFor(l.type)) html[l.id] = tag;
    const spec = descriptor(l.type);
    const kind = spec ? 'component-instance' : l.type;
    const properties = {
      [xKey]: dimension(numeric(l.x, -10000, 10000)),
      [yKey]: dimension(numeric(l.y, -10000, 10000)),
      'appearance.opacity': literal('number', numeric(l.opacity, 0, 100) / 100),
      'appearance.visible': literal('boolean', bool(l.visible)),
    };
    const paint =
      !l.fill && spec && !spec.paintVariant
        ? null
        : Object.hasOwn(palette, l.fill)
          ? { kind: 'token', valueType: 'color', sourceId: 'project.palette', path: l.fill }
          : literal('color', { ...color(l.fill), alpha: 1 });
    const n = {
      id: l.id,
      label: name(l.label),
      kind,
      defaultProfileRef: { sourceId: profiles.id, profileId: 'defaults.' + kind },
      properties,
      children: [],
      ...(paint ? { fills: [{ id: 'paint.' + l.id, enabled: true, kind: 'solid', color: paint }] } : {}),
    };
    if (flows(byId.get(l.parentId))) {
      const mode = l.type === 'frame' ? 'fixed' : 'intrinsic';
      n.layoutItem = { widthMode: l.widthMode ?? mode, heightMode: mode, shrink: 0 };
      if (l.widthMode === 'fixed' && spec) n.layoutItem.fixedWidth = numeric(l.fixedWidth, 1, 4096);
    }
    if (l.type === 'frame') {
      properties['sizing.width'] = dimension(numeric(l.width, 80, 4096));
      properties['sizing.height'] = dimension(numeric(l.height, 80, 4096));
      n.corners = { linked: true, radius: dimension(numeric(l.radius, 0, 512)) };
      n.layout =
        l.direction === 'freeform'
          ? { kind: 'freeform' }
          : {
              kind: 'flow',
              axis: l.direction,
              gap: dimension(numeric(l.gap, 0, 4096)),
              padding: dimension(numeric(l.padding, 0, 2048)),
              mainAxisAlignment: l.distribution,
              crossAxisAlignment: 'start',
            };
      n.clipContent = true;
      n.children = children(layers, l.id).map((c) => ({ nodeId: c.id }));
    } else if (l.type === 'text') {
      properties[sizeKey] = dimension(numeric(l.size, 8, 240));
      n.content = name(l.content, 500);
    } else {
      checkInstance(l);
      if (spec.preset) check(l.content === spec.defaults.content, 'Unsupported composition content');
      if (l.bindings !== undefined) {
        for (const mode of ['day', 'night'])
          bindingStyle(spec.name, l.bindings, appearance.themes[mode], appearance.layout);
        bindings[l.id] = l.bindings;
      }
      if (l.edits !== undefined) {
        validateEdits(starters[spec.preset], l.edits);
        edits[l.id] = l.edits;
      }
      const def = definitions.get(spec.id);
      n.definitionRef = { sourceId: 'project.components', definitionId: def.id, version: def.version };
      const text = name(l.content, 120);
      if (spec.legacy) {
        if (l.variant !== 'primary' || l.size !== 'medium')
          instances[l.id] = { variant: l.variant, size: l.size };
        n.parameterBindings = {
          label: literal('string', text),
          disabled: literal('boolean', bool(l.disabled)),
        };
      } else {
        n.parameterBindings = Object.fromEntries(
          def.parameters
            .filter((p) => l[p.id] !== p.defaultBinding.value)
            .map((p) => [p.id, literal(p.valueType, l[p.id])]),
        );
      }
      n.partOverrides = [];
      n.slotBindings = spec.slot
        ? [{ slotId: spec.slot.id, nodeIds: children(layers, l.id).map((c) => c.id) }]
        : [];
    }
    return n;
  });
  const compositions = nodes.length
    ? [
        {
          id: 'composition.screen',
          label: 'Screen',
          rootNodeId: nodes[0].id,
          nodeIds: nodes.map((n) => n.id),
        },
      ]
    : [];
  const document = {
    schemaVersion: '0.3.0',
    projectId: 'project.designer',
    pageId: 'page.screen',
    revision: numeric(revision, 0, Number.MAX_SAFE_INTEGER),
    compositions,
    nodes,
    scenes: [],
    tracks: [],
    sequences: [],
    annotations: [],
  };
  return {
    format: 'fsds.designer/1',
    ...(target === 'vue-package' ||
    Object.keys(bindings).length ||
    layers.some((l) => descriptor(l.type) && !descriptor(l.type).legacy)
      ? { target: 'vue-package' }
      : {}),
    title: name(title),
    document,
    tokens,
    locked: layers.filter((l) => bool(l.locked)).map((l) => l.id),
    ...(Object.keys(html).length ? { html } : {}),
    ...(Object.keys(instances).length ? { instances } : {}),
    ...(Object.keys(edits).length ? { edits } : {}),
    ...(Object.keys(bindings).length ? { bindings } : {}),
    ...(appearance?.authored || Object.keys(bindings).length
      ? { appearance: { night: appearance.themes.night, layout: appearance.layout } }
      : {}),
  };
}

export function project(source) {
  const doc = validate('document', source.document);
  check(doc.nodes.length <= 150, 'Too many layers');
  const context = {
    profiles: new Map([[profiles.id, index(profiles.profiles)]]),
    definitions: new Map([['project.components', definitions]]),
    tokens: new Map([['project.palette', resolveTokens(source.tokens)]]),
  };
  const colors = Object.fromEntries(
    Object.keys(palette).map((k) => [k, hex(context.tokens.get('project.palette').get(k).value)]),
  );
  const owners = new Map();
  for (const node of doc.nodes)
    for (const nodeId of [
      ...node.children.map((edge) => edge.nodeId),
      ...(node.slotBindings ?? []).flatMap((b) => b.nodeIds),
    ]) {
      check(!owners.has(nodeId), 'Unsupported duplicate child');
      owners.set(nodeId, node.id);
    }
  const layers = doc.nodes.map((n) => {
    const p = n.properties,
      paint = n.fills?.[0]?.color;
    const type =
      n.kind === 'component-instance'
        ? Object.keys(components).find((t) => components[t].id === n.definitionRef.definitionId)
        : n.kind;
    check(type, 'Unsupported definition');
    const l = {
      id: n.id,
      parentId: owners.get(n.id),
      label: n.label,
      type,
      element: elementFor(type, source.html?.[n.id]),
      locked: source.locked.includes(n.id),
      visible: p['appearance.visible'].value,
      opacity: Math.round(p['appearance.opacity'].value * 100),
      x: p[xKey].value.value,
      y: p[yKey].value.value,
      ...(paint
        ? {
            fill: paint.kind === 'token' ? paint.path : hex(paint.value),
            color: hex(value(paint, context, 'color')),
          }
        : {}),
      ...(descriptor(type) && n.layoutItem
        ? {
            widthMode: n.layoutItem.widthMode,
            ...(n.layoutItem.fixedWidth ? { fixedWidth: n.layoutItem.fixedWidth } : {}),
          }
        : {}),
    };
    if (l.type === 'frame')
      return {
        ...l,
        direction: n.layout.kind === 'flow' ? n.layout.axis : 'freeform',
        padding: n.layout.padding?.value?.value ?? defaults.frame.padding,
        gap: n.layout.gap?.value?.value ?? defaults.frame.gap,
        distribution: n.layout.mainAxisAlignment ?? 'start',
        width: p['sizing.width'].value.value,
        height: p['sizing.height'].value.value,
        radius: n.corners.radius.value.value,
      };
    if (l.type === 'text') return { ...l, content: n.content, size: p[sizeKey].value.value };
    const spec = descriptor(type);
    if (source.bindings?.[n.id]) l.bindings = source.bindings[n.id];
    if (!spec.legacy)
      return {
        ...spec.defaults,
        ...l,
        ...(source.edits?.[n.id] ? { edits: source.edits[n.id] } : {}),
        ...Object.fromEntries(
          definitions
            .get(spec.id)
            .parameters.map((p) => [p.id, (n.parameterBindings[p.id] ?? p.defaultBinding).value]),
        ),
      };
    return {
      ...l,
      variant: source.instances?.[n.id]?.variant ?? 'primary',
      size: source.instances?.[n.id]?.size ?? 'medium',
      content: n.parameterBindings.label.value,
      disabled: n.parameterBindings.disabled.value,
    };
  });
  const result = {
    ...(source.target ? { target: source.target } : {}),
    title: source.title,
    revision: doc.revision,
    appearance: { ...screenTheme(colors, source.appearance), authored: source.appearance !== undefined },
    layers,
    colors,
  };
  check(
    same(encode(result), source),
    'Unsupported source or binding. Open the original without rewriting it.',
  );
  // Text size is admitted above by this adapter. It is not a motion channel in the graph evaluator.
  const graph = structuredClone(doc);
  for (const n of graph.nodes) if (n.kind === 'text') delete n.properties[sizeKey];
  inspectGraph(graph, context);
  return result;
}

export function edit(source, op) {
  const view = project(source);
  const { layers } = view;
  const frame = layers[0],
    target = layers.find((l) => l.id === op.id);
  const parent = layers.find((l) => l.id === target?.parentId);
  const contains = (a, b) => a === b || ancestors(layers, b).includes(a);
  function destination(id, type) {
    const frame = layers.find((l) => l.id === id);
    check(accepts(frame, type) && !locked(layers, frame), 'Choose an unlocked frame or compatible slot');
    return frame;
  }
  const linked = (l, sourceId, path) =>
    Object.values(l.bindings ?? {}).some((b) => b.sourceId === sourceId && b.path === path);
  function allowShared(sourceId, path, mode) {
    check(
      !layers.some(
        (l) =>
          locked(layers, l) &&
          (linked(l, sourceId, path) ||
            (mode === 'day' && sourceId === 'project.palette' && l.fill === path)),
      ),
      'Unlock bound layers first',
    );
  }
  let selection = target?.id;
  if (op.kind === 'title') view.title = op.value;
  else if (op.kind === 'token') {
    check(Object.hasOwn(palette, op.key), 'Unknown token');
    allowShared('project.palette', op.key, 'day');
    view.colors[op.key] = op.value;
  } else if (op.kind === 'insert') {
    check(Object.hasOwn(defaults, op.type), 'Unknown layer');
    const container =
      op.type === 'frame' && op.parentId === undefined
        ? null
        : destination(op.parentId === undefined ? frame?.id : op.parentId, op.type);
    check(container || !frame, 'Choose a parent frame');
    selection = newId();
    const l = {
      id: selection,
      parentId: container?.id,
      type: op.type,
      ...defaults[op.type],
      visible: true,
      locked: false,
      opacity: 100,
      x: op.x,
      y: op.y,
    };
    if (op.type === 'frame' && container) {
      let suffix = 2;
      while (layers.some((layer) => layer.label === 'Frame ' + suffix)) suffix++;
      l.label = 'Frame ' + suffix;
    }
    if (op.type === 'frame' && op.width !== undefined)
      Object.assign(l, { width: op.width, height: op.height });
    if (descriptor(l.type)?.slot && flows(container)) l.widthMode = 'fill';
    layers.push(l);
  } else {
    check(target, 'Select a layer');
    check(!locked(layers, parent), 'Unlock the frame first');
    if (op.kind === 'lock') target.locked = !target.locked;
    else {
      check(!target.locked, 'Layer is locked');
      if (op.kind === 'remove') {
        check(!children(layers, target.id).length, 'Remove child layers first');
        layers.splice(layers.indexOf(target), 1);
        selection = parent?.id;
      } else if (op.kind === 'duplicate') {
        check(target !== frame, 'Only one screen is supported');
        const subtree = layers.filter((l) => contains(target, l));
        check(!subtree.some((l) => l.locked), 'Unlock descendants first');
        const ids = new Map(subtree.map((l) => [l.id, newId()]));
        selection = ids.get(target.id);
        for (const l of subtree)
          layers.push({
            ...l,
            id: ids.get(l.id),
            parentId: ids.get(l.parentId) ?? l.parentId,
            x: l === target ? l.x + 16 : l.x,
            y: l === target ? l.y + 16 : l.y,
          });
      } else if (op.kind === 'freeform') {
        check(
          flows(target) && [target, ...ancestors(layers, target)].every((l) => l.visible),
          'Show the Stack before converting',
        );
        const visible = children(layers, target.id).filter((l) => l.visible);
        check(
          Array.isArray(op.positions) && op.positions.length === visible.length,
          'Expected a position per visible child',
        );
        visible.forEach((l, i) => {
          const p = op.positions[i];
          check(!l.locked && p.id === l.id, 'Unlock children and verify placement');
          l.x = numeric(p.x, -10000, 10000);
          l.y = numeric(p.y, -10000, 10000);
        });
        target.direction = 'freeform';
      } else if (op.kind === 'move') {
        check(parent, 'Cannot move the root into another frame');
        const dest = destination(op.parentId, target.type);
        check(!contains(target, dest), 'Cannot create a cycle');
        check(!layers.some((l) => l.locked && contains(target, l)), 'Unlock descendants first');
        const before =
          op.beforeId == null ? null : children(layers, dest.id).find((l) => l.id === op.beforeId);
        check(before === null || (before && before !== target), 'Invalid insertion point');
        if (!flows(dest) && (dest !== parent || op.x !== undefined || op.y !== undefined)) {
          target.x = numeric(op.x, -10000, 10000);
          target.y = numeric(op.y, -10000, 10000);
        }
        layers.splice(layers.indexOf(target), 1);
        target.parentId = dest.id;
        layers.splice(before ? layers.indexOf(before) : layers.length, 0, target);
      } else if (op.kind === 'nudge') {
        check(!flows(parent), 'Stack controls position');
        target.x += numeric(op.dx, -10, 10);
        target.y += numeric(op.dy, -10, 10);
      } else if (op.kind === 'sizing') {
        check(descriptor(target.type) && flows(parent), 'Select a Stack component');
        check(['fixed', 'intrinsic', 'fill'].includes(op.mode), 'Invalid width mode');
        target.widthMode = op.mode;
        if (op.mode === 'fixed') target.fixedWidth = numeric(op.width, 1, 4096);
        else delete target.fixedWidth;
      } else if (op.kind === 'binding') {
        const bindings = changeBinding(descriptor(target.type)?.name, target.bindings, op);
        if (bindings) target.bindings = bindings;
        else delete target.bindings;
      } else if (op.kind === 'shared') {
        check(linked(target, op.sourceId, op.path), 'Choose a linked token');
        allowShared(op.sourceId, op.path, op.mode);
        view.appearance = { ...changeShared(view.appearance, op), authored: true };
        view.colors = view.appearance.themes.day;
      } else if (op.kind === 'property') {
        const spec = descriptor(target.type);
        check(spec?.preset, 'Select a composition');
        const edits = changeProperty(starters[spec.preset], target.edits, op);
        if (edits) target.edits = edits;
        else delete target.edits;
      } else if (op.kind === 'reset') {
        const spec = descriptor(target.type);
        check(
          spec && (op.key === 'content' || spec.fields.some((f) => f.key === op.key)),
          'Invalid instance property',
        );
        target[op.key] = spec.defaults[op.key];
      } else if (op.kind === 'patch') {
        for (const [key, v] of Object.entries(op.changes)) {
          if (key === 'direction' && v === 'freeform' && flows(target))
            throw Error('Convert with child positions');
          if (['x', 'y'].includes(key)) check(!flows(parent), 'Stack controls position');
          if (['gap', 'padding', 'distribution'].includes(key))
            check(flows({ ...target, ...op.changes }), 'Select a Stack direction first');
          check(
            Object.hasOwn(target, key) &&
              ![
                'id',
                'type',
                'locked',
                'color',
                'parentId',
                'widthMode',
                'fixedWidth',
                'edits',
                'bindings',
              ].includes(key),
            'Unsupported edit ' + key,
          );
          target[key] = v;
        }
      } else throw Error('Unknown edit');
    }
  }
  view.layers = preorder(layers);
  view.revision++;
  const next = encode(view);
  project(next);
  return { source: next, selection };
}
