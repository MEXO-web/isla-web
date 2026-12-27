/* Loaded from the audio.mjs shim. Everything here is additive: it waits for the
 * engine's Module, then wires what play.js leaves as stubs. Any failure is
 * reported on the console and never stops the page. */
import('./console-hook.js').catch((e) => console.error('nawah: console hook failed', e));
import('./audio-v2.mjs').catch((e) => console.error('nawah: audio failed', e));

const SPEED = 2.4;      // the walker's speed in controls.js
const GROUND_Y = 3.39;  // the street's ground height, measured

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

function patch(M) {
  if (M.__nawahPatch) return;
  M.__nawahPatch = true;

  const car = findCarNode(M);
  window.__nawahPatchInfo = { car, patchedAt: Date.now() };
  console.log('nawah: patch installed, car node =', car ? car.index + ' ' + car.name : 'not found');

  let cx = 0, cz = -97, yaw = 0, speed = 0;

  /* play.js's VehicleDrive is a stub that returns 1. Replace it with a node mover:
     the engine has no vehicle drive, so the car is moved as a node. */
  M._NawahVehicleDrive = function (dt) {
    if (!car) return 0;
    const h = typeof dt === 'number' && dt > 0 && dt < 0.2 ? dt : 0.016;
    const touch = window.__nawahTouch && window.__nawahTouch.state;
    const throttle = touch ? (touch.throttle || 0) - (touch.brake || 0) : 0;
    const steer = touch ? (touch.steer || 0) : 0;
    speed = Math.max(-7, Math.min(24, speed + (throttle > 0.12 ? 9 : throttle < -0.12 ? -13 : 0) * h));
    speed = Math.max(-7, Math.min(24, speed * (1 - 1.7 * h)));
    yaw += steer * 1.7 * h;
    cx += Math.cos(yaw) * speed * h;
    cz += Math.sin(yaw) * speed * h;
    try {
      if (M._NawahSetNodePosition) M._NawahSetNodePosition(car.index, cx, GROUND_Y, cz);
      if (M._NawahSetNodeRotation) M._NawahSetNodeRotation(car.index, yaw);
    } catch (e) { console.error('nawah: car move failed', e); }
    return 1;
  };

  /* The touch stick is the only analog source; drive the walker every frame. */
  const frame = () => {
    requestAnimationFrame(frame);
    const t = window.__nawahTouch && window.__nawahTouch.state;
    if (!t || t.mode === 'drive' || !M._NawahWalkerDrive) return;
    const dx = t.right || 0, dz = t.fwd || 0;
    if (!dx && !dz) return;
    try { M._NawahWalkerDrive(dx * SPEED, dz * SPEED); } catch (e) {}
  };
  requestAnimationFrame(frame);
}

let tries = 0;
const iv = setInterval(() => {
  if (++tries > 1200) { clearInterval(iv); return; }
  const M = window.Module;
  if (!M || typeof M._NawahPlayStart !== 'function') return;
  clearInterval(iv);
  try { patch(M); } catch (e) { console.error('nawah: patch failed', e); }
}, 250);
