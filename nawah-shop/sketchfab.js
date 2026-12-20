// Nawah store — live catalogue from Sketchfab.
//
// Facts this file is built on (all checked against the live API on 21 Dec 2026,
// sources in README.md):
//   * /v3/models?downloadable=true is public: no token, no account, works from a browser
//     because api.sketchfab.com reflects the Origin back in access-control-allow-origin.
//   * There is no licence filter parameter. Licences are filtered here, after the fact.
//   * Every free model sampled (432 across 18 categories) carries a real thumbnail and a
//     gltf/glb/source archive with sizes, so a tile can show the real picture and the real
//     download size before anything is downloaded.
//   * Downloading is the part that needs the user: GET /v3/models/{uid}/download with the
//     user's own Sketchfab credential returns short-lived signed links (300s). That call is
//     never made from a shipped client with a shared secret; see requestDownload().

import { classifyLicence, passesFilters } from './licences.js';

export const API = 'https://api.sketchfab.com/v3';
export const CATALOGUE_URL = 'https://mexo-web.github.io/isla-web/nawah-store/manifest.json';
export const PAGE = 24;          // API cap: count is ignored above 24
export const MAX_SCAN_PAGES = 5; // 120 models scanned per query when filtering thins a page

export const CATEGORIES = [
  { slug: 'animals-pets', ar: 'الحيوانات' },
  { slug: 'architecture', ar: 'العمارة' },
  { slug: 'art-abstract', ar: 'الفن والتجريد' },
  { slug: 'cars-vehicles', ar: 'السيارات' },
  { slug: 'characters-creatures', ar: 'الشخصيات' },
  { slug: 'cultural-heritage-history', ar: 'التراث' },
  { slug: 'electronics-gadgets', ar: 'الإلكترونيات' },
  { slug: 'fashion-style', ar: 'الأزياء' },
  { slug: 'food-drink', ar: 'الأكل والشرب' },
  { slug: 'furniture-home', ar: 'الأثاث والبيت' },
  { slug: 'music', ar: 'الموسيقى' },
  { slug: 'nature-plants', ar: 'الطبيعة' },
  { slug: 'news-politics', ar: 'الأخبار' },
  { slug: 'people', ar: 'الناس' },
  { slug: 'places-travel', ar: 'الأماكن' },
  { slug: 'science-technology', ar: 'العلم والتقنية' },
  { slug: 'sports-fitness', ar: 'الرياضة' },
  { slug: 'weapons-military', ar: 'الأسلحة' },
];

// With a query, Sketchfab's own ordering is relevance — and that is the only ordering that
// returns what was asked for. Sorting a search by likes returns the most popular models that
// merely mention the word (q=chair sorted by likes gave "Futuristic Room", "Office - Assets"),
// because a liked room scene tagged "chair" outranks an actual chair. So relevance is the
// default while searching and is sent as no sort_by at all.
export const SORTS = [
  { id: 'relevance', ar: 'الأنسب للموضوع', searchOnly: true },
  { id: '-likeCount', ar: 'الأكثر إعجابًا' },
  { id: '-viewCount', ar: 'الأكثر مشاهدة' },
  { id: '-publishedAt', ar: 'الأحدث' },
];

// ---------------------------------------------------------------- thumbnails

// Sketchfab ships 5 sizes per model. Tiles take the 1024px JPEG (a real render, ~40 KB);
// the detail sheet takes 1920. Never synthesise one: a model without a thumbnail is skipped.
export function pickThumb(model, size = 1024) {
  const images = model?.thumbnails?.images || [];
  if (!images.length) return null;
  const sorted = [...images].sort((a, b) => a.width - b.width);
  const fit = sorted.filter((i) => i.width >= size);
  const chosen = fit.length ? fit[0] : sorted[sorted.length - 1];
  return { url: chosen.url, width: chosen.width, height: chosen.height };
}

// ---------------------------------------------------------------- mapping

const FORMAT_ORDER = ['gltf', 'glb', 'usdz'];

// The size the user pays on add. The Download API serves a glTF ZIP (scene.gltf + .bin +
// textures), so archives.gltf.size is the honest number; glb is offered by the viewer but
// is not what /download hands back.
export function downloadSize(model) {
  const a = model?.archives || {};
  for (const f of FORMAT_ORDER) if (a[f]?.size) return { format: f, bytes: a[f].size };
  return { format: null, bytes: 0 };
}

// Texture weight travels with the size: 17 textures at 4096 is a memory bill the byte count
// alone hides. Tangents are not a cost here — the engine builds the tangent frame in the
// shader — so a model without them is not penalised.
export function textureWeight(model) {
  const a = model?.archives || {};
  const pick = a.gltf || a.glb || a.usdz || {};
  return { max: pick.textureMaxResolution || 0, count: pick.textureCount || 0 };
}

