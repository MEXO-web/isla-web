-- Actors and the player's start for a generated game.
--
-- ONE SCALE BASE. man.glb is 4.841 m in the file, so the factor that makes a
-- body 1.85 m tall is 1.85 / 4.841 = 0.3822.
--
-- The player is NOT routed. A routed player walks his own loop and the
-- mission can never be finished; he is bound to the engine's player at the
-- mission's spawn instead, and the game layer reads where he is.
local MAN = "scenes/player/real/man.glb"
local CROWD_B = "scenes/player/crowd-b.glb"
local CROWD_C = "scenes/player/crowd-c.glb"
local BODY_H = 1.85
local MAN_S = 0.3822
local PAVE = 0          -- road level; 0.155 is the kerb lip and floats a body
local SPAWN_X, SPAWN_Z = 0.00, -152.00
local EXTENT = 320        -- the world's own extent, metres
local PAVE_MID = 7.42      -- the pavement mid-line the layout uses

local hero = people.spawn(MAN, SPAWN_X, SPAWN_Z, PAVE + BODY_H * 0.5)
people.scale(hero, MAN_S)
people.do_(hero, "idle", 900)

-- Bind the engine's own player to the same spot, so the body the player
-- sees is the engine's player and not a second one standing next to it.
local ok_enable, err_enable = pcall(player.enable, SPAWN_X, PAVE, SPAWN_Z)
print("game: player.enable(" .. SPAWN_X .. "," .. SPAWN_Z .. ") -> " .. tostring(ok_enable) .. " " .. tostring(err_enable))
print("game: player.follow -> " .. tostring(pcall(player.follow, hero)))

-- The crowd: one walker per 60 m of street, both pavements, spread across
-- the whole extent and alternating direction. Every number below came out of
-- EXTENT and PAVE_MID, not out of this file's author.
--
-- None of them is man.glb: play.js takes the LAST /man/ match as the player,
-- so a second man.glb would quietly become the body the player controls.
local walkers = {
  { CROWD_B,    7.42, -140.00, -100.00, 1.15, 0.96 },  -- east, north
  { CROWD_C,    7.07,  -70.00, -110.00, 1.30, 1.00 },  -- east, south
  { CROWD_B,    6.72,    0.00,   40.00, 1.45, 1.04 },  -- east, north
  { CROWD_C,    7.42,   70.00,   30.00, 1.15, 0.96 },  -- east, south
  { CROWD_B,    7.07,  140.00,  150.00, 1.30, 1.00 },  -- east, north
  { CROWD_B,   -7.42, -140.00, -100.00, 1.15, 0.96 },  -- west, north
  { CROWD_C,   -7.07,  -70.00, -110.00, 1.30, 1.00 },  -- west, south
  { CROWD_B,   -6.72,    0.00,   40.00, 1.45, 1.04 },  -- west, north
  { CROWD_C,   -7.42,   70.00,   30.00, 1.15, 0.96 },  -- west, south
  { CROWD_B,   -7.07,  140.00,  150.00, 1.30, 1.00 },  -- west, north
}
for _, w in ipairs(walkers) do
  local model, x1, z1, z2, speed, s = w[1], w[2], w[3], w[4], w[5], w[6]
  local who = people.spawn(model, x1, z1, PAVE + BODY_H * s * 0.5)
  people.scale(who, MAN_S * s)
  people.stride(who, 0.654)
  people.do_(who, "walk", 900)
  people.route(who, { x1, z1, x1, z2 }, speed)
end

-- Traffic, one lane each way, on the avenue the mission crosses.
local car1 = people.car("scenes/player/NormalCar1.glb", -1.9, 120)
people.route(car1, { -1.9, 120, -1.9, -150, -1.9, 120 }, 7)
local car2 = people.car("scenes/player/SportsCar.glb", 1.9, -140)
people.route(car2, { 1.9, -140, 1.9, 140, 1.9, -140 }, 6)

-- The mission, printed at load so a log shows what the world is for.
print(string.format("game: mission delivery-1 - giver at %.1f %.1f, target at %.1f %.1f, reach %.1f m", -7.4, -146.0, 7.4, 24.0, 4.5))
print("game: " .. people.count() .. " actors on the street, " .. #walkers .. " of them walking")
