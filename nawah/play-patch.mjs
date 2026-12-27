/* Loaded from the audio.mjs shim. Everything here is additive: it waits for the
 * engine's Module, spawns the walker, then wires what play.js leaves as stubs.
 * Any failure is reported on the console and never stops the page. */
import('./console-hook.js').catch((e) => console.error('nawah: console hook failed', e));
import('./audio-v2.mjs').catch((e) => console.error('nawah: audio failed', e));

const GROUND_Y = 3.39;  // the street's ground height, measured

/* Visible from the moment this module loads, so a page that never reaches the
 * engine still reports why instead of leaving __nawahPatchInfo undefined. */
window.__nawahPatchInfo = window.__nawahPatchInfo || { state: 'loaded', startedAt: Date.now() };

function findCarNode(M) {
  try {
    const n = M._NawahNodeCount ? M._NawahNodeCount() : 0;
    for (let i = 0; i < n; i++) {
      const p = M._NawahNodeName ? M._NawahNodeName(i) : 0;
      const nm = p && M.UTF8ToString ? M.UTF8ToString(p) : '';
      if (nm && /Nissan240Z|PorscheCarrera|PorscheTurbo|Datsun240K|Aventador|SportsCar|NormalCar|Taxi|SUV/i.test(nm)) {
        return { index: i, name: nm };
      }
    }
  } catch (e) {
    console.error('nawah: node scan failed', e);
  }
  return null;
}

/* The visible man is a scene node. The engine has no getter for a node's
 * position, but NawahSetNodePosition(namePtr, x, y, z) takes the node's NAME
 * (a pointer, not an index - passing an index logs "no node named ''") and
 * returns 1 when it lands. So the actor is pinned onto the walker every frame. */
function findPlayerNodeName(M) {
  if (window.__nawahPlayerNode) return window.__nawahPlayerNode;
  try {
    const n = M._NawahNodeCount ? M._NawahNodeCount() : 0;
    for (let i = 0; i < n; i++) {
      const p = M._NawahNodeName(i);
      const nm = p && M.UTF8ToString ? M.UTF8ToString(p) : '';
      if (nm && /man\.glb/i.test(nm)) return nm;
    }
  } catch (e) { console.error('nawah: node scan for player failed', e); }
  return null;
}

/* The scene never spawns the walker by itself: NawahWalkerEnable is exported by
 * the build but nothing calls it, so WalkerX/Y/Z stay 0,0,0 and the touch stick
 * drives a body that does not exist. Spawn it, then hide the placeholder card. */
function spawnWalker(M) {
  let rc = null;
  try {
    if (typeof M._NawahWalkerEnable === 'function') {
      rc = M._NawahWalkerEnable(0, 0, 0);
      console.log('nawah: walker enable(0,0,0) =', rc);
      if (typeof M._NawahWalkerShow === 'function') {
        console.log('nawah: walker show(0) =', M._NawahWalkerShow(0));
      }
    } else {
      console.log('nawah: NawahWalkerEnable missing from the build');
    }
  } catch (e) {
    console.error('nawah: walker enable failed', e);
  }
  return rc;
}

function patch(M) {
  if (M.__nawahPatch) return;
  M.__nawahPatch = true;

  /* Quality tier: the measured difference on street200 is 3 fps -> 227 fps.
     NawahSetQuality takes four flags; (1,1,1,1) lands tier 2. */
  let qualityTier = null;
  try {
    if (typeof M._NawahSetQuality === 'function') M._NawahSetQuality(1, 1, 1, 1);
    qualityTier = typeof M._NawahQualityTier === 'function' ? M._NawahQualityTier() : null;
    console.log('nawah: quality tier =', qualityTier);
  } catch (e) { console.error('nawah: set quality failed', e); }

  const walkerEnable = spawnWalker(M);
  const car = findCarNode(M);
  const playerNode = findPlayerNodeName(M);
  const start = window.__nawahCarStart || { x: 0, y: GROUND_Y, z: -97 };
  window.__nawahPatchInfo = { state: 'patched', car, walkerEnable, qualityTier, playerNode, carStart: start, patchedAt: Date.now() };
  console.log('nawah: patch installed, car node =', car ? car.index + ' ' + car.name : 'not found',
    '| player node =', playerNode || 'not found');

  /* Pin the visible man onto the walker. There is no allocator on Module, so the
     name lives in scratch space at the end of the wasm heap and the pointer is
     recomputed whenever the heap grows. */
  let namePtr = 0;
  let nodeName = playerNode;
  let lookups = 0;
  const writeName = () => {
    if (!nodeName && lookups < 400 && M._NawahNodeCount) {
      lookups++;
      const found = findPlayerNodeName(M);
      if (found) { nodeName = found; window.__nawahPatchInfo.playerNode = found; console.log('nawah: player node =', found); }
    }
    if (!nodeName || typeof M.stringToUTF8 !== 'function' || !M.HEAPU8) return 0;
    const want = M.HEAPU8.length - 512;
    if (want !== namePtr) {
      namePtr = want;
      try { M.stringToUTF8(nodeName, namePtr, 200); } catch (e) { namePtr = 0; }
    }
    return namePtr;
  };
  {
    let frame = 0;
    const sync = () => {
      requestAnimationFrame(sync);
      frame++;
      if (frame % 3 !== 0) return;   // the node move is the expensive part: every 3rd frame
      const ptr = writeName();
      if (!ptr || typeof M._NawahSetNodePosition !== 'function') return;
      try { M._NawahSetNodePosition(ptr, M._NawahWalkerX(), M._NawahWalkerY(), M._NawahWalkerZ()); } catch (e) { /* keep the frame alive */ }
    };
    requestAnimationFrame(sync);
  }

  let cx = start.x, cy = start.y, cz = start.z, yaw = 0, speed = 0;

  /* play.js's VehicleDrive is a stub that returns 1, and the touch pad calls it as
     NawahVehicleDrive(steer, throttle, brake, handbrake). The engine has no vehicle
     drive, so the car is moved as a node. Set window.__nawahCarStart = {x,y,z} to
     place it where the scene actually put it. */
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
    try {
      if (M._NawahSetNodePosition) M._NawahSetNodePosition(car.index, cx, cy, cz);
      if (M._NawahSetNodeRotation) M._NawahSetNodeRotation(car.index, yaw);
    } catch (e) { console.error('nawah: car move failed', e); }
    return 1;
  };
}

/* The walker is driven by touch/controls.js itself (NawahInputMove from the stick,
   NawahWalkerDrive from the ped pad). Driving it here too fought that. */
let tries = 0;
const iv = setInterval(() => {
  tries++;
  const M = window.Module;
  window.__nawahPatchInfo = window.__nawahPatchInfo || { state: 'loaded', startedAt: Date.now() };
  if (window.__nawahPatchInfo.state !== 'patched') {
    window.__nawahPatchInfo.state = M ? 'polling' : 'no-module';
    window.__nawahPatchInfo.tries = tries;
    window.__nawahPatchInfo.hasPlayStart = !!(M && typeof M._NawahPlayStart === 'function');
  }
  if (!M || typeof M._NawahPlayStart !== 'function') return;
  clearInterval(iv);
  if (M.__nawahPatch) { window.__nawahPatchInfo.state = 'already-patched'; return; }
  try { patch(M); } catch (e) { window.__nawahPatchInfo.state = 'patch-failed'; window.__nawahPatchInfo.error = String(e); console.error('nawah: patch failed', e); }
}, 250);
