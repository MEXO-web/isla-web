// The panels: what each one shows and what its controls do.
//
// Every panel reads the scene from the engine and writes back through the
// bridge; none of them keeps its own copy of a position or a selection, so the
// hierarchy, the inspector and the viewport cannot disagree. A control that has
// no engine call behind it is not drawn as if it worked: it is drawn disabled,
// with the reason, the same rule the menus follow.

import { icon } from './icons.mjs';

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

const baseName = (path) => {
  const clean = String(path || '').split('?')[0];
  const at = clean.lastIndexOf('/');
  return at >= 0 ? clean.slice(at + 1) : clean;
};

const pieceName = (piece) => {
  const file = baseName(piece.path).replace(/\.glb$/i, '').replace(/[-_]+/g, ' ');
  return file === '' ? `piece ${piece.index + 1}` : file;
};

const fmt = (value, digits = 2) => {
  if (!Number.isFinite(value)) return '0';
  const rounded = Math.abs(value) < 0.005 ? 0 : value;
  return rounded.toFixed(digits);
};

// A disabled row with its reason. Used by every panel for a control that the
// engine cannot answer yet: it stays visible, and it says why.
function unavailableRow(reason, label, iconName = 'info') {
  return el('div', { class: 'row disabled', title: reason, 'aria-disabled': 'true' }, [
    el('span', { class: 'ic-wrap', html: icon(iconName, { size: 14 }) }),
    el('span', { class: 'row-label', text: label }),
    el('span', { class: 'row-reason', text: reason }),
  ]);
}

// ---- Hierarchy -------------------------------------------------------------

export function renderHierarchy(ctx) {
  const root = el('div', { class: 'panel-body hierarchy' });
  const search = el('input', {
    class: 'search', type: 'search', placeholder: 'Search name, model or tag  (Ctrl+F)',
    'aria-label': 'Search the hierarchy',
    oninput: () => { state.filter = search.value.toLowerCase(); paint(); },
  });
  const tree = el('div', { class: 'tree', role: 'tree', 'aria-label': 'Scene hierarchy' });
  const footer = el('div', { class: 'panel-foot' });
  root.append(search, tree, footer);
  const state = { filter: '' };

  function matches(text) {
    return state.filter === '' || String(text).toLowerCase().includes(state.filter);
  }

  function paint() {
    tree.textContent = '';
    const sceneName = ctx.sceneName() || 'scene';
    const sceneRow = el('div', { class: 'tree-row root', role: 'treeitem' }, [
      el('span', { class: 'twisty', html: icon('chevron-down', { size: 12 }) }),
      el('span', { class: 'ic-wrap', html: icon('scene', { size: 14 }) }),
      el('span', { class: 'row-label', text: sceneName }),
      el('span', { class: 'row-note', text: 'scene' }),
    ]);
    tree.appendChild(sceneRow);

    // The scene file's own nodes come first and are read-only: they belong to
    // the file, not to the person editing.
    const nodeCount = ctx.nodeCount();
    for (let i = 0; i < nodeCount; i += 1) {
      const name = ctx.nodeName(i);
      if (!matches(name)) continue;
      tree.appendChild(el('div', {
        class: 'tree-row child locked', role: 'treeitem', title: 'A node the scene file placed; the editor does not own it',
      }, [
        el('span', { class: 'twisty' }),
        el('span', { class: 'ic-wrap', html: icon('mesh', { size: 14 }) }),
        el('span', { class: 'row-label', text: name }),
        el('span', { class: 'row-note', text: 'scene' }),
      ]));
    }

    const pieces = ctx.pieces();
    if (pieces.length === 0) {
      tree.appendChild(el('div', { class: 'empty' }, [
        el('div', { text: 'Nothing placed yet.' }),
        el('button', {
          class: 'btn primary', onclick: () => ctx.execute('gameobject.street.road'),
          text: 'Create First Object',
        }),
      ]));
    }
    for (const piece of pieces) {
      const name = pieceName(piece);
      if (!matches(name) && !matches(piece.path)) continue;
      const selected = ctx.selectedIndex() === piece.index;
      tree.appendChild(el('div', {
        class: `tree-row child${selected ? ' selected' : ''}`,
        role: 'treeitem', 'aria-selected': selected ? 'true' : 'false', tabindex: '0',
        onclick: () => ctx.select(piece.index),
        onkeydown: (event) => {
          if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); ctx.select(piece.index); }
        },
      }, [
        el('span', { class: 'twisty' }),
        el('span', { class: 'ic-wrap', html: icon(iconForPath(piece.path), { size: 14 }) }),
        el('span', { class: 'row-label', text: name }),
        el('span', { class: 'row-note', text: `${fmt(piece.x, 1)}, ${fmt(piece.z, 1)}` }),
      ]));
    }
  }

  function iconForPath(path) {
    const p = String(path).toLowerCase();
    if (p.includes('road')) return 'road';
    if (p.includes('pavement') || p.includes('kerb')) return 'pavement';
    if (p.includes('marking')) return 'markings';
    if (p.includes('car') || p.includes('vehicle') || p.includes('kit')) return 'car';
    if (p.includes('lamp') || p.includes('light')) return 'light';
    if (p.includes('house') || p.includes('building') || p.includes('store')) return 'building';
    return 'mesh';
  }

  footer.append(
    el('button', { class: 'btn', onclick: () => ctx.openMenuAt('GameObject', footer), text: '+ Create' }),
    el('button', {
      class: 'btn', title: 'Delete the selected piece (Delete)',
      onclick: () => ctx.execute('edit.delete'), text: 'Delete',
    }),
  );

  paint();
  ctx.on('change', paint);
  return root;
}

