export function check(condition, message) {
  if (!condition) throw Error(message);
}

export function index(items, field = 'id') {
  const result = new Map();
  for (const item of items) {
    check(!result.has(item[field]), 'duplicate ' + field + ' ' + item[field]);
    result.set(item[field], item);
  }
  return result;
}

export function value(binding, context, type) {
  check(binding?.valueType === type, 'binding type ' + type);
  if (binding.kind === 'literal') return binding.value;
  const token = context.tokens.get(binding.sourceId)?.get(binding.path);
  check(token && token.type === type, 'unresolved token ' + binding.path);
  return token.value;
}

const properties = new Map([
  ['sizing.width', 'dimension'],
  ['sizing.height', 'dimension'],
  ['transform.translation.x', 'dimension'],
  ['transform.translation.y', 'dimension'],
  ['appearance.opacity', 'number'],
  ['appearance.visible', 'boolean'],
]);

function property(context, key, binding) {
  const type = properties.get(key);
  check(type, 'unsupported property ' + key);
  const resolved = value(binding, context, type);
  if (type === 'dimension') {
    check(resolved.unit === 'px' && Number.isFinite(resolved.value), 'expected pixels');
    if (key.startsWith('sizing.')) check(resolved.value > 0, 'invalid size');
    return resolved.value;
  }
  if (type === 'number') check(resolved >= 0 && resolved <= 1, 'opacity outside range');
  return resolved;
}

export function resolveNode(node, context) {
  const { sourceId, profileId } = node.defaultProfileRef;
  const profile = context.profiles.get(sourceId)?.get(profileId);
  check(profile && profile.nodeKind === node.kind, 'incompatible profile ' + profileId);
  const base = { ...profile.properties };
  const parameters = Object.create(null);
  let definition;
  if (node.kind === 'component-instance') {
    const ref = node.definitionRef;
    definition = context.definitions.get(ref.sourceId)?.get(ref.definitionId);
    check(definition && definition.version === ref.version, 'unavailable definition ' + ref.definitionId);
    const parts = index(definition.parts);
    const root = index(parts.get('root').properties, 'property');
    check(!node.partOverrides.length && node.children.length === 0, 'unsupported part or child');
    for (const [key, spec] of root) base[key] = spec.defaultBinding;
    for (const key of Object.keys(node.properties)) check(root.has(key), 'unexposed property ' + key);
    const declared = index(definition.parameters);
    for (const key of Object.keys(node.parameterBindings))
      check(declared.has(key), 'unknown parameter ' + key);
    for (const [key, spec] of declared) {
      const binding = Object.hasOwn(node.parameterBindings, key)
        ? node.parameterBindings[key]
        : spec.defaultBinding;
      parameters[key] = value(binding, context, spec.valueType);
      check(!spec.options || spec.options.includes(parameters[key]), 'unknown option ' + key);
    }
  } else check(['text', 'frame'].includes(node.kind), 'unsupported node ' + node.kind);
  const resolved = {};
  for (const [key, binding] of Object.entries({ ...base, ...node.properties }))
    resolved[key] = property(context, key, binding);
  return { resolved, parameters, definition };
}

export function timeline(track, context, scene) {
  const key = track.target.property;
  const discrete = key === 'appearance.visible';
  check(
    !track.target.partId &&
      [
        'transform.translation.x',
        'transform.translation.y',
        'appearance.opacity',
        'appearance.visible',
      ].includes(key),
    'unsupported motion target',
  );
  check(
    track.composition === 'replace' &&
      track.coordinateSpace === (key.startsWith('transform.') ? 'parent' : 'none'),
    'motion space',
  );
  let last = -1;
  return track.keyframes.map((frame) => {
    const { at } = frame;
    let ticks = at.ticks;
    if (at.kind === 'binding') {
      const duration = value(at.binding, context, 'duration');
      ticks =
        (duration.value * context.project.timebase.ticksPerSecond) / (duration.unit === 'ms' ? 1000 : 1);
    }
    check(
      Number.isSafeInteger(ticks) && ticks > last && ticks <= scene.durationTicks,
      'key time ' + frame.id,
    );
    last = ticks;
    check(frame.interpolation === (discrete ? 'step' : 'linear'), 'unsupported interpolation');
    if (frame.easing) {
      const [x, y, u, v] = value(frame.easing, context, 'cubicBezier');
      check(!discrete && x === y && u === v, 'unsupported easing');
    }
    return { ticks, value: property(context, key, frame.value) };
  });
}

