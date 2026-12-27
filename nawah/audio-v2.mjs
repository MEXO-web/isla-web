/* nawah/audio.mjs — Nawah engine audio system (Web Audio API).
 *
 * Standalone module. Imports nothing, touches no other file, needs no assets.
 *
 *   <script type="module" src="./audio.mjs"></script>
 *
 * It exposes window.NawahAudio and hooks the engine's Module the moment it appears:
 *   - _NawahHorn               -> real horn sound (play.js replaces this function itself)
 *   - _NawahSetCameraPosition  -> listener position, every frame
 *   - _NawahSetCameraTarget    -> listener orientation, every frame
 *   - _NawahSetNodePosition    -> tracked world positions for positional sounds
 *
 * Two independent sound paths, deliberately separate:
 *   FILE   load(url) -> decodeAudioData -> play('name')      (nothing in the repo yet)
 *   SYNTH  procedural generators: horn, footstep, engine, impact, ui, ambience
 * play(name) prefers a loaded file with that name and falls back to the synth of the same
 * name, so dropping a real asset in later replaces a sound without touching call sites.
 *
 * Everything is guarded: a missing export, a suspended context or a failed fetch never
 * throws into the page.
 */

const VERSION = '1.0.0';

const AC = typeof window !== 'undefined' ? (window.AudioContext || window.webkitAudioContext) : null;
const OAC = typeof window !== 'undefined' ? (window.OfflineAudioContext || window.webkitOfflineAudioContext) : null;

const BUS_GAIN = { sfx: 0.9, engine: 0.7, music: 0.55, ui: 0.8 };
const DEFAULT_BUS = {
  horn: 'sfx', footstep: 'sfx', impact: 'sfx', ui: 'ui',
  engine: 'engine', music: 'music', ambience: 'music',
};

const S = {
  ctx: null,
  master: null,
  limiter: null,
  analyser: null,
  buses: Object.create(null),
  buffers: new Map(),          // name -> AudioBuffer (file path)
  loads: new Map(),            // name -> Promise
  voices: new Map(),           // id -> voice
  nextId: 1,
  nodeCount: 0,                // AudioNodes created by this module
  listener: { px: 0, py: 1.7, pz: 0, fx: 0, fy: 0, fz: -1, ux: 0, uy: 1, uz: 0 },
  nodePos: new Map(),          // scene node name -> {x,y,z}
  carNode: null,
  moduleHooked: false,
  cameraHooked: false,
  hornHook: 'none',            // 'defineProperty' | 'poll' | 'none'
  hornRewraps: 0,
  masterVolume: 0.9,
  muted: false,
  counters: { horn: 0, hornAttempts: 0, play: 0, synth: 0, lastHornAt: 0 },
  errors: [],
  lastPlay: null,
  raf: 0,
};

/* ------------------------------------------------------------------ graph */

function track(node) { if (node) S.nodeCount++; return node; }

/* Nothing fails silently. Every bail-out records why and warns once in the console,
 * so a counter that moves without a sound can be explained instead of guessed at. */
function noteError(where, e) {
  const rec = { where: where, message: e && e.message ? e.message : String(e || ''), at: Date.now() };
  S.errors.push(rec);
  if (S.errors.length > 10) S.errors.shift();
  try { if (typeof console !== 'undefined' && console.warn) console.warn('[nawah-audio] ' + where + ': ' + rec.message); } catch (err) {}
  return null;
}

function notePlay(name, ok, reason, voice) {
  S.lastPlay = {
    name: name,
    ok: !!ok,
    reason: reason || null,
    voiceId: voice ? voice.id : null,
    at: Date.now(),
    ctxState: S.ctx ? S.ctx.state : 'none',
  };
  return voice || null;
}

function ensure() {
  if (!AC) return null;
  if (S.ctx) return S.ctx;
  try {
    const c = new AC({ latencyHint: 'interactive' });
    S.ctx = c;
    S.master = track(c.createGain());
    S.master.gain.value = S.muted ? 0 : S.masterVolume;
    S.limiter = track(c.createDynamicsCompressor());
    S.limiter.threshold.value = -6;
    S.limiter.knee.value = 6;
    S.limiter.ratio.value = 8;
    S.limiter.attack.value = 0.003;
    S.limiter.release.value = 0.25;
    S.analyser = track(c.createAnalyser());
    S.analyser.fftSize = 2048;
    S.master.connect(S.limiter);
    S.limiter.connect(S.analyser);
    S.analyser.connect(c.destination);
    for (const name of Object.keys(BUS_GAIN)) {
      const g = track(c.createGain());
      g.gain.value = BUS_GAIN[name];
      g.__toMaster = true;
      g.connect(S.master);
      S.buses[name] = g;
    }
    applyListener(true);
    return c;
  } catch (e) {
    noteError('ensure (AudioContext could not be built)', e);
    return null;
  }
}

