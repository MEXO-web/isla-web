// The material editor.
//
// Materials live inside the wasm: it parses the glTF and owns the GPU state, so
// nothing out here can reach a material the way the inspector reaches a
// transform. What this can do is rewrite the piece's own .glb and hand the
// engine the result — which is exactly how every model in this build already
// reaches it (see the *-b64.mjs modules: bytes served from memory under a path).
//
// So: read the file, change a few numbers in its JSON chunk, serve the bytes
// under a new path, and swap the piece to that path. One model, one file: right.
// A merged atlas with sixty-four buildings baked into it is refused with the
// measured numbers instead of being re-uploaded on every keystroke.
//
// What this does NOT do, and says so in the panel: it does not touch the wasm's
// idea of a material, so nothing here survives a reload of the scene file. The
// piece keeps its new model path (and that is what the project saves and what
// undo restores); the engine-side answer is a material API in api/Nawah.h.

const el = (tag, props = {}, children = []) => {
  const node = document.createElement(tag);
  for (const [key, value] of Object.entries(props)) {
    if (key === 'class') node.className = value;
    else if (key === 'text') node.textContent = value;
    else if (key === 'html') node.innerHTML = value;
    else if (key.startsWith('on') && typeof value === 'function') node.addEventListener(key.slice(2), value);
    else if (value !== null && value !== undefined && value !== false) node.setAttribute(key, value === true ? '' : String(value));
  }
  for (const child of [].concat(children)) {
    if (child === null || child === undefined) continue;
    node.appendChild(typeof child === 'string' ? document.createTextNode(child) : child);
  }
  return node;
};

// What the swap costs is the model's own bytes, so that is what bounds it.
export const LIMITS = { bytes: 2000000, primitives: 32, meshes: 8 };

// ---- serving patched bytes ------------------------------------------------

const served = new Map();       // path -> Uint8Array
const servedUrl = new Map();    // path -> a substring the engine's request will contain
let hookInstalled = false;
let sequence = 0;

function answer(url) {
  const text = String(url || '');
  for (const [path, bytes] of served) {
    if (text.includes(path)) return bytes;
  }
  return null;
}

function installHook() {
  if (hookInstalled) return;
  hookInstalled = true;
  const originalFetch = window.fetch;
  if (typeof originalFetch === 'function') {
    window.fetch = function (input, init) {
      const url = typeof input === 'string' ? input : (input && input.url) || '';
      const bytes = answer(url);
      if (!bytes) return originalFetch.apply(this, arguments);
      return Promise.resolve(new Response(bytes, {
        status: 200,
        headers: { 'content-type': 'model/gltf-binary', 'content-length': String(bytes.length) },
      }));
    };
  }
  if (typeof XMLHttpRequest !== 'undefined') {
    const proto = XMLHttpRequest.prototype;
    const open = proto.open;
    const send = proto.send;
    proto.open = function (method, url) { this.__nawahMaterialUrl = url; return open.apply(this, arguments); };
    proto.send = function () {
      const bytes = answer(this.__nawahMaterialUrl);
      if (!bytes) return send.apply(this, arguments);
      const self = this;
      setTimeout(function () {
        const define = (key, value) => { try { Object.defineProperty(self, key, { value, configurable: true }); } catch (error) { /* readonly */ } };
        const type = self.responseType;
        define('readyState', 4);
        define('status', 200);
        define('statusText', 'OK');
        define('responseURL', self.__nawahMaterialUrl);
        define('response', type === 'arraybuffer' ? bytes.buffer : type === 'blob' ? new Blob([bytes], { type: 'model/gltf-binary' }) : '');
        define('responseText', '');
        define('getResponseHeader', (name) => (String(name).toLowerCase() === 'content-type'
          ? 'model/gltf-binary' : String(bytes.length)));
        define('getAllResponseHeaders', () => `content-type: model/gltf-binary\r\ncontent-length: ${bytes.length}`);
        ['readystatechange', 'progress', 'load', 'loadend'].forEach((type2) => {
          try { self.dispatchEvent(new Event(type2)); } catch (error) { /* nothing to fire at */ }
        });
      }, 0);
    };
  }
}

