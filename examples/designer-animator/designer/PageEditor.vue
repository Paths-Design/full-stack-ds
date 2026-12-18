<script setup>
import { computed, h, nextTick, onMounted, ref, shallowRef, watch, onUnmounted } from 'vue';
import { Button, Checkbox, Details, Dialog, Input, Label, Select, Stack, Text } from '@fsds/vue';
import FlowBoard from './FlowBoard.vue';
import NewPage from './NewPage.vue';
import VariableInput from './VariableInput.vue';
import InteractionPanel from './InteractionPanel.vue';
import LayerDesign from './LayerDesign.vue';
import PageStates from './PageStates.vue';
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
const active = computed(() => doc.value?.layers.find((l) => l.id === selection.value));
watch(selection, () => document.querySelector('.page-inspector')?.scrollTo(0, 0));
const part = ref('');
const creating = ref(false);
const prototype = ref(false),
  board = ref(),
  workspace = ref(),
  states = ref(false);
const hand = ref(false),
  space = ref(false),
  light = ref(false),
  grid = ref(false),
  cursor = ref([0, 0]),
  offset = ref({ x: 0, y: 0 }),
  frameWidth = ref(0),
  zoom = ref(1),
  boardZoom = ref(1);
const panning = computed(() => hand.value || space.value);
const tools = { frame: 'Stack', text: 'Text', button: 'Button' };
let pan;
function deselect() {
  selection.value = part.value = '';
}
function panStart(e) {
  if (prototype.value) return;
  if (!(panning.value || e.button === 1)) {
    if (e.target === workspace.value && e.button === 0) deselect();
    return;
  }
  e.preventDefault();
  e.stopPropagation();
  workspace.value.setPointerCapture(e.pointerId);
  pan = { id: e.pointerId, x: e.clientX - offset.value.x, y: e.clientY - offset.value.y };
}
function panMove(e) {
  if (pan?.id === e.pointerId) offset.value = { x: e.clientX - pan.x, y: e.clientY - pan.y };
  const rect = canvas.value?.getBoundingClientRect();
  if (rect)
    cursor.value = [
      Math.round((e.clientX - rect.left) / zoom.value),
      Math.round((e.clientY - rect.top) / zoom.value),
    ];
}
function centerPage() {
  offset.value = { x: 0, y: 0 };
  workspace.value?.scrollTo(0, 0);
}
function magnify(factor, anchor) {
  if (prototype.value) return board.value?.zoomBy(factor);
  const rect = canvas.value.getBoundingClientRect();
  const previous = zoom.value;
  zoom.value = Math.max(0.1, Math.min(3, previous * factor));
  if (anchor) {
    const ratio = zoom.value / previous;
    nextTick(() => {
      if (!canvas.value) return;
      const current = canvas.value.getBoundingClientRect();
      offset.value = {
        x: offset.value.x + anchor.clientX - current.left - (anchor.clientX - rect.left) * ratio,
        y: offset.value.y + anchor.clientY - current.top - (anchor.clientY - rect.top) * ratio,
      };
    });
  }
}
function wheel(event) {
  if (prototype.value || !(event.ctrlKey || event.metaKey)) return;
  event.preventDefault();
  magnify(Math.exp(-event.deltaY * 0.005), event);
}
function fit() {
  if (prototype.value) return board.value?.fit();
  const el = workspace.value.parentElement;
  zoom.value = Math.max(
    0.1,
    Math.min(
      1,
      (el.clientWidth - 48) / canvas.value.offsetWidth,
      (el.clientHeight - 120) / canvas.value.offsetHeight,
    ),
  );
  nextTick(centerPage);
}
function toggleFlow(show) {
  prototype.value = show;
  nextTick(() => document.querySelector('.page-inspector')?.scrollTo(0, 0));
  hand.value = false;
  failure.value = message.value = '';
}
function startPage() {
  failure.value = message.value = '';
  creating.value = true;
}
async function createPage({ origin, ...page }) {
  if (origin !== doc.value.file) {
    await send({ kind: 'page', file: origin });
    if (doc.value.file !== origin) return;
  }
  await send({ kind: 'createPage', ...page });
}
async function arrange() {
  await send({ kind: 'arrange' });
  if (!failure.value) board.value?.fit();
}
async function selectFrame({ file, id, destination }, edit = false) {
  if (file !== doc.value.file) {
    await send({ kind: 'page', file });
    if (doc.value.file !== file) return;
  }
  pick(id ?? doc.value.layers[0].id);
  if (destination) await send({ kind: 'link', id, destination });
  if (edit) toggleFlow(false);
}
function command(e) {
  if (
    !doc.value ||
    preview.value ||
    modal.value ||
    discardDialog.value ||
    creating.value ||
    states.value ||
    e.target.closest(
      'textarea,input,select,[contenteditable=true],[role=listbox],[role=combobox],[role=dialog]',
    )
  )
    return;
  const k = e.key.toLowerCase(),
    cmd = e.metaKey || e.ctrlKey;
  if (e.altKey) return;
  if (cmd && k === 's') send({ kind: 'review' });
  else if (cmd && k === 'z') {
    const kind = e.shiftKey ? 'redo' : 'undo';
    if (doc.value[kind]) send({ kind });
  } else if (cmd && k === 'd' && active.value?.parent) send({ kind: 'duplicate', id: selection.value });
  else if (cmd) return;
  else if (k === ' ' && !e.target.closest('button')) space.value = true;
  else if (k === 'h' || k === 'v') hand.value = k === 'h';
  else if (k === 'escape') {
    hand.value = false;
    if (prototype.value) toggleFlow(false);
    else if (!cue.value) deselect();
  } else if (k === '1') fit();
  else if (['+', '=', '-'].includes(k)) magnify(k === '-' ? 1 / 1.2 : 1.2);
  else if (
    ['delete', 'backspace'].includes(k) &&
    active.value?.parent &&
    !part.value &&
    !active.value.onlyChild
  )
    send({ kind: 'delete', id: selection.value });
  else if (['f', 't', 'b'].includes(k)) insert({ f: 'Stack', t: 'Text', b: 'Button' }[k]);
  else return;
  e.preventDefault();
}
function release(e) {
  if (e.type === 'blur') pan = undefined;
  if (e.type === 'blur' || e.key === ' ') space.value = false;
}
onMounted(() => {
  window.addEventListener('keydown', command);
  window.addEventListener('keyup', release);
  window.addEventListener('blur', release);
});
onUnmounted(() => {
  window.removeEventListener('keydown', command);
  window.removeEventListener('keyup', release);
  window.removeEventListener('blur', release);
});
const libraryTheme = ref(false);
const preview = shallowRef();
const live = shallowRef();
const returnFocus = ref();
let playback;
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
  playback = session;
  preview.value = renderer(live, session);
  nextTick(() => document.querySelector('.app-preview')?.focus());
}
const Preview = () => appView(live, preview.value);
function backToEditing() {
  playback = undefined;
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
const slotText = computed(() => {
  if (!active.value?.usage) return [];
  const row = propertyRows.value.find((r) => r.key === part.value) ?? propertyRows.value[0];
  return row.fields
    .filter((f) => f.kind === 'text')
    .map((f) => ({ ...f, value: active.value.edits?.values[f.key] ?? f.base ?? '' }));
});
const nativeSlot = computed(() => propertyRows.value.find((r) => r.native && r.key === part.value));
const folded = ref(new Set());
function fold(id) {
  if (folded.value.has(id)) folded.value.delete(id);
  else folded.value.add(id);
}
const layers = computed(() => {
  if (query.value.trim())
    return search(doc.value.layers, query.value, (l) => ({
      name: l.label,
      tags: [l.ref, l.frame, l.goto, l.action].filter(Boolean),
      category: l.ref,
    }));
  let hiddenBelow = Infinity;
  return doc.value.layers.filter((layer) => {
    if (layer.depth > hiddenBelow) return false;
    hiddenBelow = folded.value.has(layer.id) ? layer.depth : Infinity;
    return true;
  });
});

const tab = ref('Layers'),
  librarySearch = ref(''),
  dimensions = ref('');
const find = (id) => doc.value?.layers.find((layer) => layer.id === id);
const container = computed(() => {
  const layer = find(active.value?.field) ?? active.value;
  if (!layer) return doc.value.layers[0];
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
  if (prototype.value) toggleFlow(false);
  hand.value = false;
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
function begin(event, operation) {
  if (!prototype.value && !panning.value && !pending.value) startDrag(event, operation);
}
const {
  cue,
  begin: startDrag,
  click,
  resetClick,
} = usePageDrag({
  doc,
  canvas,
  find,
  submit: structural,
  fail: (text) => {
    failure.value = text;
  },
});
const frameTitle = computed(() => doc.value.flow.frames.find((f) => f.file === doc.value.file).title);
const boxStyle = computed(() => {
  const r = cue.value?.box;
  if (r) return { left: r.left + 'px', top: r.top + 'px', width: r.width + 'px', height: r.height + 'px' };
});
const iconFor = (l) => library.find((item) => item.name === l.ref.split('.').at(-1))?.icon ?? 'frame';
let observer;
watch(
  canvas,
  (el) => {
    observer?.disconnect();
    if (!el) return;
    const stage = workspace.value.parentElement;
    const measure = () => {
      // Zoom changes the view, never the responsive width of the authored page.
      frameWidth.value = Math.min(
        doc.value.layout.width,
        Math.max(280, stage.clientWidth - (innerWidth <= 800 ? 20 : 40)),
      );
      dimensions.value = el.offsetWidth + ' × ' + el.offsetHeight;
    };
    measure();
    observer = new ResizeObserver(measure);
    observer.observe(stage);
    observer.observe(el);
  },
  { flush: 'post' },
);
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
  for (const ancestor of folded.value) if (id.startsWith(ancestor + '/')) folded.value.delete(ancestor);
  selection.value = id;

  if (reveal)
    nextTick(() => canvas.value?.querySelector('[data-picked]')?.scrollIntoView({ block: 'nearest' }));
}
function inspect(event) {
  event.preventDefault();
  document.activeElement?.blur();
  const layer = event.target.closest('[data-layer]');
  if (layer) pick(layer.dataset.layer);
}
// Both webview and loopback use the same serial queue. Poll only when idle,
// so replacing the project cannot race an in-progress layer gesture.
const syncNotice = ref(''),
  conflict = ref(false);
let timer,
  pressed = false;
const pointerDown = () => {
  pressed = true;
};
const pointerUp = () => {
  pressed = false;
};
function busy() {
  return (
    !doc.value ||
    pending.value ||
    pressed ||
    creating.value ||
    states.value ||
    modal.value ||
    discardDialog.value ||
    (document.hasFocus() &&
      document.activeElement?.matches(
        '.page-inspector input,.page-inspector textarea,[contenteditable=true]',
      ))
  );
}
async function checkProject() {
  if (busy()) return;
  try {
    const result = await invoke({ kind: 'sync', serial: doc.value.serial, preview: !!playback });
    conflict.value = !!result.conflict;
    syncNotice.value = result.conflict ? 'Files changed on disk. Your draft is still here.' : '';
    if (result.unchanged || result.conflict) return;
    if (result.layoutOnly) {
      doc.value = result;
      return;
    }
    replaceProject(result);
  } catch (error) {
    syncNotice.value = 'Sync paused · ' + error.message;
  }
}
function replaceProject(result) {
  const { previewSource, ...next } = result;
  treeVersion++;
  doc.value = next;
  folded.value.clear();
  selection.value = next.layers[0].id;
  part.value = query.value = '';
  review.value = undefined;
  conflict.value = false;
  syncNotice.value = failure.value = '';
  message.value = 'Reloaded from disk';
  if (previewSource) playback?.reload(previewSource);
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
      [
        'insert',
        'createPage',
        'move',
        'patch',
        'property',
        'binding',
        'shared',
        'duplicate',
        'delete',
        'variable',
        'link',
        'design',
      ].includes(op.kind)
    ) {
      failure.value = 'The layout changed. Select the layer and try again.';
      lastFailure++;
      return;
    }
    pending.value = true;
    message.value = '';
    failure.value = '';
    try {
      if (op.kind === 'review' && !doc.value.dirty) {
        // A clean document can be inspected without minting a save authorization.
        review.value = undefined;
        modal.value = true;
        return;
      }
      const result = await invoke({ ...op, serial: doc.value?.serial });
      if (op.kind === 'reload') {
        replaceProject(result);
      } else if (op.kind === 'preview') {
        openPreview(result);
      } else if (result.review) {
        review.value = result.review;
        modal.value = true;
      } else {
        doc.value = result;
        if (
          ['insert', 'move', 'undo', 'redo', 'discard', 'page', 'duplicate', 'delete', 'createPage'].includes(
            op.kind,
          )
        ) {
          treeVersion++;
          folded.value.clear();
          if (op.kind === 'page') centerPage();
          pick(result.selected ?? result.layers[0].id, true);
          query.value = '';
          if (op.kind === 'move') tab.value = 'Layers';
        } else if (op.kind === 'read') pick(result.layers[0].id);
        if (op.kind === 'createPage') {
          creating.value = false;
          toggleFlow(true);
          message.value = 'Draft connected · Review & save to edit the new page';
        }
        if (op.kind === 'position' && result.newFile !== op.file) message.value = 'Frame position saved';
        if (op.kind === 'apply') {
          modal.value = false;
          message.value = review.value?.creation
            ? 'Created pages/' + review.value.creation.file + ' · Double-click to edit'
            : review.value?.shellSource && review.value?.source === review.value?.original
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
const applyVariable = (key, value) => send({ kind: 'variable', key, value, id: selection.value });
const discardDialog = ref(false);
onMounted(() => {
  send({ kind: 'read' });
  window.addEventListener('pointerdown', pointerDown, true);
  for (const event of ['pointerup', 'pointercancel', 'blur']) window.addEventListener(event, pointerUp, true);
  let checking = false;
  timer = setInterval(() => {
    if (checking || document.hidden || busy()) return;
    checking = true;
    queue = queue.then(checkProject).finally(() => {
      checking = false;
    });
  }, 900);
});
onUnmounted(() => {
  clearInterval(timer);
  window.removeEventListener('pointerdown', pointerDown, true);
  for (const event of ['pointerup', 'pointercancel', 'blur'])
    window.removeEventListener(event, pointerUp, true);
});
</script>

<template>
  <div
    class="page-studio"
    @pointerdown.capture="resetClick"
    @click.capture="click"
    :class="{ dragging: cue, light, 'grid-on': grid && !preview }"
  >
    <Stack as="header" variant="horizontal" class="page-toolbar">
      <b class="page-mark">DS</b><strong>{{ doc?.title || 'Designer' }}</strong>
      <span v-if="doc" class="page-file">pages/{{ doc.file }}</span>
      <template v-if="preview">
        <span class="spacer" />
        <span class="save-status">{{ doc.dirty ? 'Draft preview' : 'Preview' }} · {{ live.current }}</span>
        <Button size="small" variant="secondary" @click="backToEditing">Back to editing</Button>
      </template>
      <template v-else-if="doc">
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
        <span class="save-status" :class="{ dirty: doc.dirty }">{{ doc.dirty ? 'Unsaved' : 'Saved' }}</span>
        <span class="spacer" />
        <Button
          variant="ghost"
          size="small"
          aria-label="Component states"
          title="Component states"
          @click="states = true"
          ><Icon name="button" /><span class="toolbar-word">States</span></Button
        >
        <Button variant="ghost" size="small" :aria-pressed="prototype" @click="toggleFlow(!prototype)">{{
          prototype ? 'Design' : 'Prototype'
        }}</Button>
        <Button
          variant="ghost"
          size="small"
          aria-label="Switch editor theme"
          title="Switch editor theme"
          :aria-pressed="light"
          @click="light = !light"
          ><Icon name="sun"
        /></Button>
        <Button
          variant="ghost"
          size="small"
          aria-label="Switch preview theme"
          @click="theme = theme === 'day' ? 'night' : 'day'"
          >{{ theme === 'day' ? 'Night' : 'Day' }}</Button
        >
        <Button variant="ghost" size="small" title="Review code and save" @click="send({ kind: 'review' })"
          ><Icon name="code" />Review &amp; save</Button
        >
        <Button ref="returnFocus" class="preview-launch" size="small" @click="send({ kind: 'preview' })"
          ><Icon name="play" />Preview</Button
        >
      </template>
    </Stack>
    <Stack
      v-if="syncNotice && !creating && !failure"
      variant="horizontal"
      class="page-message sync-warning"
      role="alert"
    >
      {{ syncNotice }}
      <Button v-if="conflict && !preview" size="small" variant="secondary" @click="discardDialog = true"
        >Reload…</Button
      >
    </Stack>
    <div
      v-else-if="!creating && (failure || message || (prototype && doc?.boardError))"
      class="page-message"
      :role="failure || doc?.boardError ? 'alert' : 'status'"
    >
      {{ failure || message || doc?.boardError }}
    </div>
    <main v-if="preview" class="app-preview" tabindex="-1" aria-label="App preview">
      <Preview />
    </main>
    <template v-else-if="doc">
      <Stack as="aside" layout="block" class="page-sidebar page-layers">
        <Stack class="page-panel-title">
          <Text as="h2" weight="semibold">Layers &amp; Library</Text>
          <small><Icon name="layers" />{{ doc.layers.length }} layers · Revision {{ doc.serial }}</small>
        </Stack>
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
          <Stack variant="horizontal" class="page-switch">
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
            <Button
              variant="ghost"
              size="small"
              :disabled="pending || !!doc.newFile"
              aria-label="Create page"
              title="New page"
              @click="startPage"
              ><Icon name="plus"
            /></Button>
          </Stack>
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
              <Stack
                class="page-tree-row"
                variant="horizontal"
                :style="{ paddingLeft: (query ? 0 : layer.depth * 10) + 'px' }"
              >
                <Button
                  v-if="layer.direction && !query"
                  variant="ghost"
                  size="small"
                  class="page-fold"
                  :aria-expanded="!folded.has(layer.id)"
                  :aria-label="(folded.has(layer.id) ? 'Expand ' : 'Collapse ') + layer.label"
                  @click="fold(layer.id)"
                  ><Icon name="down"
                /></Button>
                <Button
                  variant="ghost"
                  size="small"
                  class="page-layer"
                  :data-row="layer.id"
                  :title="layer.ref + ' · ' + layer.label"
                  :aria-pressed="selection === layer.id && !part"
                  @pointerdown="begin($event, moving(layer.id))"
                  @click="
                    pick(layer.id, true);
                    if (prototype) board?.fit(doc.file);
                  "
                >
                  <Icon
                    :name="layer.locked ? 'lock' : layer.design?.hidden ? 'hidden' : iconFor(layer)"
                  /><span>{{ layer.label }}</span>
                  <small
                    v-if="layer.action || layer.goto || layer.label.includes('{')"
                    class="bound"
                    :title="layer.action || layer.goto || 'Data binding'"
                    ><Icon name="code"
                  /></small>
                </Button>
              </Stack>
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
      <div class="page-stage">
        <main
          class="page-workspace"
          ref="workspace"
          :class="{ panning, overview: prototype }"
          @wheel="wheel"
          @dblclick.self="fit"
          @pointerdown.capture="panStart"
          @pointermove="panMove"
          @lostpointercapture.self="pan = undefined"
        >
          <FlowBoard
            v-if="prototype"
            ref="board"
            :doc="doc"
            :theme="theme"
            :selection="selection"
            :hand="panning"
            :view="view"
            :paint="style"
            :place="(point) => send({ kind: 'position', ...point })"
            @arrange="arrange"
            @create="startPage"
            @pick="selectFrame"
            @connect="selectFrame"
            @open="selectFrame({ file: $event }, true)"
            @play="send({ kind: 'preview', root: true })"
            @zoom="boardZoom = $event"
          />
          <div
            v-else
            class="canvas-frame"
            :style="{
              zoom,
              width: (frameWidth || doc.layout.width) + 'px',
              translate: offset.x / zoom + 'px ' + offset.y / zoom + 'px',
            }"
          >
            <div class="canvas-title">
              <Button
                variant="ghost"
                size="small"
                :aria-pressed="selection === doc.layers[0].id"
                title="Select page Stack"
                @click="pick(doc.layers[0].id)"
                >{{ doc.title }} / {{ frameTitle }}</Button
              >
              <small>{{ dimensions }}</small>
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
      </div>
      <div class="page-dock">
        <Stack variant="horizontal" class="page-coords page-float" v-if="!prototype">
          <Icon name="select" /><output aria-label="Canvas position" aria-live="off">{{
            cursor.join(', ')
          }}</output>
        </Stack>
        <Stack role="group" aria-label="Canvas tools" class="page-tools page-float" variant="horizontal">
          <Button
            variant="ghost"
            size="small"
            title="Select (V)"
            aria-label="Select tool"
            :aria-pressed="!panning"
            @click="hand = false"
            ><Icon name="select"
          /></Button>
          <Button
            variant="ghost"
            size="small"
            title="Pan (H)"
            aria-label="Pan tool"
            :aria-pressed="panning"
            @click="hand = true"
            ><Icon name="hand"
          /></Button>
          <template v-if="!prototype"
            ><Button
              v-for="(component, icon) in tools"
              :key="icon"
              variant="ghost"
              size="small"
              :title="'Add ' + component + ' to ' + container?.label"
              :aria-label="'Add ' + component + ' here'"
              @click="insert(component)"
              ><Icon :name="icon" /></Button
          ></template>
          <Button v-else size="small" variant="ghost" @click="board.fit(doc.file)">Focus page</Button>
        </Stack>
        <Stack role="group" aria-label="Canvas zoom" class="page-zoom page-float" variant="horizontal">
          <Button variant="ghost" size="small" aria-label="Zoom out" @click="magnify(1 / 1.2)"
            ><Icon name="minus"
          /></Button>
          <Button
            variant="ghost"
            size="small"
            aria-label="Actual size"
            title="Actual size"
            @click="prototype ? board.zoomBy(1 / boardZoom) : ((zoom = 1), centerPage())"
            >{{ Math.round((prototype ? boardZoom : zoom) * 100) }}%</Button
          >
          <Button variant="ghost" size="small" aria-label="Zoom in" @click="magnify(1.2)"
            ><Icon name="plus"
          /></Button>
          <Button variant="ghost" size="small" aria-label="Fit canvas" @click="fit"
            ><Icon name="fit"
          /></Button>
        </Stack>
      </div>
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
        <InteractionPanel
          v-if="active.linkable"
          :layer="active"
          :doc="doc"
          :disabled="active.locked || pending"
          @change="send({ kind: 'link', id: active.id, ...$event })"
          @show="toggleFlow(true)"
        />
        <div
          v-if="!nativeSlot && propertyRows.length && (propertyRows[0].fields.length || active.usage)"
          class="page-details"
        >
          <PropertyPanel
            :key="active.id"
            :rows="propertyRows"
            :disabled="active.locked"
            :edits="active.edits"
            :selected="part"
            @pick="part = $event"
            @change="send({ kind: 'property', id: active.id, ...$event })"
          />
          <VariableInput
            v-for="field in slotText"
            :key="active.id + field.key"
            :field="field"
            :names="active.available"
            :disabled="active.locked || pending"
            @apply="applyVariable(field.key, $event)"
          />
        </div>
        <div v-if="active.fields.length" :key="active.id" class="page-details">
          <Button v-if="nativeSlot" size="small" variant="secondary" @click="part = ''"
            >↑ {{ active.ref.slice(5) }}</Button
          >
          <template v-for="f in active.fields.filter((f) => !nativeSlot || f.key === part)" :key="f.key">
            <template v-if="!f.options"
              ><Label
                >{{ f.label }}
                <textarea
                  rows="3"
                  :aria-label="f.label"
                  :value="f.value"
                  :data-layer="active.id"
                  :disabled="active.locked"
                  :data-key="f.key"
                  @change="changed"
                  @keydown.enter.exact.prevent="$event.target.blur()"
                ></textarea>
              </Label>
              <VariableInput
                :field="f"
                :names="active.available"
                :disabled="active.locked || pending"
                @apply="applyVariable(f.key, $event)"
              />
            </template>
            <div v-else class="page-row">
              <span>{{ f.label }}</span>
              <Select
                :trigger-label="f.label"
                :disabled="active.locked"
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
            :disabled="pending || active.locked"
            scope="app"
            @change="send({ id: active.id, ...$event })"
          />
        </div>
        <p v-if="active.name">Field · {{ active.name }}</p>

        <div v-if="active.parent" class="page-details page-order" :inert="active.locked || undefined">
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
            <Text as="h2" weight="semibold">{{
              active.design?.layout === 'free' ? 'Free layout' : 'Auto layout'
            }}</Text>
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
        <LayerDesign
          :key="active.id"
          :layer="active"
          :pending="pending"
          :locked="active.ancestorLocked"
          :free-parent="find(active.parent)?.design?.layout === 'free'"
          @change="send({ kind: 'design', id: active.id, ...$event })"
        />
        <Stack v-if="active.parent" class="page-details page-step" variant="horizontal">
          <Button
            variant="secondary"
            size="small"
            :disabled="active.locked"
            @click="send({ kind: 'duplicate', id: active.id })"
            >Duplicate</Button
          >
          <Button
            variant="ghost"
            size="small"
            :disabled="active.locked || active.onlyChild"
            @click="send({ kind: 'delete', id: active.id })"
            >Delete</Button
          ></Stack
        >
        <footer>Source · pages/{{ doc.file }}</footer>
        <Button v-if="doc.dirty" size="small" variant="secondary" @click="discardDialog = true"
          >Discard changes</Button
        >
      </Stack>
      <Stack v-else as="aside" layout="block" class="page-sidebar page-inspector">
        <Text as="h2" weight="semibold">Properties</Text>
        <div class="page-details">
          <Text as="h2" weight="semibold">Canvas</Text>
          <Stack variant="horizontal" class="page-grid-toggle">
            <Checkbox aria-label="Show grid" :checked="grid" @change="grid = $event" />
            <Text as="span">Show grid</Text>
          </Stack>
          <p>Select a layer to edit it here.</p>
          <Button v-if="doc.dirty" size="small" variant="secondary" @click="discardDialog = true"
            >Discard changes</Button
          >
        </div>
      </Stack>
    </template>
    <PageStates
      v-if="states"
      :active="active ?? doc.layers[0]"
      :tree="doc.tree"
      :rows="propertyRows"
      :part="part"
      :view="view"
      :mode="theme"
      :paint="style"
      @close="states = false"
    />
    <NewPage
      v-if="creating"
      :doc="doc"
      :error="failure"
      :pending="pending"
      @create="createPage"
      @cancel="
        creating = false;
        failure = '';
      "
    />
    <Dialog
      close-label="Close dialog"
      :open="discardDialog"
      @open-change="discardDialog = $event"
      class="designer-dialog page-review"
      aria-label="Discard changes"
    >
      <template #title>Discard edits to {{ doc?.file }}?</template>
      <p v-if="conflict">Discard your draft and load the current files from disk?</p>
      <p v-else>This discards the changes since your last save.</p>
      <template #footer>
        <Button variant="secondary" @click="discardDialog = false">Cancel</Button>
        <Button
          variant="destructive"
          @click="
            discardDialog = false;
            send(conflict ? { kind: 'reload', discard: true } : { kind: 'discard' });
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
      <template #title>{{ review ? 'Review page changes' : 'Page JSON' }}</template>
      <p>pages/{{ doc?.file }}</p>
      <pre v-if="!review" class="page-source">{{ doc?.pageSource }}</pre>
      <div class="change" v-for="(change, index) in review?.edits" :key="index">
        <code>{{ change.path }}</code>
        <del>{{ change.before }}</del
        ><ins>{{ change.after }}</ins>
      </div>
      <Details
        v-if="review?.creation"
        :summary="'New page · pages/' + review.creation.file"
        variant="compact"
      >
        <pre>{{ review.creation.source }}</pre>
        <p v-if="review.creation.point">
          Board position · {{ review.creation.point.x }}, {{ review.creation.point.y }}
        </p>
      </Details>
      <Details v-if="review?.source" summary="Compare page JSON" variant="compact">
        <h3>On disk</h3>
        <pre>{{ review.original }}</pre>
        <h3>On save</h3>
        <pre>{{ review.source }}</pre>
      </Details>
      <Details v-else-if="review" summary="Page JSON" variant="compact">
        <pre>{{ doc?.pageSource }}</pre>
      </Details>
      <Details v-if="review?.shellSource" summary="Compare shared tokens in app.json" variant="compact">
        <h3>On disk</h3>
        <pre>{{ review.shellOriginal }}</pre>
        <h3>On save</h3>
        <pre>{{ review.shellSource }}</pre>
      </Details>
      <template #footer>
        <Button variant="secondary" @click="modal = false">{{ review ? 'Cancel' : 'Done' }}</Button>
        <Button v-if="review" :disabled="pending" @click="send({ kind: 'apply', review: review.id })"
          >Apply &amp; save</Button
        >
      </template>
    </Dialog>
  </div>
</template>
