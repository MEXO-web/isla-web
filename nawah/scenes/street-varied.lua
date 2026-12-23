-- One scan, six people: heights and cloth colours moved off the original so the
-- pavement does not read as six copies of the same man walking.
local peopleOnPavement = {
    { 3.5, 98.0, 3.5, 112.0, 1.22, 1.00, 1.00, 1.00, 1.00 },
    { 4.3, 110.0, 4.3, 96.0,  1.30, 0.94, 0.85, 0.80, 0.75 },
    { 3.2, 104.0, 3.2, 116.0, 1.34, 1.05, 0.70, 0.72, 0.80 },
    { 4.6, 118.0, 4.6, 100.0, 1.18, 0.90, 0.95, 1.05, 0.85 },
    { 3.8, 101.0, 3.8, 109.0, 1.26, 1.02, 1.10, 0.95, 0.95 },
}
for _, p in ipairs(peopleOnPavement) do
    local who = people.spawn("/downloads/nathan-walk.glb", p[1], p[2])
    people.stride(who, 0.654)
    people.scale(who, p[6])
    people.tint(who, p[7], p[8], p[9])
    people.route(who, { p[1], p[2], p[3], p[4] }, p[5])
end
local standing = people.spawn("/downloads/sophia-scan.glb", 4.9, 105.6)
people.scale(standing, 0.96)
print("street: " .. people.count() .. " actors")
