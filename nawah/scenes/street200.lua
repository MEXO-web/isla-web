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
-- The spawn height puts the body too high: on a close-up frame the walkers'
-- feet sat about 0.45 m above the pavement. Dropped by that much.
local FOOT_DROP = 0.45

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
-- Metres per second, not metres per frame: the engine multiplies the drive
-- argument by dt. Measured: 0.35 moved the walker 0.058 m in a 0.166 s frame
-- = 0.35 m/s exactly, so 0.35 was a 4x-slow walk. 1.4 m/s is a real pace.
local WALK = 1.4
local RUN = 5.0
player.enable(1, 1, 1)

-- Punch: input.up() is the only free JS->Lua channel (1.0 = punch, 0.75 = jump).
-- Reading a member that is not there would kill onUpdate silently, so the
-- function and its return value are type-checked before anything is called.
local punching = false
local function readUp()
  if type(input.up) ~= "function" then return 0 end
  local v = input.up()
  if type(v) ~= "number" then return 0 end
  return v
end

function onUpdate(dt)
  local speed = WALK
  if type(input.sprint) == "function" then
    local sp = input.sprint()
    if type(sp) == "number" and sp > 0.5 then speed = RUN end
  end
  player.drive(input.right() * speed, input.forward() * speed)
  local up = readUp()
  if up > 0.95 then
    if not punching then
      punching = true
      people.do_(PLAYER, "HumanArmature|Man_Punch", 400)
    end
  elseif punching then
    punching = false
    people.do_(PLAYER, "walk", 900)
  end
  -- The camera is owned by the patch now: player.position() returns the camera
  -- itself, so computing the camera from it fed back on itself every frame.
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
  local who = people.spawn(path, w[1], w[2], PAVE + bodyHeight * 0.5 - FOOT_DROP)
  people.stride(who, 0.654)
  people.scale(who, bodyScale)
  people.route(who, { w[1], w[2], w[3], w[4] }, w[5])
  -- A route moves the body; the clip is what moves the legs. Without this the
  -- walkers slide along the pavement in bind pose, standing still from the waist.
  people.do_(who, "walk", 900)
end

-- Three strolling slowly at the kerb: a route, not a still pose, because
-- male/female carry walk clips and no plain idle.
local chatA = people.spawn(FEMALE, 7.0, 2.0, PAVE + FEMALE_H * 0.5 - FOOT_DROP)
people.scale(chatA, FEMALE_S)
people.route(chatA, { 7.0, 2.0, 7.0, 9.0, 7.0, 2.0 }, 0.9)
people.do_(chatA, "walk", 900)
local chatB = people.spawn(MALE, 7.7, 2.6, PAVE + MALE_H * 1.05 * 0.5 - FOOT_DROP)
people.scale(chatB, 1.05 * MALE_S)
people.route(chatB, { 7.7, 2.6, 7.7, 9.6, 7.7, 2.6 }, 0.9)
people.do_(chatB, "walk", 900)
local waiting = people.spawn(MALE, -6.9, -2.0, PAVE + MALE_H * 0.5 - FOOT_DROP)
people.scale(waiting, MALE_S)
people.route(waiting, { -6.9, -2.0, -6.9, 5.0, -6.9, -2.0 }, 0.8)
people.do_(waiting, "walk", 900)

-- Two crossing the road: the avenue needs people on the asphalt, not only on
-- the pavement. The road surface is 0, so no PAVE here.
local crossers = {
  { 7.4, -12.0, -7.4, -12.0, 1.20, 1.00 },
  { -7.2, 4.0, 7.2, 6.5, 1.30, 0.97, true },
}
for _, c in ipairs(crossers) do
  local female = c[7]
  local path = female and FEMALE or MALE
  local bodyScale = c[6] * (female and FEMALE_S or MALE_S)
  local bodyHeight = (female and FEMALE_H or MALE_H) * c[6]
  local who = people.spawn(path, c[1], c[2], 0.0 + bodyHeight * 0.5 - FOOT_DROP)
  people.stride(who, 0.654)
  people.scale(who, bodyScale)
  people.route(who, { c[1], c[2], c[3], c[4] }, c[5])
  people.do_(who, "walk", 900)
end


-- Traffic, one lane each way, on the 11 m carriageway.
-- The third moving car is the user's own Porsche, not the CarKit sedan.
local car3 = people.car("scenes/player/car-carrera.glb", 1.9, 8.0)
people.route(car3, { 1.9, 8.0, 1.9, 92.0, 1.9, 8.0 }, 5.2)

print("street200: " .. people.count() .. " actors")
