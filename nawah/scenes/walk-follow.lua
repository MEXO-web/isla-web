-- The player and the camera, both from Lua. No C++.
-- player.enable turns the engine's walker on; player.drive walks it;
-- player.position reads it back; the visible actor is re-routed onto it every
-- frame, so the man you see IS the walker's position.
local MAN = "scenes/player/real/man.glb"
local a = people.spawn(MAN, 0.0, 0.0, 0.0)
people.scale(a, 0.382)
people.tint(a, 0.62, 0.20, 0.18)
people.do_(a, "walk", 300)
player.enable(1, 1, 1)

function onUpdate(dt)
  player.drive(0.0, 1.0)
  local x, y, z = player.position()
  people.route(a, { x + 0.7, z - 0.7, x + 0.7, z - 0.68 }, 0.25)
  camera.set(x + 4.0, y + 1.7, z - 3.0)
  camera.lookAt(x, y + 1.0, z + 2.0)
  __f = (__f or 0) + 1
  if __f % 10 == 0 then
    local cx, cy, cz = camera.get()
    print(string.format("probe: f=%d walker=%.2f,%.2f cam=%.2f,%.2f", __f, x or 0, z or 0, cx, cz))
  end
end
