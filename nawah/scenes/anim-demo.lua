-- Three actors, three clips, on a bare plane.
--
-- people.spawn(model, x, z, height) - height is the surface the feet stand on.
-- people.route(handle, { x1,z1, x2,z2, ... }, speed) - the engine walks the body
--   along the points and plays the model's 'walk' clip while it moves.
-- people.do_(handle, clip, ms) - holds one named clip for that many milliseconds.
-- people.stride(handle, metres) - stride length, so the feet stop sliding.
--
-- person-a is left alone on purpose: in play mode play.js hunts for a node named
-- person-* and takes it over as the player, so the crowd uses the other rigs.
local B = "scenes/player/person-b.glb"
local C = "scenes/player/person-c.glb"

-- Walking a line and back.
local walker = people.spawn(B, -2.2, 0.0, 0.0)
people.stride(walker, 0.654)
people.tint(walker, 0.62, 0.20, 0.18)
people.route(walker, { -2.2, 0.0, -2.2, 7.0, -2.2, 0.0 }, 1.35)

-- Two standing: one talking, one idling.
local talker = people.spawn(C, 0.4, 2.2, 0.0)
people.scale(talker, 1.02)
people.tint(talker, 0.22, 0.26, 0.44)
people.do_(talker, "talk", 900)

local idler = people.spawn(B, 2.2, 1.4, 0.0)
people.tint(idler, 0.44, 0.36, 0.20)
people.do_(idler, "idle", 900)

print("anim-demo: " .. people.count() .. " actors")