function busNode(name) {
  return S.buses[name] || S.buses.sfx || S.master;
}

function unlock() {
  const c = ensure();
  if (!c) return Promise.resolve('unavailable');
  if (c.state === 'running') return Promise.resolve(c.state);
  let p;
  try {
    p = Promise.resolve(c.resume()).then(() => c.state).catch(() => c.state);
  } catch (e) {
    return Promise.resolve(c.state);
  }
  // Chrome leaves resume() pending until a user gesture. Never make a caller wait on that:
  // resolve with the current state and let the gesture listener finish the job.
  return Promise.race([p, new Promise((res) => setTimeout(() => res(c.state), 1200))]);
}

function installGestureUnlock() {
  if (typeof window === 'undefined' || !AC) return;
  const fire = () => {
    const c = ensure();
    if (c && c.state !== 'running') { try { c.resume(); } catch (e) {} }
  };
  const opts = { capture: true, passive: true };
  ['pointerdown', 'touchstart', 'mousedown', 'keydown', 'click'].forEach((ev) =>
    window.addEventListener(ev, fire, opts));
}

/* --------------------------------------------------------------- listener */

function applyListener(force) {
  const c = S.ctx;
  if (!c || !c.listener) return;
  const L = c.listener;
  const P = S.listener;
  const t = c.currentTime;
  const flen = Math.hypot(P.fx, P.fy, P.fz) || 1;
  const fx = P.fx / flen, fy = P.fy / flen, fz = P.fz / flen;
  try {
    if (L.positionX) {
      L.positionX.setTargetAtTime(P.px, t, 0.01);
      L.positionY.setTargetAtTime(P.py, t, 0.01);
      L.positionZ.setTargetAtTime(P.pz, t, 0.01);
      L.forwardX.setTargetAtTime(fx, t, 0.01);
      L.forwardY.setTargetAtTime(fy, t, 0.01);
      L.forwardZ.setTargetAtTime(fz, t, 0.01);
      L.upX.setTargetAtTime(P.ux, t, 0.01);
      L.upY.setTargetAtTime(P.uy, t, 0.01);
      L.upZ.setTargetAtTime(P.uz, t, 0.01);
    } else {
      L.setPosition(P.px, P.py, P.pz);
      L.setOrientation(fx, fy, fz, P.ux, P.uy, P.uz);
    }
  } catch (e) { /* listener shape varies by browser */ }
}

function setListener(o) {
  if (!o) return S.listener;
  const P = S.listener;
  if (o.pos) { P.px = +o.pos.x || 0; P.py = +o.pos.y || 0; P.pz = +o.pos.z || 0; }
  if (o.forward) { P.fx = +o.forward.x || 0; P.fy = +o.forward.y || 0; P.fz = +o.forward.z || 0; }
  if (o.up) { P.ux = +o.up.x || 0; P.uy = +o.up.y || 0; P.uz = +o.up.z || 0; }
  applyListener(true);
  return P;
}

/* --------------------------------------------------------------- panners */

function setPannerPos(p, x, y, z) {
  const c = S.ctx;
  const t = c ? c.currentTime : 0;
  try {
    if (p.positionX) {
      p.positionX.setTargetAtTime(x, t, 0.01);
      p.positionY.setTargetAtTime(y, t, 0.01);
      p.positionZ.setTargetAtTime(z, t, 0.01);
    } else {
      p.setPosition(x, y, z);
    }
  } catch (e) {}
}

function makePanner(pos, opts) {
  const c = S.ctx;
  const p = track(c.createPanner());
  p.panningModel = opts.hrtf === false ? 'equalpower' : 'HRTF';
  p.distanceModel = 'inverse';
  p.refDistance = opts.ref != null ? opts.ref : 3;
  p.maxDistance = opts.max != null ? opts.max : 220;
  p.rolloffFactor = opts.rolloff != null ? opts.rolloff : 1.1;
  p.coneInnerAngle = 360;
  p.coneOuterAngle = 360;
  setPannerPos(p, pos.x, pos.y, pos.z);
  return p;
}

/* ---------------------------------------------------------------- voices */

