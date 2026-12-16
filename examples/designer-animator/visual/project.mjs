import { isDeepStrictEqual as same } from 'node:util';
import { read, validate } from '../schema.mjs';
import { check, index, value } from '../graph.mjs';
import { resolveTokens } from '../tokens/index.mjs';
import { loadVisualFixture, replayVisual } from './index.mjs';

export function banner(
  input = loadVisualFixture(),
  adapter = read(new URL('../banner.json', import.meta.url)),
) {
  validate('visual-adapter', adapter);
  const { plan, binding, container } = adapter;
  check(
    plan.adapterId === 'example.visual' &&
      plan.targetId === 'web-dom' &&
      plan.selection.kind === 'roots' &&
      plan.selection.nodeIds.length === 1 &&
      plan.requiredCapabilities.every((k) => ['compose-instances', 'resolve-project-tokens'].includes(k)),
    'unsupported visual plan',
  );
  const records = input.records.slice(0, plan.documentRevision + 1);
  const ids = new Set(records.map((r) => r.projectChangeId).filter(Boolean));
  const state = replayVisual({ ...input, records, changes: input.changes.filter((c) => ids.has(c.id)) });
  const { document, project, tokens, definitions } = state;
  check(
    project.id === plan.projectId &&
      project.revision === plan.projectRevision &&
      document.pageId === plan.pageId &&
      document.revision === plan.documentRevision,
    'wrong visual revision',
  );
  const requested = index(plan.dependencyRevisions, 'sourceId');
  check(
    requested.size === project.sources.length &&
      project.sources.every((s) => requested.get(s.id)?.revision === s.revision),
    'wrong visual dependency',
  );
  const context = { tokens: new Map([[tokens.id, resolveTokens(tokens.tokens)]]) };
  const pixel = (binding) => {
    const d = value(binding, context, 'dimension');
    check(d.unit === 'px' && d.value >= 0, 'unsupported dimension');
    return d.value;
  };
  function paint(node, id) {
    const entry = node.fills?.[0];
    check(
      node.fills?.length === 1 && entry.id === id && entry.enabled && entry.kind === 'solid',
      'unsupported paint ' + id,
    );
    const color = value(entry.color, context, 'color');
    check(color.colorSpace === 'srgb', 'unsupported color');
    return (
      'rgb(' + color.components.map((x) => Math.round(255 * x)).join(' ') + ' / ' + (color.alpha ?? 1) + ')'
    );
  }
  const defs = index(definitions.definitions);
  function body(placement, ref) {
    check(
      same(placement.definitionRef, ref) && ref.sourceId === definitions.id,
      'unmapped visual definition',
    );
    const def = defs.get(ref.definitionId);
    check(
      def.version === ref.version &&
        def.body &&
        !def.parameters.length &&
        !def.slots.length &&
        !def.parts.length,
      'incompatible visual interface',
    );
    const nodes = index(def.body.nodes);
    const root = nodes.get(def.body.rootNodeId);
    check(
      root.kind === 'frame' && !Object.keys(placement.properties).length,
      'unsupported placement override',
    );
    const props = root.properties;
    check(
      Object.keys(props).every((k) =>
        ['sizing.width', 'sizing.height', 'transform.translation.x', 'transform.translation.y'].includes(k),
      ) &&
        pixel(props['transform.translation.x']) === 0 &&
        pixel(props['transform.translation.y']) === 0,
      'unsupported root transform',
    );
    const base = {
      'sizing.width': pixel(props['sizing.width']),
      'sizing.height': pixel(props['sizing.height']),
    };
    return { root, base, children: root.children.map((c) => nodes.get(c.nodeId)) };
  }
  const placement = index(document.nodes).get(plan.selection.nodeIds[0]);
  check(
    placement?.kind === 'definition-placement' &&
      document.compositions.some((c) => c.rootNodeId === placement.id),
    'expected root placement',
  );
  const { root, base, children } = body(placement, container);
  const layout = root.layout;
  check(
    !root.fills &&
      !root.corners &&
      layout?.kind === 'flow' &&
      layout.axis === 'horizontal' &&
      layout.mainAxisAlignment === 'space-between' &&
      layout.crossAxisAlignment === 'start',
    'unsupported flow',
  );
  const nodes = children.map((n) => {
    const id = placement.id + '/' + n.id;
    if (n.kind === 'text') {
      check(!n.fills && !Object.keys(n.properties).length, 'unsupported text override');
      return { id, kind: 'text', base: {}, tracks: {}, content: n.content, children: [] };
    }
    check(
      n.kind === 'component-instance' &&
        !Object.keys(n.parameterBindings).length &&
        !n.partOverrides.length &&
        !n.slotBindings.length &&
        n.layoutItem?.shrink === 0 &&
        n.layoutItem.widthMode === 'fixed' &&
        n.layoutItem.heightMode === 'fixed',
      'unsupported nested instance',
    );
    const button = body(n, binding.definition);
    const label = button.children[0];
    check(
      button.children.length === 1 &&
        label.kind === 'text' &&
        label.id === binding.labelNodeId &&
        !Object.keys(label.properties).length &&
        !button.root.layout &&
        button.root.corners?.linked,
      'incompatible label exposure',
    );
    return {
      id,
      kind: 'component-instance',
      base: button.base,
      clipContent: button.root.clipContent,
      tracks: {},
      children: [],
      label: label.content,
      props: { variant: binding.variant },
      design: {
        background: paint(button.root, binding.backgroundPaintId),
        foreground: paint(label, binding.foregroundPaintId),
        radius: pixel(button.root.corners.radius),
      },
    };
  });
  return {
    projectId: project.id,
    pageId: document.pageId,
    revision: document.revision,
    root: {
      id: placement.id,
      kind: 'frame',
      clipContent: root.clipContent,
      base,
      children: nodes,
      tracks: {},
      flow: { padding: pixel(layout.padding), gap: pixel(layout.gap) },
    },
  };
}
