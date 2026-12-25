-- People and traffic on the street.
--
-- The people are the Quaternius base characters (CC0) with the Universal
-- Animation Library's clips merged into the same file by tools/merge-clips.py,
-- because the engine plays a clip from the model's own file: the body and the
-- walk have to travel together. The free pack gives two bodies, so variety comes
-- from the body, a tint and a height, not from six sculpts.
--
-- Walkers go both ways along each pavement, so they meet in the middle; what
-- happens when they do is the engine's: it rolls for a greeting, and when it
-- lands both stop, turn to each other and talk for a few seconds before walking
-- on.
local MALE = "scenes/player/real/male.glb"
local FEMALE = "scenes/player/real/female.glb"

-- Six walkers, each at their own pace. 0.95 to 1.45 m/s is a slow amble to a
-- purposeful walk, and the difference is what stops them reading as clones.
local walkers = {
    { MALE,    3.6,  99.0,  3.6, 132.0, 1.25, 1.00, nil },
    { FEMALE,  4.2, 110.0,  4.2,  90.0, 0.95, 0.94, { 0.62, 0.20, 0.18 } },
    { MALE,    3.3, 120.0,  3.3,  96.0, 1.45, 1.04, { 0.18, 0.24, 0.42 } },
    { FEMALE, -3.6, 104.0, -3.6, 136.0, 1.20, 0.97, { 0.30, 0.34, 0.26 } },
    { MALE,   -4.2, 128.0, -4.2,  92.0, 1.08, 0.99, { 0.42, 0.36, 0.22 } },
    { FEMALE, -3.3, 116.0, -3.3, 140.0, 1.35, 1.02, nil },
}
for _, walker in ipairs(walkers) do
    local who = people.spawn(walker[1], walker[2], walker[3])
    people.scale(who, walker[7])
    if walker[8] then people.tint(who, walker[8][1], walker[8][2], walker[8][3]) end
    people.route(who, { walker[2], walker[3], walker[4], walker[5] }, walker[6])
end

-- Two standing beside the pavement, talking.
people.spawn(FEMALE, 5.4, 103.0)
people.spawn(MALE, 6.1, 103.5)

-- The man on the corner, standing. The old scene had him smoking; the new
-- library has no cigarette, so he idles, which is what the model can perform.
local idler = people.spawn(MALE, 4.9, 100.5)
people.do_(idler, "idle", 600)

-- Traffic: one lane each way.
local car = people.car("scenes/player/car-a.glb", -1.4, 92.0)
people.route(car, { -1.4, 92.0, -1.4, 150.0, -1.4, 92.0 }, 6.5)
local car2 = people.car("scenes/player/car-b.glb", 1.4, 148.0)
people.route(car2, { 1.4, 148.0, 1.4, 86.0, 1.4, 148.0 }, 5.5)

print("street: " .. people.count() .. " actors")
