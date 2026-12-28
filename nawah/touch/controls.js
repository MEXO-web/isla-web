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
  /* The reference is a landscape file: 640x448, a phone held sideways. So is the layout
   * below - every centre is the reference's own, as a fraction of the screen, and every
   * size is the reference's diameter as a fraction of the screen's height, floored at the
   * 44 pt touch minimum. In portrait the same layout still stands (with a "turn the phone"
   * hint over it), because the game is played sideways. */
  function vw() { return window.innerWidth; }
  function vh() { return window.innerHeight; }
  var REF_D = { small: 34 / REF_H, medium: 48 / REF_H, large: 58 / REF_H };  // 2 x the half-widths
  function sizeFor(scale, H, W) {
    var min = { small: 44, medium: 48, large: 56 }[scale];
    return Math.round(Math.min(Math.max(REF_D[scale] * H, min), 0.16 * W));
  }
  var MARGIN = 12;

  function place() {
    var W = vw(), H = vh();
    var L = sizeFor("large", H, W), Md = sizeFor("medium", H, W), S = sizeFor("small", H, W);
    var p = {};
    function at(id, ref, d) {
      var x = Math.min(Math.max(ref[0] / REF_W * W, MARGIN + d / 2), W - MARGIN - d / 2);
      var y = Math.min(Math.max(ref[1] / REF_H * H, MARGIN + d / 2), H - MARGIN - d / 2);
      p[id] = { x: x, y: y, d: d };
    }
    at("steerLeft", REF.steerLeft, L);   at("steerRight", REF.steerRight, L);
    at("brake", REF.brake, L);           at("gas", REF.gas, L);
    var stick = Math.round(Math.min(Math.max(0.30 * H, 112), 0.34 * W));
    at("pedMove", REF.pedMove, stick);
    at("sprint", REF.sprint, Md); at("enterCar", REF.enterCar, Md); at("jump", REF.jump, Md);

    /* The secondary buttons sit on ONE arc, fanned off the thumb that rests between the
     * pedals - the same fan the reference draws (enter 607,246 -> fire 554,310 -> sprint
     * 520,348 in its 640x448 space), at equal 27-degree steps so the spacing between rims
     * is equal too. A column of buttons read as scattered; an arc reads as a cluster. */
    var R = Math.round(Math.min(0.34 * H, 0.30 * W));
    function fan(cx, cy, items, startDeg, step) {
      step = step || -27;
      for (var i = 0; i < items.length; i++) {
        var a = (startDeg + i * step) * Math.PI / 180;
        p[items[i].id] = { x: cx + R * Math.cos(a), y: cy - R * Math.sin(a), d: items[i].d };
      }
    }
    var thumbX = (p.gas.x + p.brake.x) / 2, thumbY = (p.gas.y + p.brake.y) / 2;
    fan(thumbX, thumbY, [{ id: "handbrake", d: Md }, { id: "fire", d: Md },
                         { id: "horn", d: S }, { id: "camera", d: S }], 168);
    // on foot the same fan hangs off the sprint button
    fan(p.sprint.x, p.sprint.y, [{ id: "fireFoot", d: Md }, { id: "jump", d: Md },
                                 { id: "enterCar", d: Md }], 168);
    separate(p, st.mode === "drive"
      ? ["steerLeft", "steerRight", "gas", "brake", "handbrake", "fire", "horn", "camera"]
      : ["pedMove", "sprint", "fireFoot", "jump", "enterCar"]);
    return p;
  }
  /* Two round controls never overlap and never touch: push them apart along the shortest
   * line until every pair clears by 4 px. The reference's own rows are close (horn and
   * camera sit 48 units apart with 34-unit circles), and a phone at 360 px tall shrinks
   * that to less than the 44 pt floor. */
  function separate(p, keys) {
    var MIN = 4;
    for (var pass = 0; pass < 60; pass++) {
      var moved = false;
      for (var i = 0; i < keys.length; i++) for (var j = i + 1; j < keys.length; j++) {
        var a = p[keys[i]], b = p[keys[j]];
        var need = (a.d + b.d) / 2 + MIN;
        var dx = b.x - a.x, dy = b.y - a.y;
        var dist = Math.hypot(dx, dy) || 0.01;
        if (dist >= need) continue;
        var push = (need - dist) / 2 + 0.5;
        var ux = dx / dist, uy = dy / dist;
        if (Math.abs(dy) < 1) { ux = dx >= 0 ? 1 : -1; uy = 0; }  // a same-row pair splits sideways
        a.x -= ux * push; a.y -= uy * push;
        b.x += ux * push; b.y += uy * push;
        moved = true;
      }
      for (var k = 0; k < keys.length; k++) {
        var c = p[keys[k]], r = c.d / 2;
        c.x = Math.min(Math.max(c.x, MARGIN + r), vw() - MARGIN - r);
        c.y = Math.min(Math.max(c.y, MARGIN + r), vh() - MARGIN - r);
      }
      if (!moved) break;
    }
  }

  /* ---------- art ---------- */
  var GLYPH = {
    left:   '<path d="M20 8 12 16l8 8" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
    right:  '<path d="M12 8l8 8-8 8" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
    up:     '<path d="M8 19 16 11l8 8" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
    down:   '<path d="M8 13l8 8 8-8" fill="none" stroke="currentColor" stroke-width="3.5" stroke-linecap="round" stroke-linejoin="round"/>',
    parking:'<circle cx="16" cy="17" r="8.5" fill="none" stroke="currentColor" stroke-width="3.0"/><path d="M16 8.5V4.5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><path d="M16 4.5h5.5" stroke="currentColor" stroke-width="3.2" stroke-linecap="round"/><circle cx="16" cy="17" r="2.6" fill="currentColor"/>',
    horn:   '<path d="M11 13H8a2 2 0 0 0-2 2v2a2 2 0 0 0 2 2h3l6 4V9l-6 4z" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"/><path d="M22 13a4 4 0 0 1 0 6" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round"/>',
    camera: '<rect x="6" y="11" width="20" height="13" rx="3" fill="none" stroke="currentColor" stroke-width="2.8"/><path d="M12 11l2-3h4l2 3" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"/><circle cx="16" cy="17.5" r="3.2" fill="none" stroke="currentColor" stroke-width="2.8"/>',
    car:    '<path d="M7 20v-4l2.4-5.2A3 3 0 0 1 12.1 9h7.8a3 3 0 0 1 2.7 1.8L25 16v4" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linejoin="round"/><path d="M7 16h18" stroke="currentColor" stroke-width="2.8"/><circle cx="11" cy="21.5" r="1.9" fill="currentColor"/><circle cx="21" cy="21.5" r="1.9" fill="currentColor"/>',
    run:    '<path d="M13 22l3-5 2 3 4 1" fill="none" stroke="currentColor" stroke-width="3.0" stroke-linecap="round"/><circle cx="18" cy="9.5" r="2.2" fill="currentColor"/><path d="M12 14l4-2 4 2" fill="none" stroke="currentColor" stroke-width="3.0" stroke-linecap="round"/>',
    fire:   '<circle cx="16" cy="16" r="9.5" fill="none" stroke="currentColor" stroke-width="3.0"/><circle cx="16" cy="16" r="5" fill="none" stroke="currentColor" stroke-width="3.0"/><circle cx="16" cy="16" r="1.8" fill="currentColor"/>',
    move:   '<path d="M16 3l5.5 7h-11zM16 29l5.5-7h-11zM3 16l7-5.5v11zM29 16l-7-5.5v11z" fill="currentColor"/>',
    rotate: '<rect x="9" y="4" width="14" height="24" rx="3" fill="none" stroke="currentColor" stroke-width="3.0"/><path d="M23 12a8 8 0 1 1-3 9" fill="none" stroke="currentColor" stroke-width="3.0" stroke-linecap="round"/>',
    jump:   '<path d="M10 22l6-6 6 6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M10 15l6-6 6 6" fill="none" stroke="currentColor" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round" opacity=".45"/>'
  };

  var CSS = ''
  + '#nawah-touch{position:fixed;inset:0;z-index:2147483000;pointer-events:none;'
  + 'font:600 11px/1 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;'
  + '-webkit-user-select:none;user-select:none;-webkit-tap-highlight-color:transparent;touch-action:none}'
  + '#nawah-touch .nt-look{position:absolute;inset:0;pointer-events:auto;touch-action:none}'
  + '#nawah-touch .nt-btn{position:absolute;display:flex;align-items:center;justify-content:center;'
  + 'border-radius:50%;pointer-events:auto;touch-action:none;color:#fff;'
  + 'background:radial-gradient(circle at 50% 34%,rgba(255,255,255,.13),rgba(6,8,10,.60) 72%);'
  + 'border:3.5px solid rgba(255,255,255,.92);'
  + 'box-shadow:0 3px 12px rgba(0,0,0,.45),inset 0 0 14px rgba(0,0,0,.35);'
  + '-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px);'
  + 'transition:background .05s linear,transform .05s linear,box-shadow .05s linear;will-change:transform}'
  + '#nawah-touch .nt-btn svg{width:60%;height:60%;display:block;filter:drop-shadow(0 1px 2px rgba(0,0,0,.75))}'
  + '#nawah-touch .nt-btn.on{background:rgba(255,255,255,.94);border-color:#fff;color:#0c0e10;'
  + 'transform:scale(.93);box-shadow:0 0 0 6px rgba(255,255,255,.22),0 0 18px rgba(255,255,255,.35)}'
  + '#nawah-touch .nt-btn.off{display:none}'
  + '#nawah-touch .nt-stick{position:absolute;border-radius:50%;pointer-events:auto;touch-action:none;'
  + 'background:radial-gradient(circle at 50% 50%,rgba(255,255,255,.10),rgba(12,14,16,.38) 62%);'
  + 'border:1.5px solid rgba(255,255,255,.42);box-shadow:inset 0 0 22px rgba(0,0,0,.35)}'
  + '#nawah-touch .nt-nub{position:absolute;left:50%;top:50%;width:38%;height:38%;margin:-19% 0 0 -19%;'
  + 'border-radius:50%;background:rgba(255,255,255,.82);border:1.5px solid rgba(255,255,255,.9);'
  + 'box-shadow:0 2px 8px rgba(0,0,0,.4)}'
  + '#nawah-touch .nt-stick svg{position:absolute;left:50%;top:50%;width:84%;height:84%;margin:-42% 0 0 -42%;'
  + 'color:rgba(255,255,255,.85);pointer-events:none;filter:drop-shadow(0 1px 2px rgba(0,0,0,.65))}'
  + '#nawah-touch .nt-rotate{position:absolute;left:50%;top:14px;transform:translateX(-50%);display:none;'
  + 'align-items:center;gap:8px;color:#fff;background:rgba(10,12,14,.72);border:2px solid rgba(255,255,255,.6);'
  + 'border-radius:16px;padding:8px 12px;font-size:11px;pointer-events:none;white-space:nowrap}'
  + '#nawah-touch .nt-rotate svg{width:22px;height:22px}'
  + '#nawah-touch .nt-mode{position:absolute;pointer-events:auto;touch-action:none;color:#fff;'
  + 'background:rgba(6,8,10,.66);border:2.5px solid rgba(255,255,255,.8);border-radius:14px;'
  + 'padding:7px 10px;font-size:10px;letter-spacing:.4px;-webkit-backdrop-filter:blur(3px);backdrop-filter:blur(3px)}';

  var root, look, btns = {}, stick, nub, rotateHint;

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
      case "enterCar":  if (down) { call("NawahEnterVehicle", []); st.mode = "drive"; layout(); paint(); } break;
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
    /* The page can sit inside a transformed ancestor, which turns position:fixed
     * into a zero-sized containing block. Size the layer explicitly. */
    if (root) { root.style.width = W + "px"; root.style.height = H + "px"; root.style.left = "0"; root.style.top = "0"; }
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
    /* The stick is relative to the screen: 30% of the shortest side, at most 110px. */
    p.pedMove.d = Math.round(Math.min(Math.min(W, H) * 0.30, 110));
    POS = p;
    stick.style.width = stick.style.height = p.pedMove.d + "px";
    stick.style.left = Math.round(p.pedMove.x - p.pedMove.d / 2) + "px";
    stick.style.top = Math.round(p.pedMove.y - p.pedMove.d / 2) + "px";
    stickC.x = p.pedMove.x; stickC.y = p.pedMove.y; stickR = p.pedMove.d / 2;
    modeChip.style.left = Math.round(MARGIN) + "px";
    modeChip.style.top = Math.round(MARGIN) + "px";
    if (rotateHint) rotateHint.style.display = H > W ? "flex" : "none";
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
    stick = el("div", "nt-stick", svg("move")); nub = el("div", "nt-nub"); stick.appendChild(nub); root.appendChild(stick);
    rotateHint = el("div", "nt-rotate", svg("rotate") + "<span>لفّ التليفون بالعرض</span>"); root.appendChild(rotateHint);
    modeChip = el("div", "nt-mode", "وضع المشي");
    modeChip.addEventListener("pointerdown", function (e) {
      e.preventDefault(); e.stopPropagation();
      st.mode = st.mode === "drive" ? "foot" : "drive";
      if (st.mode === "foot") { call("NawahWalkerShow", [1]); }
      layout(); paint();
    });
    root.appendChild(modeChip);
    wireStick(); wireLook();
    document.body.appendChild(root);
    layout();
    requestAnimationFrame(layout);
    setTimeout(layout, 120);
    setTimeout(layout, 600);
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
    var forced = new URLSearchParams(location.search).get("touch") === "1";
    var check = function () {
      if (!root || forced) return;          // an explicit ?touch=1 wins over the editor check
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
    var icons = Object.keys(btns).map(function (id) {
      var b = btns[id], sv = b.querySelector("svg");
      var kids = sv ? sv.querySelectorAll("path,circle,rect").length : 0;
      return { id: id, drawn: kids, ok: kids > 0, hidden: b.classList.contains("off") };
    });
    var shell = root ? window.getComputedStyle(root) : null;
    var area = rs.reduce(function (s, r) { return s + Math.PI * (r.w / 2) * (r.w / 2); }, 0);
    return {
      viewport: { w: vw(), h: vh(), dpr: window.devicePixelRatio },
      display: shell ? shell.display : "absent",
      opacity: shell ? shell.opacity : null,
      icons: icons,
      iconsMissing: icons.filter(function (i) { return !i.ok; }).map(function (i) { return i.id; }),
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
