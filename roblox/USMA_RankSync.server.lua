-- USMA Premium Rank Overhead + API Sync
-- Place this Script in ServerScriptService.
-- Enable: Game Settings > Security > Allow HTTP Requests.
-- Replace API_BASE with your deployed Vercel project URL.

local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")

local API_BASE = "https://YOUR-PROJECT.vercel.app"
local SYNC_INTERVAL = 60

local GOLD = Color3.fromRGB(218, 181, 112)
local DARK = Color3.fromRGB(13, 18, 25)
local WHITE = Color3.fromRGB(245, 247, 250)
local MUTED = Color3.fromRGB(174, 184, 197)

local function updateOverhead(player)
    local character = player.Character
    if not character then return end

    local head = character:FindFirstChild("Head")
    if not head then return end

    local rankName = player:GetAttribute("USMARankName") or "Unassigned"
    local rankCode = player:GetAttribute("USMARankCode") or "UNASSIGNED"

    local gui = head:FindFirstChild("USMA_RankOverhead")
    if not gui then
        gui = Instance.new("BillboardGui")
        gui.Name = "USMA_RankOverhead"
        gui.Adornee = head
        gui.AlwaysOnTop = true
        gui.LightInfluence = 0
        gui.MaxDistance = 125
        gui.Size = UDim2.fromOffset(230, 76)
        gui.StudsOffset = Vector3.new(0, 3.15, 0)
        gui.Parent = head

        local card = Instance.new("Frame")
        card.Name = "Card"
        card.Size = UDim2.fromScale(1, 1)
        card.BackgroundColor3 = DARK
        card.BackgroundTransparency = 0.12
        card.BorderSizePixel = 0
        card.Parent = gui

        local corner = Instance.new("UICorner")
        corner.CornerRadius = UDim.new(0, 8)
        corner.Parent = card

        local outline = Instance.new("UIStroke")
        outline.Color = GOLD
        outline.Thickness = 1.25
        outline.Transparency = 0.12
        outline.Parent = card

        local accent = Instance.new("Frame")
        accent.Name = "GoldAccent"
        accent.Size = UDim2.new(0, 3, 1, -14)
        accent.Position = UDim2.fromOffset(8, 7)
        accent.BackgroundColor3 = GOLD
        accent.BorderSizePixel = 0
        accent.Parent = card

        local rank = Instance.new("TextLabel")
        rank.Name = "Rank"
        rank.BackgroundTransparency = 1
        rank.Position = UDim2.fromOffset(17, 5)
        rank.Size = UDim2.new(1, -25, 0, 25)
        rank.Font = Enum.Font.GothamBold
        rank.TextColor3 = GOLD
        rank.TextScaled = true
        rank.TextXAlignment = Enum.TextXAlignment.Center
        rank.Parent = card
        local rankLimit = Instance.new("UITextSizeConstraint")
        rankLimit.MinTextSize = 11
        rankLimit.MaxTextSize = 18
        rankLimit.Parent = rank

        local username = Instance.new("TextLabel")
        username.Name = "Username"
        username.BackgroundTransparency = 1
        username.Position = UDim2.fromOffset(17, 29)
        username.Size = UDim2.new(1, -25, 0, 21)
        username.Font = Enum.Font.GothamMedium
        username.TextColor3 = WHITE
        username.TextScaled = true
        username.TextXAlignment = Enum.TextXAlignment.Center
        username.Parent = card
        local usernameLimit = Instance.new("UITextSizeConstraint")
        usernameLimit.MinTextSize = 10
        usernameLimit.MaxTextSize = 15
        usernameLimit.Parent = username

        local unit = Instance.new("TextLabel")
        unit.Name = "Unit"
        unit.BackgroundTransparency = 1
        unit.Position = UDim2.fromOffset(17, 51)
        unit.Size = UDim2.new(1, -25, 0, 16)
        unit.Font = Enum.Font.GothamBold
        unit.Text = "U N I T E D   S T A T E S   M I L I T A R Y   A C A D E M Y"
        unit.TextColor3 = MUTED
        unit.TextScaled = true
        unit.TextXAlignment = Enum.TextXAlignment.Center
        unit.Parent = card
        local unitLimit = Instance.new("UITextSizeConstraint")
        unitLimit.MinTextSize = 6
        unitLimit.MaxTextSize = 9
        unitLimit.Parent = unit
    end

    local card = gui:FindFirstChild("Card")
    if not card then return end
    local rankLabel = card:FindFirstChild("Rank")
    local usernameLabel = card:FindFirstChild("Username")
    if rankLabel then rankLabel.Text = string.upper(rankName) .. "  [" .. rankCode .. "]" end
    if usernameLabel then usernameLabel.Text = player.DisplayName .. "  •  @" .. player.Name end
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

    if not data.found or not data.player then
        player:SetAttribute("USMARankCode", "UNASSIGNED")
        player:SetAttribute("USMARankName", "Unassigned")
    else
        player:SetAttribute("USMARankCode", data.player.rank_code)
        player:SetAttribute("USMARankName", data.player.rank_name)
        print("[USMA] Synced " .. player.Name .. " as " .. data.player.rank_name)
    end

    updateOverhead(player)
end

local function setupPlayer(player)
    player:SetAttribute("USMARankCode", "UNASSIGNED")
    player:SetAttribute("USMARankName", "Unassigned")

    player:GetAttributeChangedSignal("USMARankCode"):Connect(function()
        updateOverhead(player)
    end)
    player:GetAttributeChangedSignal("USMARankName"):Connect(function()
        updateOverhead(player)
    end)

    player.CharacterAdded:Connect(function()
        local character = player.Character
        if character then
            character:WaitForChild("Head", 10)
            updateOverhead(player)
        end
        task.spawn(syncRank, player)
    end)

    if player.Character then
        task.spawn(function()
            player.Character:WaitForChild("Head", 10)
            updateOverhead(player)
        end)
    end

    task.spawn(syncRank, player)

    -- Refresh from the dashboard periodically so promotions/demotions update in-game.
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