// What a model costs him on a phone, in words rather than a warning sign.
// Thresholds are deliberately blunt: 50 MB or 500k triangles is where a mid-range Android
// starts to stutter while the model lands; 4K textures multiply the memory bill.
export function assessCost(tile) {
  const mb = (tile.bytes || 0) / (1024 * 1024);
  const tris = tile.triangles || 0;
  const tex = tile.texture_max || 0;
  const texCount = tile.texture_count || 0;
  const fourK = tex >= 4096 && texCount >= 4;
  const heavy = mb >= 50 || tris >= 500000 || (tex >= 4096 && texCount >= 8);
  const medium = !heavy && (mb >= 20 || tris >= 150000 || tex >= 4096);
  const size = formatBytes(tile.bytes);
  const trisAr = tris ? formatTris(tris) : '';
  const bits = [size, trisAr].filter(Boolean).join(' و');

  if (heavy) {
    const texLine = fourK ? ` وفيه ${texCount} تكستشر أوضحها ${tex} بكسل، ودي بتحجز ذاكرة زيادة.` : '';
    return {
      level: 'heavy',
      line: `ده تقيل على الموبايل: ${bits}.${texLine} الإضافة هتاخد وقت، وبعد ما يتحط المشهد ممكن يتقل شوية.`,
    };
  }
  if (medium) {
    return {
      level: 'medium',
      line: `متوسط: ${bits}. بيتحمّل عادي على تليفون حديث، وممكن ياخد ثانية أو اتنين في الإضافة.`,
    };
  }
  return {
    level: 'light',
    line: `خفيف: ${bits}. مش هيتعب التليفون.`,
  };
}

export function mapModel(model) {
  const policy = classifyLicence(model?.license?.label);
  const thumb = pickThumb(model, 1024);
  const size = downloadSize(model);
  const tex = textureWeight(model);
  const author = model?.user?.displayName || model?.user?.username || 'غير معروف';
  const name = model?.name || 'بلا اسم';
  return {
    source: 'sketchfab',
    id: model.uid,
    name,
    author,
    author_url: model?.user?.profileUrl || '',
    licence: policy.label,
    licence_id: policy.id,
    licence_badge: policy.badge,
    licence_short: policy.short,
    licence_url: policy.url,
    licence_tone: policy.tone,
    share_alike: policy.share_alike,
    non_commercial: policy.non_commercial,
    no_derivs: policy.no_derivs,
    attribution_required: policy.attribution,
    credit_line: `${name} · ${author} · ${policy.label || 'رخصة غير معروفة'} · Sketchfab`,
    thumbnail: thumb?.url || null,
    thumbnail_large: pickThumb(model, 1920)?.url || thumb?.url || null,
    thumbnail_size: thumb ? [thumb.width, thumb.height] : null,
    viewer_url: model?.viewerUrl || `https://sketchfab.com/3d-models/${model.uid}`,
    bytes: size.bytes,
    format: size.format,
    triangles: model?.faceCount ?? null,
    texture_max: tex.max,
    texture_count: tex.count,
    downloadable: model?.isDownloadable === true,
  };
}

// ---------------------------------------------------------------- search

// /v3/models silently ignores q (verified: q=chair returns the same three models as no q),
// so text search goes through /v3/search?type=models, which returns the same model objects
// with license, archives, thumbnails and user intact.
export function buildSearchUrl({ q = '', category = '', sort = '', cursor = '' } = {}) {
  const p = new URLSearchParams();
  p.set('type', 'models');
  p.set('downloadable', 'true');   // the whole point: only models he can actually take
  p.set('count', String(PAGE));
  // relevance is the API's default; sending sort_by at all would override it
  const effective = sort || (q.trim() ? 'relevance' : '-likeCount');
  if (effective !== 'relevance') p.set('sort_by', effective);
  if (q.trim()) p.set('q', q.trim());
  if (category) p.set('categories', category);
  if (cursor) p.set('cursor', cursor);
  return `${API}/search?${p.toString()}`;
}

async function getJson(url, { timeout = 12000 } = {}) {
  const ctl = new AbortController();
  const t = setTimeout(() => ctl.abort(), timeout);
  try {
    const r = await fetch(url, { signal: ctl.signal, headers: { Accept: 'application/json' } });
    if (r.status === 429) {
      const err = new Error('throttled');
      err.code = 429;
      err.retryAfter = Number(r.headers.get('retry-after') || 0);
      throw err;
    }
    if (!r.ok) {
      const err = new Error(`http ${r.status}`);
      err.code = r.status;
      throw err;
    }
    return await r.json();
  } finally {
    clearTimeout(t);
  }
}

