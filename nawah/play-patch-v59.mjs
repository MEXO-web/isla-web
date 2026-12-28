/* Loaded from the audio.mjs shim. Everything here is additive: it waits for the
 * engine's Module, then wires what play.js leaves as stubs. Nothing in this file
 * is allowed to throw: every engine call is isolated, and any failure is recorded
 * in window.__nawahPatchInfo.errors instead of killing the module. */
window.__nawahPatchInfo = window.__nawahPatchInfo || { state: 'loaded', at: Date.now(), errors: [] };

function info() { return window.__nawahPatchInfo; }

/* GitHub Pages serves every file with max-age=600, so a scene Lua that changed five
   minutes ago can still be the old one in the browser. The engine asks for the .nawah
   and the .lua by name, and those names never change, so the cache entry survives.
   Every request for a .lua or .nawah now carries a version query: the ?v= on the page
   URL when the link sets one, otherwise this build tag, which is bumped with each
   upload. A changed file is therefore always a different URL. GLB requests are left
   alone because the atlas modules serve those from base64 by path. */
const NAWAH_BUILD = 'v59p';
const NAWAH_VERSION = (function () {
  try {
    const fromLink = new URLSearchParams(location.search).get('v');
    return fromLink || NAWAH_BUILD;
  } catch (e) { return NAWAH_BUILD; }
})();
function versionedUrl(u) {
  try {
    if (typeof u !== 'string' || !/\.(lua|nawah)(\?|$)/i.test(u)) return u;
    const v = encodeURIComponent(NAWAH_VERSION);
    if (/[?&]v=/.test(u)) return u.replace(/([?&])v=[^&]*/, '$1v=' + v);
    return u + (u.indexOf('?') === -1 ? '?' : '&') + 'v=' + v;
  } catch (e) { return u; }
}
info().build = NAWAH_BUILD;
info().version = NAWAH_VERSION;
(function installVersionedFetch() {
  try {
    if (window.__nawahVersionedFetch) return;
    window.__nawahVersionedFetch = true;
    const nativeFetch = window.fetch ? window.fetch.bind(window) : null;
    if (nativeFetch) {
      window.fetch = function (input, init) {
        try {
          if (typeof input === 'string') return nativeFetch(versionedUrl(input), init);
          if (input && typeof input.url === 'string') return nativeFetch(new Request(versionedUrl(input.url), input), init);
        } catch (e) { /* fall through to the untouched call */ }
        return nativeFetch(input, init);
      };
    }
    const nativeOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (method, url) {
      const args = Array.prototype.slice.call(arguments);
      args[1] = versionedUrl(url);
      return nativeOpen.apply(this, args);
    };
  } catch (e) { info().errors.push('versioned fetch: ' + String((e && e.message) || e)); }
})();
function safe(label, fn, fallback) {
  try { return fn(); } catch (e) {
    try { info().errors.push(label + ': ' + String((e && e.message) || e)); } catch (_) { /* never throw from here */ }
    return fallback;
  }
}

import('./console-hook.js?v60').catch((e) => console.error('nawah: console hook failed', e));
import('./audio-v2.mjs').catch((e) => console.error('nawah: audio failed', e));

/* The touch pad is drawn at desktop size and covers about a quarter of the frame,
 * which is too much on a phone. touch/controls.js is not this file's to edit, so the
 * sizing is applied from here: one stylesheet, scaling each control around its own
 * centre (positions stay, sizes shrink), fading them when idle, and hiding the whole
 * pad while the editor owns the screen. */
function installTouchStyle() {
  if (!document.getElementById('nawah-touch-size')) {
    const st = document.createElement('style');
    st.id = 'nawah-touch-size';
    st.textContent = [
      '#nawah-touch{opacity:.82}',
      '#nawah-touch>*{transform:scale(.55)!important;transform-origin:center center!important}',
      '#nawah-touch .nt-mode{opacity:.85}',
      '#nawah-touch .nt-rotate{display:none!important}',
    ].join('\n');
    (document.head || document.documentElement).appendChild(st);
  }
  const host = document.getElementById('nawah-touch');
  if (host) {
    const hide = !!window.__nawahEditorMode;
    if (host.style.display === 'none' !== hide) host.style.display = hide ? 'none' : '';
  }
}
/* ?play=1: the editor opens by itself on load, so this flag turns it off and makes
   sure the touch pad is mounted and visible for a player. */
