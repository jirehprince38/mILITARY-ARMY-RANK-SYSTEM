import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { RANKS } from "@/lib/ranks";

export async function GET() {
  try {
    const sql = db();
    await sql`
      INSERT INTO ranks (code, name, tier, sort_order)
      VALUES ('CIVILIAN', 'Civilian', 'Pre-Enlistment', 0)
      ON CONFLICT (code) DO UPDATE SET
        name = EXCLUDED.name, tier = EXCLUDED.tier, sort_order = EXCLUDED.sort_order
    `;

    for (const [index, rank] of RANKS.entries()) {
      await sql`
        INSERT INTO ranks (code, name, tier, sort_order)
        VALUES (${rank[0]}, ${rank[1]}, ${rank[2]}, ${index + 1})
        ON CONFLICT (code) DO UPDATE SET
          name = EXCLUDED.name, tier = EXCLUDED.tier, sort_order = EXCLUDED.sort_order
      `;
    }

    const players = await sql`
      SELECT p.roblox_user_id, p.username, p.display_name, p.rank_code,
             COALESCE(r.name, p.rank_code) AS rank_name,
             COALESCE(r.tier, 'Unknown') AS tier,
             p.division_name, p.division_rank, p.division_logo, p.updated_at
      FROM players p
      LEFT JOIN ranks r ON r.code = p.rank_code
      ORDER BY p.updated_at DESC LIMIT 250
    `;
    const ranks = await sql`SELECT code, name, tier, sort_order FROM ranks ORDER BY sort_order`;
    return NextResponse.json({ players, ranks }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[USMA] Admin roster GET failed:", error);
    return NextResponse.json({ error: "Database unavailable. Run database/schema.sql and configure DATABASE_URL." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  const body = await req.json().catch(() => ({}));
  const action = body.action;

  if (action === "promote" || action === "demote") {
    const userId = String(body.userId || "");
    if (!/^\d{1,20}$/.test(userId)) {
      return NextResponse.json({ error: "Invalid Roblox UserId." }, { status: 400 });
    }

    try {
      const sql = db();
      const current = await sql`
        SELECT p.username, p.rank_code, r.sort_order
        FROM players p
        JOIN ranks r ON r.code = p.rank_code
        WHERE p.roblox_user_id = ${userId}
        LIMIT 1
      `;
      if (!current.length) {
        return NextResponse.json({ error: "Player record not found." }, { status: 404 });
      }

      // Sort order ascends from CIVILIAN (0) through GA (28).
      const nextOrder = Number(current[0].sort_order) + (action === "promote" ? 1 : -1);
      const next = await sql`
        SELECT code, name FROM ranks WHERE sort_order = ${nextOrder} LIMIT 1
      `;
      if (!next.length) {
        return NextResponse.json({
          error: action === "promote" ? "Already at the highest rank." : "Already at the lowest status."
        }, { status: 409 });
      }

      const nextCode = String(next[0].code);
      const nextDivision = nextCode === "CIVILIAN" ? "USAF" : "USMA";
      const divisionChanged = (current[0].rank_code === "CIVILIAN") !== (nextCode === "CIVILIAN");

      await sql`
        UPDATE players
        SET rank_code = ${nextCode},
            division_name = ${nextDivision},
            division_rank = CASE WHEN ${divisionChanged} THEN NULL ELSE division_rank END,
            division_logo = CASE WHEN ${divisionChanged} THEN NULL ELSE division_logo END,
            updated_at = NOW(),
            updated_by = 'dashboard-admin'
        WHERE roblox_user_id = ${userId}
      `;

      await sql`
        INSERT INTO rank_audit (roblox_user_id, username, old_rank_code, new_rank_code, changed_by)
        VALUES (${userId}, ${current[0].username}, ${current[0].rank_code}, ${nextCode}, 'dashboard-admin')
      `;

      return NextResponse.json({
        ok: true,
        player: {
          username: current[0].username,
          rankCode: nextCode,
          rankName: next[0].name,
          divisionName: nextDivision
        }
      }, { headers: { "Cache-Control": "no-store" } });
    } catch (error) {
      console.error("[USMA] Promote/demote failed:", error);
      return NextResponse.json({ error: "Could not change rank. Check database setup." }, { status: 503 });
    }
  }

  const username = typeof body.username === "string" ? body.username.trim() : "";
  const displayNameInput = typeof body.displayName === "string" ? body.displayName.trim() : "";
  const rankCode = typeof body.rankCode === "string" ? body.rankCode.trim().toUpperCase() : "CIVILIAN";
  const requestedDivision = typeof body.divisionName === "string" ? body.divisionName.trim() : "";
  const divisionRank = typeof body.divisionRank === "string" ? body.divisionRank.trim() : "";
  const divisionLogo = typeof body.divisionLogo === "string" ? body.divisionLogo.trim() : "";
  const divisionName = requestedDivision || (rankCode === "CIVILIAN" ? "USAF" : "USMA");

  if (!/^[A-Za-z0-9_]{3,20}$/.test(username) || !/^[A-Z0-9]{2,8}$/.test(rankCode)) {
    return NextResponse.json({ error: "Enter a valid Roblox username and rank." }, { status: 400 });
  }
  if (displayNameInput.length > 40 || divisionName.length > 50 || divisionRank.length > 60 || divisionLogo.length > 300) {
    return NextResponse.json({ error: "One of the name or division fields is too long." }, { status: 400 });
  }
  if (divisionLogo && !/^(rbxassetid:\/\/\d+|https:\/\/)/i.test(divisionLogo)) {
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

    const sql = db();
    const validRank = await sql`SELECT code FROM ranks WHERE code = ${rankCode} LIMIT 1`;
    if (!validRank.length) {
      return NextResponse.json({ error: "Unknown rank code." }, { status: 400 });
    }

    const previous = await sql`
      SELECT rank_code FROM players WHERE roblox_user_id = ${String(account.id)} LIMIT 1
    `;
    const displayName = displayNameInput || account.displayName || account.name;

    await sql`
      INSERT INTO players (
        roblox_user_id, username, display_name, rank_code,
        division_name, division_rank, division_logo, updated_at, updated_by
      )
      VALUES (
        ${String(account.id)}, ${account.name}, ${displayName}, ${rankCode},
        ${divisionName}, ${divisionRank || null}, ${divisionLogo || null},
        NOW(), 'dashboard-admin'
      )
      ON CONFLICT (roblox_user_id) DO UPDATE SET
        username = EXCLUDED.username,
        display_name = EXCLUDED.display_name,
        rank_code = EXCLUDED.rank_code,
        division_name = EXCLUDED.division_name,
        division_rank = EXCLUDED.division_rank,
        division_logo = EXCLUDED.division_logo,
        updated_at = NOW(),
        updated_by = 'dashboard-admin'
    `;

    await sql`
      INSERT INTO rank_audit (roblox_user_id, username, old_rank_code, new_rank_code, changed_by)
      VALUES (${String(account.id)}, ${account.name}, ${previous[0]?.rank_code || null}, ${rankCode}, 'dashboard-admin')
    `;

    return NextResponse.json({
      ok: true,
      player: {
        userId: account.id,
        username: account.name,
        displayName,
        rankCode,
        rankName: validRank[0].name,
        divisionName
      }
    }, { headers: { "Cache-Control": "no-store" } });
  } catch (error) {
    console.error("[USMA] Save player failed:", error);
    return NextResponse.json({ error: "Could not save player. Check database setup and server logs." }, { status: 503 });
  }
}
