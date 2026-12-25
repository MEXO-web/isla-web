-- People and traffic on the street.
--
-- The people are Quaternius' Animated Men (CC0), converted from the pack's FBX
-- to glTF by tools/merge-clips.py's sibling step: body and clips come out of
-- one file, authored on one skeleton, so there is no retarget to get wrong. That
-- is the whole reason for this pack: the Universal bodies plus the Universal
-- Animation Library are two rigs, and merging them is a retarget problem, not a
-- file copy.
--
-- people.spawn takes a height because the pavement tile's top face is at 0.14 m:
-- a body placed at 0 stands inside the paving rather than on it.
local MAN = "scenes/player/real/man.glb"
local PAVE = 0.14

-- One crossing the near pavement briskly.
local a = people.spawn(MAN, 4.2, 96.0, PAVE)
people.tint(a, 0.62, 0.20, 0.18)
people.route(a, { 4.2, 96.0, 4.2, 138.0 }, 1.45)

-- One the other way, slow.
local b = people.spawn(MAN, -3.6, 132.0, PAVE)
people.tint(b, 0.22, 0.26, 0.44)
people.route(b, { -3.6, 132.0, -3.6, 94.0 }, 0.95)

-- Pacing there and back.
local c = people.spawn(MAN, 3.4, 104.0, PAVE)
people.scale(c, 1.05)
people.tint(c, 0.44, 0.36, 0.20)
people.route(c, { 3.4, 104.0, 3.4, 126.0, 3.4, 104.0 }, 1.10)

-- Two standing and talking.
local d = people.spawn(MAN, 5.6, 101.0, PAVE)
people.scale(d, 0.94)
people.tint(d, 0.30, 0.34, 0.26)
people.do_(d, "idle", 900)
local e = people.spawn(MAN, 6.2, 101.6, PAVE)
people.do_(e, "idle", 900)

-- One standing still, watching the road.
local f = people.spawn(MAN, -4.6, 108.0, PAVE)
people.tint(f, 0.58, 0.52, 0.30)
people.do_(f, "idle", 900)

-- Traffic: one lane each way. Quaternius' Cars pack, CC0 - the boxes are gone.
-- SportsCar 3,075 triangles, NormalCar1 2,954, body and wheels as separate
-- meshes with six materials each, against the 128-triangle box they replace.
local car = people.car("scenes/player/SportsCar.glb", -1.4, 92.0)
people.route(car, { -1.4, 92.0, -1.4, 150.0, -1.4, 92.0 }, 6.5)
local car2 = people.car("scenes/player/NormalCar1.glb", 1.4, 148.0)
people.route(car2, { 1.4, 148.0, 1.4, 86.0, 1.4, 148.0 }, 5.5)

print("street: " .. people.count() .. " actors")
