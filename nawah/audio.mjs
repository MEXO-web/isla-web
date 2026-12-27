/* Loader shim. The real audio system lives in audio-v2.mjs and the on-page
 * console mirror in console-hook.js; index.html keeps loading this file. */
import './console-hook.js?v34a';
import './audio-v2.mjs';
