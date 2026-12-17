// The extension owns the workspace and the selected file. A webview may submit
// field changes, never paths, source code, DOM or a replacement tree.
import { randomUUID } from 'node:crypto';
import { lstatSync, readFileSync, realpathSync, renameSync, unlinkSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import ts from 'typescript';
import { discover, publish } from '../../declarative-app/routes.mjs';
import { bind, bindList, compile, presentation, wrap } from '../../declarative-app/validate.mjs';
import { project } from '../../declarative-app/collection.mjs';
import { starters } from '../../declarative-app/starters.mjs';
import { changeProperty, fieldsFor } from '../../declarative-app/properties.mjs';

import { createComponent, dropProblem } from './structure.mjs';

function requireThat(ok, message) {
  if (!ok) throw Error(message);
}
const conflict = 'Project changed on disk. Keep your draft and reopen the page to reconcile.';
function snapshot(root) {
  const pages = join(root, 'pages');
  requireThat(
    realpathSync(root) === root && lstatSync(pages).isDirectory(),
    'Expected a local pages directory',
  );
  function read(path) {
    const stat = lstatSync(path);
    requireThat(
      stat.isFile() && stat.nlink === 1 && stat.size <= 2 * 1024 * 1024 && realpathSync(path) === path,
      'Expected an unlinked local JSON file under 2 MiB',
    );
    return new TextDecoder('utf-8', { fatal: true, ignoreBOM: true }).decode(readFileSync(path));
  }
  const shell = read(join(root, 'app.json')),
    resources = read(join(root, 'resources.json'));
  const input = discover(root);
  const sources = Object.fromEntries(Object.keys(input.files).map((name) => [name, read(join(pages, name))]));
  const content = {
    app: JSON.parse(shell),
    records: JSON.parse(resources),
    files: Object.fromEntries(Object.entries(sources).map(([k, v]) => [k, JSON.parse(v)])),
  };
  requireThat(isDeepStrictEqual(content, input), conflict);
  return { shell, resources, sources, content };
}
function admitted(input) {
  const { routes, source } = publish(input, starters);
  const view = compile(source, {}, starters);
  return {
    view,
    source,
    files: Object.keys(input.files).filter((file) =>
      routes.some((route) => !route.family && route.page.name === input.files[file].name),
    ),
  };
}
export function editablePages(folder) {
  return admitted(snapshot(realpathSync(folder)).content).files.sort();
}

// Preserve indentation, line endings, escaping and every byte outside edited
// spans. Reject duplicate keys rather than choosing one to overwrite.
function indexSource(raw) {
  const doc = ts.parseJsonText('page.json', raw);
  const spans = new Map();
  function walk(node, path) {
    spans.set(path.join('/'), [node.getStart(doc), node.end]);
    if (ts.isObjectLiteralExpression(node)) {
      const seen = new Set();
      for (const prop of node.properties) {
        const key = prop.name.text;
        requireThat(!seen.has(key), 'Duplicate JSON property ' + key);
        seen.add(key);
        walk(prop.initializer, [...path, key]);
      }
    } else if (ts.isArrayLiteralExpression(node)) node.elements.forEach((n, i) => walk(n, [...path, i]));
  }
  walk(doc.statements[0].expression, []);
  return spans;
}
function layersOf(page) {
  const layers = [];
  function visit(node, path, depth, position = {}) {
    if (Object.hasOwn(node, '$each')) {
      visit(node.$each, [...path, '$each'], depth, { branchParent: position.parent, index: position.index });
      visit(node.empty, [...path, 'empty'], depth, { branchParent: position.parent, index: position.index });
      return;
    }
    const [[ref, body]] = Object.entries(node);
    const props = body.props ?? {};
    const at = [...path, ref],
      id = at.join('/');
    const layer = {
      id,
      depth,
      ref,
      ...position,
      scope: path.slice(0, Math.max(path.lastIndexOf('$each'), path.lastIndexOf('empty')) + 1).join('/'),
      ...(ref === 'fsds.Stack' ? { count: props.children.length, direction: props.variant } : {}),
      fields: [],
      ...(body.edits ? { edits: body.edits } : {}),
      frame: body.frame,
      name: props.name,
      action: body.action,
      goto: body.goto,
      set: body.set,
      repeat: path.includes('$each'),
      empty: path.includes('empty'),
    };
    layers.push(layer);
    if (body.usage === 'starter') {
      layer.label = ref.slice(5);
      layer.usage = body.usage;
      return;
    }
    function field(key, label, options, group = 'props') {
      const value = body[group][key];
      requireThat(typeof value === 'string', 'Unsupported property ' + key);
      layer.fields.push({ key, label, value, options, path: [...at, group, key] });
    }
    if (ref === 'fsds.Text' || ref === 'fsds.Button') field('children', 'Content');
    if (ref === 'fsds.Field') field('label', 'Label', undefined, 'slots');
    if (ref === 'fsds.Input') field('placeholder', 'Placeholder');
    for (const [key, values] of Object.entries(presentation[ref] ?? {})) {
      if (ref === 'fsds.Stack' && body.frame) continue;
      field(key, key[0].toUpperCase() + key.slice(1), values);
    }
    layer.label =
      (typeof props.children === 'string' && props.children) ||
      body.slots?.label ||
      props.name ||
      body.frame ||
      ref.split('.').at(-1);
    if (Array.isArray(props.children))
      props.children.forEach((child, i) =>
        visit(child, [...at, 'props', 'children', i], depth + 1, {
          parent: id,
          index: i,
          onlyChild: props.children.length === 1,
        }),
      );
    if (body.slots?.control) visit(body.slots.control, [...at, 'slots', 'control'], depth + 1, { field: id });
  }
  visit(page.tree, ['tree'], 0);
  return layers;
}
const get = (obj, path) => path.reduce((node, key) => node[key], obj);
const tokens = (value) => JSON.stringify(value.match(/\{\{[a-z]+\}\}/g) ?? []);
function renderDraft(input, file) {
  const { source, view, files } = admitted(input);
  requireThat(files.includes(file), 'Select a Vue page. Server-only resource routes are read-only.');
  const page = input.files[file],
    layers = layersOf(page);
  const marked = structuredClone(page);
  for (const layer of layers) get(marked, layer.id.split('/')).designerId = layer.id;
  const { rows, bindings } = project(source.collection, source.items, {});
  const detail = source.detail.name === page.name;
  const sample =
    rows[0] ?? Object.fromEntries(Object.keys(source.collection.columns).map((k) => [k, 'sample']));
  const resolved = detail ? bind(marked, sample) : bindList([marked], rows, bindings)[0];
  // Expanded data is preview-only. All edits address the unbound tree.
  return {
    layers,
    title: view.title,
    name: page.name,
    tree: wrap(resolved, source.header).tree,
    layout: view.layout,
    themes: view.themes,
    artwork: view.artwork,
  };
}

// Use the existing array separators and the raw, unbound subtree. Verify the
// resulting JSON against an independent splice on parsed objects before preview.
function structuralEdit(text, spans, layers, op, files, file) {
  const source = layers.find((l) => l.id === op.id);
  const target = layers.find((l) => l.id === op.parent);
  const problem = dropProblem(op, source, target);
  requireThat(!problem, problem);
  const page = JSON.parse(text);
  const children = (id) => get(page, id.split('/')).props.children;
  const body = get(page, target.id.split('/'));
  const list = body.props.children;
  const span = (id, i) => spans.get(id + '/props/children/' + i);
  const [first] = span(target.id, 0);
  const [open] = spans.get(target.id + '/props/children');
  const gap = text.slice(open + 1, first);
  const indent = gap.split('\n').at(-1);
  const end = op.index === list.length;
  const pos = end ? span(target.id, list.length - 1)[1] : span(target.id, op.index)[0];
  let at = op.index,
    node,
    literal,
    before;
  const edits = [];
  if (op.kind === 'move') {
    const { parent, index } = source;
    const array = children(parent);
    const [start, stop] = span(parent, index);
    const [a, b] =
      index === array.length - 1 ? [span(parent, index - 1)[1], stop] : [start, span(parent, index + 1)[0]];
    edits.push([a, b, '']);
    literal = text.slice(start, stop);
    // Only leading whitespace between JSON tokens can change on reindent.
    const prefix = text.slice(text.lastIndexOf('\n', start - 1) + 1, start);
    if (gap.includes('\n') && /^\s*$/.test(prefix))
      literal = literal
        .split('\n')
        .map((line, i) => (i && line.startsWith(prefix) ? indent + line.slice(prefix.length) : line))
        .join('\n');
    node = array.splice(index, 1)[0];
    if (array === list && index < at) at--;
    before = source.id;
  } else {
    node = createComponent(op.component, { ...files, [file]: page });
    const multiline = gap.includes('\n');
    const line = gap.includes('\r\n') ? '\r\n' : '\n';
    const unit = indent.includes('\t') ? '\t' : '  ';
    literal = JSON.stringify(node, null, multiline ? unit : undefined)
      .split('\n')
      .join(line + indent);
    before = 'Library / ' + op.component;
  }
  list.splice(at, 0, node);
  const separator = ',' + (gap || '');
  edits.push([pos, pos, end ? separator + literal : literal + separator]);
  for (const [start, stop, value] of edits.sort((a, b) => b[0] - a[0]))
    text = text.slice(0, start) + value + text.slice(stop);
  requireThat(isDeepStrictEqual(JSON.parse(text), page), 'Unexpected structural change');
  // Removing an earlier sibling may change the destination's own path.
  const parent = layersOf(page).find((l) => get(page, l.id.split('/')) === body);
  const selected = parent.id + '/props/children/' + at + '/' + Object.keys(node)[0];
  return {
    text,
    selected,
    edit: {
      path: op.kind === 'insert' ? 'Insert ' + op.component : 'Move ' + source.label,
      before,
      after: selected,
    },
  };
}

export function pageSession(folder, file, guard = () => {}) {
  const root = realpathSync(folder);
  function verify() {
    requireThat(realpathSync(folder) === root, conflict);
    guard();
  }
  verify();
  let base = snapshot(root);
  requireThat(typeof file === 'string' && Object.hasOwn(base.sources, file), 'Choose a discovered page');
  const target = join(root, 'pages', file);
  let text = base.sources[file],
    draft = renderDraft(base.content, file),
    selected,
    operations = [],
    serial = 0,
    review;
  const history = [],
    future = [];
  const checkDisk = () => {
    verify();
    requireThat(isDeepStrictEqual(snapshot(root), base), conflict);
  };
  const state = () => ({
    ...draft,
    file,
    serial,
    selected,
    dirty: text !== base.sources[file],
    undo: history.length > 0,
    redo: future.length > 0,
  });
  function parse(next) {
    const candidate = { ...base.content, files: { ...base.content.files, [file]: JSON.parse(next) } };
    return renderDraft(candidate, file);
  }
  function changes() {
    const source = base.content.files[file];
    return draft.layers.flatMap((layer) =>
      layer.fields.flatMap((field) => {
        const before = get(source, field.path);
        return before === field.value ? [] : [{ path: field.path.join('/'), before, after: field.value }];
      }),
    );
  }
  function replace(candidate) {
    const stat = lstatSync(target);
    const tmp = join(dirname(target), '.designer-' + randomUUID() + '.tmp');
    let created = false;
    try {
      writeFileSync(tmp, candidate, { flag: 'wx', mode: stat.mode & 0o777, flush: true });
      created = true;
      checkDisk();
      renameSync(tmp, target);
      created = false;
    } finally {
      if (created) unlinkSync(tmp);
    }
    base = snapshot(root);
    requireThat(base.sources[file] === candidate, conflict);
  }
  let spans = indexSource(text);
  const current = () => ({ text, selected, operations });
  function record(next, pick, edit) {
    requireThat(Buffer.byteLength(next) <= 2 * 1024 * 1024, 'Edited page exceeds 2 MiB');
    const view = parse(next);
    history.push(current());
    if (history.length > 100) history.shift();
    future.length = 0;
    text = next;
    draft = view;
    selected = pick;
    operations = text === base.sources[file] ? [] : [...operations, edit];
  }
  return (op) => {
    if (op.kind === 'read') return state();
    requireThat(op.serial === serial, 'Stale page edit. Reopen the page.');
    if (op.kind === 'review') {
      checkDisk();
      const structural = operations.some((e) => e.structural);
      const edits = structural ? operations : changes();
      requireThat(edits.length > 0, 'No page changes to save.');
      review = {
        id: randomUUID(),
        edits,
        ...(structural ? { source: text, original: base.sources[file] } : {}),
      };
      return { ...state(), review };
    }
    if (op.kind === 'apply') {
      requireThat(review && review.id === op.review, 'Review the current page changes first.');
      checkDisk();
      parse(text);
      replace(text);
      operations = [];
      history.length = 0;
      future.length = 0;
    } else if (op.kind === 'discard') {
      checkDisk();
      selected = undefined;
      text = base.sources[file];
      draft = parse(text);
      operations = [];
      history.length = 0;
      future.length = 0;
    } else if (op.kind === 'undo' || op.kind === 'redo') {
      const [from, to] = op.kind === 'undo' ? [history, future] : [future, history];
      requireThat(from.length, 'No history');
      const next = from.at(-1);
      draft = parse(next.text);
      to.push(current());
      ({ text, selected, operations } = from.pop());
    } else if (op.kind === 'move' || op.kind === 'insert') {
      const next = structuralEdit(text, spans, draft.layers, op, base.content.files, file);
      if (next.text === text) return state();
      record(next.text, next.selected, { ...next.edit, structural: true });
    } else if (op.kind === 'property') {
      const layer = draft.layers.find((l) => l.id === op.id);
      const name = layer?.ref.slice(5);
      requireThat(Object.hasOwn(starters, name), 'Select an FSDS component');
      const spec = starters[name];
      const native = !layer.usage;
      const edits = changeProperty(spec, layer.edits, op, native);
      if (isDeepStrictEqual(edits, layer.edits)) return state();
      const field = fieldsFor(spec, native).find((f) => f.key === op.key);
      const page = JSON.parse(text);
      const body = get(page, layer.id.split('/'));
      const path = layer.id + '/edits';
      // Only touch the extension member, including on native controls whose
      // props include interpolations or whose actions are owned by the app.
      const keys = Object.keys(body);
      const member = (k) => spans.get(layer.id + '/' + k);
      const [start, end] = spans.get(layer.id);
      const literal = JSON.stringify(edits);
      let next;
      if (!layer.edits) {
        const pos = keys.length ? member(keys.at(-1))[1] : start + 1;
        const gap = keys.length ? text.slice(start + 1, text.indexOf('"', start + 1)) : '';
        const line = gap.includes('\n') ? gap : '';
        const formatted = line ? JSON.stringify(edits, null, 2).replaceAll('\n', line) : literal;
        next =
          text.slice(0, pos) + (keys.length ? ',' : '') + gap + '"edits": ' + formatted + text.slice(pos);
      } else if (edits) {
        const [a, b] = spans.get(path);
        const indent = text.slice(text.lastIndexOf('\n', a - 1) + 1, a).match(/^\s*/)[0];
        const gap = text.includes('\r\n') ? '\r\n' : '\n';
        const formatted = text.slice(a, b).includes('\n')
          ? JSON.stringify(edits, null, 2).replaceAll('\n', gap + indent)
          : literal;
        next = text.slice(0, a) + formatted + text.slice(b);
      } else {
        const index = keys.indexOf('edits');
        const previous = index ? member(keys[index - 1])[1] : start + 1;
        const stop = index
          ? member('edits')[1]
          : keys.length === 1
            ? end - 1
            : text.indexOf(',', member('edits')[1]) + 1;
        next = text.slice(0, previous) + text.slice(stop);
      }
      if (edits) body.edits = edits;
      else delete body.edits;
      requireThat(isDeepStrictEqual(JSON.parse(next), page), 'Unexpected property change');
      record(next, layer.id, {
        structural: true,
        path: layer.ref + ' / ' + field.key,
        before: String(layer.edits?.values[op.key] ?? field.base ?? 'Default'),
        after: String(edits?.values[op.key] ?? field.base ?? 'Default'),
      });
    } else {
      requireThat(op.kind === 'patch', 'Unsupported page operation');
      const layer = draft.layers.find((l) => l.id === op.id);
      const field = layer?.fields.find((f) => f.key === op.key);
      requireThat(field, 'Read-only property. Application behavior belongs to the page source.');
      const value = op.value;
      requireThat(
        typeof value === 'string' && value.trim() && value.length <= 1024,
        'Enter 1–1024 characters.',
      );
      requireThat(!field.options || field.options.includes(value), 'Unsupported property option');
      requireThat(tokens(value) === tokens(field.value), 'Keep the existing data bindings in order.');
      if (value === field.value) return state();
      const span = spans.get(field.path.join('/'));
      requireThat(span, 'Missing source location');
      const [start, end] = span;
      requireThat(JSON.parse(text.slice(start, end)) === field.value, conflict);
      // Reverting an escaped literal must also restore its original bytes.
      let literal = JSON.stringify(value);
      if (!operations.some((e) => e.structural) && value === get(base.content.files[file], field.path)) {
        const original = base.sources[file];
        literal = original.slice(...indexSource(original).get(field.path.join('/')));
      }
      const next = text.slice(0, start) + literal + text.slice(end);
      record(next, layer.id, { path: field.path.join('/'), before: field.value, after: value });
    }
    spans = indexSource(text);
    serial++;
    review = undefined;
    return state();
  };
}