if (/[?&]play=1(&|$)/.test(location.search)) {
  safe('play mode', () => { window.__nawahEditorMode = false; });
  /* The editor is its own app: __nawahEditorMode is only a flag, the chrome is drawn
     by editor/*. Its own play control is the supported way in - startPlay() pauses
     editing and runs the simulation. Without it the page stays a toolbar. */
  const goPlay = () => safe('editor play', () => {
    const ed = window.nawahEditor;
    if (!ed) return;
    if (ed.playing) return;
    if (typeof ed.togglePlay === 'function') ed.togglePlay();
    else if (typeof ed.startPlay === 'function') ed.startPlay();
  });
  const mountPad = () => safe('mount pad', () => {
    if (window.__nawahTouch && window.__nawahTouch.mount) { window.__nawahTouch.mount(); if (window.__nawahTouch.show) window.__nawahTouch.show(); }
  });
  goPlay();
  mountPad();
  [400, 900, 1800, 3000].forEach((ms) => setTimeout(() => { goPlay(); mountPad(); }, ms));
}

safe('touch style', installTouchStyle);
setInterval(() => safe('touch style', installTouchStyle), 1500);

const GROUND_Y = 3.39;  // the street's ground height, measured

function findCarNode(M) {
  return safe('car scan', () => {
    const n = M._NawahNodeCount ? M._NawahNodeCount() : 0;
    for (let i = 0; i < n; i++) {
      const p = M._NawahNodeName ? M._NawahNodeName(i) : 0;
      const nm = p && M.UTF8ToString ? M.UTF8ToString(p) : '';
      if (nm && /car-|240z|carrera|datsun|porsche|nissan|taxi|suv|normalcar|sportscar/i.test(nm)) {
        return { index: i, name: nm };
      }
    }
    return null;
  }, null);
}

/* The visible man is a scene node. The engine has no getter for a node's
 * position, but NawahSetNodePosition(namePtr, x, y, z) takes the node's NAME
 * (a pointer, not an index - passing an index logs "no node named ''") and
 * returns 1 when it lands. So the actor is pinned onto the walker. */
function findPlayerNodeName(M) {
  if (window.__nawahPlayerNode) return window.__nawahPlayerNode;
  return safe('player node scan', () => {
    const n = M._NawahNodeCount ? M._NawahNodeCount() : 0;
    for (let i = 0; i < n; i++) {
      const p = M._NawahNodeName(i);
      const nm = p && M.UTF8ToString ? M.UTF8ToString(p) : '';
      if (nm && /man\.glb/i.test(nm)) return nm;
    }
    return null;
  }, null);
}

