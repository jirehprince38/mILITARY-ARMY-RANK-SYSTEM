-- USMA Rank Overhead + Website API Sync
-- Place this Script in ServerScriptService.
-- Enable: Game Settings > Security > Allow HTTP Requests.

local HttpService = game:GetService("HttpService")
local Players = game:GetService("Players")

local API_BASE = "https://rank-systemv2.vercel.app"
local SYNC_INTERVAL = 60

local GOLD = Color3.fromRGB(218, 181, 112)
local DARK = Color3.fromRGB(13, 18, 25)
local WHITE = Color3.fromRGB(245, 247, 250)

local function updateOverhead(player)
    local character = player.Character
    if not character then return end

    local head = character:FindFirstChild("Head")
    if not head then return end

    local rankName = player:GetAttribute("USMARankName") or "Unassigned"
    local rankCode = player:GetAttribute("USMARankCode") or "UNASSIGNED"
    local displayName = player:GetAttribute("USMADisplayName") or player.DisplayName

    local gui = head:FindFirstChild("USMA_RankOverhead")
    if not gui then
        gui = Instance.new("BillboardGui")
        gui.Name = "USMA_RankOverhead"
        gui.Adornee = head
        gui.AlwaysOnTop = true
        gui.LightInfluence = 0
        gui.MaxDistance = 125
        gui.Size = UDim2.fromOffset(220, 58)
        gui.StudsOffset = Vector3.new(0, 3.1, 0)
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
        rank.Size = UDim2.new(1, -25, 0, 22)
        rank.Font = Enum.Font.GothamBold
        rank.TextColor3 = GOLD
        rank.TextSize = 16
        rank.TextTruncate = Enum.TextTruncate.AtEnd
        rank.TextXAlignment = Enum.TextXAlignment.Center
        rank.Parent = card

        local name = Instance.new("TextLabel")
        name.Name = "Name"
        name.BackgroundTransparency = 1
        name.Position = UDim2.fromOffset(17, 30)
        name.Size = UDim2.new(1, -25, 0, 19)
        name.Font = Enum.Font.GothamMedium
        name.TextColor3 = WHITE
        name.TextSize = 14
        name.TextTruncate = Enum.TextTruncate.AtEnd
        name.TextXAlignment = Enum.TextXAlignment.Center
        name.Parent = card
    end

    local card = gui:FindFirstChild("Card")
    if not card then return end
    local rankLabel = card:FindFirstChild("Rank")
    local nameLabel = card:FindFirstChild("Name")
    if rankLabel then
        rankLabel.Text = string.upper(rankName) .. " [" .. rankCode .. "]"
    end
    if nameLabel then
        nameLabel.Text = displayName .. "  •  @" .. player.Name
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

    if not data.found or not data.player then
        player:SetAttribute("USMARankCode", "UNASSIGNED")
        player:SetAttribute("USMARankName", "Unassigned")
        player:SetAttribute("USMADisplayName", player.DisplayName)
    else
        player:SetAttribute("USMARankCode", data.player.rank_code or "UNASSIGNED")
        player:SetAttribute("USMARankName", data.player.rank_name or "Unassigned")
        player:SetAttribute("USMADisplayName", data.player.display_name or data.player.username or player.DisplayName)
        print("[USMA] Synced " .. player.Name .. " as " .. tostring(data.player.rank_name))
    end

    updateOverhead(player)
end

local function setupPlayer(player)
    player:SetAttribute("USMARankCode", "UNASSIGNED")
    player:SetAttribute("USMARankName", "Unassigned")
    player:SetAttribute("USMADisplayName", player.DisplayName)

    for _, attribute in ipairs({"USMARankCode", "USMARankName", "USMADisplayName"}) do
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