function newVoice(name, kind, opts) {
  const c = S.ctx;
  const busName = opts.bus || DEFAULT_BUS[name] || 'sfx';
  const gain = track(c.createGain());
  gain.gain.value = opts.volume != null ? opts.volume : 1;
  let panner = null;
  if (opts.at) {
    panner = makePanner(opts.at, opts);
    gain.connect(panner);
    panner.connect(busNode(busName));
  } else {
    gain.connect(busNode(busName));
  }
  const v = {
    id: S.nextId++,
    name: name,
    kind: kind,
    bus: busName,
    gain: gain,
    panner: panner,
    sources: [],
    follow: opts.follow || null,
    loop: !!opts.loop,
    startedAt: c.currentTime,
    stopped: false,
    timer: 0,
    routed: {
      bus: busName,
      busGain: busNode(busName).gain.value,
      masterGain: S.master.gain.value,
      toMaster: busNode(busName) === S.master || busNode(busName).__toMaster === true,
    },
  };
  S.voices.set(v.id, v);
  ensureLoop();
  return v;
}

function dispose(v) {
  if (!v) return;
  try { v.sources.forEach((s) => { try { s.stop(); } catch (e) {} }); } catch (e) {}
  try { v.gain.disconnect(); } catch (e) {}
  try { if (v.panner) v.panner.disconnect(); } catch (e) {}
  if (v.timer) clearTimeout(v.timer);
  S.voices.delete(v.id);
}

function stop(v, fade) {
  if (!v) return false;
  if (typeof v === 'number') v = S.voices.get(v);
  if (!v || v.stopped) return false;
  v.stopped = true;
  const c = S.ctx;
  const f = fade == null ? 0.08 : Math.max(0.01, fade);
  if (c) {
    const t = c.currentTime;
    try {
      v.gain.gain.cancelScheduledValues(t);
      v.gain.gain.setTargetAtTime(0.0001, t, f / 3);
    } catch (e) {}
  }
  setTimeout(() => dispose(v), f * 1000 + 60);
  return true;
}

function stopAll(fade) {
  const ids = Array.from(S.voices.keys());
  ids.forEach((id) => stop(id, fade));
  return ids.length;
}

function setVolume(v, value, ramp) {
  if (!v || !S.ctx) return false;
  const t = S.ctx.currentTime;
  try {
    v.gain.gain.cancelScheduledValues(t);
    if (ramp) v.gain.gain.setTargetAtTime(value, t, ramp / 3);
    else v.gain.gain.setValueAtTime(value, t);
  } catch (e) { return false; }
  return true;
}

function setPosition(v, x, y, z) {
  if (!v || !v.panner) return false;
  setPannerPos(v.panner, +x || 0, +y || 0, +z || 0);
  return true;
}

function setRate(v, rate) {
  if (!v) return false;
  let ok = false;
  v.sources.forEach((s) => {
    if (s && s.playbackRate) { try { s.playbackRate.setValueAtTime(rate, S.ctx.currentTime); ok = true; } catch (e) {} }
  });
  return ok;
}

function setLoop(v, on) {
  if (!v) return false;
  v.loop = !!on;
  v.sources.forEach((s) => { if (s && 'loop' in s) { try { s.loop = !!on; } catch (e) {} } });
  return true;
}

/* ----------------------------------------------------------------- noise */

const noiseCache = new WeakMap();
function noiseBuffer(c) {
  let b = noiseCache.get(c);
  if (b) return b;
  const len = Math.floor((c.sampleRate || 48000) * 2);
  b = c.createBuffer(1, len, c.sampleRate || 48000);
  const d = b.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  noiseCache.set(c, b);
  return b;
}

/* ------------------------------------------------------- synth generators
 * Every generator is (ctx, out, t0, opts) -> { sources, dur } and works on a live
 * AudioContext or an OfflineAudioContext, which is what makes selfTest() possible.
 */
