-- Actors for the factory street. Generated from world_manifest.json.
--
-- ONE SCALE BASE. man.glb is 4.841 m in the file, so the factor that makes a
-- body 1.85 m tall is 1.85 / 4.841 = 0.3822. The player uses it directly and
-- every walker uses it times its own size multiplier, so the crowd is always on
-- the player's scale. The previous file scaled the player by 0.382 and the
-- walkers by ~1.0 around a different model, which is why one came out a
-- quarter of the other.
local MAN = "scenes/player/real/man.glb"
local MAN_NATIVE = 4.841
local BODY_H = 1.85
local MAN_S = 0.3822
local PAVE = 0.0

-- people.spawn puts the actor's origin at the height given, and this rig's
-- origin is the middle of the body, so the height is the ground plus half.
local player = people.spawn(MAN, 0.0, -140.0, PAVE + BODY_H * 0.5)
people.scale(player, MAN_S)
people.do_(player, "walk", 900)
people.stride(player, 0.654)
people.route(player, { 0.0, -140.0, 0.0, 60.0, 0.0, -140.0 }, 1.4)

-- Pavement walkers, both sides of the avenue at x = 0. The pavement runs from
-- the kerb at 5.5 to the facade at 9.34, so the routes stay in the inner band
-- 6.3 / 6.7 / 7.0 and nobody stands inside a shop window.
-- Last number is the size multiplier: 1.85 m x 0.96 .. 1.04.
local walkers = {
  {  6.3, -120.0,  6.3,  40.0, 1.35, 1.00 },
  {  6.7,   10.0,  6.7, -110.0, 1.15, 0.96 },
  { -6.3,  -60.0, -6.3,  70.0, 1.45, 1.04 },
  { -7.0,   30.0, -7.0, -100.0, 1.25, 0.98 },
}
for i, w in ipairs(walkers) do
  local s = w[6]
  local who = people.spawn(MAN, w[1], w[2], PAVE + BODY_H * s * 0.5)
  people.scale(who, MAN_S * s)
  people.stride(who, 0.654)
  people.do_(who, "walk", 900)
  people.route(who, { w[1], w[2], w[3], w[4] }, w[5])
end

-- Traffic, one lane each way. Only the models people.car is built for: they
-- are Z-up in the mesh with a -90 degree X node rotation. taxi.glb and
-- sedan.glb are already Y-up, and people.car's own rotation lays them down.
local car1 = people.car("scenes/player/NormalCar1.glb", -1.9, 120.0)
people.route(car1, { -1.9, 120.0, -1.9, -150.0, -1.9, 120.0 }, 7.0)
local car2 = people.car("scenes/player/SportsCar.glb", 1.9, -140.0)
people.route(car2, { 1.9, -140.0, 1.9, 140.0, 1.9, -140.0 }, 6.0)

print("factory street: " .. people.count() .. " actors")
