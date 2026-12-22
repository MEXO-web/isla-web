// The command registry, as data.
//
// Every command the interface offers is one entry here: an id, the words on it,
// where it sits in the menu bar, the icon, the default shortcut, a rule that
// says whether it can run and why not when it cannot, and the function that
// does the work. The menu bar, the toolbar, the keyboard and the command
// palette are all built from this table, so a command cannot appear in one
// place and be missing from another, and a shortcut cannot exist that no
// command answers to.
//
// `enabled(ctx)` returns true, or a string that is the reason it is disabled.
// A string is shown to the person, so it has to be true: never "not available",
// always what is missing. A command whose work is not written yet says so and
// names the section of the specification it belongs to, rather than being
// hidden or silently doing nothing.
//
// The section numbers are the specification's own, so a gap in the interface
// can be read against the document that asked for it.

const off = (reason) => () => reason;

// What a panel command needs to know: whether the panel is open.
const panelToggle = (panel) => (ctx) => (ctx.isPanelOpen(panel) ? true : true);

export function buildCommands() {
  return [
    // ---- File (section 3.1) ------------------------------------------------
    {
      id: 'file.newProject', label: 'New Project…', menu: ['File'], section: '3.1',
      icon: 'file-new', shortcut: 'Ctrl+N', group: 'project',
      enabled: () => true,
      run: (ctx) => ctx.newProject(),
    },
    {
      id: 'file.openProject', label: 'Open Project…', menu: ['File'], section: '3.1',
      icon: 'folder-open', shortcut: 'Ctrl+O', group: 'project',
      enabled: (ctx) => (ctx.projects().length ? true : 'No saved projects on this machine yet'),
      run: (ctx) => ctx.openProjectDialog(),
    },
    {
      id: 'file.openRecent', label: 'Open Recent', menu: ['File'], section: '3.1',
      icon: 'history', group: 'project', submenu: 'recent',
      enabled: (ctx) => (ctx.recentProjects().length ? true : 'Nothing has been opened yet'),
      run: () => {},
    },
    {
      id: 'file.newScene', label: 'New Scene', menu: ['File'], section: '3.1',
      icon: 'scene-new', group: 'scene',
      enabled: () => true,
      run: (ctx) => ctx.newScene(),
    },
    {
      id: 'file.openScene', label: 'Open Scene…', menu: ['File'], section: '3.1',
      icon: 'scene', group: 'scene', submenu: 'scenes',
      enabled: (ctx) => (ctx.scenes().length ? true : 'The build carries no scene files'),
      run: () => {},
    },
    {
      id: 'file.saveScene', label: 'Save Scene', menu: ['File'], section: '3.1',
      icon: 'save', shortcut: 'Ctrl+S', group: 'scene',
      // Pieces on screen are something to save, even with no project open: the
      // save creates one. The old rule asked only whether the scene was dirty,
      // which is false before the first save of a scene nobody has named, so the
      // command was greyed with "unchanged" over three placed pieces and Ctrl+S
      // saved nothing.
      enabled: (ctx) => (ctx.dirty() || ctx.pieceCount() > 0
        ? true
        : 'Nothing to save: no pieces placed yet'),
      run: (ctx) => ctx.saveScene(),
    },
    {
      id: 'file.saveSceneAs', label: 'Save Scene As…', menu: ['File'], section: '3.1',
      icon: 'save-as', shortcut: 'Ctrl+Shift+S', group: 'scene',
      enabled: (ctx) => (ctx.hasProject() ? true : 'Open a project first'),
      run: (ctx) => ctx.saveSceneAs(),
    },
    {
      id: 'file.saveAll', label: 'Save All', menu: ['File'], section: '3.1',
      icon: 'save-all', shortcut: 'Ctrl+Alt+S', group: 'scene',
      enabled: (ctx) => (ctx.dirty() || ctx.pieceCount() > 0 ? true : 'Nothing to save: no pieces placed yet'),
      run: (ctx) => ctx.saveAll(),
    },
    {
      id: 'file.importAssets', label: 'Import Assets…', menu: ['File'], section: '3.1',
      icon: 'import', group: 'assets',
      enabled: (ctx) => (ctx.hasProject() ? true : 'Open a project first: assets belong to a project'),
      run: (ctx) => ctx.importAssets(),
    },
    {
      id: 'file.exportProject', label: 'Export Project…', menu: ['File'], section: '3.1',
      icon: 'download', group: 'scene',
      enabled: (ctx) => (ctx.pieceCount() > 0 ? true : 'Nothing to export: the street is empty'),
      run: () => {
        if (window.__nawahExport) { window.__nawahExport(); return; }
        // The page owns the exporter; a command that cannot reach it says so
        // rather than looking like it worked.
        throw new Error('the page has no exporter loaded');
      },
    },
    {
      id: 'file.buildSettings', label: 'Build Settings…', menu: ['File'], section: '3.1',
      icon: 'build', group: 'build',
      enabled: () => true,
      run: (ctx) => ctx.openBuildSettings(),
    },
    {
      id: 'file.preferences', label: 'Preferences…', menu: ['File'], section: '3.1',
      icon: 'settings', shortcut: 'Ctrl+,', group: 'build',
      enabled: () => true,
      run: (ctx) => ctx.openPreferences(),
    },
    {
      id: 'file.exit', label: 'Exit', menu: ['File'], section: '3.1',
      icon: 'exit', group: 'end',
      enabled: () => true,
      run: (ctx) => ctx.exitEditor(),
    },

    // ---- Edit (section 3.2) ------------------------------------------------
    {
      id: 'edit.undo', label: 'Undo', menu: ['Edit'], section: '3.2',
      icon: 'undo', shortcut: 'Ctrl+Z', group: 'history',
      enabled: (ctx) => (ctx.canUndo() ? true : 'Nothing to undo'),
      run: (ctx) => ctx.undo(),
    },
    {
      id: 'edit.redo', label: 'Redo', menu: ['Edit'], section: '3.2',
      icon: 'redo', shortcut: 'Ctrl+Y', group: 'history',
      enabled: (ctx) => (ctx.canRedo() ? true : 'Nothing to redo'),
      run: (ctx) => ctx.redo(),
    },
    {
      id: 'edit.cut', label: 'Cut', menu: ['Edit'], section: '3.2',
      icon: 'cut', shortcut: 'Ctrl+X', group: 'clip',
      enabled: (ctx) => (ctx.selection().has ? true : 'Select a piece in the hierarchy or the scene first'),
      run: (ctx) => ctx.cut(),
    },
    {
      id: 'edit.copy', label: 'Copy', menu: ['Edit'], section: '3.2',
      icon: 'copy', shortcut: 'Ctrl+C', group: 'clip',
      enabled: (ctx) => (ctx.selection().has ? true : 'Select a piece in the hierarchy or the scene first'),
      run: (ctx) => ctx.copy(),
    },
    {
      id: 'edit.paste', label: 'Paste', menu: ['Edit'], section: '3.2',
      icon: 'paste', shortcut: 'Ctrl+V', group: 'clip',
      enabled: (ctx) => (ctx.clipboard() ? true : 'The clipboard is empty'),
      run: (ctx) => ctx.paste(),
    },
    {
      id: 'edit.duplicate', label: 'Duplicate', menu: ['Edit'], section: '3.2',
      icon: 'duplicate', shortcut: 'Ctrl+D', group: 'clip',
      enabled: (ctx) => (ctx.selection().has ? true : 'Select a piece in the hierarchy or the scene first'),
      run: (ctx) => ctx.duplicate(),
    },
    {
      id: 'edit.delete', label: 'Delete', menu: ['Edit'], section: '3.2',
      icon: 'delete', shortcut: 'Delete', group: 'clip',
      enabled: (ctx) => (ctx.selection().has ? true : 'Select a piece in the hierarchy or the scene first'),
      run: (ctx) => ctx.deleteSelection(),
    },
    {
      id: 'edit.selectAll', label: 'Select All', menu: ['Edit'], section: '3.2',
      icon: 'select-all', shortcut: 'Ctrl+A', group: 'select',
      enabled: (ctx) => (ctx.pieceCount() ? true : 'The scene holds nothing placed yet'),
      run: (ctx) => ctx.selectAllPieces(),
    },
    {
      id: 'edit.find', label: 'Find', menu: ['Edit'], section: '3.2',
      icon: 'search', shortcut: 'Ctrl+F', group: 'select',
      enabled: () => true,
      run: (ctx) => ctx.focusSearch(),
    },
    {
      id: 'edit.findProject', label: 'Find in Project', menu: ['Edit'], section: '13',
      icon: 'search', shortcut: 'Ctrl+Shift+F', group: 'select',
      enabled: () => true,
      run: (ctx) => ctx.focusSearch(),
    },
    {
      id: 'edit.projectSettings', label: 'Project Settings', menu: ['Edit'], section: '3.2',
      icon: 'project-settings', group: 'settings',
      enabled: (ctx) => (ctx.hasProject() ? true : 'Open a project first'),
      run: (ctx) => ctx.openProjectSettings(),
    },
    {
      id: 'edit.editorPreferences', label: 'Editor Preferences', menu: ['Edit'], section: '3.2',
      icon: 'settings', group: 'settings',
      enabled: () => true,
      run: (ctx) => ctx.openPreferences('editor'),
    },

    // ---- GameObject (section 3.3) -----------------------------------------
    // The engine has no primitive meshes: it places .glb files. The street
    // pieces are real and enabled; the primitives the document lists are shown
    // with the reason they cannot be made yet, which is what section 3.4 asks
    // for ("explain the reason instead of hiding it").
    {
      id: 'gameobject.createEmpty', label: 'Create Empty', menu: ['GameObject'], section: '3.3',
      icon: 'entity-new', group: 'entity',
      enabled: (ctx) => (ctx.hasProject() ? true : 'Open a project first'),
      run: (ctx) => ctx.createEmpty(),
    },
    ...['Cube', 'Sphere', 'Capsule', 'Plane', 'Cylinder'].map((shape) => ({
      id: `gameobject.3d.${shape.toLowerCase()}`, label: shape, menu: ['GameObject', '3D Object'], section: '3.3',
      icon: 'mesh', group: '3d',
      enabled: off(`The engine places .glb files and has no primitive ${shape.toLowerCase()} mesh yet; add the .glb to the project and place it from Street Pieces`),
      run: () => {},
    })),
    {
      id: 'gameobject.street.road', label: 'Road', menu: ['GameObject', 'Street Pieces'], section: '3.3',
      icon: 'road', group: 'street',
      enabled: (ctx) => (ctx.engineReady() ? true : 'The engine is still loading'),
      run: (ctx) => ctx.placeKind('road'),
    },
    {
      id: 'gameobject.street.pavement', label: 'Pavement', menu: ['GameObject', 'Street Pieces'], section: '3.3',
      icon: 'pavement', group: 'street',
      enabled: (ctx) => (ctx.engineReady() ? true : 'The engine is still loading'),
      run: (ctx) => ctx.placeKind('pavement'),
    },
    {
      id: 'gameobject.street.markings', label: 'Lane Markings', menu: ['GameObject', 'Street Pieces'], section: '3.3',
      icon: 'markings', group: 'street',
      enabled: (ctx) => (ctx.engineReady() ? true : 'The engine is still loading'),
      run: (ctx) => ctx.placeKind('markings'),
    },
    {
      id: 'gameobject.street.car', label: 'Car', menu: ['GameObject', 'Street Pieces'], section: '3.3',
      icon: 'car', group: 'street',
      enabled: (ctx) => (ctx.engineReady() ? true : 'The engine is still loading'),
      run: (ctx) => ctx.placeKind('car'),
    },
    {
      id: 'gameobject.street.building', label: 'Building', menu: ['GameObject', 'Street Pieces'], section: '3.3',
      icon: 'building', group: 'street',
      enabled: (ctx) => (ctx.engineReady() ? true : 'The engine is still loading'),
      run: (ctx) => ctx.placeKind('building'),
    },
    {
      id: 'gameobject.street.lamp', label: 'Lamp Post', menu: ['GameObject', 'Street Pieces'], section: '3.3',
      icon: 'light', group: 'street',
      enabled: (ctx) => (ctx.engineReady() ? true : 'The engine is still loading'),
      run: (ctx) => ctx.placeKind('lamp'),
    },
    ...['Directional', 'Point', 'Spot', 'Area'].map((kind) => ({
      id: `gameobject.light.${kind.toLowerCase()}`, label: kind, menu: ['GameObject', 'Light'], section: '3.3',
      icon: 'light', group: 'light',
      enabled: off(kind === 'Area'
        ? 'The renderer has one directional sun and no area lights (section 21 step 1 is where lights as entities come in)'
        : 'Lights are not entities yet: the scene carries one directional sun, set in the scene file'),
      run: () => {},
    })),
    {
      id: 'gameobject.camera', label: 'Camera', menu: ['GameObject'], section: '3.3',
      icon: 'camera', group: 'light',
      enabled: off('There is one camera, owned by the scene; camera entities arrive with the Game view work (section 21 step 3)'),
      run: () => {},
    },
    ...[['audioSource', 'Audio Source'], ['audioListener', 'Audio Listener']].map(([k, label]) => ({
      id: `gameobject.audio.${k}`, label, menu: ['GameObject', 'Audio'], section: '3.3',
      icon: 'audio', group: 'audio',
      enabled: off('The engine has no audio mixer yet (section 3.5 lists an Audio Mixer panel for it)'),
      run: () => {},
    })),
    ...['Canvas', 'Panel', 'Button', 'Text', 'Image', 'Slider', 'Toggle', 'Input Field'].map((w) => ({
      id: `gameobject.ui.${w.toLowerCase().replace(/ /g, '-')}`, label: w, menu: ['GameObject', 'UI'], section: '3.3',
      icon: 'ui', group: 'ui',
      enabled: off(`Runtime UI widgets are section 9, the next increment after this one; the engine has no widget tree to create ${w} in yet`),
      run: () => {},
    })),
    ...['Particle System', 'Decal', 'Volume'].map((w) => ({
      id: `gameobject.effects.${w.toLowerCase().replace(/ /g, '-')}`, label: w, menu: ['GameObject', 'Effects'], section: '3.3',
      icon: 'effects', group: 'effects',
      enabled: off(`Effects are not in the renderer yet; nothing would draw a ${w.toLowerCase()}`),
      run: () => {},
    })),

    // ---- Component (section 3.4) ------------------------------------------
    {
      id: 'component.transform', label: 'Transform', menu: ['Component'], section: '3.4',
      icon: 'transform', group: 'component',
      enabled: off('Transform is on every piece already: the inspector edits it directly'),
      run: () => {},
    },
    {
      id: 'component.meshRenderer', label: 'Mesh Renderer', menu: ['Component'], section: '3.4',
      icon: 'mesh', group: 'component',
      enabled: (ctx) => (ctx.selection().has ? true : 'Select a piece first'),
      run: (ctx) => ctx.focusInspector('mesh'),
    },
    {
      id: 'component.collider', label: 'Collider', menu: ['Component'], section: '3.4',
      icon: 'collider', group: 'component',
      enabled: off('Collision uses each model\'s own bounds; there is no collider component to add or size yet (section 6.3 lists it)'),
      run: () => {},
    },
    {
      id: 'component.script', label: 'Script', menu: ['Component'], section: '3.4',
      icon: 'script', group: 'component',
      enabled: off('Lua scripts run at scene level; attaching one to a piece is not wired yet'),
      run: () => {},
    },
    {
      id: 'component.light', label: 'Light', menu: ['Component'], section: '3.4',
      icon: 'light', group: 'component',
      enabled: off('No per-entity light component: the sun lives in the scene'),
      run: () => {},
    },
    {
      id: 'component.audioSource', label: 'Audio Source', menu: ['Component'], section: '3.4',
      icon: 'audio', group: 'component',
      enabled: off('No audio system in the engine yet'),
      run: () => {},
    },

    // ---- Assets (figure 1 lists the menu; section 3 leaves it to the browser) --
    {
      id: 'assets.import', label: 'Import…', menu: ['Assets'], section: '3.1',
      icon: 'import', group: 'assets',
      enabled: () => true,
      run: (ctx) => ctx.importAssets(),
    },
    {
      id: 'assets.reimportAll', label: 'Reimport All', menu: ['Assets'], section: '7',
      icon: 'refresh', group: 'assets',
      enabled: (ctx) => (ctx.assets().length ? true : 'Nothing has been imported'),
      run: (ctx) => ctx.reimportAll(),
    },
    {
      id: 'assets.createMaterial', label: 'Create Material', menu: ['Assets'], section: '7',
      icon: 'material', group: 'assets',
      enabled: off('Materials come from the .glb; the material editor is section 3.5 and not built'),
      run: () => {},
    },
    {
      id: 'assets.reveal', label: 'Reveal in File Manager', menu: ['Assets'], section: '7',
      icon: 'folder-open', group: 'assets',
      enabled: off('A browser page cannot open a file manager; use the download button in the project panel'),
      run: () => {},
    },
    {
      id: 'assets.copyPath', label: 'Copy Asset Path', menu: ['Assets'], section: '7',
      icon: 'copy', group: 'assets',
      enabled: (ctx) => (ctx.selection().has ? true : 'Select a piece first'),
      run: (ctx) => ctx.copySelectedPath(),
    },

    // ---- Window (section 3.5) ---------------------------------------------
    ...[
      ['scene', 'Scene', 'Ctrl+1', true],
      ['game', 'Game', 'Ctrl+2', true],
      ['hierarchy', 'Hierarchy', 'Ctrl+3', true],
      ['inspector', 'Inspector', 'Ctrl+4', true],
      ['project', 'Project', 'Ctrl+5', true],
      ['console', 'Console', 'Ctrl+6', true],
      ['profiler', 'Profiler', 'Ctrl+7', true],
      ['documentation', 'Documentation', '', true],
      ['animation', 'Animation', '', false],
      ['animator', 'Animator', '', false],
      ['materialEditor', 'Material Editor', '', false],
      ['inputDebugger', 'Input Debugger', '', false],
      ['audioMixer', 'Audio Mixer', '', false],
      ['buildReport', 'Build Report', '', false],
    ].map(([panel, label, shortcut, built]) => ({
      id: `window.${panel}`, label, menu: ['Window'], section: '3.5',
      icon: 'panel', shortcut, group: 'panels', panel,
      enabled: built ? panelToggle(panel) : off(
        panel === 'inputDebugger'
          ? 'Input actions and the debugger are section 11, the increment after this one'
          : panel === 'buildReport'
            ? 'No build has run: the web build has no build pipeline yet (see Build Settings)'
            : `The ${label} panel is not built yet; it is not in section 21's first step`),
      run: built ? (ctx) => ctx.togglePanel(panel) : () => {},
    })),
    {
      id: 'window.resetLayout', label: 'Reset Layout', menu: ['Window'], section: '2.2',
      icon: 'layout-reset', group: 'layout',
      enabled: () => true,
      run: (ctx) => ctx.resetLayout(),
    },

    // ---- Toolbar (section 4) ----------------------------------------------
    ...[
      ['select', 'Select Tool', 'Q', 'cursor-select'],
      ['move', 'Move Tool', 'W', 'move-3d'],
      ['rotate', 'Rotate Tool', 'E', 'rotate-3d'],
      ['scale', 'Scale Tool', 'R', 'scale-3d'],
      ['rect', 'Rect Tool', 'T', 'rect'],
    ].map(([tool, label, shortcut, icon]) => ({
      id: `tool.${tool}`, label, menu: null, section: '4', toolbar: true,
      icon, shortcut, group: 'tools', tool,
      enabled: (ctx) => (ctx.engineReady() ? true : 'The engine is still loading'),
      run: (ctx) => ctx.setTool(tool),
      active: (ctx) => ctx.tool() === tool,
    })),
    {
      id: 'toolbar.focusSelection', label: 'Focus Selection', menu: null, section: '13', toolbar: true,
      icon: 'focus', shortcut: 'F', group: 'tools',
      enabled: (ctx) => (ctx.selection().has ? true : 'Select a piece to frame it'),
      run: (ctx) => ctx.focusSelection(),
    },
    {
      id: 'toolbar.space', label: 'Transform Space', menu: null, section: '4', toolbar: true,
      icon: 'space', group: 'tools',
      enabled: (ctx) => (ctx.selection().has ? true : 'Select a piece to choose a transform space for'),
      run: (ctx) => ctx.toggleSpace(),
      active: (ctx) => ctx.space() === 'world',
      badge: (ctx) => (ctx.space() === 'world' ? 'عالمي' : 'محلي'),
    },
    {
      id: 'toolbar.pivot', label: 'Pivot Mode', menu: null, section: '4', toolbar: true,
      icon: 'pivot', group: 'tools',
      enabled: (ctx) => (ctx.selection().count > 1 ? true : 'Pivot mode turns a selection around its centre; it needs more than one piece selected'),
      run: (ctx) => ctx.togglePivot(),
      active: (ctx) => ctx.pivotMode() === 'center',
      badge: (ctx) => (ctx.pivotMode() === 'center' ? 'مركز' : 'محور'),
    },
    {
      id: 'toolbar.snap', label: 'Grid Snap', menu: null, section: '4', toolbar: true,
      icon: 'snap', group: 'snap',
      enabled: (ctx) => (ctx.engineReady() ? true : 'The engine is still loading'),
      run: (ctx) => ctx.toggleSnap(),
      active: (ctx) => ctx.snap(),
      badge: (ctx) => `شبكة ${ctx.snapStep()} م`,
    },
    {
      id: 'toolbar.angleSnap', label: 'Angle Snap', menu: null, section: '4', toolbar: true,
      icon: 'angle-snap', group: 'snap',
      enabled: (ctx) => (ctx.engineReady() ? true : 'The engine is still loading'),
      run: (ctx) => ctx.toggleAngleSnap(),
      active: (ctx) => ctx.angleSnap(),
      badge: (ctx) => `زاوية ${ctx.angleStep()}°`,
    },
    {
      id: 'toolbar.play', label: 'Play', menu: null, section: '4', toolbar: true,
      icon: 'play', shortcut: 'Ctrl+P', group: 'run',
      enabled: (ctx) => (ctx.engineReady() ? true : 'The engine is still loading'),
      run: (ctx) => ctx.play(),
      active: (ctx) => ctx.playing(),
    },
    {
      id: 'toolbar.pause', label: 'Pause', menu: null, section: '4', toolbar: true,
      icon: 'pause', group: 'run',
      enabled: (ctx) => (ctx.playing() ? true : 'Play is not running'),
      run: (ctx) => ctx.pause(),
      active: (ctx) => ctx.paused(),
    },
    {
      id: 'toolbar.step', label: 'Step', menu: null, section: '4', toolbar: true,
      icon: 'step', group: 'run',
      enabled: (ctx) => (ctx.paused() ? true : 'Pause first: a step is one frame from a held state'),
      run: (ctx) => ctx.step(),
    },
    {
      id: 'toolbar.build', label: 'Build', menu: null, section: '4', toolbar: true,
      icon: 'build', group: 'run',
      enabled: off('The web build has no build pipeline: Build Settings stores the target, nothing compiles it yet'),
      run: () => {},
    },

    // ---- Help -------------------------------------------------------------
    {
      id: 'help.documentation', label: 'Documentation', menu: ['Help'], section: '13',
      icon: 'book', shortcut: 'F1', group: 'help',
      enabled: () => true,
      run: (ctx) => ctx.showDocumentation(),
    },
    {
      id: 'help.commands', label: 'Command Reference', menu: ['Help'], section: '3',
      icon: 'list', group: 'help',
      enabled: () => true,
      run: (ctx) => ctx.showCommandReference(),
    },
    {
      id: 'help.about', label: 'About Nawah', menu: ['Help'], section: '0',
      icon: 'info', group: 'help',
      enabled: () => true,
      run: (ctx) => ctx.showAbout(),
    },
  ];
}

// Section 13's table, in the order the document gives it. Kept as a list so the
// documentation panel can print the table the specification asked for and show
// what each row is bound to now, including a rebinding the person made.
export const SECTION_13 = [
  ['Ctrl+S', 'file.saveScene', 'General'],
  ['Ctrl+Shift+S', 'file.saveSceneAs', 'General'],
  ['Ctrl+Z / Ctrl+Y', 'edit.undo', 'General'],
  ['Q/W/E/R', 'tool.select', 'Scene'],
  ['F', 'toolbar.focusSelection', 'Scene'],
  ['Delete', 'edit.delete', 'Scene/Project'],
  ['Ctrl+D', 'edit.duplicate', 'Scene/Project'],
  ['Ctrl+P', 'toolbar.play', 'Editor'],
  ['Ctrl+Shift+F', 'edit.findProject', 'Project'],
  ['F1', 'help.documentation', 'General'],
];