const SYNTH = {
  horn(c, out, t0, o) {
    const dur = o.duration != null ? o.duration : 0.42;
    const freqs = o.freqs || [392, 494];   // two-tone car horn, a major third apart
    const env = c.createGain();
    env.gain.setValueAtTime(0.0001, t0);
    env.gain.linearRampToValueAtTime(0.5, t0 + 0.02);
    env.gain.setValueAtTime(0.5, t0 + Math.max(0.03, dur - 0.07));
    env.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2600, t0);
    lp.Q.value = 0.9;
    env.connect(lp);
    lp.connect(out);
    const sources = [];
    freqs.forEach((f, i) => {
      const osc = c.createOscillator();
      osc.type = 'sawtooth';
      osc.frequency.setValueAtTime(f, t0);
      const g = c.createGain();
      g.gain.value = 0.5;
      osc.connect(g);
      g.connect(env);
      osc.start(t0);
      osc.stop(t0 + dur + 0.02);
      const lfo = c.createOscillator();
      lfo.frequency.value = 5.5 + i * 0.5;
      const lg = c.createGain();
      lg.gain.value = f * 0.004;
      lfo.connect(lg);
      lg.connect(osc.frequency);
      lfo.start(t0);
      lfo.stop(t0 + dur + 0.02);
      sources.push(osc, lfo);
    });
    return { sources: sources, dur: dur };
  },

  footstep(c, out, t0, o) {
    const dur = 0.11;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c);
    src.loop = true;
    src.playbackRate.value = 0.9 + Math.random() * 0.35;
    const bp = c.createBiquadFilter();
    bp.type = 'bandpass';
    bp.frequency.value = 850 + Math.random() * 800;
    bp.Q.value = 1.2;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.3, t0 + 0.006);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(bp);
    bp.connect(g);
    g.connect(out);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    const thud = c.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(120, t0);
    thud.frequency.exponentialRampToValueAtTime(58, t0 + 0.08);
    const tg = c.createGain();
    tg.gain.setValueAtTime(0.22, t0);
    tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.09);
    thud.connect(tg);
    tg.connect(out);
    thud.start(t0);
    thud.stop(t0 + 0.1);
    return { sources: [src, thud], dur: dur };
  },

  impact(c, out, t0, o) {
    const dur = 0.28;
    const src = c.createBufferSource();
    src.buffer = noiseBuffer(c);
    src.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(2200, t0);
    lp.frequency.exponentialRampToValueAtTime(220, t0 + dur);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.55, t0 + 0.004);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    src.connect(lp);
    lp.connect(g);
    g.connect(out);
    src.start(t0);
    src.stop(t0 + dur + 0.02);
    const thud = c.createOscillator();
    thud.type = 'sine';
    thud.frequency.setValueAtTime(90, t0);
    thud.frequency.exponentialRampToValueAtTime(40, t0 + 0.2);
    const tg = c.createGain();
    tg.gain.setValueAtTime(0.5, t0);
    tg.gain.exponentialRampToValueAtTime(0.0001, t0 + 0.22);
    thud.connect(tg);
    tg.connect(out);
    thud.start(t0);
    thud.stop(t0 + 0.24);
    return { sources: [src, thud], dur: dur };
  },

  ui(c, out, t0, o) {
    const dur = 0.07;
    const osc = c.createOscillator();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(o.freq || 880, t0);
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.exponentialRampToValueAtTime(0.25, t0 + 0.005);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    osc.connect(g);
    g.connect(out);
    osc.start(t0);
    osc.stop(t0 + dur + 0.01);
    return { sources: [osc], dur: dur };
  },

  engine(c, out, t0, o) {
    const rpm = o.rpm != null ? o.rpm : 0.25;          // 0..1
    const base = 42 + rpm * 130;
    const osc1 = c.createOscillator();
    osc1.type = 'sawtooth';
    osc1.frequency.setValueAtTime(base, t0);
    const osc2 = c.createOscillator();
    osc2.type = 'square';
    osc2.frequency.setValueAtTime(base * 0.5, t0);
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.setValueAtTime(320 + rpm * 1700, t0);
    lp.Q.value = 3;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(0.32, t0 + 0.25);
    const n = c.createBufferSource();
    n.buffer = noiseBuffer(c);
    n.loop = true;
    const ng = c.createGain();
    ng.gain.value = 0.06;
    osc1.connect(lp);
    osc2.connect(lp);
    n.connect(ng);
    ng.connect(lp);
    lp.connect(g);
    g.connect(out);
    osc1.start(t0);
    osc2.start(t0);
    n.start(t0);
    const setRPM = (value) => {
      const v = Math.max(0, Math.min(1, value));
      const b = 42 + v * 130;
      try {
        osc1.frequency.setTargetAtTime(b, c.currentTime, 0.08);
        osc2.frequency.setTargetAtTime(b * 0.5, c.currentTime, 0.08);
        lp.frequency.setTargetAtTime(320 + v * 1700, c.currentTime, 0.1);
      } catch (e) {}
    };
    return { sources: [osc1, osc2, n], dur: Infinity, setRPM: setRPM };
  },

  ambience(c, out, t0, o) {
    const n = c.createBufferSource();
    n.buffer = noiseBuffer(c);
    n.loop = true;
    const lp = c.createBiquadFilter();
    lp.type = 'lowpass';
    lp.frequency.value = 620;
    const g = c.createGain();
    g.gain.setValueAtTime(0.0001, t0);
    g.gain.linearRampToValueAtTime(o.level != null ? o.level : 0.08, t0 + 1.2);
    n.connect(lp);
    lp.connect(g);
    g.connect(out);
    n.start(t0);
    return { sources: [n], dur: Infinity };
  },
};

