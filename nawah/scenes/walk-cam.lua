-- The certain one: the man walks a long route ONCE, and the camera sits on the
-- same schedule. No re-routing, no walker, no guessing.
-- Proven shape: test-walk.nawah already shows people.route moving the actor on
-- the live site between two screenshots.
local MAN = "scenes/player/real/man.glb"
local SPEED = 1.2
local a = people.spawn(MAN, 0.0, 0.0, 0.0)
people.scale(a, 0.382)
people.tint(a, 0.62, 0.20, 0.18)
people.do_(a, "walk", 300)
people.route(a, { 0.0, 0.0, 0.0, 120.0 }, SPEED)

local t = 0.0

function onUpdate(dt)
  t = t + dt
  local z = SPEED * t
  camera.set(4.0, 1.7, z - 3.0)
  camera.lookAt(0.0, 1.0, z + 2.0)
  __f = (__f or 0) + 1
  if __f % 20 == 0 then
    local cx, cy, cz = camera.get()
    print(string.format("probe: f=%d actor_z=%.2f cam=%.2f,%.2f", __f, z, cx, cz))
  end
end
