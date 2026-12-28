/* mission-card.mjs - the mission card, the key prompt, the toast and the map dots.
 *
 * ONE CARD, TWO CONSUMERS. The vertical slice hand-built this card inside
 * slice/game.mjs and the generated games were about to build a second one. Two
 * cards drift apart the first time one of them is fixed, so the markup, the
 * styling and the map-dot rule live here and both import them:
 *
 *   slice/game.mjs          the hand-built slice (imports this)
 *   <name>.game.mjs         the generator's output (imports this)
 *
 * WHAT THIS OWNS
 *   installCardStyles()   the .card base, the mission card, the key prompt, the toast
 *   createMissionCard()   the card element and its four text lines
 *   createPrompt()        the centred key prompt
 *   createToast()         the transient message
 *   missionDots()         what the minimap draws for a mission state, as data
 *
 * WHAT IT DOES NOT OWN
 * Nothing about a mission's rules. It never decides when to accept or complete,
 * never reads the player, never writes a save. It draws what it is told, which is
 * why both games can share it without either one losing its own behaviour.
 *
 * The dot table is the slice's own, moved not invented: the giver is amber while
 * the mission is idle, the drop-off turns blue once it is active, and it is green
 * and smaller when it is done.
 */

export const MISSION_CARD_CSS = [
  '.nawah-hud{direction:rtl;',
  'font:600 14px/1.35 system-ui,-apple-system,"Segoe UI",Tahoma,sans-serif;color:#f2f5f8}',
  '.nawah-hud .card{background:rgba(8,14,24,.72);border:1px solid rgba(150,220,255,.22);border-radius:12px;',
  'box-shadow:0 6px 22px rgba(0,0,0,.35);backdrop-filter:blur(6px)}',
  '.nawah-hud .mission{position:absolute;top:14px;right:14px;max-width:min(46vw,320px);padding:10px 12px}',
  '.nawah-hud .mission .t{font-size:12px;letter-spacing:.06em;color:#7fd4ff;margin-bottom:2px}',
  '.nawah-hud .mission .n{font-size:15px}',
  '.nawah-hud .mission .o{margin-top:6px;font-weight:500;font-size:13px;color:#c9d7e4}',
  '.nawah-hud .mission .d{margin-top:6px;font-size:12px;color:#9fb4c7;font-weight:500}',
  '.nawah-hud .mission .d.go{color:#ffd166}',
  '.nawah-hud .mission .d.done{color:#7ef2a8}',
  '.nawah-hud .prompt{position:absolute;left:50%;bottom:96px;transform:translateX(-50%);padding:8px 14px;',
  'display:none;white-space:nowrap}',
  '.nawah-hud .prompt.on{display:block}',
  '.nawah-hud .toast{position:absolute;left:50%;top:64px;transform:translateX(-50%);padding:8px 14px;',
  'opacity:0;transition:opacity .25s;max-width:70vw;text-align:center}',
  '.nawah-hud .toast.on{opacity:1}'
].join('');

export const CARD_HEADING = 'المهمة';

/* The four dot states, as data. A consumer draws these and nothing else about a
   mission on the map, so the map can never disagree with the panel. */
const DOTS = {
  idle: function (g, t) { return { x: g.x, z: g.z, colour: '#ffd166', r: 6, ring: 'rgba(255,209,102,.5)' }; },
  active: function (g, t) { return { x: t.x, z: t.z, colour: '#7fd4ff', r: 6, ring: 'rgba(127,212,255,.55)' }; },
  complete: function (g, t) { return { x: t.x, z: t.z, colour: '#7ef2a8', r: 5, ring: null }; }
};

export function missionDots(state, giver, target) {
  var f = DOTS[state];
  return f ? [f(giver, target)] : [];
}

export function installCardStyles(doc) {
  doc = doc || document;
  if (doc.getElementById && doc.getElementById('nawah-hud-card-style')) return false;
  var style = doc.createElement('style');
  style.id = 'nawah-hud-card-style';
  style.textContent = MISSION_CARD_CSS;
  (doc.head || doc.documentElement).appendChild(style);
  return true;
}

function el(doc, tag, cls, text) {
  var n = doc.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

/* The card. Returns the element and the four lines so a caller keeps writing into
   its own handles instead of searching the DOM every frame. data-card marks where
   the markup came from, which is how a test tells this card from a copy of it. */
export function createMissionCard(doc, opts) {
  doc = doc || document;
  opts = opts || {};
  var root = el(doc, 'div', 'card mission');
  root.dataset.card = 'mission';
  var t = el(doc, 'div', 't', opts.heading || CARD_HEADING);
  var n = el(doc, 'div', 'n', opts.title || '');
  var o = el(doc, 'div', 'o', opts.objective || '');
  var d = el(doc, 'div', 'd', opts.distance || '');
  root.appendChild(t); root.appendChild(n); root.appendChild(o); root.appendChild(d);
  return {
    root: root,
    els: { t: t, n: n, o: o, d: d },
    setTitle: function (s) { if (n.textContent !== s) n.textContent = s; },
    setObjective: function (s) { if (o.textContent !== s) o.textContent = s; },
    setDistance: function (s) { if (d.textContent !== s) d.textContent = s; }
  };
}

export function createPrompt(doc) {
  doc = doc || document;
  var root = el(doc, 'div', 'card prompt');
  root.dataset.card = 'prompt';
  return {
    root: root,
    set: function (label) {
      var on = !!label;
      root.classList.toggle('on', on);
      if (on && root.textContent !== label) root.textContent = label;
    }
  };
}

export function createToast(doc, opts) {
  doc = doc || document;
  opts = opts || {};
  var ms = opts.ms || 2200;
  var root = el(doc, 'div', 'card toast');
  root.dataset.card = 'toast';
  var timer = 0;
  return {
    root: root,
    say: function (text) {
      root.textContent = text;
      root.classList.add('on');
      clearTimeout(timer);
      timer = setTimeout(function () { root.classList.remove('on'); }, ms);
    }
  };
}
