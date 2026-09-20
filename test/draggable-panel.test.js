import assert from 'node:assert/strict';
import test from 'node:test';
import { createDraggablePanel } from '../draggable-panel.js';

function fixture({ stored = null } = {}) {
  const listeners = new Map();
  const handleListeners = new Map();
  const values = new Map(stored ? [['panel', JSON.stringify(stored)]] : []);
  const style = {};
  const panel = {
    style,
    getBoundingClientRect() {
      return {
        left: Number.parseFloat(style.left) || 20,
        top: Number.parseFloat(style.top) || 30,
        width: 200,
        height: 100,
      };
    },
  };
  const handle = {
    style: {},
    addEventListener(type, callback) { handleListeners.set(type, callback); },
    removeEventListener(type) { handleListeners.delete(type); },
    setPointerCapture() {},
    releasePointerCapture() {},
  };
  const windowRef = {
    innerWidth: 800,
    innerHeight: 600,
    addEventListener(type, callback) { listeners.set(type, callback); },
    removeEventListener(type) { listeners.delete(type); },
  };
  const storage = {
    getItem(key) { return values.get(key) ?? null; },
    setItem(key, value) { values.set(key, value); },
  };
  return { panel, handle, windowRef, storage, listeners, handleListeners, values };
}

test('draggable panel restores, moves, clamps, and persists viewer-local position', () => {
  const item = fixture({ stored: { left: 50, top: 60 } });
  const drag = createDraggablePanel({
    panel: item.panel,
    handle: item.handle,
    windowRef: item.windowRef,
    storage: item.storage,
    storageKey: 'panel',
  });
  assert.equal(item.panel.style.left, '50px');
  assert.equal(item.panel.style.top, '60px');

  const target = { closest: () => null };
  item.handleListeners.get('pointerdown')({
    button: 0, pointerId: 7, clientX: 70, clientY: 80, target, preventDefault() {},
  });
  item.listeners.get('pointermove')({
    pointerId: 7, clientX: 900, clientY: 700, preventDefault() {},
  });
  item.listeners.get('pointerup')({ pointerId: 7 });
  assert.equal(item.panel.style.left, '592px');
  assert.equal(item.panel.style.top, '492px');
  assert.deepEqual(JSON.parse(item.values.get('panel')), { left: 592, top: 492 });
  assert.equal(drag.consumeClick(), true);
  assert.equal(drag.consumeClick(), false);
  drag.dispose();
  assert.equal(item.listeners.size, 0);
  assert.equal(item.handleListeners.size, 0);
});

test('controls inside a drag handle remain interactive', () => {
  const item = fixture();
  createDraggablePanel({
    panel: item.panel, handle: item.handle, windowRef: item.windowRef, storage: item.storage,
  });
  item.handleListeners.get('pointerdown')({
    button: 0, pointerId: 1, clientX: 20, clientY: 30,
    target: { closest: () => ({ tagName: 'BUTTON' }) },
  });
  item.listeners.get('pointermove')({ pointerId: 1, clientX: 200, clientY: 200 });
  assert.equal(item.panel.style.left, undefined);
});
