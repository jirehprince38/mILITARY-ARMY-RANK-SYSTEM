import { NextRequest, NextResponse } from "next/server";
import { rankCatalog, readStore, updateStore, type StoredPlayer } from "@/lib/github-store";
import { USME_RANK_TRACKS, getUSMERankCatalog } from "@/lib/divisions";

export const runtime = "nodejs";

function errorResponse(error: unknown, fallback: string) {
  const message = error instanceof Error ? error.message : fallback;
  if (message === "Player record not found.") return NextResponse.json({ error: message }, { status: 404 });
  if (message === "Already at the highest rank." || message === "Already at the lowest status.") {
    return NextResponse.json({ error: message }, { status: 409 });
  }
  console.error("[USMA] Personnel API failed:", error);
  return NextResponse.json({ error: message || fallback }, { status: 503 });
}

export async function GET() {
  try {
    const store = await readStore();
    const ranks = rankCatalog();
    const rankMap = new Map(ranks.map(rank => [rank.code, rank]));
    const players = [...store.players]
      .sort((a, b) => b.updated_at.localeCompare(a.updated_at))
      .slice(0, 250)
      .map(player => {
        const rank = rankMap.get(player.rank_code);
        return {
          ...player,
          rank_name: rank?.name || player.rank_name || player.rank_code,
          tier: rank?.tier || player.tier || "Unknown"
        };
      });

    return NextResponse.json({
      players,
      ranks,
      divisions: {
        USME: Object.entries(USME_RANK_TRACKS).map(([code, track]) => ({
          code,
          name: track.name,
          ranks: track.ranks.map(([rankCode, name]) => ({ code: rankCode, name }))
        }))
      }
    }, { headers: { "Cache-Control": "no-store, max-age=0" } });
  } catch (error) {
    return errorResponse(error, "GitHub storage unavailable. Check the server environment variables.");
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const action = body.action;
  const ranks = rankCatalog();

  if (action === "promote" || action === "demote") {
    const userId = String(body.userId || "");
    if (!/^\\d{1,20}$/.test(userId)) {
      return NextResponse.json({ error: "Invalid Roblox UserId." }, { status: 400 });
    }

    let changedPlayer: StoredPlayer | undefined;
    try {
      await updateStore(store => {
        const player = store.players.find(item => item.roblox_user_id === userId);
        if (!player) throw new Error("Player record not found.");

        const currentOrder = ranks.find(rank => rank.code === player.rank_code)?.sort_order;
        if (currentOrder === undefined) throw new Error("Player has an unknown rank code.");

        const nextOrder = currentOrder + (action === "promote" ? 1 : -1);
        const nextRank = ranks.find(rank => rank.sort_order === nextOrder);
        if (!nextRank) {
          throw new Error(action === "promote" ? "Already at the highest rank." : "Already at the lowest status.");
        }

        const oldCode = player.rank_code;
        player.rank_code = nextRank.code;
        player.rank_name = nextRank.name;
        player.tier = nextRank.tier;
        if (nextRank.code === "CIVILIAN") {
          player.division_name = "USAF";
          player.subdivision_name = null;
          player.division_rank = null;
          player.division_logo = null;
        } else if (oldCode === "CIVILIAN") {
          player.division_name = "USMA";
          player.subdivision_name = null;
          player.division_rank = null;
          player.division_logo = null;
        }
        player.updated_at = new Date().toISOString();
        player.updated_by = "dashboard-admin";

        store.audit.push({
          roblox_user_id: userId,
          username: player.username,
          old_rank_code: oldCode,
          new_rank_code: nextRank.code,
          changed_by: "dashboard-admin",
          changed_at: player.updated_at
        });
        changedPlayer = { ...player };
      });

      if (!changedPlayer) throw new Error("Rank update did not complete.");
      return NextResponse.json({
        ok: true,
        player: {
          username: changedPlayer.username,
          rankCode: changedPlayer.rank_code,
          rankName: changedPlayer.rank_name,
          divisionName: changedPlayer.division_name,
          subdivisionName: changedPlayer.subdivision_name || null,
          divisionRank: changedPlayer.division_rank || null
        }
      }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      return errorResponse(error, "Could not change rank. Check GitHub storage configuration.");
    }
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const displayNameInput = typeof body.displayName === "string" ? body.displayName.trim() : "";
  const rankCode = typeof body.rankCode === "string" ? body.rankCode.trim().toUpperCase() : "CIVILIAN";
  const requestedDivision = typeof body.divisionName === "string" ? body.divisionName.trim().toUpperCase() : "";
  const requestedTrack = typeof body.subdivisionName === "string" ? body.subdivisionName.trim().toUpperCase() : "MAIN";
  const divisionRankCode = typeof body.divisionRankCode === "string" ? body.divisionRankCode.trim().toUpperCase() : "";
  const divisionRank = typeof body.divisionRank === "string" ? body.divisionRank.trim() : "";
  const divisionLogo = typeof body.divisionLogo === "string" ? body.divisionLogo.trim() : "";
  const selectedRank = ranks.find(rank => rank.code === rankCode);

  let divisionName = requestedDivision || (rankCode === "CIVILIAN" ? "USAF" : "USMA");
  let subdivisionName: string | null = null;
  let resolvedDivisionRank: string | null = divisionRank || null;

  if (!/^[A-Za-z0-9_]{3,20}$/.test(username) || !selectedRank) {
    return NextResponse.json({ error: "Enter a valid Roblox username and rank." }, { status: 400 });
  }

  if (!["USAF", "USMA", "USME"].includes(divisionName)) {
    return NextResponse.json({ error: "Choose a valid division." }, { status: 400 });
  }

  if (divisionName === "USME") {
    const track = USME_RANK_TRACKS[requestedTrack as keyof typeof USME_RANK_TRACKS];
    if (!track) return NextResponse.json({ error: "Choose a valid USME rank track." }, { status: 400 });
    const selectedDivisionRank = getUSMERankCatalog().find(rank =>
      rank.track_code === requestedTrack && rank.code === divisionRankCode
    );
    if (!selectedDivisionRank) {
      return NextResponse.json({ error: "Choose a valid rank for the selected USME section." }, { status: 400 });
    }
    subdivisionName = requestedTrack === "MAIN" ? null : requestedTrack;
    resolvedDivisionRank = `${selectedDivisionRank.name} (${selectedDivisionRank.code})`;
  } else {
    subdivisionName = null;
    resolvedDivisionRank = divisionRank || null;
  }

  if (displayNameInput.length > 40 || divisionName.length > 50 || (resolvedDivisionRank || "").length > 100 || divisionLogo.length > 300) {
    return NextResponse.json({ error: "One of the name or division fields is too long." }, { status: 400 });
  }
  if (divisionLogo && !/^(rbxassetid:\\/\\/\\d+|https:\\/\\/)/i.test(divisionLogo)) {
    return NextResponse.json({ error: "Division logo must be an rbxassetid:// or HTTPS image reference." }, { status: 400 });
  }

  try {
    const lookup = await fetch("https://users.roblox.com/v1/usernames/users", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: true }),
      cache: "no-store"
    });
    if (!lookup.ok) {
      return NextResponse.json({ error: "Roblox username lookup failed. Try again." }, { status: 502 });
    }
    const lookupData = await lookup.json();
    const account = lookupData.data?.[0];
    if (!account?.id) {
      return NextResponse.json({ error: "Roblox username not found." }, { status: 404 });
    }

    const userId = String(account.id);
    const displayName = displayNameInput || account.displayName || account.name;
    let savedPlayer: StoredPlayer | undefined;

    await updateStore(store => {
      const previous = store.players.find(player => player.roblox_user_id === userId);
      const now = new Date().toISOString();
      const player: StoredPlayer = {
        roblox_user_id: userId,
        username: account.name,
        display_name: displayName,
        rank_code: rankCode,
        rank_name: selectedRank.name,
        tier: selectedRank.tier,
        division_name: divisionName,
        subdivision_name: subdivisionName,
        division_rank: resolvedDivisionRank,
        division_logo: divisionLogo || null,
        updated_at: now,
        updated_by: "dashboard-admin"
      };

      if (previous) {
        const oldCode = previous.rank_code;
        Object.assign(previous, player);
        savedPlayer = { ...previous };
        store.audit.push({
          roblox_user_id: userId,
          username: account.name,
          old_rank_code: oldCode,
          new_rank_code: rankCode,
          changed_by: "dashboard-admin",
          changed_at: now
        });
      } else {
        store.players.push(player);
        savedPlayer = { ...player };
        store.audit.push({
          roblox_user_id: userId,
          username: account.name,
          old_rank_code: null,
          new_rank_code: rankCode,
          changed_by: "dashboard-admin",
          changed_at: now
        });
      }
    });

    if (!savedPlayer) throw new Error("Personnel record was not saved.");
    return NextResponse.json({
      ok: true,
      player: {
        userId: Number(savedPlayer.roblox_user_id),
        username: savedPlayer.username,
        displayName: savedPlayer.display_name,
        rankCode: savedPlayer.rank_code,
        rankName: savedPlayer.rank_name,
        divisionName: savedPlayer.division_name,
        subdivisionName: savedPlayer.subdivision_name,
        divisionRank: savedPlayer.division_rank
      }
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    return errorResponse(error, "Could not save player. Check GitHub storage configuration.");
  }
}
