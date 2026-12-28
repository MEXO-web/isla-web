/* Nawah offline worker.
 *
 * The previous worker in this file was retired on purpose: it repaired a broken
 * index.html, and once the file itself was fixed the worker was deleted and
 * unregistered, so every visit came from the network. That is why the editor has
 * never opened without a connection. This one is the opposite: it keeps the app
 * and everything the scene needs in the Cache API, and serves them when the
 * network is gone.
 *
 * Two rules, because the two kinds of file fail differently:
 *
 *   - Code, scenes and the page must never come from an old copy. GitHub Pages
 *     serves HTML from the browser's HTTP cache for up to ten minutes, so a plain
 *     fetch(request) can return a page older than the worker itself. Every
 *     network-first fetch here asks for `cache: 'reload'` and only falls back to
 *     the cache when the network fails.
 *   - Models, textures, the wasm and the base64 asset modules are large and
 *     versioned in their own names (`?v59`, `?v61`). They are served from the
 *     cache first, so a reload does not pull 40 MB again, and a version bump in
 *     the page simply asks for a name the cache has never seen.
 *
 * A 404 is never cached: this build asks for a handful of paths that only exist
 * as base64 modules (`scenes/packed/models/world_320-*.glb`), and caching the
 * miss would keep serving it after the file lands.
 */

const VERSION = 'nawah-offline-v2';
const PREFIX = 'nawah-offline-';

/* The app without a scene: the page, the engine, the editor and the shims.
 * The scene and its models are cached as they are fetched, because they are
 * chosen at runtime by ?scene= and by the base64 modules the hook imports. */
const SHELL = [
  './',
  './index.html',
  './index.js',
  './index.wasm',
  './console-hook.js',
  './play.js',
  './history.mjs',
  './audio.mjs',
  './audio-v2.mjs',
  './sw.js',
  './editor/editor.mjs',
  './editor/bridge.mjs',
  './editor/chrome.mjs',
  './editor/commands.mjs',
  './editor/commands.json',
  './editor/fields.mjs',
  './editor/gestures.mjs',
  './editor/icons.mjs',
  './editor/layout.mjs',
  './editor/panels.mjs',
  './editor/registry.mjs',
  './editor/shortcuts.mjs',
  './editor/store.mjs',
  './editor/editor.css',
  './touch/controls.js',
];

const BASE = new URL('./', self.registration.scope);

/* Files whose name carries their version, or that never change under a name:
 * served from the cache first. */
const IMMUTABLE = /(\.wasm$|\.glb$|\.hdr$|\.png$|\.jpe?g$|\.webp$|\.ogg$|\.mp3$|\.bin$)/i;
/* Text the app is built from: always ask the network first. */
const FRESH = /(\.html?$|\.m?js$|\.css$|\.json$|\.nawah$|\.lua$)/i;

const cacheable = (response) => !!response
  && response.ok
  && response.status === 200
  && (response.type === 'basic' || response.type === 'cors');

async function save(cache, request, response) {
  if (!cacheable(response)) return;
  try {
    await cache.put(request, response.clone());
  } catch (error) {
    /* Quota, or a Vary header the cache refuses. Not fatal: the app still runs,
     * it just runs online. */
  }
}

/* A network that is gone and a network that is slow look the same from here, and
 * the browser can spend twenty seconds deciding which one it is. Offline reloads
 * paid that twenty seconds before the cached page appeared. Four seconds is the
 * point where waiting stops being faster than the copy on the device. */
const NET_WAIT_MS = 4000;

function withDeadline(promise, ms = NET_WAIT_MS) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('nawah: network did not answer in time')), ms);
    promise.then(
      (value) => { clearTimeout(timer); resolve(value); },
      (error) => { clearTimeout(timer); reject(error); },
    );
  });
}

async function precache() {
  const cache = await caches.open(VERSION);
  await Promise.all(SHELL.map(async (path) => {
    const url = new URL(path, BASE);
    try {
      const response = await fetch(new Request(url, { cache: 'reload' }));
      await save(cache, url.href, response);
    } catch (error) {
      /* A missing optional file must not stop the worker from installing. */
    }
  }));
}

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    await precache();
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter((key) => key.startsWith(PREFIX) && key !== VERSION)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

self.addEventListener('message', (event) => {
  const data = event.data || {};
  if (data.type === 'nawah:version') {
    event.source && event.source.postMessage({ type: 'nawah:version', version: VERSION });
  }
});

self.addEventListener('fetch', (event) => {
  const request = event.request;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);
  const sameOrigin = url.origin === BASE.origin;
  if (sameOrigin && !url.href.startsWith(BASE.href)) return; // another app on this origin
  if (!sameOrigin && request.destination !== 'image' && request.destination !== 'font') return;

  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    /* A versioned request ("?v=...") is keyed by its full URL: the version is the
     * point of it, so the query string must be honoured. Unversioned requests keep
     * the old lenient match. -b64.mjs modules are no longer IMMUTABLE above, so a
     * module always takes the network-first branch and a stale copy cannot win. */
    const versioned = /^\?v\d+$/.test(url.search)
      || url.searchParams.has('v')
      || [...url.searchParams.keys()].some((k) => /^v\d*$/.test(k));
    const cached = await cache.match(request, { ignoreSearch: !versioned });

    /* With the connection down there is nothing to wait for. Asking the network
     * first here is what made an offline reload hang for a minute and a half
     * instead of opening: every request sat in the browser's own retry before it
     * failed. navigator.onLine is a hint, not a promise, so the network-first
     * paths below still fall back to the cache - this only skips the wait. */
    if (self.navigator && self.navigator.onLine === false) {
      if (cached) return cached;
      if (request.mode === 'navigate') {
        return (await cache.match(new URL('./index.html', BASE).href))
          || (await cache.match(BASE.href))
          || Response.error();
      }
      return Response.error();
    }

    // A page load: the document first, then whatever copy we hold.
    if (request.mode === 'navigate') {
      try {
        const response = await withDeadline(fetch(new Request(request, { cache: 'reload' })));
        await save(cache, request, response);
        return response;
      } catch (error) {
        return (await cache.match(request, { ignoreSearch: true }))
          || (await cache.match(new URL('./index.html', BASE).href))
          || (await cache.match(BASE.href))
          || Response.error();
      }
    }

    const path = url.pathname;

    if (IMMUTABLE.test(path)) {
      if (cached) return cached;
      try {
        const response = await fetch(request);
        await save(cache, request, response);
        return response;
      } catch (error) {
        return cached || Response.error();
      }
    }

    if (FRESH.test(path)) {
      try {
        const response = await withDeadline(fetch(new Request(request, { cache: 'reload' })));
        await save(cache, request, response);
        return response;
      } catch (error) {
        if (cached) return cached;
        throw error;
      }
    }

    if (cached) return cached;
    const response = await fetch(request);
    await save(cache, request, response);
    return response;
  })());
});
