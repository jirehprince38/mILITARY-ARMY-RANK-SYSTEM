-- USMA Website Rank Sync
-- Keep the original Overhead GUI template under this Script:
-- Overhead > BillboardGui > NameTag, RankTag, Frame > DivisionIcon, DivisionRankTag, DivisionTag
-- Enable Game Settings > Security > Allow HTTP Requests.

local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")

local API_BASE = "https://rank-systemv2.vercel.app"
local SYNC_INTERVAL = 60
local SWITCH_TIME = 5

local overheadTemplate = script:WaitForChild("Overhead"):WaitForChild("BillboardGui")

local function typeText(label, value)
    value = tostring(value or "")
    label.Text = ""
    for i = 1, #value do
        if not label.Parent then return end
        label.Text = string.sub(value, 1, i)
        task.wait(0.025)
    end
end

local function animateDivision(player, gui)
    local frame = gui:FindFirstChild("Frame")
    if not frame then return end

    local divisionTag = frame:FindFirstChild("DivisionTag")
    local divisionRankTag = frame:FindFirstChild("DivisionRankTag")
    if not divisionTag or not divisionRankTag then return end

    task.spawn(function()
        local showDivision = true
        while gui.Parent and player.Parent == Players do
            local divisionName = player:GetAttribute("USMADivisionName") or ""
            local divisionRank = player:GetAttribute("USMADivisionRank") or ""

            if divisionName == "" and divisionRank == "" then
                frame.Visible = false
                divisionTag.Text = ""
                divisionRankTag.Text = ""
                task.wait(1)
            else
                frame.Visible = true
                if showDivision and divisionName ~= "" then
                    typeText(divisionTag, divisionName)
                    divisionRankTag.Text = ""
                elseif divisionRank ~= "" then
                    typeText(divisionRankTag, divisionRank)
                    divisionTag.Text = ""
                else
                    typeText(divisionTag, divisionName)
                    divisionRankTag.Text = ""
                end
                showDivision = not showDivision
                task.wait(SWITCH_TIME)
            end
        end
    end)
end

local function updateOverhead(player)
    local character = player.Character
    if not character then return end
    local head = character:FindFirstChild("Head")
    if not head then return end

    local gui = head:FindFirstChild("USMA_Overhead")
    if not gui then
        gui = overheadTemplate:Clone()
        gui.Name = "USMA_Overhead"
        gui.Adornee = head
        gui.Parent = head
        animateDivision(player, gui)
    end

    local nameTag = gui:FindFirstChild("NameTag", true)
    local rankTag = gui:FindFirstChild("RankTag", true)
    local frame = gui:FindFirstChild("Frame", true)

    if nameTag then
        nameTag.Text = player:GetAttribute("USMADisplayName") or player.DisplayName
    end

    -- Display the exact rank code from the website rank list (RCT, PVT, PFC, etc.).
    if rankTag then
        rankTag.Text = player:GetAttribute("USMARankCode") or "UNASSIGNED"
    end

    if frame then
        local icon = frame:FindFirstChild("DivisionIcon")
        local divisionName = player:GetAttribute("USMADivisionName") or ""
        local divisionRank = player:GetAttribute("USMADivisionRank") or ""
        local divisionLogo = player:GetAttribute("USMADivisionLogo") or ""

        frame.Visible = divisionName ~= "" or divisionRank ~= ""
        if icon then
            icon.Image = string.match(divisionLogo, "^rbxassetid://") and divisionLogo or ""
            icon.Visible = divisionLogo ~= "" and string.match(divisionLogo, "^rbxassetid://") ~= nil
        end
    end
end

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
    if not decodedOk then
        warn("[USMA] Invalid API response for " .. player.Name)
        return
    end

    local record = data.player
    if not data.found or not record then
        player:SetAttribute("USMARankCode", "UNASSIGNED")
        player:SetAttribute("USMADisplayName", player.DisplayName)
        player:SetAttribute("USMADivisionName", "")
        player:SetAttribute("USMADivisionRank", "")
        player:SetAttribute("USMADivisionLogo", "")
    else
        player:SetAttribute("USMARankCode", record.rank_code or "UNASSIGNED")
        player:SetAttribute("USMADisplayName", record.display_name or record.username or player.DisplayName)
        player:SetAttribute("USMADivisionName", record.division_name or "")
        player:SetAttribute("USMADivisionRank", record.division_rank or "")
        player:SetAttribute("USMADivisionLogo", record.division_logo or "")
        print("[USMA] Synced " .. player.Name .. " rank code: " .. tostring(record.rank_code))
    end

    updateOverhead(player)
end

local function setupPlayer(player)
    player:SetAttribute("USMARankCode", "UNASSIGNED")
    player:SetAttribute("USMADisplayName", player.DisplayName)
    player:SetAttribute("USMADivisionName", "")
    player:SetAttribute("USMADivisionRank", "")
    player:SetAttribute("USMADivisionLogo", "")

    for _, attribute in ipairs({
        "USMARankCode",
        "USMADisplayName",
        "USMADivisionName",
        "USMADivisionRank",
        "USMADivisionLogo"
    }) do
        player:GetAttributeChangedSignal(attribute):Connect(function()
            updateOverhead(player)
        end)
    end

    player.CharacterAdded:Connect(function(character)
        character:WaitForChild("Head", 10)
        updateOverhead(player)
        task.spawn(syncRank, player)
    end)

    if player.Character then
        task.spawn(function()
            player.Character:WaitForChild("Head", 10)
            updateOverhead(player)
        end)
    end

    task.spawn(syncRank, player)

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
