-- open_world_vertical_slice.lua - the actors and the props' animation for the slice.
--
-- The scene script runs once, at load. There is no per-frame lua callback anywhere in
-- the engine's scene API (camera, collide, input, model, people, place, player, scene,
-- time and nothing else), so this file only puts things in the world. Everything that
-- happens per frame - walking, driving, the mission, the HUD - lives in
-- slice/game.mjs, which is the only place that can see a frame.
--
-- ONE SCALE BASE, same as world_320.lua: man.glb is 4.841 m in the file, so 1.85 / 4.841
-- makes a 1.85 m body. The engine's own loader also normalises this rig ("scaled to a
-- 1.75 m person"), so the player is spawned with people.scale only to keep him level
-- with the crowd.

local MAN = "scenes/player/real/man.glb"
local MAN_S = 0.3822
local BODY_H = 1.85
local PAVE = 0.15          -- the pavement top in world_320; the road itself is at 0.0
local AVENUE = 0.0

-- people.spawn puts the actor's origin at the height given, and this rig's origin is the
-- middle of the body, so the height is the surface plus half the body.
local function ground(h, surface) return (surface or PAVE) + h * 0.5 end

-- The player. Not routed: the game layer moves him. He is the only /man.glb/ node in the
-- scene on purpose - play.js and the patch both find the player by that name, and two
-- of them would be two players.
-- NOT named "player": the engine gives every scene a global table called player
-- (player.enable / follow / drive / position), and a local of the same name hides it.
local hero = people.spawn(MAN, 0.0, 0.0, ground(BODY_H, 0.0))
people.scale(hero, MAN_S)
people.do_(hero, "idle", 900)

-- Put the ENGINE's own player where the slice starts. Without this the engine walker sits
-- at the origin, the patch never locks a start point, and the visible man ends up at
-- (0,0,0) - the middle of the map - instead of at the spawn. player.enable takes the two
-- numbers the walker starts on; player.follow binds this rig to it, so the body the
-- player sees is the engine's player and not a second one.
local ok_enable, err_enable = pcall(player.enable, 0.0, 0.0, 0.0)
print("slice: player.enable(0,0,0) -> " .. tostring(ok_enable) .. " " .. tostring(err_enable))
local px, py, pz, grounded = player.position()
print(string.format("slice: engine player at %.2f %.2f %.2f grounded=%s", px, py, pz, tostring(grounded)))
print("slice: player.follow -> " .. tostring(pcall(player.follow, hero)))
print("slice: player spawned at 0.0 0.0, handle " .. tostring(hero))

-- The parked car the player can take. people.car is the engine's vehicle object, and it
-- is spawned FIRST among the cars so it is the first car node in the scene: both
-- play.js and the patch take the first node whose name matches their car pattern, and
-- the one they must find is this one, not a piece of traffic.
local car = people.car("scenes/player/car-240z.glb", 4.4, -7.0)
print("slice: player car spawned at 4.4 -7.0, handle " .. tostring(car))

-- Two neighbours on the pavements. No model here is named person-*: play.js hunts for
-- /person/ and takes the last match over as its own player, so the crowd is a copy of
-- the same rig under a name that nobody claims (crowd-b.glb / crowd-c.glb, byte-identical
-- to person-b/person-c). The only rig named man.glb is the player's.
local walkers = {
  { "scenes/player/crowd-b.glb", 6.6, -40.0, 6.6, 40.0, 1.35, 1.00 },
  { "scenes/player/crowd-c.glb", -6.6, -30.0, -6.6, 30.0, 1.20, 0.97 },
  { "scenes/player/crowd-b.glb", -7.0, 12.0, -7.0, 70.0, 1.30, 1.03 },
}
for _, w in ipairs(walkers) do
  local who = people.spawn(w[1], w[2], w[3], ground(BODY_H * w[7]))
  people.scale(who, MAN_S * w[7])
  people.stride(who, 0.654)
  people.do_(who, "walk", 900)
  people.route(who, { w[2], w[3], w[4], w[5] }, w[6])
end

-- Traffic, one lane each way, so the avenue is alive while the player walks it and so
-- there is a car to dodge. NormalCar1 and SportsCar are the two models people.car is
-- built for; they do not match either car pattern, which keeps them out of the way of
-- the player's car.
local t1 = people.car("scenes/player/NormalCar1.glb", -1.9, 120.0)
people.route(t1, { -1.9, 120.0, -1.9, -150.0, -1.9, 120.0 }, 7.0)
local t2 = people.car("scenes/player/SportsCar.glb", 1.9, -150.0)
people.route(t2, { 1.9, -150.0, 1.9, 140.0, 1.9, -150.0 }, 6.0)

print("slice: " .. people.count() .. " actors, " .. 4 .. " markers, avenue at x = " .. AVENUE)
