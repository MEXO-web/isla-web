/* open_world_vertical_slice - the gameplay layer.
 *
 * Loaded from nawah/audio.mjs with a dynamic import that is allowed to fail:
 *   import('./slice/game.mjs?v=36').catch(function (e) { console.warn('nawah: slice game layer did not load', e); });
 *
 * WHAT THIS FILE IS
 * The engine has a world and a renderer; play.js and play-patch.mjs have a player, a
 * camera and a car that moves. What none of them has is a game: a reason to walk
 * somewhere, something to do when you get there, a way to know how you are doing, and a
 * way to come back to it. That is this file, and it adds nothing else.
 *
 * WHAT IT DOES NOT DO
 * It does not re-implement anything the page already has. Movement, the camera and the
 * car's integration belong to play-patch.mjs (window.__nawahPatchInfo is its state, and
 * its numbers are the ones the renderer already uses). This file reads that state,
 * decides what the game wants to happen, and drives the existing systems through their
 * own entry points: _NawahInputMove for walking, _NawahEnterVehicle / _NawahExitVehicle /
 * _NawahVehicleDrive for the car. When the patch grows the two setters this file asks
 * for (a camera target and a player position), it uses them; until then it falls back to
 * the engine's own camera exports and says so in __nawahSlice.info().motionSource rather
 * than pretending the position it shows is the one the renderer drew.
 *
 * NOTHING HERE IS A SHADOW. The scene draws contact-shadow quads under actors because
 * the wasm's shadow pass cannot see them; they are a visual representation of contact,
 * not real shadows, and nothing in this file describes them as shadows.
 */
import { installCardStyles, createMissionCard, createPrompt, createToast, missionDots }
  from '../hud/mission-card.mjs';
import { validateMission, MISSION_ERROR_OBJECTIVE }
  from '../hud/mission-doc.mjs';

