// Read-only motion target inspection for the saved Designer document.
// A request resolves a fresh snapshot. No path from this surface publishes edits.
import { session } from './designer/host.mjs';
import { ancestors } from './designer/tree.mjs';
import { descriptor } from './designer/variants.mjs';
const escape = (value) =>
  String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
export function animator(folder, query) {
  const { title, revision, layers } = session(folder)({ kind: 'read' });
  const selected = layers.find((l) => l.id === query.get('node'));
  if (query.has('revision') && Number(query.get('revision')) !== revision)
    throw Error('Saved revision changed. Reopen Designer before inspecting motion.');
  if (!selected) throw Error('The selected target is unavailable.');
  const spec = descriptor(selected.type);
  const path = ancestors(layers, selected)
    .reverse()
    .map((l) => l.label)
    .concat(selected.label);
  const rows = layers
    .map(
      (l) =>
        `<a href="/animator?node=${l.id}&amp;revision=${revision}" data-target="${l.id}" aria-current="${l === selected}" style="padding-left:${14 + ancestors(layers, l).length * 16}px">${escape(l.label)}</a>`,
    )
    .join('');
  return `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Animator · ${escape(title)}</title>
    <style>body{margin:0;background:#151515;color:#f6f5f4;font:14px/1.5 system-ui}header,main{display:flex;align-items:center;gap:24px}header{padding:16px 24px;background:#0b0b0b;border-bottom:1px solid #333}header a{margin-left:auto}main{align-items:start;padding:24px;flex-wrap:wrap}nav,section{background:#0e0e0e;border:1px solid #323232;border-radius:14px;padding:16px}nav{min-width:220px}section{flex:1;min-width:240px;max-width:680px}h1{font-size:28px}a{color:inherit;text-decoration:none;display:block;padding:8px;border-radius:6px}a:hover{background:#262626}[aria-current=true]{background:#253b5b}p,dt{color:#bbb}code{overflow-wrap:anywhere}dt{margin-top:16px}dd{margin:6px 0 0}</style></head>
    <body><header><strong>Animator</strong>${escape(title)} · Revision ${revision}<a href="/#${selected.id}">Open in Designer ↗</a></header>
    <main><nav aria-label="Motion targets">${rows}</nav>
    <section data-selection="${selected.id}"><p>${escape(path.join(' / '))}</p><h1>${escape(selected.content ?? selected.label)}</h1>
    <dl><dt>Target ID</dt><dd><code>${selected.id}</code></dd><dt>Source</dt><dd>${escape(spec?.name ?? selected.element)} · ${escape(selected.label)}</dd>
    <dt>Base opacity</dt><dd>${selected.opacity}%</dd>
    <dt>Motion</dt><dd>No tracks · Read-only inspection</dd></dl>
    </section></main></body></html>`;
}
