<script setup>
import { computed, h, nextTick, onMounted, ref, shallowRef } from 'vue';
import { Button, Select } from '@fsds/vue';
import { renderer } from '../../declarative-app/vue/render.js';
import { invoke } from './transport.mjs';
import { search } from './search.mjs';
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
let lastFailure = 0;
function send(op) {
  const attempt = lastFailure;
  queue = queue.then(async () => {
    if (op.kind === 'review' && attempt !== lastFailure) return;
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
        if (op.kind === 'read') pick(result.layers.find((l) => l.fields.length)?.id);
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
  <div class="page-studio">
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
        <h2>Layers</h2>
        <input type="search" v-model="query" placeholder="Search layers" aria-label="Search layers" />
        <nav aria-label="Page layers">
          <button
            v-for="layer in layers"
            :key="layer.id"
            class="page-layer"
            :style="{ paddingLeft: (query ? 8 : 8 + layer.depth * 12) + 'px' }"
            :aria-pressed="selection === layer.id"
            @click="pick(layer.id, true)"
          >
            <small>{{ layer.ref.split('.').at(-1) }}</small
            ><span>{{ layer.label }}</span>
          </button>
          <p v-if="!layers.length">No matching layers</p>
        </nav>
        <footer>{{ doc.layers.length }} layers · Vue</footer>
      </aside>
      <main class="page-workspace">
        <div
          class="page-paper"
          ref="canvas"
          :style="style"
          :data-theme="theme"
          @click.capture.stop="inspect"
          @pointerdown.capture.prevent
        >
          <Page />
        </div>
      </main>
      <aside v-if="active" class="page-sidebar page-inspector">
        <h2>Properties</h2>
        <div class="page-details">
          <strong>{{ active.ref }}</strong>
          <p v-if="active.frame">Layout · {{ active.frame }}</p>
          <p v-if="active.repeat">Repeated template · All records</p>
          <p v-if="active.empty">Empty collection template</p>
        </div>
        <div :key="active.id" class="page-details">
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
          <p v-if="!active.fields.length">This layer is read-only.</p>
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
      <div class="change" v-for="change in review?.edits" :key="change.path">
        <code>{{ change.path }}</code>
        <del>{{ change.before }}</del
        ><ins>{{ change.after }}</ins>
      </div>
      <div class="page-row">
        <Button variant="secondary" @click="modal.close()">Cancel</Button>
        <Button :disabled="pending" @click="send({ kind: 'apply', review: review.id })"
          >Apply &amp; save</Button
        >
      </div>
    </dialog>
  </div>
</template>
