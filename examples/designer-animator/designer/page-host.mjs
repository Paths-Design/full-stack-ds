// The extension owns the workspace and the selected file. A webview may submit
// field changes, never paths, source code, DOM or a replacement tree.
import { randomUUID } from 'node:crypto';
import {
  existsSync,
  linkSync,
  lstatSync,
  mkdirSync,
  rmdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  renameSync,
  unlinkSync,
  writeFileSync,
} from 'node:fs';
import { join, dirname } from 'node:path';
import { isDeepStrictEqual } from 'node:util';
import ts from 'typescript';
import { discover, publish } from '../../declarative-app/routes.mjs';
import { bind, bindList, compile, presentation, wrap } from '../../declarative-app/validate.mjs';
import { childrenOf, detailGraph, linkParams } from '../../declarative-app/related.mjs';
import { project } from '../../declarative-app/collection.mjs';
import { starters } from '../../declarative-app/starters.mjs';
import { changeBinding, changeShared } from '../../declarative-app/bindings.mjs';
import { changeProperty, fieldsFor } from '../../declarative-app/properties.mjs';

import { changeDesign } from '../../declarative-app/layer-design.mjs';
import { createComponent, dropProblem } from './structure.mjs';

function requireThat(ok, message) {
  if (!ok) throw Error(message);
}
const conflict = 'Project changed on disk. Keep your draft and reopen the page to reconcile.';
// Only this editor reads the sidecar. A broken layout must not strand the app.
const boardFile = '.designer-flow.json';
function validPoint(point) {
  return (
    point &&
    Object.keys(point).sort().join(',') === 'x,y' &&
    [point.x, point.y].every((n) => Number.isInteger(n) && Math.abs(n) <= 1000000)
  );
}
function readBoard(root) {
  const path = join(root, boardFile);
  try {
    const stat = lstatSync(path, { throwIfNoEntry: false });
    if (!stat) return { positions: {} };
    requireThat(
      stat.isFile() && stat.nlink === 1 && stat.size <= 1024 * 1024 && realpathSync(path) === path,
      conflict,
    );
    const raw = readFileSync(path, 'utf8');
    const data = JSON.parse(raw);
    indexSource(raw);
    requireThat(
      data.version === 1 &&
        Object.keys(data).length === 2 &&
        data.positions &&
        typeof data.positions === 'object' &&
        !Array.isArray(data.positions) &&
        Object.entries(data.positions).every(([key, point]) => key.endsWith('.json') && validPoint(point)),
      conflict,
    );
    return { raw, positions: data.positions };
  } catch {
    return { positions: {}, error: 'Cannot update .designer-flow.json. Check the file and reopen Designer.' };
  }
}

