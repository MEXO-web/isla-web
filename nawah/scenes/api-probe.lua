-- Prints every global the engine gives a scene script, and every field of every
-- table global. Load it with scenes/api-probe.nawah and read the console.
--
-- This is the definitive capability list: the binding registers its functions at
-- run time, so the tables below are what the engine actually exposes, not what a
-- string scan guessed.

local names = {}
for k in pairs(_G) do names[#names + 1] = tostring(k) end
table.sort(names)

print("== globals ==")
for _, n in ipairs(names) do
  print(string.format("global\t%s\t%s", n, type(_G[n])))
end

print("== table fields ==")
for _, n in ipairs(names) do
  local v = _G[n]
  if type(v) == "table" then
    local keys = {}
    for k in pairs(v) do keys[#keys + 1] = tostring(k) end
    table.sort(keys)
    print(string.format("table\t%s\t%d\t%s", n, #keys, table.concat(keys, " ")))
  end
end

if type(people) == "table" then
  print("== people detail ==")
  for k, v in pairs(people) do
    print(string.format("people\t%s\t%s", tostring(k), type(v)))
  end
  if people.count then print("people.count\t" .. tostring(people.count())) end
end

print("== done ==")
