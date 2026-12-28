// nawah/graph.mjs - the visual node graph: nodes, wires, a compiler, and a
// live preview surface.
//
// The interface and the compiler are separate from the thing that draws the
// result. Nothing below the "backend" line knows about WebGL, and nothing in
// the editor knows what draws the shader. The editor hands the compiler a
// graph, the compiler hands back GLSL, and the attached backend decides what
// to do with it.
//
// The default backend draws a sphere with WebGL2 inside this module, because
// the engine exposes no material or shader hook: its C surface (see
// editor/bridge.mjs) has pieces, cameras, lights, nodes and colours, and no
// SetMaterial or SetShader. A backend that draws on the engine's own meshes
// implements the same three methods (attach, update, sample) and everything
// above it stays as it is.
//
// Nothing here imports anything. Loading this file self-mounts the panel.

const PORT_DEFAULT = { float: '0.0', vec2: 'vec2(0.0)', vec3: 'vec3(0.0)' };

const clamp01 = (v) => (v < 0 ? 0 : v > 1 ? 1 : v);
const num = (v, fallback) => (Number.isFinite(+v) ? +v : fallback);

function hexToRgb(hex) {
  const s = String(hex || '').trim().replace(/^#/, '');
  const full = s.length === 3 ? s[0] + s[0] + s[1] + s[1] + s[2] + s[2] : s;
  if (!/^[0-9a-f]{6}$/i.test(full)) return [0.2, 0.8, 0.75];
  return [parseInt(full.slice(0, 2), 16) / 255, parseInt(full.slice(2, 4), 16) / 255, parseInt(full.slice(4, 6), 16) / 255];
}

function rgbToHex(r, g, b) {
  const one = (v) => Math.max(0, Math.min(255, Math.round(v * 255))).toString(16).padStart(2, '0');
  return '#' + one(r) + one(g) + one(b);
}

const vec3Literal = (hex) => { const c = hexToRgb(hex); return 'vec3(' + c.map((v) => v.toFixed(4)).join(', ') + ')'; };

// The node table. Every node declares its ports and how to emit one GLSL line
// that assigns its output variable from its input variables.
const NODE_TYPES = {
  uv: {
    title: 'UV', group: 'input', inputs: [], outputs: [{ id: 'uv', type: 'vec2' }],
    emit: (v) => 'vec2 ' + v + ' = vUv;',
  },
  time: {
    title: 'Time', group: 'input', inputs: [], outputs: [{ id: 't', type: 'float' }],
    emit: (v) => 'float ' + v + ' = uTime;',
  },
  value: {
    title: 'Value', group: 'input', inputs: [], outputs: [{ id: 'v', type: 'float' }],
    values: { v: 0.5 }, fields: [{ key: 'v', label: 'value', kind: 'range', min: 0, max: 4, step: 0.01 }],
    emit: (v, node) => 'float ' + v + ' = ' + num(node.values.v, 0.5).toFixed(4) + ';',
  },
  color: {
    title: 'Color', group: 'input', inputs: [], outputs: [{ id: 'c', type: 'vec3' }],
    values: { c: '#35e0cc' }, fields: [{ key: 'c', label: 'rgb', kind: 'color' }],
    emit: (v, node) => 'vec3 ' + v + ' = ' + vec3Literal(node.values.c) + ';',
  },
  noise: {
    title: 'Noise', group: 'texture', inputs: [{ id: 'uv', type: 'vec2' }], outputs: [{ id: 'n', type: 'float' }],
    emit: (v, node, ins) => 'float ' + v + ' = nawahFbm(' + ins.uv + ' * 4.0);',
  },
  fresnel: {
    title: 'Fresnel', group: 'texture', inputs: [{ id: 'k', type: 'float', def: '2.0' }], outputs: [{ id: 'f', type: 'float' }],
    emit: (v, node, ins) => 'float ' + v + ' = pow(1.0 - clamp(dot(normalize(vNormal), normalize(uEye - vPos)), 0.0, 1.0), max(' + ins.k + ', 0.05));',
  },
  add: {
    title: 'Add', group: 'math', inputs: [{ id: 'a', type: 'float' }, { id: 'b', type: 'float', def: '0.25' }], outputs: [{ id: 'r', type: 'float' }],
    emit: (v, node, ins) => 'float ' + v + ' = ' + ins.a + ' + ' + ins.b + ';',
  },
  mul: {
    title: 'Multiply', group: 'math', inputs: [{ id: 'a', type: 'float' }, { id: 'b', type: 'float', def: '1.0' }], outputs: [{ id: 'r', type: 'float' }],
    emit: (v, node, ins) => 'float ' + v + ' = ' + ins.a + ' * ' + ins.b + ';',
  },
  mix: {
    title: 'Mix', group: 'math',
    inputs: [{ id: 'a', type: 'vec3' }, { id: 'b', type: 'vec3', def: 'vec3(0.10, 0.16, 0.24)' }, { id: 't', type: 'float', def: '0.5' }],
    outputs: [{ id: 'r', type: 'vec3' }],
    emit: (v, node, ins) => 'vec3 ' + v + ' = mix(' + ins.a + ', ' + ins.b + ', clamp(' + ins.t + ', 0.0, 1.0));',
  },
  output: {
    title: 'Output', group: 'out', inputs: [{ id: 'color', type: 'vec3' }], outputs: [], terminal: true,
  },
};

const TYPE_COLOR = { float: '#f0a04b', vec2: '#35e0cc', vec3: '#8ad1ff' };

const PRELUDE = [
  'float nawahHash(vec2 p) {',
  '  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);',
  '}',
  'float nawahNoise(vec2 p) {',
  '  vec2 i = floor(p); vec2 f = fract(p);',
  '  vec2 u = f * f * (3.0 - 2.0 * f);',
  '  float a = nawahHash(i);',
  '  float b = nawahHash(i + vec2(1.0, 0.0));',
  '  float c = nawahHash(i + vec2(0.0, 1.0));',
  '  float d = nawahHash(i + vec2(1.0, 1.0));',
  '  return mix(mix(a, b, u.x), mix(c, d, u.x), u.y);',
  '}',
  'float nawahFbm(vec2 p) {',
  '  float s = 0.0; float a = 0.5;',
  '  for (int i = 0; i < 4; i++) { s += a * nawahNoise(p); p *= 2.03; a *= 0.5; }',
  '  return s;',
  '}',
].join('\n');

// Compile a graph to a fragment shader. Pure: same graph in, same source out.
// Returns { ok, error, fragment, order } and never throws.
function compileGraph(graph) {
  const byId = new Map(graph.nodes.map((n) => [n.id, n]));
  const out = graph.nodes.find((n) => n.type === 'output');
  if (!out) return { ok: false, error: 'no Output node in the graph' };

  const order = [];
  const state = new Map();
  const walk = (node) => {
    const s = state.get(node.id);
    if (s === 1) return true;
    if (s === 0) return false;
    state.set(node.id, 0);
    const type = NODE_TYPES[node.type];
    if (!type) { state.set(node.id, 1); order.push(node); return true; }
    for (const port of type.inputs) {
      const wire = graph.wires.find((w) => w.to.node === node.id && w.to.port === port.id);
      if (!wire) continue;
      const src = byId.get(wire.from.node);
      if (!src) continue;
      const srcType = NODE_TYPES[src.type];
      const outPort = srcType && srcType.outputs.find((p) => p.id === wire.from.port);
      if (!outPort || outPort.type !== port.type) continue;
      if (!walk(src)) return false;
    }
    state.set(node.id, 1);
    order.push(node);
    return true;
  };
  if (!walk(out)) return { ok: false, error: 'the graph has a cycle' };

  const varOf = new Map();
  order.forEach((node, i) => varOf.set(node.id, 'n' + i));
  const lines = [];
  for (const node of order) {
    const type = NODE_TYPES[node.type];
    if (!type || !type.emit) continue;
    const ins = {};
    for (const port of type.inputs) {
      const wire = graph.wires.find((w) => w.to.node === node.id && w.to.port === port.id);
      const src = wire && byId.get(wire.from.node);
      const usable = src && varOf.has(src.id) &&
        (NODE_TYPES[src.type].outputs.find((p) => p.id === wire.from.port) || {}).type === port.type;
      ins[port.id] = usable ? varOf.get(src.id) : (port.def || PORT_DEFAULT[port.type]);
    }
    lines.push('  ' + type.emit(varOf.get(node.id), node, ins));
  }

  const outWire = graph.wires.find((w) => w.to.node === out.id && w.to.port === 'color');
  const outSrc = outWire && byId.get(outWire.from.node);
  const outVar = outSrc && varOf.has(outSrc.id) &&
    (NODE_TYPES[outSrc.type].outputs.find((p) => p.id === outWire.from.port) || {}).type === 'vec3'
    ? varOf.get(outSrc.id) : 'vec3(0.0)';

  const fragment = [
    '#version 300 es',
    'precision highp float;',
    'in vec2 vUv; in vec3 vNormal; in vec3 vPos;',
    'uniform float uTime; uniform vec3 uEye;',
    'out vec4 fragColor;',
    PRELUDE,
    'void main() {',
    ...lines,
    '  vec3 base = ' + outVar + ';',
    '  vec3 N = normalize(vNormal);',
    '  vec3 L = normalize(vec3(0.45, 0.85, 0.5));',
    '  float diff = max(dot(N, L), 0.0);',
    '  float rim = pow(1.0 - clamp(dot(N, normalize(uEye - vPos)), 0.0, 1.0), 2.0);',
    '  vec3 c = base * (0.32 + 0.85 * diff) + vec3(rim * 0.28);',
    '  fragColor = vec4(pow(c, vec3(1.0 / 2.2)), 1.0);',
    '}',
  ].join('\n');

  return { ok: true, error: '', fragment, order: order.map((n) => n.id) };
}

// ---- backend ------------------------------------------------------------
// A backend is three methods: attach(host) builds whatever it needs inside
// host, update(compiled) takes a compiled graph, sample() returns the colour
// the backend is showing right now as [r, g, b] in 0..1. The editor uses
// nothing else, so a wasm-side backend would replace this function alone.

const VS_SRC = [
  '#version 300 es',
  'precision highp float;',
  'in vec3 aPos; in vec3 aNormal; in vec2 aUv;',
  'uniform mat4 uProj; uniform mat4 uView; uniform mat4 uModel;',
  'out vec2 vUv; out vec3 vNormal; out vec3 vPos;',
  'void main() {',
  '  vec4 world = uModel * vec4(aPos, 1.0);',
  '  vPos = world.xyz;',
  '  vUv = aUv;',
  '  vNormal = mat3(uModel) * aNormal;',
  '  gl_Position = uProj * uView * world;',
  '}',
].join('\n');

function mat4() { return new Float32Array(16); }

function perspective(out, fovy, aspect, near, far) {
  const f = 1 / Math.tan(fovy / 2);
  out.fill(0);
  out[0] = f / aspect; out[5] = f; out[11] = -1;
  out[10] = (far + near) / (near - far); out[14] = (2 * far * near) / (near - far);
  return out;
}

function lookAt(out, eye, center, up) {
  let z0 = eye[0] - center[0], z1 = eye[1] - center[1], z2 = eye[2] - center[2];
  let len = Math.hypot(z0, z1, z2) || 1; z0 /= len; z1 /= len; z2 /= len;
  let x0 = up[1] * z2 - up[2] * z1, x1 = up[2] * z0 - up[0] * z2, x2 = up[0] * z1 - up[1] * z0;
  len = Math.hypot(x0, x1, x2) || 1; x0 /= len; x1 /= len; x2 /= len;
  const y0 = z1 * x2 - z2 * x1, y1 = z2 * x0 - z0 * x2, y2 = z0 * x1 - z1 * x0;
  out[0] = x0; out[1] = y0; out[2] = z0; out[3] = 0;
  out[4] = x1; out[5] = y1; out[6] = z1; out[7] = 0;
  out[8] = x2; out[9] = y2; out[10] = z2; out[11] = 0;
  out[12] = -(x0 * eye[0] + x1 * eye[1] + x2 * eye[2]);
  out[13] = -(y0 * eye[0] + y1 * eye[1] + y2 * eye[2]);
  out[14] = -(z0 * eye[0] + z1 * eye[1] + z2 * eye[2]);
  out[15] = 1;
  return out;
}

function modelMatrix(angle) {
  const c = Math.cos(angle), s = Math.sin(angle);
  const m = mat4();
  m[0] = c; m[2] = -s; m[5] = 1; m[8] = s; m[10] = c; m[15] = 1;
  return m;
}

function makeSphere(segU, segV) {
  const pos = [], nor = [], uv = [], idx = [];
  for (let y = 0; y <= segV; y++) {
    const v = y / segV, theta = v * Math.PI;
    for (let x = 0; x <= segU; x++) {
      const u = x / segU, phi = u * Math.PI * 2;
      const px = Math.sin(theta) * Math.cos(phi), py = Math.cos(theta), pz = Math.sin(theta) * Math.sin(phi);
      pos.push(px, py, pz); nor.push(px, py, pz); uv.push(u, 1 - v);
    }
  }
  for (let y = 0; y < segV; y++) {
    for (let x = 0; x < segU; x++) {
      const a = y * (segU + 1) + x, b = a + segU + 1;
      idx.push(a, b, a + 1, b, b + 1, a + 1);
    }
  }
  return { pos: new Float32Array(pos), nor: new Float32Array(nor), uv: new Float32Array(uv), idx: new Uint16Array(idx) };
}

function createPreviewBackend() {
  let canvas = null, gl = null, program = null, vs = null;
  let buffers = null, loc = {}, error = '', fragSource = '';
  let started = 0, raf = 0;

  const compileShader = (type, src) => {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      const log = gl.getShaderInfoLog(sh) || 'shader compile failed';
      gl.deleteShader(sh);
      throw new Error(log.split('\n').slice(0, 2).join(' '));
    }
    return sh;
  };

  const build = (fragmentSource) => {
    const fs = compileShader(gl.FRAGMENT_SHADER, fragmentSource);
    const prog = gl.createProgram();
    gl.attachShader(prog, vs);
    gl.attachShader(prog, fs);
    gl.linkProgram(prog);
    gl.deleteShader(fs);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) {
      const log = gl.getProgramInfoLog(prog) || 'link failed';
      gl.deleteProgram(prog);
      throw new Error(log.split('\n').slice(0, 2).join(' '));
    }
    if (program) gl.deleteProgram(program);
    program = prog;
    loc = {
      aPos: gl.getAttribLocation(prog, 'aPos'),
      aNormal: gl.getAttribLocation(prog, 'aNormal'),
      aUv: gl.getAttribLocation(prog, 'aUv'),
      uProj: gl.getUniformLocation(prog, 'uProj'),
      uView: gl.getUniformLocation(prog, 'uView'),
      uModel: gl.getUniformLocation(prog, 'uModel'),
      uTime: gl.getUniformLocation(prog, 'uTime'),
      uEye: gl.getUniformLocation(prog, 'uEye'),
    };
  };

  const resize = () => {
    if (!canvas || !gl) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.round(canvas.clientWidth * dpr));
    const h = Math.max(1, Math.round(canvas.clientHeight * dpr));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    gl.viewport(0, 0, canvas.width, canvas.height);
  };

  const draw = () => {
    if (!gl || !program || !buffers) return;
    resize();
    const t = (performance.now() - started) / 1000;
    gl.clearColor(0.03, 0.05, 0.07, 1);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.enable(gl.DEPTH_TEST);
    gl.useProgram(program);

    const proj = perspective(mat4(), 0.72, canvas.width / Math.max(1, canvas.height), 0.1, 40);
    const eye = [0, 0, 2.55];
    const view = lookAt(mat4(), eye, [0, 0, 0], [0, 1, 0]);
    const model = modelMatrix(t * 0.55);

    gl.uniformMatrix4fv(loc.uProj, false, proj);
    gl.uniformMatrix4fv(loc.uView, false, view);
    gl.uniformMatrix4fv(loc.uModel, false, model);
    if (loc.uTime) gl.uniform1f(loc.uTime, t);
    if (loc.uEye) gl.uniform3f(loc.uEye, eye[0], eye[1], eye[2]);

    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.pos);
    gl.enableVertexAttribArray(loc.aPos);
    gl.vertexAttribPointer(loc.aPos, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.nor);
    gl.enableVertexAttribArray(loc.aNormal);
    gl.vertexAttribPointer(loc.aNormal, 3, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uv);
    gl.enableVertexAttribArray(loc.aUv);
    gl.vertexAttribPointer(loc.aUv, 2, gl.FLOAT, false, 0, 0);
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.idx);
    gl.drawElements(gl.TRIANGLES, buffers.count, gl.UNSIGNED_SHORT, 0);
  };

  const loop = () => { draw(); raf = requestAnimationFrame(loop); };

  return {
    name: 'webgl2-preview',
    attach(host) {
      canvas = document.createElement('canvas');
      canvas.className = 'nw-graph-preview';
      host.appendChild(canvas);
      gl = canvas.getContext('webgl2', { antialias: true, preserveDrawingBuffer: true });
      if (!gl) { error = 'this browser has no WebGL2'; return; }
      try {
        vs = compileShader(gl.VERTEX_SHADER, VS_SRC);
      } catch (e) { error = 'vertex shader: ' + e.message; return; }
      const mesh = makeSphere(48, 32);
      buffers = {
        pos: gl.createBuffer(), nor: gl.createBuffer(), uv: gl.createBuffer(), idx: gl.createBuffer(),
        count: mesh.idx.length,
      };
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.pos); gl.bufferData(gl.ARRAY_BUFFER, mesh.pos, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.nor); gl.bufferData(gl.ARRAY_BUFFER, mesh.nor, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ARRAY_BUFFER, buffers.uv); gl.bufferData(gl.ARRAY_BUFFER, mesh.uv, gl.STATIC_DRAW);
      gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, buffers.idx); gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, mesh.idx, gl.STATIC_DRAW);
      started = performance.now();
      if (raf) cancelAnimationFrame(raf);
      raf = requestAnimationFrame(loop);
    },
    update(compiled) {
      if (!gl || !vs) return false;
      if (!compiled || !compiled.ok) { error = compiled ? compiled.error : 'nothing to compile'; return false; }
      if (compiled.fragment === fragSource) return true;
      try {
        build(compiled.fragment);
        fragSource = compiled.fragment;
        error = '';
        return true;
      } catch (e) {
        error = e.message;
        return false;
      }
    },
    sample() {
      if (!gl || !program) return [0, 0, 0];
      draw();
      const px = new Uint8Array(4);
      gl.readPixels(Math.floor(canvas.width / 2), Math.floor(canvas.height / 2), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px);
      return [px[0] / 255, px[1] / 255, px[2] / 255];
    },
    error() { return error; },
    dispose() { if (raf) cancelAnimationFrame(raf); raf = 0; if (canvas) canvas.remove(); canvas = null; gl = null; program = null; },
  };
}