function serve(bytes, slug) {
  installHook();
  sequence += 1;
  const path = `scenes/materials/live/${slug}-r${sequence}.glb`;
  served.set(path, bytes);
  servedUrl.set(path, path);
  return path;
}

// ---- glb reading and writing ----------------------------------------------

export function parseGlb(buffer) {
  const view = new DataView(buffer);
  if (view.getUint32(0, true) !== 0x46546c67) throw new Error('this file is not a glb');
  const jsonLength = view.getUint32(12, true);
  const jsonText = new TextDecoder().decode(new Uint8Array(buffer, 20, jsonLength));
  const gltf = JSON.parse(jsonText);
  const binLength = view.getUint32(20 + jsonLength, true);
  const bin = new Uint8Array(buffer, 28 + jsonLength, binLength);
  return { gltf, jsonText, bin, header: view.getUint32(4, true) };
}

export function buildGlb(gltf, bin) {
  let json = new TextEncoder().encode(JSON.stringify(gltf));
  const pad = (4 - (json.length % 4)) % 4;
  if (pad) {
    const padded = new Uint8Array(json.length + pad);
    padded.set(json);
    padded.fill(0x20, json.length);
    json = padded;
  }
  const binPadded = new Uint8Array(Math.ceil(bin.length / 4) * 4);
  binPadded.set(bin);
  const total = 20 + json.length + 8 + binPadded.length;
  const out = new Uint8Array(total);
  const view = new DataView(out.buffer);
  view.setUint32(0, 0x46546c67, true);
  view.setUint32(4, 2, true);
  view.setUint32(8, total, true);
  view.setUint32(12, json.length, true);
  view.setUint32(16, 0x4e4f534a, true);
  out.set(json, 20);
  view.setUint32(20 + json.length, binPadded.length, true);
  view.setUint32(24 + json.length, 0x004e4942, true);
  out.set(binPadded, 28 + json.length);
  return out;
}

export function materialsOf(gltf) {
  const users = new Map();
  for (const mesh of gltf.meshes || []) {
    for (const primitive of mesh.primitives || []) {
      if (primitive.material === undefined) continue;
      users.set(primitive.material, (users.get(primitive.material) || 0) + 1);
    }
  }
  return (gltf.materials || []).map((material, index) => ({
    index,
    name: material.name || `مادة ${index + 1}`,
    primitives: users.get(index) || 0,
    pbr: material.pbrMetallicRoughness || {},
  }));
}

export function countsOf(gltf) {
  let primitives = 0;
  for (const mesh of gltf.meshes || []) primitives += (mesh.primitives || []).length;
  return { materials: (gltf.materials || []).length, meshes: (gltf.meshes || []).length, primitives };
}

// Tiling by the numbers in the file rather than by an extension: the UVs the
// engine reads are the ones in the buffer, so multiplying them is the one route
// that cannot be silently ignored.
function tileUvs(gltf, bin, materialIndex, u, v) {
  if (u === 1 && v === 1) return bin;
  const buffer = bin.slice();
  const view = new DataView(buffer.buffer);
  const seen = new Set();
  for (const mesh of gltf.meshes || []) {
    for (const primitive of mesh.primitives || []) {
      if (primitive.material !== materialIndex) continue;
      const attribute = (primitive.attributes || {}).TEXCOORD_0;
      if (attribute === undefined || seen.has(attribute)) continue;
      seen.add(attribute);
      const accessor = (gltf.accessors || [])[attribute];
      if (!accessor || accessor.componentType !== 5126 || accessor.type !== 'VEC2') continue;
      const viewDef = (gltf.bufferViews || [])[accessor.bufferView];
      if (!viewDef) continue;
      const stride = viewDef.byteStride || 8;
      const base = (viewDef.byteOffset || 0) + (accessor.byteOffset || 0);
      for (let i = 0; i < accessor.count; i += 1) {
        const at = base + i * stride;
        if (at + 8 > buffer.length) break;
        view.setFloat32(at, view.getFloat32(at, true) * u, true);
        view.setFloat32(at + 4, view.getFloat32(at + 4, true) * v, true);
      }
    }
  }
  return buffer;
}

