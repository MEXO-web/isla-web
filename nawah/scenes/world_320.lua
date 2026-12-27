-- Actors for the factory street. Generated from world_manifest.json.
-- people.spawn(model, x, z, height): height is the ground plus half the body.
-- PAVE is 0.0: the walkable surface is at road level. 0.155 is the kerb
-- lip, and using it floats every pedestrian above the pavement.
local PAVE = 0.0
local MAN = "scenes/player/real/man.glb"
local B = "scenes/player/person-b.glb"
local C = "scenes/player/person-c.glb"

-- The player is a people actor, not a scene node: only people actors animate.
local player = people.spawn(MAN, 0.0, -140.0, PAVE + 1.85 * 0.5)
people.scale(player, 0.382)
people.do_(player, "walk", 900)
-- without a stride the legs stay under the body and read as skating
people.stride(player, 0.654)
people.route(player, { 0.0, -140.0, 0.0, 60.0, 0.0, -140.0 }, 1.4)

-- Pavement walkers on both sides of the avenue at x = 0.
-- The pavement runs from the kerb at 5.5 to the facade at 9.34. Routes
-- stay in the inner band 6.3 / 6.7 / 7.0 so nobody reads as standing
-- inside a shop window.
local walkers = {
  {  6.3, -120.0,  6.3,  40.0, 1.35, 1.00 },
  {  6.7,   10.0,  6.7, -110.0, 1.15, 0.96 },
  { -6.3,  -60.0, -6.3,  70.0, 1.45, 1.04 },
  { -7.0,   30.0, -7.0, -100.0, 1.25, 0.98 },
}
for i, w in ipairs(walkers) do
  local path = (i % 2 == 0) and B or C
  local who = people.spawn(path, w[1], w[2], PAVE + 1.80 * w[6] * 0.5)
  people.scale(who, w[6])
  people.stride(who, 0.654)
  people.do_(who, "walk", 900)
  people.route(who, { w[1], w[2], w[3], w[4] }, w[5])
end

-- Traffic on the avenue, one lane each way.
local car1 = people.car("scenes/player/sedan.glb", -1.9, 120.0)
people.route(car1, { -1.9, 120.0, -1.9, -150.0, -1.9, 120.0 }, 7.0)
local car2 = people.car("scenes/player/taxi.glb", 1.9, -140.0)
people.route(car2, { 1.9, -140.0, 1.9, 140.0, 1.9, -140.0 }, 6.0)
local car3 = people.car("scenes/player/car-carrera.glb", 1.9, 20.0)
people.route(car3, { 1.9, 20.0, 1.9, 150.0, 1.9, 20.0 }, 5.2)

print("factory street: " .. people.count() .. " actors, grid span " .. tostring(320))
