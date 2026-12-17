<script setup>
import { computed, h, nextTick, onMounted, onUnmounted, ref, shallowRef, watch, useId } from 'vue';
import { Button, Stack } from '@fsds/vue';
import { renderer } from '../../declarative-app/vue/render.js';
import Icon from './Icon.vue';

const props = defineProps({
  doc: Object,
  theme: String,
  selection: String,
  hand: Boolean,
  view: Object,
  paint: Object,
});
const emit = defineEmits(['pick', 'open', 'connect', 'play', 'zoom']);
const board = ref(),
  world = ref(),
  scale = ref(0.5),
  offset = ref({ x: 0, y: 0 });
const heights = shallowRef({}),
  pins = shallowRef([]),
  gesture = shallowRef();
const arrow = 'arrow-' + useId();
const width = computed(() => props.doc.layout.width);
const data = computed(() => props.view);
const render = renderer(data, { activate() {}, update() {} }, (body) => ({
  tabindex: -1,
  draggable: false,
  'data-flow-node': body.designerId,
}));
const Content = ({ frame }) => h('section', {}, [render(frame.tree)]);
// Arrange templates once per file, including cycles and many instances of a repeat.
// A connection carries the authored destination, never the first sampled id.
const frames = computed(() => {
  const { root, frames } = props.doc.flow,
    queue = [frames.find((f) => f.name === root)];
  const ordered = new Set();
  for (let i = 0; i < queue.length; i++) {
    const f = queue[i];
    if (!f || ordered.has(f)) continue;
    ordered.add(f);
    for (const layer of f.layers)
      if (layer.goto) queue.push(frames.find((candidate) => candidate.name === layer.goto));
  }
  for (const f of frames) ordered.add(f);
  const rows = [],
    cols = 3;
  return [...ordered].map((f, i) => {
    const row = Math.floor(i / cols),
      height = heights.value[f.file] ?? 720;
    rows[row] = Math.max(rows[row] ?? 0, height);
    return {
      ...f,
      x: (i % cols) * (width.value + 144),
      y: rows.slice(0, row).reduce((a, b) => a + b + 152, 0),
      height,
    };
  });
});
const bounds = computed(() => ({
  w: Math.max(...frames.value.map((f) => f.x + width.value)),
  h: Math.max(...frames.value.map((f) => f.y + f.height)),
}));
let observer, raf;
function schedule() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(measure);
}
function measure() {
  if (!world.value) return;
  const origin = world.value.getBoundingClientRect(),
    next = [],
    sizes = {};
  for (const article of world.value.querySelectorAll('[data-flow-frame]')) {
    const file = article.dataset.flowFrame,
      frame = frames.value.find((f) => f.file === file);
    sizes[file] = article.offsetHeight;
    const seen = new Set();
    for (const el of article.querySelectorAll('[data-flow-node]')) {
      const id = el.dataset.flowNode,
        layer = frame.layers.find((l) => l.id === id);
      el.toggleAttribute('data-flow-selected', file === props.doc.file && id === props.selection);
      if (!layer?.linkable || seen.has(id) || !el.getClientRects().length) continue;
      seen.add(id);
      const r = el.getBoundingClientRect();
      next.push({
        file,
        id,
        label: layer.label,
        locked: layer.locked,
        goto: layer.goto,
        x: (r.right - origin.left) / scale.value,
        y: (r.top + r.height / 2 - origin.top) / scale.value,
      });
    }
  }
  if (JSON.stringify(sizes) !== JSON.stringify(heights.value)) heights.value = sizes;
  pins.value = next;
}
function path(a, b) {
  const bend = Math.max(82, Math.abs(b.x - a.x) * 0.42);
  return (
    'M ' +
    a.x +
    ' ' +
    a.y +
    ' C ' +
    (a.x + bend) +
    ' ' +
    a.y +
    ' ' +
    (b.x - bend) +
    ' ' +
    b.y +
    ' ' +
    b.x +
    ' ' +
    b.y
  );
}
const wires = computed(() =>
  pins.value.flatMap((p) => {
    const dest = frames.value.find((f) => f.name === p.goto);
    if (!dest) return [];
    // A return edge should meet the nearer side of the destination.
    const ox = frames.value.find((f) => f.file === p.file).x;
    const right = dest.x < ox;
    const x = right ? dest.x + width.value + 7 : dest.x - 7,
      y = dest.y + 68;
    const d = right
      ? 'M ' +
        p.x +
        ' ' +
        p.y +
        ' C ' +
        (p.x + 160) +
        ' ' +
        p.y +
        ' ' +
        (x + 128) +
        ' ' +
        y +
        ' ' +
        x +
        ' ' +
        y
      : path(p, { x, y });
    return [{ ...p, to: dest.file, d }];
  }),
);
function change(z, pos) {
  scale.value = z;
  offset.value = pos;
  emit('zoom', z);
  nextTick(schedule);
}
function zoomBy(factor, anchor) {
  const el = board.value,
    pt = anchor ?? { x: el.clientWidth / 2, y: el.clientHeight / 2 };
  const z = Math.max(0.04, Math.min(2, scale.value * factor)),
    k = z / scale.value;
  change(z, { x: pt.x - (pt.x - offset.value.x) * k, y: pt.y - (pt.y - offset.value.y) * k });
}
function fit(file) {
  const el = board.value,
    f = frames.value.find((f) => f.file === file),
    w = f ? width.value : bounds.value.w,
    h = f ? f.height : bounds.value.h;
  const z = Math.max(0.04, Math.min(1, (el.clientWidth - 64) / w, (el.clientHeight - 136) / h));
  change(z, {
    x: (el.clientWidth - w * z) / 2 - (f?.x ?? 0) * z,
    y: Math.max(66, (el.clientHeight - h * z) / 2) - (f?.y ?? 0) * z,
  });
}
function local(e) {
  const r = board.value.getBoundingClientRect();
  return {
    x: (e.clientX - r.left - offset.value.x) / scale.value,
    y: (e.clientY - r.top - offset.value.y) / scale.value,
  };
}
function hit({ x, y }) {
  return frames.value.find((f) => x >= f.x && x <= f.x + width.value && y >= f.y && y <= f.y + f.height);
}
function start(e, source) {
  if (!e.isPrimary || gesture.value || e.button > 1) return;
  if (!source && !props.hand && !e.button && e.target !== board.value && e.target !== world.value) return;
  e.preventDefault();
  board.value.focus({ preventScroll: true });
  gesture.value = {
    pointer: e.pointerId,
    source,
    point: local(e),
    x: e.clientX,
    y: e.clientY,
    offset: offset.value,
  };
  board.value.setPointerCapture(e.pointerId);
}
function move(e) {
  const g = gesture.value;
  if (!g || g.pointer !== e.pointerId) return;
  if (g.source) gesture.value = { ...g, point: local(e) };
  else offset.value = { x: g.offset.x + e.clientX - g.x, y: g.offset.y + e.clientY - g.y };
}
function cancel() {
  const pointer = gesture.value?.pointer;
  gesture.value = undefined;
  if (pointer !== undefined && board.value?.hasPointerCapture(pointer))
    board.value.releasePointerCapture(pointer);
}
function escape(e) {
  if (gesture.value) {
    e.stopPropagation();
    cancel();
  }
}
function end(e) {
  const g = gesture.value;
  if (!g || g.pointer !== e.pointerId) return;
  const dest = hit(local(e));
  cancel();
  if (!g.source) return;
  const from = { file: g.source.file, id: g.source.id };
  if (Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) emit('pick', from);
  else if (dest) emit('connect', { ...from, destination: dest.file });
}
function wheel(e) {
  if (e.ctrlKey || e.metaKey) {
    const r = board.value.getBoundingClientRect();
    zoomBy(Math.exp(-e.deltaY * 0.004), { x: e.clientX - r.left, y: e.clientY - r.top });
  } else offset.value = { x: offset.value.x - e.deltaX, y: offset.value.y - e.deltaY };
}
watch(
  () => [props.doc, props.theme, props.selection, frames.value],
  () => nextTick(schedule),
);
onMounted(() => {
  observer = new ResizeObserver(schedule);
  for (const el of world.value.querySelectorAll('[data-flow-frame]')) observer.observe(el);
  window.addEventListener('blur', cancel);
  measure();
  nextTick(() => fit());
});
onUnmounted(() => {
  observer?.disconnect();
  window.removeEventListener('blur', cancel);
  cancelAnimationFrame(raf);
});
defineExpose({ fit, zoomBy });
</script>
<template>
  <div
    ref="board"
    class="flow-board"
    :class="{ panning: hand }"
    tabindex="0"
    aria-label="Application flow canvas"
    @pointerdown="start($event)"
    @pointermove="move"
    @pointerup="end"
    @pointercancel="cancel"
    @lostpointercapture.self="cancel"
    @keydown.esc="escape"
    @wheel.prevent="wheel"
  >
    <Stack variant="horizontal" class="flow-guide"
      ><Button size="small" @click="emit('play')"><Icon name="play" />Play flow</Button
      ><span>Drag a pin to a page · Double-click to edit</span></Stack
    >
    <div
      ref="world"
      class="flow-world"
      :style="{ transform: 'translate(' + offset.x + 'px,' + offset.y + 'px) scale(' + scale + ')' }"
    >
      <article
        v-for="frame in frames"
        :key="frame.file"
        :data-flow-frame="frame.file"
        :style="{ left: frame.x + 'px', top: frame.y + 'px', width: width + 'px' }"
        :class="{
          chosen: doc.file === frame.file,
          target: gesture?.source && hit(gesture.point)?.file === frame.file,
        }"
      >
        <Stack class="flow-head" variant="horizontal">
          <Button
            v-if="frame.name === doc.flow.root"
            size="small"
            aria-label="Play flow from start"
            @click="emit('play')"
            ><Icon name="play" />Flow start</Button
          >
          <Button
            size="small"
            variant="ghost"
            :aria-label="'Edit frame ' + frame.file"
            @click="emit('open', frame.file)"
            >{{ frame.title }} ↗</Button
          >
          <small>{{ frame.path }}</small>
        </Stack>
        <div
          class="flow-paper"
          :data-theme="theme"
          :style="paint"
          @click.capture.stop.prevent="
            !hand &&
            emit('pick', {
              file: frame.file,
              id: $event.target.closest('[data-flow-node]')?.dataset.flowNode ?? frame.layers[0].id,
            })
          "
          @dblclick.prevent.stop="emit('open', frame.file)"
          @pointerdown.capture.prevent
          @dragstart.prevent
        >
          <Content :frame="frame" />
        </div>
      </article>
      <svg class="flow-wires" :width="bounds.w" :height="bounds.h" aria-hidden="true">
        <defs>
          <marker
            :id="arrow"
            viewBox="0 0 10 10"
            refX="9"
            refY="5"
            markerWidth="7"
            markerHeight="7"
            orient="auto"
          >
            <path d="M1 1L9 5L1 9" stroke="#68bcff" stroke-width="2" fill="none" />
          </marker>
        </defs>
        <path
          v-for="p in wires"
          :key="p.file + p.id"
          :data-flow-link="p.id"
          :data-flow-source="p.file"
          :data-flow-destination="p.to"
          :d="p.d"
          :class="{ local: p.file === doc.file, selected: p.file === doc.file && p.id === selection }"
          :marker-end="'url(#' + arrow + ')'"
        />
        <path
          v-if="gesture?.source"
          class="selected"
          :d="path(gesture.source, gesture.point)"
          :marker-end="'url(#' + arrow + ')'"
        />
      </svg>
      <Button
        v-for="p in pins"
        :key="p.file + p.id"
        class="flow-pin"
        variant="ghost"
        size="small"
        :data-flow-pin="p.id"
        :data-flow-source="p.file"
        :disabled="p.locked"
        :aria-label="'Connect ' + p.label + ' from ' + p.file"
        :title="p.label + ' → ' + (p.goto ?? 'Connect')"
        :style="{
          left: p.x + 'px',
          top: p.y + 'px',
          '--pin': Math.max(14, 11 / scale) + 'px',
          '--ring': 2 / scale + 'px',
        }"
        @pointerdown.stop="start($event, p)"
        @click.stop="!$event.detail && emit('pick', { file: p.file, id: p.id })"
        ><span
      /></Button>
    </div>
  </div>
