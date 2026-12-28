/* Offline play.
 *
 * The worker (sw.js) is what actually keeps the app on the device; this module is
 * what says whether it worked. It is loaded from audio.mjs because that file is
 * already the one line index.html pulls in for everything that is not the editor
 * itself, and because a static import here must never be able to take the editor
 * down with it: every call is wrapped, and a failure here is a missing badge, not
 * a missing editor.
 *
 * Readiness is not a guess. The page knows exactly which files it asked for -
 * performance.getEntriesByType('resource') - so the question "can this scene run
 * with no network" is answered by asking the cache for each of them. A file that
 * failed (the base64 modules answer for a few paths that 404 by design) is not
 * counted as needed, because it is not in the cache and the app never got it.
 *
 * Console API, for testing from the phone or from a harness:
 *
 *   __nawahOffline.check()    { ready, total, cached, missing[], controlled, version }
 *   __nawahOffline.ready()    true when every file this page loaded is in the cache
 *   __nawahOffline.show()     draw the badge now (it is otherwise only shown on a change)
 */

const CHIP_ID = 'nawah-offline-chip';

const state = { ready: false, checked: false, report: null, offline: !navigator.onLine };

function isPlayMode() {
  try {
    return document.documentElement.classList.contains('nawah-play');
  } catch (error) {
    return false;
  }
}

function chip() {
  let el = document.getElementById(CHIP_ID);
  if (el) return el;
  if (!document.body) return null;
  el = document.createElement('div');
  el.id = CHIP_ID;
  el.dir = 'rtl';
  el.style.cssText = [
    'position:fixed', 'inset-inline-start:12px', 'bottom:12px', 'z-index:2147483000',
    'max-width:70vw', 'padding:6px 10px', 'border-radius:8px',
    'background:rgba(12,16,28,.82)', 'color:#eef2ff',
    'font:600 12px/1.4 system-ui,-apple-system,Segoe UI,Roboto,sans-serif',
    'box-shadow:0 6px 18px rgba(0,0,0,.35)', 'pointer-events:none',
    'opacity:0', 'transition:opacity .35s ease',
  ].join(';');
  document.body.appendChild(el);
  return el;
}

let hideTimer = 0;
function show(text, holdMs) {
  if (isPlayMode()) return;
  const el = chip();
  if (!el) return;
  el.textContent = text;
  el.style.opacity = '1';
  clearTimeout(hideTimer);
  if (holdMs > 0) hideTimer = setTimeout(() => { el.style.opacity = '0'; }, holdMs);
}

function inScope(url) {
  try {
    const base = new URL('./', location.href);
    const u = new URL(url, location.href);
    return u.origin === base.origin && u.href.startsWith(base.href);
  } catch (error) {
    return false;
  }
}

/* Every file this page loaded, minus the ones that failed. The document itself is
 * in there too: a page that cannot be served offline is not an offline app. */
function wanted() {
  /* The document itself, then every file it pulled. The bare directory is not
   * added: the page is opened as .../nawah/?scene=... and asking the cache for
   * .../nawah/ reported one file missing on a page that was completely cached. */
  const urls = new Set([location.href.split('#')[0]]);
  let entries = [];
  try {
    entries = performance.getEntriesByType('resource') || [];
  } catch (error) {
    entries = [];
  }
  for (const entry of entries) {
    if (!entry || !entry.name) continue;
    if (!inScope(entry.name)) continue;
    // A request that failed is not a file this app needs; the engine asks for a
    // few paths that only exist as base64 modules.
    const status = entry.responseStatus;
    if (typeof status === 'number' && status >= 400) continue;
    if (!entry.decodedBodySize && !entry.transferSize) continue;
    urls.add(entry.name.split('#')[0]);
  }
  return Array.from(urls);
}

async function check() {
  const report = { ready: false, total: 0, cached: 0, missing: [], controlled: false, version: null };
  try {
    if (!('caches' in window)) return report;
    const urls = wanted();
    report.total = urls.length;
    for (const url of urls) {
      let hit = null;
      try {
        hit = await caches.match(url, { ignoreSearch: true });
      } catch (error) {
        hit = null;
      }
      if (hit) report.cached += 1;
      else report.missing.push(url);
    }
    report.controlled = !!(navigator.serviceWorker && navigator.serviceWorker.controller);
    report.ready = report.total > 0 && report.cached === report.total;
    state.ready = report.ready;
    state.checked = true;
    state.report = report;
  } catch (error) {
    state.report = report;
  }
  return report;
}

let announced = false;

async function refresh() {
  const report = await check();
  if (report.ready && !announced && !state.offline) {
    announced = true;
    show('اللعبة اتحفظت على الجهاز — تشتغل من غير نت', 5000);
  }
  return report;
}

function watch() {
  window.addEventListener('offline', () => {
    state.offline = true;
    show('أوفلاين — الشغل من الجهاز', 0);
  });
  window.addEventListener('online', () => {
    state.offline = false;
    show('رجع النت', 2500);
    setTimeout(() => { refresh().catch(() => {}); }, 1500);
  });
  // The last files a scene needs arrive after the scene is up, so the first check
  // is not the answer. A slow second pass costs nothing and catches them.
  const later = (ms) => setTimeout(() => { refresh().catch(() => {}); }, ms);
  if (document.readyState === 'complete') later(3000);
  else window.addEventListener('load', () => later(3000), { once: true });
  later(12000);
  later(30000);
}

function register() {
  if (!('serviceWorker' in navigator)) return;
  try {
    navigator.serviceWorker.register('./sw.js', { scope: './' }).catch(() => {});
    navigator.serviceWorker.addEventListener('message', (event) => {
      const data = event.data || {};
      if (data.type === 'nawah:version') {
        state.report = state.report || {};
        state.report.version = data.version;
      }
    });
  } catch (error) {
    /* An app that cannot register a worker is still an app. */
  }
}

window.__nawahOffline = {
  check: () => check(),
  ready: () => state.ready,
  show: () => { const r = state.report; show(r && r.ready ? 'جاهز أوفلاين' : 'مش جاهز أوفلاين لسه', 4000); },
  status: () => ({ ...state, report: state.report }),
};

try {
  register();
  watch();
  refresh().catch(() => {});
} catch (error) {
  /* Never let the offline badge be the reason the editor does not start. */
}
