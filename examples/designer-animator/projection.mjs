import { isDeepStrictEqual as same } from 'node:util';
import { check, index, resolveNode, timeline } from './graph.mjs';
import { read, validate } from './schema.mjs';

const contract = read(
  new URL('../../packages/ds-contracts/components/Button/Button.contract.json', import.meta.url),
);
const members = Object.values(contract.props).flatMap((group) => group.members ?? []);
const variant = members.find((p) => p.name === 'variant');
const variants = contract.types[variant.propType?.to ?? variant.type]?.values ?? contract.variants.variant;

export function projectSequence(
  { document, context, hashes, plan },
  adapter = read(new URL('adapter.json', import.meta.url)),
) {
  validate('adapter', adapter);
  check(
    plan.adapterId === adapter.adapterId &&
      plan.targetId === adapter.targetId &&
      adapter.targetId === 'web-dom' &&
      adapter.adapterId === 'example.web-dom',
    'unsupported adapter',
  );
  check(
    plan.requiredCapabilities.every((c) => adapter.capabilities.includes(c)),
    'missing capability',
  );
  check(same(hashes, adapter.sources), 'source content changed');
  check(
    document.revision === plan.documentRevision &&
      document.pageId === plan.pageId &&
      document.projectId === plan.projectId,
    'selection mismatch',
  );
  check(plan.selection.kind === 'sequence', 'expected a sequence');
  const sequence = index(document.sequences).get(plan.selection.sequenceId);
  check(sequence, 'unknown sequence');
  const nodes = index(document.nodes);
  const scenes = index(document.scenes);
  const compositions = index(document.compositions);
  const dependencies = index(context.project.sources);
  const selection = sequence.occurrences.map((o) => {
    const scene = scenes.get(o.sceneId);
    const composition = compositions.get(scene.compositionId);
    const tracks = document.tracks.filter((t) => t.sceneId === scene.id);
    function project(id) {
      const node = nodes.get(id);
      const { resolved, parameters, definition } = resolveNode(node, context);
      check(
        !node.fills && !node.corners && (!node.layout || node.layout.kind === 'freeform'),
        'unsupported visual style',
      );
      const result = {
        id,
        kind: node.kind,
        clipContent: node.clipContent,
        base: resolved,
        tracks: Object.fromEntries(
          tracks
            .filter((t) => t.target.nodeId === id)
            .map((t) => [
              t.target.property,
              { frames: timeline(t, context, scene), reducedMotion: t.reducedMotion },
            ]),
        ),
      };
      if (definition) {
        check(
          !definition.body &&
            same(node.definitionRef, adapter.definition) &&
            dependencies.get(node.definitionRef.sourceId)?.revision === adapter.sourceRevision,
          'unmapped definition',
        );
        check(
          variants.includes(parameters[adapter.variant]),
          'unsupported variant ' + parameters[adapter.variant],
        );
        check(
          typeof parameters[adapter.label] === 'string' &&
            typeof parameters[adapter.disabled] === 'boolean' &&
            members.some((m) => m.name === 'disabled') &&
            new Set([adapter.label, adapter.variant, adapter.disabled]).size === 3 &&
            definition.parameters.length === 3 &&
            definition.slots.length === 1 &&
            definition.slots[0].id === adapter.leading,
          'incompatible exposure',
        );
        result.label = parameters[adapter.label];
        result.props = { disabled: parameters[adapter.disabled], variant: parameters[adapter.variant] };
        result.children = (node.slotBindings.find((s) => s.slotId === adapter.leading)?.nodeIds ?? []).map(
          project,
        );
        check(
          result.children.every((n) => n.kind === 'text'),
          'unsupported leading content',
        );
      } else {
        result.children = node.children.map((edge) => project(edge.nodeId));
        if (node.kind === 'text') result.content = node.content;
      }
      return result;
    }
    return {
      id: o.id,
      at: o.atTicks,
      end: o.atTicks + o.sourceOutTicks - o.sourceInTicks,
      sourceIn: o.sourceInTicks,
      root: project(composition.rootNodeId),
    };
  });
  return {
    projectId: plan.projectId,
    pageId: plan.pageId,
    revision: document.revision,
    sequenceId: sequence.id,
    interruption: adapter.interruption,
    ticksPerSecond: context.project.timebase.ticksPerSecond,
    scenes: selection,
  };
}
