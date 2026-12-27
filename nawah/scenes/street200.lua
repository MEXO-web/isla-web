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

-- Walking the pavements, both ways, at walking speeds. The tenth value picks
-- the female rig so the pavement is not six copies of the same man.
local walkers = {
  { 7.2, -46.0, 7.2, 18.0, 1.35, 1.00 },
  { 8.1, 12.0, 8.1, -44.0, 1.15, 0.96, true },
  { 6.6, -20.0, 6.6, 34.0, 1.45, 1.04 },
  { 7.8, 40.0, 7.8, -12.0, 1.20, 0.92 },
  { -7.2, -38.0, -7.2, 22.0, 1.30, 1.00 },
  { -8.2, 26.0, -8.2, -30.0, 1.10, 0.94, true },
  { -6.6, -10.0, -6.6, 44.0, 1.40, 1.06 },
  { -7.6, 48.0, -7.6, 6.0, 1.18, 0.90 },
  { 6.9, -22.0, 6.9, 14.0, 1.28, 1.00 },
  { -7.0, 16.0, -7.0, -26.0, 1.22, 0.97, true },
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
local car = people.car("scenes/player/Nissan240Z-lite.glb", -1.9, 74.0)
people.route(car, { -1.9, 74.0, -1.9, -66.0, -1.9, 74.0 }, 7.0)
local car2 = people.car("scenes/player/PorscheCarrera-lite.glb", 1.9, -60.0)
people.route(car2, { 1.9, -60.0, 1.9, 80.0, 1.9, -60.0 }, 6.0)
local car3 = people.car("scenes/player/PorscheTurbo-lite.glb", 1.9, 8.0)
people.route(car3, { 1.9, 8.0, 1.9, 92.0, 1.9, 8.0 }, 5.2)

-- The player, in the middle of the street: the real man model, 1.85 m against
-- a 2.2 m doorway, feet on the asphalt.
local hero = people.spawn(MAN, 0.0, 0.0, MAN_H * 0.5 + 0.01)
people.scale(hero, MAN_S)
people.do_(hero, "idle", 900)

print("street200: " .. people.count() .. " actors")