// Only the host constructs filenames and operations. Each directory and
// the leaf slug are separate validated segments, even for a nested route.
function newPage({ slug, folders = [], title, label, binding }, draft) {
  requireThat(
    Array.isArray(folders) &&
      folders.length <= 12 &&
      [...folders, slug].every((part) => typeof part === 'string' && /^[a-z][a-z0-9-]{0,63}$/.test(part)) &&
      slug !== 'index',
    'Use a lowercase route starting with a letter in each segment (up to 64 characters).',
  );
  for (const value of [title, label])
    requireThat(
      typeof value === 'string' && value.trim() && value.length <= 120 && !/[{}\p{Cc}]/u.test(value),
      'Enter a title and button label of up to 120 characters without braces or control characters.',
    );
  const origin = draft.flow.frames.find((frame) => frame.name === draft.name);
  const relation = draft.flow.relations.find((item) => item.resource === binding?.resource);
  if (relation) {
    requireThat(
      origin.detail && origin.resource === relation.parent && !Object.hasOwn(binding, 'repeat'),
      'Choose a repeated Stack for the main collection or a matching parent detail.',
    );
  } else requireThat(!origin.detail, 'Link from a static page so the route works without records.');
  const parts = [...folders, slug];
  const prefix = relation
    ? origin.file
        .split('/')
        .slice(0, -1)
        .concat('[' + relation.param + ']')
    : [];
  const route = [...prefix, ...parts].join('/');
  let name = parts.join('-');
  let parent = draft.layers[0];
  const button = (children, goto) => ({ 'fsds.Button': { props: { variant: 'secondary', children }, goto } });
  const text = (variant, size, weight, children) => ({
    'fsds.Text': { props: { variant, size, weight, children } },
  });
  const children = [];
  const { resource, columns } = relation ?? draft.flow.collection;
  if (binding !== undefined) {
    requireThat(
      relation || (binding?.resource === resource && origin.repeats.includes(binding.repeat)),
      'Choose a repeated Stack from the collection list.',
    );
    if (!relation) parent = draft.layers.find((layer) => layer.id === binding.repeat);
    const field = (key) => {
      requireThat(columns.includes(key), 'Choose a column from the collection.');
      return '{{' + key + '}}';
    };
    children.push(
      text('caption', 'sm', 'semibold', title.trim()),
      text('headline', 'xl', 'semibold', field(binding.heading)),
    );
    if (binding.body !== undefined) children.push(text('body', 'md', 'normal', field(binding.body)));
    if (relation) name = [...prefix.filter((part) => !part.startsWith('[')), ...parts].join('-');
    else name += '-{{id}}';
  } else children.push(text('headline', 'xl', 'semibold', title.trim()));
  const back = button('Back', origin.name);
  const link = button(label.trim(), name);
  let insertion = link;
  if (relation) {
    back['fsds.Button'].params = linkParams([...relation.params.slice(0, -1), 'id'], relation.param);
    link['fsds.Button'].params = linkParams([...relation.params, 'id']);
    insertion = {
      destination: name,
      $each: {
        'fsds.Stack': {
          frame: 'panel',
          props: {
            variant: 'horizontal',
            children: [text('body', 'md', 'semibold', '{{' + binding.heading + '}}'), link],
          },
        },
      },
      empty: text('body', 'md', 'normal', 'No ' + resource + ' yet.'),
    };
  }
  children.push(back);
  const page = {
    ...(binding && { operation: resource + '.get' }),
    ...(relation && { parentPage: origin.name }),
    name,
    description: title.trim(),
    tree: { 'fsds.Stack': { frame: 'sheet', props: { variant: 'vertical', children } } },
  };
  return {
    file: route + (binding ? '/[id].json' : '.json'),
    source: JSON.stringify(page, null, 2) + '\n',
    link,
    insertion,
    parent,
  };
}

