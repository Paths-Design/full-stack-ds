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
  const { routes, source } = publish(input);
  const view = compile(source);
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
// scalar spans. Reject duplicate keys rather than choosing one to overwrite.
function indexStrings(raw) {
  const doc = ts.parseJsonText('page.json', raw);
  const spans = new Map();
  function walk(node, path) {
    if (ts.isObjectLiteralExpression(node)) {
      const seen = new Set();
      for (const prop of node.properties) {
        const key = prop.name.text;
        requireThat(!seen.has(key), 'Duplicate JSON property ' + key);
        seen.add(key);
        walk(prop.initializer, [...path, key]);
      }
    } else if (ts.isArrayLiteralExpression(node)) node.elements.forEach((n, i) => walk(n, [...path, i]));
    else if (ts.isStringLiteral(node)) spans.set(path.join('/'), [node.getStart(doc), node.end]);
  }
  walk(doc.statements[0].expression, []);
  return spans;
}
function layersOf(page) {
  const layers = [];
  function visit(node, path, depth) {
    if (Object.hasOwn(node, '$each')) {
      visit(node.$each, [...path, '$each'], depth);
      visit(node.empty, [...path, 'empty'], depth);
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
      fields: [],
      frame: body.frame,
      name: props.name,
      action: body.action,
      goto: body.goto,
      set: body.set,
      repeat: path.includes('$each'),
      empty: path.includes('empty'),
    };
    layers.push(layer);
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
      props.children.forEach((child, i) => visit(child, [...at, 'props', 'children', i], depth + 1));
    if (body.slots?.control) visit(body.slots.control, [...at, 'slots', 'control'], depth + 1);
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
  // Projecting sample data is one-way. Only raw string tokens are write targets.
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
  let spans = indexStrings(text);
  return (op) => {
    if (op.kind === 'read') return state();
    requireThat(op.serial === serial, 'Stale page edit. Reopen the page.');
    if (op.kind === 'review') {
      checkDisk();
      const edits = changes();
      requireThat(edits.length > 0, 'No page changes to save.');
      review = { id: randomUUID(), edits };
      return { ...state(), review };
    }
    if (op.kind === 'apply') {
      requireThat(review && review.id === op.review, 'Review the current page changes first.');
      checkDisk();
      parse(text);
      replace(text);
      history.length = 0;
      future.length = 0;
    } else if (op.kind === 'discard') {
      checkDisk();
      text = base.sources[file];
      draft = parse(text);
      history.length = 0;
      future.length = 0;
    } else if (op.kind === 'undo' || op.kind === 'redo') {
      const [from, to] = op.kind === 'undo' ? [history, future] : [future, history];
      requireThat(from.length, 'No history');
      const next = from.at(-1);
      draft = parse(next);
      to.push(text);
      text = from.pop();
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
      if (value === get(base.content.files[file], field.path)) {
        const original = base.sources[file];
        literal = original.slice(...indexStrings(original).get(field.path.join('/')));
      }
      const next = text.slice(0, start) + literal + text.slice(end);
      requireThat(Buffer.byteLength(next) <= 2 * 1024 * 1024, 'Edited page exceeds 2 MiB');
      const view = parse(next);
      history.push(text);
      if (history.length > 100) history.shift();
      future.length = 0;
      text = next;
      draft = view;
    }
    spans = indexStrings(text);
    serial++;
    review = undefined;
    return state();
  };
}
