/* nawah — touch gamepad.
 *
 * GTA-style on-screen controls for the scene view, laid out from Rockstar's own touch
 * layout (the mobile port's TouchDefaultPhoneWidescreen.cfg, centres in a 640x448 space,
 * widget half-widths SCALE_SMALL 17 / MEDIUM 24 / LARGE 29). The same layout the GTA V
 * Android ports ship, because GTA V itself has no touch build of its own.
 *
 * Every control feeds the engine entry points the keyboard already feeds:
 *   NawahInputMove(fwd, right, up, sprint)   NawahInputLook(dx, dy)
 *   NawahWalkerDrive(a, b, c)                NawahWalkerShow(0|1)
 *   NawahInputRecenter()
 * so nothing past the engine's input knows a finger from a key.
 *
 * Mount:  <script src="touch/controls.js"></script>   (?touch=1 forces it on, ?touch=0 off)
 */
(function () {
  if (window.__nawahTouch) return;

  var REF_W = 640, REF_H = 448;   // the reference layout's space
  var REF = {                      // centres from TouchDefaultPhoneWidescreen.cfg
    steerLeft:  [36, 380],  steerRight: [99, 381],
    brake:      [541, 381], gas:        [602, 380],
    handbrake:  [607, 310], horn:       [614, 191],
    camera:     [613, 143],
    pedMove:    [120, 348], sprint:     [520, 348],
    enterCar:   [607, 246], fire:       [554, 310], jump: [554, 245]
  };

  /* ---------- engine ---------- */
  var calls = Object.create(null);
  function api() { return window.Module || null; }
  function has(name) { var m = api(); return !!(m && typeof m["_" + name] === "function"); }
  function call(name, args) {
    var m = api(); if (!m) return null;
    var f = m["_" + name];
    if (typeof f !== "function") return null;
    calls[name] = (calls[name] || 0) + 1;
    try { return f.apply(m, args || []); } catch (e) { return null; }
  }
  function f32(ptr, n) {
    var m = api(); if (!m || !ptr) return null;
    var base = ptr >> 2, out = [];
    for (var i = 0; i < n; i++) out.push(m.HEAPF32[base + i]);
    return out;
  }

  /* ---------- state ---------- */
  var st = {
    mode: "foot",          // "foot" | "drive"
    steer: 0, throttle: 0, brake: 0, handbrake: 0,
    fwd: 0, right: 0, sprint: 0, up: 0
  };
  var WALK_SPEED = 2.4;    // the speed the page's own d-pad drives the walker at

  function pushMove() { call("NawahInputMove", [st.fwd, st.right, st.up, st.sprint ? 1 : 0]); }
  function pushDrive() {
    // One adapter: the moment the engine exports a vehicle drive, these buttons drive the car.
    if (has("NawahVehicleDrive")) {
      call("NawahVehicleDrive", [st.steer, st.throttle, st.brake, st.handbrake]);
      return;
    }
    call("NawahWalkerDrive", [st.steer * WALK_SPEED, (st.throttle - st.brake) * WALK_SPEED, 0]);
  }
  function pushLook(dx, dy) { call("NawahInputLook", [dx, dy]); }

  /* ---------- geometry ---------- */
  function vw() { return window.innerWidth; }
  function vh() { return window.innerHeight; }
  function dia(scale) {           // diameter for a reference scale token
    var d = { small: 0.0531, medium: 0.075, large: 0.0906 }[scale] * vw();
    var min = { small: 44, medium: 48, large: 56 }[scale];
    return Math.round(Math.min(Math.max(d, min), min * 1.4));
  }
  var MARGIN = 12;

  // Reference centres, clamped inside the screen and pulled together no closer than
  // 1.05 button diameters so a thumb cannot land between two controls.
  function place() {
    var W = vw(), H = vh(), L = dia("large"), Md = dia("medium"), S = dia("small");
    var gapL = Math.round(L * 1.09);        // 63/58 in the reference: the steer pair's spacing
    var gapR = Math.round(L * 1.15);        // 61/58 in the reference; widened so the two rims clear by 8px
    var x0 = MARGIN + L / 2, x1 = W - MARGIN - L / 2;
    var p = {};
    p.steerLeft  = { x: x0,                y: H - MARGIN - L / 2, d: L };
    p.steerRight = { x: x0 + gapL,         y: H - MARGIN - L / 2, d: L };
    p.gas        = { x: x1,                y: H - MARGIN - L / 2, d: L };
    p.brake      = { x: x1 - gapR,         y: H - MARGIN - L / 2, d: L };
    // The right thumb's cluster is an arc in the reference (enter 607,246 / fire 554,310 /
    // sprint 520,348). A 390pt-wide screen cannot hold three 48pt circles on one row, so the
    // arc keeps its order and its side as a vertical stack, one button diameter apart.
    var xR = W - MARGIN - Md / 2, step = Md + 8;
    var yBrake = H - MARGIN - L / 2;
    p.handbrake  = { x: xR, y: yBrake - Math.round(L / 2 + step - Md / 2), d: Md };
    p.fire       = { x: xR, y: p.handbrake.y - step, d: Md };
    p.horn       = { x: W - MARGIN - S / 2, y: p.fire.y - step, d: S };
    p.camera     = { x: W - MARGIN - S / 2, y: p.horn.y - step, d: S };
    // on foot: stick bottom-left, actions stacked on the right thumb
    var stick = Math.round(Math.min(Math.max(0.34 * vw(), 116), 152));
    p.pedMove    = { x: MARGIN + stick / 2, y: H - MARGIN - stick / 2, d: stick };
    p.sprint     = { x: xR, y: H - MARGIN - Md / 2, d: Md };
    p.fireFoot   = { x: xR, y: p.sprint.y - step, d: Md };
    p.jump       = { x: xR, y: p.fireFoot.y - step, d: Md };
    p.enterCar   = { x: xR, y: p.jump.y - step, d: Md };
    return p;
  }

  /* ---------- art ---------- */
  var GLYPH = {
    left:   '<path d="M20 8 12 16l8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    right:  '<path d="M12 8l8 8-8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    up:     '<path d="M8 19 16 11l8 8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    down:   '<path d="M8 13l8 8 8-8" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" stroke-linejoin="round"/>',
    parking:'<circle cx="16" cy="16" r="10" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M13 21V11h4a3 3 0 0 1 0 6h-4" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    horn:   '<path d="M11 13H8a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h3l6 4V9l-6 4z" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><path d="M22 13a4 4 0 0 1 0 6" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round"/>',
    camera: '<rect x="6" y="11" width="20" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="2.1"/><path d="M12 11l2-3h4l2 3" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><circle cx="16" cy="17.5" r="3.2" fill="none" stroke="currentColor" stroke-width="2.1"/>',
    car:    '<path d="M7 20v-4l2.4-5.2A3 3 0 0 1 12.1 9h7.8a3 3 0 0 1 2.7 1.8L25 16v4" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linejoin="round"/><path d="M7 16h18" stroke="currentColor" stroke-width="2.1"/><circle cx="11" cy="21.5" r="1.9" fill="currentColor"/><circle cx="21" cy="21.5" r="1.9" fill="currentColor"/>',
    run:    '<path d="M13 22l3-5 2 3 4 1" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/><circle cx="18" cy="9.5" r="2.2" fill="currentColor"/><path d="M12 14l4-2 4 2" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    fire:   '<circle cx="16" cy="16" r="6.5" fill="none" stroke="currentColor" stroke-width="2.2"/><path d="M16 5v4M16 23v4M5 16h4M23 16h4" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/>',
    jump:   '<path d="M10 22l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/>'
  };

  var CSS = ''
  + '#nawah-touch{position:fixed;inset:0;z-index:2147483000;pointer-events:none;'
  + 'font:600 11px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;'
  + '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none}'
  + '#nawah-touch .nt-look{position:absolute;inset:0;pointer-events:auto;touch-action:none}'
  + '#nawah-touch .nt-btn{position:absolute;display:flex;align-items:center;justify-content:center;'
  + 'border-radius:50%;pointer-events:auto;touch-action:none;color:#fff;'
  + 'background:rgba(10,12,14,.52);border:2px solid rgba(255,255,255,.78);'
  + 'box-shadow:0 2px 10px rgba(0,0,0,.35),inset 0 0 0 1px rgba(0,0,0,.25);'
  + '-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px);'
  + 'transition:background .06s linear,transform .06s linear;will-change:transform}'
  + '#nawah-touch .nt-btn svg{width:56%;height:56%;display:block;filter:drop-shadow(0 1px 1px rgba(0,0,0,.6))}'
  + '#nawah-touch .nt-btn.on{background:rgba(255,255,255,.72);border-color:#fff;color:#101214;transform:scale(.94)}'
  + '#nawah-touch .nt-btn.off{display:none}'
  + '#nawah-touch .nt-stick{position:absolute;border-radius:50%;pointer-events:auto;touch-action:none;'
  + 'background:radial-gradient(circle at 50% 50%,rgba(255,255,255,.10),rgba(12,14,16,.38) 62%);'
  + 'border:1.5px solid rgba(255,255,255,.42);box-shadow:inset 0 0 22px rgba(0,0,0,.35)}'
  + '#nawah-touch .nt-nub{position:absolute;left:50%;top:50%;width:44%;height:44%;margin:-22% 0 0 -22%;'
  + 'border-radius:50%;background:rgba(255,255,255,.82);border:1.5px solid rgba(255,255,255,.9);'
  + 'box-shadow:0 2px 8px rgba(0,0,0,.4)}'
  + '#nawah-touch .nt-mode{position:absolute;pointer-events:auto;touch-action:none;color:#fff;'
  + 'background:rgba(10,12,14,.52);border:2px solid rgba(255,255,255,.6);border-radius:14px;'
  + 'padding:7px 10px;font-size:10px;letter-spacing:.4px;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}';

  var root, look, btns = {}, stick, nub;

  function el(tag, cls, html) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    if (html) e.innerHTML = html;
    return e;
  }
  function svg(name) { return '<svg viewBox="0 0 32 32" aria-hidden="true">' + GLYPH[name] + '</svg>'; }

  function button(id, glyph, label) {
    var b = el("div", "nt-btn", svg(glyph));
    b.dataset.act = id;
    b.setAttribute("role", "button");
    b.setAttribute("aria-label", label);
    b.style.width = b.style.height = "0px";
    root.appendChild(b);
    btns[id] = b;
    wire(b, id);
    return b;
  }

  /* ---------- pointer wiring ---------- */
  var held = Object.create(null);   // action -> Set(pointerId)

  function press(id, pid) {
    if (!held[id]) held[id] = Object.create(null);
    held[id][pid] = 1;
    if (btns[id]) btns[id].classList.add("on");
    if (navigator.vibrate) { try { navigator.vibrate(6); } catch (e) {} }
    apply(id, true);
  }
  function release(id, pid) {
    if (!held[id]) return;
    delete held[id][pid];
    if (Object.keys(held[id]).length === 0) {
      if (btns[id]) btns[id].classList.remove("on");
      apply(id, false);
    }
  }
  function isHeld(id) { return !!held[id] && Object.keys(held[id]).length > 0; }

  function apply(id, down) {
    var v = down ? 1 : 0;
    switch (id) {
      case "gas":       st.throttle = v; pushDrive(); break;
      case "brake":     st.brake = v; pushDrive(); break;
      case "handbrake": st.handbrake = v; pushDrive(); break;
      case "steerLeft": st.steer = down ? (isHeld("steerRight") ? 0 : -1) : (isHeld("steerRight") ? 1 : 0); pushDrive(); break;
      case "steerRight":st.steer = down ? (isHeld("steerLeft") ? 0 : 1) : (isHeld("steerLeft") ? -1 : 0); pushDrive(); break;
      case "horn":      if (down) call("NawahHorn", []); break;
      case "camera":    if (down) call("NawahInputRecenter", []); break;
      case "enterCar":  if (down) call("NawahEnterVehicle", []); break;
      case "fire":      if (down) call("NawahFire", []); break;
      case "jump":      if (down) call("NawahJump", []); break;
      case "sprint":    st.sprint = v; pushMove(); break;
    }
  }

  function wire(b, id) {
    b.addEventListener("pointerdown", function (e) {
      e.preventDefault(); e.stopPropagation();
      try { b.setPointerCapture(e.pointerId); } catch (err) {}
      press(id, e.pointerId);
    }, { passive: false });
    var up = function (e) {
      e.preventDefault(); e.stopPropagation();
      release(id, e.pointerId);
    };
    b.addEventListener("pointerup", up, { passive: false });
    b.addEventListener("pointercancel", up, { passive: false });
    b.addEventListener("contextmenu", function (e) { e.preventDefault(); });
  }

  /* the stick: analog, left thumb, on foot */
  var stickId = null, stickC = { x: 0, y: 0 }, stickR = 1;
  function wireStick() {
    stick.addEventListener("pointerdown", function (e) {
      e.preventDefault(); e.stopPropagation();
      stickId = e.pointerId;
      try { stick.setPointerCapture(e.pointerId); } catch (err) {}
      stickMove(e);
    }, { passive: false });
    stick.addEventListener("pointermove", function (e) {
      if (e.pointerId !== stickId) return;
      e.preventDefault(); e.stopPropagation(); stickMove(e);
    }, { passive: false });
    var end = function (e) {
      if (e.pointerId !== stickId) return;
      e.preventDefault(); e.stopPropagation();
      stickId = null; st.fwd = 0; st.right = 0;
      nub.style.transform = "translate(0,0)";
      pushMove();
    };
    stick.addEventListener("pointerup", end, { passive: false });
    stick.addEventListener("pointercancel", end, { passive: false });
  }
  function stickMove(e) {
    var r = stick.getBoundingClientRect();
    var cx = r.left + r.width / 2, cy = r.top + r.height / 2;
    var dx = (e.clientX - cx) / (r.width / 2), dy = (e.clientY - cy) / (r.height / 2);
    var len = Math.hypot(dx, dy), dead = 0.14;
    if (len < dead) { dx = dy = 0; } else { var k = Math.min(1, (len - dead) / (1 - dead)) / len; dx *= k; dy *= k; }
    nub.style.transform = "translate(" + (dx * 44) + "%," + (dy * 44) + "%)";
    st.right = Math.max(-1, Math.min(1, dx));
    st.fwd = Math.max(-1, Math.min(1, -dy));
    pushMove();
  }

  /* the look surface: drag anywhere that is not a control */
  var lookId = null, lx = 0, ly = 0;
  function wireLook() {
    look.addEventListener("pointerdown", function (e) {
      lookId = e.pointerId; lx = e.clientX; ly = e.clientY;
      try { look.setPointerCapture(e.pointerId); } catch (err) {}
    }, { passive: false });
    look.addEventListener("pointermove", function (e) {
      if (e.pointerId !== lookId) return;
      e.preventDefault();
      pushLook(e.clientX - lx, e.clientY - ly);
      lx = e.clientX; ly = e.clientY;
    }, { passive: false });
    var end = function () { lookId = null; };
    look.addEventListener("pointerup", end);
    look.addEventListener("pointercancel", end);
  }

  /* ---------- layout ---------- */
  var POS = null;
  function layout() {
    var p = place(), W = vw(), H = vh();
    function put(id, g) {
      var b = btns[id]; if (!b) return;
      b.style.width = b.style.height = g.d + "px";
      b.style.left = Math.round(g.x - g.d / 2) + "px";
      b.style.top = Math.round(g.y - g.d / 2) + "px";
    }
    put("steerLeft", p.steerLeft); put("steerRight", p.steerRight);
    put("gas", p.gas); put("brake", p.brake); put("handbrake", p.handbrake);
    put("horn", p.horn); put("camera", p.camera); put("fire", p.fire);
    put("sprint", p.sprint); put("enterCar", p.enterCar); put("jump", p.jump);
    POS = p;
    stick.style.width = stick.style.height = p.pedMove.d + "px";
    stick.style.left = Math.round(p.pedMove.x - p.pedMove.d / 2) + "px";
    stick.style.top = Math.round(p.pedMove.y - p.pedMove.d / 2) + "px";
    stickC.x = p.pedMove.x; stickC.y = p.pedMove.y; stickR = p.pedMove.d / 2;
    modeChip.style.left = Math.round(MARGIN) + "px";
    modeChip.style.top = Math.round(MARGIN) + "px";
    paint();
  }
  function paint() {
    var drive = st.mode === "drive";
    ["steerLeft", "steerRight", "gas", "brake", "handbrake", "horn", "camera", "fire"].forEach(function (k) {
      btns[k].classList.toggle("off", !drive);
    });
    ["sprint", "enterCar", "jump"].forEach(function (k) { btns[k].classList.toggle("off", drive); });
    if (!drive) { btns.fire.classList.remove("off"); }
    if (POS) { var g = drive ? POS.fire : POS.fireFoot;
      btns.fire.style.left = Math.round(g.x - g.d / 2) + "px";
      btns.fire.style.top = Math.round(g.y - g.d / 2) + "px"; }
    stick.style.display = drive ? "none" : "block";
    modeChip.textContent = drive ? "وضع السواقة" : "وضع المشي";
  }
  var modeChip;

  /* ---------- mount ---------- */
  function mount() {
    if (root) return root;
    var s = document.createElement("style"); s.textContent = CSS; document.head.appendChild(s);
    root = el("div"); root.id = "nawah-touch";
    look = el("div", "nt-look"); root.appendChild(look);
    button("steerLeft", "left", "يسار"); button("steerRight", "right", "يمين");
    button("gas", "up", "بنزين"); button("brake", "down", "فرامل");
    button("handbrake", "parking", "هاند بريك"); button("horn", "horn", "كلاكس");
    button("camera", "camera", "كاميرا");
    button("sprint", "run", "جري"); button("enterCar", "car", "اركب");
    button("fire", "fire", "ضرب"); button("jump", "jump", "نطة");
    stick = el("div", "nt-stick"); nub = el("div", "nt-nub"); stick.appendChild(nub); root.appendChild(stick);
    modeChip = el("div", "nt-mode", "وضع المشي");
    modeChip.addEventListener("pointerdown", function (e) {
      e.preventDefault(); e.stopPropagation();
      st.mode = st.mode === "drive" ? "foot" : "drive";
      if (st.mode === "foot") { call("NawahWalkerShow", [1]); }
      paint();
    });
    root.appendChild(modeChip);
    wireStick(); wireLook();
    document.body.appendChild(root);
    layout();
    window.addEventListener("resize", layout);
    watchEditor();
    window.addEventListener("orientationchange", function () { setTimeout(layout, 250); });
    return root;
  }

  function wanted() {
    var q = new URLSearchParams(location.search).get("touch");
    if (q === "1") return true;
    if (q === "0") return false;
    if (window.__nawahEditorMode) return false;
    return matchMedia("(pointer: coarse)").matches;
  }
  /* the page decides it is the editor a moment after load, so look again */
  function watchEditor() {
    var check = function () {
      if (!root) return;
      var editor = !!window.__nawahEditorMode;
      root.style.display = editor ? "none" : "block";
    };
    setTimeout(check, 1200); setTimeout(check, 3000);
  }

  /* ---------- measurement ---------- */
  function rects() {
    var out = [];
    Object.keys(btns).forEach(function (id) {
      var b = btns[id]; if (!b || b.classList.contains("off")) return;
      var r = b.getBoundingClientRect();
      out.push({
        id: id, x: Math.round(r.left), y: Math.round(r.top),
        w: Math.round(r.width), h: Math.round(r.height),
        cx: Math.round(r.left + r.width / 2), cy: Math.round(r.top + r.height / 2),
        pctW: +(r.width / vw() * 100).toFixed(1),
        edge: { l: Math.round(r.left), r: Math.round(vw() - r.right), t: Math.round(r.top), b: Math.round(vh() - r.bottom) }
      });
    });
    if (stick && stick.style.display !== "none") {
      var s = stick.getBoundingClientRect();
      out.push({
        id: "pedMove", x: Math.round(s.left), y: Math.round(s.top),
        w: Math.round(s.width), h: Math.round(s.height),
        cx: Math.round(s.left + s.width / 2), cy: Math.round(s.top + s.height / 2),
        pctW: +(s.width / vw() * 100).toFixed(1),
        edge: { l: Math.round(s.left), r: Math.round(vw() - s.right), t: Math.round(s.top), b: Math.round(vh() - s.bottom) }
      });
    }
    return out;
  }

  function nearestClearance(rs) {
    var best = Infinity, pair = null;
    for (var i = 0; i < rs.length; i++) for (var j = i + 1; j < rs.length; j++) {
      var a = rs[i], b = rs[j];
      var d = Math.hypot(a.cx - b.cx, a.cy - b.cy) - (a.w / 2 + b.w / 2);
      if (d < best) { best = d; pair = [a.id, b.id]; }
    }
    return { gap: Math.round(best), pair: pair };
  }

  function report() {
    var rs = rects();
    var area = rs.reduce(function (s, r) { return s + Math.PI * (r.w / 2) * (r.w / 2); }, 0);
    return {
      viewport: { w: vw(), h: vh(), dpr: window.devicePixelRatio },
      mode: st.mode,
      controls: rs,
      count: rs.length,
      minSize: Math.min.apply(null, rs.map(function (r) { return Math.min(r.w, r.h); })),
      under44: rs.filter(function (r) { return Math.min(r.w, r.h) < 44; }).map(function (r) { return r.id; }),
      under48: rs.filter(function (r) { return Math.min(r.w, r.h) < 48; }).map(function (r) { return r.id; }),
      nearest: nearestClearance(rs),
      coveredPct: +(area / (vw() * vh()) * 100).toFixed(2),
      engine: {
        NawahInputMove: has("NawahInputMove"), NawahInputLook: has("NawahInputLook"),
        NawahWalkerDrive: has("NawahWalkerDrive"), NawahWalkerShow: has("NawahWalkerShow"),
        NawahVehicleDrive: has("NawahVehicleDrive"), NawahHorn: has("NawahHorn"),
        NawahEnterVehicle: has("NawahEnterVehicle"), NawahFire: has("NawahFire")
      },
      calls: calls
    };
  }

  /* fire a real pointer event on a control, so the proof runs the shipped handler path */
  function tap(id, holdMs) {
    var b = btns[id] || (id === "pedMove" ? stick : null);
    if (!b) return Promise.resolve({ id: id, ok: false, why: "no such control" });
    var r = b.getBoundingClientRect();
    var o = { bubbles: true, cancelable: true, pointerId: 900 + Math.floor(Math.random() * 90), pointerType: "touch", isPrimary: true, clientX: r.left + r.width / 2, clientY: r.top + r.height / 2 };
    b.dispatchEvent(new PointerEvent("pointerdown", o));
    var was = { drive: calls.NawahWalkerDrive || 0, look: calls.NawahInputLook || 0, move: calls.NawahInputMove || 0 };
    return new Promise(function (res) {
      setTimeout(function () {
        var on = b.classList.contains("on");
        b.dispatchEvent(new PointerEvent("pointerup", Object.assign({}, o, { clientX: o.clientX })));
        setTimeout(function () {
          res({ id: id, pressedVisual: on, after: b.classList.contains("on"), delta: {
            drive: (calls.NawahWalkerDrive || 0) - was.drive,
            look: (calls.NawahInputLook || 0) - was.look,
            move: (calls.NawahInputMove || 0) - was.move } });
        }, 30);
      }, holdMs || 260);
    });
  }

  function walkerPos() {
    var x = call("NawahWalkerX"), z = call("NawahWalkerZ");
    return [x, z];
  }

  window.__nawahTouch = {
    mount: mount, report: report, tap: tap, state: st, calls: calls,
    setMode: function (m) { st.mode = m; paint(); return st.mode; },
    walkerPos: walkerPos, layout: layout, hide: function () { if (root) root.style.display = "none"; },
    show: function () { if (root) root.style.display = "block"; }
  };

  if (wanted()) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
    else mount();
  }
})();
