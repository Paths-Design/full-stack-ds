<script setup>
import { provide, computed, ref, shallowRef, nextTick, onMounted } from 'vue';
import Button from '@fsds/Button.vue';
import Select from '@fsds/controls/Select/Select.vue';
import Input from '@fsds/controls/Input/Input.vue';
import Checkbox from '@fsds/controls/Checkbox/Checkbox.vue';
import Divider from '@fsds/controls/Divider/Divider.vue';
import DraftInput from './DraftInput.vue';
import Layer from './Layer.vue';
import LibraryList from './LibraryList.vue';
import { starters } from '../../declarative-app/starters.mjs';
import PartLayers from './PartLayers.vue';
import BindingPanel from './BindingPanel.vue';
import PropertyPanel from './PropertyPanel.vue';
import StateSheet from './StateSheet.vue';
import { ancestors, children, flows, locked } from './tree.mjs';
import { search as ranked, describeLayer } from './search.mjs';
import { components, descriptor, accepts, canPaint } from './variants.mjs';
import { elements } from './elements.mjs';
import I from './Icon.vue';

import { invoke } from './transport.mjs';
import { editProblem, hostWarning } from './compatibility.mjs';

const doc = shallowRef({ layers: [], colors: {} }),
  selected = ref(),
  notice = ref(''),
  tool = ref('select'),
  tab = ref('Layers'),
  search = ref(''),
  preview = ref(false),
  projectOpen = ref(false),
  light = ref(false),
  grid = ref(false),
  collapsed = ref(new Set()),
  libraryQuery = ref(''),
  anchor = ref({ x: 0, y: 0 }),
  overflow = ref(false),
  rowDrag = ref(),
  rowHint = ref(),
  drop = ref(),
  states = ref(),
  inspecting = ref(false),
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
const spec = computed(() => descriptor(active.value?.type));
const part = ref('');
const bindingMode = computed(() => (light.value ? 'day' : 'night'));
provide(
  'appearance',
  computed(() => ({
    palette: doc.value.appearance?.themes[bindingMode.value],
    layout: doc.value.appearance?.layout,
  })),
);
const propertyRows = computed(() => starters[spec.value?.preset]?.rows);
const displayName = (type) => (descriptor(type) ? 'FSDS ' + descriptor(type).name : type);
const iconName = (type) => (descriptor(type) ? 'button' : type);
const frozen = computed(() => isLocked(active.value));
const inFlow = computed(() => flows(currentParent.value));
const dimensions = computed(() => [
  ...(active.value.type === 'frame' ? ['width', 'height'] : []),
  ...(inFlow.value ? [] : ['x', 'y']),
]);
const options = (values) =>
  values.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }));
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
    f = currentParent.value;
  return (
    !inFlow.value &&
    l &&
    f &&
    l !== f &&
    l.visible &&
    f.visible &&
    (l.x < 0 || l.y < 0 || l.x + measure.value[0] > f.width || l.y + measure.value[1] > f.height)
  );
});
function bringInside() {
  const f = currentParent.value,
    l = active.value;
  const fitAxis = (position, size, extent) => Math.max(0, Math.min(position, extent - size));
  patch({ x: fitAxis(l.x, measure.value[0], f.width), y: fitAxis(l.y, measure.value[1], f.height) });
}
const rows = computed(() =>
  search.value.trim()
    ? ranked(layers.value, search.value, describeLayer)
    : layers.value.filter((l) => !trail(l).some((a) => collapsed.value.has(a.id))),
);
const recipes = [
  { kind: 'frame', name: 'frame', tags: ['Stack', 'layout', 'container'] },
  { kind: 'text', name: 'text layer', tags: ['heading', 'paragraph'] },
  ...Object.entries(components).map(([kind, c]) => ({
    kind,
    name: c.name,
    contract: c.name,
    tags: [c.action, kind],
  })),
];
function collapse(id) {
  if (collapsed.value.has(id)) collapsed.value.delete(id);
  else collapsed.value.add(id);
}
function reveal(l) {
  for (const a of trail(l)) collapsed.value.delete(a.id);
}
const view = computed(() => ({
  transform: 'translate(' + x.value + 'px,' + y.value + 'px) scale(' + scale.value + ')',
}));
const target = (id) => surface.value?.querySelector('[data-node="' + id + '"]');
function boxFor(l) {
  const el = target(l?.id);
  if (!el) return;
  const b = el.getBoundingClientRect();
  const origin = surface.value.querySelector('.viewport').getBoundingClientRect();
  return {
    x: (b.x - origin.x) / scale.value,
    y: (b.y - origin.y) / scale.value,
    width: el.offsetWidth,
    height: el.offsetHeight,
  };
}
function measureSelection() {
  const b = boxFor(active.value);
  measure.value = b ? [b.width, b.height] : [0, 0];
  anchor.value = b ?? { x: 0, y: 0 };
  const el = target(selected.value);
  overflow.value = !!el && (el.scrollWidth > el.clientWidth || el.scrollHeight > el.clientHeight);
}
const find = (id) => layers.value.find((l) => l.id === id);
const trail = (l) => ancestors(layers.value, l);
const isLocked = (l) => locked(layers.value, l);
const isVisible = (l) => l?.visible && !trail(l).some((a) => !a.visible);
const currentParent = computed(() => find(active.value?.parentId));
const siblings = computed(() => children(layers.value, active.value?.parentId));
const position = computed(() => siblings.value.indexOf(active.value));
const canContain = (dest, l) =>
  accepts(dest, l?.type) && dest.id !== l?.id && !trail(dest).some((a) => a.id === l?.id);
