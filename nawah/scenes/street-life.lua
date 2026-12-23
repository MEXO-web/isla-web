-- People and traffic on the street.
--
-- Walkers go both ways along each pavement, so they meet in the middle; what
-- happens when they do is the engine's: it rolls for a greeting, and when it
-- lands both stop, turn to each other and talk for a few seconds before walking
-- on. Somebody who reaches a corner may stop for a cigarette instead. Nothing
-- here schedules that - the script says where people walk, and stages one
-- moment: the man on the corner who is already smoking when the scene opens.
local walkers = {
    { "scenes/player/person-a.glb",  3.6, 99.0,  3.6, 132.0, 1.25 },
    { "scenes/player/person-b.glb",  4.2, 110.0, 4.2, 90.0,  1.10 },
    { "scenes/player/person-c.glb",  3.3, 120.0, 3.3, 96.0,  1.30 },
    { "scenes/player/person-b.glb", -3.6, 104.0, -3.6, 136.0, 1.20 },
    { "scenes/player/person-c.glb", -4.2, 128.0, -4.2, 92.0, 1.28 },
    { "scenes/player/person-a.glb", -3.3, 116.0, -3.3, 140.0, 1.15 },
}
for _, walker in ipairs(walkers) do
    local who = people.spawn(walker[1], walker[2], walker[3])
    people.route(who, { walker[2], walker[3], walker[4], walker[5] }, walker[6])
end

-- Two standing beside the pavement, talking.
people.spawn("scenes/player/person-c.glb", 5.4, 103.0)
people.spawn("scenes/player/person-a.glb", 6.1, 103.5)

-- The man on the corner, smoking.
local smoker = people.spawn("scenes/player/person-b.glb", 4.9, 100.5)
people.do_(smoker, "smoke", 600)

-- Traffic: one lane each way.
local car = people.car("scenes/player/car-a.glb", -1.4, 92.0)
people.route(car, { -1.4, 92.0, -1.4, 150.0, -1.4, 92.0 }, 6.5)
local car2 = people.car("scenes/player/car-b.glb", 1.4, 148.0)
people.route(car2, { 1.4, 148.0, 1.4, 86.0, 1.4, 148.0 }, 5.5)

print("street: " .. people.count() .. " actors")
