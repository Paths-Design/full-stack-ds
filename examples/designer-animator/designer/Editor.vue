<script setup>
import { computed, ref, shallowRef, nextTick, onMounted } from 'vue';
import Button from '@fsds/Button.vue';
import Select from '@fsds/controls/Select/Select.vue';
import Input from '@fsds/controls/Input/Input.vue';
import Checkbox from '@fsds/controls/Checkbox/Checkbox.vue';
import Divider from '@fsds/controls/Divider/Divider.vue';
import DraftInput from './DraftInput.vue';
import { elements, elementFor } from './elements.mjs';
import I from './Icon.vue';
import { style } from './emit.mjs';
import { invoke } from './transport.mjs';

const doc = shallowRef({ layers: [], colors: {} }),
  selected = ref(),
  notice = ref(''),
  tool = ref('select'),
  tab = ref('Layers'),
  search = ref(''),
  preview = ref(false),
  light = ref(false),
  collapsed = ref(false),
  space = ref(false);
const x = ref(0),
  y = ref(0),
  scale = ref(1),
  drag = ref(),
  cursor = ref([0, 0]),
  surface = ref(),
  overlay = ref(),
  measure = ref([0, 0]),
  review = ref(),
  codeTab = ref('After'),
  changes = ref({}),
  message = ref('');
// Pointer feedback rerenders the canvas while the inspector has a draft.
// Never write a resolved value into a focused input before its change event.
function syncField(el, { value }) {
  if (document.activeElement === el) return;
  el.defaultValue = el.value = value ?? '';
}
// Button accepts a title prop but does not forward it to its native root.
const vHint = (el, { value }) => {
  el.title = value;
};
const vFieldValue = { mounted: syncField, updated: syncField };
const title = ref(),
  content = ref();
const tools = {
  select: 'Select (V)',
  hand: 'Pan (H)',
  frame: 'Frame (F)',
  text: 'Text (T)',
  button: 'Button (B)',
};
const layers = computed(() =>
  doc.value.layers.map((l) => (l.id === drag.value?.id ? { ...l, ...changes.value } : l)),
);
const frame = computed(() => layers.value[0]),
  active = computed(() => layers.value.find((l) => l.id === selected.value));
