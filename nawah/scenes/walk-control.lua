local MAN = "scenes/player/real/man.glb"
local a = people.spawn(MAN, -4.0, -4.0, 0.0)
people.scale(a, 0.382)
people.tint(a, 0.62, 0.20, 0.18)
people.do_(a, "walk", 300)
player.enable(1, 1, 1)
local lastx, lastz = 0.0, 0.0
function onUpdate(dt)
  player.drive(0.0, 1.0)
  local x, y, z = player.position()
  local dx, dz = x - lastx, z - lastz
  if dx * dx + dz * dz > 4.0 then
    people.route(a, { x + 1.6, z - 1.6, x + 1.6, z - 1.5 }, 6.0)
    lastx, lastz = x, z
    __r = (__r or 0) + 1
  end
  camera.set(x, y + 2.6, z - 5.0)
  camera.lookAt(x, y + 1.0, z + 3.0)
  __f = (__f or 0) + 1
  if __f % 5 == 0 then print(string.format("probe: G f=%d routes=%d walker=%.2f,%.2f", __f, __r or 0, x or 0, z or 0)) end
end