// ---- Inspector -------------------------------------------------------------

export function renderInspector(ctx) {
  const root = el('div', { class: 'panel-body inspector' });
  let focused = null;

  function numberField(label, value, { step = 0.5, unit = 'm', onCommit, title }) {
    const input = el('input', {
      class: 'num', type: 'number', step: String(step), value: fmt(value, 3),
      'aria-label': `${label} ${unit}`, title: title || `${label} in ${unit}`,
      onchange: () => {
        const parsed = Number(input.value);
        if (!Number.isFinite(parsed)) { input.value = fmt(value, 3); ctx.toast(`That is not a number: ${input.value}`, 'error'); return; }
        onCommit(parsed);
      },
      onkeydown: (event) => { if (event.key === 'Enter') input.blur(); },
    });
    return el('label', { class: 'field' }, [
      el('span', { class: 'field-label', text: label }),
      input,
      el('span', { class: 'field-unit', text: unit }),
    ]);
  }

  function paint() {
    root.textContent = '';
    const index = ctx.selectedIndex();
    if (index < 0) {
      root.appendChild(el('div', { class: 'empty' }, [
        el('div', { text: 'No piece selected.' }),
        el('div', { class: 'hint', text: 'Pick one in the hierarchy or click it in the scene.' }),
      ]));
      return;
    }
    const piece = ctx.piece(index);
    if (!piece) { root.appendChild(el('div', { class: 'empty', text: 'That piece is gone.' })); return; }

    // Header: name, active box, options.
    const nameInput = el('input', {
      class: 'name-input', type: 'text', value: pieceName(piece), 'aria-label': 'Piece name',
      title: 'The name shown in the hierarchy. The engine names a piece by its file, so this renames it here only.',
      onchange: () => ctx.renamePiece(index, nameInput.value),
    });
    const active = el('input', {
      type: 'checkbox', checked: true, disabled: true,
      title: 'A piece is always active; visibility is the ghost mode, set under Mesh Renderer',
      'aria-label': 'Active',
    });
    root.appendChild(el('div', { class: 'insp-head' }, [
      el('span', { class: 'ic-wrap', html: icon('mesh', { size: 15 }) }),
      nameInput,
      el('label', { class: 'chk', title: 'Pieces are always active; use ghost mode to hide one from collision' }, [active, el('span', { text: 'Active' })]),
    ]));

    // Transform
    const transform = card('Transform', 'transform', [
      el('div', { class: 'vec' }, [
        numberField('Position X', piece.x, {
          onCommit: (value) => ctx.setTransform(index, value, piece.z, piece.turn, piece.scale),
        }),
        numberField('Position Z', piece.z, {
          onCommit: (value) => ctx.setTransform(index, piece.x, value, piece.turn, piece.scale),
        }),
      ]),
      el('div', { class: 'vec' }, [
        numberField('Rotation Y', piece.turn, {
          step: ctx.angleStep(), unit: '°',
          onCommit: (value) => ctx.setTransform(index, piece.x, piece.z, ctx.snapAngle(value), piece.scale),
        }),
        numberField('Scale', piece.scale, {
          step: 0.1, unit: '×',
          onCommit: (value) => ctx.setTransform(index, piece.x, piece.z, piece.turn, value > 0 ? value : piece.scale),
        }),
      ]),
      el('div', { class: 'row-actions' }, [
        el('button', { class: 'btn', text: 'Snap to grid', title: 'Put the piece on the half-metre grid', onclick: () => ctx.snapSelected() }),
        el('button', { class: 'btn', text: 'Focus (F)', onclick: () => ctx.execute('toolbar.focusSelection') }),
      ]),
    ]);
    root.appendChild(transform);

    // Mesh renderer: the model and the three looks the engine has.
    const modes = el('div', { class: 'seg', role: 'group', 'aria-label': 'Piece mode' }, ['solid', 'ghost', 'physical'].map((mode) =>
      el('button', {
        class: `seg-btn${piece.mode === mode ? ' on' : ''}`, text: mode,
        title: mode === 'ghost' ? 'Ghost: drawn see-through and left out of collision' : mode === 'physical' ? 'Physical: the walker can push it' : 'Solid: bolted down',
        onclick: () => ctx.setMode(index, mode),
      })));
    root.appendChild(card('Mesh Renderer', 'mesh', [
      el('div', { class: 'kv' }, [el('span', { text: 'Mesh' }), el('b', { text: baseName(piece.path) })]),
      el('div', { class: 'kv' }, [el('span', { text: 'Material' }), el('b', { text: 'from the .glb' })]),
      modes,
    ]));

    root.appendChild(card('Collider', 'collider', [
      unavailableRow('Collision uses the model\'s own bounds; there is no collider to size yet (section 6.3)', 'Capsule / Box'),
    ]));
    root.appendChild(card('Script', 'script', [
      unavailableRow('Lua scripts run at scene level; per-piece scripts are not wired yet', 'Script'),
    ]));

    root.appendChild(el('div', { class: 'add-component' }, [
      el('button', {
        class: 'btn wide', text: '+ Add Component',
        onclick: (event) => ctx.openMenuAt('Component', event.currentTarget),
      }),
    ]));

    if (focused) {
      const target = root.querySelector(`[data-focus="${focused}"]`);
      if (target) target.scrollIntoView({ block: 'nearest' });
    }
  }

  function card(title, iconName, children) {
    const body = el('div', { class: 'card-body' }, children);
    const chevron = el('button', {
      class: 'collapse', 'aria-label': `Collapse ${title}`, html: icon('chevron-down', { size: 12 }),
      onclick: () => {
        const hidden = body.hasAttribute('hidden');
        if (hidden) body.removeAttribute('hidden'); else body.setAttribute('hidden', '');
        chevron.innerHTML = icon(hidden ? 'chevron-down' : 'chevron-right', { size: 12 });
      },
    });
    return el('section', { class: 'card', 'data-focus': iconName }, [
      el('header', {}, [chevron, el('span', { class: 'ic-wrap', html: icon(iconName, { size: 14 }) }), el('span', { text: title })]),
      body,
    ]);
  }

  paint();
  ctx.on('change', paint);
  return root;
}

