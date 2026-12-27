-- The player, driven by the stick. Everything below is measured, not guessed.
--
-- Measured on 2026-12-27:
--   input.forward() / input.right() / input.up()  -> numbers (0.0 with no input)
--   input.sprint()                               -> boolean (false with no input)
--   player.follow(1)                             -> moves the camera by itself:
--        camera went from the scene's (4.00, 1.70, -2.00) to (1.00, 2.33, 1.00)
--        the moment it was called. So the engine already owns a follow camera;
--        no camera.set / camera.lookAt needed.
--   people.count()                               -> 1 for one spawned actor,
--        so the engine's walker is NOT counted as a person: they are two systems.
local MAN = "scenes/player/real/man.glb"
local a = people.spawn(MAN, 0.0, 0.0, 0.0)
people.scale(a, 0.382)
people.tint(a, 0.62, 0.20, 0.18)
people.do_(a, "walk", 300)
player.enable(1, 1, 1)
player.follow(1)

function onUpdate(dt)
  -- The stick drives the walker. Nothing moves unless someone pushes.
  player.drive(input.right(), input.forward())
  local x, y, z = player.position()
  -- The visible man chases the walker and stays 0.7 m to his side, so the two
  -- never share a spot (the actor is a solid body and blocks the walker).
  people.route(a, { x + 0.7, z - 0.7, x + 0.7, z - 0.68 }, 8.0)
  __f = (__f or 0) + 1
  if __f % 30 == 0 then
    local cx, cy, cz = camera.get()
    print(string.format("probe: f=%d in=%.2f,%.2f walker=%.2f,%.2f cam=%.2f,%.2f",
      __f, input.right() or 0, input.forward() or 0, x or 0, z or 0, cx, cz))
  end
end
