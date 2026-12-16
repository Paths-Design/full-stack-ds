// Pure sampling is shared by the inspector and the bundled Vue runtime.
export function sample(base, keys, ticks, discrete = false) {
  let previous = { ticks: 0, value: base };
  for (const key of keys) {
    if (ticks < key.ticks) {
      if (discrete) return previous.value;
      return (
        previous.value +
        ((key.value - previous.value) * (ticks - previous.ticks)) / (key.ticks - previous.ticks)
      );
    }
    previous = key;
  }
  return previous.value;
}

export function selectScene(scenes, ticks) {
  const scene = scenes.find((s) => ticks >= s.at && ticks < s.end);
  if (!scene) throw Error('Outside sequence');
  const local = ticks - scene.at + scene.sourceIn;
  return { scene, local };
}

export function evaluate(node, local, reduced = false) {
  const result = { ...node.base };
  for (const [key, { frames, reducedMotion }] of Object.entries(node.tracks)) {
    if (reduced && reducedMotion === 'base') continue;
    result[key] = sample(
      result[key],
      frames,
      reduced ? frames.at(-1).ticks : local,
      key === 'appearance.visible',
    );
  }
  return result;
}

export function transport(origin, elapsedMs, rate, end, reverse = false) {
  const elapsed = Math.floor((Math.max(elapsedMs, 0) * rate) / 1000);
  return Math.max(0, Math.min(end - 1, origin + (reverse ? -elapsed : elapsed)));
}