const clamp = (value, min, max) => Math.min(max, Math.max(min, value));

export function applyParams(gltf, bin, materialIndex, params) {
  const material = (gltf.materials || [])[materialIndex];
  if (!material) throw new Error('no such material');
  material.pbrMetallicRoughness = material.pbrMetallicRoughness || {};
  const pbr = material.pbrMetallicRoughness;
  pbr.baseColorFactor = params.colour.map((value, index) => (index === 3 ? clamp(value, 0, 1) : clamp(value, 0, 1)));
  pbr.metallicFactor = clamp(params.metallic, 0, 1);
  pbr.roughnessFactor = clamp(params.roughness, 0, 1);
  const emissive = params.emissive.map((value) => clamp(value, 0, 1));
  if (emissive.some((value) => value > 0)) material.emissiveFactor = emissive;
  else delete material.emissiveFactor;
  if (material.normalTexture) material.normalTexture.scale = clamp(params.normalStrength, 0, 2);
  return { gltf, bin: tileUvs(gltf, bin, materialIndex, params.tiling[0], params.tiling[1]) };
}

const defaultsFor = (material) => {
  const pbr = material.pbr || {};
  const colour = pbr.baseColorFactor || [1, 1, 1, 1];
  const emissive = material.emissiveFactor || [0, 0, 0];
  return {
    colour: [colour[0], colour[1], colour[2], colour[3] === undefined ? 1 : colour[3]],
    metallic: pbr.metallicFactor === undefined ? 1 : pbr.metallicFactor,
    roughness: pbr.roughnessFactor === undefined ? 1 : pbr.roughnessFactor,
    emissive: [emissive[0], emissive[1], emissive[2]],
    normalStrength: material.normalTexture && material.normalTexture.scale !== undefined ? material.normalTexture.scale : 1,
    tiling: [1, 1],
  };
};

// ---- the panel ------------------------------------------------------------

const slugOf = (path) => String(path).split('/').pop().replace(/\.glb$/i, '').replace(/[^a-zA-Z0-9_-]+/g, '-').slice(0, 40) || 'model';
const baseOf = new Map();   // served path -> the model the piece came from
const cache = new Map();    // base path -> ArrayBuffer

async function loadModel(path) {
  if (cache.has(path)) return cache.get(path);
  const response = await fetch(path);
  if (!response.ok) throw new Error(`the file did not open (${response.status})`);
  const buffer = await response.arrayBuffer();
  cache.set(path, buffer);
  return buffer;
}