(function () {
  'use strict';

  var BUILD = 'v36';
  var SAVE_KEY = 'nawah.slice.save.v1';
  var SCENE = /open_world_vertical_slice/i;

  /* The world this slice is laid out on. These four points are the contract with
     scenes/open_world_vertical_slice.nawah (see slice/build.mjs, POINTS): the marker
     models are placed on them, so moving one means moving the other. */
  var POINTS = {
    spawn: { x: 0.0, z: 0.0 },
    car: { x: 4.4, z: -7.0 },
    giver: { x: -7.0, z: -8.0, label: 'طلب التوصيل', hint: 'اتكلم مع الراجل' },
    target: { x: 7.0, z: 60.0, label: 'نقطة التسليم', hint: 'سلّم الطلب' }
  };
  var REACH = 4.5;          // how close counts as "at" a point, metres
  var REACH_GIVER = REACH;  // the document may set these two separately
  var REACH_TARGET = REACH;
  var WALK = 1.4, RUN = 5.0; // the patch's own speeds, used only if this file must move the player
  var ROAD = 5.5;           // kerb distance from the avenue's centre line

  var M = null;
  var info = {
    version: BUILD,
    startedAt: 0,
    scene: '',
    ready: false,
    motionSource: 'none',   // 'patch' | 'self' | 'none'
    cameraSource: 'none',   // 'patch' | 'engine' | 'none'
    errors: [],
    notes: []
  };

  var sawStats = { triangles: 0, draws: 0, fps: 0, at: 0 };
  (function hookStats() {
    var prev = window.nawahStats;
    window.nawahStats = function (st) {
      try {
        if (st) {
          if (typeof st.triangles === 'number') sawStats.triangles = st.triangles;
          if (typeof st.draws === 'number') sawStats.draws = st.draws;
          if (typeof st.fps === 'number') sawStats.fps = st.fps;
          sawStats.at = Date.now();
        }
      } catch (e) { /* never throw from a stats callback */ }
      if (typeof prev === 'function') { try { return prev(st); } catch (e) { /* ignore */ } }
    };
  })();

  function note(s) { info.notes.push(s); if (info.notes.length > 40) info.notes.shift(); }
  function fail(s) { info.errors.push(s); if (info.errors.length > 40) info.errors.shift(); }
  function safe(label, fn, fallback) {
    try { return fn(); } catch (e) { fail(label + ': ' + String((e && e.message) || e)); return fallback; }
  }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function round2(v) { return Math.round(v * 100) / 100; }
  function dist(ax, az, bx, bz) { var dx = ax - bx, dz = az - bz; return Math.sqrt(dx * dx + dz * dz); }

  /* ---------------------------------------------------------------- the page's state */

  function patch() { return window.__nawahPatchInfo || null; }
  function patchState() { var p = patch(); return p ? p.state : null; }

  /* The player's position as the renderer is actually using it. The patch integrates it
     and publishes it every few frames; when the patch is not there (a different build,
     or ?slice=self), this file integrates it itself. */
  var self = { x: POINTS.spawn.x, y: 0.0, z: POINTS.spawn.z, yaw: 0, has: false };

  function playerPos() {
    var p = patch();
    /* When this layer owns the motion, its own numbers are the ones it moved the node
       with, so they are the truth. The patch's copy is frozen at its start point and
       reading it would put the mission markers in the wrong place. */
    if (motion.own && self.has) return { x: self.x, y: self.y, z: self.z, source: 'self' };
    if (p && p.player && typeof p.player.x === 'number') {
      return { x: p.player.x, y: p.player.y, z: p.player.z, source: 'patch' };
    }
    if (self.has) return { x: self.x, y: self.y, z: self.z, source: 'self' };
    return { x: POINTS.spawn.x, y: 0.0, z: POINTS.spawn.z, source: 'spawn' };
  }

  function carState() {
    var p = patch();
    if (p && p.vehicle && typeof p.vehicle.x === 'number') {
      return { x: p.vehicle.x, y: p.vehicle.y, z: p.vehicle.z, speed: p.vehicle.speed || 0, yaw: p.vehicle.yaw || 0, source: 'patch' };
    }
    return { x: POINTS.car.x, y: 0.0, z: POINTS.car.z, speed: 0, yaw: 0, source: 'parked' };
  }

  function inCar() {
    var p = patch();
    if (p && typeof p.riding === 'boolean') return p.riding;
    return vehicle.riding;
  }

  /* ------------------------------------------------------------------------- motion */

  /* Two ways to move the player, and both are real:
   *  - the patch owns it (default). This file only feeds input through the engine's own
   *    input entry point, which is exactly what the touch pad and the keyboard feed.
   *  - this file owns it (?slice=self, or the patch is absent). Then it integrates the
   *    input itself, probes the world for a wall with the engine's overlap query, and
   *    writes the player's node.
   * Nothing here moves a number that the renderer does not use. */
  var motion = {
    fwd: 0, right: 0, sprint: 0,
    own: false,
    nodeName: null,
    lastWrite: 0
  };

  function nodeNamePtr(name) {
    if (!M || typeof M.stringToUTF8 !== 'function' || !M.HEAPU8) return 0;
    var ptr = M.HEAPU8.length - 3072;
    M.stringToUTF8(name, ptr, 200);
    return ptr;
  }

  function findPlayerNode() {
    return safe('find player node', function () {
      var n = M._NawahNodeCount ? M._NawahNodeCount() : 0;
      for (var i = 0; i < n; i++) {
        var p = M._NawahNodeName(i);
        var nm = p && M.UTF8ToString ? M.UTF8ToString(p) : '';
        if (nm && /man\.glb/i.test(nm)) return nm;
      }
      return null;
    }, null);
  }

  function blocked(x, z) {
    /* The engine's own overlap query: 1 means something solid is there. The player's
       capsule is 0.6 m across, so the probe is that box at knee height. */
    return safe('overlap', function () {
      if (typeof M._NawahOverlapBox !== 'function') return 0;
      return M._NawahOverlapBox(x - 0.3, 0.4, z - 0.3, x + 0.3, 1.6, z + 0.3);
    }, 0);
  }

  function setNodePos(name, x, y, z) {
    return safe('set node', function () {
      var ptr = nodeNamePtr(name);
      if (!ptr || typeof M._NawahSetNodePosition !== 'function') return 0;
      return M._NawahSetNodePosition(ptr, x, y, z);
    }, 0);
  }

  function setNodeRot(name, rad) {
    return safe('set node rot', function () {
      var ptr = nodeNamePtr(name);
      if (!ptr || typeof M._NawahSetNodeRotation !== 'function') return 0;
      return M._NawahSetNodeRotation(ptr, rad);
    }, 0);
  }

  function feedInput(fwd, right, sprint) {
    return safe('input', function () {
      if (typeof M._NawahInputMove !== 'function') return 0;
      return M._NawahInputMove(fwd, right, 0, sprint ? 1 : 0);
    }, 0);
  }

  function stepMotion(dt) {
    /* Default: the patch reads the same input and integrates. We hand it the stick.
       Self mode: integrate here, and keep the node on the numbers. */
    if (!motion.own) return;
    var speed = motion.sprint ? RUN : WALK;
    var nx = self.x + motion.right * speed * dt;
    var nz = self.z + motion.fwd * speed * dt;
    if (!blocked(nx, self.z)) self.x = clamp(nx, -190, 190);
    if (!blocked(self.x, nz)) self.z = clamp(nz, -190, 190);
    if (motion.fwd || motion.right) self.yaw = Math.atan2(motion.right, motion.fwd);
    self.has = true;
    if (!motion.nodeName) motion.nodeName = findPlayerNode();
    if (motion.nodeName) {
      setNodePos(motion.nodeName, self.x, self.y + 0.02, self.z);
      if (motion.fwd || motion.right) setNodeRot(motion.nodeName, self.yaw);
    }
  }

  /* ------------------------------------------------------------------------ vehicle */

  var vehicle = {
    riding: false,
    enter: function () {
      var rc = safe('enter vehicle', function () {
        return typeof M._NawahEnterVehicle === 'function' ? M._NawahEnterVehicle() : 0;
      }, 0);
      vehicle.riding = rc === 1;
      note('enter vehicle -> ' + rc);
      /* one zero-input drive call publishes the patch's vehicle state (position and
         speed) so the HUD and the map show the car where the renderer put it, without
         moving it */
      if (rc === 1) vehicle.drive(0, 0, 0, 0);
      return rc;
    },
    exit: function () {
      var rc = safe('exit vehicle', function () {
        return typeof M._NawahExitVehicle === 'function' ? M._NawahExitVehicle() : 0;
      }, 0);
      if (rc === 1) vehicle.riding = false;
      note('exit vehicle -> ' + rc);
      return rc;
    },
    drive: function (steer, throttle, brake, handbrake) {
      return safe('drive', function () {
        if (typeof M._NawahVehicleDrive !== 'function') return 0;
        return M._NawahVehicleDrive(steer || 0, throttle || 0, brake || 0, handbrake || 0);
      }, 0);
    }
  };

  /* ------------------------------------------------------------------------ mission */

  /* The mission DOCUMENT, not a copy of it. Everything a player reads is a field
     here, and the generated document at slice/mission/delivery-1.mission.json
     replaces these values when it arrives. The defaults are exactly what this file
     used to hard-code, so a missing or broken document leaves the slice working and
     only loses the generated data - it never loses the mission.
     MISSION.source says which is in force, and __nawahSlice.state() reports it. */
  /* THE MISSION DOCUMENT, AND NOTHING ELSE.
     There are no built-in strings here on purpose. This file used to carry the
     same words as a fallback, so a missing document produced a mission that ran
     perfectly on data nobody could see - the exact failure this project keeps
     finding. Now a missing or wrong document is a visible error and the mission
     is disabled until it loads: no points on the map, no key prompt, no accept. */
  var MISSION = {
    id: '',
    title: '',
    objective: '',
    objective_active: '',
    objective_complete: '',
    accept_text: '',
    complete_text: '',
    prompt_accept: '',
    prompt_wait: '',
    prompt_deliver: '',
    prompt_target_idle: '',
    distance_prefix: '',
    distance_suffix: '',
    loaded: false,
    error: '',
    source: 'none',
    document: ''
  };

  /* Take the document's own numbers, all of them or none. */
  function applyMissionDocument(d) {
    var v = validateMission(d);
    if (!v.ok) {
      MISSION.loaded = false;
      MISSION.source = 'error';
      MISSION.error = v.errors.join('; ');
      console.error('nawah slice: mission document rejected - ' + MISSION.error);
      note('mission document rejected: ' + MISSION.error);
      if (hud.card) { hud.card.setObjective(MISSION_ERROR_OBJECTIVE); hud.card.setDistance(MISSION.error); }
      return false;
    }
    ['id', 'title', 'objective', 'objective_active', 'objective_complete', 'accept_text',
     'complete_text', 'prompt_accept', 'prompt_wait', 'prompt_deliver',
     'prompt_target_idle', 'distance_prefix', 'distance_suffix'].forEach(function (k) {
      MISSION[k] = d[k];
    });
    MISSION.loaded = true;
    MISSION.error = '';
    MISSION.source = 'document';
    MISSION.document = d.basis || '';
    mission.giver.x = d.giver.x; mission.giver.z = d.giver.z;
    mission.target.x = d.target.x; mission.target.z = d.target.z;
    REACH_GIVER = d.giver.radius;
    REACH_TARGET = d.target.radius;
    mission.title = MISSION.title;
    if (hud.card) hud.card.setTitle(MISSION.title);
    note('mission document: ' + MISSION.id + ' giver ' + mission.giver.x + ',' + mission.giver.z +
         ' target ' + mission.target.x + ',' + mission.target.z);
    return true;
  }

  /* Read the generated document. A failure is loud: the card says what went wrong
     and the mission stays disabled. */
  function loadMissionDocument() {
    var url;
    try { url = new URL('./mission/delivery-1.mission.json', import.meta.url).href; }
    catch (e) { fail('mission document url: ' + e); MISSION.error = String(e); return; }
    fetch(url, { cache: 'no-cache' }).then(function (r) {
      if (!r.ok) throw new Error('mission document not found: HTTP ' + r.status + ' at ' + url);
      return r.json();
    }).then(applyMissionDocument).catch(function (e) {
      var why = (e && e.message) ? e.message : String(e);
      MISSION.loaded = false;
      MISSION.source = 'error';
      MISSION.error = why;
      fail('mission document: ' + why);
      console.error('nawah slice: mission document could not be loaded - ' + why);
      if (hud.card) { hud.card.setObjective(MISSION_ERROR_OBJECTIVE); hud.card.setDistance(why); }
    });
  }

  var mission = {
    id: 'delivery-1',
    title: 'توصيل طلب',
    state: 'idle',           // idle | active | complete
    startedAt: 0,
    completedAt: 0,
    target: { x: POINTS.target.x, z: POINTS.target.z },
    giver: { x: POINTS.giver.x, z: POINTS.giver.z },
    accept: function () {
      if (mission.state !== 'idle') return false;
      mission.state = 'active';
      mission.startedAt = Date.now();
      save();
      toast(MISSION.accept_text);
      return true;
    },
    complete: function () {
      if (mission.state !== 'active') return false;
      mission.state = 'complete';
      mission.completedAt = Date.now();
      save();
      toast(MISSION.complete_text);
      return true;
    },
    distance: function (p) { return dist(p.x, p.z, mission.target.x, mission.target.z); }
  };

  /* --------------------------------------------------------------------------- save */

  function save() {
    return safe('save', function () {
      var p = playerPos();
      var data = {
        v: 1,
        at: Date.now(),
        player: { x: round2(p.x), z: round2(p.z) },
        mission: { state: mission.state, startedAt: mission.startedAt, completedAt: mission.completedAt },
        car: { x: round2(carState().x), z: round2(carState().z) }
      };
      window.localStorage.setItem(SAVE_KEY, JSON.stringify(data));
      note('saved ' + JSON.stringify(data.mission.state));
      return data;
    }, null);
  }

  function loadSave() {
    return safe('load', function () {
      var raw = window.localStorage.getItem(SAVE_KEY);
      if (!raw) return null;
      var d = JSON.parse(raw);
      return d && d.v === 1 ? d : null;
    }, null);
  }

  function restore() {
    var d = loadSave();
    if (!d) { note('no save to restore'); return { restored: false, reason: 'no save' }; }
    if (d.mission && d.mission.state) {
      mission.state = d.mission.state;
      mission.startedAt = d.mission.startedAt || 0;
      mission.completedAt = d.mission.completedAt || 0;
    }
    var moved = false;
    var how = 'none';
    if (d.player) {
      if (window.__nawahGameHooks && typeof window.__nawahGameHooks.setPlayer === 'function') {
        /* the patch's setter, once it exists: the position the renderer will use */
        moved = window.__nawahGameHooks.setPlayer(d.player.x, d.player.z) !== false;
        how = 'patch setter';
      } else if (typeof M.setPlayer === 'function') {
        var rc2 = safe('patch setPlayer', function () { return M.setPlayer(d.player.x, d.player.z); }, 0);
        moved = rc2 === 1;
        how = 'patch setPlayer';
      } else if (motion.own) {
        self.x = d.player.x; self.z = d.player.z; self.has = true;
        moved = true;
        how = 'self';
      } else {
        /* No setter and the patch owns the position: this file can write the node, but
           the patch would overwrite it on the next frame. Say that instead of showing a
           position that is not the one being drawn. */
        var nm = motion.nodeName || findPlayerNode();
        if (nm) { setNodePos(nm, d.player.x, 0.02, d.player.z); how = 'node only (patch overwrites)'; }
        moved = false;
      }
    }
    note('restore: ' + how);
    return { restored: true, mission: mission.state, moved: moved, how: how, player: d.player || null };
  }

  function clearSave() {
    return safe('clear save', function () { window.localStorage.removeItem(SAVE_KEY); return true; }, false);
  }

  /* --------------------------------------------------------------------------- HUD */

  var hud = { root: null, map: null, mapCtx: null, els: {}, last: {} };

  function el(tag, css, text) {
    var e = document.createElement(tag);
    if (css) e.style.cssText = css;
    if (text != null) e.textContent = text;
    return e;
  }

  function buildHud() {
    if (hud.root) return;
    var css = document.createElement('style');
    css.id = 'nawah-slice-style';
    css.textContent = [
      /* The card family - .card, .mission, .prompt, .toast and the hud's own
         typography - is NOT here any more. It lives in hud/mission-card.mjs, which
         the generated games import too, so there is one card and one place to
         change it. What is left below is this slice's own chrome. */
      '#nawah-slice{position:fixed;inset:0;z-index:2147482000;pointer-events:none}',
      '#nawah-slice .mapwrap{position:absolute;left:14px;bottom:14px;padding:6px}',
      '#nawah-slice canvas{display:block;width:152px;height:152px;border-radius:8px}',
      '#nawah-slice .speed{position:absolute;left:14px;bottom:184px;padding:6px 10px;min-width:96px;text-align:center;',
      'font:700 20px/1.1 ui-monospace,monospace;letter-spacing:.02em}',
      '#nawah-slice .speed small{display:block;font:500 10px/1.4 system-ui;color:#9fb4c7;letter-spacing:.08em}',
      '#nawah-slice .speed.off{display:none}',
      /* Top-left, in a 2x2 grid: the page's own touch pad owns the whole right side and
         the bottom-left corner, and the mission card owns the top-right. This is the one
         quiet corner on a landscape phone. */
      '#nawah-slice .btns{position:absolute;left:12px;top:52px;display:grid;',
      'grid-template-columns:repeat(2,64px);grid-auto-rows:64px;gap:10px;pointer-events:none}',
      '#nawah-slice .btn{pointer-events:auto;width:64px;height:64px;border-radius:50%;display:flex;',
      'align-items:center;justify-content:center;flex-direction:column;gap:1px;background:rgba(10,18,30,.78);',
      'border:1px solid rgba(150,220,255,.3);color:#eaf4ff;font:600 11px/1.1 system-ui;',
      'touch-action:manipulation;-webkit-tap-highlight-color:transparent;user-select:none}',
      '#nawah-slice .btn b{font:700 15px/1 ui-monospace,monospace}',
      '#nawah-slice .btn:active{background:rgba(70,150,220,.55)}',
      '#nawah-slice .btn.hot{border-color:#7fd4ff;box-shadow:0 0 0 2px rgba(127,212,255,.35)}',
      '#nawah-slice .hint{position:absolute;left:14px;top:14px;max-width:calc(100vw - 300px);padding:6px 10px;font:500 11px/1.5 system-ui;color:#a9bccc}'
    ].join('');
    (document.head || document.documentElement).appendChild(css);

    var root = el('div');
    root.id = 'nawah-slice';
    root.className = 'nawah-hud';

    /* the mission card, its prompt and its toast come from hud/mission-card.mjs -
       the same three things the generated games use, so the two can never drift */
    hud.card = createMissionCard(document, { title: mission.title, objective: MISSION.objective });
    hud.els.missionTitle = hud.card.els.n;
    hud.els.missionObj = hud.card.els.o;
    hud.els.missionDist = hud.card.els.d;
    root.appendChild(hud.card.root);

    var mapwrap = el('div', null, null);
    mapwrap.className = 'card mapwrap';
    var cv = document.createElement('canvas');
    cv.width = 304; cv.height = 304;   // 2x for the phone's dpr, drawn at 152 css px
    mapwrap.appendChild(cv);
    root.appendChild(mapwrap);
    hud.map = cv;
    hud.mapCtx = cv.getContext('2d');

    hud.els.speed = el('div', null, null);
    hud.els.speed.className = 'card speed off';
    hud.els.speed.innerHTML = '<span id="nawah-slice-kmh">0</span><small>كم/س</small>';
    root.appendChild(hud.els.speed);
    hud.els.kmh = hud.els.speed.querySelector('#nawah-slice-kmh');

    hud.prompt = createPrompt(document);
    hud.els.prompt = hud.prompt.root;
    root.appendChild(hud.prompt.root);

    hud.toast = createToast(document, { ms: 2200 });
    hud.els.toast = hud.toast.root;
    root.appendChild(hud.toast.root);

    hud.els.hint = el('div', null, 'E تفاعل · Shift جري · F ركوب · R إعادة');
    hud.els.hint.className = 'card hint';
    root.appendChild(hud.els.hint);

    var btns = el('div', null, null);
    btns.className = 'btns';
    hud.els.interact = button('تفاعل', 'E', function () { interact(); });
    hud.els.carBtn = button('ركوب', 'F', function () { toggleCar(); });
    hud.els.sprint = button('جري', '⇧', function () { toggleSprint(); }, true);
    hud.els.restart = button('إعادة', 'R', function () { restart(); });
    [hud.els.interact, hud.els.carBtn, hud.els.sprint, hud.els.restart].forEach(function (b) { btns.appendChild(b); });
    root.appendChild(btns);

    (document.body || document.documentElement).appendChild(root);
    hud.root = root;
  }

  function button(label, key, onDown, toggle) {
    var b = el('div', null, null);
    b.className = 'btn';
    b.appendChild(el('b', null, key));
    b.appendChild(el('span', null, label));
    var fire = function (ev) { ev.preventDefault(); ev.stopPropagation(); onDown(); };
    b.addEventListener('pointerdown', fire, { passive: false });
    if (toggle) b.dataset.toggle = '1';
    return b;
  }

  function toast(text) {
    if (!hud.toast) return;
    hud.toast.say(text);
  }

  /* The minimap is drawn from the world's own layout, not from a picture: the avenue runs
     along x = 0 with its kerbs at |x| = 5.5, the cross street runs along z = 0, and the
     frontages sit at |x| = 10 and |z| = 10 (that is where world_320 puts its terraces).
     Everything else on the map is a marker or the player, so the map can never disagree
     with where the player actually is. */
  var MAP = { min: -170, max: 170, size: 304 };

  function mapXY(x, z) {
    var t = function (v) { return (v - MAP.min) / (MAP.max - MAP.min) * MAP.size; };
    return [t(x), MAP.size - t(z)];
  }

  function drawMap(p) {
    var g = hud.mapCtx;
    if (!g) return;
    var S = MAP.size;
    g.clearRect(0, 0, S, S);
    g.fillStyle = '#0d1622';
    g.fillRect(0, 0, S, S);

    /* the two avenues: road band plus kerb lines */
    var kerb = ROAD / (MAP.max - MAP.min) * S;
    g.fillStyle = '#1d2735';
    g.fillRect(mapXY(0, 0)[0] - kerb, 0, kerb * 2, S);
    g.fillRect(0, mapXY(0, 0)[1] - kerb, S, kerb * 2);
    g.strokeStyle = 'rgba(150,200,255,.18)';
    g.lineWidth = 1;
    g.beginPath();
    g.moveTo(mapXY(0, 0)[0] - kerb, 0); g.lineTo(mapXY(0, 0)[0] - kerb, S);
    g.moveTo(mapXY(0, 0)[0] + kerb, 0); g.lineTo(mapXY(0, 0)[0] + kerb, S);
    g.moveTo(0, mapXY(0, 0)[1] - kerb); g.lineTo(S, mapXY(0, 0)[1] - kerb);
    g.moveTo(0, mapXY(0, 0)[1] + kerb); g.lineTo(S, mapXY(0, 0)[1] + kerb);
    g.stroke();

    /* the two frontage lines: where the buildings are */
    g.strokeStyle = 'rgba(127,212,255,.10)';
    [10, -10].forEach(function (v) {
      g.beginPath(); g.moveTo(mapXY(v, 0)[0], 0); g.lineTo(mapXY(v, 0)[0], S); g.stroke();
      g.beginPath(); g.moveTo(0, mapXY(0, v)[1]); g.lineTo(S, mapXY(0, v)[1]); g.stroke();
    });

    function dot(x, z, colour, r, ring) {
      var q = mapXY(x, z);
      g.beginPath(); g.arc(q[0], q[1], r, 0, Math.PI * 2);
      g.fillStyle = colour; g.fill();
      if (ring) { g.strokeStyle = ring; g.lineWidth = 2; g.stroke(); }
    }

    /* mission markers, and the car. What a state shows on the map is the shared
       module's table, so a generated game draws the same dots for the same state. */
    if (MISSION.loaded) {
      missionDots(mission.state, mission.giver, mission.target).forEach(function (m) {
        dot(m.x, m.z, m.colour, m.r, m.ring);
      });
    }
    var c = carState();
    if (!inCar()) dot(c.x, c.z, '#ff8fa3', 4, null);

    /* the player: a triangle pointing the way he faces */
    var q = mapXY(p.x, p.z);
    var yaw = (patch() && patch().playerYaw) || self.yaw || 0;
    g.save();
    g.translate(q[0], q[1]);
    g.rotate(-yaw + Math.PI / 2);
    g.beginPath();
    g.moveTo(0, -8); g.lineTo(5.5, 6); g.lineTo(-5.5, 6); g.closePath();
    g.fillStyle = '#ffffff'; g.fill();
    g.restore();
    g.strokeStyle = 'rgba(255,255,255,.22)';
    g.lineWidth = 2; g.strokeRect(1, 1, S - 2, S - 2);
  }

  /* --------------------------------------------------------------- interaction points */

  function points() {
    var out = [];
    if (MISSION.loaded) {
      out.push({ id: 'giver', kind: 'mission', x: mission.giver.x, z: mission.giver.z,
                 label: POINTS.giver.label, hint: 'اتكلم مع الراجل', action: 'E', radius: REACH_GIVER });
      out.push({ id: 'target', kind: 'deliver', x: mission.target.x, z: mission.target.z,
                 label: POINTS.target.label, hint: 'سلّم الطلب', action: 'E', radius: REACH_TARGET });
    }
    var c = carState();
    out.push({ id: 'car', kind: 'vehicle', x: c.x, z: c.z,
               label: inCar() ? 'العربية' : 'عربية مركونة', hint: inCar() ? 'انزل' : 'اركب', action: 'F' });
    return out;
  }

  function nearest(p) {
    var best = null, bestD = 1e9;
    points().forEach(function (pt) {
      var d = dist(p.x, p.z, pt.x, pt.z);
      if (d < bestD) { bestD = d; best = pt; }
    });
    return best ? { point: best, distance: bestD } : null;
  }

  function interact() {
    var p = playerPos();
    if (!MISSION.loaded) {
      toast(MISSION_ERROR_OBJECTIVE);
      return { ok: false, reason: 'mission unavailable', error: MISSION.error };
    }
    var n = nearest(p);
    if (!n || n.distance > (n.point.radius || REACH)) { toast('مفيش حاجة قريبة'); return { ok: false, reason: 'nothing near' }; }
    var pt = n.point;
    if (pt.kind === 'mission') {
      if (mission.state === 'idle') { mission.accept(); return { ok: true, action: 'mission-accepted' }; }
      if (mission.state === 'complete') return { ok: true, action: 'mission-state', state: 'complete' };
      toast('المهمة شغالة، وصّل الطلب');
      return { ok: true, action: 'mission-state', state: mission.state };
    }
    if (pt.kind === 'deliver') {
      if (mission.state === 'active') { mission.complete(); return { ok: true, action: 'mission-completed' }; }
      if (mission.state === 'complete') return { ok: true, action: 'mission-state', state: 'complete' };
      toast('مفيش طلب معاك');
      return { ok: true, action: 'mission-state', state: mission.state };
    }
    if (pt.kind === 'vehicle') {
      return toggleCar();
    }
    return { ok: false, reason: 'unknown point' };
  }

  function toggleCar() {
    var p = playerPos();
    if (inCar()) {
      var rc = vehicle.exit();
      toast(rc === 1 ? 'نزلت من العربية' : 'مش عارف أنزل');
      return { ok: rc === 1, exit: rc };
    }
    var c = carState();
    var d = dist(p.x, p.z, c.x, c.z);
    if (d > REACH + 2.5) { toast('العربية بعيدة'); return { ok: false, reason: 'car far', distance: round2(d) }; }
    var rc2 = vehicle.enter();
    toast(rc2 === 1 ? 'ركبت العربية' : 'مش عارف أركب');
    return { ok: rc2 === 1, enter: rc2 };
  }

  function toggleSprint() {
    motion.sprint = motion.sprint ? 0 : 1;
    if (hud.els.sprint) hud.els.sprint.classList.toggle('hot', !!motion.sprint);
    return motion.sprint;
  }

  function restart() {
    save();
    note('restart');
    window.location.reload();
    return true;
  }

  /* ---------------------------------------------------------------------- the frame */

  var lastT = 0, frame = 0;

  function tick() {
    window.requestAnimationFrame(tick);
    var now = performance.now();
    var dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016;
    lastT = now;
    frame++;
    if (!info.ready) return;

    /* The geometry flag is checked on the frame, not on a timer: this loop is the one
       thing known to be running (it is what paints the HUD), and a timer can be starved
       by a heavy frame. */
    if (!window.__nawahSawGeometry) announceGeometry();

    stepMotion(dt);
    if (!motion.own) feedInput(motion.fwd, motion.right, motion.sprint);

    var p = playerPos();
    var n = nearest(p);

    /* camera: the patch owns it. When it has published its setter, hand it the point it
       should orbit (the car while driving, the player on foot). Without the setter this
       file does not fight for the camera - it leaves the patch's own numbers alone. */
    if (motion.own) {
      /* No setter yet, so the camera is placed from the same numbers that moved the
         player. This is the fallback the layer owns and gives up the moment the patch
         publishes __nawahGameHooks.setCameraTarget. */
      safe('camera', function () {
        var back = 6.5, up = 3.2;
        var fx = Math.sin(self.yaw || 0), fz = Math.cos(self.yaw || 0);
        if (typeof M._NawahSetCameraPosition === 'function') M._NawahSetCameraPosition(p.x - fx * back, (p.y || 0) + up, p.z - fz * back);
        if (typeof M._NawahSetCameraTarget === 'function') M._NawahSetCameraTarget(p.x, (p.y || 0) + 1.2, p.z);
      });
      info.cameraSource = 'engine';
    }
    if (window.__nawahGameHooks && typeof window.__nawahGameHooks.setCameraTarget === 'function') {
      var t = inCar() ? carState() : p;
      safe('camera target', function () { window.__nawahGameHooks.setCameraTarget(t.x, t.y || 0, t.z); });
      info.cameraSource = 'patch';
    }

    if (frame % 3 === 0) {
      drawMap(p);
      updateHud(p, n);
    }
  }

  function updateHud(p, n) {
    if (!hud.root) return;
    var obj = '';
    var d = '';
    /* Every word here is a field of the mission document, so the panel and the
       document cannot disagree about what the job is. */
    /* no document, no mission: say why instead of running on invisible data */
    if (!MISSION.loaded) {
      if (hud.els.missionObj.textContent !== MISSION_ERROR_OBJECTIVE) hud.els.missionObj.textContent = MISSION_ERROR_OBJECTIVE;
      if (hud.els.missionDist.textContent !== MISSION.error) hud.els.missionDist.textContent = MISSION.error || '';
      hud.els.prompt.classList.toggle('on', false);
      return;
    }
    if (mission.state === 'idle') {
      obj = MISSION.objective;
      d = MISSION.distance_prefix + Math.round(dist(p.x, p.z, mission.giver.x, mission.giver.z)) + MISSION.distance_suffix;
    } else if (mission.state === 'active') {
      obj = MISSION.objective_active;
      d = MISSION.distance_prefix + Math.round(mission.distance(p)) + MISSION.distance_suffix;
    } else {
      obj = MISSION.objective_complete;
      d = '';
    }
    if (hud.els.missionObj.textContent !== obj) hud.els.missionObj.textContent = obj;

    var c = carState();
    var riding = inCar();
    hud.els.speed.classList.toggle('off', !riding);
    if (riding) {
      var kmh = Math.round(Math.abs(c.speed) * 3.6);
      if (hud.els.kmh.textContent !== String(kmh)) hud.els.kmh.textContent = String(kmh);
    }

    var near = n && n.distance <= (n.point.radius || REACH) ? n.point : null;
    /* The job is done: the giver and the drop-off stop asking for a key, and the
       prompt goes quiet instead of telling the player the man is still waiting. */
    if (near && mission.state === 'complete' && (near.kind === 'mission' || near.kind === 'deliver')) near = null;
    var label = '';
    if (near) {
      if (near.kind === 'mission') label = mission.state === 'idle' ? MISSION.prompt_accept : MISSION.prompt_wait;
      else if (near.kind === 'deliver') label = mission.state === 'active' ? MISSION.prompt_deliver : MISSION.prompt_target_idle;
      else if (near.kind === 'vehicle') label = riding ? 'F — انزل' : 'F — اركب العربية';
    }
    /* Inside reach the distance stops being the message and the key takes over - in the
       card itself, not only in the prompt at the bottom. A number counting down to zero
       that means nothing when it gets there is worse than no number. This is the same
       rule the generated HUD follows, so the two games read the same. */
    if (label && near && (near.kind === 'mission' || near.kind === 'deliver')) {
      if (hud.els.missionDist.textContent !== label) hud.els.missionDist.textContent = label;
      if (hud.els.missionDist.className !== 'd go') hud.els.missionDist.className = 'd go';
    } else {
      if (hud.els.missionDist.textContent !== d) hud.els.missionDist.textContent = d;
      if (hud.els.missionDist.className !== 'd') hud.els.missionDist.className = 'd';
    }
    hud.els.prompt.classList.toggle('on', !!label);
    if (label && hud.els.prompt.textContent !== label) hud.els.prompt.textContent = label;
    hud.els.interact.classList.toggle('hot', !!(near && near.kind !== 'vehicle'));
    hud.els.carBtn.classList.toggle('hot', !!(near && near.kind === 'vehicle'));
  }

  /* ------------------------------------------------------------------------- input */

  var keys = {};

  function onKey(e) {
    if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
    var down = e.type === 'keydown';
    var code = e.code || '';
    if (code === 'KeyE') { if (down && !keys.KeyE) interact(); keys.KeyE = down; return; }
    if (code === 'KeyF') { if (down && !keys.KeyF) toggleCar(); keys.KeyF = down; return; }
    if (code === 'KeyR') { if (down && !keys.KeyR) restart(); keys.KeyR = down; return; }
    if (code === 'ShiftLeft' || code === 'ShiftRight') { motion.sprint = down ? 1 : 0; if (hud.els.sprint) hud.els.sprint.classList.toggle('hot', !!motion.sprint); keys[code] = down; return; }
    if (code === 'KeyW' || code === 'ArrowUp') { motion.fwd = down ? 1 : 0; keys[code] = down; return; }
    if (code === 'KeyS' || code === 'ArrowDown') { motion.fwd = down ? -1 : 0; keys[code] = down; return; }
    if (code === 'KeyA' || code === 'ArrowLeft') { motion.right = down ? -1 : 0; keys[code] = down; return; }
    if (code === 'KeyD' || code === 'ArrowRight') { motion.right = down ? 1 : 0; keys[code] = down; }
  }

  /* Driving input while riding: the engine's own vehicle drive takes steer/throttle/
     brake, so the same keys that walk also drive. The touch pad does this itself while
     riding (its gas/brake buttons call the same entry point), so this only covers the
     keyboard. */
  function driveFromKeys() {
    if (!inCar()) return;
    var throttle = motion.fwd > 0 ? 1 : 0;
    var brake = motion.fwd < 0 ? 1 : 0;
    var steer = motion.right;
    if (throttle || brake || steer) vehicle.drive(steer, throttle, brake, 0);
  }

  function installInput() {
    window.addEventListener('keydown', onKey, true);
    window.addEventListener('keyup', onKey, true);
    window.addEventListener('blur', function () { motion.fwd = 0; motion.right = 0; motion.sprint = 0; });
    /* the driving feed rides the frame, so a held key is a held pedal */
    var driveTick = function () {
      window.requestAnimationFrame(driveTick);
      if (info.ready) driveFromKeys();
    };
    window.requestAnimationFrame(driveTick);
  }

  /* -------------------------------------------------------------------------- boot */

  function sceneFromUrl() {
    try { return new URLSearchParams(location.search).get('scene') || ''; } catch (e) { return ''; }
  }

  function chooseMotion() {
    var forced = '';
    try { forced = new URLSearchParams(location.search).get('slice') || ''; } catch (e) { }
    var p = patch();
    var hooks = window.__nawahGameHooks;
    if (forced === 'self') { motion.own = true; info.motionSource = 'self'; note('?slice=self'); return; }
    /* The patch integrates the player from NawahInputMove, but it wraps that entry point
       once and does not re-assert it, and play.js overwrites it later when it installs. So
       in practice the patch's player is dead on a scene where play.js installs. Until the
       patch re-asserts its input wrapper (or publishes __nawahGameHooks.setPlayer), this
       layer moves the player itself and puts the camera on the numbers it moved. */
    /* play-patch v41 re-asserts its NawahInputMove wrapper every 300 ms, so the patch's
       player takes input again, and it publishes setPlayer so this layer can move him
       without walking. That makes the patch the owner of the player and the camera, which
       is where they belong. The fallback below only runs on a build without them. */
    if (p && p.state === 'patched' && typeof M.setPlayer === 'function') {
      motion.own = false; info.motionSource = 'patch'; note('patch owns the player (setPlayer present)'); return;
    }
    if (p && p.state === 'patched' && hooks && typeof hooks.setCameraTarget === 'function') {
      motion.own = false; info.motionSource = 'patch'; return;
    }
    if (p && p.state === 'patched') { note('patch present but has no setPlayer; self motion'); }
    /* No patch: this file has to move the player itself, or nothing moves. */
    motion.own = true;
    info.motionSource = 'self';
    note('patch absent, self motion');
  }

  /* play.js only installs its player/car entry points once the page reports that the
     engine has drawn geometry, and the patch only wraps those entry points when they
     exist. On a heavy scene that flag arrives late or not at all, and then
     NawahEnterVehicle is simply missing - the car drives but "enter" returns 0. The flag
     is a statement of fact, so this file only sets it when the fact holds: frames have
     been drawn and the scene has nodes. */
  function announceGeometry() {
    if (window.__nawahSawGeometry) return true;
    var drawn = safe('frames', function () { return typeof M._NawahFramesDrawn === 'function' ? M._NawahFramesDrawn() : 0; }, 0);
    var nodes = safe('nodes', function () { return typeof M._NawahNodeCount === 'function' ? M._NawahNodeCount() : 0; }, 0);
    var tris = sawStats.triangles;
    /* The engine prints its own evidence when the scene is up and geometry is uploaded,
       and the page keeps those lines in its console mirror. That is a fact about the
       frame, not a guess, and on this build it is the only evidence there is:
       NawahFramesDrawn() reads 0 even while the engine reports draws. */
    var logged = safe('log evidence', function () {
      var lines = window.__nawahLog || [];
      for (var i = lines.length - 1; i >= 0; i--) {
        /* The line to wait for is this scene's OWN script reporting that it finished.
           The engine's "'<scene>' ready in N ms" arrives BEFORE the script runs, so the
           car is not in the node list yet at that point and play.js - which picks the car
           once, at install time - would pick nothing. */
        if (/lua: slice: .*actor|slice: player car spawned/.test(String(lines[i]))) return true;
      }
      return false;
    }, false);
    /* the scene-ready line is the evidence that the whole scene is in the node list;
       the frame counter and the stats hook are both unreliable on this build */
    if (nodes >= 20 && logged) {
      window.__nawahSawGeometry = true;
      note('announced geometry (frames ' + drawn + ', nodes ' + nodes + ', triangles ' + tris + ', logged ' + logged + ')');
      return true;
    }
    return false;
  }

  function start() {
    if (info.ready) return;
    info.startedAt = Date.now();
    info.scene = sceneFromUrl();
    chooseMotion();
    installCardStyles(document);
    buildHud();
    loadMissionDocument();
    installInput();
    var r = restore();
    info.restore = r;
    info.ready = true;
    hud.els.hint.textContent = (motion.own ? 'مشي: WASD · ' : '') + 'E تفاعل · Shift جري · F ركوب · R إعادة';
    toast(mission.state === 'active' ? 'رجعت للمهمة' : (mission.state === 'complete' ? 'أهلاً تاني' : 'ابدأ من العلامة الصفرا'));
    window.requestAnimationFrame(tick);
    /* The fact this waits for is "a frame has been drawn". On a phone that is immediate;
       in a software renderer it can be several seconds, so keep asking until it holds. */
    var geo = setInterval(function () {
      if (!announceGeometry()) return;
      clearInterval(geo);
      /* play.js installs on that flag, and the patch re-asserts its wrappers every
         300 ms, so the entry points appear a beat later */
      setTimeout(function () {
        info.enterPresent = typeof M._NawahEnterVehicle === 'function';
        note('enter present: ' + info.enterPresent);
        if (!info.enterPresent) announceGeometry();
      }, 1200);
    }, 400);
    note('ready, motion=' + info.motionSource + ', camera=' + info.cameraSource);
    console.log('nawah slice: ready (' + info.motionSource + ' motion, scene "' + info.scene + '")');
  }

  function waitForEngine() {
    var tries = 0;
    var iv = setInterval(function () {
      tries++;
      if (tries > 1200) { clearInterval(iv); fail('engine never arrived'); return; }
      M = window.Module;
      if (!M || typeof M._NawahPlayStart !== 'function') return;
      /* The scene has to be up before the player and the car exist. The patch reports
         when it has installed; without the patch, wait for the first drawn frames. */
      var p = patch();
      var drawn = safe('frames', function () { return typeof M._NawahFramesDrawn === 'function' ? M._NawahFramesDrawn() : 0; }, 0);
      if (p && p.state === 'patched') { clearInterval(iv); start(); return; }
      if (!p && drawn > 0) { clearInterval(iv); start(); return; }
    }, 250);
  }

  /* --------------------------------------------------------------- console/test API */

  window.__nawahSlice = {
    version: BUILD,
    info: function () { return JSON.parse(JSON.stringify(info)); },
    points: POINTS,
    state: function () {
      var p = playerPos();
      var c = carState();
      var n = nearest(p);
      return {
        ready: info.ready,
        scene: info.scene,
        motion: info.motionSource,
        camera: info.cameraSource,
        player: { x: round2(p.x), y: round2(p.y), z: round2(p.z), source: p.source },
        inCar: inCar(),
        car: { x: round2(c.x), z: round2(c.z), speed: c.speed, source: c.source },
        speedKmh: Math.round(Math.abs(c.speed) * 3.6),
        mission: { state: mission.state, distance: Math.round(mission.distance(p)), target: mission.target,
                   giver: mission.giver, id: MISSION.id, source: MISSION.source, document: MISSION.document },
        nearest: n ? { id: n.point.id, kind: n.point.kind, distance: round2(n.distance) } : null,
        hud: hud.root ? {
          present: true,
          missionText: hud.els.missionObj.textContent,
          distanceText: hud.els.missionDist.textContent,
          speedShown: !hud.els.speed.classList.contains('off'),
          speedText: hud.els.kmh.textContent,
          promptShown: hud.els.prompt.classList.contains('on'),
          promptText: hud.els.prompt.textContent,
          buttons: [].slice.call(document.querySelectorAll('#nawah-slice .btn span')).map(function (s) { return s.textContent; }),
          minimapPainted: (function () {
            try {
              var g = hud.mapCtx, d = g.getImageData(0, 0, MAP.size, MAP.size).data;
              var lit = 0;
              for (var i = 0; i < d.length; i += 4 * 97) if (d[i] + d[i + 1] + d[i + 2] > 60) lit++;
              return lit;
            } catch (e) { return -1; }
          })()
        } : { present: false }
      };
    },
    interact: interact,
    toggleCar: toggleCar,
    enterCar: function () { return vehicle.enter(); },
    exitCar: function () { return vehicle.exit(); },
    drive: function (steer, throttle, brake, handbrake) { return vehicle.drive(steer, throttle, brake, handbrake); },
    walk: function (fwd, right, sprint) { motion.fwd = fwd || 0; motion.right = right || 0; motion.sprint = sprint ? 1 : 0; return true; },
    stop: function () { motion.fwd = 0; motion.right = 0; motion.sprint = 0; return true; },
    teleport: function (x, z) {
      if (typeof M.setPlayer === 'function') {
        var rc = safe('patch setPlayer', function () { return M.setPlayer(x, z); }, 0);
        if (rc === 1) { self.x = x; self.z = z; self.has = true; return { moved: true, how: 'patch setPlayer' }; }
      }
      if (window.__nawahGameHooks && typeof window.__nawahGameHooks.setPlayer === 'function') {
        var ok = window.__nawahGameHooks.setPlayer(x, z) !== false;
        return { moved: ok, how: 'patch setter' };
      }
      self.x = x; self.z = z; self.has = true;
      if (motion.own) return { moved: true, how: 'self' };
      var nm = motion.nodeName || findPlayerNode();
      if (nm) { setNodePos(nm, x, 0.02, z); return { moved: false, how: 'node only (patch overwrites)' }; }
      return { moved: false, how: 'no route' };
    },
    save: save,
    load: loadSave,
    clearSave: clearSave,
    restore: restore,
    restart: restart,
    mission: function () {
      return { id: MISSION.id, state: mission.state, startedAt: mission.startedAt, completedAt: mission.completedAt,
               giver: mission.giver, target: mission.target, source: MISSION.source, loaded: MISSION.loaded,
               error: MISSION.error, document: MISSION.document };
    }
  };

  console.log('nawah slice: game layer ' + BUILD + ' loaded');
  waitForEngine();
})();
