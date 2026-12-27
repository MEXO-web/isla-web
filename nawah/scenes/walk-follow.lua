-- The player walks, the man walks with him, the camera follows the player.
-- Everything here is Lua; no C++ and no new export.
--
-- Measured on the live site: people.route takes FOUR numbers {x1,z1,x2,z2} and
-- it does move the actor -- test-walk.nawah (already live) shows the man
-- crossing the frame between two screenshots. What went wrong in v1 was the
-- speed: the actor was routed at 0.25 m/s toward a walker doing ~3 m/s, so the
-- actor fell behind and left the frame. The route now chases the walker fast
-- enough to stay with him.
local MAN = "scenes/player/real/man.glb"
local a = people.spawn(MAN, 0.0, 0.0, 0.0)
people.scale(a, 0.382)
people.tint(a, 0.62, 0.20, 0.18)
people.do_(a, "walk", 300)
player.enable(1, 1, 1)

local t = 0

function onUpdate(dt)
  t = t + dt
  player.drive(0.0, 1.0)
  local x, y, z = player.position()
  -- The visible man chases the player and stays 0.7 m to his side, so the two
  -- never occupy the same spot (the actor is a solid body and blocks the walker).
  people.route(a, { x + 0.7, z - 0.7, x + 0.7, z - 0.68 }, 8.0)
  -- The camera sits behind and to the right of the player, looking past him.
  camera.set(x + 4.0, y + 1.7, z - 3.0)
  camera.lookAt(x, y + 1.0, z + 2.0)
  __f = (__f or 0) + 1
  if __f % 30 == 0 then
    local cx, cy, cz = camera.get()
    print(string.format("probe: f=%d t=%.1f walker=%.2f,%.2f cam=%.2f,%.2f", __f, t, x or 0, z or 0, cx, cz))
  end
end