// ---- the editor ---------------------------------------------------------
// A 2D canvas: nodes you drag, ports you drag a wire between, a wheel to zoom.
// It draws the graph and hands it to the compiler. It never touches WebGL.

const NODE_W = 150;
const HEAD_H = 24;
const ROW_H = 18;
const PAD = 8;

function nodeHeight(node) {
  const type = NODE_TYPES[node.type];
  const rows = Math.max(type.inputs.length, type.outputs.length);
  const fields = type.fields ? type.fields.length : 0;
  return HEAD_H + rows * ROW_H + fields * 16 + PAD;
}

function inputPos(node, portId) {
  const type = NODE_TYPES[node.type];
  const i = type.inputs.findIndex((p) => p.id === portId);
  return { x: node.x, y: node.y + HEAD_H + i * ROW_H + ROW_H / 2 };
}

function outputPos(node, portId) {
  const type = NODE_TYPES[node.type];
  const i = type.outputs.findIndex((p) => p.id === portId);
  return { x: node.x + NODE_W, y: node.y + HEAD_H + i * ROW_H + ROW_H / 2 };
}

function starterGraph() {
  return {
    nextId: 5,
    nodes: [
      { id: 1, type: 'color', x: 40, y: 30, values: { c: '#35e0cc' } },
      { id: 2, type: 'noise', x: 40, y: 150, values: {} },
      { id: 3, type: 'mix', x: 250, y: 60, values: {} },
      { id: 4, type: 'output', x: 430, y: 90, values: {} },
    ],
    wires: [
      { from: { node: 1, port: 'c' }, to: { node: 3, port: 'a' } },
      { from: { node: 2, port: 'n' }, to: { node: 3, port: 't' } },
    ],
  };
}

