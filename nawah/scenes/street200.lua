-- People and traffic on the avenue.
--
-- Every actor is one of the user's own models: real/male, real/female and
-- real/man. No tinting - the models keep their own colours.
--
-- Height: people.spawn puts the actor's ORIGIN at the height you give it, and
-- these rigs have their origin at the middle of the body, so the height has to
-- be the ground plus half the body. Measured on the man at 1.85 m: 0.95 put his
-- feet on the road, i.e. origin = ground + halfHeight.
local MALE = "scenes/player/real/man.glb"   -- the only one of the three that is dressed
local FEMALE = "scenes/player/real/man.glb"
local MAN = "scenes/player/real/man.glb"
local MALE_S = 0.372      -- man.glb is 4.841 m in the file: 0.372 = 1.80 m
local FEMALE_S = 0.368    -- 1.78 m
local MAN_S = 0.382       -- 4.841 m x 0.382 = 1.85 m
local MALE_H = 1.80
local FEMALE_H = 1.79
local MAN_H = 1.85
local PAVE = 0.155        -- measured pavement top

-- The player, spawned FIRST: the actor pool is limited and actors spawned
-- after it may be created but never simulated.
-- The player. A people actor, not a scene node, because only people actors
-- animate: the wasm has no animation export, so a node can be slid but never
-- made to walk. Height is the road surface (0) plus half the body.
local PLAYER = people.spawn(MAN, 0.0, 6.0, 0.0 + MAN_H * 0.5)
people.scale(PLAYER, MAN_S)
-- people.do_ is what starts a clip. people.stride only sets the speed, so
-- without this the body slides along the route in bind pose. Clip name copied
-- from street-life.lua, which the engine plays on this same rig.
people.do_(PLAYER, "walk", 900)
-- Up the avenue, away from the camera, at a walking pace.
-- The engine calls onUpdate(dt) every frame, so the walk and the camera are
-- driven from Lua rather than frozen at load: player.drive moves the engine's
-- player, the visible actor is re-routed onto the player's position each frame
-- (which is what keeps his legs walking instead of sliding in bind pose), and
-- the camera sits three metres behind him.
-- The engine's player is driven from Lua; the visible man is pinned to the
-- walker from JS (play-patch v3 finds the man.glb node and sets its position
-- every frame), so there is no route and no second actor here.
-- One people.spawn stays: without it no man.glb node exists for the patch to
-- move. He is spawned beside the walker's start and carries the walk clip.
local WALK = 0.35
-- Reading an input member that does not exist throws inside onUpdate and kills
-- the whole frame callback, which silently stops the walk and the camera. This
-- reads a member only if it is a function and always returns a number.
local function inp(name)
  local f = input and input[name]
  if type(f) ~= "function" then return 0 end
  local ok, v = pcall(f)
  if ok and type(v) == "number" then return v end
  return 0
end
local n = 0
local sprinting = false
player.enable(1, 1, 1)

-- Clip names read out of man.glb itself: the eleven animations are
-- HumanArmature|Man_Clapping, |Man_Death, idle, |Man_Jump, |Man_Punch,
-- |Man_Run, |Man_RunningJump, |Man_Sitting, |Man_SwordSlash and walk.
-- Only walk and idle are bare - the rest need the "HumanArmature|" prefix,
-- so people.do_(h, "Man_Run", ...) silently falls back to the bind pose.
-- The touch controls never set the third NawahInputMove value (there is no
-- case for it in controls.js and no st.up assignment), so input.up() is a free
-- channel from JS to Lua: 1.0 fires the punch, 0.75 the jump. The named
-- functions stay for the patch to call directly.
local punching, jumping = false, false
function punch() people.do_(PLAYER, "HumanArmature|Man_Punch", 400) end
function jump()  people.do_(PLAYER, "HumanArmature|Man_Jump", 600) end

function onUpdate(dt)
  n = n + 1
  player.drive(inp("right") * WALK, inp("forward") * WALK)
  -- Only switch clip on a change of state: re-issuing do_ every frame restarts
  -- the clip each frame and the legs never get past the first pose.
  local wantSprint = inp("sprint") > 0.5
  if wantSprint ~= sprinting then
    sprinting = wantSprint
    if wantSprint then
      people.do_(PLAYER, "HumanArmature|Man_Run", 200)
    else
      people.do_(PLAYER, "walk", 300)
    end
  end
  local up = inp("up")
  local wantPunch = up > 0.9
  local wantJump = up > 0.5 and up <= 0.9
  if wantPunch and not punching then punching = true; punch() end
  if not wantPunch then punching = false end
  if wantJump and not jumping then jumping = true; jump() end
  if not wantJump then jumping = false end
  -- The camera is re-seated every fourth frame: moving it every frame makes the
  -- engine rebuild its ambient occlusion each frame, which is what dropped the
  -- scene from 370 fps standing to 22 fps walking.
  if n % 4 ~= 0 then return end
  local x, y, z = player.position()
  camera.set(x, y + 2.6, z - 5.0)
  camera.lookAt(x, y + 1.0, z + 3.0)
end



print("nawah people.count", people.count())

-- Walking the pavements, both ways, at walking speeds. The tenth value picks
-- the female rig so the pavement is not six copies of the same man.
local walkers = {
  { 7.2, -46.0, 7.2, 18.0, 1.35, 1.00 },
  { 8.1, 12.0, 8.1, -44.0, 1.15, 0.96, true },
  { 6.6, -20.0, 6.6, 34.0, 1.45, 1.04 },
}
for _, w in ipairs(walkers) do
  local female = w[7]
  local path = female and FEMALE or MALE
  local bodyScale = w[6] * (female and FEMALE_S or MALE_S)
  local bodyHeight = (female and FEMALE_H or MALE_H) * w[6]
  local who = people.spawn(path, w[1], w[2], PAVE + bodyHeight * 0.5)
  people.stride(who, 0.654)
  people.scale(who, bodyScale)
  people.route(who, { w[1], w[2], w[3], w[4] }, w[5])
end

-- Three strolling slowly at the kerb: a route, not a still pose, because
-- male/female carry walk clips and no plain idle.
local chatA = people.spawn(FEMALE, 7.0, 2.0, PAVE + FEMALE_H * 0.5)
people.scale(chatA, FEMALE_S)
people.route(chatA, { 7.0, 2.0, 7.0, 9.0, 7.0, 2.0 }, 0.9)
local chatB = people.spawn(MALE, 7.7, 2.6, PAVE + MALE_H * 1.05 * 0.5)
people.scale(chatB, 1.05 * MALE_S)
people.route(chatB, { 7.7, 2.6, 7.7, 9.6, 7.7, 2.6 }, 0.9)
local waiting = people.spawn(MALE, -6.9, -2.0, PAVE + MALE_H * 0.5)
people.scale(waiting, MALE_S)
people.route(waiting, { -6.9, -2.0, -6.9, 5.0, -6.9, -2.0 }, 0.8)


-- Traffic, one lane each way, on the 11 m carriageway.
-- The third moving car is the user's own Porsche, not the CarKit sedan.
local car3 = people.car("scenes/player/car-carrera.glb", 1.9, 8.0)
people.route(car3, { 1.9, 8.0, 1.9, 92.0, 1.9, 8.0 }, 5.2)

print("street200: " .. people.count() .. " actors")