// ---- Project browser -------------------------------------------------------

export function renderProject(ctx) {
  const root = el('div', { class: 'panel-body project' });
  const search = el('input', {
    class: 'search', type: 'search', placeholder: 'Search assets  (Ctrl+Shift+F)',
    'aria-label': 'Search the project',
    oninput: () => { filter = search.value.toLowerCase(); paint(); },
  });
  const body = el('div', { class: 'project-body' });
  root.append(search, body);
  let filter = '';

  function paint() {
    body.textContent = '';
    const scenes = ctx.scenes().filter((s) => s.name.toLowerCase().includes(filter));
    body.appendChild(el('div', { class: 'group-title', text: 'Scenes' }));
    if (scenes.length === 0) body.appendChild(el('div', { class: 'hint', text: 'No scene matches.' }));
    for (const scene of scenes) {
      body.appendChild(el('div', {
        class: `asset${scene.current ? ' current' : ''}`, tabindex: '0',
        title: scene.path ? `Open ${scene.path}` : 'The scene this page opened',
        onclick: () => ctx.openScene(scene),
      }, [
        el('span', { class: 'ic-wrap', html: icon('scene', { size: 14 }) }),
        el('span', { class: 'row-label', text: scene.name }),
        el('span', { class: 'row-note', text: scene.current ? 'open' : 'scene' }),
      ]));
    }

    const catalogue = ctx.catalogue().filter((k) => k.label.toLowerCase().includes(filter) || k.path.toLowerCase().includes(filter));
    body.appendChild(el('div', { class: 'group-title', text: 'Street pieces' }));
    for (const kind of catalogue) {
      body.appendChild(el('div', {
        class: 'asset', tabindex: '0', title: `${kind.path} — click to place in front of the camera`,
        onclick: () => ctx.placeKindByLabel(kind.label),
      }, [
        el('span', { class: 'ic-wrap', html: icon('mesh', { size: 14 }) }),
        el('span', { class: 'row-label', text: kind.label }),
        el('span', { class: 'row-note', text: baseName(kind.path) }),
      ]));
    }

    const assets = ctx.assets().filter((a) => a.name.toLowerCase().includes(filter));
    body.appendChild(el('div', { class: 'group-title', text: 'Imported' }));
    if (assets.length === 0) {
      body.appendChild(el('div', { class: 'hint', text: 'Nothing imported. Import Assets… adds a .glb to this project.' }));
    }
    for (const asset of assets) {
      body.appendChild(el('div', { class: 'asset', tabindex: '0', title: asset.name, onclick: () => ctx.placeAsset(asset) }, [
        el('span', { class: 'ic-wrap', html: icon('import', { size: 14 }) }),
        el('span', { class: 'row-label', text: asset.name }),
        el('span', { class: 'row-note', text: `${Math.round(asset.size / 1024)} KB` }),
      ]));
    }
  }

  paint();
  ctx.on('change', paint);
  return root;
}

