# open world vertical slice

The first playable thing on this engine: `scenes/open_world_vertical_slice.nawah`, the
same world as `world_320.nawah` with a game on top of it. Not a bigger map, not more
buildings - a reason to walk somewhere and something to do when you get there.

Open it with:

    ?scene=scenes/open_world_vertical_slice.nawah&play=1

Controls: **WASD** walk, **Shift** run, **E** interact, **F** enter/leave the car,
**R** restart. On a phone the page's own touch pad walks and drives; the four buttons on
the right edge are the slice's.

## Files

| file | what it is |
| --- | --- |
| `slice/build.mjs` | generates the scene from `scenes/world_320.nawah`; `--check` fails if the committed scene is stale |
| `slice/game.mjs` | the gameplay layer: mission, interaction points, HUD, save, console API |
| `scenes/open_world_vertical_slice.nawah` | GENERATED - do not edit by hand |
| `scenes/open_world_vertical_slice.lua` | the actors and props |

Regenerate after the world factory runs:

    cd nawah && node slice/build.mjs

## The ordering bug worth remembering

`play.js` defines `NawahEnterVehicle` and `NawahExitVehicle`, but it only installs itself
once `window.__nawahSawGeometry` is set, and it picks the car node **once**, at install
time. The engine prints

    nawah: '<scene>' ready in 8077 ms, 74 model(s)

**before** the scene's script runs. So anything that treats that line as "the scene is
up" installs play.js while the scene's actors - including the car - are not in the node
list yet. play.js then picks no car, and both entry points return 0 forever, while
`NawahVehicleDrive` still moves the car because the patch defines it unconditionally.

The slice waits for the scene script's own line (`slice: player car spawned ...`) before
it states the fact that geometry has been drawn. Any other scene that spawns actors and
expects `NawahEnterVehicle` to work has the same problem and needs the same wait.

## Zero draws is not a black frame

The second half of the same bug, and it cost an hour of looking at the wrong thing. When
play.js does not install, `_NawahPlayStart` is never called and the engine's render loop
never starts. The editor's own status bar then reads

    fps 0   tris 0   draws low x1.50 ...

and the 3D frame is black. That is not a camera inside a building, not a texture cap and
not a screenshot landing mid-frame: zero draws means no frame was ever drawn. Read the
draw count before reading the pixels.

Related, for anyone testing this page: **do not pass editor=0**. The editor is what boots
the engine - without it the canvas stays 300x150 and the log is empty. Play mode only
hides the editor with CSS; it does not replace it.

## A surface that is not a surface

The world's ground and road models draw nothing. `ground-base.glb` and `road-grid.glb`
wind their triangles downwards while their stored vertex normals point up, so back-face
culling throws both away; `pavement-grid.glb` winds upwards and is the only one of the
three that has ever drawn a pixel. What is left where the floor should be is the sky's
ground fill, which reads as a pale plane under the player.

The test that finds this in one line, and the one to reach for first on any "the ground
looks wrong" report: set `sky.ground 1.0 0.0 0.0` in a copy of the scene. If the suspect
surface turns pink, you are not looking at geometry at all - you are looking through it.
Second test: drop a known-good tile into the same scene (`model scenes/city/road-20.glb
at 0 0.05 0`); if dark asphalt appears, the engine and the lighting are fine and the
packed model is the defect.

Density was never the problem: a flat 320 m plane needs very few triangles and a tiling
texture does the rest. Do not rebuild the road denser on the strength of its triangle
count.

## The correction, and the wiring gap

The world owner fixed it in `road3-b64.mjs` and `ground3-b64.mjs` (same registered paths,
winding flipped). Those files ship, but `console-hook.js` still imports the v2 pair, so
nothing loaded the corrected bytes and the floor stayed missing. `slice/ground-fix.mjs`
imports the v3 pair so the game layer can be played and tested today; when the hook starts
importing them, delete that file and its one line in `audio.mjs` - the imports here then
become duplicates.

Measured before and after, same scene, same camera, default quality, sample point under
the player's feet:

    v2 models (winding down, culled)   176 181 186   the sky's ground fill
    v3 models (winding up)              41  43  45   asphalt

## The metallicFactor dead end (kept, because it looked right)



`scenes/packed/models/road-grid.glb`, `pavement-grid.glb` and `ground-base.glb` all
declare `metallicFactor: 1.0` in their glTF materials. A fully metallic surface has no
diffuse term: it reflects the sky and reads near-white under this scene's sun. The
texture is not the problem - the road's embedded JPEG has a mean of RGB 61,61,58, real
asphalt. `scenes/city/road-20.glb`, which street200 uses and which renders as a dark
road, declares `metallicFactor: 0.0`. That one field is the difference.

## Console API

`window.__nawahSlice` drives the real systems, so the same calls a test makes are the
calls a player makes:

    __nawahSlice.state()            player, car, mission, nearest point, HUD text
    __nawahSlice.interact()         the E key
    __nawahSlice.enterCar()         1 when the car is entered
    __nawahSlice.drive(s,t,b,h)     steer, throttle, brake, handbrake
    __nawahSlice.exitCar()          1 when the player is out
    __nawahSlice.walk(fwd,right,sprint)
    __nawahSlice.save() / restore() / restart()
    __nawahSlice.info()             which motion and camera source is in use, and errors

`__nawahSlice.info().motionSource` is `patch` when play-patch.mjs owns the player, `self`
when the layer moves him itself. Nothing is faked: if the layer cannot move the player it
says so instead of reporting a position the renderer is not drawing.

## Status against the acceptance table

| row | state |
| --- | --- |
| load the world | engine state yes and the frame draws, but the world's floor does not exist (winding, above) - not passed |
| player visible | passes on pixels: the man stands at the crossroads with the camera behind him |
| movement | input path works, frame rate too low to measure a walk |
| enter car = 1 | **passes** |
| driving | partial: the car starts where the player entered (the patch brings it to him) rather than where it was parked |
| exit = 1 | **passes** |
| mission start / complete | written, unmeasured - needs a way to set the player's position |
| scene restart | written, unmeasured |
| mobile control | **passes**: a real touch at the E button on an 844x390 phone viewport started the mission |

Contact-shadow quads under actors are a visual representation of contact. The wasm's
shadow pass cannot see actors and cannot be rebuilt in this phase, so they are not
shadows and nothing here calls them shadows.
