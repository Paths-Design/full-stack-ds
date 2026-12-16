<script setup>
import { computed, ref, shallowRef, nextTick, onMounted } from 'vue';
import Button from '@fsds/Button.vue';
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
  const id = resize ? frame.value.id : e.target.closest('[data-node]')?.dataset.node;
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
  if (overlay.value?.open) return;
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
      <input
        ref="title"
        aria-label="Document name"
        :readonly="preview"
        v-field-value="doc.title"
        @change="
          (e) => {
            send({ kind: 'title', value: e.target.value });
            e.target.value = doc.title;
          }
        "
      />
      <template v-if="!preview">
        <span class="separator"></span>
        <button title="Undo" :disabled="!doc.undo" @click="send({ kind: 'undo' })"><I name="undo" /></button>
        <button title="Redo" :disabled="!doc.redo" @click="send({ kind: 'redo' })"><I name="redo" /></button>
        <span class="status" :title="doc.folder"
          ><i v-if="doc.dirty"></i>{{ doc.dirty ? 'Unsaved' : message || 'Saved locally' }}</span
        >
        <div class="grow"></div>
        <button title="Switch theme" @click="light = !light"><I name="sun" /></button>
        <button title="Review code and save" @click="send({ kind: 'review' })">
          <I name="code" />Code &amp; save
        </button>
      </template>
      <div v-else class="grow"></div>
      <button class="primary" title="Preview" @click="togglePreview">
        <I :name="preview ? 'close' : 'play'" />{{ preview ? 'Back to editing' : 'Preview' }}
      </button>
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
          <section :data-node="frame.id" :style="style(frame)">
            <template v-for="l in layers.slice(1)" :key="l.id">
              <span v-if="l.type === 'text'" :data-node="l.id" :style="style(l)">{{ l.content }}</span>
              <div v-else :data-node="l.id" :style="style(l)">
                <Button
                  :tabindex="preview ? undefined : -1"
                  :disabled="l.disabled"
                  @click="message = 'Activated ' + l.id"
                  >{{ l.content }}</Button
                >
              </div>
            </template>
          </section>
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
        <button class="primary" @click="insert('frame')"><I name="plus" />Add frame · 560 × 360</button>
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
            <button
              v-for="t in ['Layers', 'Library']"
              :key="t"
              :class="{ chosen: t === tab }"
              @click="tab = t"
            >
              <I :name="t.toLowerCase()" />{{ t }}
            </button>
          </div>
          <label v-if="tab === 'Layers'" class="field"
            ><I name="search" /><input
              v-model="search"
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
            <button v-if="l === frame" title="Toggle children" @click="collapsed = !collapsed">
              <I :name="collapsed ? 'right' : 'down'" />
            </button>
            <button class="layer" :class="{ child: l !== frame }" @click="select(l.id)">
              <I :name="l.type" /><span>{{ l.label }}</span>
            </button>
            <I v-if="!l.visible" name="hidden" /><I
              v-if="l.locked || (frame.locked && l !== frame)"
              name="lock"
            />
          </div>
        </div>
        <div v-else class="list library">
          <button
            v-for="kind in ['frame', 'text', 'button']"
            :key="kind"
            :disabled="!canInsert(kind)"
            @click="insert(kind)"
          >
            <I :name="kind" />{{ kind === 'button' ? 'FSDS Button' : kind }}
            <div class="grow"></div>
            <I name="plus" />
          </button>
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
              >Name<input
                aria-label="Layer name"
                :disabled="frozen"
                v-field-value="active.label"
                @change="field('label', $event)"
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
              <button
                class="chip"
                title="Visibility"
                :disabled="frozen"
                @click="patch({ visible: !active.visible })"
              >
                <I :name="active.visible ? 'eye' : 'hidden'" />
              </button>
              <button
                class="chip"
                title="Lock layer"
                :disabled="active !== frame && frame.locked"
                @click="send({ kind: 'lock', id: selected })"
              >
                <I :name="active.locked ? 'lock' : 'open'" />
              </button>
            </div>
          </div>
          <fieldset :disabled="frozen">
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
                ><I :name="active.type" /><input
                  ref="content"
                  aria-label="Content"
                  v-field-value="active.content"
                  @change="field('content', $event)"
              /></label>
              <label v-if="active.type === 'text'" class="field"
                >Size<input
                  aria-label="Font size"
                  type="number"
                  v-field-value="active.size"
                  @change="field('size', $event)"
                />px</label
              >
              <label v-else class="line"
                ><input
                  type="checkbox"
                  :checked="active.disabled"
                  @change="patch({ disabled: $event.target.checked })"
                />
                Disabled</label
              >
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
                <button
                  v-for="mode in ['left', 'center', 'end']"
                  :title="'Align ' + mode"
                  :key="mode"
                  @click="align(mode)"
                >
                  <I :name="mode" />
                </button>
              </div>
            </div>
            <div class="block">
              <h3>{{ active.type === 'text' ? 'Text color' : 'Fill' }}</h3>
              <label class="field">
                <i class="swatch" :style="{ background: active.color }"></i>
                <select
                  aria-label="Fill binding"
                  :value="active.fill.startsWith('#') ? 'literal' : active.fill"
                  @change="
                    patch({ fill: $event.target.value === 'literal' ? active.color : $event.target.value })
                  "
                >
                  <option value="literal">Custom color</option>
                  <option v-for="(_, k) in doc.colors" :key="k" :value="k">Palette / {{ k }}</option>
                </select>
              </label>
              <label v-if="active.fill.startsWith('#')" class="field"
                ><input
                  type="color"
                  aria-label="Pick color"
                  :value="active.color"
                  @change="patch({ fill: $event.target.value })" /><input
                  aria-label="Custom color"
                  v-field-value="active.color"
                  @change="field('fill', $event)"
              /></label>
              <button v-else class="jump" @click="tab = 'Library'">
                <I name="palette" />Edit shared color
              </button>
            </div>
            <div class="block line">
              <button v-if="active !== frame" class="chip" @click="send({ kind: 'duplicate', id: selected })">
                <I name="duplicate" />Duplicate
              </button>
              <button
                class="chip"
                :disabled="active === frame && layers.length > 1"
                @click="send({ kind: 'remove', id: selected })"
              >
                <I name="trash" />Delete
              </button>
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
          }}<input
            :aria-label="'Token ' + k"
            v-field-value="v"
            @change="
              (e) => {
                send({ kind: 'token', key: k, value: e.target.value });
                e.target.value = v;
              }
            "
        /></label>
      </div>
      <div class="tools panel">
        <button
          v-for="(label, k) in tools"
          :key="k"
          :aria-label="label"
          :title="label"
          :disabled="!canInsert(k)"
          :class="{ chosen: tool === k }"
          @click="tool = k"
        >
          <I :name="k" />
        </button>
      </div>
      <div class="coords panel"><I name="select" />{{ cursor.join(', ') }}</div>
      <div class="zoom panel">
        <button title="Zoom out" @click="zoom(0.8)"><I name="minus" /></button>
        <button title="Actual size" @click="zoom(1 / scale)">{{ Math.round(scale * 100) }}%</button>
        <button title="Zoom in" @click="zoom(1.25)"><I name="plus" /></button>
        <span class="separator"></span><button title="Fit screen (1)" @click="fit"><I name="fit" /></button>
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
            <button title="Close" @click="overlay.close()"><I name="close" /></button>
          </div>
          <small>{{ doc.folder }}</small>
        </div>
        <div class="block">
          <div class="tabs">
            <button
              v-for="name in ['Before', 'After', 'Source']"
              :key="name"
              :class="{ chosen: codeTab === name }"
              @click="codeTab = name"
            >
              {{ name === 'Source' ? 'design.json' : 'Design.vue · ' + name }}
            </button>
          </div>
          <pre>{{
            codeTab === 'Source' ? review.json : codeTab === 'After' ? review.after : review.before
          }}</pre>
        </div>
        <div class="block line">
          <span class="grow">{{
            doc.dirty ? 'Replace design.json and Design.vue' : 'No unsaved changes'
          }}</span
          ><button @click="overlay.close()">Cancel</button
          ><button class="primary" :disabled="!doc.dirty" @click="send({ kind: 'apply', review: review.id })">
            Apply &amp; save
          </button>
        </div>
      </div>
    </dialog>
  </div>
</template>
