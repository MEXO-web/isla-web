-- People and traffic on the street.
--
-- The people are the Quaternius base characters (CC0) with the Universal
-- Animation Library's clips merged into the body by tools/merge-clips.py. The
-- merge composes each clip's rotations into the body's rest frame and renames
-- the four the street uses to the words the engine looks up: walk, walk_formal,
-- idle, talk.
--
-- People stand on the pavement, not in it: the pavement tile is 14 cm thick and
-- its top face is what a person walks on, so every spawn passes that height.
local PAVE = 0.14

-- Four behaviours, not six copies of the same walk: someone crossing the street
-- one way, someone pacing back and forth, two standing and talking, and someone
-- standing still watching the road. Speeds differ, and so do heights and cloth
-- colours, because the free pack gives two bodies and variety has to come from
-- somewhere.
local MALE = "scenes/player/real/male.glb"
local FEMALE = "scenes/player/real/female.glb"

-- One way along the near pavement, brisk.
local a = people.spawn(FEMALE, 4.2, 96.0, PAVE)
people.route(a, { 4.2, 96.0, 4.2, 138.0 }, 1.45)

-- One way the other way, slow amble.
local b = people.spawn(MALE, -3.6, 132.0, PAVE)
people.tint(b, 0.22, 0.26, 0.44)
people.route(b, { -3.6, 132.0, -3.6, 94.0 }, 0.95)

-- Pacing back and forth on the far pavement: there and back, then there again.
local c = people.spawn(MALE, 3.4, 104.0, PAVE)
people.scale(c, 1.04)
people.tint(c, 0.44, 0.36, 0.20)
people.route(c, { 3.4, 104.0, 3.4, 126.0, 3.4, 104.0 }, 1.10)

-- Two standing and talking to each other.
local d = people.spawn(FEMALE, 5.6, 101.0, PAVE)
people.scale(d, 0.95)
people.tint(d, 0.58, 0.20, 0.18)
people.do_(d, "talk", 900)
local e = people.spawn(MALE, 6.2, 101.6, PAVE)
people.do_(e, "talk", 900)

-- Standing still, watching the road, hands at their sides.
local f = people.spawn(FEMALE, -4.6, 108.0, PAVE)
people.tint(f, 0.30, 0.34, 0.26)
people.do_(f, "idle", 900)

-- Traffic: one lane each way.
local car = people.car("scenes/player/car-a.glb", -1.4, 92.0)
people.route(car, { -1.4, 92.0, -1.4, 150.0, -1.4, 92.0 }, 6.5)
local car2 = people.car("scenes/player/car-b.glb", 1.4, 148.0)
people.route(car2, { 1.4, 148.0, 1.4, 86.0, 1.4, 148.0 }, 5.5)

print("street: " .. people.count() .. " actors")