export function inspectGraph(doc, context, detached = new Set()) {
  const compositions = index(doc.compositions);
  const nodes = index(doc.nodes);
  const scenes = index(doc.scenes);
  const membership = new Map();
  for (const c of compositions.values()) {
    for (const id of c.nodeIds) {
      check(!membership.has(id) && nodes.has(id), 'invalid membership ' + id);
      membership.set(id, c.id);
    }
    const seen = new Set();
    function visit(id) {
      check(!seen.has(id) && membership.get(id) === c.id, 'invalid edge ' + id);
      seen.add(id);
      const n = nodes.get(id);
      const { definition } = resolveNode(n, context);
      for (const edge of n.children) {
        check(n.kind === 'frame' && !edge.slotId, 'unsupported child');
        visit(edge.nodeId);
      }
      if (definition) {
        const slots = index(definition.slots);
        for (const [key, binding] of index(n.slotBindings, 'slotId')) {
          const slot = slots.get(key);
          check(
            slot && binding.nodeIds.length >= slot.minItems && binding.nodeIds.length <= slot.maxItems,
            'slot count ' + key,
          );
          for (const child of binding.nodeIds) {
            check(slot.allowedNodeKinds.includes(nodes.get(child)?.kind), 'slot kind');
            visit(child);
          }
        }
      }
    }
    visit(c.rootNodeId);
    // Slot removal retains its subtree, including track identity, for an exact inverse.
    for (const id of detached) if (membership.get(id) === c.id) visit(id);
    check(seen.size === c.nodeIds.length, 'unreachable node');
  }
  check(membership.size === nodes.size, 'unowned node');
  for (const scene of scenes.values())
    check(compositions.has(scene.compositionId), 'unknown scene composition');
  const writers = new Set();
  const keys = new Set();
  for (const track of index(doc.tracks).values()) {
    const scene = scenes.get(track.sceneId);
    const { nodeId, property: key } = track.target;
    check(scene && membership.get(nodeId) === scene.compositionId, 'foreign motion target');
    const { definition, resolved } = resolveNode(nodes.get(nodeId), context);
    check(
      Object.hasOwn(resolved, key) &&
        (!definition ||
          definition.parts
            .find((p) => p.id === 'root')
            .properties.some((p) => p.property === key && p.animatable)),
      'unavailable channel',
    );
    const channel = JSON.stringify([scene.id, nodeId, key]);
    check(!writers.has(channel), 'competing tracks');
    writers.add(channel);
    for (const k of track.keyframes) {
      check(!keys.has(k.id), 'duplicate keyframe');
      keys.add(k.id);
    }
    timeline(track, context, scene);
  }
  for (const seq of index(doc.sequences).values()) {
    index(seq.occurrences);
    index(seq.transitions);
    check(seq.transitions.length === seq.occurrences.length - 1, 'missing cut');
    let end = 0;
    for (const [i, o] of seq.occurrences.entries()) {
      check(
        o.atTicks === end &&
          o.sourceOutTicks > o.sourceInTicks &&
          o.sourceOutTicks <= scenes.get(o.sceneId)?.durationTicks,
        'occurrence bounds',
      );
      if (i)
        check(
          seq.transitions.some(
            (t) =>
              t.kind === 'cut' &&
              t.fromOccurrenceId === seq.occurrences[i - 1].id &&
              t.toOccurrenceId === o.id,
          ),
          'invalid cut',
        );
      end += o.sourceOutTicks - o.sourceInTicks;
    }
  }
}
