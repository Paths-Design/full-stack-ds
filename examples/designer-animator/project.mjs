import { readFileSync, realpathSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { validate, read, examples } from './schema.mjs';
import { index, check } from './graph.mjs';
import { parsePage, replay } from './document.mjs';
import { digest } from './store.mjs';
import { resolveTokens } from './tokens/index.mjs';

export const root = resolve(import.meta.dirname, '../..');
export function sourceBytes(base, path) {
  const dir = realpathSync(base);
  const file = realpathSync(resolve(dir, path));
  check(file.startsWith(dir + sep), 'outside project ' + path);
  return readFileSync(file, 'utf8');
}

// Only published, project-owned dependencies are inputs to the page renderer.
// Project-relative paths are resolved here, never passed through to the browser.
export function materialize(project, plan, load, records) {
  validate('project', project);
  validate('prototype-plan', plan);
  check(project.id === plan.projectId && project.revision === plan.projectRevision, 'wrong project revision');
  const page = index(project.pages).get(plan.pageId);
  check(page, 'missing page');
  const sources = index(project.sources);
  const pinned = index(plan.dependencyRevisions, 'sourceId');
  check(sources.size === pinned.size, 'incomplete dependency set');
  const context = { project, profiles: new Map(), definitions: new Map(), tokens: new Map() };
  const hashes = {};
  for (const [id, source] of sources) {
    check(pinned.get(id)?.revision === source.revision, 'wrong source revision ' + id);
    const bytes = load(source.path);
    hashes[id] = digest(bytes);
    const data = JSON.parse(bytes);
    if (source.kind === 'tokens') {
      check(project.tokenContext.sourceIds.includes(id), 'inactive token source');
      context.tokens.set(id, resolveTokens(data));
    } else if (source.kind === 'defaults') {
      validate('default-profile', data);
      check(data.id === id && data.revision === source.revision, 'wrong defaults');
      context.profiles.set(id, index(data.profiles));
    } else if (source.kind === 'components') {
      validate('definition', data);
      check(data.version === source.revision, 'wrong definition version');
      context.definitions.set(id, index([data]));
    } else throw Error('Unsupported source ' + source.kind);
  }
  for (const id of project.tokenContext.sourceIds) check(context.tokens.has(id), 'unknown token source');
  records ??= parsePage(load(page.path));
  check(records[0].pageId === plan.pageId, 'wrong selected page');
  const document = replay(records, context, plan.documentRevision);
  return { document, context, records, plan, hashes };
}

export function study(plan = read(new URL('prototype-plan.json', examples)), records) {
  return materialize(read(new URL('project.json', examples)), plan, (p) => sourceBytes(root, p), records);
}
