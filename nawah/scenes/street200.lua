-- People and traffic on the avenue.
--
-- Heights are the measured pavement top (0.155 m), not a guess: a body
-- placed at 0 stands inside the paving.
-- play.js hunts for a node named person-* and takes it over as the player,
-- so the crowd uses the other rigs and leaves the walker alone.
local PERSON = "scenes/player/person-a.glb"
local PERSON2 = "scenes/player/person-b.glb"
local PAVE = 0.16

-- Walking the right pavement, both ways, at walking speeds.
local walkers = {
  { 7.2, -46.0, 7.2, 18.0, 1.35, 1.00, 0.62, 0.20, 0.18 },
  { 8.1, 12.0, 8.1, -44.0, 1.15, 0.96, 0.22, 0.26, 0.44 },
  { 6.6, -20.0, 6.6, 34.0, 1.45, 1.04, 0.44, 0.36, 0.20, true },
  { 7.8, 40.0, 7.8, -12.0, 1.20, 0.92, 0.30, 0.34, 0.26 },
  { -7.2, -38.0, -7.2, 22.0, 1.30, 1.00, 0.58, 0.52, 0.30 },
  { -8.2, 26.0, -8.2, -30.0, 1.10, 0.94, 0.24, 0.30, 0.38 },
  { -6.6, -10.0, -6.6, 44.0, 1.40, 1.06, 0.70, 0.64, 0.28 },
  { -7.6, 48.0, -7.6, 6.0, 1.18, 0.90, 0.18, 0.20, 0.22, true },
}
for _, w in ipairs(walkers) do
  local who = people.spawn(w[10] and PERSON2 or PERSON, w[1], w[2], PAVE)
  people.stride(who, 0.654)
  people.scale(who, w[6])
  people.tint(who, w[7], w[8], w[9])
  people.route(who, { w[1], w[2], w[3], w[4] }, w[5])
end

-- Two standing at the kerb talking, and one waiting on his own.
local chatA = people.spawn(PERSON2, 7.0, 2.0, PAVE)
people.tint(chatA, 0.20, 0.42, 0.34)
people.do_(chatA, "talk", 900)
local chatB = people.spawn(PERSON, 7.7, 2.6, PAVE)
people.scale(chatB, 1.05)
people.tint(chatB, 0.46, 0.30, 0.18)
people.do_(chatB, "talk", 900)
local waiting = people.spawn(PERSON, -6.9, -2.0, PAVE)
people.tint(waiting, 0.30, 0.28, 0.36)
people.do_(waiting, "talk", 900)

-- Traffic, one lane each way, on the 11 m carriageway.
local car = people.car("scenes/player/Taxi.glb", -1.9, 74.0)
people.route(car, { -1.9, 74.0, -1.9, -66.0, -1.9, 74.0 }, 7.0)
local car2 = people.car("scenes/player/NormalCar1.glb", 1.9, -60.0)
people.route(car2, { 1.9, -60.0, 1.9, 80.0, 1.9, -60.0 }, 6.0)
local car3 = people.car("scenes/player/SUV.glb", 1.9, 8.0)
people.route(car3, { 1.9, 8.0, 1.9, 92.0, 1.9, 8.0 }, 5.2)

print("street200: " .. people.count() .. " actors")