/* ------------------------------------------------------------- file path */

function load(url, opts) {
  const c = ensure();
  if (!c || !url) return Promise.resolve(null);
  const name = (opts && opts.name) || String(url).split('/').pop().replace(/\.[a-z0-9]+$/i, '');
  if (S.buffers.has(name)) return Promise.resolve(S.buffers.get(name));
  if (S.loads.has(name)) return S.loads.get(name);
  const p = fetch(url, { credentials: 'same-origin' })
    .then((r) => {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.arrayBuffer();
    })
    .then((ab) => new Promise((res, rej) => c.decodeAudioData(ab, res, rej)))
    .then((buf) => { S.buffers.set(name, buf); S.loads.delete(name); return buf; })
    .catch(() => { S.loads.delete(name); return null; });
  S.loads.set(name, p);
  return p;
}

function loadAll(map) {
  if (!map) return Promise.resolve({});
  const keys = Object.keys(map);
  return Promise.all(keys.map((k) => load(map[k], { name: k })))
    .then(() => {
      const out = {};
      keys.forEach((k) => { out[k] = S.buffers.has(k); });
      return out;
    });
}

function playBuffer(name, buf, opts) {
  const c = S.ctx;
  const v = newVoice(name, 'file', opts);
  const src = track(c.createBufferSource());
  src.buffer = buf;
  src.loop = !!opts.loop;
  if (opts.rate) src.playbackRate.value = opts.rate;
  src.connect(v.gain);
  const t0 = (opts.when != null ? opts.when : c.currentTime) + 0.001;
  src.start(t0);
  v.sources.push(src);
  if (!src.loop) {
    const dur = (buf.duration / (opts.rate || 1)) * 1000;
    v.timer = setTimeout(() => dispose(v), dur + 300);
  }
  S.counters.play++;
  return v;
}

/* ------------------------------------------------------------ synth path */

function playSynth(name, opts) {
  const c = ensure();
  if (!c) return null;
  const gen = SYNTH[name];
  if (!gen) return null;
  const v = newVoice(name, 'synth', opts);
  const t0 = (opts.when != null ? opts.when : c.currentTime) + 0.001;
  const res = gen(c, v.gain, t0, opts) || { sources: [], dur: 0 };
  v.sources = res.sources || [];
  if (res.setRPM) v.setRPM = res.setRPM;
  if (res.dur && isFinite(res.dur)) {
    v.timer = setTimeout(() => dispose(v), (res.dur + 0.4) * 1000);
  }
  S.counters.synth++;
  S.counters.play++;
  return v;
}

function play(name, opts) {
  const o = opts || {};
  const c = ensure();
  if (!c) return notePlay(name, false, 'no AudioContext (ensure() returned null)');
  try {
    const buf = S.buffers.get(name);
    if (buf) return notePlay(name, true, 'file', playBuffer(name, buf, o));
    if (SYNTH[name]) return notePlay(name, true, 'synth', playSynth(name, o));
    return notePlay(name, false, 'no file and no synth named "' + name + '"');
  } catch (e) {
    noteError('play("' + name + '")', e);
    return notePlay(name, false, 'threw: ' + (e && e.message ? e.message : String(e)));
  }
}

function playAt(name, x, y, z, opts) {
  const o = Object.assign({}, opts || {});
  o.at = { x: +x || 0, y: +y || 0, z: +z || 0 };
  return play(name, o);
}

/* --------------------------------------------------------------- engine-ish */

function horn(opts) {
  const o = opts || {};
  S.counters.hornAttempts++;
  S.counters.lastHornAt = Date.now();
  const c = ensure();
  if (!c) {
    noteError('horn (no AudioContext)', 'ensure() returned null');
    return notePlay('horn', false, 'no AudioContext');
  }
  if (c.state !== 'running') {
    try { c.resume(); } catch (e) { noteError('horn (resume)', e); }
  }
  const at = o.at || hornPosition();
  const v = play('horn', Object.assign({}, o, at ? { at: at } : null));
  if (v) S.counters.horn++;
  return v;
}