const parentOptions = computed(() =>
  layers.value
    .filter((l) => canContain(l, active.value) && !isLocked(l))
    .map((l) => ({
      value: l.id,
      label:
        l.label +
        (trail(l).length
          ? ' · ' +
            trail(l)
              .map((a) => a.label)
              .join(' / ')
          : ''),
    })),
);
function frameAt(e, moving) {
  for (const el of document.elementsFromPoint(e.clientX, e.clientY)) {
    const layer = find(el.dataset?.node);
    if (layer && canContain(layer, moving)) return layer;
  }
}
function transform(b) {
  return { left: b.x + 'px', top: b.y + 'px', width: b.width + 'px', height: b.height + 'px' };
}
function hint(dest, beforeId) {
  const b = boxFor(dest);
  const rect = transform(b);
  if (!flows(dest)) return { rect };
  const next = boxFor(find(beforeId));
  const vertical = dest.direction !== 'horizontal';
  const last = children(layers.value, dest.id)
    .filter((l) => l.id !== selected.value && l.visible)
    .at(-1);
  const prev = boxFor(last);
  const start = dest.padding ?? 0;
  const marker = vertical
    ? {
        x: b.x + start,
        y: next ? next.y - 2 : prev ? prev.y + prev.height : b.y + start,
        width: Math.max(12, b.width - 2 * start),
        height: 2,
      }
    : {
        y: b.y + start,
        x: next ? next.x - 2 : prev ? prev.x + prev.width : b.x + start,
        height: Math.max(12, b.height - 2 * start),
        width: 2,
      };
  return { rect, line: transform(marker) };
}
function moveTo(layer, dest, beforeId, at) {
  if (!layer || !dest || isLocked(layer) || isLocked(dest) || !canContain(dest, layer)) return;
  const different = layer.parentId !== dest.id;
  const remaining = children(layers.value, dest.id).filter((l) => l !== layer);
  if (!different && remaining[position.value]?.id === beforeId && !at) return;
  const coords = flows(dest) ? {} : (at ?? (different ? { x: 16, y: 16 } : {}));
  return send({ kind: 'move', id: layer.id, parentId: dest.id, beforeId, ...coords });
}
function reorder(step) {
  const rest = siblings.value.filter((l) => l !== active.value);
  moveTo(active.value, currentParent.value, rest[position.value + step]?.id);
}
function rowStart(e, l) {
  if (!l.parentId || isLocked(l) || search.value.trim()) return e.preventDefault();
  select(l.id);
  rowDrag.value = l.id;
  e.dataTransfer.setData('text/plain', l.label);
  e.dataTransfer.effectAllowed = 'move';
}
function rowOver(e, l) {
  rowHint.value = null;
  const moving = find(rowDrag.value);
  if (!moving || moving === l) return;
  const rect = e.currentTarget.getBoundingClientRect();
  const ratio = (e.clientY - rect.top) / rect.height;
  const inside = accepts(l) && (!l.parentId || (ratio >= 0.25 && ratio <= 0.75));
  const dest = inside ? l : find(l.parentId);
  if (!canContain(dest, moving) || isLocked(dest)) return;
  const rest = children(layers.value, dest.id).filter((child) => child !== moving);
  const before = inside ? undefined : ratio < 0.5 ? l : rest[rest.indexOf(l) + 1];
  rowHint.value = {
    id: l.id,
    where: inside ? 'inside' : ratio < 0.5 ? 'before' : 'after',
    parentId: dest.id,
    beforeId: before?.id,
  };
  e.preventDefault();
}
function clearRow() {
  rowHint.value = null;
  rowDrag.value = null;
}
function dropRow(e, l) {
  rowOver(e, l);
  const h = rowHint.value;
  if (h) moveTo(find(rowDrag.value), find(h.parentId), h.beforeId);
  clearRow();
}
function discardChanges() {
  if (confirm('Discard this session’s changes and clear undo history?')) send({ kind: 'discard' });
}
let waiting = Promise.resolve();
function send(op) {
  waiting = waiting
    .then(async () => {
      notice.value = '';
      const problem = editProblem(doc.value, op);
      if (problem) throw Error(problem);
      const result = await invoke({ ...op, serial: doc.value.serial });
      if (result.review) {
        review.value = result.review;
        codeTab.value = 'After';
        overlay.value.showModal();
        return;
      }
      // An already-running loopback host can still return a flat, untagged view.
      if (result.layers.length > 1 && !Object.hasOwn(result.layers[1], 'parentId')) {
        for (const l of result.layers.slice(1)) l.parentId = result.layers[0].id;
      }
      doc.value = result;
      if (op.kind === 'apply') {
        overlay.value.close();
        message.value = 'Saved to project';
      } else if (op.kind === 'discard') {
        overlay.value.close();
        select(result.layers[0]?.id);
        message.value = 'Changes discarded';
      } else message.value = '';
      if (['undo', 'redo', 'insert', 'duplicate', 'move', 'remove'].includes(op.kind))
        select(result.selected);
      if (['insert', 'move', 'duplicate'].includes(op.kind)) {
        search.value = '';
        reveal(active.value);
        libraryQuery.value = '';
        tab.value = 'Layers';
      }
      await nextTick();
      measureSelection();
    })
    .catch((error) => {
      notice.value =
        doc.value.designerProtocol !== 1 && error.message === 'Unknown edit' ? hostWarning : error.message;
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
  part.value = '';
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
  return frame.value ? isVisible(frame.value) && !frame.value.locked : type === 'frame';
}
async function insert(type, where, container) {
  if (!canInsert(type)) return;
  const f =
    container ??
    [active.value, ...(active.value ? trail(active.value) : []), frame.value].find((l) => accepts(l, type));
  if (f && (!isVisible(f) || isLocked(f))) {
    notice.value = 'Select a visible, unlocked frame';
    return;
  }
  tool.value = 'select';
  const at =
    where ??
    (!f
      ? { x: 0, y: 0 }
      : {
          x: Math.min(40, (f.width ?? 110) - 70),
          y: Math.min((f.height ?? 80) - 40, 32 + children(layers.value, f.id).length * 52),
        });
  if (type === 'frame' && f && at.width === undefined)
    Object.assign(at, {
      width: Math.max(80, Math.min(240, (f.width ?? 288) - 48)),
      height: Math.max(80, Math.min(160, (f.height ?? 208) - 48)),
    });
  await send({ kind: 'insert', parentId: f?.id, type, ...at });
  if (!f && !where) fit();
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
  const owner = frame.value ? frameAt(e) : null;
  if (['text', 'button', 'frame'].includes(mode) && frame.value && (!owner || isLocked(owner))) {
    notice.value = 'Place the layer inside an unlocked frame';
    return;
  }
  if (mode === 'button' || mode === 'text') {
    if (!owner) return;
    const origin = boxFor(owner);
    insert(mode, { x: Math.round(a - origin.x), y: Math.round(b - origin.y) }, owner);
    return;
  }
  const resize = e.target.closest('.handle');
  const id = resize
    ? active.value.id
    : (e.target.closest('[data-recover]')?.dataset.recover ?? e.target.closest('[data-node]')?.dataset.node);
  if (mode === 'select') {
    select(id);
    if (id) reveal(find(id));
    if (!id || frozen.value) return;
  }
  surface.value.setPointerCapture(e.pointerId);
  drag.value = {
    id: mode === 'select' ? id : null,
    mode: resize ? 'resize' : mode,
    a,
    b,
    owner: owner?.id,
    origin: boxFor(mode === 'frame' ? owner : find(id)),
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
  else if (Math.abs(dx) + Math.abs(dy) > 2 || d.moving) {
    d.moving = true;
    changes.value = { x: l.x + u, y: l.y + v, ...(flows(find(l.parentId)) ? { offset: [u, v] } : {}) };
    if (l.parentId) {
      d.blocked = false;
      const dest = frameAt(e, l);
      d.destination = undefined;
      drop.value = null;
      if (dest) {
        if (isLocked(dest)) {
          d.blocked = true;
          return;
        }
        d.blocked = false;
        const items = children(layers.value, dest.id).filter((item) => item.id !== l.id && item.visible);
        const before = flows(dest)
          ? items.find((item) => {
              const rect = target(item.id).getBoundingClientRect();
              return dest.direction === 'horizontal'
                ? e.clientX < rect.x + rect.width / 2
                : e.clientY < rect.y + rect.height / 2;
            })
          : undefined;
        const b = boxFor(dest);
        d.destination = {
          id: dest.id,
          beforeId: before?.id,
          x: Math.round(d.origin.x + u - b.x),
          y: Math.round(d.origin.y + v - b.y),
        };
        if (dest.id !== l.parentId || flows(dest))
          drop.value = { ...hint(dest, before?.id), label: dest.label };
      }
    }
  }
  nextTick(measureSelection);
}
function cancel() {
  drag.value = null;
  changes.value = {};
  drop.value = null;
  nextTick(measureSelection);
}
async function end(e) {
  const d = drag.value;
  if (!d) return;
  if (d.moving) move(e);
  const values = changes.value;
  if (d.mode === 'frame') {
    const origin = d.origin ?? { x: 0, y: 0 };
    const rect = values.width >= 80 && values.height >= 80 ? values : { x: d.a, y: d.b };
    await insert(
      'frame',
      { ...rect, x: Math.round(rect.x - origin.x), y: Math.round(rect.y - origin.y) },
      find(d.owner),
    );
  } else if (d.id && Object.keys(values).length) {
    const l = find(d.id),
      dest = find(d.destination?.id);
    if (d.blocked) notice.value = 'Unlock the destination frame';
    else if (dest && (dest.id !== l.parentId || flows(dest))) {
      const { x, y, beforeId } = d.destination;
      await moveTo(l, dest, beforeId, flows(dest) ? undefined : { x, y });
    } else if (d.mode === 'resize' || !flows(find(l.parentId))) await patch(values, d.id);
  }
  cancel();
}
function changeLayout(direction) {
  const f = active.value;
  if (f.direction === direction) return;
  if (direction !== 'freeform') return patch({ direction });
  if (!isVisible(f)) {
    notice.value = 'Show the frame before converting to Free';
    return;
  }
  const origin = boxFor(f);
  const positions = children(layers.value, f.id)
    .filter((l) => l.visible)
    .map((l) => {
      const bounds = boxFor(l);
      return { id: l.id, x: Math.round(bounds.x - origin.x), y: Math.round(bounds.y - origin.y) };
    });
  return send({ kind: 'freeform', id: f.id, positions });
}
function align(mode) {
  const spare = currentParent.value.width - measure.value[0];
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
  if (!preview.value) projectOpen.value = false;
  message.value = '';
  tool.value = 'select';
  if (!projectOpen.value) nextTick(fit);
}
function key(e) {
  if (
    states.value?.open ||
    overlay.value?.open ||
    e.isComposing ||
    document.querySelector('.contract-dialog [role="dialog"]')
  )
    return;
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
  // Scrolling through a long library must not nudge or delete a selected layer.
  if (e.target.closest('.catalog')) return;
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
    if (inFlow.value) {
      const step = delta[0] || delta[1];
      if (siblings.value[position.value + step]) reorder(step);
      return;
    }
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
  const linked = find(locationHash());
  select(linked?.id ?? frame.value?.id);
});
function locationHash() {
  return window.location.hash.slice(1);
}
const browserHost = typeof window.acquireVsCodeApi !== 'function';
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
          v-if="doc.projectUrl"
          variant="ghost"
          size="small"
          @click="
            projectOpen = true;
            togglePreview();
          "
          >Saved project</Button
        >
        <a
          v-if="browserHost && !doc.dirty && selected"
          class="project-link"
          :href="'/animator?node=' + selected + '&revision=' + doc.revision"
          target="_blank"
          rel="noopener"
          >Animator ↗</a
        >
        <Button
          variant="ghost"
          size="small"
          v-hint="'Inspect component states'"
          @click="
            inspecting = true;
            states.showModal();
          "
          ><I name="button" />States</Button
        >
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
      <div v-else class="grow status">
        {{
          projectOpen
            ? 'Project runtime · saved files'
            : doc.dirty
              ? 'Unsaved preview'
              : 'Preview · revision ' + doc.revision
        }}
      </div>
      <Button variant="ghost" size="small" class="primary" v-hint="'Preview'" @click="togglePreview">
        <I :name="preview ? 'close' : 'play'" />{{ preview ? 'Back to editing' : 'Preview' }}
      </Button>
    </header>
    <iframe
      v-if="projectOpen"
      title="Saved project"
      class="project-view"
      sandbox="allow-scripts allow-same-origin"
      :src="doc.projectUrl"
    ></iframe>
    <main
      v-show="!projectOpen"
      class="surface"
      ref="surface"
      :class="{
        gridOn: grid && !preview,
        placing: !['select', 'hand'].includes(tool),
        panning: space || tool === 'hand',
        preview,
      }"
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
          <Layer
            :layer="frame"
            :layers="layers"
            :preview="preview"
            @activate="message = 'Activated ' + $event"
          />
          <template v-if="drop">
            <div class="drop-zone" :style="drop.rect">
              <small>{{ drop.label }}</small>
            </div>
            <div v-if="drop.line" class="drop-line" :style="drop.line"></div>
          </template>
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
              v-if="isVisible(active)"
              class="selection"
              :data-recover="clipped && !frozen && tool === 'select' && !space ? active.id : undefined"
              :style="{
                left: anchor.x + 'px',
                top: anchor.y + 'px',
                width: measure[0] + 'px',
                height: measure[1] + 'px',
                '--inverse': 1 / scale,
              }"
            >
              <i v-if="active.type === 'frame' && !frozen" class="handle" title="Resize frame"></i>
              <small v-if="!drop">{{ measure[0] }} × {{ measure[1] }}</small>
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
          <label class="field"
            ><I name="search" />
            <Input
              v-if="tab === 'Layers'"
              :value="search"
              @change="search = $event"
              placeholder="Search layers"
              aria-label="Search layers"
              @keydown.esc.stop="search = ''"
            />
            <Input
              v-else
              :value="libraryQuery"
              @change="libraryQuery = $event"
              placeholder="Search library"
              aria-label="Search library"
              @keydown.esc.stop="libraryQuery = ''"
            />
          </label>
        </div>
        <div v-if="tab === 'Layers'" class="list">
          <p v-if="!rows.length" class="quiet">{{ search ? 'No matching layers' : 'No layers yet' }}</p>
          <template v-for="l in rows" :key="l.id">
            <div
              :data-layer="l.id"
              class="row"
              :style="{ '--indent': (search.trim() ? 0 : Math.min(6, trail(l).length) * 14) + 'px' }"
              :class="[
                { chosen: selected === l.id, dim: !isVisible(l) },
                rowHint?.id === l.id ? 'target-' + rowHint.where : '',
              ]"
              :draggable="!!l.parentId && !isLocked(l) && !search.trim()"
              @dragstart="rowStart($event, l)"
              @dragover="rowOver($event, l)"
              @drop.prevent="dropRow($event, l)"
              @dragend="clearRow"
            >
              <Button
                variant="ghost"
                size="small"
                v-if="accepts(l) && !search.trim()"
                v-hint="'Toggle children'"
                :aria-label="'Toggle ' + l.label"
                :aria-expanded="!collapsed.has(l.id)"
                @click="collapse(l.id)"
              >
                <I :name="collapsed.has(l.id) ? 'right' : 'down'" />
              </Button>
              <Button
                variant="ghost"
                size="small"
                class="layer"
                :class="{ child: !accepts(l) && !search.trim() }"
                :aria-pressed="selected === l.id && !part"
                @click="select(l.id)"
              >
                <I :name="iconName(l.type)" />
                <span class="label-text"
                  >{{ l.label
                  }}<small v-if="search.trim() && l.parentId">{{
                    trail(l)
                      .reverse()
                      .map((a) => a.label)
                      .join(' / ')
                  }}</small></span
                >
              </Button>
              <span v-if="flows(l)" class="axis" :title="l.direction">{{
                l.direction === 'horizontal' ? '→' : '↓'
              }}</span>
              <I v-if="!isVisible(l)" name="hidden" /><I v-if="isLocked(l)" name="lock" />
            </div>
            <PartLayers
              v-if="l.id === selected && propertyRows"
              :rows="propertyRows"
              :selected="part"
              :indent="10 + trail(l).length * 14"
              @pick="part = $event"
            />
          </template>
        </div>
        <LibraryList
          v-else
          class="screen-catalog"
          :query="libraryQuery"
          :recipes="recipes"
          target="screen"
          v-slot="{ item }"
        >
          <div class="library">
            <Button variant="ghost" size="small" :disabled="!canInsert(item.kind)" @click="insert(item.kind)">
              <I :name="iconName(item.kind)" /><span class="contract-name">{{
                item.contract ? displayName(item.kind) : item.name
              }}</span>
              <span class="grow"></span>
              <I name="plus" />
            </Button>
          </div>
        </LibraryList>
        <div v-if="tab === 'Library'" class="palette block">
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
      </aside>
      <aside class="panel properties">
        <div class="block">
          <h2>Properties</h2>
          <small>{{ displayName(active?.type) || 'Canvas' }}</small>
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
                :disabled="isLocked(currentParent)"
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
              <code v-else-if="spec">&lt;{{ active.element }}&gt; · {{ displayName(active.type) }}</code>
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
            <div v-if="active.type === 'frame'" class="block auto-layout">
              <div class="line">
                <h3 class="grow">Auto layout</h3>
                <small v-if="flows(active)">Stack</small>
              </div>
              <div class="tabs" role="group" aria-label="Auto layout">
                <Button
                  v-for="(label, key) in { freeform: 'Free', vertical: '↓ Col', horizontal: '→ Row' }"
                  :key="key"
                  size="small"
                  variant="ghost"
                  :aria-label="key + ' layout'"
                  v-hint="key + ' layout'"
                  :class="{ chosen: active.direction === key }"
                  :aria-pressed="active.direction === key"
                  @click="changeLayout(key)"
                  >{{ label }}</Button
                >
              </div>
              <template v-if="flows(active)">
                <div class="grid">
                  <label class="field" v-for="k in ['gap', 'padding']" :key="k"
                    >{{ k === 'gap' ? 'Gap' : 'Inset'
                    }}<input
                      type="number"
                      min="0"
                      :aria-label="k"
                      v-field-value="active[k]"
                      @change="field(k, $event)"
                  /></label>
                </div>
                <Select
                  :key="active.id"
                  size="sm"
                  trigger-label="Distribution"
                  :default-open="false"
                  :disabled="frozen"
                  :options="[
                    { value: 'start', label: 'Pack at start' },
                    { value: 'space-between', label: 'Space between' },
                  ]"
                  :value="active.distribution"
                  @change="patch({ distribution: $event })"
                />
                <p class="note">Inset = padding on all sides · px</p>
              </template>
            </div>
            <div v-if="active.type === 'frame'" class="diagram">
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
              <PropertyPanel
                v-if="spec?.preset"
                :key="active.id"
                :rows="propertyRows"
                :edits="active.edits"
                :selected="part"
                :disabled="frozen"
                @pick="part = $event"
                @change="send({ kind: 'property', id: active.id, ...$event })"
              />
              <label v-else class="field"
                ><I :name="iconName(active.type)" /><DraftInput
                  ref="content"
                  :aria-label="spec?.contentLabel ?? 'Content'"
                  :value="active.content"
                  @commit="field('content', $event)"
              /></label>
              <BindingPanel
                v-if="doc.appearance && !part && starters[spec?.name]?.design?.length"
                :key="active.id"
                :name="spec.name"
                :bindings="active.bindings"
                :mode="bindingMode"
                :themes="doc.appearance.themes"
                :layout="doc.appearance.layout"
                :disabled="frozen"
                scope="screen"
                @change="send({ id: active.id, ...$event })"
              />
              <label v-if="active.type === 'text'" class="field"
                >Size<input
                  aria-label="Font size"
                  type="number"
                  v-field-value="active.size"
                  @change="field('size', $event)"
                />px</label
              >
              <div v-else-if="!spec?.preset" class="instance-controls">
                <p v-if="doc.designerProtocol !== 1" role="status" class="note">{{ hostWarning }}</p>
                <p class="note">Instance only · Definition is read-only</p>
                <p v-if="spec.slot" class="note">Title above · Drop layers into {{ spec.slot.id }}</p>
                <div v-for="f in spec.fields" :key="active.id + f.key" class="property-line">
                  <template v-if="f.options">
                    <span>{{ options([f.key])[0].label }}</span>
                    <Select
                      size="sm"
                      :trigger-label="spec.name + ' ' + f.key"
                      :default-open="false"
                      :disabled="frozen || !Object.hasOwn(active, f.key)"
                      :options="options(f.options)"
                      :value="active[f.key]"
                      @change="patch({ [f.key]: $event })"
                    />
                  </template>
                  <div v-else class="line">
                    <Checkbox
                      :aria-label="options([f.key])[0].label"
                      :disabled="frozen || !Object.hasOwn(active, f.key)"
                      :checked="active[f.key]"
                      @change="patch({ [f.key]: $event })"
                    />{{ options([f.key])[0].label }}
                  </div>
                  <Button
                    v-if="doc.designerProtocol === 1 && active[f.key] !== spec.defaults[f.key]"
                    size="small"
                    variant="ghost"
                    :aria-label="'Reset ' + f.key"
                    v-hint="'Reset ' + f.key"
                    @click="send({ kind: 'reset', id: active.id, key: f.key })"
                    ><I name="undo"
                  /></Button>
                </div>
                <Button
                  v-if="
                    !spec.preset && doc.designerProtocol === 1 && active.content !== spec.defaults.content
                  "
                  size="small"
                  variant="ghost"
                  @click="send({ kind: 'reset', id: active.id, key: 'content' })"
                  >Reset {{ spec.contentLabel.toLowerCase() }}</Button
                >
              </div>
            </div>
            <div class="block">
              <div class="line">
                <h3 class="grow">Layout</h3>
                <small>px</small>
              </div>
              <template v-if="inFlow && spec && doc.designerProtocol === 1">
                <div class="tabs" role="group" aria-label="Width rule">
                  <Button
                    v-for="(label, mode) in { fixed: 'Fixed', intrinsic: 'Hug', fill: 'Fill' }"
                    :key="mode"
                    variant="ghost"
                    size="small"
                    :aria-label="label + ' width'"
                    :class="{ chosen: active.widthMode === mode }"
                    :aria-pressed="active.widthMode === mode"
                    @click="
                      active.widthMode !== mode &&
                      send({ kind: 'sizing', id: active.id, mode, width: Math.max(1, measure[0]) })
                    "
                    >{{ label }}</Button
                  >
                </div>
                <label v-if="active.widthMode === 'fixed'" class="field"
                  >Width<input
                    aria-label="Fixed width value"
                    type="number"
                    min="1"
                    v-field-value="active.fixedWidth"
                    @change="
                      send({
                        kind: 'sizing',
                        id: active.id,
                        mode: 'fixed',
                        width: $event.target.valueAsNumber,
                      })
                    "
                  />px</label
                >
                <p class="note">Resolved · {{ measure[0] }} × {{ measure[1] }} px</p>
              </template>
              <p v-else-if="inFlow" class="note">
                Positioned by Stack · {{ measure[0] }} × {{ measure[1] }} px
              </p>
              <p v-if="overflow || clipped" class="warning" role="status">Content extends past the frame</p>
              <div class="grid">
                <label v-for="k in dimensions" :key="k" class="field"
                  >{{ k[0].toUpperCase()
                  }}<input type="number" :aria-label="k" v-field-value="active[k]" @change="field(k, $event)"
                /></label>
              </div>
              <label v-if="active.type === 'frame'" class="field"
                >Radius<input
                  type="number"
                  aria-label="Radius"
                  v-field-value="active.radius"
                  @change="field('radius', $event)"
                />px</label
              >
              <div class="tabs" v-else-if="!inFlow">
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
            <div v-if="currentParent" class="block hierarchy">
              <div class="line">
                <h3 class="grow">Reading order</h3>
                <small>{{ position + 1 }} of {{ siblings.length }}</small>
              </div>
              <Select
                :key="active.id"
                size="sm"
                trigger-label="Parent frame"
                :default-open="false"
                :disabled="frozen"
                :options="parentOptions"
                :value="currentParent.id"
                @change="
                  (id) => {
                    if (id !== currentParent.id) moveTo(active, find(id));
                  }
                "
              />
              <div class="tabs">
                <Button variant="ghost" size="small" :disabled="!position" @click="reorder(-1)"
                  >↑ Earlier</Button
                ><Button
                  variant="ghost"
                  size="small"
                  :disabled="position === siblings.length - 1"
                  @click="reorder(1)"
                  >↓ Later</Button
                >
              </div>
            </div>
            <div class="block" v-if="canPaint(active)">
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
            <div class="block" v-else>
              <small>Color from FSDS · {{ active.status ?? active.intent ?? active.variant }}</small>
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
                :disabled="children(layers, active.id).length > 0"
                @click="send({ kind: 'remove', id: selected })"
              >
                <I name="trash" />Delete
              </Button>
            </div>
          </fieldset>
        </template>
        <div v-else class="block">
          <h3>Canvas</h3>
          <label class="line"
            ><Checkbox aria-label="Show grid" :checked="grid" @change="grid = $event" />Show grid</label
          >
          <p class="quiet">Select a layer to edit it here.</p>
        </div>
      </aside>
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
    <dialog class="state-sheet" ref="states" @close="inspecting = false" aria-label="Component states">
      <StateSheet v-if="inspecting" :layer="active" :layers="layers" @close="states.close()" />
    </dialog>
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
          <p v-if="review.impact" class="impact">
            Composition · {{ review.impact.files.join(' + ') || 'No changes' }} ·
            {{ review.impact.instanceIds.length }} affected instances<span
              v-if="review.impact.tokenPaths.length"
            >
              · Palette / {{ review.impact.tokenPaths.join(', ') }}</span
            ><br />{{ review.impact.nodeIds.map((id) => find(id)?.label ?? id).join(', ')
            }}<br v-if="review.impact.instanceIds.length" />{{ review.impact.instanceIds.join(' · ') }}
          </p>
          <pre>{{
            codeTab === 'Source' ? review.json : codeTab === 'After' ? review.after : review.before
          }}</pre>
        </div>
        <div class="block line">
          <span class="grow">{{
            doc.dirty ? 'Replace design.json and Design.vue' : 'No unsaved changes'
          }}</span
          ><Button v-if="doc.dirty" variant="ghost" size="small" @click="discardChanges">Discard edits</Button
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
