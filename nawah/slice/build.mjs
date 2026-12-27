/* Generates scenes/open_world_vertical_slice.nawah from scenes/world_320.nawah.
 *
 * The slice is the same world with the gameplay layer on top: it must not become a
 * second copy of the map that drifts from the factory's output. So this script reads
 * the generated world, keeps every model line and every light/sky line exactly as the
 * factory wrote them, drops the world's own script line, and appends the slice block
 * (props, markers, actors' script).
 *
 *   node slice/build.mjs            # writes scenes/open_world_vertical_slice.nawah
 *   node slice/build.mjs --check    # exits 1 if the file on disk is stale
 *
 * Run it from nawah/ (the directory that holds scenes/).
 */
import fs from 'node:fs';
import path from 'node:path';

const ROOT = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..');
const WORLD = path.join(ROOT, 'scenes/world_320.nawah');
const OUT = path.join(ROOT, 'scenes/open_world_vertical_slice.nawah');

/* The world's own script spawns the player and the traffic for the factory street.
   The slice replaces it: same world, different actors. */
const WORLD_SCRIPT = /^\s*script\s+scenes\/world_320\.lua\s*$/;

/* Interaction points. These coordinates are the contract between this file and
   slice/game.mjs: the game layer owns the behaviour, the scene owns the visible marker.
   The avenue is x = 0 with the road between the kerbs at |x| < 5.5 and pavements from
   5.5 to 9.34, so every marker sits at |x| = 7 on a pavement, never in the road. */
export const POINTS = {
  spawn: { x: 0.0, z: 0.0 },      // the crossroads where the engine's player stands
  car: { x: 4.4, z: -7.0 },       // parked against the west kerb of the north approach
  giver: { x: -7.0, z: -8.0 },    // the north-west pavement corner
  target: { x: 7.0, z: 60.0 },    // up the avenue, east pavement
};

function sliceBlock() {
  const p = POINTS;
  return `
# ---- open world vertical slice -------------------------------------------------
# Appended by slice/build.mjs. Everything above this line is world_320 exactly as the
# factory generated it; everything below is the gameplay layer.
#
# Two markers a player can see from the street: a blade sign over the job giver on the
# west pavement and a street plate at the drop-off on the east pavement. They are the
# only added geometry - the slice is not a bigger map.
model scenes/packed/models/blade-sign.glb at ${p.giver.x} 3.1 ${p.giver.z} rot 0 scale 1.0
model scenes/packed/models/street-plate.glb at ${p.target.x} 2.4 ${p.target.z} rot 270 scale 1.0

# No lamps here: the world carries its own lamps-grid now, and a second set would just
# double up on the same corners.

# Blob quads under the parked car and the two street props. Actors use the same kind of
# quad: it is a visual representation of contact, not a shadow.
model scenes/packed/models/contact-shadow.glb at ${p.car.x} 0.02 ${p.car.z} rot 0 scale 1.6

script scenes/open_world_vertical_slice.lua
`;
}

const world = fs.readFileSync(WORLD, 'utf8');
const lines = world.split('\n');
const kept = [];
let droppedScript = false;
for (const line of lines) {
  if (WORLD_SCRIPT.test(line)) { droppedScript = true; continue; }
  kept.push(line);
}
if (!droppedScript) {
  console.error('build: world_320.nawah has no "script scenes/world_320.lua" line - refusing to guess');
  process.exit(2);
}

/* world_320 ends with a trailing newline after its script line; collapse the blank run
   that the drop leaves behind so the file stays readable. */
while (kept.length && kept[kept.length - 1].trim() === '') kept.pop();

const header = `# open_world_vertical_slice.nawah - GENERATED, do not edit by hand.
# Source: scenes/world_320.nawah + the slice block in slice/build.mjs.
# Regenerate with: node slice/build.mjs
`;
const out = header + kept.join('\n') + '\n' + sliceBlock();

if (process.argv.includes('--check')) {
  const have = fs.existsSync(OUT) ? fs.readFileSync(OUT, 'utf8') : '';
  if (have !== out) {
    console.error('build: ' + path.relative(ROOT, OUT) + ' is stale, run node slice/build.mjs');
    process.exit(1);
  }
  console.log('build: up to date (' + out.split('\n').length + ' lines)');
} else {
  fs.writeFileSync(OUT, out);
  console.log('build: wrote ' + path.relative(ROOT, OUT) + ' (' + out.split('\n').length + ' lines)');
}
