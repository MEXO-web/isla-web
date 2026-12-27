-- Tahrir: a living square.
-- people.spawn(model, x, z, height) puts the rig ORIGIN at height; man.glb's
-- origin is mid-body, so height = ground + half the (scaled) body.
-- man.glb is 4.841 m in the file: 0.382 = 1.85 m.
local MAN = "scenes/player/real/man.glb"
local S = 0.382
local GROUND = 0.13
local H = 1.85

-- walkers: x1,z1 -> x2,z2 and back, speed m/s, tint
local walkers = {
  { 10.0, -20.0,  26.0,  -4.0, 1.35, 0.62, 0.20, 0.18 },
  { -20.0,  8.0,  -8.0,  24.0, 1.25, 0.22, 0.26, 0.44 },
  {  4.0,  30.0,   4.0, -30.0, 1.30, 0.44, 0.36, 0.20 },
  { -30.0, -12.0,  -6.0, -30.0, 1.20, 0.70, 0.68, 0.64 },
  { 20.0,  20.0,  30.0, -10.0, 1.40, 0.30, 0.30, 0.32 },
  { -14.0, -26.0, -26.0,  10.0, 1.15, 0.55, 0.18, 0.16 },
  { 34.0,   6.0,  12.0,  34.0, 1.30, 0.20, 0.22, 0.26 },
  { -34.0, -30.0, -34.0,   6.0, 1.25, 0.66, 0.62, 0.52 },
  {  8.0, -34.0,  30.0, -34.0, 1.35, 0.26, 0.30, 0.40 },
  { -8.0,  34.0, -30.0,  34.0, 1.20, 0.58, 0.24, 0.22 },
  { 16.0,  -6.0,  -6.0,  16.0, 1.28, 0.34, 0.34, 0.30 },
  { -4.0, -14.0,  18.0,  12.0, 1.22, 0.68, 0.66, 0.60 },
  { 24.0,  30.0,  34.0,  18.0, 1.18, 0.24, 0.28, 0.30 },
  { -24.0,  26.0, -34.0,  12.0, 1.32, 0.60, 0.22, 0.20 },
}
for _, w in ipairs(walkers) do
  local who = people.spawn(MAN, w[1], w[2], GROUND + H * 0.5)
  people.scale(who, S)
  people.stride(who, 0.654)
  people.tint(who, w[6], w[7], w[8])
  people.route(who, { w[1], w[2], w[3], w[4], w[1], w[2] }, w[5])
end

-- a few standing, nearer the camera so the foreground is not bare
local standers = {
  {  6.0, -26.0, 0.62, 0.20, 0.18 },
  {  9.0, -24.5, 0.24, 0.26, 0.44 },
  { -6.0, -22.0, 0.44, 0.36, 0.20 },
  { -9.0, -24.0, 0.70, 0.68, 0.64 },
  { 14.0, -18.0, 0.30, 0.30, 0.32 },
  { -14.0, -16.0, 0.62, 0.30, 0.18 },
  {  2.0, -30.0, 0.22, 0.24, 0.28 },
  { -2.0, -28.0, 0.66, 0.60, 0.50 },
}
for _, s in ipairs(standers) do
  local who = people.spawn(MAN, s[1], s[2], GROUND + H * 0.5)
  people.scale(who, S)
  people.tint(who, s[3], s[4], s[5])
  people.do_(who, "idle", 1200)
end

print("tahrir life: " .. people.count() .. " actors")
