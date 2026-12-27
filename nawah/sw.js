/* Retired. The document this worker used to repair (index.html) is fixed in the
 * repository, so the worker is no longer needed - and its cache was serving an
 * old copy of the page. This version deletes every cache and unregisters itself
 * so the next visit comes straight from the network. */
const VERSION = 'nawah-static-v5';

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) await caches.delete(key);
    await self.registration.unregister();
  })());
});

self.addEventListener('fetch', () => {});