function hornPosition() {
  const names = [S.carNode, 'Aventador-lite', 'player'].filter(Boolean);
  for (const n of names) {
    const p = S.nodePos.get(n);
    if (p) return { x: p.x, y: p.y + 0.9, z: p.z };
  }
  return null;
}

function attach(nodeName, soundName, opts) {
  const o = Object.assign({ loop: true }, opts || {});
  o.follow = nodeName;
  const p = S.nodePos.get(nodeName);
  if (p) o.at = { x: p.x, y: p.y, z: p.z };
  return play(soundName, o);
}

/* --------------------------------------------------------- engine hooks */

function wrapFn(M, key, make) {
  const orig = M[key];
  if (typeof orig !== 'function' || orig.__nawahAudioWrapped) return false;
  let w;
  try { w = make(orig); } catch (e) { return false; }
  w.__nawahAudioWrapped = true;
  try { M[key] = w; } catch (e) { return false; }
  return true;
}

function hookCamera(M) {
  let any = false;
  any = wrapFn(M, '_NawahSetCameraPosition', (orig) => function (x, y, z) {
    S.listener.px = +x || 0;
    S.listener.py = +y || 0;
    S.listener.pz = +z || 0;
    applyListener();
    return orig.apply(this, arguments);
  }) || any;
  any = wrapFn(M, '_NawahSetCameraTarget', (orig) => function (x, y, z) {
    const P = S.listener;
    P.fx = (+x || 0) - P.px;
    P.fy = (+y || 0) - P.py;
    P.fz = (+z || 0) - P.pz;
    applyListener();
    return orig.apply(this, arguments);
  }) || any;
  if (any) S.cameraHooked = true;
  return any;
}

function hookNodes(M) {
  const ok = wrapFn(M, '_NawahSetNodePosition', (orig) => function (name, x, y, z) {
    try { S.nodePos.set(String(name), { x: +x || 0, y: +y || 0, z: +z || 0 }); } catch (e) {}
    return orig.apply(this, arguments);
  });
  if (ok && !S.carNode) {
    try {
      const n = typeof M._NawahNodeCount === 'function' ? M._NawahNodeCount() : 0;
      for (let i = 0; i < n; i++) {
        const nm = M.UTF8ToString(M._NawahNodeName(i));
        if (/aventador|car|vehicle/i.test(nm)) { S.carNode = nm; break; }
      }
    } catch (e) {}
  }
  return ok;
}

function wrapHornFn(fn) {
  if (typeof fn !== 'function' || fn.__nawahAudioHorn) return fn;
  const w = function () {
    try { horn(); } catch (e) {}
    try { return fn.apply(this, arguments); } catch (e) { return 1; }
  };
  w.__nawahAudioHorn = true;
  return w;
}

/* Two independent mechanisms, on purpose:
 *   1. a property setter, so a later `M._NawahHorn = fn` (play.js install()) is wrapped
 *      at the moment of assignment;
 *   2. a 250 ms re-arm, so a wrapper installed before play.js's install() survives it.
 * Whichever lands first is recorded in stats().hornHook.
 */
function hookHorn(M) {
  if (!M.__nawahAudioHornProp) {
    try {
      let cur = wrapHornFn(M._NawahHorn);
      Object.defineProperty(M, '_NawahHorn', {
        configurable: true,
        enumerable: true,
        get() { return cur; },
        set(v) {
          const next = wrapHornFn(v);
          if (next !== v) S.hornRewraps++;
          cur = next;
          if (S.hornHook === 'none') S.hornHook = 'defineProperty';
        },
      });
      M.__nawahAudioHornProp = true;
      M._NawahHorn = cur;
      if (typeof M._NawahHorn === 'function' && M._NawahHorn.__nawahAudioHorn && S.hornHook === 'none') {
        S.hornHook = 'defineProperty';
      }
      return true;
    } catch (e) {
      /* non-configurable export: fall through to the re-arm */
    }
  }
  const cur = M._NawahHorn;
  if (typeof cur === 'function' && !cur.__nawahAudioHorn) {
    M._NawahHorn = wrapHornFn(cur);
    S.hornRewraps++;
    if (S.hornHook === 'none') S.hornHook = 'poll';
    return true;
  }
  return false;
}

function hookModule() {
  const M = typeof window !== 'undefined' ? window.Module : null;
  if (!M) return false;
  let any = false;
  try { any = hookCamera(M) || any; } catch (e) {}
  try { any = hookNodes(M) || any; } catch (e) {}
  try { any = hookHorn(M) || any; } catch (e) {}
  if (any) S.moduleHooked = true;
  return any;
}

