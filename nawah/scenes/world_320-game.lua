-- Actors and the player's start for a generated game.
--
-- ONE SCALE BASE. man.glb is 4.841 m in the file, so the factor that makes a
-- body 1.85 m tall is 1.85 / 4.841 = 0.3822.
--
-- The player is NOT routed. A routed player walks his own loop and the
-- mission can never be finished; he is bound to the engine's player at the
-- mission's spawn instead, and the game layer reads where he is.
local MAN = "scenes/player/real/man.glb"
local BODY_H = 1.85
local MAN_S = 0.3822
local PAVE = 0          -- road level; 0.155 is the kerb lip and floats a body
local SPAWN_X, SPAWN_Z = 0.00, -152.00

local hero = people.spawn(MAN, SPAWN_X, SPAWN_Z, PAVE + BODY_H * 0.5)
people.scale(hero, MAN_S)
people.do_(hero, "idle", 900)

-- Bind the engine's own player to the same spot, so the body the player
-- sees is the engine's player and not a second one standing next to it.
local ok_enable, err_enable = pcall(player.enable, SPAWN_X, PAVE, SPAWN_Z)
print("game: player.enable(" .. SPAWN_X .. "," .. SPAWN_Z .. ") -> " .. tostring(ok_enable) .. " " .. tostring(err_enable))
print("game: player.follow -> " .. tostring(pcall(player.follow, hero)))

-- The crowd walks the pavements near the mission, not the whole map, so the
-- street the player is looking at is the street the mission is on.
local walkers = {
  {   6.30, -128.00,   6.30,  -56.00, 1.35, 1.00 },
  {  -6.60, -140.00,  -6.60,  -68.00, 1.20, 0.97 },
  {  -7.00,  -92.00,  -7.00,  -22.00, 1.30, 1.03 },
}
for _, w in ipairs(walkers) do
  local s = w[6]
  local who = people.spawn(MAN, w[1], w[2], PAVE + BODY_H * s * 0.5)
  people.scale(who, MAN_S * s)
  people.stride(who, 0.654)
  people.do_(who, "walk", 900)
  people.route(who, { w[1], w[2], w[3], w[4] }, w[5])
end

-- Traffic, one lane each way, on the avenue the mission crosses.
local car1 = people.car("scenes/player/NormalCar1.glb", -1.9, 120)
people.route(car1, { -1.9, 120, -1.9, -150, -1.9, 120 }, 7)
local car2 = people.car("scenes/player/SportsCar.glb", 1.9, -140)
people.route(car2, { 1.9, -140, 1.9, 140, 1.9, -140 }, 6)

-- The mission, printed at load so a log shows what the world is for.
print("game: mission delivery-1 - giver at -7.4 -146.0, target at 7.4 24.0, reach 4.5 m"

print("game: " .. people.count() .. " actors on the street")