const frozen = computed(() => active.value?.locked || frame.value?.locked);
const tagNames = {
  h1: 'Heading 1',
  h2: 'Heading 2',
  h3: 'Heading 3',
  h4: 'Heading 4',
  h5: 'Heading 5',
  h6: 'Heading 6',
  p: 'Paragraph',
  span: 'Text',
  small: 'Small print',
  strong: 'Strong',
  em: 'Emphasis',
  blockquote: 'Quote',
  section: 'Section',
  article: 'Article',
  aside: 'Aside',
  nav: 'Navigation',
  header: 'Header',
  footer: 'Footer',
  div: 'Container',
};
const htmlOptions = computed(() =>
  elements[active.value.type].map((value) => ({ value, label: tagNames[value] + ' · <' + value + '>' })),
);
const paletteOptions = computed(() => [
  { value: 'literal', label: 'Custom color' },
  ...Object.keys(doc.value.colors).map((value) => ({ value, label: 'Palette / ' + value })),
]);
const clipped = computed(() => {
  const l = active.value,
    f = frame.value;
  return (
    l &&
    f &&
    l !== f &&
    l.visible &&
    f.visible &&
    (l.x < 0 || l.y < 0 || l.x + measure.value[0] > f.width || l.y + measure.value[1] > f.height)
  );
});
function bringInside() {
  const f = frame.value,
    l = active.value;
  const fitAxis = (position, size, extent) => Math.max(0, Math.min(position, extent - size));
  patch({ x: fitAxis(l.x, measure.value[0], f.width), y: fitAxis(l.y, measure.value[1], f.height) });
}
const rows = computed(() =>
  layers.value.filter(
    (l, i) =>
      (!collapsed.value || !i || search.value) && l.label.toLowerCase().includes(search.value.toLowerCase()),
  ),
);
const view = computed(() => ({
  transform: 'translate(' + x.value + 'px,' + y.value + 'px) scale(' + scale.value + ')',
}));
const target = (id) => surface.value?.querySelector('[data-node="' + id + '"]');
function measureSelection() {
  const el = target(selected.value);
  measure.value = el ? [el.offsetWidth, el.offsetHeight] : [0, 0];
}
let waiting = Promise.resolve();
function send(op) {
  waiting = waiting
    .then(async () => {
      notice.value = '';
      const result = await invoke({ ...op, serial: doc.value.serial });
      if (result.review) {
        review.value = result.review;
        codeTab.value = 'After';
        overlay.value.showModal();
        return;
      }
      doc.value = result;
      if (op.kind === 'apply') {
        overlay.value.close();
        message.value = 'Saved to project';
      } else message.value = '';
      if (['undo', 'redo', 'insert', 'duplicate', 'remove'].includes(op.kind)) select(result.selected);
      if (op.kind === 'insert') {
        search.value = '';
        collapsed.value = false;
        tab.value = 'Layers';
      }
      await nextTick();
      measureSelection();
    })
    .catch((error) => {
      notice.value = error.message;
      overlay.value?.close();
    });
  return waiting;
}
function patch(changes, id = selected.value) {
  return send({ kind: 'patch', id, changes });
}
function field(key, event) {
  const input = event.target;
  const value = input.type === 'number' ? input.valueAsNumber : input.value;
  input.value = active.value[key];
  if (value !== active.value[key]) patch({ [key]: value });
}
function select(id) {
  selected.value = id;
  nextTick(measureSelection);
}
function fit() {
  const el = surface.value;
  if (!el) return;
  const f = frame.value ?? { x: 0, y: 0, width: 560, height: 360 };
  const side = preview.value ? 30 : el.clientWidth < 1050 ? 440 : 552;
  scale.value = Math.max(
    0.05,
    Math.min(1, (el.clientWidth - side) / f.width, (el.clientHeight - 164) / f.height),
  );
  x.value = Math.round(el.clientWidth / 2 - (f.x + f.width / 2) * scale.value);
  y.value = Math.round(el.clientHeight / 2 - (f.y + f.height / 2) * scale.value) - 12;
}
function zoom(factor, px = surface.value.clientWidth / 2, py = surface.value.clientHeight / 2) {
  const next = Math.min(4, Math.max(0.05, scale.value * factor));
  x.value = px - ((px - x.value) * next) / scale.value;
  y.value = py - ((py - y.value) * next) / scale.value;
  scale.value = next;
}
function pan(event) {
  const rect = surface.value.getBoundingClientRect();
  if (event.ctrlKey || event.metaKey)
    zoom(Math.exp(-event.deltaY * 0.01), event.clientX - rect.x, event.clientY - rect.y);
  else if (!preview.value) {
    x.value -= event.deltaX;
    y.value -= event.deltaY;
  }
}
function canInsert(type) {
  if (type === 'frame') return !frame.value;
  if (['text', 'button'].includes(type)) return frame.value?.visible && !frame.value.locked;
  return true;
}
async function insert(type, where) {
  if (!canInsert(type)) return;
  tool.value = 'select';
  const at =
    where ??
    (type === 'frame'
      ? { x: 0, y: 0 }
      : {
          x: Math.min(40, frame.value.width - 70),
          y: Math.min(frame.value.height - 40, 32 + (layers.value.length - 1) * 52),
        });
  await send({ kind: 'insert', type, ...at });
  if (type === 'frame' && !where) fit();
}
function location(e) {
  const rect = surface.value.getBoundingClientRect();
  return [
    Math.round((e.clientX - rect.x - x.value) / scale.value),
    Math.round((e.clientY - rect.y - y.value) / scale.value),
  ];
}
function start(e) {
  if (preview.value || drag.value || e.button > 1) return;
  // Commit the focused field against its owner before pointerdown changes selection.
  if (document.activeElement?.matches('input, select')) document.activeElement.blur();
  const [a, b] = location(e);
  const mode = space.value || e.button === 1 ? 'hand' : tool.value;
  if (mode === 'button' || mode === 'text') {
    const f = frame.value;
    if (!f || a < f.x || b < f.y || a >= f.x + f.width || b >= f.y + f.height) {
      notice.value = 'Place the layer inside the frame';
      return;
    }
    insert(mode, { x: a - f.x, y: b - f.y });
    return;
  }
  const resize = e.target.closest('.handle');
  const id = resize
    ? frame.value.id
    : (e.target.closest('[data-recover]')?.dataset.recover ?? e.target.closest('[data-node]')?.dataset.node);
  if (mode === 'select') {
    select(id);
    if (!id || frozen.value) return;
  }
  surface.value.setPointerCapture(e.pointerId);
  drag.value = {
    id: mode === 'select' ? id : null,
    mode: resize ? 'resize' : mode,
    a,
    b,
    px: e.clientX,
    py: e.clientY,
    ox: x.value,
    oy: y.value,
  };
}
function move(e) {
  cursor.value = location(e);
  const d = drag.value;
  if (!d) return;
  const dx = e.clientX - d.px,
    dy = e.clientY - d.py;
  const u = Math.round(dx / scale.value),
    v = Math.round(dy / scale.value);
  if (d.mode === 'hand') {
    x.value = d.ox + dx;
    y.value = d.oy + dy;
    return;
  }
  const l = doc.value.layers.find((l) => l.id === d.id);
  if (d.mode === 'frame')
    changes.value = {
      x: Math.min(d.a, d.a + u),
      y: Math.min(d.b, d.b + v),
      width: Math.abs(u),
      height: Math.abs(v),
    };
  else if (d.mode === 'resize')
    changes.value = { width: Math.max(80, l.width + u), height: Math.max(80, l.height + v) };
  else if (Math.abs(dx) + Math.abs(dy) > 2) changes.value = { x: l.x + u, y: l.y + v };
  nextTick(measureSelection);
}
function cancel() {
  drag.value = null;
  changes.value = {};
  nextTick(measureSelection);
}
async function end() {
  const d = drag.value;
  if (!d) return;
  const values = changes.value;
  if (d.mode === 'frame') {
    if (values.width >= 80 && values.height >= 80) await insert('frame', values);
    else await insert('frame', { x: d.a, y: d.b });
  } else if (d.id && Object.keys(values).length) await patch(values, d.id);
  cancel();
}
function align(mode) {
  const spare = frame.value.width - measure.value[0];
  patch({ x: mode === 'left' ? 0 : mode === 'center' ? Math.round(spare / 2) : spare });
}
function focusContent() {
  if (!frozen.value && content.value) {
    content.value.focus();
    content.value.select();
  }
}
function togglePreview() {
  preview.value = !preview.value;
  message.value = '';
  tool.value = 'select';
  nextTick(fit);
}
function key(e) {
  if (overlay.value?.open || e.isComposing) return;
  const k = e.key.toLowerCase(),
    mod = e.metaKey || e.ctrlKey;
  if (mod && k === 's') {
    e.preventDefault();
    if (!preview.value) {
      e.target.blur();
      send({ kind: 'review' });
    }
    return;
  }
  // Leave navigation and Escape to the FSDS listbox.
  if (e.target.closest('[data-fsds-component="select"]') && !mod) return;
  if (e.target.matches('input,select,textarea')) {
    if (k === 'enter' || k === 'escape') {
      if (k === 'escape') e.target.value = e.target.defaultValue;
      e.target.blur();
    }
    return;
  }
  if (k === 'escape') {
    if (preview.value) togglePreview();
    else {
      cancel();
      tool.value = 'select';
      select();
    }
    return;
  }
  if (preview.value || drag.value) return;
  if (mod && k === 'z') {
    e.preventDefault();
    send({ kind: e.shiftKey ? 'redo' : 'undo' });
    return;
  }
  if (mod && k === 'd' && active.value) {
    e.preventDefault();
    send({ kind: 'duplicate', id: selected.value });
    return;
  }
  if (mod || e.altKey) return;
  const type = { v: 'select', h: 'hand', f: 'frame', t: 'text', b: 'button' }[k];
  if (type && canInsert(type)) tool.value = type;
  if (k === ' ' && !e.target.closest('button')) {
    e.preventDefault();
    space.value = true;
  }
  if (k === '1') fit();
  if (!active.value || frozen.value) return;
  if (k === 'delete' || k === 'backspace') send({ kind: 'remove', id: selected.value });
  const delta = { arrowleft: [-1, 0], arrowright: [1, 0], arrowup: [0, -1], arrowdown: [0, 1] }[k];
  if (delta) {
    e.preventDefault();
    const step = e.shiftKey ? 10 : 1;
    send({ kind: 'nudge', id: active.value.id, dx: delta[0] * step, dy: delta[1] * step });
  }
}
onMounted(async () => {
  window.addEventListener('keydown', key);
  window.addEventListener('keyup', (e) => {
    if (e.key === ' ') space.value = false;
  });
  window.addEventListener('blur', () => {
    space.value = false;
    cancel();
  });
  window.addEventListener('resize', fit);
  window.addEventListener('beforeunload', (e) => {
    if (doc.value.dirty) {
      e.preventDefault();
      e.returnValue = true;
    }
  });
  await send({ kind: 'read' });
  fit();
  select(frame.value?.id);
});
</script>
<template>
  <div class="studio" :class="{ light }">
    <header class="bar">
      <strong class="brand">DS</strong>
      <DraftInput
        ref="title"
        aria-label="Document name"
        :readonly="preview"
        :value="doc.title"
        @commit="
          (e) => {
            send({ kind: 'title', value: e.target.value });
            e.target.value = doc.title;
          }
        "
      />
      <template v-if="!preview">
        <Divider class="separator" orientation="vertical" decorative />
        <Button
          variant="ghost"
          size="small"
          v-hint="'Undo'"
          aria-label="Undo"
          :disabled="!doc.undo"
          @click="send({ kind: 'undo' })"
          ><I name="undo"
        /></Button>
        <Button
          variant="ghost"
          size="small"
          v-hint="'Redo'"
          aria-label="Redo"
          :disabled="!doc.redo"
          @click="send({ kind: 'redo' })"
          ><I name="redo"
        /></Button>
        <span class="status" :title="doc.folder"
          ><i v-if="doc.dirty"></i>{{ doc.dirty ? 'Unsaved' : message || 'Saved locally' }}</span
        >
        <div class="grow"></div>
        <Button
          variant="ghost"
          size="small"
          v-hint="'Switch theme'"
          aria-label="Switch theme"
          @click="light = !light"
          ><I name="sun"
        /></Button>
        <Button
          variant="ghost"
          size="small"
          v-hint="'Review code and save'"
          @click="send({ kind: 'review' })"
        >
          <I name="code" />Code &amp; save
        </Button>
      </template>
      <div v-else class="grow"></div>
      <Button variant="ghost" size="small" class="primary" v-hint="'Preview'" @click="togglePreview">
        <I :name="preview ? 'close' : 'play'" />{{ preview ? 'Back to editing' : 'Preview' }}
      </Button>
    </header>
    <main
      class="surface"
      ref="surface"
      :class="{ placing: !['select', 'hand'].includes(tool), panning: space || tool === 'hand', preview }"
      @pointerdown="start"
      @pointermove="move"
      @pointerup="end"
      @pointercancel="cancel"
      @wheel.prevent="pan"
      @dblclick="focusContent"
    >
      <div class="viewport" :style="view">
        <div
          v-if="drag?.mode === 'frame'"
          class="sketch"
          :style="{
            left: changes.x + 'px',
            top: changes.y + 'px',
            width: changes.width + 'px',
            height: changes.height + 'px',
          }"
        ></div>
        <template v-if="frame">
          <component :is="elementFor(frame.type, frame.element)" :data-node="frame.id" :style="style(frame)">
            <template v-for="l in layers.slice(1)" :key="l.id">
              <component
                v-if="l.type === 'text'"
                :is="elementFor(l.type, l.element)"
                :data-node="l.id"
                :style="style(l)"
                >{{ l.content }}</component
              >
              <div v-else :data-node="l.id" :style="style(l)">
                <Button
                  :tabindex="preview ? undefined : -1"
                  :disabled="l.disabled"
                  @click="message = 'Activated ' + l.id"
                  >{{ l.content }}</Button
                >
              </div>
            </template>
          </component>
          <template v-if="!preview && frame.visible">
            <small
              class="caption"
              :style="{
                left: frame.x + 'px',
                top: frame.y + 'px',
                transform: 'scale(' + 1 / scale + ') translateY(-125%)',
              }"
              >{{ frame.label }}</small
            >
            <div
              v-if="active?.visible"
              class="selection"
              :data-recover="clipped && !frozen && tool === 'select' && !space ? active.id : undefined"
              :style="{
                left: active.x + (active === frame ? 0 : frame.x) + 'px',
                top: active.y + (active === frame ? 0 : frame.y) + 'px',
                width: measure[0] + 'px',
                height: measure[1] + 'px',
                '--inverse': 1 / scale,
              }"
            >
              <i v-if="active === frame && !frozen" class="handle" title="Resize frame"></i>
              <small>{{ measure[0] }} × {{ measure[1] }}</small>
            </div>
          </template>
        </template>
      </div>
    </main>
    <template v-if="!preview">
      <div v-if="!frame && !drag && tool !== 'frame' && doc.folder" class="intro">
        <div class="art"><i></i><i></i><I name="frame" /></div>
        <h1>Start with a frame</h1>
        <p>Choose a starting size or press F to draw.</p>
        <Button variant="ghost" size="small" class="primary" @click="insert('frame')"
          ><I name="plus" />Add frame · 560 × 360</Button
        >
      </div>
      <aside class="panel layers">
        <div class="block">
          <h2>Layers &amp; Library</h2>
          <div class="meta">
            <I name="layers" /> {{ layers.length }} layers <span>·</span> Revision {{ doc.revision }}
          </div>
        </div>
        <div class="block compact">
          <div class="tabs">
            <Button
              variant="ghost"
              size="small"
              v-for="t in ['Layers', 'Library']"
              :key="t"
              :class="{ chosen: t === tab }"
              :aria-pressed="t === tab"
              @click="tab = t"
            >
              <I :name="t.toLowerCase()" />{{ t }}
            </Button>
          </div>
          <label v-if="tab === 'Layers'" class="field"
            ><I name="search" /><Input
              :value="search"
              @change="search = $event"
              placeholder="Search layers"
              aria-label="Search layers"
          /></label>
        </div>
        <div v-if="tab === 'Layers'" class="list">
          <p v-if="!rows.length" class="quiet">{{ search ? 'No matching layers' : 'No layers yet' }}</p>
          <div
            v-for="l in rows"
            :key="l.id"
            :data-layer="l.id"
            class="row"
            :class="{ chosen: selected === l.id, dim: !l.visible }"
          >
            <Button
              variant="ghost"
              size="small"
              v-if="l === frame"
              v-hint="'Toggle children'"
              aria-label="Toggle children"
              @click="collapsed = !collapsed"
            >
              <I :name="collapsed ? 'right' : 'down'" />
            </Button>
            <Button
              variant="ghost"
              size="small"
              class="layer"
              :class="{ child: l !== frame }"
              @click="select(l.id)"
            >
              <I :name="l.type" /><span>{{ l.label }}</span>
            </Button>
            <I v-if="!l.visible" name="hidden" /><I
              v-if="l.locked || (frame.locked && l !== frame)"
              name="lock"
            />
          </div>
        </div>
        <div v-else class="list library">
          <Button
            variant="ghost"
            size="small"
            v-for="kind in ['frame', 'text', 'button']"
            :key="kind"
            :disabled="!canInsert(kind)"
            @click="insert(kind)"
          >
            <I :name="kind" />{{ kind === 'button' ? 'FSDS Button' : kind }}
            <span class="grow"></span>
            <I name="plus" />
          </Button>
        </div>
      </aside>
      <aside class="panel properties">
        <div class="block">
          <h2>Properties</h2>
          <small>{{ active?.type === 'button' ? 'FSDS Button' : active?.type || 'Canvas' }}</small>
        </div>
        <template v-if="active">
          <div class="block">
            <label class="field"
              >Name<DraftInput
                aria-label="Layer name"
                :disabled="frozen"
                :value="active.label"
                @commit="field('label', $event)"
            /></label>
            <div class="line">
              <label class="field grow"
                >Opacity<input
                  aria-label="Opacity"
                  type="number"
                  :disabled="frozen"
                  v-field-value="active.opacity"
                  @change="field('opacity', $event)"
                />%</label
              >
              <Button
                variant="ghost"
                size="small"
                class="chip"
                v-hint="'Visibility'"
                aria-label="Visibility"
                :aria-pressed="active.visible"
                :disabled="frozen"
                @click="patch({ visible: !active.visible })"
              >
                <I :name="active.visible ? 'eye' : 'hidden'" />
              </Button>
              <Button
                variant="ghost"
                size="small"
                class="chip"
                v-hint="'Lock layer'"
                aria-label="Lock layer"
                :aria-pressed="active.locked"
                :disabled="active !== frame && frame.locked"
                @click="send({ kind: 'lock', id: selected })"
              >
                <I :name="active.locked ? 'lock' : 'open'" />
              </Button>
            </div>
          </div>
          <fieldset :disabled="frozen">
            <div class="block element-field">
              <h3>HTML element</h3>
              <p v-if="!active.element">Restart the Designer host to edit HTML.</p>
              <code v-else-if="active.type === 'button'">&lt;button&gt; · FSDS Button</code>
              <Select
                v-else
                :key="active.id"
                trigger-label="HTML element"
                size="sm"
                :options="htmlOptions"
                :value="active.element"
                :disabled="frozen"
                :default-open="false"
                @change="patch({ element: $event })"
              />
              <Button
                variant="ghost"
                size="small"
                v-if="clipped"
                class="chip restore"
                :disabled="frozen"
                @click="bringInside"
                ><I name="fit" />Bring into frame</Button
              >
            </div>
            <div v-if="active === frame" class="diagram">
              <div>
                <i>{{ active.radius }}</i
                ><i>{{ active.radius }}</i
                ><i>{{ active.radius }}</i
                ><i>{{ active.radius }}</i
                ><strong>{{ active.width }} × {{ active.height }}</strong>
              </div>
              <small>Border box · Corner radius in px</small>
            </div>
            <div v-else class="block">
              <h3>{{ active.type === 'text' ? 'Typography' : 'Instance' }}</h3>
              <label class="field"
                ><I :name="active.type" /><DraftInput
                  ref="content"
                  aria-label="Content"
                  :value="active.content"
                  @commit="field('content', $event)"
              /></label>
              <label v-if="active.type === 'text'" class="field"
                >Size<input
                  aria-label="Font size"
                  type="number"
                  v-field-value="active.size"
                  @change="field('size', $event)"
                />px</label
              >
              <div v-else class="line">
                <Checkbox
                  aria-label="Disabled"
                  :disabled="frozen"
                  :checked="active.disabled"
                  @change="patch({ disabled: $event })"
                />Disabled
              </div>
            </div>
            <div class="block">
              <h3>Layout</h3>
              <div class="grid">
                <label
                  v-for="k in active === frame ? ['width', 'height', 'x', 'y'] : ['x', 'y']"
                  :key="k"
                  class="field"
                  >{{ k[0].toUpperCase()
                  }}<input type="number" :aria-label="k" v-field-value="active[k]" @change="field(k, $event)"
                /></label>
              </div>
              <label v-if="active === frame" class="field"
                >Radius<input
                  type="number"
                  aria-label="Radius"
                  v-field-value="active.radius"
                  @change="field('radius', $event)"
                />px</label
              >
              <div class="tabs" v-else>
                <Button
                  variant="ghost"
                  size="small"
                  v-for="mode in ['left', 'center', 'end']"
                  v-hint="'Align ' + mode"
                  :aria-label="'Align ' + mode"
                  :key="mode"
                  @click="align(mode)"
                >
                  <I :name="mode" />
                </Button>
              </div>
            </div>
            <div class="block">
              <h3>{{ active.type === 'text' ? 'Text color' : 'Fill' }}</h3>
              <div class="paint-field">
                <i class="swatch" :style="{ background: active.color }"></i>
                <Select
                  :key="active.id"
                  trigger-label="Fill binding"
                  size="sm"
                  :default-open="false"
                  :options="paletteOptions"
                  :disabled="frozen"
                  :value="active.fill.startsWith('#') ? 'literal' : active.fill"
                  @change="patch({ fill: $event === 'literal' ? active.color : $event })"
                />
              </div>
              <label v-if="active.fill.startsWith('#')" class="field"
                ><input
                  type="color"
                  aria-label="Pick color"
                  :value="active.color"
                  @change="patch({ fill: $event.target.value })" /><DraftInput
                  aria-label="Custom color"
                  :value="active.color"
                  @commit="field('fill', $event)"
              /></label>
              <Button variant="ghost" size="small" v-else class="jump" @click="tab = 'Library'">
                <I name="palette" />Edit shared color
              </Button>
            </div>
            <div class="block line">
              <Button
                variant="ghost"
                size="small"
                v-if="active !== frame"
                class="chip"
                @click="send({ kind: 'duplicate', id: selected })"
              >
                <I name="duplicate" />Duplicate
              </Button>
              <Button
                variant="ghost"
                size="small"
                class="chip"
                :disabled="active === frame && layers.length > 1"
                @click="send({ kind: 'remove', id: selected })"
              >
                <I name="trash" />Delete
              </Button>
            </div>
          </fieldset>
        </template>
        <div v-else class="block"><p class="quiet">Select a layer to edit it here.</p></div>
      </aside>
      <div v-if="tab === 'Library'" class="panel palette block">
        <h3>Project colors</h3>
        <label v-for="(v, k) in doc.colors" :key="k" class="field"
          ><input
            type="color"
            :value="v"
            :aria-label="'Pick ' + k"
            @change="send({ kind: 'token', key: k, value: $event.target.value })" />{{ k
          }}<DraftInput
            :aria-label="'Token ' + k"
            :value="v"
            @commit="
              (e) => {
                send({ kind: 'token', key: k, value: e.target.value });
                e.target.value = v;
              }
            "
        /></label>
      </div>
      <div class="tools panel" role="group" aria-label="Creation tools">
        <Button
          variant="ghost"
          size="small"
          v-for="(label, k) in tools"
          :key="k"
          :aria-label="label"
          v-hint="label"
          :disabled="!canInsert(k)"
          :class="{ chosen: tool === k }"
          :aria-pressed="tool === k"
          @click="tool = k"
        >
          <I :name="k" />
        </Button>
      </div>
      <div class="coords panel"><I name="select" />{{ cursor.join(', ') }}</div>
      <div class="zoom panel">
        <Button variant="ghost" size="small" v-hint="'Zoom out'" aria-label="Zoom out" @click="zoom(0.8)"
          ><I name="minus"
        /></Button>
        <Button variant="ghost" size="small" v-hint="'Actual size'" @click="zoom(1 / scale)"
          >{{ Math.round(scale * 100) }}%</Button
        >
        <Button variant="ghost" size="small" v-hint="'Zoom in'" aria-label="Zoom in" @click="zoom(1.25)"
          ><I name="plus"
        /></Button>
        <Divider class="separator" orientation="vertical" decorative /><Button
          variant="ghost"
          size="small"
          v-hint="'Fit screen (1)'"
          aria-label="Fit screen (1)"
          @click="fit"
          ><I name="fit"
        /></Button>
      </div>
    </template>
    <div
      v-if="notice || (preview && message) || (!preview && ['frame', 'button', 'text'].includes(tool))"
      class="toast"
      role="status"
      @click="notice = ''"
    >
      {{
        notice ||
        (preview
          ? message
          : tool === 'frame'
            ? 'Drag to draw a frame'
            : 'Click inside the frame to place ' + tool)
      }}
    </div>
    <dialog ref="overlay" class="panel review">
      <div v-if="review">
        <div class="block">
          <div class="line">
            <h2 class="grow">Review project changes</h2>
            <Button variant="ghost" size="small" v-hint="'Close'" aria-label="Close" @click="overlay.close()"
              ><I name="close"
            /></Button>
          </div>
          <small>{{ doc.folder }}</small>
        </div>
        <div class="block">
          <div class="tabs">
            <Button
              variant="ghost"
              size="small"
              v-for="name in ['Before', 'After', 'Source']"
              :key="name"
              :class="{ chosen: codeTab === name }"
              @click="codeTab = name"
            >
              {{ name === 'Source' ? 'design.json' : 'Design.vue · ' + name }}
            </Button>
          </div>
          <pre>{{
            codeTab === 'Source' ? review.json : codeTab === 'After' ? review.after : review.before
          }}</pre>
        </div>
        <div class="block line">
          <span class="grow">{{
            doc.dirty ? 'Replace design.json and Design.vue' : 'No unsaved changes'
          }}</span
          ><Button variant="ghost" size="small" @click="overlay.close()">Cancel</Button
          ><Button
            variant="ghost"
            size="small"
            class="primary"
            :disabled="!doc.dirty"
            @click="send({ kind: 'apply', review: review.id })"
          >
            Apply &amp; save
          </Button>
        </div>
      </div>
    </dialog>
  </div>
</template>
