/* Loader shim. The real audio system lives in audio-v2.mjs and the on-page
 * console mirror in console-hook.js; index.html keeps loading this file. */
import './console-hook.js?v59';
/* Offline play: the worker keeps the app on the device, this reports whether the
 * scene that is open can run without a network. One line, no index.html edit. */
import './offline.mjs?v1';
import './audio-v2.mjs';

/* The open world vertical slice's gameplay layer. Dynamic, so a broken game layer costs
 * the game layer and nothing else - a static import that throws would take the whole
 * module graph (audio included) down with it. */
import('./slice/game.mjs?v=36').catch(function (e) {
  console.warn('nawah: slice game layer did not load', e && e.message ? e.message : e);
});

/* The factory-generated demo world. Gated on ?scene=demo-game inside the module,
   so it does nothing on any other page. Dynamic for the same reason as the slice. */
import('./scenes/demo.game.mjs?v=1').catch(function () {});