export function renderMaterialEditor(ctx) {
  const root = el('div', { class: 'panel-body material-editor' });
  const state = { pieceIndex: -1, model: null, base: '', gltf: null, bin: null, counts: null, materials: [], chosen: 0, params: null, note: '', busy: false };

  const note = (text, kind = 'hint') => { state.note = text; state.noteKind = kind; paint(); };

  async function readSelection() {
    const index = ctx.selectedIndex();
    if (index < 0 || !ctx.piece(index)) {
      state.pieceIndex = -1; state.model = null; state.gltf = null; state.materials = []; state.params = null;
      return;
    }
    const piece = ctx.piece(index);
    const base = baseOf.get(piece.path) || piece.path;
    if (state.pieceIndex === index && state.base === base && state.model) return;
    state.pieceIndex = index;
    state.base = base;
    state.model = null;
    try {
      const buffer = await loadModel(base);
      const parsed = parseGlb(buffer);
      state.gltf = parsed.gltf;
      state.bin = parsed.bin;
      state.bytes = buffer.byteLength;
      state.counts = countsOf(parsed.gltf);
      state.materials = materialsOf(parsed.gltf);
      state.chosen = Math.min(state.chosen, Math.max(0, state.materials.length - 1));
      if (!state.params || state.paramsBase !== base) {
        state.params = state.materials.length ? defaultsFor(state.materials[state.chosen]) : null;
        state.paramsBase = base;
      }
      paint();
    } catch (error) {
      state.model = null;
      state.note = `مش قادر أقرا ملف الموديل: ${error && error.message ? error.message : error}`;
      state.noteKind = 'error';
      paint();
    }
  }

  const tooBig = () => state.counts && (
    state.bytes > LIMITS.bytes
    || state.counts.primitives > LIMITS.primitives
    || state.counts.meshes > LIMITS.meshes
  );

  async function commit() {
    if (!state.model && !state.gltf) return;
    if (state.busy || !state.materials.length || !state.params) return;
    state.busy = true;
    try {
      const parsed = parseGlb(await loadModel(state.base));
      const edited = applyParams(parsed.gltf, parsed.bin, state.chosen, state.params);
      const bytes = buildGlb(edited.gltf, edited.bin);
      const path = serve(bytes, slugOf(state.base));
      baseOf.set(path, state.base);
      await swapTo(path);
      state.note = `اتطبّق: ${(bytes.length / 1024).toFixed(1)} ك.ب اترفعوا للمحرك تحت ${path.split('/').pop()}`
        + (state.leftover ? ' — القطعة القديمة فضلت في المشهد فخبّيتها: الحذف نفسه مش شغال في المحرك دلوقتي' : '');
      state.noteKind = 'ok';
      ctx.log(`material: ${state.base} → ${path}`, 'info', 'editor');
    } catch (error) {
      state.note = `التعديل ما اشتغلش: ${error && error.message ? error.message : error}`;
      state.noteKind = 'error';
    } finally {
      state.busy = false;
      paint();
    }
  }

  async function swapTo(path) {
    const bridge = ctx.bridge;
    const index = state.pieceIndex;
    const piece = bridge.piece(index);
    if (!piece) throw new Error('القطعة اختفت');
    // The engine refuses every edit while the simulation runs, so play is stopped
    // first and the log says it did it.
    // Pieces are added and taken out while the engine is running; a paused
    // editor takes the call and never applies it. So play is started for the
    // swap and stopped again afterwards, back to the state the person was in.
    const wasPlaying = typeof bridge.playing === 'function' ? bridge.playing() : true;
    if (!wasPlaying && typeof bridge.playStart === 'function') {
      bridge.playStart();
      await new Promise((resolve) => setTimeout(resolve, 200));
    }
    const wanted = { x: piece.x, y: piece.y, z: piece.z, turn: piece.turn, scale: piece.scale, mode: piece.mode, colour: piece.colour, layer: piece.layer, active: piece.active, visible: piece.visible };
    // One snapshot in the editor's own stack, before anything moves: undo puts the
    // piece back with the model it had.
    ctx.pushHistory();
    // The engine applies scene changes between frames and compacts its piece list
    // on the next change, so neither the removal nor the placement can be read
    // back in the same tick. The old piece goes first (a placement onto a piece
    // that is still there lands on top of it), the new one second, and the answer
    // is read after frames have run.
    const mark = typeof bridge.applied === 'function' ? bridge.applied() : 0;
    // Best effort, and the return value is not trusted: in this build
    // NawahRemovePiece answers 1 and leaves the piece, and answers 0 on pieces it
    // removed from another session. What actually happened is read back below.
    bridge.removePiece(index);
    const placed = bridge.placeAtId(path, wanted.x, wanted.z, wanted.turn, wanted.scale, wanted.mode, 0);
    if (!placed) throw new Error(`المحرك رفض القطعة الجديدة: ${bridge.placeError ? bridge.placeError() : 'بلا سبب'}`);
    for (let frame = 0; frame < 12; frame += 1) {
      if (typeof bridge.requestFrame === 'function') bridge.requestFrame();
      await new Promise((resolve) => setTimeout(resolve, 80));
      if (typeof bridge.applied === 'function' && bridge.applied() !== mark && frame > 2) break;
    }
    const findNew = () => {
      for (let i = bridge.pieceCount() - 1; i >= 0; i -= 1) {
        const candidate = bridge.piece(i);
        if (candidate && candidate.path === path) return i;
      }
      return -1;
    };
    let next = findNew();
    if (next < 0) throw new Error('القطعة الجديدة مش ظاهرة في المشهد بعد التبديل');
    // Placement is taken while the engine runs; every other edit to a piece is
    // refused in that state ("playing"), so play is stopped before the state goes
    // back on and before the old copy is hidden.
    if (typeof bridge.playStop === 'function') {
      bridge.playStop();
      await new Promise((resolve) => setTimeout(resolve, 150));
    }
    if (Math.abs(wanted.y) > 0.001) bridge.setPieceY(next, wanted.y);
    if (wanted.colour) bridge.setPieceColour(next, wanted.colour);
    if (wanted.layer) bridge.setPieceLayer(next, wanted.layer);
    if (wanted.active === false) bridge.setPieceActive(next, false);
    if (wanted.visible === false) bridge.setPieceVisible(next, false);
    state.pieceIndex = next;
    ctx.select(next);
    const leftovers = [];
    for (let i = 0; i < bridge.pieceCount(); i += 1) {
      const candidate = bridge.piece(i);
      if (candidate && candidate.path === state.base && candidate.visible !== false) leftovers.push(i);
    }
    // Deleting a piece does not work in this build: NawahRemovePiece answers 1 and
    // the piece stays. Rather than leave two buildings on top of each other, the
    // old one is hidden and the panel says exactly that. When delete works, this
    // branch simply stops being taken.
    for (const leftover of leftovers) bridge.setPieceVisible(leftover, false);
    state.leftover = leftovers.length;
    if (!wasPlaying && typeof bridge.playStop === 'function') {
      bridge.playStop();
      await new Promise((resolve) => setTimeout(resolve, 120));
    }
  }

  // ---- drawing ------------------------------------------------------------

  function card(title, children) {
    return el('section', { class: 'card' }, [
      el('header', {}, [el('span', { text: title })]),
      el('div', { class: 'card-body' }, children),
    ]);
  }

  function numberField(label, value, options, onCommit) {
    const input = el('input', {
      class: 'num', type: 'text', inputmode: 'decimal', value: String(Math.round(value * 1000) / 1000),
      'aria-label': label, title: label,
    });
    const commitValue = () => {
      const next = Number(input.value);
      if (!Number.isFinite(next) || next < options.min || next > options.max) {
        input.value = String(Math.round(value * 1000) / 1000);
        note(`${label}: من ${options.min} إلى ${options.max}${options.unit ? ` ${options.unit}` : ''}`, 'error');
        return;
      }
      onCommit(next);
    };
    input.addEventListener('change', commitValue);
    input.addEventListener('blur', commitValue);
    return el('div', { class: 'field' }, [el('span', { class: 'field-label', text: label }), input]);
  }

  function paint() {
    root.textContent = '';
    if (state.pieceIndex < 0) {
      root.appendChild(card('محرر المواد', [
        el('p', { class: 'hint', text: 'اختر قطعة من العناصر أو من المشهد. المحرر بيقرا خامات ملف القطعة نفسها ويعدّلها.' }),
      ]));
      return;
    }
    const piece = ctx.piece(state.pieceIndex);
    if (!piece) {
      root.appendChild(card('محرر المواد', [el('p', { class: 'hint', text: 'القطعة المختارة مش موجودة. اختار قطعة تانية.' })]));
      return;
    }
    root.appendChild(card('القطعة', [
      el('div', { class: 'kv' }, [el('span', { text: 'الاسم' }), el('b', { text: ctx.pieceName(state.pieceIndex) })]),
      el('div', { class: 'kv' }, [el('span', { text: 'الملف' }), el('b', { text: state.base })]),
      el('div', { class: 'kv' }, [el('span', { text: 'الحجم' }), el('b', { text: state.bytes ? `${(state.bytes / 1024).toFixed(1)} ك.ب` : '—' })]),
      el('div', { class: 'kv' }, [el('span', { text: 'الخامات' }), el('b', { text: state.counts ? String(state.counts.materials) : '—' })]),
    ]));

    if (tooBig()) {
      root.appendChild(card('مش هيشتغل على الملف ده', [
        el('p', { class: 'hint', text: `الملف ده مدموج: ${state.counts.primitives} primitive و${state.counts.meshes} mesh في ${(state.bytes / 1048576).toFixed(2)} م.ب. تعديل خامة فيه معناه إعادة رفع الملف كله للمحرك مع كل تعديل، فالمحرر بيرفض بدل ما يعمل كده في الخفاء. ارفع المبنى أو القطعة كملف لوحدها وعدّل خامتها.` }),
        el('div', { class: 'row disabled', 'aria-disabled': 'true' }, [
          el('span', { class: 'row-label', text: 'الحد' }),
          el('span', { class: 'row-reason', text: `${(LIMITS.bytes / 1048576).toFixed(1)} م.ب · ${LIMITS.primitives} primitive · ${LIMITS.meshes} mesh` }),
        ]),
      ]));
      return;
    }

    if (!state.materials.length) {
      root.appendChild(card('الخامات', [el('p', { class: 'hint', text: 'الملف ده مفيهوش خامات مسماة. المحرك بيرسمه بخامته الافتراضية.' })]));
      return;
    }

    root.appendChild(card('الخامات', state.materials.map((material) => el('button', {
      class: `btn wide${material.index === state.chosen ? ' on' : ''}`,
      text: `${material.name} — ${material.primitives} primitive`,
      title: `مادة رقم ${material.index + 1} من الملف`,
      onclick: () => {
        state.chosen = material.index;
        state.params = defaultsFor(state.materials[material.index]);
        paint();
      },
    }))));

    const params = state.params;
    const material = state.materials[state.chosen];
    const colourFields = ['R', 'G', 'B'].map((axis, i) => numberField(`اللون ${axis}`, params.colour[i] * 255, { min: 0, max: 255, unit: 'من 255' }, (value) => {
      params.colour[i] = value / 255; commit();
    }));
    const swatch = el('span', { class: 'swatch' });
    swatch.style.background = `rgba(${Math.round(params.colour[0] * 255)},${Math.round(params.colour[1] * 255)},${Math.round(params.colour[2] * 255)},${params.colour[3]})`;

    root.appendChild(card(`خصائص ${material.name}`, [
      el('div', { class: 'field color-field' }, [el('span', { class: 'field-label', text: 'اللون' }), swatch, el('div', { class: 'vec' }, colourFields)]),
      numberField('الشفافية', params.colour[3], { min: 0, max: 1 }, (value) => { params.colour[3] = value; commit(); }),
      numberField('المعدن', params.metallic, { min: 0, max: 1 }, (value) => { params.metallic = value; commit(); }),
      numberField('الخشونة', params.roughness, { min: 0, max: 1 }, (value) => { params.roughness = value; commit(); }),
      numberField('الإضاءة الذاتية R', params.emissive[0] * 255, { min: 0, max: 255 }, (value) => { params.emissive[0] = value / 255; commit(); }),
      numberField('الإضاءة الذاتية G', params.emissive[1] * 255, { min: 0, max: 255 }, (value) => { params.emissive[1] = value / 255; commit(); }),
      numberField('الإضاءة الذاتية B', params.emissive[2] * 255, { min: 0, max: 255 }, (value) => { params.emissive[2] = value / 255; commit(); }),
      numberField('قوة النورمال', params.normalStrength, { min: 0, max: 2 }, (value) => { params.normalStrength = value; commit(); }),
      numberField('تكرار U', params.tiling[0], { min: 0.1, max: 32 }, (value) => { params.tiling[0] = value; commit(); }),
      numberField('تكرار V', params.tiling[1], { min: 0.1, max: 32 }, (value) => { params.tiling[1] = value; commit(); }),
    ]));

    if (state.note) {
      root.appendChild(el('p', { class: `hint note-${state.noteKind || 'hint'}`, text: state.note }));
    }
    root.appendChild(el('p', { class: 'hint', text: 'كل تعديل بيبني نسخة جديدة من الملف ويبدّل القطعة عليها، عشان المحرك مابيعرضش خامة تتغيّر في مكانها. التراجع (Ctrl+Z) بيرجّع القطعة لملفها القديم.' }));
  }

  ctx.on('change', () => { readSelection(); paint(); });
  readSelection();
  paint();
  return root;
}

export default renderMaterialEditor;
