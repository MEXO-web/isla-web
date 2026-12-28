import './b00-brick-atlas-b64.mjs?v59'
import './b01-plaster-atlas-b64.mjs?v59'
import './b02-stone-atlas-b64.mjs?v59'
import './b03-brick-atlas-b64.mjs?v59'
import './b04-plaster-atlas-b64.mjs?v59'
import './b05-stone-atlas-b64.mjs?v59'
import './b07-plaster-atlas-b64.mjs?v59'
import './b08-stone-atlas-b64.mjs?v59'
import './b09-brick-atlas-b64.mjs?v59'
import './b10-plaster-atlas-b64.mjs?v59'
import './b11-stone-atlas-b64.mjs?v59'
import './road3-b64.mjs?v59';
import './pavement2-b64.mjs?v61';
import './ground3-b64.mjs?v59';
import './play-patch-v59.mjs?v1'
import './markings-grid-b64.mjs?v59'
import './lamps-grid-b64.mjs?v61'
import './manholes-grid-b64.mjs?v61'
import './plates-grid-b64.mjs?v61'
import './man-bright-b64.mjs?v61'
import './b10-shopfix-b64.mjs?v61'
import './actor-blob3-b64.mjs?v1';
/* On-page console: every console.* call and every engine print is mirrored into
 * a fixed <pre id="nawah-console"> so a screenshot shows the text even when the
 * browser console is not reachable. Read it with
 *   document.getElementById('nawah-console').textContent
 *
 * The panel is hidden unless the page is opened with ?debug=1: it covers the
 * bottom of the frame, which ruins every screenshot and every recording.
 */
(function () {
  if (window.__nawahConsoleHook) return;
  window.__nawahConsoleHook = true;
  var MAX = 400;
  var lines = [];
  var el = null;
  var SHOW = /[?&]debug=1(&|$)/.test(location.search);
  function mount() {
    if (el && el.isConnected) return el;
    el = document.getElementById('nawah-console');
    if (!el) {
      el = document.createElement('pre');
      el.id = 'nawah-console';
      el.style.cssText = 'position:fixed;left:0;bottom:0;max-width:100%;max-height:38%;overflow:auto;'
        + 'margin:0;padding:6px 8px;background:rgba(0,0,0,.72);color:#9fe8d8;font:11px/1.35 ui-monospace,monospace;'
        + 'white-space:pre-wrap;word-break:break-word;z-index:2147483647;pointer-events:none;direction:ltr;text-align:left';
      (document.body || document.documentElement).appendChild(el);
    }
    el.style.display = SHOW ? '' : 'none';
    return el;
  }
  function push(kind, args) {
    var parts = [];
    for (var i = 0; i < args.length; i++) {
      var a = args[i];
      if (typeof a === 'string') parts.push(a);
      else { try { parts.push(JSON.stringify(a)); } catch (e) { parts.push(String(a)); } }
    }
    lines.push((kind && kind !== 'log' ? kind + ': ' : '') + parts.join(' '));
    if (lines.length > MAX) lines.splice(0, lines.length - MAX);
    var node = mount();
    node.textContent = lines.join('\n');
    node.scrollTop = node.scrollHeight;
    window.__nawahLog = lines;
  }
  ['log', 'info', 'warn', 'error', 'debug'].forEach(function (k) {
    var orig = console[k] ? console[k].bind(console) : function () {};
    console[k] = function () { try { push(k === 'log' ? '' : k, arguments); } catch (e) {} return orig.apply(null, arguments); };
  });
  window.addEventListener('error', function (e) { push('error', [String(e.message) + ' @' + e.filename + ':' + e.lineno]); });
  window.addEventListener('unhandledrejection', function (e) { push('reject', [String(e.reason)]); });
  window.__nawahConsoleText = function () { return lines.join('\n'); };
})();

/* The engine patch and the audio system ride along with this module. */
/* Merged building atlases from the factory: 64 kit buildings packed into ten
 * models, one material each. These register scenes/packed/models/world-bNN-*.glb,
 * which is what world_320-merged.nawah asks for. They do not collide with the
 * bNN-*atlas modules above: different paths, different scenes. */
import './world-b00-brick-atlas-b64.mjs?v2'
import './world-b01-plaster-atlas-b64.mjs?v2'
import './world-b03-brick-atlas-b64.mjs?v2'
import './world-b04-plaster-atlas-b64.mjs?v2'
import './world-b05-stone-atlas-b64.mjs?v2'
import './world-b07-plaster-atlas-b64.mjs?v2'
import './world-b08-stone-atlas-b64.mjs?v2'
import './world-b09-brick-atlas-b64.mjs?v2'
import './world-b10-plaster-atlas-b64.mjs?v2'
import './world-b11-stone-atlas-b64.mjs?v2'

/* Probe only: the same b01 atlas with metallicFactor 0.0, for the probe scene.
 * Remove once the metallicFactor question is settled. */
import './b01-plaster-atlas-m0-b64.mjs?v1'
/* Mission markers. These two models are served as plain binaries in the repo and
 * there is no binary upload path, so a module that answers the same path is the
 * only way to replace them. They register paths nothing else registers. */
import './street-plate-b64.mjs?v61'
import './blade-sign-b64.mjs?v61'
import './shop-atlas-b64.mjs';
import './house01-atlas-b64.mjs';
