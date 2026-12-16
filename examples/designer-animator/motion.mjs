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

export function evaluate(node, local) {
  const result = { ...node.base };
  for (const [key, frames] of Object.entries(node.tracks))
    result[key] = sample(result[key], frames, local, key === 'appearance.visible');
  return result;
}
