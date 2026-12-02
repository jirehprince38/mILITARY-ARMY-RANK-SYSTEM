-- USMA WEBSITE RANK SYNC
-- Put this Script in ServerScriptService.
-- Keep your ORIGINAL Overhead folder inside this Script:
-- Overhead > BillboardGui > NameTag, RankTag,
-- Frame > DivisionIcon, DivisionRankTag, DivisionTag
-- Enable Game Settings > Security > Allow HTTP Requests.

local Players = game:GetService("Players")
local HttpService = game:GetService("HttpService")

local API_URL = "https://rank-systemv2.vercel.app/api/rank?userId="
local SYNC_INTERVAL = 15
local DEFAULT_RANK = "CIVILIAN"
local DEFAULT_RANK_DISPLAY = "Civilian (CIVILIAN)"
local DEFAULT_DIVISION = "USAF"

local template = script:WaitForChild("Overhead"):WaitForChild("BillboardGui")

local function getLabels(gui)
    local nameTag = gui:FindFirstChild("NameTag", true)
    local rankTag = gui:FindFirstChild("RankTag", true)
    local frame = gui:FindFirstChild("Frame", true)

    if not nameTag or not rankTag or not frame then
        warn("[USMA] Missing NameTag, RankTag, or Frame in original overhead.")
        return nil
    end

    local divisionTag = frame:FindFirstChild("DivisionTag", true)
    local divisionRankTag = frame:FindFirstChild("DivisionRankTag", true)
    local divisionIcon = frame:FindFirstChild("DivisionIcon", true)

    if not divisionTag or not divisionRankTag or not divisionIcon then
        warn("[USMA] Missing a division element in original overhead Frame.")
        return nil
    end

    return nameTag, rankTag, frame, divisionTag, divisionRankTag, divisionIcon
end

local function getOrCreateOverhead(player, character)
    local head = character:FindFirstChild("Head") or character:WaitForChild("Head", 10)
    if not head then return nil end

    local gui = head:FindFirstChild("USMA_Overhead")
    if gui then
        return gui
    end

    -- Remove only duplicate copies created by this system. Keep unrelated GUI objects untouched.
    gui = template:Clone()
    gui.Name = "USMA_Overhead"
    gui.Adornee = head
    gui.Parent = head

    local nameTag, rankTag, frame, divisionTag, divisionRankTag, divisionIcon = getLabels(gui)
    if not nameTag then
        gui:Destroy()
        return nil
    end

    -- Clear the original placeholder texts so "JOIN THE ARMY" cannot remain visible.
    nameTag.Text = player.DisplayName
    rankTag.Text = DEFAULT_RANK_DISPLAY
    divisionTag.Text = DEFAULT_DIVISION
    divisionRankTag.Text = ""
    divisionIcon.Image = ""
    divisionIcon.Visible = false
    frame.Visible = true

    return gui
end

local function applyPlayerData(player)
    local character = player.Character
    if not character then return end

    local gui = getOrCreateOverhead(player, character)
    if not gui then return end

    local nameTag, rankTag, frame, divisionTag, divisionRankTag, divisionIcon = getLabels(gui)
    if not nameTag then return end

    -- Remove stale placeholder copy anywhere in this original BillboardGui.
    for _, item in ipairs(gui:GetDescendants()) do
        if item:IsA("TextLabel") and item.Text:upper() == "JOIN THE ARMY" then
            item.Text = ""
        end
    end

    local rankCode = tostring(player:GetAttribute("USMARankCode") or DEFAULT_RANK)
    local displayName = tostring(player:GetAttribute("USMADisplayName") or player.DisplayName)
    local divisionName = tostring(player:GetAttribute("USMADivisionName") or DEFAULT_DIVISION)
    local divisionRank = tostring(player:GetAttribute("USMADivisionRank") or "")
    local divisionLogo = tostring(player:GetAttribute("USMADivisionLogo") or "")

    -- Each label has ONE job. RankTag never receives division text.
    nameTag.Text = displayName
    local rankName = tostring(player:GetAttribute("USMARankName") or rankCode)
    rankTag.Text = rankName .. " (" .. rankCode .. ")"
    divisionTag.Text = divisionName
    divisionRankTag.Text = divisionRank
    frame.Visible = true

    if divisionLogo:match("^rbxassetid://%d+$") then
        divisionIcon.Image = divisionLogo
        divisionIcon.Visible = true
    else
        divisionIcon.Image = ""
        divisionIcon.Visible = false
    end
