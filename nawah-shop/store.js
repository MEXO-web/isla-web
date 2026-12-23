// Nawah store — the live catalogue screen.
// Data layer: ./sketchfab.js (tested against the real API in ../test/live.test.mjs).
// The grid, tiles, licence badges and states follow the store design; the difference is
// that the list now comes from a live search instead of a fixed 24-model manifest.

import {
  searchModels, loadCatalogue, formatBytes, formatCount, assessCost,
  CATEGORIES, SORTS, CATALOGUE_URL,
} from './sketchfab.js';

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);
const DEMO = params.get('demo') === '1';
const FORCE_CATALOGUE = params.get('catalogue') === '1';

// Deep links: ?q=chair&c=furniture-home&f=hideNC&sort=-publishedAt — also what the app's
// search bar and category shortcuts can hand to the store.
const state = {
  q: params.get('q') || '',
  category: params.get('c') || '',
  sort: params.get('sort') || '',        // '' = relevance when searching, likes when browsing
  filters: {
    hideNC: params.get('f') === 'hideNC',
    hideSA: params.get('f') === 'hideSA',
    onlyCc0: params.get('f') === 'cc0',
  },
  tiles: [], cursor: '', loading: false, offline: false,
  lastOk: localStorage.getItem('nawah.store.lastOk') || '',
  credits: JSON.parse(localStorage.getItem('nawah.credits') || '[]'),
  inProject: new Set(JSON.parse(localStorage.getItem('nawah.inProject') || '[]')),
};

// ------------------------------------------------------------------ tiles

function tileEl(t) {
  const el = document.createElement('article');
  el.className = 'tile';
  el.dataset.uid = t.id;
  el.innerHTML = `
    <div class="ph"><img src="${t.thumbnail}" alt="${esc(t.name)}" loading="lazy"></div>
    <div class="body">
      <div class="name">${esc(t.name)}</div>
      <div class="author">${esc(t.author)}</div>
      <div class="meta">
        <span class="badge" data-tone="${t.licence_tone}" title="${esc(t.licence)}">${esc(t.licence_badge)}</span>
        <span class="size">${formatBytes(t.bytes)}</span>
        ${t.triangles ? `<span class="size">· ${formatCount(t.triangles)} مثلث</span>` : ''}
        ${assessCost(t).level === 'heavy' ? '<span class="cost">تقيل على الموبايل</span>' : ''}
      </div>
      <button class="add" type="button"></button>
    </div>`;

  // A tile whose picture does not load is still a tile. Five of the Sketchfab
  // thumbnails this catalogue names do not resolve, and a broken image with no
  // fallback looks like a broken shop. The placeholder is drawn here rather than
  // left to a stylesheet so it cannot go missing with one.
  const shot = el.querySelector('img');
  if (shot) {
    shot.addEventListener('error', () => {
      const box = el.querySelector('.ph');
      shot.remove();
      if (!box) return;
      box.textContent = String(t.name || '?').slice(0, 1);
      box.style.cssText = 'display:flex;align-items:center;justify-content:center;' +
        'font:800 22px/1 inherit;color:#3f5a66;' +
        'background:repeating-linear-gradient(45deg,#0f1116,#0f1116 6px,#151a22 6px,#151a22 12px)';
    });
  }
  paintButton(el, t);
  el.querySelector('.add').addEventListener('click', (e) => { e.stopPropagation(); addTile(t, el); });
  el.querySelector('.ph').addEventListener('click', () => openDetail(t));
  el.querySelector('.name').addEventListener('click', () => openDetail(t));
  return el;
}