function patch(M) {
  if (M.__nawahPatch) return;
  M.__nawahPatch = true;

  /* Canvas resolution is the real performance lever: the engine measured 2.3 -> 8.8 fps
     on the same scene with a 512 canvas and a 50 m shadow range, while the AO rebuild
     count changed nothing. The export table types the fourth argument as i32, so a tier
     number is passed, not a string; the tier that comes back is recorded. */
  const qualityTier = safe('set quality', () => {
    if (typeof M._NawahSetQuality !== 'function') return null;
    /* The scene's road model alone carries 105 MB of textures, so the texture cap matters
       more than the canvas on a phone. A ?q=a,b,c,d URL parameter overrides the four
       arguments so the same published build can be A/B tested without another upload. */
    let args = [2048, 512, 200, 2];
    let tierName = 'low';
    const q = new URLSearchParams(location.search).get('q');
    if (q) {
      const parts = q.split(',').map((v) => Number(v));
      if (parts.length === 4 && parts.every((v) => Number.isFinite(v))) { args = parts; tierName = null; }
    }
    info().qualityArgs = args;
    /* The four arguments are numbers, not switches: 2048 is the shadow range, 512 the
       texture cap in pixels, 50 the canvas ratio. Passing 1 for the texture cap (which
       earlier builds did) renders every texture as a single pixel - that is what wiped
       the scene. The tier name is tried as a string first and falls back to a number. */
    let mode = 'numbers';
    if (tierName) {
      try {
        M.ccall('NawahSetQuality', null, ['number', 'number', 'number', 'string'], [args[0], args[1], args[2], tierName]);
        mode = 'string:' + tierName;
      } catch (e) {
        try { M._NawahSetQuality(args[0], args[1], args[2], args[3]); } catch (e2) { info().errors.push('quality: ' + String((e2 && e2.message) || e2)); }
      }
    } else {
      try { M._NawahSetQuality(args[0], args[1], args[2], args[3]); } catch (e2) { info().errors.push('quality: ' + String((e2 && e2.message) || e2)); }
    }
    info().qualityMode = mode;
    info().qualityFlag = args[3];
    const tier = typeof M._NawahQualityTier === 'function' ? M._NawahQualityTier() : null;
    return tier;
  }, null);
  console.log('nawah: quality tier =', qualityTier, 'args =', JSON.stringify(info().qualityArgs));

  let car = findCarNode(M);
  const playerNode = findPlayerNodeName(M);
  const start = window.__nawahCarStart || { x: 0, y: GROUND_Y, z: -97 };

  info().state = 'patched';
  info().car = car;
  info().walkerOwnedByScene = true;
  info().qualityTier = qualityTier;
  info().playerNode = playerNode;
  info().carStart = start;
  info().patchedAt = Date.now();

  console.log('nawah: patch installed, car node =', car ? car.index + ' ' + car.name : 'not found',
    '| player node =', playerNode || 'not found');

  /* Pin the visible man onto the walker. There is no allocator on Module, so the
     name lives in scratch space at the end of the wasm heap and the pointer is
     recomputed whenever the heap grows. The move is the expensive part, so it
     runs every third frame. */
  let namePtr = 0;
  let nodeName = playerNode;
  let lookups = 0;
  let playerTries = 0;
  const writeName = () => safe('write node name', () => {
    if (!nodeName && lookups < 600 && M._NawahNodeCount) {
      lookups++;
      const found = findPlayerNodeName(M);
      if (found) { nodeName = found; info().playerNode = found; console.log('nawah: player node =', found); safe('solid node', solidPlayerNode); }
    }
    if (!nodeName || typeof M.stringToUTF8 !== 'function' || !M.HEAPU8) return 0;
    const want = M.HEAPU8.length - 512;
    if (want !== namePtr) {
      namePtr = want;
      M.stringToUTF8(nodeName, namePtr, 200);
    }
    return namePtr;
  }, 0);

  /* A slow phone can still be loading man.glb when this patch installs, so the node is
     looked up on a timer as well: one attempt every 250 ms for 60 s, and the same timer
     retries the car node. info().playerTries says how many attempts it took. */

  /* Contact shadows. The engine draws none: the man and the cars stand on the asphalt
     with nothing anchoring them. Two unlit quads are registered as models by
     actor-blob-b64.mjs (2.4 m for a person, 4.2 m for a vehicle); the patch places one
     of each 3 cm above the ground and moves them with their actor every frame.
     One draw per blob - the engine does not merge placements. */
  const blobs = {
    player: { path: 'scenes/packed/models/actor-blob.glb', name: null, placed: false, slot: 1 },
    car: { path: 'scenes/packed/models/actor-blob-car.glb', name: null, placed: false, slot: 2 }
  };
  const namePtrs = [];
  const ptrFor = (text) => {
    const heap = M.HEAPU8.length;
    for (const rec of namePtrs) if (rec.text === text && rec.heap === heap) return rec.ptr;
    const slot = namePtrs.length % 8;
    const ptr = heap - 2048 - slot * 256;
    if (typeof M.stringToUTF8 !== 'function') return 0;
    M.stringToUTF8(text, ptr, 200);
    namePtrs.push({ text, heap, ptr });
    if (namePtrs.length > 8) namePtrs.shift();
    return ptr;
  };
  /* Place once, then look the node up by name every frame until the model has landed.
     Placing again would stack duplicate blobs, so the placed flag is set before the
     name is known. */
  const ensureBlob = (b) => {
    if (!b.placed) {
      b.placed = true;
      /* Module.ccall converts the path string into wasm memory for the duration of the
         call. Handing the raw export a pointer into scratch space is what silently
         placed nothing: the engine reads that buffer after the call returns. */
      /* NawahPlaceInFrontId is the export the engine's own placement helper uses, and
         it is the only one that produced a node that both renders and can be moved by
         name afterwards. NawahPlaceAtHeight returns 1 and creates a node that never
         appears and never follows, so it is not used here. The position it picks does
         not matter: the frame loop sets it under the actor every frame. */
      b.rc = safe('place blob ' + b.path, () => {
        if (typeof M.ccall === 'function') {
          return M.ccall('NawahPlaceInFrontId', 'number', ['string', 'number'],
            [b.path, b.slot]);
        }
        if (typeof M._NawahPlaceInFrontId === 'function') {
          return M._NawahPlaceInFrontId(ptrFor(b.path), b.slot);
        }
        return 0;
      }, 0);
    }
    if (!b.name && typeof M._NawahNodeName === 'function' && M._NawahNodeCount) {
      const n = M._NawahNodeCount();
      for (let i = n - 1; i >= 0; i--) {
        const q = M._NawahNodeName(i);
        const s = q && M.UTF8ToString ? M.UTF8ToString(q) : '';
        if (s && s.indexOf(b.path) === 0) { b.name = s; break; }
      }
      if (b.name) {
        info().blobs = { player: blobs.player.name, car: blobs.car.name };
        console.log('nawah: contact blob ready', b.name);
      }
    }
  };
  /* Debug switch for measurement: with the blobs parked far below the ground the frame
     shows the scene exactly as it was before this feature, so one session can produce
     a matched pair seconds apart instead of two frames an hour apart. */
  /* Default parked: a shadow is only allowed on the page once its edge is measured
     soft. Until then the quads sit at y=-60 and cost a draw but show nothing. */
  let blobsOn = false;
  M._NawahPatchBlobs = function (on) {
    blobsOn = on === undefined ? !blobsOn : !!on;
    info().blobsOn = blobsOn;
    return blobsOn ? 1 : 0;
  };

  const moveBlob = (b, x, z, on) => {
    if (!b.name) return 0;
    const y = on ? 0.03 : -60;
    /* Same rule as the placement: a string handed to a raw export outlives the scratch
       buffer it points at, so every string argument goes through ccall. */
    return safe('move blob', () => {
      if (typeof M.ccall === 'function') {
        return M.ccall('NawahSetNodePosition', 'number',
          ['string', 'number', 'number', 'number'], [b.name, x, y, z]);
      }
      if (typeof M._NawahSetNodePosition === 'function') {
        const p = ptrFor(b.name);
        return p ? M._NawahSetNodePosition(p, x, y, z) : 0;
      }
      return 0;
    }, 0);
  };

  const findTimer = setInterval(() => {
    if (playerTries >= 240) {
      clearInterval(findTimer);
      console.warn('nawah: player node never appeared');
      info().nodeNames0to9 = safe('node names', () => {
        const n = M._NawahNodeCount ? M._NawahNodeCount() : 0;
        const out = [];
        for (let i = 0; i < 10 && i < n; i++) {
          const p = M._NawahNodeName(i);
          out.push(p && M.UTF8ToString ? M.UTF8ToString(p) : null);
        }
        return out;
      }, []);
      return;
    }
    if (nodeName && car) { clearInterval(findTimer); return; }
    playerTries++;
    info().playerTries = playerTries;
    info().playerNodeTries = playerTries;
    if (!nodeName) {
      const found = safe('find player', () => findPlayerNodeName(M), null);
      if (found) {
        nodeName = found;
        info().playerNode = found;
        console.log('nawah: player node found on try', playerTries, found);
        safe('solid node', solidPlayerNode);
      }
    }
    if (!car) {
      const c = safe('find car', () => findCarNode(M), null);
      if (c) { car = c; info().car = c; console.log('nawah: car node found on try', playerTries, c.index, c.name); }
    }
  }, 250);

  /* NawahNodeMode on the man node returns an empty string before anything touches it,
     so the node is already opaque. The patch therefore sets it to solid once and never
     ghosts it: ghost made the body see-through, which is what the phone was showing.
     NawahSetNodeMode takes two string pointers; Module has no allocator, so both strings
     live in scratch space at the end of the heap. Pedestrians and cars are untouched. */
  function solidPlayerNode() {
    if (!nodeName || window.__nawahSolid) return;
    safe('solid node', () => {
      if (typeof M._NawahSetNodeMode !== 'function' || typeof M.stringToUTF8 !== 'function' || !M.HEAPU8) return;
      const end = M.HEAPU8.length;
      const namePtr2 = end - 1024;
      const modePtr = end - 512;
      M.stringToUTF8(nodeName, namePtr2, 200);
      let was = null;
      try { if (typeof M._NawahNodeMode === 'function') { const q = M._NawahNodeMode(namePtr2); if (q) was = M.UTF8ToString(q); } } catch (e) { /* optional */ }
      M.stringToUTF8('solid', modePtr, 32);
      const ok = M._NawahSetNodeMode(namePtr2, modePtr);
      window.__nawahSolid = ok === 1;
      info().nodeMode = { was, set: ok, mode: 'solid' };
      console.log('nawah: node mode solid =', ok, 'was =', was);
    });
  }

  safe('solid node', solidPlayerNode);
  let frame = 0;
  /* The patch owns the man: no walker pin, the walker stays parked. The node is moved
     here with a real speed (metres per second) times dt, and the camera sits on the same
     numbers, so the man cannot leave the frame. Start point is the walker's, read once. */
  let px = safe('start x', () => M._NawahWalkerX(), 0);
  let py = safe('start y', () => M._NawahWalkerY(), 0);
  let pz = safe('start z', () => M._NawahWalkerZ(), 0);
  /* The walker is not spawned when this patch installs, so the first read comes back as
     (0,0,0). Until it reports a real position, the start point is re-read every frame;
     the first input then moves from the walker's actual spot instead of the origin. */
  let startLocked = !(px === 0 && py === 0 && pz === 0);
  let lastFwd = 0, lastRight = 0, lastSprint = 0, lastT = 0;
  const WALK = 1.4, RUN = 5.0;
  info().startPoint = { x: px, y: py, z: pz };
  const readCam = () => safe('read camera', () => {
    if (typeof M._NawahCameraPosition !== 'function') return null;
    const p = M._NawahCameraPosition();
    if (!p || !M.HEAPF64) return null;
    const i = p >> 3;
    return [M.HEAPF64[i], M.HEAPF64[i + 1], M.HEAPF64[i + 2]];
  }, null);
  /* Riding lives here because the engine has none: play.js's EnterVehicle sets S.inCar and
     nothing reads it, and its VehicleDrive is `return 1`. The patch keeps its own drive
     function installed after play.js has had its say, moves the car node by name, and puts
     the man inside the car so he stops standing in the road. */
  let driving = false;
  let externalDrive = false;   /* the game layer owns the car; the patch only owns the camera */
  let baseEnter = null, baseExit = null;
  const sync = () => {
    requestAnimationFrame(sync);
    frame++;
    const now = performance.now();
    const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0;
    lastT = now;
    const ptr = writeName();
    if (!ptr || typeof M._NawahSetNodePosition !== 'function') return;

    /* The scene has nodes now: make sure both contact blobs exist. */
    if (nodeName) { ensureBlob(blobs.player); ensureBlob(blobs.car); }
    if (!startLocked) {
      const sx = safe('start x', () => M._NawahWalkerX(), 0);
      const sy = safe('start y', () => M._NawahWalkerY(), 0);
      const sz = safe('start z', () => M._NawahWalkerZ(), 0);
      /* Wait for the walker to be on the ground, not merely spawned: the first non-zero
         read came back as y = 1.00 while the grounded height is 0.02, which put the man a
         metre in the air. NawahWalkerGrounded() gates the lock. */
      const grounded = safe('grounded', () => (typeof M._NawahWalkerGrounded === 'function' ? M._NawahWalkerGrounded() : 1), 1);
      if ((sx || sy || sz) && grounded === 1) {
        px = sx; py = sy; pz = sz;
        startLocked = true;
        info().startPoint = { x: px, y: py, z: pz };
        info().startLockedAt = frame;
        console.log('nawah: start point locked at frame', frame, px, py, pz);
      }
    }
    const speed = lastSprint ? RUN : WALK;
    if (driving && !externalDrive && typeof M._NawahVehicleDrive === 'function') {
      safe('drive car', () => M._NawahVehicleDrive(lastRight, lastFwd, 0, 0));
      safe('ride man', () => M._NawahSetNodePosition(ptr, cx, cy - 0.84, cz));
      px = cx; py = cy; pz = cz;
    } else {
      px += lastRight * speed * dt;
      pz += lastFwd * speed * dt;
      safe('drive node', () => M._NawahSetNodePosition(ptr, px, py, pz));
    }
    /* Follow the actors: the person while walking, the vehicle while riding. The other
       blob is parked far below the ground so it costs a draw but shows nothing. */
    if (!blobsOn) {
      moveBlob(blobs.player, px, pz, false);
      moveBlob(blobs.car, cx, cz, false);
    } else if (blobs.player.name || blobs.car.name) {
      if (driving) {
        moveBlob(blobs.player, px, pz, false);
        moveBlob(blobs.car, cx, cz, true);
      } else {
        moveBlob(blobs.player, px, pz, true);
        moveBlob(blobs.car, cx, cz, false);
      }
    }
    const want = [px, py + 3.0, pz - 6.0];
    safe('set camera', () => {
      if (typeof M._NawahSetCameraPosition === 'function') M._NawahSetCameraPosition(want[0], want[1], want[2]);
      if (typeof M._NawahSetCameraTarget === 'function') M._NawahSetCameraTarget(px, py + 1.6, pz + 8.0);
    });
    if (frame % 5 === 0) {
      const got = readCam();
      info().player = { x: px, y: py, z: pz };
      info().cameraWant = want;
      info().cameraGot = got;
      info().cameraDelta = got ? Math.round(Math.hypot(got[0] - want[0], got[1] - want[1], got[2] - want[2]) * 100) / 100 : null;
      info().input = { fwd: lastFwd, right: lastRight, sprint: lastSprint };
      info().speed = speed;
      info().frames = frame;
      info().framesDrawn = safe('frames drawn', () => (typeof M._NawahFramesDrawn === 'function' ? M._NawahFramesDrawn() : null), null);
      info().shadowBytes = safe('shadow bytes', () => (typeof M._NawahShadowBytes === 'function' ? M._NawahShadowBytes() : null), null);
      info().textureBytes = safe('texture bytes', () => (typeof M._NawahTextureBytes === 'function' ? M._NawahTextureBytes() : null), null);
    }
  };
  requestAnimationFrame(sync);

  /* Punch and jump ride NawahInputMove's third argument (input.up), the one channel
     touch/controls.js never uses. controls.js calls NawahInputMove every frame with
     the stick state, so a one-off call from here would be overwritten on the very
     next frame. Wrap the function instead: every call - including the per-frame ones
     with up = 0 - leaves with upVal while a punch or jump is held. controls.js looks
     the function up on Module at call time, so replacing the property is enough. */
  const origMove = typeof M._NawahInputMove === 'function' ? M._NawahInputMove.bind(M) : null;
  let upVal = 0, upTimer = null;
  const myMove = function (fwd, right, up, sprint) {
    lastFwd = typeof fwd === 'number' ? fwd : 0;
    lastRight = typeof right === 'number' ? right : 0;
    lastSprint = sprint ? 1 : 0;
    return origMove(fwd, right, upVal || up || 0, sprint);
  };
  if (origMove) M._NawahInputMove = myMove;
  /* play.js owns a real jump (it arms its own S.jump timer), so call it as well as
     sending up - whichever path the scene reads, the jump happens. Fire is a stub in
     play.js that just returns 1, so the up bridge is the only live path for punching. */
  const origJump = typeof M._NawahJump === 'function' ? M._NawahJump.bind(M) : null;
  const origFire = typeof M._NawahFire === 'function' ? M._NawahFire.bind(M) : null;
  M._NawahJump = function () {
    const rc = safe('jump original', () => (origJump ? origJump() : null), null);
    upVal = 0.75;
    clearTimeout(upTimer);
    upTimer = setTimeout(() => { upVal = 0; }, 220);
    info().lastJump = rc;
    return 1;
  };
  M._NawahFire = function () {
    safe('fire original', () => (origFire ? origFire() : null));
    upVal = 1.0;
    clearTimeout(upTimer);
    upTimer = setTimeout(() => { upVal = 0; }, 220);
    return 1;
  };

  /* play.js's VehicleDrive is a stub that returns 1, and the touch pad calls it as
     NawahVehicleDrive(steer, throttle, brake, handbrake). The engine has no vehicle
     drive, so the car is moved as a node. NawahSetNodePosition wants a name pointer, not
     an index - passing the index silently did nothing - so the name lives in scratch space
     at the end of the heap. Set window.__nawahCarStart = {x,y,z} to place it. */
  let cx = start.x, cy = start.y, cz = start.z, yaw = 0, speed = 0, carCalls = 0;
  let carPtr = 0;
  const carNamePtr = () => {
    if (!car || typeof M.stringToUTF8 !== 'function' || !M.HEAPU8) return 0;
    const want = M.HEAPU8.length - 2048;
    if (want !== carPtr) {
      carPtr = want;
      M.stringToUTF8(car.name, carPtr, 200);
    }
    return carPtr;
  };
  M._NawahVehicleDrive = function (steer, throttle, brake, handbrake) {
    if (!car) return 0;
    const t = (window.__nawahTouch && window.__nawahTouch.state) || {};
    if (typeof steer !== 'number') steer = t.steer || 0;
    if (typeof throttle !== 'number') throttle = t.throttle || 0;
    if (typeof brake !== 'number') brake = t.brake || 0;
    if (typeof handbrake !== 'number') handbrake = t.handbrake || 0;
    const h = 1 / 60;
    const accel = throttle > 0.12 ? 9 * throttle : brake > 0.12 ? -13 * brake : 0;
    speed = Math.max(-7, Math.min(24, speed + accel * h));
    speed = Math.max(-7, Math.min(24, speed * Math.max(0, 1 - (handbrake > 0.1 ? 9 : 1.7) * h)));
    yaw += steer * 1.7 * h;
    cx += Math.cos(yaw) * speed * h;
    cz += Math.sin(yaw) * speed * h;
    carCalls++;
    safe('car move', () => {
      const ptr2 = carNamePtr();
      if (ptr2 && M._NawahSetNodePosition) M._NawahSetNodePosition(ptr2, cx, cy, cz);
      if (ptr2 && M._NawahSetNodeRotation) M._NawahSetNodeRotation(ptr2, yaw);
    });
    info().vehicle = { x: Math.round(cx * 100) / 100, y: Math.round(cy * 100) / 100, z: Math.round(cz * 100) / 100,
      speed: Math.round(speed * 100) / 100, yaw: Math.round(yaw * 100) / 100, calls: carCalls, ptr: carPtr };
    return 1;
  };

  /* play.js defines EnterVehicle, ExitVehicle and VehicleDrive after this patch runs, so a
     one-time replacement would be overwritten - that is exactly what happened before.
     Re-assert every 300 ms: if the engine's own version is back, ours goes on top again. */
  const myDrive = M._NawahVehicleDrive;
  const myEnter = function () {
    /* A second call while already driving used to add the seat offset again and put the
       man on the roof. Enter is a no-op once he is in: return the code the first call
       returned, leave the pose alone, and count it so the repeat is visible. */
    if (driving) {
      const seen = (info().enterRepeat || 0) + 1;
      info().enterRepeat = seen;
      return info().enterReturn === undefined ? 1 : info().enterReturn;
    }
    /* play.js only installs NawahEnterVehicle when __nawahSawGeometry is set, so on any
       other scene the original does not exist at all. Enter has to work regardless. */
    const rc = safe('enter original', () => (typeof baseEnter === 'function' ? baseEnter() : 1), 1);
    driving = true;
    cx = px; cy = py; cz = pz + 2.0; speed = 0; yaw = 0;
    info().riding = true;
    info().enterReturn = rc;
    return rc;
  };
  const myExit = function () {
    /* Same guard on the way out: exiting when not driving must not move him again. */
    if (!driving) {
      const seen = (info().exitRepeat || 0) + 1;
      info().exitRepeat = seen;
      return info().exitReturn === undefined ? 1 : info().exitReturn;
    }
    const rc = safe('exit original', () => (typeof baseExit === 'function' ? baseExit() : 1), 1);
    driving = false;
    px = cx - 2.0; py = cy; pz = cz;
    info().riding = false;
    info().exitReturn = rc;
    return rc;
  };
  /* Game-layer handoff. The slice calls CameraAt(x,y,z) every frame with the
     vehicle's or the walker's position, and Driving(1) while the engine's own
     vehicle is the thing moving, so the patch stops moving a car it does not own.
     Additive: the touch pad's fake driving keeps working when Driving is not set. */
  M._NawahPatchCameraAt = function (x, y, z) {
    if (typeof x === 'number' && typeof y === 'number' && typeof z === 'number') {
      px = x; py = y; pz = z;
      info().cameraAt = { x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, z: Math.round(z * 100) / 100 };
      return 1;
    }
    return 0;
  };
  /* Put the player somewhere without driving him there at walking speed.
     The game layer needs this to start a mission row on a mark. */
  M._NawahPatchSetPlayer = function (x, z) {
    if (typeof x !== 'number' || typeof z !== 'number') return 0;
    px = x; pz = z;
    if (typeof py !== 'number') py = GROUND_Y;
    /* ptr is local to sync(); resolve the name pointer here the same way the frame
       loop does, so a reset that recomputed it cannot leave this call undefined. */
    const setPtr = safe('set player node ptr', () => writeName(), 0);
    if (setPtr && typeof M._NawahSetNodePosition === 'function') {
      safe('set player node', () => M._NawahSetNodePosition(setPtr, px, py, pz));
    }
    info().playerAt = { x: Math.round(px * 100) / 100, y: Math.round(py * 100) / 100, z: Math.round(pz * 100) / 100 };
    return 1;
  };
  M.setPlayer = M._NawahPatchSetPlayer;

  M._NawahPatchDriving = function (on) {
    externalDrive = !!on;
    driving = !!on;
    info().externalDrive = externalDrive;
    return externalDrive ? 1 : 0;
  };

  const assertHooks = () => {
    /* play.js overwrites NawahInputMove when it installs, and a wrapper that is only
       set once is gone from that moment on - which is why the player took no input on
       any scene where play.js ran. Same re-assert as the vehicle hooks. */
    if (origMove && M._NawahInputMove !== myMove) M._NawahInputMove = myMove;
    if (M._NawahVehicleDrive !== myDrive && (typeof M._NawahVehicleDrive === 'function' || M._NawahVehicleDrive === undefined)) M._NawahVehicleDrive = myDrive;
    if (M._NawahEnterVehicle !== myEnter) {
      if (typeof M._NawahEnterVehicle === 'function') { if (!baseEnter) baseEnter = M._NawahEnterVehicle; }
      M._NawahEnterVehicle = myEnter;
    }
    if (M._NawahExitVehicle !== myExit) {
      if (typeof M._NawahExitVehicle === 'function') { if (!baseExit) baseExit = M._NawahExitVehicle; }
      M._NawahExitVehicle = myExit;
    }
  };
  assertHooks();
  setInterval(() => safe('assert hooks', assertHooks), 300);
}

/* The walker is driven by touch/controls.js itself (NawahInputMove from the stick,
   NawahWalkerDrive from the ped pad). Driving it here too fought that. */
let tries = 0;
const iv = setInterval(() => {
  tries++;
  const M = window.Module;
  if (info().state !== 'patched') {
    info().state = M ? 'polling' : 'no-module';
    info().tries = tries;
    info().hasPlayStart = !!(M && typeof M._NawahPlayStart === 'function');
  }
  if (!M || typeof M._NawahPlayStart !== 'function') return;
  clearInterval(iv);
  if (M.__nawahPatch) { info().state = 'already-patched'; return; }
  try {
    patch(M);
  } catch (e) {
    info().state = 'patch-failed';
    info().errors.push('patch: ' + String((e && e.message) || e));
    console.error('nawah: patch failed', e);
  }
}, 250);