end

local function setDefaultAttributes(player)
    player:SetAttribute("USMARankCode", DEFAULT_RANK)
    player:SetAttribute("USMARankName", "Civilian")
    player:SetAttribute("USMADisplayName", player.DisplayName)
    player:SetAttribute("USMADivisionName", DEFAULT_DIVISION)
    player:SetAttribute("USMADivisionRank", "")
    player:SetAttribute("USMADivisionLogo", "")
end

local function syncRank(player)
    local url = API_URL .. tostring(player.UserId)

    local ok, response = pcall(function()
        return HttpService:GetAsync(url, false)
    end)

    if not ok then
        warn("[USMA] API request failed for " .. player.Name .. ": " .. tostring(response))
        -- Keep the last known rank. Do not overwrite a promoted player because of a temporary API error.
        applyPlayerData(player)
        return
    end

    local decodeOk, data = pcall(function()
        return HttpService:JSONDecode(response)
    end)

    if not decodeOk or type(data) ~= "table" then
        warn("[USMA] API returned invalid JSON for " .. player.Name)
        applyPlayerData(player)
        return
    end

    if data.found == true and type(data.player) == "table" then
        local record = data.player
        local rankCode = tostring(record.rank_code or DEFAULT_RANK)
        local divisionName = tostring(record.division_name or (rankCode == "CIVILIAN" and DEFAULT_DIVISION or "USMA"))

        -- Prevent old placeholder copy from being displayed as a real division.
        if divisionName:upper() == "JOIN THE ARMY" then
            divisionName = rankCode == "CIVILIAN" and DEFAULT_DIVISION or "USMA"
        end

        player:SetAttribute("USMARankCode", rankCode)
        player:SetAttribute("USMARankName", tostring(record.rank_name or rankCode))
        player:SetAttribute("USMADisplayName", tostring(record.display_name or record.username or player.DisplayName))
        player:SetAttribute("USMADivisionName", divisionName)
        player:SetAttribute("USMADivisionRank", tostring(record.division_rank or ""))
        player:SetAttribute("USMADivisionLogo", tostring(record.division_logo or ""))

        print("[USMA] Synced " .. player.Name .. " => " .. rankCode .. " / " .. divisionName)
    elseif data.found == false then
        -- A player not yet registered appears as a new trainee.
        player:SetAttribute("USMARankCode", DEFAULT_RANK)
        player:SetAttribute("USMARankName", "Civilian")
        player:SetAttribute("USMADisplayName", player.DisplayName)
        player:SetAttribute("USMADivisionName", DEFAULT_DIVISION)
        player:SetAttribute("USMADivisionRank", "")
        player:SetAttribute("USMADivisionLogo", "")
        print("[USMA] " .. player.Name .. " is not registered; showing CIVILIAN / USAF.")
    else
        warn("[USMA] Unexpected API response for " .. player.Name)
    end

    applyPlayerData(player)
end

local function setupPlayer(player)
    setDefaultAttributes(player)

    for _, attributeName in ipairs({
        "USMARankCode",
        "USMARankName",
        "USMADisplayName",
        "USMADivisionName",
        "USMADivisionRank",
        "USMADivisionLogo"
    }) do
        player:GetAttributeChangedSignal(attributeName):Connect(function()
            applyPlayerData(player)
        end)
    end

    player.CharacterAdded:Connect(function(character)
        character:WaitForChild("Head", 10)
        applyPlayerData(player)
        task.spawn(syncRank, player)
    end)

    if player.Character then
        task.spawn(function()
            player.Character:WaitForChild("Head", 10)
            applyPlayerData(player)
            syncRank(player)
        end)
    else
        task.spawn(syncRank, player)
    end

    task.spawn(function()
        while player.Parent == Players do
            task.wait(SYNC_INTERVAL)
            if player.Parent == Players then
                syncRank(player)
            end
        end
    end)
end

Players.PlayerAdded:Connect(setupPlayer)

for _, player in ipairs(Players:GetPlayers()) do
    task.spawn(setupPlayer, player)
end

print("[USMA] Website rank sync loaded. Refresh interval: " .. SYNC_INTERVAL .. " seconds.")