function paintButton(el, t, pct) {
  const b = el.querySelector('.add');
  const bar = el.querySelector('.bar');
  if (state.inProject.has(t.id)) {
    b.textContent = 'في مشروعك'; b.className = 'add done'; b.disabled = true;
    if (bar) bar.remove();
    return;
  }
  if (pct != null) {
    b.textContent = `بيتنزّل ${Math.round(pct)}%`; b.className = 'add busy'; b.disabled = true;
    if (bar) bar.querySelector('i').style.width = `${pct}%`;
    return;
  }
  b.disabled = false;
  b.className = 'add';
  // A Sketchfab tile cannot be downloaded by this page: that needs the person's
  // own Sketchfab account. Say so on the button instead of failing quietly.
  const needsAccount = !t.file;
  b.textContent = needsAccount ? 'يحتاج حساب Sketchfab' : 'أضف للمشروع';
  b.classList.toggle('needs-account', needsAccount);
}

function esc(s) {
  return String(s ?? '').replace(/[&<>"']/g, (c) => (
    { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// ------------------------------------------------------------------ loading

function skeletons(n = 8) {
  $('grid').innerHTML = Array.from({ length: n }, () => `
    <article class="sk"><div class="ph"></div>
      <div class="body"><i class="w1"></i><i class="w2"></i><i class="w3"></i></div>
    </article>`).join('');
}

function notice(msg) {
  const n = $('notice');
  if (!msg) { n.hidden = true; return; }
  n.textContent = msg; n.hidden = false;
}

async function load({ append = false } = {}) {
  if (state.loading) return;
  state.loading = true;
  $('more').hidden = true;
  $('offline').hidden = true;
  if (!append) { skeletons(); notice(''); }

  if (FORCE_CATALOGUE) return showCatalogue('الكتالوج المحفوظ على السيرفر');

  if (params.get('slow') === '1') await new Promise((r) => setTimeout(r, 6000)); // dev aid: see the loading state

  try {
    const r = await searchModels({
      q: state.q, category: state.category, sort: effectiveSort(),
      filters: state.filters, cursor: append ? state.cursor : '',
    });
    state.tiles = append ? [...state.tiles, ...r.tiles] : r.tiles;
    state.cursor = r.cursor;
    state.offline = false;
    state.lastOk = new Date().toISOString();
    localStorage.setItem('nawah.store.lastOk', state.lastOk);
    render();
    if (!r.tiles.length) notice('مفيش نتايج بالفلاتر دي. جرّب قسم تاني أو تشيل فلتر الرخصة.');
    else if (r.filteredOut) notice(`اتشال ${r.filteredOut} موديل لأن رخصته أو صورته ما تنفعش للعرض.`);
    $('more').hidden = !r.cursor;
    $('sourceLine').textContent = 'موديلات مجانية من Sketchfab — بتتحدّث لايف';
    paintHostedDoor('الموديلات الجاهزة للإضافة', () => showCatalogue('', { hosted: true }));
    paintMode(r);
  } catch (e) {
    state.offline = true;
    await showCatalogue('Sketchfab مش رادّ دلوقتي');
  } finally {
    state.loading = false;
  }
}

// The curated catalogue on our own server. Same tiles, so the screen keeps working
// with no connection to Sketchfab at all.
// Models we host ourselves, served through jsDelivr from MEXO-web/nawah-assets:
// no account, no token, one tap, and the binaries never sit in the Pages repo.
const HOSTED_URL = 'https://cdn.jsdelivr.net/gh/MEXO-web/nawah-assets@main/manifest.json';

async function loadHostedTiles() {
  const tiles = [];
  try {
    const r = await fetch(HOSTED_URL, { cache: 'no-store' });
    const m = await r.json();
    const base = HOSTED_URL.replace(/[^/]*$/, '');
    for (const e of m.models || []) {
      if (!e.file) continue;
      tiles.push({
        source: 'hosted', id: e.id, name: e.name, author: e.author || '',
        author_url: e.source_url || '', licence: e.licence, licence_url: e.licence_url,
        licence_badge: (e.licence || '').replace('CC BY ', 'CC BY '), licence_short: e.licence,
        licence_tone: 'by', share_alike: false, non_commercial: false, no_derivs: false,
        attribution_required: true, credit_line: e.credit_line || '',
        thumbnail: e.thumbnail ? new URL(e.thumbnail, base).href : '',
        thumbnail_large: e.thumbnail ? new URL(e.thumbnail, base).href : '',
        viewer_url: e.source_url || '', bytes: e.bytes || 0, format: e.format || 'glb',
        triangles: e.triangles ?? null, texture_max: 0, texture_count: 0,
        downloadable: true, file: new URL(e.file, base).href, category: e.category || '',
      });
    }
  } catch (e) { /* the hosted shelf is allowed to be empty */ }
  // The 24 samples on Pages are the older shelf; the jsDelivr models come first
  // and a model is listed once, whatever source it arrived from.
  try {
    const cat = await loadCatalogue();
    const seen = new Set(tiles.map((t) => t.id));
    for (const t of cat.tiles) if (!seen.has(t.id)) { tiles.push(t); seen.add(t.id); }
  } catch (e) { /* the old samples are optional */ }
  return tiles;
}

async function showCatalogue(reason, { hosted = false } = {}) {
  try {
    const cat = { tiles: await loadHostedTiles() };
    state.tiles = cat.tiles;
    state.cursor = '';
    render();
    $('offline').hidden = hosted;
    $('offlineBody').textContent = hosted ? ''
      : `${reason}. تحت دي ${cat.tiles.length} موديل جاهزين على السيرفر بتاعنا، شغالين عادي.`;
    $('lastOk').textContent = state.lastOk
      ? `آخر تحديث ناجح من Sketchfab: ${new Date(state.lastOk).toLocaleString('ar-EG')}`
      : '';
    $('sourceLine').textContent = hosted
      ? `موديلات مستضافة عندنا — ${cat.tiles.length} موديل جاهز للإضافة للمشروع`
      : 'الكتالوج المحفوظ — Sketchfab مش متاح دلوقتي';
    paintHostedDoor(hosted ? 'رجوع لكل موديلات Sketchfab' : 'الموديلات الجاهزة للإضافة',
      () => { if (hosted) load(); else showCatalogue('', { hosted: true }); });
    $('more').hidden = true;
  } catch (e) {
    $('grid').innerHTML = '';
    $('offline').hidden = false;
    $('offlineBody').textContent = 'مش قادر أوصل للسيرفر ولا لـ Sketchfab. اللي في مشروعك شغال عادي.';
  }
}

// One small switch between the two shelves: everything free on Sketchfab, and
// the models we host, which are the ones "أضف" can put in the scene right now.
function paintHostedDoor(label, onclick) {
  const line = $('sourceLine');
  if (!line) return;
  let door = document.getElementById('sourceDoor');
  if (!door) {
    door = document.createElement('button');
    door.id = 'sourceDoor';
    door.className = 'ghost';
    door.style.marginInlineStart = '8px';
    door.style.fontSize = '12px';
    line.after(door);
  }
  door.textContent = label;
  door.onclick = onclick;
}

function effectiveSort() {
  if (state.sort) return state.sort;
  return state.q ? 'relevance' : '-likeCount';
}

// The sort menu only offers relevance while there is a query, and the line under the search
// box says which mode the store is in, so a search can never look like a category browse.
function paintSort() {
  const sel = $('sort');
  const options = SORTS.filter((s) => !s.searchOnly || state.q);
  sel.innerHTML = options.map((s) => `<option value="${s.id}">${s.ar}</option>`).join('');
  sel.value = effectiveSort();
}

function paintMode(r) {
  const bits = [];
  if (state.q) bits.push(`نتايج البحث عن «${state.q}»`);
  if (state.category) {
    const c = CATEGORIES.find((x) => x.slug === state.category);
    bits.push(c ? `في ${c.ar}` : '');
  }
  if (!state.q && state.category) bits.push('مرتّب');
  $('mode').textContent = bits.filter(Boolean).join(' · ');
  $('mode').hidden = !bits.length;
}

function render() {
  const grid = $('grid');
  grid.innerHTML = '';
  const frag = document.createDocumentFragment();
  state.tiles.forEach((t) => frag.appendChild(tileEl(t)));
  grid.appendChild(frag);
  if (!state.tiles.length) {
    grid.innerHTML = '<p class="empty">مفيش حاجة هنا.</p>';
  }
  const linked = params.get('detail');
  if (linked && !currentDetail) {
    const t = state.tiles.find((x) => x.id === linked);
    if (t) openDetail(t);
  }
  if (DEMO) {
    const [a, b] = [...grid.querySelectorAll('.tile')].slice(2, 4);
    if (a) { a.querySelector('.body').insertAdjacentHTML('beforeend', '<div class="bar"><i></i></div>'); paintButton(a, { id: a.dataset.uid }, 42); }
    if (b) { state.inProject.add(b.dataset.uid); paintButton(b, { id: b.dataset.uid }); }
  }
}

// ------------------------------------------------------------------ detail

const LICENCE_WHAT = {
  cc0: 'بلا شروط. تنسبها أو ما تنسبهاش، تعدّل فيها أو لأ، وتستخدمها تجاريًا.',
  by: 'لازم تنسب العمل لصاحبه. غير كده تعدّل وتستخدم تجاريًا براحتك.',
  'by-sa': 'تنسب العمل، وأي مشروع بيستخدمها لازم يترخص بنفس الرخصة.',
  nd: 'تنسب العمل، وما ينفعش تعدّل الموديل نفسه.',
  nc: 'تنسب العمل، وما ينفعش تستخدمه في مشروع بيتباع.',
  'by-nc-sa': 'تنسب العمل، بلا استخدام تجاري، والمشروع يترخص بنفس الرخصة.',
  'by-nc-nd': 'تنسب العمل، بلا استخدام تجاري، وبلا تعديل.',
  'skfb-standard': 'رخصة Sketchfab المجانية، مش Creative Commons. النسب مطلوب والشروط على صفحة الرخصة.',
  unknown: 'الرخصة دي مش معروفة لنا، فبنعاملها كالأشد تقييدًا.',
};

let currentDetail = null;

function openDetail(t) {
  currentDetail = t;
  $('dImg').src = t.thumbnail_large || t.thumbnail;
  $('dImg').alt = t.name;
  $('dName').textContent = t.name;
  $('dAuthor').innerHTML = t.author_url
    ? `صاحب الموديل: <a href="${t.author_url}" target="_blank" rel="noopener">${esc(t.author)}</a>`
    : `صاحب الموديل: ${esc(t.author)}`;
  $('dBadge').textContent = t.licence_badge;
  $('dBadge').dataset.tone = t.licence_tone;
  $('dLicence').textContent = t.licence || 'رخصة غير معروفة';
  $('dLicence').href = t.licence_url || t.viewer_url || '#';
  $('dLicenceWhat').textContent = LICENCE_WHAT[t.licence_id] || LICENCE_WHAT.unknown;
  $('dSize').textContent = formatBytes(t.bytes);
  $('dTris').textContent = t.triangles ? `${formatCount(t.triangles)} مثلث` : '—';
  $('dFormat').textContent = t.format === 'gltf' ? 'glTF (ملف مضغوط)' : (t.format || '—');
  $('dSource').href = t.viewer_url || 'https://sketchfab.com';
  $('dSource').textContent = t.source === 'sketchfab' ? 'صفحة الموديل على Sketchfab' : 'المصدر الأصلي';
  const cost = assessCost(t);
  $('dCost').textContent = cost.line;
  $('dCost').dataset.level = cost.level;
  $('dCredit').textContent = t.credit_line;
  const add = $('dAdd');
  add.disabled = state.inProject.has(t.id);
  add.textContent = state.inProject.has(t.id) ? 'في مشروعك' : 'أضف للمشروع';
  add.onclick = () => {
    const el = $('grid').querySelector(`[data-uid="${t.id}"]`);
    addTile(t, el || document.createElement('article'));
    $('detail').hidden = true;
  };
  $('detail').hidden = false;
}

function closeDetail() { $('detail').hidden = true; currentDetail = null; }

// ------------------------------------------------------------------ add

// The shop is its own page and has no engine, so "add" has to leave the piece
// where the editor will find it. It goes into localStorage as a pending add,
// the tile flips to في مشروعك, the credit is recorded, and the person gets a
// visible confirmation with a way back to the project. Before this, the button
// said "أضف" and did nothing but print a sentence.
function queueForProject(t) {
  let queue = [];
  try { queue = JSON.parse(localStorage.getItem('nawah.pendingAdd') || '[]') || []; } catch (e) { queue = []; }
  if (!Array.isArray(queue)) queue = [];
  if (!queue.some((x) => x && x.id === t.id)) {
    queue.push({
      id: t.id, name: t.name, author: t.author, licence: t.licence,
      credit_line: t.credit_line, viewer_url: t.viewer_url,
      thumbnail: t.thumbnail || '', file: t.file || '',
    });
  }
  localStorage.setItem('nawah.pendingAdd', JSON.stringify(queue));
}

function confirmAdded(t) {
  const n = $('notice');
  n.textContent = '';
  n.hidden = false;
  const line = document.createElement('span');
  line.textContent = t.file
    ? `أُضيف «${t.name}» — هينزل في المشهد لمّا تفتح المشروع.`
    : `أُضيف «${t.name}» لقائمة مشروعك — الموديل ده محتاج تنزيل من Sketchfab قبل ما ينزل في المشهد.`;
  const open = document.createElement('a');
  open.className = 'primary';
  open.href = '../nawah/';
  open.textContent = 'افتح المشروع';
  open.style.marginInlineStart = '10px';
  n.append(line, open);
}

function addTile(t, el) {
  const bridge = window.NawahStore;
  if (!bridge?.add) {
    queueForProject(t);
    window.NawahStore.done(t.id);
    confirmAdded(t);
    return;
  }
  el.querySelector('.body').insertAdjacentHTML('beforeend', '<div class="bar"><i></i></div>');
  paintButton(el, t, 0);
  bridge.add(t);   // Unity calls NawahStore.progress/done/fail back
}

window.NawahStore = window.NawahStore || {};
window.NawahStore.progress = (uid, pct) => {
  const el = $('grid').querySelector(`[data-uid="${uid}"]`);
  if (el) paintButton(el, { id: uid }, pct);
};
window.NawahStore.done = (uid) => {
  state.inProject.add(uid);
  localStorage.setItem('nawah.inProject', JSON.stringify([...state.inProject]));
  const t = state.tiles.find((x) => x.id === uid);
  if (t) recordCredit(t);
  const el = $('grid').querySelector(`[data-uid="${uid}"]`);
  if (el) paintButton(el, { id: uid });
};
window.NawahStore.fail = (uid, msg) => {
  const el = $('grid').querySelector(`[data-uid="${uid}"]`);
  if (el) { el.querySelector('.bar')?.remove(); paintButton(el, { id: uid }); }
  notice(msg || 'الإضافة ما كملتش. جرّب تاني.');
};

// ------------------------------------------------------------------ credits

function recordCredit(t) {
  if (state.credits.some((c) => c.id === t.id && c.source === t.source)) return;
  state.credits.push({
    id: t.id, source: t.source, name: t.name, author: t.author,
    licence: t.licence, licence_url: t.licence_url, credit_line: t.credit_line,
    url: t.viewer_url, bytes: t.bytes, added: new Date().toISOString(),
  });
  localStorage.setItem('nawah.credits', JSON.stringify(state.credits));
  paintCredits();
}

function paintCredits() {
  $('creditCount').textContent = String(state.credits.length);
  const list = $('creditList');
  if (!state.credits.length) {
    list.innerHTML = '<li class="empty">لسه ما ضفتش موديل.</li>';
    return;
  }
  list.innerHTML = state.credits.map((c) => `
    <li><b>${esc(c.name)}</b>
      <span>${esc(c.author)} — ${esc(c.licence)}</span><br>
      <span>${esc(c.credit_line)}</span></li>`).join('');
}

export function creditsMarkdown(credits) {
  const byLicence = {};
  for (const c of credits) (byLicence[c.licence] ||= []).push(c);
  const lines = [
    '# الحقوق',
    '',
    'الموديلات دي مستخدمة في المشروع. الرخصة واسم صاحب العمل مكتوبين مع كل موديل،',
    'والملف ده لازم يفضل مع المشروع في أي نسخة تتنشر.',
    '',
  ];
  for (const [lic, items] of Object.entries(byLicence)) {
    lines.push(`## ${lic}`, '');
    for (const c of items) {
      lines.push(`- **${c.name}** — ${c.author}`);
      lines.push(`  ${c.credit_line}`);
      if (c.url) lines.push(`  ${c.url}`);
      if (c.licence_url) lines.push(`  الرخصة: ${c.licence_url}`);
    }
    lines.push('');
  }
  const sa = credits.filter((c) => /ShareAlike|Share-Alike/.test(c.licence));
  if (sa.length) {
    lines.push('## ملاحظة على المشاركة',
      '',
      'فيه موديلات برخصة ShareAlike، ومعناها إن أي عمل بيستخدمها لازم يترخص بنفس الرخصة.',
      `الموديلات دي: ${sa.map((c) => c.name).join('، ')}.`, '');
  }
  return lines.join('\n');
}

function download(name, text, type = 'text/markdown') {
  const a = document.createElement('a');
  a.href = URL.createObjectURL(new Blob([text], { type }));
  a.download = name; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}

// ------------------------------------------------------------------ chrome

function paintCats() {
  $('cats').innerHTML =
    `<button class="chip on" data-c="">الكل</button>` +
    CATEGORIES.map((c) => `<button class="chip" data-c="${c.slug}">${c.ar}</button>`).join('');
  $('cats').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    [...$('cats').children].forEach((x) => x.classList.toggle('on', x === b));
    state.category = b.dataset.c;
    state.cursor = '';
    load();
  });
}

function wire() {
  paintCats();
  if (state.q) $('q').value = state.q;
  paintSort();
  if (state.category) {
    [...$('cats').children].forEach((x) => x.classList.toggle('on', x.dataset.c === state.category));
  }
  const f = params.get('f');
  if (f) [...$('licenceFilters').children].forEach((x) => {
    x.classList.toggle('on', x.dataset.f === f || (f === 'cc0' && x.dataset.f === 'cc0'));
  });
  $('licenceFilters').addEventListener('click', (e) => {
    const b = e.target.closest('.chip'); if (!b) return;
    const f = b.dataset.f;
    [...$('licenceFilters').children].forEach((x) => x.classList.toggle('on', x === b));
    state.filters = {
      hideNC: f === 'hideNC', hideSA: f === 'hideSA', onlyCc0: f === 'cc0',
    };
    state.cursor = '';
    load();
  });
  $('sort').addEventListener('change', (e) => { state.sort = e.target.value; state.cursor = ''; load(); });
  const submit = () => {
    state.q = $('q').value.trim();
    state.sort = '';                 // back to relevance for the new query
    state.cursor = '';
    paintSort();
    load();
  };
  $('go').addEventListener('click', submit);
  $('q').addEventListener('keydown', (e) => { if (e.key === 'Enter') submit(); });
  $('more').addEventListener('click', () => load({ append: true }));
  $('retry').addEventListener('click', () => load());
  $('openAssets').addEventListener('click', () => {
    if (window.NawahStore?.openProjectAssets) window.NawahStore.openProjectAssets();
    else notice('أصول المشروع بتتفتح من جوّه التطبيق.');
  });
  $('creditsBtn').addEventListener('click', () => { $('creditsPanel').hidden = false; paintCredits(); });
  $('closeCredits').addEventListener('click', () => { $('creditsPanel').hidden = true; });
  $('exportCredits').addEventListener('click', () =>
    download('CREDITS.md', creditsMarkdown(state.credits)));
  $('closeDetail').addEventListener('click', closeDetail);
  $('detail').addEventListener('click', (e) => { if (e.target.id === 'detail') closeDetail(); });
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape') closeDetail(); });
  paintCredits();
}

wire();
load();
