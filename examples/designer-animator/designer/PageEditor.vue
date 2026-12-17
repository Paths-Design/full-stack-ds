<script setup>
import { computed, h, nextTick, onMounted, ref, shallowRef, watch, onUnmounted } from 'vue';
import { Button, Select } from '@fsds/vue';
import { renderer } from '../../declarative-app/vue/render.js';
import { invoke } from './transport.mjs';
import { search } from './search.mjs';
import { library, dropProblem } from './structure.mjs';
import { usePageDrag } from './page-drag.mjs';
import Icon from './Icon.vue';

const doc = shallowRef(),
  selection = ref(''),
  query = ref(''),
  theme = ref('day');
const message = ref(''),
  failure = ref(''),
  pending = ref(false),
  review = ref(),
  modal = ref(),
  canvas = ref();
const active = computed(() => doc.value.layers.find((l) => l.id === selection.value));
const layers = computed(() =>
  search(doc.value.layers, query.value, (l) => ({
    name: l.label,
    tags: [l.ref, l.frame, l.goto, l.action].filter(Boolean),
    category: l.ref,
  })),
);

const tab = ref('Layers'),
  librarySearch = ref(''),
  dimensions = ref('');
const components = computed(() =>
  search(library, librarySearch.value, (item) => ({
    name: item.name,
    tags: [item.detail],
    category: 'Component',
  })),
);
const find = (id) => doc.value?.layers.find((layer) => layer.id === id);
const container = computed(() => {
  const layer = find(active.value?.field) ?? active.value;
  return layer?.direction ? layer : find(layer?.parent ?? layer?.branchParent);
});
const stacks = computed(() =>
  doc.value.layers.filter((l) => l.direction).map((l, i) => ({ ...l, title: i + 1 + ' · ' + l.label })),
);
const destinations = computed(() =>
  stacks.value.filter(
    (l) => l.id === active.value.parent || !dropProblem({ kind: 'move', index: l.count }, active.value, l),
  ),
);
const indexLabel = computed(() =>
  active.value.parent ? active.value.index + 1 + ' of ' + find(active.value.parent).count : '',
);
function structural(op) {
  if (!op) return;
  send(op);
}
function insert(component) {
  const parent = container.value;
  if (parent) structural({ kind: 'insert', component, parent: parent.id, index: parent.count });
}
function reposition(parent, index) {
  structural({ kind: 'move', id: active.value.id, parent, index });
}
function moving(id) {
  const layer = find(id);
  if (!layer) return;
  return { kind: 'move', id: layer.field ?? id };
}
const { cue, begin, click, resetClick } = usePageDrag({
  doc,
  canvas,
  find,
  submit: structural,
  fail: (text) => {
    failure.value = text;
  },
});
function heading(node) {
  const text = node['fsds.Text']?.props;
  if (text?.variant === 'headline') return text.children;
  for (const child of node['fsds.Stack']?.props.children ?? []) {
    const value = heading(child);
    if (value) return value;
  }
}
const frameTitle = computed(() => heading(doc.value.tree) ?? doc.value.name);
const boxStyle = computed(() => {
  const r = cue.value?.box;
  if (r) return { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' };
});
const iconFor = (l) => library.find((item) => item.name === l.ref.split('.').at(-1))?.icon ?? 'frame';
let observer;
watch(canvas, (el) => {
  observer?.disconnect();
  if (!el) return;
  observer = new ResizeObserver(() => {
    dimensions.value = el.offsetWidth + ' × ' + el.offsetHeight;
  });
  observer.observe(el);
});
onUnmounted(() => observer?.disconnect());

const view = computed(() => ({
  values: new Map(),
  flags: new Map(),
  scene: 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(doc.value.artwork[theme.value]),
}));
const style = computed(() =>
  Object.fromEntries([
    ...Object.entries(doc.value.themes[theme.value]).map(([k, v]) => ['--' + k, v]),
    ...Object.entries(doc.value.layout).map(([k, v]) => ['--trail-' + k, v + 'px']),
  ]),
);
const render = renderer(view, { activate() {}, update() {} }, (body) =>
  body.designerId
    ? {
        tabindex: -1,
        'data-layer': body.designerId,
        'data-stack': body.designerId.endsWith('/fsds.Stack') ? 'yes' : undefined,
        draggable: false,
        'data-picked': body.designerId === selection.value ? 'yes' : undefined,
      }
    : { tabindex: -1 },
);
const Page = () => h('section', {}, [render(doc.value.tree)]);
function pick(id, reveal = false) {
  if (!id) return;
  selection.value = id;
  if (reveal)
    nextTick(() => canvas.value.querySelector('[data-picked]')?.scrollIntoView({ block: 'nearest' }));
}
function inspect(event) {
  event.preventDefault();
  document.activeElement?.blur();
  const layer = event.target.closest('[data-layer]');
  if (layer) pick(layer.dataset.layer);
}
let queue = Promise.resolve();
let lastFailure = 0,
  treeVersion = 0;
function send(op) {
  const attempt = lastFailure,
    version = treeVersion;
  queue = queue.then(async () => {
    if (attempt !== lastFailure) return;
    if (version !== treeVersion && ['insert', 'move', 'patch'].includes(op.kind)) {
      failure.value = 'The layout changed. Select the layer and try again.';
      lastFailure++;
      return;
    }
    pending.value = true;
    message.value = '';
    failure.value = '';
    try {
      const result = await invoke({ ...op, serial: doc.value?.serial });
      if (result.review) {
        review.value = result.review;
        await nextTick();
        modal.value.showModal();
      } else {
        doc.value = result;
        if (['insert', 'move', 'undo', 'redo', 'discard'].includes(op.kind)) {
          treeVersion++;
          pick(result.selected ?? result.layers[0].id, true);
          query.value = '';
          if (op.kind === 'move') tab.value = 'Layers';
        } else if (op.kind === 'read') pick(result.layers[0].id);
        if (op.kind === 'apply') {
          modal.value.close();
          message.value = 'Saved to pages/' + result.file;
        }
        if (op.kind === 'discard') message.value = 'Changes discarded';
      }
    } catch (error) {
      modal.value?.close();
      lastFailure++;
      failure.value = error.message;
    } finally {
      pending.value = false;
    }
  });
  return queue;
}
function patch(id, key, value) {
  if (doc.value.layers.find((l) => l.id === id)?.fields.find((f) => f.key === key)?.value !== value)
    send({ kind: 'patch', id, key, value });
}
function changed(event) {
  const { layer, key } = event.target.dataset;
  patch(layer, key, event.target.value);
  event.target.value = doc.value.layers.find((l) => l.id === layer).fields.find((f) => f.key === key).value;
}
const discardDialog = ref();
onMounted(() => send({ kind: 'read' }));
</script>

<template>
  <div
    class="page-studio"
    @pointerdown.capture="resetClick"
    @click.capture="click"
    :class="{ dragging: cue }"
  >
    <header class="page-toolbar">
      <b class="page-mark">DS</b><strong>Designer</strong>
      <span v-if="doc" class="page-file">{{ doc.title }} / pages/{{ doc.file }}</span>
      <span class="spacer" />
      <template v-if="doc">
        <span class="save-status" :class="{ dirty: doc.dirty }">{{ doc.dirty ? 'Unsaved' : 'Saved' }}</span>
        <Button
          variant="ghost"
          size="small"
          :disabled="!doc.undo"
          aria-label="Undo"
          @click="send({ kind: 'undo' })"
          ><Icon name="undo"
        /></Button>
        <Button
          variant="ghost"
          size="small"
          :disabled="!doc.redo"
          aria-label="Redo"
          @click="send({ kind: 'redo' })"
          ><Icon name="redo"
        /></Button>
        <Button
          variant="ghost"
          size="small"
          aria-label="Switch preview theme"
          @click="theme = theme === 'day' ? 'night' : 'day'"
          >{{ theme === 'day' ? 'Night' : 'Day' }}</Button
        >
        <Button variant="secondary" size="small" @click="send({ kind: 'review' })">Review &amp; save</Button>
      </template>
    </header>
    <div v-if="failure || message" class="page-message" :role="failure ? 'alert' : 'status'">
      {{ failure || message }}
    </div>
    <template v-if="doc">
      <aside class="page-sidebar page-layers">
        <div class="page-tabs" aria-label="Assets">
          <button
            v-for="name in ['Layers', 'Library']"
            :key="name"
            :aria-pressed="tab === name"
            @click="tab = name"
          >
            <Icon :name="name.toLowerCase()" />{{ name }}
          </button>
        </div>
        <template v-if="tab === 'Layers'">
          <input type="search" v-model="query" placeholder="Search layers" aria-label="Search layers" />
          <nav aria-label="Page layers">
            <button
              v-for="layer in layers"
              :key="layer.id"
              class="page-layer"
              :data-row="layer.id"
              :title="layer.ref + ' · ' + layer.label"
              :style="{ paddingLeft: (query ? 6 : 6 + layer.depth * 12) + 'px' }"
              :aria-pressed="selection === layer.id"
              @pointerdown="begin($event, moving(layer.id))"
              @click="pick(layer.id, true)"
            >
              <Icon :name="iconFor(layer)" /><span>{{ layer.label }}</span>
              <small
                v-if="layer.action || layer.goto || layer.label.includes('{')"
                class="bound"
                :title="layer.action || layer.goto || 'Data binding'"
                ><Icon name="code"
              /></small>
            </button>
            <p v-if="!layers.length">No matching layers</p>
          </nav>
          <footer>{{ doc.layers.length }} layers · Vue</footer>
        </template>
        <template v-else>
          <input
            type="search"
            v-model="librarySearch"
            aria-label="Search library"
            placeholder="Search library"
          />
          <h2>Components</h2>
          <div class="palette-list">
            <button
              v-for="item in components"
              :key="item.name"
              :aria-label="'Insert ' + item.name"
              :data-component="item.name"
              :title="'Drag to a Stack or insert in ' + (container?.label ?? 'the selected Stack')"
              @pointerdown="begin($event, { kind: 'insert', component: item.name })"
              @click="insert(item.name)"
            >
              <span class="asset-icon"><Icon :name="item.icon" /></span
              ><span
                ><b>{{ item.name }}</b
                ><small>{{ item.detail }}</small></span
              >
              <Icon name="plus" />
            </button>
            <p v-if="!components.length">No matching components</p>
          </div>
          <footer>
            Drag onto a Stack or click to add to {{ container?.label ?? 'the selected Stack' }}.
          </footer>
        </template>
      </aside>
      <main class="page-workspace">
        <div class="canvas-frame" :style="{ maxWidth: doc.layout.width + 'px' }">
          <div class="canvas-title">
            <Icon name="frame" /><span>{{ doc.title }} / {{ frameTitle }}</span
            ><small>{{ dimensions }}</small>
          </div>
          <div
            class="page-paper"
            ref="canvas"
            :style="style"
            :data-theme="theme"
            @click.capture.stop="inspect"
            @pointerdown.capture.prevent="
              begin($event, moving($event.target.closest('[data-layer]')?.dataset.layer))
            "
          >
            <Page />
          </div>
        </div>
      </main>
      <div v-if="cue" class="drag-cue" :class="{ invalid: cue.problem }" aria-hidden="true">
        <span v-if="cue.box" class="drop-box" :style="boxStyle" />
        <span v-if="cue.line" class="drop-bar" :style="cue.line" />
        <span class="drag-item" :style="{ left: cue.x + 'px', top: cue.y + 'px' }">{{
          cue.problem || cue.description || cue.label
        }}</span>
      </div>
      <aside v-if="active" class="page-sidebar page-inspector">
        <h2>Properties</h2>
        <div class="page-details">
          <strong>{{ active.ref }}</strong>
          <p v-if="active.frame">Layout · {{ active.frame }}</p>
          <p v-if="active.repeat">Repeated template · All records</p>
          <p v-if="active.empty">Empty collection template</p>
        </div>
        <div v-if="active.fields.length" :key="active.id" class="page-details">
          <template v-for="f in active.fields" :key="f.key">
            <label v-if="!f.options"
              >{{ f.label }}
              <textarea
                rows="3"
                :aria-label="f.label"
                :value="f.value"
                :data-layer="active.id"
                :data-key="f.key"
                @change="changed"
                @keydown.enter.exact.prevent="$event.target.blur()"
              ></textarea>
            </label>
            <div v-else class="page-row">
              <span>{{ f.label }}</span>
              <Select
                :trigger-label="f.label"
                :options="f.options.map((value) => ({ label: value, value }))"
                :value="f.value"
                :default-open="false"
                size="sm"
                @change="patch(active.id, f.key, $event)"
              />
            </div>
          </template>
        </div>
        <div class="page-details" v-if="active.goto || active.action || active.name">
          <h2>Behavior</h2>
          <p v-if="active.goto">
            Navigate to <b>{{ active.goto }}</b>
          </p>
          <p v-if="active.action">Action · {{ active.action }}</p>
          <p v-if="active.name">Field · {{ active.name }}</p>
          <p v-for="(value, key) in active.set" :key="key">Set {{ key }} to {{ value }}</p>
          <p>Managed in JSON</p>
        </div>
        <div v-if="active.parent" class="page-details page-order">
          <div class="page-row">
            <h2>Reading order</h2>
            <small>{{ indexLabel }}</small>
          </div>
          <label
            >Parent Stack
            <select
              aria-label="Parent Stack"
              :value="active.parent"
              @change="reposition($event.target.value, find($event.target.value).count)"
            >
              <option v-for="s in destinations" :key="s.id" :value="s.id">{{ s.title }}</option>
            </select>
          </label>
          <div class="page-step">
            <button :disabled="active.index === 0" @click="reposition(active.parent, active.index - 1)">
              ↑ Earlier
            </button>
            <button
              :disabled="active.index === find(active.parent).count - 1"
              @click="reposition(active.parent, active.index + 2)"
            >
              ↓ Later
            </button>
          </div>
          <p v-if="active.onlyChild">Keep at least one child in this Stack.</p>
        </div>
        <div v-if="active.field" class="page-details">
          <button class="parent-link" @click="pick(active.field, true)">Select whole Field</button>
        </div>
        <div v-if="active.direction" class="page-details">
          <div class="page-row">
            <h2>Auto layout</h2>
            <small>{{ active.count }} items</small>
          </div>
          <p>
            {{ active.direction === 'horizontal' ? 'Row →' : 'Column ↓' }} · {{ active.frame || 'Stack' }}
          </p>
          <button class="parent-link" @click="tab = 'Library'"><Icon name="plus" /> Add component</button>
        </div>
        <footer>Source · pages/{{ doc.file }}</footer>
        <Button v-if="doc.dirty" size="small" variant="secondary" @click="discardDialog.showModal()"
          >Discard changes</Button
        >
      </aside>
    </template>
    <dialog ref="discardDialog" class="page-review" aria-label="Discard changes">
      <h2>Discard edits to {{ doc?.file }}?</h2>
      <div class="page-row">
        <Button variant="secondary" @click="discardDialog.close()">Cancel</Button>
        <Button
          variant="destructive"
          @click="
            discardDialog.close();
            send({ kind: 'discard' });
          "
          >Discard</Button
        >
      </div>
    </dialog>
    <dialog ref="modal" class="page-review" aria-label="Review page changes">
      <h2>Review page changes</h2>
      <p>pages/{{ doc?.file }}</p>
      <div class="change" v-for="(change, index) in review?.edits" :key="index">
        <code>{{ change.path }}</code>
        <del>{{ change.before }}</del
        ><ins>{{ change.after }}</ins>
      </div>
      <details v-if="review?.source">
        <summary>Compare page JSON</summary>
        <h3>On disk</h3>
        <pre>{{ review.original }}</pre>
        <h3>On save</h3>
        <pre>{{ review.source }}</pre>
      </details>
      <div class="page-row">
        <Button variant="secondary" @click="modal.close()">Cancel</Button>
        <Button :disabled="pending" @click="send({ kind: 'apply', review: review.id })"
          >Apply &amp; save</Button
        >
      </div>
    </dialog>
  </div>
</template>
