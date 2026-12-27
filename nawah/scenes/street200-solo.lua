-- The player alone: no walkers, no moving traffic, nothing else that could
-- take a slot in the engine's actor pool. If his legs animate here, the pool
-- was the reason they did not in the full scene; if they do not, the fault is
-- in the player actor itself.
local MAN = "scenes/player/real/man.glb"
local MAN_S = 0.382
local MAN_H = 1.85

local PLAYER = people.spawn(MAN, 0.0, 8.0, 0.0 + MAN_H * 0.5)
people.scale(PLAYER, MAN_S)
people.do_(PLAYER, "walk", 900)
people.route(PLAYER, { 0.0, 8.0, 0.0, 26.0, 0.0, 8.0 }, 1.4)

print("nawah solo people.count", people.count())
