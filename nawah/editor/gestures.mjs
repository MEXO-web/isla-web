// The scene's touch model, and the only place that decides what a finger does.
//
// On a phone there is no right-click and no room for a toolbar next to every
// gesture, so the rules have to be unambiguous and the same every time:
//
//   one finger on a piece   moves that piece along the ground, nothing else
//   one finger on nothing   pans the camera, nothing moves
//   two fingers             pan and zoom the camera, whatever is selected
//   a tap that never moved  selects what is under it, or clears on empty ground
//
// The piece is picked on pointerdown, not on the first move. That is what stops
// "I dragged it and nothing happened": the first move used to be spent
// selecting, and a drag that ends before the second move moved nothing.

const TAP_SLOP = 6;          // px of travel still counted as a tap
const DRAG_SLOP = 3;         // px before a finger counts as dragging

export function attachSceneGestures(app) {
  const canvas = app.canvas;
  if (!canvas) return null;
  canvas.style.touchAction = 'none';

  const bridge = () => app.bridge;
  const rect = () => canvas.getBoundingClientRect();

  // Canvas pixels to the engine's normalised device coordinates. The engine
  // picks against the drawing buffer, so this uses its size, not the CSS box.
  const ndc = (clientX, clientY) => {
    const box = rect();
    const w = box.width || 1;
    const h = box.height || 1;
    return { x: ((clientX - box.left) / w) * 2 - 1, y: 1 - ((clientY - box.top) / h) * 2 };
  };

  let fingers = new Map();     // pointerId -> {x, y}
  let mode = null;             // 'piece' | 'camera' | 'pinch' | null
  let start = null;            // first finger's down point
  let grab = null;             // {dx, dy} finger-to-piece offset in canvas px
  let moved = false;
  let pinch = null;            // {distance, cx, cy}
  let walkStop = 0;

  const clearWalk = () => { if (walkStop) { clearTimeout(walkStop); walkStop = 0; } };
  const stopWalk = () => {
    clearWalk();
    walkStop = setTimeout(() => { bridge().inputMove(0, 0, 0, 0); walkStop = 0; }, 120);
  };

  const beginPieceDrag = (event) => {
    const b = bridge();
    const p = ndc(event.clientX, event.clientY);
    const hit = b.pickAt(p.x, p.y);          // selects what is under the finger
    if (!hit) return false;
    const box = rect();
    const screen = b.selectedScreen ? b.selectedScreen() : null;
    if (screen && screen.visible) {
      // The engine reports the piece's centre in normalised device coordinates
      // (-1..1 with y up), the same numbers shell.html's own selection marker
      // converts. The pointer is in CSS pixels, so go NDC -> canvas pixels ->
      // CSS, and keep the difference as the grab offset.
      const ratio = canvas.width / (box.width || 1);
      const px = (screen.x * 0.5 + 0.5) * canvas.width;
      const py = (0.5 - screen.y * 0.5) * canvas.height;
      grab = { dx: px / ratio - (event.clientX - box.left), dy: py / ratio - (event.clientY - box.top) };
    } else {
      grab = { dx: 0, dy: 0 };
    }
    return true;
  };

  const onDown = (event) => {
    if (event.pointerType === 'mouse' && event.button !== 0) return;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (fingers.size === 1) {
      start = { x: event.clientX, y: event.clientY };
      moved = false;
      // A piece under the finger takes the drag; empty ground pans the camera.
      mode = beginPieceDrag(event) ? 'piece' : 'camera';
      if (mode === 'camera') {
        // Picking with nothing under the finger has already cleared the
        // selection in the engine; the app is told so the panels agree.
        if (app.selectionSet) app.selectionSet.clear();
        app.selectionIndex = -1;
        if (app.refresh) app.refresh();
      } else if (app.refresh) {
        app.refresh();
      }
    } else if (fingers.size === 2) {
      // Two fingers always mean the camera. A drag that had started on a piece
      // stops where it is; nothing is left half-held.
      mode = 'pinch';
      const [a, b] = [...fingers.values()];
      pinch = { distance: Math.hypot(a.x - b.x, a.y - b.y), cx: (a.x + b.x) / 2, cy: (a.y + b.y) / 2 };
    }
    if (canvas.setPointerCapture) { try { canvas.setPointerCapture(event.pointerId); } catch (error) { /* not fatal */ } }
    event.preventDefault();
  };

  const onMove = (event) => {
    const prev = fingers.get(event.pointerId);
    if (!prev) return;
    fingers.set(event.pointerId, { x: event.clientX, y: event.clientY });
    if (start && Math.hypot(event.clientX - start.x, event.clientY - start.y) > DRAG_SLOP) moved = true;

    if (mode === 'pinch' && fingers.size >= 2) {
      const [a, b] = [...fingers.values()];
      const distance = Math.hypot(a.x - b.x, a.y - b.y);
      const cx = (a.x + b.x) / 2;
      const cy = (a.y + b.y) / 2;
      if (pinch) {
        const b0 = bridge();
        b0.inputLook((cx - pinch.cx) * 0.9, (cy - pinch.cy) * 0.9);
        // A pinch is a zoom: the camera walks a step for the change in span and
        // then stops, so the scene does not keep sliding after the fingers lift.
        const span = distance - pinch.distance;
        if (Math.abs(span) > 1) { b0.inputMove(Math.max(-1, Math.min(1, span * 0.02)), 0, 0, 0); stopWalk(); }
      }
      pinch = { distance, cx, cy };
      event.preventDefault();
      return;
    }

    if (mode === 'piece' && moved) {
      const p = ndc(event.clientX + (grab ? grab.dx : 0), event.clientY + (grab ? grab.dy : 0));
      bridge().dragTo(p.x, p.y);
      if (app.refresh) app.refresh();
      event.preventDefault();
      return;
    }

    if (mode === 'camera' && moved) {
      bridge().inputLook(event.clientX - prev.x, event.clientY - prev.y);
      event.preventDefault();
    }
  };

  const onUp = (event) => {
    const wasSingle = fingers.size === 1;
    fingers.delete(event.pointerId);
    if (fingers.size === 0) {
      if (mode === 'piece' && !moved) {
        // A tap on a piece keeps it selected; picking already did that.
        if (app.refresh) app.refresh();
      } else if (mode === 'camera' && !moved) {
        bridge().deselect();
        if (app.selectionSet) app.selectionSet.clear();
        app.selectionIndex = -1;
        if (app.refresh) app.refresh();
      }
      mode = null; start = null; grab = null; moved = false; pinch = null;
      clearWalk();
    } else if (fingers.size === 1) {
      // A finger lifted from a pinch leaves one finger looking, not dragging.
      const only = [...fingers.values()][0];
      mode = 'camera';
      start = { x: only.x, y: only.y };
      moved = false;
      pinch = null;
    }
    if (wasSingle && canvas.releasePointerCapture) { try { canvas.releasePointerCapture(event.pointerId); } catch (error) { /* gone already */ } }
  };

  canvas.addEventListener('pointerdown', onDown, { passive: false });
  canvas.addEventListener('pointermove', onMove, { passive: false });
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', onUp);

  // The page's own walker listeners were written for the first-person hub. With
  // the editor owning the scene they must not also look and walk, or one finger
  // pans twice as fast and a two-finger drag walks the camera away.
  window.__nawahEditorOwnsGestures = true;

  return { detach() {
    canvas.removeEventListener('pointerdown', onDown);
    canvas.removeEventListener('pointermove', onMove);
    canvas.removeEventListener('pointerup', onUp);
    canvas.removeEventListener('pointercancel', onUp);
    window.__nawahEditorOwnsGestures = false;
  } };
}
