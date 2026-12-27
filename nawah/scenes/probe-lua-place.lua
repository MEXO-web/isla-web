local names = {}
for k in pairs(_G) do names[#names + 1] = tostring(k) end
table.sort(names)
print("PROBE globals: " .. table.concat(names, " "))
if type(NawahPlaceAt) == "function" then print("PROBE NawahPlaceAt=LUA_FUNCTION") else print("PROBE NawahPlaceAt=none") end
for _, n in ipairs({"place", "model", "world", "scene", "car", "people"}) do
  local v = _G[n]
  if type(v) == "table" then
    local ks = {}
    for k in pairs(v) do ks[#ks + 1] = tostring(k) end
    table.sort(ks)
    print("PROBE table " .. n .. ": " .. table.concat(ks, " "))
  else
    print("PROBE table " .. n .. ": " .. type(v))
  end
end
print("PROBE done")
