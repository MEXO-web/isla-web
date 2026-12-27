-- People and traffic on the avenue.
--
-- Every actor is one of the user's own models: real/male, real/female and
-- real/man. people.tint gives each actor a different shirt colour, which is
-- the only thing that separates six copies of the same rig.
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
local PAVE = 0.0          -- the pavement's walkable surface sits at road level;
                          -- 0.155 (the kerb height) made every walker float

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
-- A different shirt for each actor, so the pavement is not six copies of one
-- man. Guarded: if the build has no people.tint, nothing here runs.
local function tint(who, r, g, b)
  if type(people.tint) ~= "function" then return end
  people.tint(who, r, g, b)
end
tint(PLAYER, 0.30, 0.34, 0.44)

-- Up the avenue, away from the camera, at a walking pace.
-- The engine calls onUpdate(dt) every frame. The walker itself is left alone:
-- the visible player and the camera are driven from play-patch.mjs.
-- The engine's player is driven from Lua; the visible man is pinned to the
-- walker from JS (play-patch v3 finds the man.glb node and sets its position
-- every frame), so there is no route and no second actor here.
-- One people.spawn stays: without it no man.glb node exists for the patch to
-- move. He is spawned beside the walker's start and carries the walk clip.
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

-- Stride probe. people.stride(handle, metres) sets how far the legs travel per
-- cycle, so it is the knob for foot slide. The player has no stride set at all,
-- which is why his feet skate. This walks him through the three values the
-- brain asked for, eight seconds each, and prints which one is live so a frame
-- can be matched to a number.
local strides = { 0.654, 1.0, 1.4 }
local strideIndex = 0
local strideClock = 0
people.stride(PLAYER, strides[1])
print("street200 stride " .. strides[1])

function onUpdate(dt)
  -- The engine's walker is not moved from here any more: play-patch owns the
  -- player and the camera, and driving both fought it. It stays put.
  player.drive(0, 0)
  strideClock = strideClock + dt
  if strideClock >= 8.0 then
    strideClock = 0
    strideIndex = strideIndex % 3 + 1
    people.stride(PLAYER, strides[strideIndex])
    print("street200 stride " .. strides[strideIndex])
  end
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
end



print("nawah people.count", people.count())

-- Walking the pavements, both ways, at walking speeds. The tenth value picks
-- the female rig so the pavement is not six copies of the same man.
local walkers = {
  { 7.2, -46.0, 7.2, 18.0, 1.35, 0.90 },
  { 8.1, 12.0, 8.1, -44.0, 1.15, 1.10, true },
  { 6.6, -20.0, 6.6, 34.0, 1.62, 1.00 },
}
-- Shirt colours, from the engine's own street-life.lua: red, blue, tan. The
-- earlier blue-grey set was so close to the rig's own colour that six men read
-- as one model repeated.
local shirts = { {0.62,0.20,0.18}, {0.22,0.26,0.44}, {0.44,0.36,0.20} }
for i, w in ipairs(walkers) do
  local female = w[7]
  local path = female and FEMALE or MALE
  local bodyScale = w[6] * (female and FEMALE_S or MALE_S)
  local bodyHeight = (female and FEMALE_H or MALE_H) * w[6]
  local who = people.spawn(path, w[1], w[2], PAVE + bodyHeight * 0.5)
  people.stride(who, 0.654)
  people.scale(who, bodyScale)
  people.route(who, { w[1], w[2], w[3], w[4] }, w[5])
  -- A route moves the body; the clip is what moves the legs. Without this the
  -- walkers slide along the pavement in bind pose, standing still from the waist.
  people.do_(who, "walk", 900)
  local s = shirts[i]
  tint(who, s[1], s[2], s[3])
end

-- Three strolling slowly at the kerb: a route, not a still pose, because
-- male/female carry walk clips and no plain idle.
local chatA = people.spawn(FEMALE, 6.3, 2.0, PAVE + FEMALE_H * 0.5)
people.scale(chatA, FEMALE_S)
people.route(chatA, { 6.3, 2.0, 6.3, 9.0, 6.3, 2.0 }, 0.9)
people.do_(chatA, "walk", 900)
tint(chatA, 0.30, 0.34, 0.26)
local chatB = people.spawn(MALE, 6.8, 2.6, PAVE + MALE_H * 1.05 * 0.5)
people.scale(chatB, 1.05 * MALE_S)
people.route(chatB, { 6.8, 2.6, 6.8, 9.6, 6.8, 2.6 }, 0.9)
people.do_(chatB, "walk", 900)
tint(chatB, 0.58, 0.52, 0.30)
local waiting = people.spawn(MALE, -6.9, -2.0, PAVE + MALE_H * 0.5)
people.scale(waiting, MALE_S)
people.route(waiting, { -6.9, -2.0, -6.9, 5.0, -6.9, -2.0 }, 0.8)
people.do_(waiting, "idle", 900)
tint(waiting, 0.35, 0.30, 0.42)   -- he is waiting, not walking: a different clip



-- Traffic, one lane each way, on the 11 m carriageway.
-- The third moving car is the user's own Porsche, not the CarKit sedan.
local car3 = people.car("scenes/player/car-carrera.glb", 1.9, 8.0)
people.route(car3, { 1.9, 8.0, 1.9, 92.0, 1.9, 8.0 }, 5.2)

print("street200: " .. people.count() .. " actors")
