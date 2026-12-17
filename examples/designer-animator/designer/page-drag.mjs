import { ref, onUnmounted } from 'vue';
import { dropProblem } from './structure.mjs';

// Webviews can forward native drags to the workbench. Keep capture inside the
// editor and resolve the hit against the actual Stack after every scroll.
export function usePageDrag({ doc, canvas, find, submit, fail }) {
  const cue = ref();
  let gesture,
    animation,
    blockClick = false;
  function detach() {
    cancelAnimationFrame(animation);
    window.removeEventListener('resize', refresh);
    window.removeEventListener('pointermove', move, true);
    window.removeEventListener('pointerup', end, true);
    window.removeEventListener('pointercancel', cancel, true);
    document.documentElement.removeEventListener('lostpointercapture', lostCapture);
    window.removeEventListener('keydown', escape, true);
    window.removeEventListener('blur', cancel);
    const pointer = gesture?.pointer;
    cue.value = null;
    gesture = null;
    if (pointer !== undefined && document.documentElement.hasPointerCapture(pointer))
      document.documentElement.releasePointerCapture(pointer);
  }
  onUnmounted(detach);
  function lostCapture(event) {
    if (event.target === document.documentElement && gesture?.pointer === event.pointerId) cancel();
  }
  function cancel() {
    if (gesture?.active) blockClick = true;
    detach();
  }
  function escape(event) {
    if (event.key === 'Escape') cancel();
  }
  function click(event) {
    if (!blockClick || !event.detail) return;
    blockClick = false;
    event.preventDefault();
    event.stopPropagation();
  }
  function begin(event, op) {
    if (event.button !== 0 || !event.isPrimary) return;
    if (!op) return;
    detach();
    document.activeElement?.blur();
    const item = find(op.id);
    if (op.kind === 'move' && !item?.parent) return;
    gesture = {
      op,
      x: event.clientX,
      y: event.clientY,
      pointer: event.pointerId,
      serial: doc.value.serial,
      label: op.component ?? item.label,
    };
    window.addEventListener('resize', refresh);
    window.addEventListener('pointermove', move, true);
    window.addEventListener('pointerup', end, true);
    window.addEventListener('pointercancel', cancel, true);
    document.documentElement.addEventListener('lostpointercapture', lostCapture);
    window.addEventListener('keydown', escape, true);
    window.addEventListener('blur', cancel);
  }
  function move(e) {
    if (!gesture || e.pointerId !== gesture.pointer) return;
    // The workbench can resume forwarding hover without delivering pointerup,
    // including before the movement threshold has established capture.
    if (!(e.buttons & 1)) return cancel();
    if (!gesture.active) {
      if (Math.hypot(gesture.x - e.clientX, gesture.y - e.clientY) < 5) return;
      gesture.active = true;
      document.documentElement.setPointerCapture(e.pointerId);
      animation = requestAnimationFrame(scroll);
    }
    e.preventDefault();
    gesture.x = e.clientX;
    gesture.y = e.clientY;
    refresh();
  }
  // The webview can reflow while the pointer is stationary. Drop feedback
  // must use the same current geometry as the pointerup hit test.
  function refresh() {
    if (gesture?.active) cue.value = hit(gesture);
  }
  function scroll() {
    if (!gesture?.active) return;
    const { x, y } = gesture;
    const pane = document.elementFromPoint(x, y)?.closest('.page-workspace,.page-layers');
    if (pane) {
      const r = pane.getBoundingClientRect();
      const speed = y < r.top + 36 ? -9 : y > r.bottom - 36 ? 9 : 0;
      if (speed) pane.scrollTop += speed;
    }
    // Reflow can move the intended Stack without scrolling or resizing the window.
    refresh();
    animation = requestAnimationFrame(scroll);
  }
  function end(e) {
    if (!gesture || e.pointerId !== gesture.pointer) return;
    const drop = gesture.active && hit({ ...gesture, x: e.clientX, y: e.clientY });
    if (drop) blockClick = true;
    detach();
    if (!drop) return;
    if (drop.problem) fail(drop.problem);
    else if (drop.op) submit(drop.op);
  }
  function hit({ x, y, label, op, serial }) {
    const result = { x, y, label };
    if (serial !== doc.value.serial) return { ...result, problem: 'Page changed. Drag again.' };
    const hit = document.elementFromPoint(x, y);
    const row = hit?.closest('[data-row]');
    let target,
      index,
      rect,
      horizontal = false,
      after = false;
    if (row) {
      const layer = find(row.dataset.row);
      rect = row.getBoundingClientRect();
      const fraction = (y - rect.top) / rect.height;
      if (layer.direction && (!layer.parent || (fraction > 0.22 && fraction < 0.78))) {
        target = layer;
        index = target.count;
        result.box = rect;
      } else {
        target = find(layer.parent ?? layer.branchParent);
        after = fraction >= 0.5;
        index = layer.index + Number(after);
      }
    } else if (canvas.value?.contains(hit)) {
      const stack = hit.closest('[data-stack]');
      if (!stack) return result;
      target = find(stack.dataset.layer);
      result.box = stack.getBoundingClientRect();
      horizontal = target.direction === 'horizontal';
      // Work from authored indices even for repeated records and inactive branches.
      const children = [...stack.children].filter((el) => el.hasAttribute('data-layer'));
      let distance = Infinity;
      for (const child of children) {
        const layer = find(child.dataset.layer);
        if ((layer?.parent ?? layer?.branchParent) !== target.id) continue;
        const r = child.getBoundingClientRect();
        if (!r.width && !r.height) continue;
        const dx = Math.max(r.left - x, 0, x - r.right),
          dy = Math.max(r.top - y, 0, y - r.bottom);
        const d = dx * dx + dy * dy;
        if (d >= distance) continue;
        distance = d;
        rect = r;
        after = horizontal ? x > r.left + r.width / 2 : y > r.top + r.height / 2;
        index = layer.index + Number(after);
      }
      index ??= target.count;
    } else return result;
    if (!target) return { ...result, problem: 'Choose a Stack or a position between layers.' };
    const action = { ...op, parent: target.id, index };
    result.problem = dropProblem(action, find(op.id), target);
    result.description = target.label + ' · ' + (index + 1);
    result.op = action;
    if (rect && rect !== result.box) {
      result.line = horizontal
        ? {
            left: (after ? rect.right + 3 : rect.left - 5) + 'px',
            top: rect.top + 'px',
            height: rect.height + 'px',
            width: '3px',
          }
        : {
            left: rect.left + 'px',
            top: (after ? rect.bottom + 3 : rect.top - 5) + 'px',
            width: rect.width + 'px',
            height: '3px',
          };
    }
    return result;
  }
  return {
    cue,
    begin,
    click,
    resetClick: () => {
      blockClick = false;
    },
  };
}
