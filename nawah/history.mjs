const clone = (value) => {
  if (typeof structuredClone === 'function') return structuredClone(value);
  return JSON.parse(JSON.stringify(value));
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

/**
 * A bounded snapshot history. record() receives the state from immediately
 * before a successful edit; undo/redo receive complete snapshots through the
 * supplied restore callback.
 */
export function createHistory({ snapshot, restore, limit = 60 } = {}) {
  if (typeof snapshot !== 'function' || typeof restore !== 'function') {
    throw new TypeError('history requires snapshot() and restore(state) callbacks');
  }
  const undoStack = [];
  const redoStack = [];

  const record = (state) => {
    const copy = clone(state);
    if (undoStack.length && same(undoStack[undoStack.length - 1], copy)) return false;
    undoStack.push(copy);
    if (undoStack.length > limit) undoStack.splice(0, undoStack.length - limit);
    redoStack.length = 0;
    return true;
  };

  const undo = async () => {
    if (!undoStack.length) return false;
    const current = clone(snapshot());
    const previous = undoStack.pop();
    redoStack.push(current);
    try {
      await restore(clone(previous));
      return true;
    } catch (error) {
      redoStack.pop();
      undoStack.push(previous);
      throw error;
    }
  };

  const redo = async () => {
    if (!redoStack.length) return false;
    const current = clone(snapshot());
    const next = redoStack.pop();
    undoStack.push(current);
    if (undoStack.length > limit) undoStack.shift();
    try {
      await restore(clone(next));
      return true;
    } catch (error) {
      undoStack.pop();
      redoStack.push(next);
      throw error;
    }
  };

  return {
    undoStack,
    redoStack,
    record,
    undo,
    redo,
    clear() { undoStack.length = 0; redoStack.length = 0; },
    canUndo() { return undoStack.length > 0; },
    canRedo() { return redoStack.length > 0; },
  };
}

const installed = new WeakMap();

/**
 * Connect the snapshot stack to Nawah's existing EditorApp. Existing editor
 * commands already call pushHistory() before add/delete/field operations.
 * This adapter adds snapshots for fields that missed that call and for direct
 * canvas drags/rotations, which mutate the bridge from pointer handlers.
 */
export function installHistory(app) {
  if (!app || typeof app.snapshot !== 'function' || typeof app.restore !== 'function') {
    throw new TypeError('installHistory expects a Nawah EditorApp');
  }
  if (installed.has(app)) return installed.get(app).history;

  let restoring = 0;
  const history = createHistory({
    snapshot: () => app.snapshot(),
    restore: async (state) => {
      restoring += 1;
      try {
        await app.restore(state);
        if (typeof app.refresh === 'function') app.refresh();
      } finally {
        restoring -= 1;
      }
    },
  });

  // Keep the existing command/UI context wired to the new stack arrays.
  app.undoStack = history.undoStack;
  app.redoStack = history.redoStack;
  app.pushHistory = () => {
    if (!restoring) history.record(app.snapshot());
  };
  app.undo = async () => {
    const changed = await history.undo();
    if (changed && typeof app.log === 'function') app.log('undo', 'info', 'editor');
    return changed;
  };
  app.redo = async () => {
    const changed = await history.redo();
    if (changed && typeof app.log === 'function') app.log('redo', 'info', 'editor');
    return changed;
  };

  const tracked = ['setPieceActive', 'setPieceVisible', 'setPieceColour', 'setPieceLayer', 'setPieceY', 'renamePiece', 'togglePieceLock'];
  for (const name of tracked) {
    const original = app[name];
    if (typeof original !== 'function') continue;
    app[name] = function (...args) {
      if (restoring) return original.apply(this, args);
      const before = app.snapshot();
      const recordIfChanged = (value) => {
        if (!restoring && !same(before, app.snapshot()) && history.record(before)
          && typeof app.refresh === 'function') app.refresh();
        return value;
      };
      const result = original.apply(this, args);
      return result && typeof result.then === 'function'
        ? result.then(recordIfChanged)
        : recordIfChanged(result);
    };
  }

  // Gestures write transforms directly to the bridge on every pointermove.
  // Record one baseline on pointerdown, then one history step after the gesture.
  const root = app.root;
  const canvas = app.canvas;
  const activePointers = new Set();
  let gestureStart = null;
  const isCanvasEvent = (event) => canvas && (event.target === canvas || canvas.contains(event.target));
  const onPointerDown = (event) => {
    if (!isCanvasEvent(event)) return;
    if (activePointers.size === 0) gestureStart = clone(app.snapshot());
    activePointers.add(event.pointerId);
  };
  const onPointerEnd = (event) => {
    if (!activePointers.has(event.pointerId)) return;
    activePointers.delete(event.pointerId);
    if (activePointers.size || !gestureStart) return;
    const before = gestureStart;
    gestureStart = null;
    const settle = () => {
      if (!same(before, app.snapshot())) history.record(before);
      if (typeof app.refresh === 'function') app.refresh();
    };
    if (typeof requestAnimationFrame === 'function') requestAnimationFrame(() => requestAnimationFrame(settle));
    else setTimeout(settle, 32);
  };
  const eventRoot = canvas || root;
  if (eventRoot && eventRoot.addEventListener) {
    eventRoot.addEventListener('pointerdown', onPointerDown, true);
    eventRoot.addEventListener('pointerup', onPointerEnd, true);
    eventRoot.addEventListener('pointercancel', onPointerEnd, true);
  }

  const dispose = () => {
    if (eventRoot && eventRoot.removeEventListener) {
      eventRoot.removeEventListener('pointerdown', onPointerDown, true);
      eventRoot.removeEventListener('pointerup', onPointerEnd, true);
      eventRoot.removeEventListener('pointercancel', onPointerEnd, true);
    }
    installed.delete(app);
  };
  installed.set(app, { history, dispose });
  return history;
}
