const VERSION = 'nawah-static-v4';
const BASE = new URL('./', self.registration.scope);
const CORE = [
  './',
  './index.html',
  './index.js',
  './index.wasm',
  './history.mjs',
  './editor/bridge.mjs',
  './editor/chrome.mjs',
  './editor/commands.mjs',
  './editor/editor.mjs',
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

self.addEventListener('install', (event) => {
  event.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await Promise.all(CORE.map(async (path) => {
      const url = new URL(path, BASE);
      try {
        const response = await fetch(new Request(url, { cache: 'reload' }));
        if (response.ok && response.type === 'basic') await cache.put(url, response);
      } catch (_) {
        // A missing optional shell file should not prevent the app from loading.
      }
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((key) => key.startsWith('nawah-static-') && key !== VERSION)
      .map((key) => caches.delete(key)));
    await self.clients.claim();
  })());
});

const FRESH = /\.(html|js|mjs|nawah|lua|css|json)$/i;
const insideScope = (url) => url.origin === BASE.origin && url.href.startsWith(BASE.href);
const cacheable = (request, response) => request.method === 'GET'
  && response && response.ok && response.type === 'basic'
  && response.status !== 206
  && !request.headers.has('range')
  && !/no-store/i.test(response.headers.get('Cache-Control') || '');

async function save(cache, request, response) {
  if (cacheable(request, response)) {
    try { await cache.put(request, response.clone()); } catch (_) { /* quota or Vary: * */ }
  }
}

self.addEventListener('fetch', (event) => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || !insideScope(url) || request.headers.has('range')) return;

  event.respondWith((async () => {
    const cache = await caches.open(VERSION);
    // Code, scene and page files must never come from an old copy: the browser's
    // own HTTP cache serves GitHub Pages' HTML for up to 10 minutes, so a plain
    // fetch(request) is not enough. `cache: 'reload'` reaches the network.
    if (request.mode === 'navigate') {
      try {
        const fresh = new Request(url.href, { cache: 'reload', credentials: 'same-origin', mode: 'same-origin', redirect: 'follow' });
        const response = await fetch(fresh);
        if (!response || !response.ok) throw new Error('nav');
        const mod = await import('./sw-repair.mjs');
        return await mod.repair(response);
      } catch (_) {
        return (await cache.match(request)) || (await cache.match(BASE.href)) || Response.error();
      }
    }

    if (FRESH.test(url.pathname) || url.pathname === BASE.pathname) {
      try {
        const fresh = new Request(url.href, { cache: 'reload', credentials: 'same-origin', mode: 'same-origin', redirect: 'follow' });
        const response = await fetch(fresh);
        await save(cache, request, response);
        return response;
      } catch (_) {
        return (await cache.match(request)) || (await cache.match(BASE.href)) || Response.error();
      }
    }

    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      const response = await fetch(request);
      await save(cache, request, response);
      return response;
    } catch (_) {
      return (await cache.match(request)) || Response.error();
    }
  })());
});