// One query = tiles the user can see. Because the API cannot filter licences, a page of
// 24 can shrink to 9 after hiding NC/SA; we keep pulling cursors until the grid is full
// or the scan cap is hit, so the grid never looks broken for a strict filter.
export async function searchModels(opts = {}) {
  const { filters = {}, want = PAGE, maxPages = MAX_SCAN_PAGES, fetcher = getJson } = opts;
  const tiles = [];
  let cursor = opts.cursor || '';
  let pages = 0, scanned = 0, filteredOut = 0, nextCursor = '';
  let lastError = null;

  while (tiles.length < want && pages < maxPages) {
    const data = await fetcher(buildSearchUrl({ ...opts, cursor }));
    pages++;
    const results = data.results || [];
    scanned += results.length;
    for (const m of results) {
      const tile = mapModel(m);
      if (!tile.thumbnail) { filteredOut++; continue; }      // rule: no real picture, no tile
      if (!tile.bytes) { filteredOut++; continue; }          // nothing to download
      if (!passesFilters(classifyLicence(tile.licence), filters)) { filteredOut++; continue; }
      tiles.push(tile);
      if (tiles.length >= want) break;
    }
    nextCursor = data?.cursors?.next || '';
    if (!nextCursor || results.length === 0) break;
    cursor = nextCursor;
  }
  return { tiles, cursor: nextCursor, scanned, filteredOut, pages, error: lastError };
}

// ---------------------------------------------------------------- detail + download

export async function modelDetail(uid, { fetcher = getJson } = {}) {
  return mapModel(await fetcher(`${API}/models/${uid}`));
}

// The signed download links. Requires the user's own Sketchfab credential:
//   Authorization: Bearer <user OAuth access token>   (or: Token <user API token>)
// Response: { gltf: { url, size, expires }, usdz: { url, size, expires } }
// The URL needs no auth and expires in ~300s, so it is fetched and used immediately,
// never stored. This belongs where the credential lives (the app's keystore, or a server
// holding the user's own token), never in a page shipped to everyone.
export function downloadRequest(uid) {
  return { method: 'GET', url: `${API}/models/${uid}/download`, headers: { Authorization: 'Bearer <user token>' } };
}

// ---------------------------------------------------------------- fallback catalogue

// The curated, hosted catalogue stays the offline source: same tile shape, so the grid
// code does not branch. Fields are copied across, not invented.
export function mapCatalogueEntry(entry, base = CATALOGUE_URL) {
  const dir = base.replace(/[^/]*$/, '');
  const policy = classifyLicence(entry.licence);
  return {
    source: 'catalogue',
    id: entry.id,
    name: entry.name,
    author: entry.author,
    author_url: entry.source_url || '',
    licence: entry.licence,
    licence_id: policy.id,
    licence_badge: policy.badge,
    licence_short: policy.short,
    licence_url: entry.licence_url || policy.url,
    licence_tone: policy.tone,
    share_alike: entry.share_alike ?? policy.share_alike,
    non_commercial: policy.non_commercial,
    no_derivs: policy.no_derivs,
    attribution_required: entry.attribution_required ?? policy.attribution,
    credit_line: entry.credit_line || `${entry.name} · ${entry.author} · ${entry.licence}`,
    thumbnail: new URL(entry.thumbnail, dir).href,
    thumbnail_large: new URL(entry.thumbnail, dir).href,
    viewer_url: entry.source_url || '',
    bytes: entry.bytes || 0,
    format: entry.format || 'glb',
    triangles: entry.triangles ?? null,
    texture_max: entry.texture_max || 0,
    texture_count: entry.texture_count || 0,
    downloadable: true,
    file: new URL(entry.file, dir).href,
  };
}

export async function loadCatalogue({ url = CATALOGUE_URL, fetcher = getJson } = {}) {
  const manifest = await fetcher(url);
  return {
    tiles: (manifest.models || []).map((m) => mapCatalogueEntry(m, url)),
    generated: manifest.generated || '',
    count: manifest.count ?? (manifest.models || []).length,
  };
}

// ---------------------------------------------------------------- helpers

export function formatBytes(bytes) {
  if (!bytes) return '—';
  const mb = bytes / (1024 * 1024);
  if (mb < 1) return `${Math.max(1, Math.round(bytes / 1024))} ك.ب`;
  if (mb < 10) return `${mb.toFixed(1)} م.ب`;
  return `${Math.round(mb)} م.ب`;
}

export function formatTris(n) {
  if (!n) return '';
  if (n >= 999500) return `${(n / 1e6).toFixed(1)} مليون مثلث`;
  if (n >= 1e3) return `${Math.round(n / 1e3)} ألف مثلث`;
  return `${n} مثلث`;
}

export function formatCount(n) {
  if (n == null) return '';
  if (n >= 1e6) return `${(n / 1e6).toFixed(1)}M`;
  if (n >= 1e3) return `${Math.round(n / 1e3)}k`;
  return String(n);
}