// ---- Console ---------------------------------------------------------------

const SEVERITY_ICON = { error: 'error', warning: 'warning', info: 'info' };

export function renderConsole(ctx) {
  const root = el('div', { class: 'panel-body console' });
  const filters = { error: true, warning: true, info: true };
  const bar = el('div', { class: 'console-bar' });
  const list = el('div', { class: 'log', role: 'log', 'aria-live': 'polite' });

  const counts = { error: 0, warning: 0, info: 0 };

  function chip(severity) {
    const button = el('button', {
      class: `chip${filters[severity] ? ' on' : ''}`, 'aria-pressed': String(filters[severity]),
      onclick: () => {
        filters[severity] = !filters[severity];
        button.classList.toggle('on', filters[severity]);
        button.setAttribute('aria-pressed', String(filters[severity]));
        paint();
      },
    }, [
      el('span', { class: 'ic-wrap', html: icon(SEVERITY_ICON[severity], { size: 12 }) }),
      el('span', { class: 'chip-label', text: severity }),
      el('span', { class: 'chip-count', text: String(counts[severity]) }),
    ]);
    return button;
  }

  bar.append(
    chip('info'), chip('warning'), chip('error'),
    el('span', { class: 'grow' }),
    el('button', {
      class: 'btn small', text: 'Clear', title: 'Clear the log',
      onclick: () => { ctx.clearLog(); paint(); },
    }),
    el('button', {
      class: 'btn small', text: 'Collapse', title: 'Fold repeated lines into one with a count',
      onclick: (event) => {
        ctx.toggleCollapse();
        event.currentTarget.classList.toggle('on', ctx.collapsed());
        paint();
      },
    }),
    el('button', {
      class: 'btn small', text: 'Pause on error', title: 'Hold the run when an error is logged',
      onclick: (event) => { ctx.togglePauseOnError(); event.currentTarget.classList.toggle('on', ctx.pauseOnError()); },
    }),
  );
  root.append(bar, list);

  function paint() {
    list.textContent = '';
    counts.error = 0; counts.warning = 0; counts.info = 0;
    const lines = ctx.logLines();
    for (const line of lines) {
      counts[line.severity] = (counts[line.severity] || 0) + 1;
    }
    for (const line of lines) {
      if (!filters[line.severity]) continue;
      list.appendChild(el('div', { class: `log-line ${line.severity}`, title: line.source || '' }, [
        el('span', { class: 'log-time', text: line.time }),
        el('span', { class: 'log-sev', html: icon(SEVERITY_ICON[line.severity], { size: 11 }) }),
        el('span', { class: 'log-source', text: line.source }),
        el('span', { class: 'log-text', text: line.text }),
        line.count > 1 ? el('span', { class: 'log-count', text: `×${line.count}` }) : null,
      ]));
    }
    if (list.childElementCount === 0) {
      list.appendChild(el('div', { class: 'hint', text: 'Nothing logged at these levels.' }));
    }
    for (const button of bar.querySelectorAll('.chip')) {
      const severity = button.querySelector('.chip-label').textContent;
      button.querySelector('.chip-count').textContent = String(counts[severity] || 0);
    }
    list.scrollTop = list.scrollHeight;
  }

  paint();
  ctx.on('log', paint);
  ctx.on('change', paint);
  return root;
}

