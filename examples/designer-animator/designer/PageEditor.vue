<script setup>
import { computed, h, nextTick, onMounted, ref, shallowRef, watch, onUnmounted } from 'vue';
import { Button, Details, Dialog, Input, Label, Select, Stack, Text } from '@fsds/vue';
import ThemeLibrary from './ThemeLibrary.vue';
import { webSession } from '../../declarative-app/web.mjs';
import { appView, renderer } from '../../declarative-app/vue/render.js';
import { invoke } from './transport.mjs';
import { search } from './search.mjs';
import { library, dropProblem } from './structure.mjs';
import { usePageDrag } from './page-drag.mjs';
import LibraryList from './LibraryList.vue';
import Icon from './Icon.vue';
import { starters } from '../../declarative-app/starters.mjs';
import PartLayers from './PartLayers.vue';
import BindingPanel from './BindingPanel.vue';
import PropertyPanel from './PropertyPanel.vue';

const doc = shallowRef(),
  selection = ref(''),
  query = ref(''),
  theme = ref('day');
const message = ref(''),
  failure = ref(''),
  pending = ref(false),
  review = ref(),
  modal = ref(false),
  canvas = ref();
const active = computed(() => doc.value.layers.find((l) => l.id === selection.value));
const part = ref('');
const libraryTheme = ref(false);
const preview = shallowRef();
const live = shallowRef();
const returnFocus = ref();
function openPreview(result) {
  const session = webSession(
    (state) => {
      live.value = state;
    },
    starters,
    {
      ...result,
      mode: theme.value,
      navigate() {
        nextTick(() => {
          const main = document.querySelector('.app-preview');
          if (main) {
            main.scrollTop = 0;
            main.focus();
          }
        });
      },
    },
  );
  preview.value = renderer(live, session);
  nextTick(() => document.querySelector('.app-preview')?.focus());
}
const Preview = () => appView(live, preview.value);
function backToEditing() {
  preview.value = undefined;
  live.value = undefined;
  nextTick(() => returnFocus.value?.$el?.focus());
}
const propertyRows = computed(() => {
  const layer = active.value;
  if (!layer) return [];
  const name = layer.ref.slice(5);
  const spec = starters[name];
  if (!spec) return [];
  if (layer.usage) return spec.rows;
  const root = { key: '', label: name, component: name, fields: spec.native };
  // These slots already have portable source fields and edit in place.
  const slots = layer.fields
    .filter((f) => ['label', 'children'].includes(f.key))
    .map((f) => ({
      key: f.key,
      component: 'Text',
      label: f.label,
      depth: 1,
      fields: [],
      native: true,
    }));
  return [root, ...slots];
});
const nativeSlot = computed(() => propertyRows.value.find((r) => r.native && r.key === part.value));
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
  palette: doc.value.themes[theme.value],
  layout: doc.value.layout,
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
  part.value = '';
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
    if (
      version !== treeVersion &&
      ['insert', 'move', 'patch', 'property', 'binding', 'shared'].includes(op.kind)
    ) {
      failure.value = 'The layout changed. Select the layer and try again.';
      lastFailure++;
      return;
    }
    pending.value = true;
    message.value = '';
    failure.value = '';
    try {
      const result = await invoke({ ...op, serial: doc.value?.serial });
      if (op.kind === 'preview') {
        openPreview(result);
      } else if (result.review) {
        review.value = result.review;
        modal.value = true;
      } else {
        doc.value = result;
        if (['insert', 'move', 'undo', 'redo', 'discard', 'page'].includes(op.kind)) {
          treeVersion++;
          pick(result.selected ?? result.layers[0].id, true);
          query.value = '';
          if (op.kind === 'move') tab.value = 'Layers';
        } else if (op.kind === 'read') pick(result.layers[0].id);
        if (op.kind === 'apply') {
          modal.value = false;
          message.value =
            review.value?.shellSource && review.value?.source === review.value?.original
              ? 'Saved to app.json'
              : 'Saved to pages/' + result.file;
        }
        if (op.kind === 'discard') message.value = 'Changes discarded';
      }
    } catch (error) {
      modal.value = false;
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
const discardDialog = ref(false);
onMounted(() => send({ kind: 'read' }));
</script>

<template>
  <div
    class="page-studio"
    @pointerdown.capture="resetClick"
    @click.capture="click"
    :class="{ dragging: cue }"
  >
    <Stack as="header" variant="horizontal" class="page-toolbar">
      <b class="page-mark">DS</b><strong>Designer</strong>
      <span v-if="doc" class="page-file">{{ doc.title }} / pages/{{ doc.file }}</span>
      <span class="spacer" />
      <template v-if="preview">
        <span class="save-status">{{ doc.dirty ? 'Draft preview' : 'Preview' }} · {{ live.current }}</span>
        <Button size="small" variant="secondary" @click="backToEditing">Back to editing</Button>
      </template>
      <template v-else-if="doc">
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
        <Button ref="returnFocus" class="preview-launch" size="small" @click="send({ kind: 'preview' })"
          ><Icon name="play" />Preview</Button
        >
      </template>
    </Stack>
    <div v-if="failure || message" class="page-message" :role="failure ? 'alert' : 'status'">
      {{ failure || message }}
    </div>
    <main v-if="preview" class="app-preview" tabindex="-1" aria-label="App preview">
      <Preview />
    </main>
    <template v-else-if="doc">
      <Stack as="aside" layout="block" class="page-sidebar page-layers">
        <Stack class="page-tabs" variant="horizontal" role="group" aria-label="Assets">
          <Button
            variant="ghost"
            size="small"
            v-for="name in ['Layers', 'Library']"
            :key="name"
            :aria-pressed="tab === name"
            @click="tab = name"
          >
            <Icon :name="name.toLowerCase()" />{{ name }}
          </Button>
        </Stack>
        <template v-if="tab === 'Layers'">
          <Select
            size="sm"
            class="page-choice"
            trigger-label="Edit page"
            search-label="Search pages"
            :disabled="pending || doc.dirty"
            :default-open="false"
            :value="doc.file"
            :options="doc.pages.map((value) => ({ value, label: value }))"
            @change="send({ kind: 'page', file: $event })"
          />
          <small v-if="doc.dirty" class="switch-hint">Save or discard to switch pages.</small>
          <Input
            type="search"
            :value="query"
            @change="query = $event"
            placeholder="Search layers"
            aria-label="Search layers"
          />
          <Stack as="nav" aria-label="Page layers">
            <template v-for="layer in layers" :key="layer.id">
              <Button
                variant="ghost"
                size="small"
                class="page-layer"
                :data-row="layer.id"
                :title="layer.ref + ' · ' + layer.label"
                :style="{ paddingLeft: (query ? 6 : 6 + layer.depth * 12) + 'px' }"
                :aria-pressed="selection === layer.id && !part"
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
              </Button>
              <PartLayers
                v-if="selection === layer.id"
                :rows="propertyRows"
                :selected="part"
                :indent="12 + layer.depth * 12"
                @pick="part = $event"
              />
            </template>
            <p v-if="!layers.length">No matching layers</p>
          </Stack>
          <footer>{{ doc.layers.length }} layers · Vue</footer>
        </template>
        <template v-else>
          <Stack
            variant="horizontal"
            class="page-tabs library-views"
            role="group"
            aria-label="Library sections"
          >
            <Button size="small" variant="ghost" :aria-pressed="!libraryTheme" @click="libraryTheme = false"
              >Components</Button
            >
            <Button size="small" variant="ghost" :aria-pressed="libraryTheme" @click="libraryTheme = true"
              >Theme</Button
            >
          </Stack>
          <ThemeLibrary
            v-if="libraryTheme"
            :themes="doc.themes"
            :layout="doc.layout"
            :mode="theme"
            :pending="pending"
            @mode="theme = $event"
            @edit="send"
          />
          <template v-else>
            <Input
              type="search"
              :value="librarySearch"
              @change="librarySearch = $event"
              aria-label="Search library"
              placeholder="Search library"
            />
            <LibraryList
              :query="librarySearch"
              :recipes="library"
              target="Vue page"
              v-slot="{ item, category, icon }"
            >
              <div class="palette-list">
                <Button
                  variant="ghost"
                  size="small"
                  :aria-label="'Insert ' + item.name"
                  :data-component="item.name"
                  :title="
                    item.detail +
                    ' · Drag to a Stack or insert in ' +
                    (container?.label ?? 'the selected Stack')
                  "
                  @pointerdown="begin($event, { kind: 'insert', component: item.name })"
                  @click="insert(item.name)"
                >
                  <span class="asset-icon"><Icon :name="item.icon ?? icon ?? 'button'" /></span
                  ><span
                    ><b>{{ item.name }}</b
                    ><small>{{ item.starter ? 'Vue · ' + category : item.detail }}</small></span
                  >
                  <Icon name="plus" />
                </Button>
              </div>
            </LibraryList>
            <footer>Drag to a Stack or click to insert. Use ⓘ to inspect a contract.</footer>
          </template>
        </template>
      </Stack>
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
      <Stack v-if="active" as="aside" layout="block" class="page-sidebar page-inspector">
        <Text as="h2" weight="semibold">Properties</Text>
        <div class="page-details">
          <strong>{{ active.ref }}</strong>
          <p v-if="active.usage || active.edits">
            Vue instance · {{ active.edits ? 'Customized' : 'Default' }}
          </p>
          <p v-if="active.frame">Layout · {{ active.frame }}</p>
          <p v-if="active.repeat">Repeated template · All records</p>
          <p v-if="active.empty">Empty collection template</p>
        </div>
        <div
          v-if="!nativeSlot && propertyRows.length && (propertyRows[0].fields.length || active.usage)"
          class="page-details"
        >
          <PropertyPanel
            :key="active.id"
            :rows="propertyRows"
            :edits="active.edits"
            :selected="part"
            @pick="part = $event"
            @change="send({ kind: 'property', id: active.id, ...$event })"
          />
        </div>
        <div v-if="active.fields.length" :key="active.id" class="page-details">
          <Button v-if="nativeSlot" size="small" variant="secondary" @click="part = ''"
            >↑ {{ active.ref.slice(5) }}</Button
          >
          <template v-for="f in active.fields.filter((f) => !nativeSlot || f.key === part)" :key="f.key">
            <Label v-if="!f.options"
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
            </Label>
            <div v-else class="page-row">
              <span>{{ f.label }}</span>
              <Select
                :trigger-label="f.label"
                :search-label="`Search ${f.label}`"
                :options="f.options.map((value) => ({ label: value, value }))"
                :value="f.value"
                :default-open="false"
                size="sm"
                @change="patch(active.id, f.key, $event)"
              />
            </div>
          </template>
        </div>
        <div v-if="!part && starters[active.ref.slice(5)]?.design?.length" class="page-details">
          <BindingPanel
            :key="active.id"
            :name="active.ref.slice(5)"
            :bindings="active.bindings"
            :mode="theme"
            :themes="doc.themes"
            :layout="doc.layout"
            :disabled="pending"
            scope="app"
            @change="send({ id: active.id, ...$event })"
          />
        </div>
        <div class="page-details" v-if="active.goto || active.action || active.name">
          <Text as="h2" weight="semibold">Behavior</Text>
          <p v-if="active.goto">
            Navigate to <b>{{ active.goto }}</b>
          </p>
          <p v-if="active.action">Action · {{ active.action }}</p>
          <p v-if="active.name">Field · {{ active.name }}</p>
          <p v-for="(value, key) in active.set" :key="key">Set {{ key }} to {{ value }}</p>
          <p>Managed in JSON</p>
        </div>
        <div v-if="active.parent" class="page-details page-order">
          <Stack variant="horizontal" class="page-row">
            <Text as="h2" weight="semibold">Reading order</Text>
            <small>{{ indexLabel }}</small>
          </Stack>
          <Stack
            ><Text as="span">Parent Stack</Text>
            <Select
              trigger-label="Parent Stack"
              search-label="Search parent stacks"
              size="sm"
              :default-open="false"
              :value="active.parent"
              :options="destinations.map((s) => ({ value: s.id, label: s.title }))"
              @change="reposition($event, find($event).count)"
          /></Stack>
          <Stack class="page-step" variant="horizontal">
            <Button
              variant="ghost"
              size="small"
              :disabled="active.index === 0"
              @click="reposition(active.parent, active.index - 1)"
            >
              ↑ Earlier
            </Button>
            <Button
              variant="ghost"
              size="small"
              :disabled="active.index === find(active.parent).count - 1"
              @click="reposition(active.parent, active.index + 2)"
            >
              ↓ Later
            </Button>
          </Stack>
          <p v-if="active.onlyChild">Keep at least one child in this Stack.</p>
        </div>
        <div v-if="active.field" class="page-details">
          <Button variant="secondary" size="small" class="parent-link" @click="pick(active.field, true)"
            >Select whole Field</Button
          >
        </div>
        <div v-if="active.direction" class="page-details">
          <Stack variant="horizontal" class="page-row">
            <Text as="h2" weight="semibold">Auto layout</Text>
            <small>{{ active.count }} items</small>
          </Stack>
          <p>
            {{ active.direction === 'horizontal' ? 'Row →' : 'Column ↓' }} · {{ active.frame || 'Stack' }}
          </p>
          <Button
            variant="secondary"
            size="small"
            class="parent-link"
            @click="
              libraryTheme = false;
              tab = 'Library';
            "
            ><Icon name="plus" /> Add component</Button
          >
        </div>
        <footer>Source · pages/{{ doc.file }}</footer>
        <Button v-if="doc.dirty" size="small" variant="secondary" @click="discardDialog = true"
          >Discard changes</Button
        >
      </Stack>
    </template>
    <Dialog
      close-label="Close dialog"
      :open="discardDialog"
      @open-change="discardDialog = $event"
      class="designer-dialog page-review"
      aria-label="Discard changes"
    >
      <template #title>Discard edits to {{ doc?.file }}?</template>
      <p>This discards the changes since your last save.</p>
      <template #footer>
        <Button variant="secondary" @click="discardDialog = false">Cancel</Button>
        <Button
          variant="destructive"
          @click="
            discardDialog = false;
            send({ kind: 'discard' });
          "
          >Discard</Button
        >
      </template>
    </Dialog>
    <Dialog
      close-label="Close dialog"
      :open="modal"
      @open-change="modal = $event"
      class="designer-dialog page-review"
      size="lg"
    >
      <template #title>Review page changes</template>
      <p>pages/{{ doc?.file }}</p>
      <div class="change" v-for="(change, index) in review?.edits" :key="index">
        <code>{{ change.path }}</code>
        <del>{{ change.before }}</del
        ><ins>{{ change.after }}</ins>
      </div>
      <Details v-if="review?.source" summary="Compare page JSON" variant="compact">
        <h3>On disk</h3>
        <pre>{{ review.original }}</pre>
        <h3>On save</h3>
        <pre>{{ review.source }}</pre>
      </Details>
      <Details v-if="review?.shellSource" summary="Compare shared tokens in app.json" variant="compact">
        <h3>On disk</h3>
        <pre>{{ review.shellOriginal }}</pre>
        <h3>On save</h3>
        <pre>{{ review.shellSource }}</pre>
      </Details>
      <template #footer>
        <Button variant="secondary" @click="modal = false">Cancel</Button>
        <Button :disabled="pending" @click="send({ kind: 'apply', review: review.id })"
          >Apply &amp; save</Button
        >
      </template>
    </Dialog>
  </div>
</template>
