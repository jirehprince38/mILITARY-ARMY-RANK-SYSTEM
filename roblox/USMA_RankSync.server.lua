-- Place this Script in ServerScriptService.
-- Enable Game Settings > Security > Allow HTTP Requests.
-- Replace the URL with your deployed Vercel project URL.

local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")

local API_BASE = "https://YOUR-PROJECT.vercel.app"

local function syncRank(player)
    local url = API_BASE .. "/api/rank?userId=" .. tostring(player.UserId)

    local ok, response = pcall(function()
        return HttpService:GetAsync(url)
    end)

    if not ok then
        warn("[USMA] Rank lookup failed for " .. player.Name .. ": " .. tostring(response))
        return
    end

    local decodedOk, data = pcall(function()
        return HttpService:JSONDecode(response)
    end)

    if not decodedOk or not data.found or not data.player then
        player:SetAttribute("USMARankCode", "UNASSIGNED")
        player:SetAttribute("USMARankName", "Unassigned")
        return
    end

    -- Attributes are set by the server and can be read by your game systems/UI.
    player:SetAttribute("USMARankCode", data.player.rank_code)
    player:SetAttribute("USMARankName", data.player.rank_name)
    print("[USMA] Synced " .. player.Name .. " as " .. data.player.rank_name)
end

Players.PlayerAdded:Connect(syncRank)