function ensureLoop() {
  if (S.raf || typeof requestAnimationFrame !== 'function') return;
  const tick = () => {
    S.raf = requestAnimationFrame(tick);
    if (!S.voices.size) return;
    S.voices.forEach((v) => {
      if (!v.follow || !v.panner) return;
      const p = S.nodePos.get(v.follow);
      if (p) setPannerPos(v.panner, p.x, p.y, p.z);
    });
  };
  S.raf = requestAnimationFrame(tick);
}

/* ------------------------------------------------------------ diagnostics */

function meter(ms) {
  const c = S.ctx;
  if (!c || !S.analyser) return Promise.resolve({ peak: 0, rms: 0, state: 'none' });
  // setInterval, not requestAnimationFrame: rAF stalls on a busy or backgrounded tab,
  // and a stalled meter would report silence for audio that is really playing.
  return new Promise((res) => {
    const buf = new Float32Array(S.analyser.fftSize);
    let peak = 0;
    let sum = 0;
    let n = 0;
    const end = performance.now() + (ms || 200);
    const id = setInterval(() => {
      S.analyser.getFloatTimeDomainData(buf);
      for (let i = 0; i < buf.length; i++) {
        const a = Math.abs(buf[i]);
        if (a > peak) peak = a;
        sum += buf[i] * buf[i];
        n++;
      }
      if (performance.now() >= end) {
        clearInterval(id);
        res({ peak: +peak.toFixed(4), rms: +Math.sqrt(sum / Math.max(1, n)).toFixed(4), state: c.state });
      }
    }, 16);
  });
}

function selfTest(name) {
  const which = name || 'horn';
  if (!OAC) return Promise.resolve({ error: 'no OfflineAudioContext' });
  const gen = SYNTH[which];
  if (!gen) return Promise.resolve({ error: 'no synth named ' + which });
  let oac;
  try { oac = new OAC(1, 48000, 48000); } catch (e) { return Promise.resolve({ error: String(e) }); }
  try { gen(oac, oac.destination, 0.02, {}); } catch (e) { return Promise.resolve({ error: String(e) }); }
  return oac.startRendering().then((buf) => {
    const d = buf.getChannelData(0);
    let peak = 0;
    let sum = 0;
    for (let i = 0; i < d.length; i++) {
      const a = Math.abs(d[i]);
      if (a > peak) peak = a;
      sum += d[i] * d[i];
    }
    return {
      synth: which,
      samples: d.length,
      sampleRate: buf.sampleRate,
      peak: +peak.toFixed(4),
      rms: +Math.sqrt(sum / d.length).toFixed(4),
      nonSilent: peak > 0.01,
    };
  }).catch((e) => ({ error: String(e) }));
}

function stats() {
  const c = S.ctx;
  const out = {
    version: VERSION,
    available: !!AC,
    ctxState: c ? c.state : 'none',
    sampleRate: c ? c.sampleRate : 0,
    currentTime: c ? +c.currentTime.toFixed(3) : 0,
    nodes: S.nodeCount,
    voices: S.voices.size,
    buffers: Array.from(S.buffers.keys()),
    buses: {},
    masterGain: S.master ? +S.master.gain.value.toFixed(3) : null,
    masterVolume: S.masterVolume,
    muted: S.muted,
    hornCalls: S.counters.horn,
    hornAttempts: S.counters.hornAttempts,
    lastPlay: S.lastPlay,
    lastError: S.errors.length ? S.errors[S.errors.length - 1] : null,
    errorCount: S.errors.length,
    playCalls: S.counters.play,
    synthCalls: S.counters.synth,
    lastHornAt: S.counters.lastHornAt,
    hornHook: S.hornHook,
    hornRewraps: S.hornRewraps,
    moduleHooked: S.moduleHooked,
    cameraHooked: S.cameraHooked,
    carNode: S.carNode,
    listener: {
      px: +S.listener.px.toFixed(2), py: +S.listener.py.toFixed(2), pz: +S.listener.pz.toFixed(2),
      fx: +S.listener.fx.toFixed(2), fy: +S.listener.fy.toFixed(2), fz: +S.listener.fz.toFixed(2),
    },
    trackedNodes: S.nodePos.size,
    synths: Object.keys(SYNTH),
  };
  Object.keys(S.buses).forEach((k) => { out.buses[k] = +S.buses[k].gain.value.toFixed(3); });
  if (c && S.analyser) {
    const buf = new Float32Array(S.analyser.fftSize);
    S.analyser.getFloatTimeDomainData(buf);
    let peak = 0;
    let sum = 0;
    for (let i = 0; i < buf.length; i++) {
      const a = Math.abs(buf[i]);
      if (a > peak) peak = a;
      sum += buf[i] * buf[i];
    }
    out.peak = +peak.toFixed(4);
    out.rms = +Math.sqrt(sum / buf.length).toFixed(4);
  }
  return out;
}

