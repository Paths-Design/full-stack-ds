import { randomUUID } from 'node:crypto';
import { isDeepStrictEqual as same } from 'node:util';
import { inspectGraph, check, value, index } from '../graph.mjs';
import { read, validate, examples } from '../schema.mjs';
import { resolveTokens } from '../tokens/index.mjs';

import { elementFor } from './elements.mjs';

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
  frame: { label: 'Frame', width: 560, height: 360, radius: 16, fill: 'paper' },
  text: { label: 'Text', content: 'New text', size: 28, fill: 'ink' },
  button: { label: 'Button', content: 'Continue', disabled: false, fill: 'accent' },
};
export function blank() {
  return encode({ title: 'Untitled', revision: 0, colors: palette, layers: [] });
}

// The small view is disposable. Re-encoding must preserve the entire admitted source,
// including every edge, binding and identity. Unsupported input never opens for edit.
function encode({ title, revision, colors, layers }) {
  check(layers.length <= 150, 'This screen supports up to 150 layers');
  const tokens = Object.fromEntries(
    Object.keys(palette).map((k) => [k, { $type: 'color', $value: color(colors[k]) }]),
  );
  const html = {};
  const nodes = layers.map((l, i) => {
    check(/^node\.[0-9a-f-]{36}$/.test(l.id), 'Unexpected layer ID');
    check(i === 0 ? l.type === 'frame' : ['text', 'button'].includes(l.type), 'Expected one root frame');
    const tag = elementFor(l.type, l.element);
    if (tag !== elementFor(l.type)) html[l.id] = tag;
    const kind = l.type === 'button' ? 'component-instance' : l.type;
    const properties = {
      [xKey]: dimension(numeric(l.x, -10000, 10000)),
      [yKey]: dimension(numeric(l.y, -10000, 10000)),
      'appearance.opacity': literal('number', numeric(l.opacity, 0, 100) / 100),
      'appearance.visible': literal('boolean', bool(l.visible)),
    };
    const paint = Object.hasOwn(palette, l.fill)
      ? { kind: 'token', valueType: 'color', sourceId: 'project.palette', path: l.fill }
      : literal('color', { ...color(l.fill), alpha: 1 });
    const n = {
      id: l.id,
      label: name(l.label),
      kind,
      defaultProfileRef: { sourceId: profiles.id, profileId: 'defaults.' + kind },
      properties,
      children: [],
      fills: [{ id: 'paint.' + l.id, enabled: true, kind: 'solid', color: paint }],
    };
    if (l.type === 'frame') {
      properties['sizing.width'] = dimension(numeric(l.width, 80, 4096));
      properties['sizing.height'] = dimension(numeric(l.height, 80, 4096));
      n.corners = { linked: true, radius: dimension(numeric(l.radius, 0, 512)) };
      n.layout = { kind: 'freeform' };
      n.clipContent = true;
      n.children = layers.slice(1).map((c) => ({ nodeId: c.id }));
    } else if (l.type === 'text') {
      properties[sizeKey] = dimension(numeric(l.size, 8, 240));
      n.content = name(l.content, 500);
    } else {
      n.definitionRef = { sourceId: 'project.components', definitionId: button.id, version: button.version };
      n.parameterBindings = {
        label: literal('string', name(l.content, 120)),
        disabled: literal('boolean', bool(l.disabled)),
      };
      n.partOverrides = [];
      n.slotBindings = [];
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
    title: name(title),
    document,
    tokens,
    locked: layers.filter((l) => bool(l.locked)).map((l) => l.id),
    ...(Object.keys(html).length ? { html } : {}),
  };
}

export function project(source) {
  const doc = validate('document', source.document);
  check(doc.nodes.length <= 150, 'Too many layers');
  const context = {
    profiles: new Map([[profiles.id, index(profiles.profiles)]]),
    definitions: new Map([['project.components', index([button])]]),
    tokens: new Map([['project.palette', resolveTokens(source.tokens)]]),
  };
  const colors = Object.fromEntries(
    Object.keys(palette).map((k) => [k, hex(context.tokens.get('project.palette').get(k).value)]),
  );
  const layers = doc.nodes.map((n) => {
    const p = n.properties,
      paint = n.fills[0].color;
    const type = n.kind === 'component-instance' ? 'button' : n.kind;
    const l = {
      id: n.id,
      label: n.label,
      type,
      element: elementFor(type, source.html?.[n.id]),
      locked: source.locked.includes(n.id),
      visible: p['appearance.visible'].value,
      opacity: Math.round(p['appearance.opacity'].value * 100),
      x: p[xKey].value.value,
      y: p[yKey].value.value,
      fill: paint.kind === 'token' ? paint.path : hex(paint.value),
      color: hex(value(paint, context, 'color')),
    };
    if (l.type === 'frame')
      return {
        ...l,
        width: p['sizing.width'].value.value,
        height: p['sizing.height'].value.value,
        radius: n.corners.radius.value.value,
      };
    if (l.type === 'text') return { ...l, content: n.content, size: p[sizeKey].value.value };
    return { ...l, content: n.parameterBindings.label.value, disabled: n.parameterBindings.disabled.value };
  });
  const result = { title: source.title, revision: doc.revision, layers, colors };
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
  let selection = target?.id;
  if (op.kind === 'title') view.title = op.value;
  else if (op.kind === 'token') {
    check(Object.hasOwn(palette, op.key), 'Unknown token');
    check(!layers.some((l) => l.fill === op.key && (l.locked || frame.locked)), 'Unlock bound layers first');
    view.colors[op.key] = op.value;
  } else if (op.kind === 'insert') {
    check(Object.hasOwn(defaults, op.type), 'Unknown layer');
    check(op.type === 'frame' ? !frame : frame && !frame.locked, 'Create or unlock the frame first');
    selection = newId();
    const l = {
      id: selection,
      type: op.type,
      ...defaults[op.type],
      visible: true,
      locked: false,
      opacity: 100,
      x: op.x,
      y: op.y,
    };
    if (op.type === 'frame' && op.width !== undefined)
      Object.assign(l, { width: op.width, height: op.height });
    layers.push(l);
  } else {
    check(target, 'Select a layer');
    check(!frame.locked || target === frame, 'Unlock the frame first');
    if (op.kind === 'lock') target.locked = !target.locked;
    else {
      check(!target.locked, 'Layer is locked');
      if (op.kind === 'remove') {
        if (target === frame) check(layers.length === 1, 'Remove child layers first');
        layers.splice(layers.indexOf(target), 1);
        selection = layers[0]?.id;
      } else if (op.kind === 'duplicate') {
        check(target !== frame, 'Only one screen is supported');
        selection = newId();
        layers.push({ ...target, id: selection, x: target.x + 16, y: target.y + 16 });
      } else if (op.kind === 'nudge') {
        target.x += numeric(op.dx, -10, 10);
        target.y += numeric(op.dy, -10, 10);
      } else if (op.kind === 'patch') {
        for (const [key, v] of Object.entries(op.changes)) {
          check(
            Object.hasOwn(target, key) && !['id', 'type', 'locked', 'color'].includes(key),
            'Unsupported edit ' + key,
          );
          target[key] = v;
        }
      } else throw Error('Unknown edit');
    }
  }
  view.revision++;
  const next = encode(view);
  project(next);
  return { source: next, selection };
}
