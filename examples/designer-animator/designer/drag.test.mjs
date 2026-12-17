import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createSSRApp } from 'vue';
import { renderToString } from 'vue/server-renderer';
import { usePageDrag } from './page-drag.mjs';

async function fixture(t) {
  const previous = Object.fromEntries(
    ['window', 'document', 'requestAnimationFrame', 'cancelAnimationFrame'].map((k) => [
      k,
      Object.getOwnPropertyDescriptor(globalThis, k),
    ]),
  );
  const window = new EventTarget(),
    root = new EventTarget(),
    frames = new Map(),
    captures = new Set(),
    submitted = [],
    failures = [];
  let sequence = 0,
    top = 10;
  root.setPointerCapture = (pointer) => captures.add(pointer);
  root.hasPointerCapture = (pointer) => captures.has(pointer);
  root.releasePointerCapture = (pointer) => {
    captures.delete(pointer);
    root.dispatchEvent(Object.assign(new Event('lostpointercapture'), { pointerId: pointer }));
  };
  const target = { id: 'target', ref: 'fsds.Stack', count: 0, direction: 'vertical', scope: 'page' };
  const item = { id: 'item', ref: 'fsds.Button', parent: 'origin', scope: 'page', index: 0 };
  const stack = {
    dataset: { layer: 'target' },
    children: [],
    getBoundingClientRect: () => ({ left: 0, right: 100, top, bottom: top + 100, width: 100, height: 100 }),
  };
  const hit = { closest: (selector) => (selector === '[data-stack]' ? stack : null) };
  const document = { documentElement: root, activeElement: null, elementFromPoint: () => hit };
  Object.assign(globalThis, {
    window,
    document,
    requestAnimationFrame: (callback) => {
      frames.set(++sequence, callback);
      return sequence;
    },
    cancelAnimationFrame: (id) => frames.delete(id),
  });
  t.after(() => {
    for (const [key, descriptor] of Object.entries(previous)) {
      if (descriptor) Object.defineProperty(globalThis, key, descriptor);
      else delete globalThis[key];
    }
  });
  let drag;
  await renderToString(
    createSSRApp({
      setup() {
        drag = usePageDrag({
          doc: { value: { serial: 1 } },
          canvas: { value: { contains: (value) => value === hit } },
          find: (id) => (id === 'target' ? target : id === 'item' ? item : undefined),
          submit: (op) => submitted.push(op),
          fail: (message) => failures.push(message),
        });
        return () => null;
      },
    }),
  );
  const dispatch = (type, values = {}, on = window) =>
    on.dispatchEvent(
      Object.assign(new Event(type, { cancelable: true }), {
        pointerId: 1,
        clientX: 50,
        clientY: 50,
        buttons: 1,
        ...values,
      }),
    );
  const begin = () =>
    drag.begin(
      { button: 0, isPrimary: true, clientX: 0, clientY: 0, pointerId: 1 },
      { kind: 'move', id: 'item' },
    );
  const move = () => dispatch('pointermove');
  const frame = () => {
    const [id, callback] = frames.entries().next().value;
    frames.delete(id);
    callback();
  };
  return {
    drag,
    begin,
    move,
    frame,
    dispatch,
    captures,
    frames,
    submitted,
    failures,
    root,
    setTop: (value) => (top = value),
  };
}

test('a drop submits the authored source and destination', async (t) => {
  const f = await fixture(t);
  f.begin();
  f.move();
  assert.deepEqual(f.drag.cue.value.op, { kind: 'move', id: 'item', parent: 'target', index: 0 });
  f.dispatch('pointerup');
  assert.deepEqual(f.submitted, [{ kind: 'move', id: 'item', parent: 'target', index: 0 }]);
  assert.equal(f.drag.cue.value, null);
  assert.equal(f.captures.size, 0);
  assert.equal(f.frames.size, 0);
});

test('Escape releases capture and cancels the drop before another gesture', async (t) => {
  const f = await fixture(t);
  f.begin();
  f.move();
  assert(f.captures.has(1));
  f.dispatch('keydown', { key: 'Escape' });
  assert.equal(f.drag.cue.value, null);
  assert.equal(f.captures.size, 0);
  f.dispatch('pointerup');
  assert.equal(f.submitted.length, 0);
  f.begin();
  f.move();
  f.dispatch('pointerup');
  assert.equal(f.submitted.length, 1);
});

test('hover without a release cannot start or continue a stale drag', async (t) => {
  const f = await fixture(t);
  for (const captured of [false, true]) {
    f.begin();
    if (captured) f.move();
    assert.equal(f.captures.has(1), captured);
    f.dispatch('pointermove', { buttons: 0 });
    assert.equal(f.drag.cue.value, null);
    assert.equal(f.captures.size, 0);
    assert.equal(f.frames.size, 0);
    f.move();
    f.dispatch('pointerup');
    assert.equal(f.submitted.length, 0);
  }
  f.begin();
  f.move();
  f.dispatch('pointerup');
  assert.deepEqual(f.submitted, [{ kind: 'move', id: 'item', parent: 'target', index: 0 }]);
});

test('lost capture cancels before a late release', async (t) => {
  const f = await fixture(t);
  f.begin();
  f.move();
  f.root.releasePointerCapture(1);
  assert.equal(f.drag.cue.value, null);
  assert.equal(f.frames.size, 0);
  f.dispatch('pointerup');
  assert.equal(f.submitted.length, 0);
});

test('window blur mid-drag ignores continued movement and release until a fresh press', async (t) => {
  const f = await fixture(t);
  f.begin();
  f.move();
  assert(f.captures.has(1));
  f.dispatch('blur');
  f.move();
  f.dispatch('pointerup');
  assert.equal(f.drag.cue.value, null);
  assert.equal(f.captures.size, 0);
  assert.equal(f.submitted.length, 0);
  f.begin();
  f.move();
  f.dispatch('pointerup');
  assert.deepEqual(f.submitted, [{ kind: 'move', id: 'item', parent: 'target', index: 0 }]);
});

test('stationary feedback follows Stack reflow without resize or scroll', async (t) => {
  const f = await fixture(t);
  f.begin();
  f.move();
  assert.equal(f.drag.cue.value.box.top, 10);
  f.setTop(75);
  f.frame();
  assert.equal(f.drag.cue.value.box.top, 75);
  f.dispatch('pointerup');
  assert.equal(f.submitted.length, 1);
});

test('a replacement gesture releases old capture and listeners', async (t) => {
  const f = await fixture(t);
  f.begin();
  f.move();
  assert(f.captures.has(1));
  f.begin();
  assert.equal(f.captures.size, 0);
  assert.equal(f.drag.cue.value, null);
  f.move();
  f.dispatch('pointerup');
  assert.equal(f.submitted.length, 1);
});