function createEditor() {
  const graph = starterGraph();
  const view = { x: 0, y: 0, k: 1 };
  let selected = null;
  let backend = null;
  let canvas = null, ctx = null;
  let dragNode = null, dragWire = null, panFrom = null;
  let compiled = { ok: false, error: 'not compiled yet' };
  let host = null, statusEl = null, countsEl = null, fieldEl = null;
  let fitted = false;

  const nodeById = (id) => graph.nodes.find((n) => n.id === id);
  const typeOf = (node) => NODE_TYPES[node.type];

  const toWorld = (sx, sy) => ({ x: (sx - view.x) / view.k, y: (sy - view.y) / view.k });

  const hitNode = (wx, wy) => {
    for (let i = graph.nodes.length - 1; i >= 0; i--) {
      const n = graph.nodes[i];
      if (wx >= n.x && wx <= n.x + NODE_W && wy >= n.y && wy <= n.y + nodeHeight(n)) return n;
    }
    return null;
  };

  const hitPort = (wx, wy) => {
    const r = 9;
    for (let i = graph.nodes.length - 1; i >= 0; i--) {
      const n = graph.nodes[i];
      const type = typeOf(n);
      for (const p of type.inputs) {
        const pos = inputPos(n, p.id);
        if (Math.hypot(wx - pos.x, wy - pos.y) <= r) return { node: n, port: p, side: 'in' };
      }
      for (const p of type.outputs) {
        const pos = outputPos(n, p.id);
        if (Math.hypot(wx - pos.x, wy - pos.y) <= r) return { node: n, port: p, side: 'out' };
      }
    }
    return null;
  };

  const recompile = () => {
    const next = compileGraph(graph);
    const changed = next.ok !== compiled.ok || next.fragment !== compiled.fragment;
    compiled = next;
    if (backend && changed) backend.update(compiled);
    paintStatus();
    draw();
  };

  const paintStatus = () => {
    if (!countsEl) return;
    const glError = backend && backend.error ? backend.error() : '';
    countsEl.textContent = graph.nodes.length + ' عُقدة · ' + graph.wires.length + ' سلك';
    const ok = compiled.ok && !glError;
    statusEl.textContent = ok
      ? 'المُصرِّف: GLSL سليم · ' + compiled.fragment.split('\n').length + ' سطر · المعاينة شغالة'
      : 'المُصرِّف: ' + (compiled.ok ? glError : compiled.error);
    statusEl.style.color = ok ? '#5ee6b5' : '#ff8f7a';
  };

  const draw = () => {
    if (!ctx) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = canvas.clientWidth, h = canvas.clientHeight;
    if (canvas.width !== Math.round(w * dpr) || canvas.height !== Math.round(h * dpr)) {
      canvas.width = Math.round(w * dpr); canvas.height = Math.round(h * dpr);
    }
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.clearRect(0, 0, w, h);
    ctx.fillStyle = '#0b1118';
    ctx.fillRect(0, 0, w, h);

    ctx.save();
    ctx.translate(view.x, view.y);
    ctx.scale(view.k, view.k);

    const step = 28;
    ctx.strokeStyle = 'rgba(53,224,204,0.06)';
    ctx.lineWidth = 1;
    const left = -view.x / view.k, top = -view.y / view.k;
    const right = left + w / view.k, bottom = top + h / view.k;
    ctx.beginPath();
    for (let x = Math.floor(left / step) * step; x < right; x += step) { ctx.moveTo(x, top); ctx.lineTo(x, bottom); }
    for (let y = Math.floor(top / step) * step; y < bottom; y += step) { ctx.moveTo(left, y); ctx.lineTo(right, y); }
    ctx.stroke();

    for (const wire of graph.wires) {
      const a = nodeById(wire.from.node), b = nodeById(wire.to.node);
      if (!a || !b) continue;
      const p1 = outputPos(a, wire.from.port), p2 = inputPos(b, wire.to.port);
      const type = (typeOf(a).outputs.find((p) => p.id === wire.from.port) || {}).type || 'float';
      ctx.strokeStyle = TYPE_COLOR[type] || '#888';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      const dx = Math.max(30, Math.abs(p2.x - p1.x) * 0.5);
      ctx.bezierCurveTo(p1.x + dx, p1.y, p2.x - dx, p2.y, p2.x, p2.y);
      ctx.stroke();
    }

    if (dragWire) {
      ctx.strokeStyle = 'rgba(240,160,75,0.9)';
      ctx.lineWidth = 2;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(dragWire.x1, dragWire.y1);
      ctx.lineTo(dragWire.x2, dragWire.y2);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    for (const node of graph.nodes) {
      const type = typeOf(node);
      const hgt = nodeHeight(node);
      ctx.fillStyle = '#141d28';
      ctx.strokeStyle = selected === node ? '#35e0cc' : '#1e2a36';
      ctx.lineWidth = selected === node ? 2 : 1;
      ctx.beginPath();
      ctx.roundRect(node.x, node.y, NODE_W, hgt, 7);
      ctx.fill();
      ctx.stroke();

      ctx.fillStyle = type.terminal ? '#1f3a44' : '#18242f';
      ctx.beginPath();
      ctx.roundRect(node.x + 1, node.y + 1, NODE_W - 2, HEAD_H - 2, 6);
      ctx.fill();

      ctx.fillStyle = '#eef3f8';
      ctx.font = '600 11px -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(type.title, node.x + 9, node.y + 16);
      ctx.fillStyle = '#8b9aab';
      ctx.font = '10px -apple-system, "Segoe UI", sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText('#' + node.id, node.x + NODE_W - 9, node.y + 16);

      ctx.textAlign = 'left';
      type.inputs.forEach((p, i) => {
        const y = node.y + HEAD_H + i * ROW_H + ROW_H / 2;
        ctx.fillStyle = TYPE_COLOR[p.type];
        ctx.beginPath(); ctx.arc(node.x, y, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9fb0c1';
        ctx.font = '10px -apple-system, "Segoe UI", sans-serif';
        ctx.fillText(p.id, node.x + 10, y + 3.5);
      });
      type.outputs.forEach((p, i) => {
        const y = node.y + HEAD_H + i * ROW_H + ROW_H / 2;
        ctx.fillStyle = TYPE_COLOR[p.type];
        ctx.beginPath(); ctx.arc(node.x + NODE_W, y, 4, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#9fb0c1';
        ctx.font = '10px -apple-system, "Segoe UI", sans-serif';
        ctx.textAlign = 'right';
        ctx.fillText(p.id, node.x + NODE_W - 10, y + 3.5);
        ctx.textAlign = 'left';
      });

      if (type.fields) {
        const rows = Math.max(type.inputs.length, type.outputs.length);
        type.fields.forEach((f, i) => {
          const y = node.y + HEAD_H + rows * ROW_H + i * 16 + 8;
          if (f.kind === 'color') {
            ctx.fillStyle = node.values[f.key] || '#000';
            ctx.beginPath(); ctx.roundRect(node.x + 10, y - 7, 26, 11, 3); ctx.fill();
          } else {
            const val = num(node.values[f.key], 0.5);
            ctx.fillStyle = '#0b1118';
            ctx.beginPath(); ctx.roundRect(node.x + 10, y - 7, 62, 11, 3); ctx.fill();
            ctx.fillStyle = '#35e0cc';
            ctx.beginPath(); ctx.roundRect(node.x + 10, y - 7, 62 * clamp01(val / (f.max || 1)), 11, 3); ctx.fill();
          }
        });
      }
    }
    ctx.restore();
  };

  const onPointerDown = (event) => {
    const rect = canvas.getBoundingClientRect();
    const sx = event.clientX - rect.left, sy = event.clientY - rect.top;
    const w = toWorld(sx, sy);
    const port = hitPort(w.x, w.y);
    if (port) {
      if (port.side === 'out') {
        const p = outputPos(port.node, port.port.id);
        dragWire = { from: { node: port.node.id, port: port.port.id }, type: port.port.type, x1: p.x, y1: p.y, x2: w.x, y2: w.y };
      } else {
        const existing = graph.wires.findIndex((x) => x.to.node === port.node.id && x.to.port === port.port.id);
        if (existing >= 0) { graph.wires.splice(existing, 1); recompile(); }
      }
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    const node = hitNode(w.x, w.y);
    if (node) {
      selected = node;
      dragNode = { node, dx: w.x - node.x, dy: w.y - node.y };
      canvas.setPointerCapture(event.pointerId);
      paintFields();
      draw();
      return;
    }
    panFrom = { x: sx - view.x, y: sy - view.y };
    canvas.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event) => {
    const rect = canvas.getBoundingClientRect();
    const sx = event.clientX - rect.left, sy = event.clientY - rect.top;
    const w = toWorld(sx, sy);
    if (dragWire) { dragWire.x2 = w.x; dragWire.y2 = w.y; draw(); return; }
    if (dragNode) { dragNode.node.x = w.x - dragNode.dx; dragNode.node.y = w.y - dragNode.dy; draw(); return; }
    if (panFrom) { view.x = sx - panFrom.x; view.y = sy - panFrom.y; draw(); }
  };

  const onPointerUp = (event) => {
    const rect = canvas.getBoundingClientRect();
    const sx = event.clientX - rect.left, sy = event.clientY - rect.top;
    const w = toWorld(sx, sy);
    if (dragWire) {
      const port = hitPort(w.x, w.y);
      if (port && port.side === 'in' && port.port.type === dragWire.type) {
        const existing = graph.wires.findIndex((x) => x.to.node === port.node.id && x.to.port === port.port.id);
        if (existing >= 0) graph.wires.splice(existing, 1);
        graph.wires.push({ from: dragWire.from, to: { node: port.node.id, port: port.port.id } });
        recompile();
      }
      dragWire = null;
      draw();
      return;
    }
    dragNode = null;
    panFrom = null;
  };

  const onWheel = (event) => {
    event.preventDefault();
    const rect = canvas.getBoundingClientRect();
    const sx = event.clientX - rect.left, sy = event.clientY - rect.top;
    const before = toWorld(sx, sy);
    view.k = Math.min(2.2, Math.max(0.45, view.k * (event.deltaY < 0 ? 1.1 : 0.9)));
    const after = toWorld(sx, sy);
    view.x += (after.x - before.x) * view.k;
    view.y += (after.y - before.y) * view.k;
    draw();
  };

  const paintFields = () => {
    if (!fieldEl) return;
    fieldEl.innerHTML = '';
    if (!selected) return;
    const type = typeOf(selected);
    if (!type.fields) return;
    for (const f of type.fields) {
      const label = document.createElement('label');
      label.className = 'nw-graph-field';
      label.textContent = type.title + ' ' + f.label;
      const input = document.createElement('input');
      if (f.kind === 'color') {
        input.type = 'color';
        input.value = selected.values[f.key] || '#000000';
      } else {
        input.type = 'range';
        input.min = f.min; input.max = f.max; input.step = f.step;
        input.value = selected.values[f.key];
      }
      input.addEventListener('input', () => {
        selected.values[f.key] = f.kind === 'color' ? input.value : +input.value;
        recompile();
      });
      label.appendChild(input);
      fieldEl.appendChild(label);
    }
  };

  const STYLE = [
    '#nawah-graph-launch{position:fixed;left:12px;bottom:96px;z-index:2147483000;padding:9px 13px;border-radius:9px;',
    'border:1px solid #1e2a36;background:#101822;color:#35e0cc;font:600 11px -apple-system,"Segoe UI",sans-serif;',
    'letter-spacing:.06em;cursor:pointer}',
    '#nawah-graph-panel{position:fixed;right:12px;top:52px;z-index:2147483001;width:min(470px,calc(100vw - 24px));',
    'background:#0b1118;border:1px solid #1e2a36;border-radius:12px;box-shadow:0 18px 50px rgba(0,0,0,.55);',
    'display:none;flex-direction:column;overflow:hidden;font-family:-apple-system,"Segoe UI",sans-serif;direction:rtl}',
    '#nawah-graph-panel.on{display:flex}',
    '#nawah-graph-panel .head{display:flex;align-items:center;gap:8px;padding:9px 11px;background:#101822;border-bottom:1px solid #1e2a36}',
    '#nawah-graph-panel .head b{font-size:12px;color:#eef3f8;letter-spacing:.04em}',
    '#nawah-graph-panel .head .n{font-size:10px;color:#8b9aab}',
    '#nawah-graph-panel .head .sp{flex:1}',
    '#nawah-graph-panel button{font:600 10px -apple-system,"Segoe UI",sans-serif;padding:6px 9px;border-radius:7px;',
    'border:1px solid #1e2a36;background:#141d28;color:#cfe0ee;cursor:pointer}',
    '#nawah-graph-panel button.go{border-color:#2a6;background:#0f2a26;color:#5ee6b5}',
    '.nw-graph-canvas{display:block;width:100%;height:300px;touch-action:none;cursor:grab}',
    '.nw-graph-preview{display:block;width:100%;height:132px;background:#05070a;border-top:1px solid #1e2a36;border-bottom:1px solid #1e2a36}',
    '#nawah-graph-panel .foot{padding:7px 11px;font-size:10px;color:#8b9aab;display:flex;flex-direction:column;gap:5px}',
    '#nawah-graph-fields{display:flex;flex-wrap:wrap;gap:8px}',
    '.nw-graph-field{display:flex;align-items:center;gap:6px;font-size:10px;color:#8b9aab}',
    '.nw-graph-field input[type=color]{width:26px;height:16px;border:0;background:none;padding:0}',
    '.nw-graph-field input[type=range]{width:80px}',
    '#nawah-graph-msg{font-size:10px;color:#5ee6b5;min-height:12px}',
  ].join('');

  const fit = () => {
    if (!canvas) return;
    const w = canvas.clientWidth || 440, h = canvas.clientHeight || 300;
    if (!graph.nodes.length) { view.x = 0; view.y = 0; view.k = 1; return; }
    let minX = 1e9, minY = 1e9, maxX = -1e9, maxY = -1e9;
    for (const n of graph.nodes) {
      minX = Math.min(minX, n.x); minY = Math.min(minY, n.y);
      maxX = Math.max(maxX, n.x + NODE_W); maxY = Math.max(maxY, n.y + nodeHeight(n));
    }
    const pad = 16;
    const k = Math.min(1, Math.min((w - pad * 2) / (maxX - minX), (h - pad * 2) / (maxY - minY)));
    view.k = Math.max(0.45, k);
    view.x = pad - minX * view.k + Math.max(0, (w - pad * 2 - (maxX - minX) * view.k) / 2);
    view.y = pad - minY * view.k + Math.max(0, (h - pad * 2 - (maxY - minY) * view.k) / 2);
  };

  const mount = (root) => {
    const style = document.createElement('style');
    style.textContent = STYLE;
    document.head.appendChild(style);

    const launch = document.createElement('button');
    launch.id = 'nawah-graph-launch';
    launch.textContent = 'شبكة العُقد';
    launch.addEventListener('click', () => api.toggle());
    root.appendChild(launch);

    const panel = document.createElement('div');
    panel.id = 'nawah-graph-panel';
    panel.innerHTML = [
      '<div class="head">',
      '<b>شبكة العُقد</b><span class="n"></span><span class="sp"></span>',
      '<button class="add">+ عُقدة</button>',
      '<button class="go">تطبيق على المجسم</button>',
      '<button class="close">×</button>',
      '</div>',
      '<canvas class="nw-graph-canvas"></canvas>',
      '<div class="nw-graph-preview-holder" style="height:132px;overflow:hidden"></div>',
      '<div class="foot"><div id="nawah-graph-msg"></div><div id="nawah-graph-fields"></div></div>',
    ].join('');
    root.appendChild(panel);

    host = panel;
    canvas = panel.querySelector('.nw-graph-canvas');
    ctx = canvas.getContext('2d');
    countsEl = panel.querySelector('.head .n');
    statusEl = document.getElementById('nawah-graph-msg');
    fieldEl = document.getElementById('nawah-graph-fields');

    canvas.addEventListener('pointerdown', onPointerDown);
    canvas.addEventListener('pointermove', onPointerMove);
    canvas.addEventListener('pointerup', onPointerUp);
    canvas.addEventListener('wheel', onWheel, { passive: false });

    panel.querySelector('.close').addEventListener('click', () => api.toggle(false));
    panel.querySelector('.add').addEventListener('click', () => {
      const types = Object.keys(NODE_TYPES);
      api.addNode(types[(Math.random() * types.length) | 0]);
    });
    panel.querySelector('.go').addEventListener('click', () => {
      const result = api.apply();
      statusEl.textContent = result.ok
        ? 'المجسم #' + result.piece + ' بقى ' + result.hex + ' (مقروء راجع من المحرك)'
        : 'مش اتنفّذ: ' + result.why;
      statusEl.style.color = result.ok ? '#5ee6b5' : '#ff8f7a';
    });

    backend = createPreviewBackend();
    backend.attach(panel.querySelector('.nw-graph-preview-holder'));
    recompile();
  };

  const api = {
    open(on) {
      if (!host) return;
      host.classList.toggle('on', on !== false);
      if (on !== false) {
        if (!fitted) { fit(); fitted = true; }
        draw(); paintStatus(); paintFields();
      }
    },
    toggle(on) {
      if (!host) return;
      api.open(on === undefined ? !host.classList.contains('on') : !!on);
    },
    addNode(type, x, y) {
      if (!NODE_TYPES[type]) return null;
      const node = {
        id: graph.nextId++, type,
        x: x === undefined ? 90 : x,
        y: y === undefined ? 60 : y,
        values: Object.assign({}, NODE_TYPES[type].values || {}),
      };
      graph.nodes.push(node);
      recompile();
      return node;
    },
    connect(fromNode, fromPort, toNode, toPort) {
      const a = nodeById(fromNode), b = nodeById(toNode);
      if (!a || !b) return false;
      const outPort = typeOf(a).outputs.find((p) => p.id === fromPort);
      const inPort = typeOf(b).inputs.find((p) => p.id === toPort);
      if (!outPort || !inPort || outPort.type !== inPort.type) return false;
      graph.wires = graph.wires.filter((w) => !(w.to.node === toNode && w.to.port === toPort));
      graph.wires.push({ from: { node: fromNode, port: fromPort }, to: { node: toNode, port: toPort } });
      recompile();
      return true;
    },
    removeWire(index) { graph.wires.splice(index, 1); recompile(); },
    removeNode(id) {
      graph.nodes = graph.nodes.filter((n) => n.id !== id);
      graph.wires = graph.wires.filter((w) => w.from.node !== id && w.to.node !== id);
      recompile();
    },
    setBackend(factory) {
      if (backend && backend.dispose) backend.dispose();
      backend = factory();
      if (host) {
        const holder = host.querySelector('.nw-graph-preview-holder');
        if (holder) backend.attach(holder);
        backend.update(compiled);
      }
      paintStatus();
    },
    fit() { fitted = true; fit(); draw(); },
    // Screen position of a port or a node header, in client pixels. Used by
    // tests and by anything that drives the editor from outside.
    screenOf(nodeId, side, portId) {
      const node = nodeById(nodeId);
      if (!node || !canvas) return null;
      const rect = canvas.getBoundingClientRect();
      const world = side === 'in' ? inputPos(node, portId)
        : side === 'out' ? outputPos(node, portId)
        : { x: node.x + NODE_W / 2, y: node.y + 10 };
      return { x: rect.left + view.x + world.x * view.k, y: rect.top + view.y + world.y * view.k };
    },
    graph() { return JSON.parse(JSON.stringify(graph)); },
    compiled() { return compiled; },
    stats() {
      return {
        nodes: graph.nodes.length,
        wires: graph.wires.length,
        compiled: !!compiled.ok,
        glError: backend && backend.error ? backend.error() : '',
        fragmentLines: compiled.ok ? compiled.fragment.split('\n').length : 0,
        backend: backend ? backend.name : 'none',
        open: !!(host && host.classList.contains('on')),
      };
    },
    apply() {
      const M = window.Module;
      if (!M || typeof M.ccall !== 'function') return { ok: false, why: 'محرك المشهد مش محمّل' };
      // The engine counts pieces from 0 and reports the selection from 1, so
      // NawahSelected() === 0 means nothing is selected (see editor/bridge.mjs).
      const sel = (typeof M._NawahSelected === 'function' ? M._NawahSelected() : 0) - 1;
      if (!(sel >= 0)) return { ok: false, why: 'مفيش مجسم محدد في المشهد' };
      if (!backend) return { ok: false, why: 'مفيش معاينة' };
      const rgb = backend.sample();
      const hex = rgbToHex(rgb[0], rgb[1], rgb[2]);
      const code = M.ccall('NawahSetPieceColour', 'number', ['number', 'string'], [sel, hex]);
      const after = M.ccall('NawahPieceColour', 'string', ['number'], [sel]);
      const err = typeof M._NawahNodeError === 'function' ? M.ccall('NawahNodeError', 'string', [], []) : '';
      const why = code === 1 ? '' : (err === 'playing' ? 'المشهد شغّال، المحرك بيرفض تعديل المجسمات' : (err || 'المحرك رفض التغيير'));
      return { ok: code === 1, code, hex, after, piece: sel, why };
    },
  };
  return { api, mount };
}

// ---- boot ---------------------------------------------------------------
// Self-mounting: loading this file is enough, so index.html needs one line.

const editor = window.__nawahGraphEditor || createEditor();
window.__nawahGraphEditor = editor;
window.NawahGraph = editor.api;

const boot = () => {
  if (!document.body || window.NawahGraph.mounted) return;
  editor.mount(document.body);
  window.NawahGraph.mounted = true;
};
if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', boot);
else boot();
