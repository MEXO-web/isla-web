-- People and traffic on the avenue.
--
-- Every actor is one of the user's own models, not a stand-in: real/male,
-- real/female and real/man. Each is scaled from its own bounding box so the
-- body comes out 1.80 m tall - man.glb is 4.841 m in the file, male 1.82 m,
-- female 1.775 m. PAVE is the measured pavement top (0.155 m): a body placed
-- at 0 stands inside the paving.
local MALE = "scenes/player/real/male.glb"
local FEMALE = "scenes/player/real/female.glb"
local MAN = "scenes/player/real/man.glb"
local MALE_S = 0.99       -- 1.82 m x 0.99 = 1.80 m
local FEMALE_S = 1.01     -- 1.775 m x 1.01 = 1.79 m
local MAN_S = 0.382       -- 4.841 m x 0.382 = 1.85 m
local PAVE = 0.16

-- Walking the pavements, both ways, at walking speeds. The tenth value picks
-- the female rig so the pavement is not six copies of the same man.
local walkers = {
  { 7.2, -46.0, 7.2, 18.0, 1.35, 1.00, 0.62, 0.20, 0.18 },
  { 8.1, 12.0, 8.1, -44.0, 1.15, 0.96, 0.22, 0.26, 0.44, true },
  { 6.6, -20.0, 6.6, 34.0, 1.45, 1.04, 0.44, 0.36, 0.20 },
  { 7.8, 40.0, 7.8, -12.0, 1.20, 0.92, 0.30, 0.34, 0.26 },
  { -7.2, -38.0, -7.2, 22.0, 1.30, 1.00, 0.58, 0.52, 0.30 },
  { -8.2, 26.0, -8.2, -30.0, 1.10, 0.94, 0.24, 0.30, 0.38, true },
  { -6.6, -10.0, -6.6, 44.0, 1.40, 1.06, 0.70, 0.64, 0.28 },
  { -7.6, 48.0, -7.6, 6.0, 1.18, 0.90, 0.18, 0.20, 0.22 },
  { 6.9, -22.0, 6.9, 14.0, 1.28, 1.00, 0.52, 0.18, 0.16 },
  { -7.0, 16.0, -7.0, -26.0, 1.22, 0.97, 0.16, 0.34, 0.52, true },
}
for _, w in ipairs(walkers) do
  local who = people.spawn(w[10] and FEMALE or MALE, w[1], w[2], PAVE)
  people.stride(who, 0.654)
  if w[10] then people.scale(who, w[6] * FEMALE_S) else people.scale(who, w[6] * MALE_S) end
  people.tint(who, w[7], w[8], w[9])
  people.route(who, { w[1], w[2], w[3], w[4] }, w[5])
end

-- Two standing at the kerb talking, and one waiting on his own.
local chatA = people.spawn(FEMALE, 7.0, 2.0, PAVE)
people.scale(chatA, FEMALE_S)
people.tint(chatA, 0.20, 0.42, 0.34)
people.route(chatA, { 7.0, 2.0, 7.0, 9.0, 7.0, 2.0 }, 0.9)
local chatB = people.spawn(MALE, 7.7, 2.6, PAVE)
people.scale(chatB, 1.05 * MALE_S)
people.tint(chatB, 0.46, 0.30, 0.18)
people.route(chatB, { 7.7, 2.6, 7.7, 9.6, 7.7, 2.6 }, 0.9)
local waiting = people.spawn(MALE, -6.9, -2.0, PAVE)
people.scale(waiting, MALE_S)
people.tint(waiting, 0.30, 0.28, 0.36)
people.route(waiting, { -6.9, -2.0, -6.9, 5.0, -6.9, -2.0 }, 0.8)

-- Traffic, one lane each way, on the 11 m carriageway.
local car = people.car("scenes/player/Nissan240Z-lite.glb", -1.9, 74.0)
people.route(car, { -1.9, 74.0, -1.9, -66.0, -1.9, 74.0 }, 7.0)
local car2 = people.car("scenes/player/PorscheCarrera-lite.glb", 1.9, -60.0)
people.route(car2, { 1.9, -60.0, 1.9, 80.0, 1.9, -60.0 }, 6.0)
local car3 = people.car("scenes/player/PorscheTurbo-lite.glb", 1.9, 8.0)
people.route(car3, { 1.9, 8.0, 1.9, 92.0, 1.9, 8.0 }, 5.2)

-- The player, in the middle of the street: the real man model, 1.85 m against
-- a 2.2 m doorway. Spawned by the script so it stands in an idle animation
-- instead of the file's bind pose.
local hero = people.spawn(MAN, 0.0, 0.0, 0.95)
people.scale(hero, MAN_S)
people.do_(hero, "idle", 900)

print("street200: " .. people.count() .. " actors")