// ---- Profiler --------------------------------------------------------------

export function renderProfiler(ctx) {
  const root = el('div', { class: 'panel-body profiler' });
  let samples = [];

  function paint() {
    const stats = ctx.stats();
    if (!stats) {
      root.textContent = '';
      root.appendChild(el('div', { class: 'hint', text: 'The engine is not reporting yet.' }));
      return;
    }
    if (stats.fps > 0) {
      samples.push(1000 / stats.fps);
      if (samples.length > 120) samples = samples.slice(-120);
    }
    const sorted = samples.slice().sort((a, b) => a - b);
    const at = (q) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(q * sorted.length))] : 0);
    const average = sorted.length ? sorted.reduce((a, b) => a + b, 0) / sorted.length : 0;
    root.textContent = '';
    const rows = [
      ['Frame', `${average.toFixed(1)} ms`, 'mean of the last ' + sorted.length + ' frames'],
      ['P95', `${at(0.95).toFixed(1)} ms`, '95th percentile frame time'],
      ['P99', `${at(0.99).toFixed(1)} ms`, '99th percentile frame time'],
      ['1% low', `${at(0.99).toFixed(1)} ms`, 'the slow tail, which is what a person feels'],
      ['FPS', stats.fps > 0 ? Math.round(stats.fps).toString() : '--', 'frames per second'],
      ['Triangles', Math.round(stats.triangles).toLocaleString(), 'drawn last frame'],
      ['Draw calls', String(Math.round(stats.drawCalls)), 'last frame'],
      ['Vertices', Math.round(stats.vertices).toLocaleString(), 'resident'],
      ['Textures', String(Math.round(stats.textures)), 'distinct on the GPU'],
    ];
    for (const [label, value, note] of rows) {
      root.appendChild(el('div', { class: 'kv', title: note }, [
        el('span', { text: label }), el('b', { text: value }),
      ]));
    }
    root.appendChild(el('div', { class: 'hint', text: 'Frame times are sampled from the engine\'s own frame rate; a spike between samples is not counted.' }));
  }

  paint();
  ctx.on('stats', paint);
  return root;
}