function snapshot(root, ownMarker = false) {
  requireThat(
    ownMarker || !existsSync(join(root, '.designer-page-pending')),
    'Interrupted page save. Inspect .designer-page-pending before reopening.',
  );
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
    routes,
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
      ...(body.bindings ? { bindings: body.bindings } : {}),
      frame: body.frame,
      design: body.design,
      variables: body.variables,
      linkable: ref === 'fsds.Button' && !body.usage,
      name: props.name,
      action: body.action,
      goto: body.goto,
      params: body.params,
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
function variableText(layer, value) {
  requireThat(typeof value === 'string', 'Choose a text field.');
  const pattern = /\{\{([a-z]+)\}\}/g;
  requireThat(!/[{}]/.test(value.replace(pattern, '')), 'Use {{field}} placeholders.');
  for (const [, key] of value.matchAll(pattern))
    requireThat(layer.available.includes(key), 'Variable ' + key + ' is unavailable in this scope.');
}
const tokens = (value) => JSON.stringify(value.match(/\{\{[a-z]+\}\}/g) ?? []);
function frameOf(page, route, file, source, rows, bindings) {
  const layers = layersOf(page);
  const marked = structuredClone(page);
  const detail = route.param != null || !!route.parentPage;
  const relation = source.related?.find((item) => item.page.name === page.name);
  const columns = relation?.columns ?? Object.keys(source.collection.columns);
  const shared = Object.keys(bindings);
  const byId = new Map();
  for (const layer of layers) {
    get(marked, layer.id.split('/')).designerId = layer.id;
    const parent = byId.get(layer.parent ?? layer.branchParent ?? layer.field);
    layer.ancestorLocked = Boolean(parent?.locked);
    layer.locked = Boolean(layer.design?.locked || layer.ancestorLocked);
    if (layer.design?.name) layer.label = layer.design.name;
    const branch = layer.repeat && get(page, layer.scope.split('/').slice(0, -1));
    const child =
      branch?.destination && source.related?.find((item) => item.page.name === branch.destination);
    layer.available = layer.empty ? [] : child ? child.columns : detail || layer.repeat ? columns : shared;
    byId.set(layer.id, layer);
  }
  const sample = rows[0] ?? Object.fromEntries(columns.map((k) => [k, 'sample']));
  const bound = detail && source.related ? detailGraph(source, rows, bind).frame(marked) : null;
  const resolved = bound?.resolved ?? (detail ? bind(marked, sample) : bindList([marked], rows, bindings)[0]);
  function headline(node) {
    const text = node['fsds.Text']?.props;
    if (text?.variant === 'headline') return text.children;
    for (const child of node['fsds.Stack']?.props.children ?? []) {
      const title = headline(child);
      if (title) return title;
    }
  }
  return {
    file,
    name: page.name,
    description: page.description,
    path: route.path,
    detail,
    resource: relation?.resource ?? source.collection.resource,
    parentPage: relation?.parentPage,
    previewName: detail && !(bound?.present ?? rows.length) ? source.start : resolved.name,
    repeats:
      route.operation === source.collection.resource + '.list'
        ? layers
            .filter(
              (layer) => layer.repeat && !layer.empty && layer.branchParent && layer.ref === 'fsds.Stack',
            )
            .map((layer) => layer.id)
        : [],
    title: headline(resolved.tree) ?? page.name,
    layers,
    tree: wrap(resolved, source.header).tree,
  };
}
function renderDraft(input, file) {
  const { source, view, files, routes } = admitted(input);
  requireThat(files.includes(file), 'Select a Vue page. Server-only resource routes are read-only.');
  const { rows, bindings } = project(source.collection, source.items, {});
  const frames = files.map((key) => {
    const page = input.files[key];
    return frameOf(
      page,
      routes.find((r) => r.page.name === page.name),
      key,
      source,
      rows,
      bindings,
    );
  });
  const { layers, tree, name } = frames.find((frame) => frame.file === file);
  return {
    layers,
    pages: files,
    title: view.title,
    name,
    tree,
    flow: {
      root: source.start,
      relations: childrenOf(source.collection.resource, input.records.resources),
      frames,
      collection: { resource: source.collection.resource, columns: Object.keys(source.collection.columns) },
    },
    layout: view.layout,
    themes: view.themes,
    artwork: view.artwork,
  };
}

// Use the existing array separators and the raw, unbound subtree. Verify the
// resulting JSON against an independent splice on parsed objects before preview.
function structuralEdit(text, spans, layers, op, files, file, insertion) {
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
    node = insertion ?? createComponent(op.component, { ...files, [file]: page });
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
  const selected =
    parent.id + '/props/children/' + at + '/' + (node.$each ? '$each/fsds.Stack' : Object.keys(node)[0]);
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

function replaceMember(text, path, key, value) {
  const spans = indexSource(text);
  const body = get(JSON.parse(text), path.split('/'));
  const keys = Object.keys(body);
  const member = (k) => spans.get(path + '/' + k);
  const [start, end] = spans.get(path);
  // Preserve the surrounding line endings and member indentation. The
  // inserted value must be reviewable like neighboring props and edits.
  const whitespace = keys.length ? text.slice(start + 1, text.indexOf('"', start + 1)) : '';
  const line = whitespace.match(/\r?\n[ \t]*$/)?.[0];
  const unit = line?.endsWith('\t') ? '\t' : 2;
  const formatted =
    line && value !== undefined
      ? JSON.stringify(value, null, unit).replaceAll('\n', line)
      : JSON.stringify(value);
  if (Object.hasOwn(body, key)) {
    if (value !== undefined) {
      const [a, b] = member(key);
      return text.slice(0, a) + formatted + text.slice(b);
    }
    const index = keys.indexOf(key);
    const previous = index ? member(keys[index - 1])[1] : start + 1;
    const stop = index ? member(key)[1] : keys.length === 1 ? end - 1 : text.indexOf(',', member(key)[1]) + 1;
    return text.slice(0, previous) + text.slice(stop);
  }
  requireThat(value !== undefined, 'Missing source member');
  const pos = keys.length ? member(keys.at(-1))[1] : start + 1;
  const gap = keys.length ? text.slice(start + 1, text.indexOf('"', start + 1)) : '';
  return (
    text.slice(0, pos) +
    (keys.length ? ',' : '') +
    gap +
    JSON.stringify(key) +
    ': ' +
    formatted +
    text.slice(pos)
  );
}

export function pageSession(folder, file, guard = () => {}) {
  const root = realpathSync(folder);
  function verify() {
    requireThat(realpathSync(folder) === root, conflict);
    guard();
  }
  verify();
  let base = snapshot(root),
    board = readBoard(root),
    addition;
  requireThat(typeof file === 'string' && Object.hasOwn(base.sources, file), 'Choose a discovered page');
  let target = join(root, 'pages', file);
  let text = base.sources[file],
    shellText = base.shell,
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
    pageSource: text,
    newFile: addition?.file,
    boardError: board.error,
    positions: addition?.point ? { ...board.positions, [addition.file]: addition.point } : board.positions,
    serial,
    selected,
    dirty: !!addition || text !== base.sources[file] || shellText !== base.shell,
    undo: history.length > 0,
    redo: future.length > 0,
  });
  function draftInput(next, shell = shellText, extra = addition) {
    indexSource(shell);
    const candidate = {
      ...base.content,
      app: JSON.parse(shell),
      files: {
        ...base.content.files,
        [file]: JSON.parse(next),
        ...(extra && { [extra.file]: JSON.parse(extra.source) }),
      },
    };
    return candidate;
  }
  function parse(next, shell = shellText, extra = addition) {
    return renderDraft(draftInput(next, shell, extra), file);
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
  function layoutChange(key, point) {
    requireThat(!board.error, board.error);
    const positions = key ? { ...board.positions, [key]: point } : {};
    const after = JSON.stringify({ version: 1, positions }, null, 2) + '\n';
    requireThat(Buffer.byteLength(after) <= 1024 * 1024, 'Board exceeds 1 MiB.');
    return { path: join(root, boardFile), before: board.raw, after };
  }
  function publishChanges(entries, layout) {
    const changes = [...entries, ...(layout ? [layout] : [])].filter((entry) => entry.before !== entry.after);
    const lock = join(root, '.designer-page-pending');
    const staged = [],
      published = [],
      created = [];
    function prepareFolder(file) {
      let folder = join(root, 'pages');
      for (const part of file.split('/').slice(0, -1)) {
        folder = join(folder, part);
        if (!lstatSync(folder, { throwIfNoEntry: false })) {
          mkdirSync(folder, { mode: 0o700 });
          created.push(folder);
        }
        requireThat(lstatSync(folder).isDirectory() && realpathSync(folder) === folder, conflict);
      }
    }
    let recoverable = true,
      ownsLock = false;
    checkDisk();
    try {
      for (const entry of changes) {
        if (entry.newPage) prepareFolder(entry.newPage);
        const mode = entry.before === undefined ? 0o600 : lstatSync(entry.path).mode & 0o777;
        const temporary = join(dirname(entry.path), '.designer-' + randomUUID() + '.tmp');
        writeFileSync(temporary, entry.after, { flag: 'wx', mode, flush: true });
        staged.push({ ...entry, temporary });
      }
      checkDisk();
      writeFileSync(lock, JSON.stringify(changes), { flag: 'wx', mode: 0o600, flush: true });
      // The lock marks a coordinated save for cooperating Designer publishers.
      // A process interruption leaves it available for deliberate recovery.
      ownsLock = true;
      recoverable = false;
      try {
        verify();
        requireThat(isDeepStrictEqual(snapshot(root, true), base), conflict);
        if (layout)
          requireThat(isDeepStrictEqual(readBoard(root), board), 'Board changed on disk. Reopen Designer.');
        for (const entry of staged) {
          if (entry.before === undefined) {
            // Exclusive publication. A rename could overwrite a competing file.
            linkSync(entry.temporary, entry.path);
            published.push(entry);
            unlinkSync(entry.temporary);
          } else {
            requireThat(readFileSync(entry.path, 'utf8') === entry.before, conflict);
            renameSync(entry.temporary, entry.path);
            published.push(entry);
          }
        }
        for (const entry of published)
          requireThat(readFileSync(entry.path, 'utf8') === entry.after, conflict);
        recoverable = true;
      } catch (error) {
        for (const entry of published.reverse()) {
          requireThat(
            readFileSync(entry.path, 'utf8') === entry.after,
            'Conflict during page recovery. Inspect .designer-page-pending.',
          );
          if (entry.before === undefined) {
            unlinkSync(entry.path);
            continue;
          }
          writeFileSync(entry.temporary, entry.before, {
            flag: 'wx',
            mode: lstatSync(entry.path).mode & 0o777,
            flush: true,
          });
          renameSync(entry.temporary, entry.path);
        }
        recoverable = true;
        throw error;
      }
    } finally {
      for (const entry of staged) if (existsSync(entry.temporary)) unlinkSync(entry.temporary);
      if (ownsLock && recoverable && existsSync(lock)) unlinkSync(lock);
      if (recoverable && !published.some((entry) => entry.newPage && existsSync(entry.path))) {
        for (const folder of created.reverse()) {
          if (realpathSync(folder) === folder && !readdirSync(folder).length) rmdirSync(folder);
        }
      }
    }
    if (layout) {
      board = readBoard(root);
      requireThat(board.raw === layout.after, conflict);
    }
  }
  let spans = indexSource(text);
  indexSource(shellText);
  const current = () => ({ text, shellText, selected, operations, addition });
  function record(next, pick, edit, shell = shellText, extra = addition) {
    requireThat(Buffer.byteLength(next) <= 2 * 1024 * 1024, 'Edited page exceeds 2 MiB');
    requireThat(Buffer.byteLength(shell) <= 2 * 1024 * 1024, 'Edited app exceeds 2 MiB');
    const view = parse(next, shell, extra);
    history.push(current());
    if (history.length > 100) history.shift();
    future.length = 0;
    text = next;
    shellText = shell;
    addition = extra;
    draft = view;
    selected = pick;
    operations =
      !addition && text === base.sources[file] && shellText === base.shell ? [] : [...operations, edit];
  }
  return (op) => {
    if (op.kind === 'read') return state();
    if (op.kind === 'changed') {
      verify();
      return !isDeepStrictEqual(snapshot(root), base) || !isDeepStrictEqual(readBoard(root), board);
    }
    requireThat(op.serial === serial, 'Stale page edit. Reopen the page.');
    if (op.kind === 'sync' || op.kind === 'reload') {
      verify();
      const next = snapshot(root);
      const layout = readBoard(root);
      const changed = !isDeepStrictEqual(next, base);
      if (op.kind === 'sync') {
        if (!changed && isDeepStrictEqual(layout, board)) return { unchanged: true };
        if (changed && state().dirty) return { conflict: true };
        if (!changed) {
          board = layout;
          return { ...state(), layoutOnly: true };
        }
      }
      requireThat(!state().dirty || op.discard === true, 'Confirm discard before reloading.');
      // Validate the complete replacement first. An incomplete editor save
      // never becomes the baseline for later field patches or publication.
      const nextFile = Object.hasOwn(next.sources, file)
        ? file
        : Object.keys(next.sources).find((k) => next.content.files[k].name === next.content.app.start);
      const view = renderDraft(next.content, nextFile);
      const locations = indexSource(next.sources[nextFile]);
      indexSource(next.shell);
      const previewSource = op.preview ? admitted(next.content).source : undefined;
      base = next;
      board = layout;
      file = nextFile;
      target = join(root, 'pages', file);
      text = next.sources[file];
      shellText = next.shell;
      spans = locations;
      draft = view;
      selected = review = addition = undefined;
      history.length = future.length = 0;
      operations = [];
      serial++;
      return { ...state(), previewSource };
    }
    const layer = draft.layers.find((l) => l.id === op.id);
    if (
      [
        'move',
        'insert',
        'duplicate',
        'delete',
        'property',
        'design',
        'patch',
        'variable',
        'link',
        'binding',
      ].includes(op.kind)
    ) {
      const target = draft.layers.find((l) => l.id === op.parent);
      requireThat(!target?.locked, 'Unlock the destination first.');
      const unlocking = op.kind === 'design' && op.key === 'locked' && !layer?.ancestorLocked;
      requireThat(unlocking || !layer?.locked, 'Unlock the layer first.');
      if (['delete', 'move', 'duplicate'].includes(op.kind) && layer)
        requireThat(
          !draft.layers.some((l) => l.id.startsWith(layer.id + '/') && l.locked),
          'Unlock nested layers first.',
        );
    }
    if (op.kind === 'preview') {
      verify();
      const { source } = admitted(draftInput(text));
      const name = draft.flow.frames.find((frame) => frame.file === file).previewName;
      return { source, page: op.root === true ? source.start : name };
    }
    if (op.kind === 'page') {
      checkDisk();
      requireThat(!state().dirty, 'Save or discard changes before switching pages.');
      requireThat(admitted(base.content).files.includes(op.file), 'Choose an editable page.');
      const next = renderDraft(base.content, op.file);
      const nextSpans = indexSource(base.sources[op.file]);
      file = op.file;
      target = join(root, 'pages', file);
      text = base.sources[file];
      shellText = base.shell;
      draft = next;
      spans = nextSpans;
      selected = review = undefined;
      history.length = future.length = 0;
      operations = [];
      serial++;
      return state();
    }
    if (op.kind === 'position' || op.kind === 'arrange') {
      const reset = op.kind === 'arrange';
      const point = { x: op.x, y: op.y };
      if (reset) requireThat(!addition, 'Save or discard the new page before arranging all frames.');
      else
        requireThat(draft.pages.includes(op.file) && validPoint(point), 'Choose a valid frame and position.');
      if (!reset && addition?.file === op.file) {
        requireThat(!board.error, board.error);
        // Nothing for an unpublished page should survive a discard.
        addition = { ...addition, point };
      } else {
        publishChanges([], reset ? layoutChange() : layoutChange(op.file, point));
      }
      serial++;
      review = undefined;
      return state();
    }
    if (op.kind === 'review') {
      checkDisk();
      const structural = operations.some((e) => e.structural);
      const edits = structural ? operations : changes();
      requireThat(edits.length > 0, 'No page changes to save.');
      review = {
        id: randomUUID(),
        edits,
        ...(addition && { creation: addition }),
        ...(structural ? { source: text, original: base.sources[file] } : {}),
        ...(shellText !== base.shell ? { shellSource: shellText, shellOriginal: base.shell } : {}),
      };
      return { ...state(), review };
    }
    if (op.kind === 'apply') {
      requireThat(review && review.id === op.review, 'Review the current page changes first.');
      checkDisk();
      parse(text);
      const entries = [
        { path: join(root, 'app.json'), before: base.shell, after: shellText },
        ...(addition
          ? [{ path: join(root, 'pages', addition.file), after: addition.source, newPage: addition.file }]
          : []),
        { path: target, before: base.sources[file], after: text },
      ];
      publishChanges(entries, addition?.point && layoutChange(addition.file, addition.point));
      const saved = snapshot(root);
      requireThat(
        saved.sources[file] === text &&
          saved.shell === shellText &&
          (!addition || saved.sources[addition.file] === addition.source),
        conflict,
      );
      base = saved;
      addition = undefined;
      operations = [];
      history.length = 0;
      future.length = 0;
    } else if (op.kind === 'discard') {
      checkDisk();
      selected = undefined;
      text = base.sources[file];
      shellText = base.shell;
      addition = undefined;
      draft = parse(text);
      operations = [];
      history.length = 0;
      future.length = 0;
    } else if (op.kind === 'undo' || op.kind === 'redo') {
      const [from, to] = op.kind === 'undo' ? [history, future] : [future, history];
      requireThat(from.length, 'No history');
      const next = from.at(-1);
      draft = parse(next.text, next.shellText, next.addition ?? null);
      to.push(current());
      ({ text, shellText, selected, operations, addition } = from.pop());
    } else if (op.kind === 'createPage') {
      checkDisk();
      requireThat(!addition, 'Save or discard your new page first.');
      const { file: key, source, link, parent, insertion } = newPage(op, draft);
      requireThat(
        !Object.hasOwn(base.sources, key) &&
          !existsSync(join(root, 'pages', key)) &&
          !Object.values(base.content.files).some((page) => page.name === link['fsds.Button'].goto),
        'That page already exists. Choose another route.',
      );
      const insert = { kind: 'insert', component: 'Button', parent: parent.id, index: parent.count };
      const next = structuralEdit(text, spans, draft.layers, insert, base.content.files, file, insertion);
      record(
        next.text,
        next.selected,
        {
          structural: true,
          path: 'Create pages/' + key,
          before: file,
          after: link['fsds.Button'].props.children + ' → /' + key.slice(0, -5),
        },
        shellText,
        { file: key, source },
      );
    } else if (op.kind === 'design') {
      requireThat(layer, 'Select a layer');
      const design = changeDesign(
        layer.ref,
        layer.design,
        op.reset ? { key: op.key, reset: op.reset } : { key: op.key, value: op.value },
      );
      if (isDeepStrictEqual(design, layer.design)) return state();
      const next = replaceMember(text, layer.id, 'design', design);
      record(next, layer.id, {
        structural: true,
        path: layer.label + ' / ' + op.key,
        before: String(layer.design?.[op.key] ?? 'Default'),
        after: String(design?.[op.key] ?? 'Default'),
      });
    } else if (op.kind === 'delete' || op.kind === 'duplicate') {
      requireThat(layer?.parent, 'Choose a complete child layer.');
      const del = op.kind === 'delete';
      requireThat(!del || !layer.onlyChild, 'Keep at least one child in this Stack.');
      const parent = layer.parent;
      const at = layer.index;
      const container = get(JSON.parse(text), parent.split('/')).props.children;
      const span = (i) => spans.get(parent + '/props/children/' + i);
      const [start, stop] = span(at);
      let next,
        pick = parent;
      if (del) {
        const [a, b] = at ? [span(at - 1)[1], stop] : [start, span(1)[0]];
        next = text.slice(0, a) + text.slice(b);
        container.splice(at, 1);
      } else {
        const gap = text.slice(spans.get(parent + '/props/children')[0] + 1, span(0)[0]);
        next = text.slice(0, stop) + ',' + gap + text.slice(start, stop) + text.slice(stop);
        pick = parent + '/props/children/' + (at + 1) + '/' + layer.ref;
        container.splice(at, 0, container[at]);
      }
      requireThat(
        isDeepStrictEqual(container, get(JSON.parse(next), parent.split('/')).props.children),
        'Unexpected layer change',
      );
      record(next, pick, {
        structural: true,
        path: (del ? 'Delete ' : 'Duplicate ') + layer.label,
        before: layer.id,
        after: pick,
      });
    } else if (op.kind === 'link') {
      requireThat(layer?.linkable, 'Choose a button to edit its interaction.');
      const destination = draft.flow.frames.find((f) => f.file === op.destination);
      requireThat(
        !layer.params && !destination?.parentPage,
        'Related links carry the route parameters of their record.',
      );
      const toAction = Object.hasOwn(op, 'action');
      requireThat(
        toAction
          ? !Object.hasOwn(op, 'destination') &&
              ['none', 'theme', 'open', 'filter', 'sort', 'reset'].includes(op.action)
          : !!destination,
        'Choose a published destination or action.',
      );
      requireThat(
        !destination?.detail || layer.repeat || draft.name === base.content.files[op.destination]?.name,
        'A dynamic destination requires a record.',
      );
      requireThat(
        !toAction || !layer.set,
        'This navigation assigns form data. Choose a destination to keep its assignment.',
      );
      const after = toAction ? op.action : destination.name;
      if (after === (toAction ? layer.action : layer.goto)) return state();
      const member = toAction ? 'action' : 'goto';
      const previous = layer.action ? 'action' : 'goto';
      let next = previous === member ? text : replaceMember(text, layer.id, previous, undefined);
      next = replaceMember(next, layer.id, member, after);
      record(next, layer.id, {
        structural: true,
        path: layer.label + ' / On click',
        before: layer.goto ?? layer.action,
        after,
      });
    } else if (op.kind === 'move' || op.kind === 'insert') {
      const next = structuralEdit(text, spans, draft.layers, op, base.content.files, file);
      if (next.text === text) return state();
      record(next.text, next.selected, { ...next.edit, structural: true });
    } else if (op.kind === 'binding' || op.kind === 'shared') {
      const layer = draft.layers.find((entry) => entry.id === op.id);
      const name = layer?.ref.slice(5);
      const libraryEdit = op.kind === 'shared' && op.id === undefined;
      requireThat(libraryEdit || starters[name]?.design?.length, 'Select a supported component');
      if (op.kind === 'binding') {
        const bindings = changeBinding(name, layer.bindings, op);
        if (isDeepStrictEqual(bindings, layer.bindings)) return state();
        const next = replaceMember(text, layer.id, 'bindings', bindings);
        const expected = JSON.parse(text);
        const body = get(expected, layer.id.split('/'));
        if (bindings) body.bindings = bindings;
        else delete body.bindings;
        requireThat(isDeepStrictEqual(JSON.parse(next), expected), 'Unexpected binding change');
        record(next, layer.id, {
          structural: true,
          path: layer.ref + ' / ' + op.slot,
          before: JSON.stringify(layer.bindings?.[op.slot]) ?? 'Inherited',
          after: JSON.stringify(bindings?.[op.slot]) ?? 'Inherited',
        });
      } else {
        const before = JSON.parse(shellText);
        const next = changeShared({ themes: before.themes, layout: before.layout }, op);
        if (isDeepStrictEqual(next.themes, before.themes) && isDeepStrictEqual(next.layout, before.layout))
          return state();
        const path = op.sourceId === 'project.palette' ? ['themes', op.mode, op.path] : ['layout', op.path];
        const spans = indexSource(shellText);
        const [start, end] = spans.get(path.join('/')) ?? [];
        requireThat(Number.isInteger(start), 'Missing shared token source');
        const value = get(next, path);
        const candidate = shellText.slice(0, start) + JSON.stringify(value) + shellText.slice(end);
        const expected = structuredClone(before);
        get(expected, path.slice(0, -1))[path.at(-1)] = value;
        requireThat(isDeepStrictEqual(JSON.parse(candidate), expected), 'Unexpected shared token change');
        record(
          text,
          layer?.id ?? selected,
          {
            structural: true,
            path: 'app.json / ' + path.join('/'),
            before: String(get(before, path)),
            after: String(value),
          },
          candidate,
        );
      }
    } else if (op.kind === 'property' || (op.kind === 'variable' && layer?.usage)) {
      const layer = draft.layers.find((l) => l.id === op.id);
      const name = layer?.ref.slice(5);
      requireThat(Object.hasOwn(starters, name), 'Select an FSDS component');
      const spec = starters[name];
      const native = !layer.usage;
      const edits = changeProperty(spec, layer.edits, op, native);
      const field = fieldsFor(spec, native).find((f) => f.key === op.key);
      const variables = (layer.variables ?? []).filter(
        (key) => Object.hasOwn(edits?.values ?? {}, key) && key !== op.key,
      );
      if (op.kind === 'variable') {
        requireThat(!native && field.kind === 'text', 'Choose an editable text field.');
        variableText(layer, op.value);
        if (tokens(op.value) !== '[]') variables.push(op.key);
      } else if (!op.reset && layer.variables?.includes(op.key)) {
        requireThat(
          tokens(layer.edits.values[op.key]) === tokens(op.value),
          'Use the variable picker to change bindings.',
        );
        variables.push(op.key);
      }
      if (isDeepStrictEqual(edits, layer.edits) && isDeepStrictEqual(variables, layer.variables ?? []))
        return state();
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
      if (!isDeepStrictEqual(variables, layer.variables ?? []))
        next = replaceMember(next, layer.id, 'variables', variables.length ? variables : undefined);
      record(next, layer.id, {
        structural: true,
        path: layer.ref + ' / ' + field.key,
        before: String(layer.edits?.values[op.key] ?? field.base ?? 'Default'),
        after: String(edits?.values[op.key] ?? field.base ?? 'Default'),
      });
    } else {
      requireThat(op.kind === 'patch' || op.kind === 'variable', 'Unsupported page operation');
      const layer = draft.layers.find((l) => l.id === op.id);
      const field = layer?.fields.find((f) => f.key === op.key);
      requireThat(field, 'Read-only property. Application behavior belongs to the page source.');
      const value = op.value;
      requireThat(
        typeof value === 'string' && value.trim() && value.length <= 1024,
        'Enter 1–1024 characters.',
      );
      requireThat(!field.options || field.options.includes(value), 'Unsupported property option');
      if (op.kind === 'variable') {
        requireThat(!field.options, 'Choose an editable text field.');
        variableText(layer, value);
      } else requireThat(tokens(value) === tokens(field.value), 'Keep the existing data bindings in order.');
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