function setMasterVolume(v) {
  S.masterVolume = Math.max(0, Math.min(1, +v || 0));
  if (S.master && S.ctx) {
    try { S.master.gain.setTargetAtTime(S.muted ? 0 : S.masterVolume, S.ctx.currentTime, 0.02); } catch (e) {}
  }
  return S.masterVolume;
}

function setBusVolume(name, v) {
  const g = S.buses[name];
  if (!g || !S.ctx) return false;
  try { g.gain.setTargetAtTime(Math.max(0, Math.min(1, +v || 0)), S.ctx.currentTime, 0.02); } catch (e) { return false; }
  return true;
}

function mute(on) {
  S.muted = on == null ? !S.muted : !!on;
  if (S.master && S.ctx) {
    try { S.master.gain.setTargetAtTime(S.muted ? 0 : S.masterVolume, S.ctx.currentTime, 0.02); } catch (e) {}
  }
  return S.muted;
}

/* -------------------------------------------------------------------- API */

const api = {
  version: VERSION,
  available: !!AC,
  get ctx() { return S.ctx; },
  get state() { return S.ctx ? S.ctx.state : 'none'; },

  ensure: ensure,
  unlock: unlock,

  load: load,
  loadAll: loadAll,
  has: (name) => S.buffers.has(name),
  buffers: () => Array.from(S.buffers.keys()),

  play: play,
  playAt: playAt,
  synth: playSynth,
  stop: stop,
  stopAll: stopAll,
  setVolume: setVolume,
  setPosition: setPosition,
  setRate: setRate,
  setLoop: setLoop,

  horn: horn,
  footstep: (opts) => play('footstep', opts),
  impact: (opts) => play('impact', opts),
  ui: (opts) => play('ui', opts),
  music: (name, opts) => play(name, Object.assign({ bus: 'music', loop: true }, opts || {})),
  engine: {
    start: (opts) => play('engine', Object.assign({ bus: 'engine', loop: true }, opts || {})),
    stop: (v, fade) => stop(v, fade),
    setRPM: (v, rpm) => { if (v && v.setRPM) { v.setRPM(rpm); return true; } return false; },
  },
  ambience: (opts) => play('ambience', Object.assign({ bus: 'music', loop: true }, opts || {})),

  attach: attach,
  setListener: setListener,
  setMasterVolume: setMasterVolume,
  setBusVolume: setBusVolume,
  mute: mute,

  /* One call that answers "why is there no sound?" with a trace, not a guess. */
  debug: function (name) {
    const which = name || 'horn';
    const c = ensure();
    const before = { voices: S.voices.size, nodes: S.nodeCount };
    const v = play(which, {});
    const after = { voices: S.voices.size, nodes: S.nodeCount };
    return {
      name: which,
      ctxState: c ? c.state : 'none',
      sampleRate: c ? c.sampleRate : 0,
      hasFile: S.buffers.has(which),
      hasSynth: !!SYNTH[which],
      lastPlay: S.lastPlay,
      lastError: S.errors.length ? S.errors[S.errors.length - 1] : null,
      voice: v ? { id: v.id, kind: v.kind, bus: v.bus, routed: v.routed, sources: v.sources.length, alive: !v.stopped } : null,
      voicesBefore: before.voices,
      voicesAfter: after.voices,
      nodesBefore: before.nodes,
      nodesAfter: after.nodes,
      masterGain: S.master ? S.master.gain.value : null,
      buses: Object.keys(S.buses).reduce(function (acc, k) { acc[k] = S.buses[k].gain.value; return acc; }, {}),
    };
  },
  stats: stats,
  meter: meter,
  selfTest: selfTest,
  hooks: () => ({
    moduleHooked: S.moduleHooked,
    cameraHooked: S.cameraHooked,
    hornHook: S.hornHook,
    hornRewraps: S.hornRewraps,
    trackedNodes: S.nodePos.size,
    carNode: S.carNode,
  }),
};

if (typeof window !== 'undefined') {
  window.NawahAudio = api;
  installGestureUnlock();
  hookModule();
  setInterval(hookModule, 250);
}

export default api;
