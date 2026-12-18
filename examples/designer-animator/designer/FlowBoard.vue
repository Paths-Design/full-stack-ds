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
  place: Function,
});
const emit = defineEmits(['pick', 'open', 'connect', 'zoom', 'create', 'arrange']);
const board = ref(),
  world = ref(),
  scale = ref(0.5),
  offset = ref({ x: 0, y: 0 });
const heights = shallowRef({}),
  measured = shallowRef([]),
  moving = shallowRef(),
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
  // Adding an edge can reorder the traversal. Reserve every saved rectangle
  // before assigning grid cells, including ones later in traversal order.
  const heightOf = (f) => heights.value[f.file] ?? 720;
  const fixed = frames
    .filter((f) => props.doc.positions[f.file])
    .map((f) => ({
      ...props.doc.positions[f.file],
      height: heightOf(f),
    }));
  let column = 0,
    top = 0,
    rowHeight = 0;
  function slot(height) {
    for (;;) {
      if (column === 3) {
        top += rowHeight + 152;
        column = rowHeight = 0;
      }
      const x = column++ * (width.value + 144);
      if (
        fixed.some(
          (p) => Math.abs(p.x - x) < width.value + 48 && top < p.y + p.height + 96 && p.y < top + height + 96,
        )
      ) {
        rowHeight = Math.max(rowHeight, height);
        continue;
      }
      rowHeight = Math.max(rowHeight, height);
      return { x, y: top };
    }
  }
  return [...ordered].map((f) => {
    const height = heightOf(f);
    return {
      ...f,
      height,
      ...(props.doc.positions[f.file] ?? slot(height)),
      ...(moving.value?.file === f.file && moving.value),
    };
  });
});
const bounds = computed(() => {
  const x = Math.min(...frames.value.map((f) => f.x)),
    y = Math.min(...frames.value.map((f) => f.y));
  return {
    x,
    y,
    w: Math.max(...frames.value.map((f) => f.x + width.value)) - x,
    h: Math.max(...frames.value.map((f) => f.y + f.height)) - y,
  };
});
// Measure inside the paper. Moving a frame translates the pins and both ends
// of its wires in the same render, independent of the viewport transform.
const pins = computed(() =>
  measured.value.flatMap((pin) => {
    const frame = frames.value.find((f) => f.file === pin.file);
    return frame ? [{ ...pin, x: pin.x + frame.x, y: pin.y + frame.y }] : [];
  }),
);
let observer, raf;
function schedule() {
  cancelAnimationFrame(raf);
  raf = requestAnimationFrame(measure);
}
function measure() {
  if (!world.value) return;
  const next = [],
    sizes = {};
  for (const article of world.value.querySelectorAll('[data-flow-frame]')) {
    const file = article.dataset.flowFrame,
      frame = frames.value.find((f) => f.file === file);
    const origin = article.getBoundingClientRect();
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
  measured.value = next;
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
  const z = Math.max(0.0001, Math.min(1, (el.clientWidth - 64) / w, (el.clientHeight - 158) / h));
  change(z, {
    x: (el.clientWidth - w * z) / 2 - (f?.x ?? bounds.value.x) * z,
    y: Math.max(56 + 58 * z, (el.clientHeight - h * z) / 2) - (f?.y ?? bounds.value.y) * z,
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
  return frames.value.findLast((f) => x >= f.x && x <= f.x + width.value && y >= f.y && y <= f.y + f.height);
}
let suppressClick = false;
function start(e, source) {
  if (!e.isPrimary || gesture.value || e.button > 1) return;
  suppressClick = false;
  if (e.target.closest('.flow-guide')) return;
  const pan = props.hand || e.button === 1;
  if (pan) source = undefined;
  const file = !pan && e.target.closest('[data-flow-frame]')?.dataset.flowFrame;
  const frame = frames.value.find((f) => f.file === file);
  if (frame && moving.value) return;
  e.preventDefault();
  board.value.focus({ preventScroll: true });
  // A tap still belongs to the original layer or title button.
  const capture = frame ? e.target : board.value;
  gesture.value = {
    pointer: e.pointerId,
    buttons: e.buttons,
    capture,
    source,
    frame,
    point: local(e),
    x: e.clientX,
    y: e.clientY,
    offset: offset.value,
  };
  capture.setPointerCapture(e.pointerId);
}
function placement(g, e) {
  return {
    file: g.frame.file,
    x: Math.round(g.frame.x + (e.clientX - g.x) / scale.value),
    y: Math.round(g.frame.y + (e.clientY - g.y) / scale.value),
  };
}
function dragged(g, e) {
  return Math.hypot(e.clientX - g.x, e.clientY - g.y) >= 5;
}
function move(e) {
  const g = gesture.value;
  if (!g || g.pointer !== e.pointerId) return;
  if (!(e.buttons & g.buttons)) return cancel();
  if (g.source) gesture.value = { ...g, point: local(e) };
  else if (g.frame) {
    if (moving.value || dragged(g, e)) {
      suppressClick = true;
      moving.value = placement(g, e);
    }
  } else offset.value = { x: g.offset.x + e.clientX - g.x, y: g.offset.y + e.clientY - g.y };
}
function release(g) {
  gesture.value = undefined;
  if (g.capture.hasPointerCapture(g.pointer)) g.capture.releasePointerCapture(g.pointer);
}
function cancel(e) {
  const g = gesture.value;
  if (!g || (e?.pointerId != null && e.pointerId !== g.pointer)) return;
  if (g.frame) {
    moving.value = undefined;
    suppressClick = true;
  }
  release(g);
}
function click(e) {
  if (e.detail && suppressClick) {
    e.stopPropagation();
    e.preventDefault();
  }
}
function escape(e) {
  if (gesture.value) {
    e.stopPropagation();
    cancel();
  }
}
async function end(e) {
  const g = gesture.value;
  if (!g || g.pointer !== e.pointerId) return;
  release(g);
  if (g.frame && (moving.value || dragged(g, e))) {
    suppressClick = true;
    const pos = placement(g, e);
    moving.value = pos;
    try {
      if (pos.x !== g.frame.x || pos.y !== g.frame.y) await props.place(pos);
    } finally {
      moving.value = undefined;
    }
    return;
  }
  if (!g.source) return;
  const dest = hit(local(e));
  const from = { file: g.source.file, id: g.source.id };
  if (!dragged(g, e)) emit('pick', from);
  else if (dest) emit('connect', { ...from, destination: dest.file });
}
function wheel(e) {
  if (gesture.value) return;
  if (e.ctrlKey || e.metaKey) {
    const r = board.value.getBoundingClientRect();
    zoomBy(Math.exp(-e.deltaY * 0.004), { x: e.clientX - r.left, y: e.clientY - r.top });
  } else offset.value = { x: offset.value.x - e.deltaX, y: offset.value.y - e.deltaY };
}
watch(
  () => [props.doc, props.theme, props.selection, heights.value],
  () => nextTick(schedule),
);
function observeFrames() {
  observer.disconnect();
  for (const el of world.value.querySelectorAll('[data-flow-frame]')) observer.observe(el);
  measure();
  nextTick(() => fit());
}
watch(() => props.doc.pages.join('/'), observeFrames, { flush: 'post' });
onMounted(() => {
  observer = new ResizeObserver(schedule);
  window.addEventListener('blur', cancel);
  observeFrames();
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
    @lostpointercapture="cancel"
    @click.capture="click"
    @dblclick.capture="click"
    @keydown.esc="escape"
    @wheel.prevent="wheel"
  >
    <Stack variant="horizontal" class="flow-guide"
      ><Button variant="secondary" size="small" :disabled="!!doc.newFile" @click="emit('create')"
        ><Icon name="plus" />New page</Button
      >
      <Button
        v-if="Object.keys(doc.positions).length"
        variant="ghost"
        size="small"
        :disabled="!!doc.newFile"
        title="Reset saved positions and fit the flow"
        @click="emit('arrange')"
        >Auto arrange</Button
      >
      <span>{{
        doc.newFile ? 'Save to edit the new page' : 'Drag frames to move · Drag pins to connect'
      }}</span>
    </Stack>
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
          moving: moving?.file === frame.file,
          target: gesture?.source && hit(gesture.point)?.file === frame.file,
        }"
      >
        <Stack class="flow-head" variant="horizontal">
          <Button
            size="small"
            variant="ghost"
            :aria-label="'Edit frame ' + frame.file"
            @click="emit('open', frame.file)"
            >{{ frame.detail ? frame.description : frame.title }} ↗</Button
          >
          <small>{{ doc.newFile === frame.file ? 'Draft · ' : '' }}{{ frame.path }}</small>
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
.flow-guide .button {
  pointer-events: auto;
  white-space: nowrap;
}
.flow-guide .button--ghost {
  color: var(--text);
}
.flow-world article,
.flow-paper :deep(*) {
  cursor: grab;
}
.flow-world article.moving {
  z-index: 1;
}
.moving .flow-paper,
.moving .flow-paper :deep(*),
.moving .flow-head {
  cursor: grabbing;
}
.moving .flow-paper {
  outline: 4px solid #78bfff;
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
  max-width: 45%;
  overflow: hidden;
  text-overflow: ellipsis;
}
.flow-head .button :deep(.button__loadingText) {
  overflow: hidden;
  text-overflow: ellipsis;
}
.flow-head .button:focus-visible {
  outline: 4px solid #afe0ff;
}
@container (max-width:620px) {
  .flow-guide span {
    display: none;
  }
  .flow-guide {
    gap: 4px;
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