// ---- Game view -------------------------------------------------------------

// The engine draws into one canvas. The Game view shows that same render,
// mirrored, because a second GL surface is a renderer change and not a panel:
// it is honest about being a mirror, and it updates at the same rate.
export function renderGame(ctx) {
  const root = el('div', { class: 'panel-body gameview' });
  const canvas = el('canvas', { class: 'mirror', 'aria-label': 'Game view' });
  const note = el('div', { class: 'view-note', text: 'Mirror of the render target — the engine draws one canvas' });
  root.append(canvas, note);

  function paint() {
    const source = ctx.canvas();
    if (!source || !canvas) return;
    const box = root.getBoundingClientRect();
    const ratio = Math.min(window.devicePixelRatio || 1, 2);
    const w = Math.max(1, Math.floor(box.width * ratio));
    const h = Math.max(1, Math.floor(box.height * ratio));
    if (canvas.width !== w || canvas.height !== h) { canvas.width = w; canvas.height = h; }
    const g = canvas.getContext('2d');
    if (!g) return;
    try { g.drawImage(source, 0, 0, canvas.width, canvas.height); } catch (error) { /* the source may not be ready */ }
  }

  ctx.on('frame', paint);
  return root;
}

// ---- Scene view ------------------------------------------------------------

// The scene panel hosts the engine's canvas: it is moved into the dock and sized
// by the layout, rather than the canvas floating behind the panels.
export function renderScene(ctx) {
  const root = el('div', { class: 'panel-body sceneview' });
  const host = el('div', { class: 'viewport-host', 'aria-label': 'Scene view' });
  root.appendChild(host);
  ctx.attachCanvas(host);
  const overlay = el('div', { class: 'view-overlay' });
  root.appendChild(overlay);
  function paint() {
    const tool = ctx.tool();
    const piece = ctx.selection();
    overlay.textContent = '';
    overlay.appendChild(el('span', { class: 'view-chip', text: `${tool} tool` }));
    if (piece.has) {
      overlay.appendChild(el('span', {
        class: 'view-chip', text: `${ctx.pieceName(piece.index)}  ${fmt(piece.x, 1)}, ${fmt(piece.z, 1)}  ${Math.round(piece.turn)}°`,
      }));
    }
  }
  paint();
  ctx.on('change', paint);
  return root;
}

// ---- Documentation ---------------------------------------------------------

export function renderDocumentation(ctx) {
  const root = el('div', { class: 'panel-body docs' });
  const rows = ctx.shortcutTable();
  root.appendChild(el('div', { class: 'hint', text: 'Every command in this build, its shortcut, and whether it can run right now. A disabled command carries the reason it cannot.' }));
  const table = el('table', { class: 'table' });
  table.appendChild(el('thead', {}, [el('tr', {}, [
    el('th', { text: 'Command' }), el('th', { text: 'Shortcut' }), el('th', { text: 'Section' }), el('th', { text: 'State' }),
  ])]));
  const body = el('tbody');
  for (const row of rows) {
    body.appendChild(el('tr', { class: row.enabled ? '' : 'off' }, [
      el('td', { text: row.label }),
      el('td', { class: 'kbd-cell', text: row.shortcut || '—' }),
      el('td', { text: row.section }),
      el('td', { class: row.enabled ? 'ok' : 'why', text: row.enabled ? 'ready' : row.reason }),
    ]));
  }
  table.appendChild(body);
  root.appendChild(table);
  return root;
}

export { el, pieceName, fmt, baseName, unavailableRow };
