import { createApp, h, ref } from 'vue';
import Button from '../../packages/ds-vue/src/components/Button/Button.vue';
import '../../packages/ds-tokens/generated/tokens.css';
import 'designer-button.css';
import './prototype.css';
import { selectScene, evaluate, transport } from './motion.mjs';

const model = import.meta.env.DESIGNER_PROTOTYPE;
const ticks = ref(0);
const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
const reduced = ref(preference.matches);
preference.addEventListener('change', (event) => {
  reduced.value = event.matches;
});
const end = model.scenes?.at(-1).end;
let playback;
function seek(t) {
  cancelAnimationFrame(playback);
  ticks.value = t;
}
function play(reverse = false) {
  const origin = reverse ? ticks.value : 0;
  seek(origin);
  const start = performance.now();
  function update(time) {
    ticks.value = transport(origin, time - start, model.ticksPerSecond, end, reverse);
    if (reverse ? ticks.value > 0 : ticks.value < end - 1) playback = requestAnimationFrame(update);
  }
  playback = requestAnimationFrame(update);
}

function render(node, time) {
  const v = evaluate(node, time, reduced.value);
  const children = node.children.map((n) => render(n, time));
  const style = {
    transform:
      'translate(' +
      (v['transform.translation.x'] ?? 0) +
      'px,' +
      (v['transform.translation.y'] ?? 0) +
      'px)',
    visibility: v['appearance.visible'] === false ? 'hidden' : undefined,
    opacity: v['appearance.opacity'],
    width: v['sizing.width'] ? v['sizing.width'] + 'px' : undefined,
    height: v['sizing.height'] ? v['sizing.height'] + 'px' : undefined,
  };
  if (node.clipContent) style.overflow = 'hidden';
  const attrs = { 'data-node': node.id, style };
  if (node.flow)
    Object.assign(style, {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'flex-start',
      gap: node.flow.gap + 'px',
      padding: node.flow.padding + 'px',
      boxSizing: 'border-box',
    });
  const buttonStyle = node.design && {
    '--fsds-button-design-root-shape-radius': node.design.radius + 'px',
    '--fsds-button-design-root-background-fill': node.design.background,
    '--fsds-button-design-root-foreground-color': node.design.foreground,
    width: '100%',
    height: '100%',
    boxSizing: 'border-box',
  };
  if (node.design) style.flexShrink = 0;
  // Scrubbing belongs to the placement. Native component transitions stay on the Button.
  if (node.kind === 'component-instance')
    return h('div', attrs, [
      h(Button, { 'data-instance': node.id, style: buttonStyle, ...node.props }, () => [
        ...children,
        node.label,
      ]),
    ]);
  if (node.kind === 'text') return h('span', attrs, node.content);
  return h(
    'div',
    {
      ...attrs,
      class: node.flow ? 'frame flow' : 'frame',
      style: { ...style, overflow: node.clipContent ? 'hidden' : 'visible' },
    },
    children,
  );
}
createApp({
  render() {
    if (model.root) return h('section', { 'aria-label': 'Prototype' }, [render(model.root, 0)]);
    const { scene, local } = selectScene(model.scenes, ticks.value);
    return [
      h('header', [h('strong', 'Designer / Animator'), h('span', 'Revision ' + model.revision)]),
      h('section', { 'aria-label': 'Prototype' }, [render(scene.root, local)]),
      h('footer', [
        h('button', { onClick: () => play() }, 'Play'),
        model.interruption === 'reverse-from-current'
          ? h('button', { onClick: () => play(true) }, 'Reverse')
          : null,
        h('input', {
          type: 'range',
          'aria-label': 'Sequence time',
          min: 0,
          max: end - 1,
          value: ticks.value,
          onInput: (e) => seek(e.target.valueAsNumber),
        }),
        h('output', scene.id + ' · ' + ticks.value + ' ticks'),
      ]),
    ];
  },
}).mount('#app');
