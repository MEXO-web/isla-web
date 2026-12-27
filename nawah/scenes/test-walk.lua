-- The player: the user's own model (real/man.glb), scaled to 1.85 m.
-- man.glb measures 4.841 m in the file, so 0.382 puts him at 1.85 m.
if __n then return end
__n = true
local MAN = "scenes/player/real/man.glb"
local a = people.spawn(MAN, 0.0, 0.0, 0.0)
print("probe: spawn -> " .. tostring(a) .. " count=" .. tostring(people.count()))
people.scale(a, 0.382)
people.tint(a, 0.62, 0.20, 0.18)
people.route(a, { 0.0, 0.0, 0.0, 6.0 }, 1.2)
people.do_(a, "walk", 300)
print("probe: routed + walk clip on man.glb")
