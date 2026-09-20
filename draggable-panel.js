let frontmostZIndex = 100;

function storedPosition(storage, key) {
  if (!storage || !key) return null;
  try {
    const value = JSON.parse(storage.getItem(key) ?? 'null');
    return Number.isFinite(value?.left) && Number.isFinite(value?.top) ? value : null;
  } catch (_) {
    return null;
  }
}

function persistPosition(storage, key, left, top) {
  if (!storage || !key) return;
  try {
    storage.setItem(key, JSON.stringify({ left, top }));
  } catch (_) {
    // Browser privacy settings may make localStorage unavailable.
  }
}

function isInteractiveTarget(target) {
  return Boolean(target?.closest?.('button,input,select,textarea,a,[contenteditable="true"]'));
}

/** Make an existing HUD panel movable without coupling its position to sim state. */
export function createDraggablePanel({
  panel,
  handle = panel,
  storageKey = null,
  windowRef = globalThis.window,
  storage = windowRef?.localStorage,
  margin = 8,
} = {}) {
  if (!panel || !handle || !windowRef) throw new TypeError('panel, handle, and windowRef are required');
  let drag = null;
  let lastDragEndedAt = -Infinity;

  const viewportPosition = (left, top) => {
    const rect = panel.getBoundingClientRect();
    const maxLeft = Math.max(margin, Number(windowRef.innerWidth) - rect.width - margin);
    const maxTop = Math.max(margin, Number(windowRef.innerHeight) - rect.height - margin);
    return {
      left: Math.min(maxLeft, Math.max(margin, left)),
      top: Math.min(maxTop, Math.max(margin, top)),
    };
  };

  const place = (left, top) => {
    const position = viewportPosition(left, top);
    panel.style.left = `${position.left}px`;
    panel.style.top = `${position.top}px`;
    panel.style.right = 'auto';
    panel.style.bottom = 'auto';
    return position;
  };

  const restore = storedPosition(storage, storageKey);
  if (restore) place(restore.left, restore.top);
  handle.style.cursor = 'move';
  handle.style.touchAction = 'none';

  const onPointerDown = event => {
    if (event.button !== 0 || isInteractiveTarget(event.target)) return;
    const rect = panel.getBoundingClientRect();
    drag = {
      pointerId: event.pointerId,
      originX: event.clientX,
      originY: event.clientY,
      left: rect.left,
      top: rect.top,
      moved: false,
    };
    panel.style.zIndex = String(++frontmostZIndex);
    handle.setPointerCapture?.(event.pointerId);
    event.preventDefault?.();
  };

  const onPointerMove = event => {
    if (!drag || (event.pointerId != null && event.pointerId !== drag.pointerId)) return;
    const dx = event.clientX - drag.originX;
    const dy = event.clientY - drag.originY;
    if (!drag.moved && Math.hypot(dx, dy) < 4) return;
    drag.moved = true;
    place(drag.left + dx, drag.top + dy);
    event.preventDefault?.();
  };

  const endDrag = event => {
    if (!drag || (event?.pointerId != null && event.pointerId !== drag.pointerId)) return;
    if (drag.moved) {
      const rect = panel.getBoundingClientRect();
      const position = place(rect.left, rect.top);
      persistPosition(storage, storageKey, position.left, position.top);
      lastDragEndedAt = Date.now();
    }
    handle.releasePointerCapture?.(drag.pointerId);
    drag = null;
  };

  const onResize = () => {
    const rect = panel.getBoundingClientRect();
    if (panel.style.left) place(rect.left, rect.top);
  };

  handle.addEventListener('pointerdown', onPointerDown);
  windowRef.addEventListener('pointermove', onPointerMove);
  windowRef.addEventListener('pointerup', endDrag);
  windowRef.addEventListener('pointercancel', endDrag);
  windowRef.addEventListener('resize', onResize);

  return {
    consumeClick() {
      if (Date.now() - lastDragEndedAt > 500) return false;
      lastDragEndedAt = -Infinity;
      return true;
    },
    dispose() {
      handle.removeEventListener('pointerdown', onPointerDown);
      windowRef.removeEventListener('pointermove', onPointerMove);
      windowRef.removeEventListener('pointerup', endDrag);
      windowRef.removeEventListener('pointercancel', endDrag);
      windowRef.removeEventListener('resize', onResize);
      drag = null;
    },
  };
}