</template>
<style scoped>
.flow-board {
  position: absolute;
  inset: 0;
  overflow: hidden;
  touch-action: none;
  user-select: none;
  outline: none;
  container-type: inline-size;
}
.flow-world,
.flow-world article,
.flow-wires {
  position: absolute;
  top: 0;
  left: 0;
  transform-origin: 0 0;
}
.flow-guide {
  position: absolute;
  z-index: 4;
  top: 10px;
  left: 12px;
  align-items: center;
  gap: 12px;
  color: var(--muted);
  font-size: 12px;
  pointer-events: none;
}
.flow-guide .button,
.flow-head .button--primary {
  color: #102e46;
  background: #b4ddfb;
  border-color: transparent;
  pointer-events: auto;
}
.flow-head {
  position: absolute;
  top: -56px;
  width: 100%;
  align-items: center;
  gap: 12px;
  white-space: nowrap;
  font-size: 24px;
  color: var(--text);
}
.flow-head .button {
  font-size: 24px;
  min-width: 0;
  overflow: hidden;
  padding: 6px 10px;
  line-height: 1.25;
}
.flow-head .button--ghost {
  color: inherit;
}
.flow-head small {
  margin-left: auto;
}
.flow-head .button :deep(.button__loadingText) {
  overflow: hidden;
  text-overflow: ellipsis;
}
.flow-head .button:focus-visible {
  outline: 4px solid #afe0ff;
}
@container (max-width:570px) {
  .flow-guide span {
    font-size: 11px;
    max-width: 150px;
  }
}
.flow-paper[data-theme] {
  overflow: clip;
  min-height: 0;
  border-radius: 18px;
  box-shadow: 0 8px 40px #0005;
}
.chosen .flow-paper {
  outline: 3px solid #78bfff;
  outline-offset: 5px;
}
.target .flow-paper {
  outline: 6px solid #b9e2ff;
  outline-offset: 7px;
}
.flow-paper :deep([data-flow-selected]) {
  outline: 3px solid #3897ff;
  outline-offset: 4px;
}
.flow-wires {
  overflow: visible;
  pointer-events: none;
  z-index: 2;
}
.flow-wires > path {
  fill: none;
  stroke: #83beed;
  stroke-width: 2.2;
  opacity: 0.4;
}
.flow-wires > .local {
  opacity: 0.85;
  stroke-width: 3;
}
.flow-wires > .selected {
  opacity: 1;
  stroke: #138bff;
  stroke-width: 5;
  filter: drop-shadow(0 1px 2px #00418450);
}
.flow-pin.button {
  position: absolute;
  min-width: 0;
  min-height: 0;
  padding: 0;
  width: var(--pin);
  height: var(--pin);
  background: #e8f5ff;
  border: var(--ring) solid #389cf0;
  border-radius: 50%;
  transform: translate(-50%, -50%);
  z-index: 3;
  cursor: crosshair;
}
.flow-pin.button:hover,
.flow-pin.button:focus-visible {
  background: #279aff;
  outline: var(--ring) solid #acf;
}
.panning {
  cursor: grab;
}
</style>
