import { NextRequest, NextResponse } from "next/server";
import { isAdmin } from "@/lib/session";
import { db } from "@/lib/db";

export async function GET() {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  try {
    const sql = db();
    const players = await sql`
      SELECT p.roblox_user_id, p.username, p.display_name, p.rank_code, r.name AS rank_name, r.tier, p.updated_at
      FROM players p JOIN ranks r ON r.code = p.rank_code
      ORDER BY p.updated_at DESC LIMIT 250
    `;
    const ranks = await sql`SELECT code, name, tier, sort_order FROM ranks ORDER BY sort_order`;
    return NextResponse.json({ players, ranks });
  } catch {
    return NextResponse.json({ error: "Database unavailable. Run database/schema.sql and configure DATABASE_URL." }, { status: 503 });
  }
}

export async function POST(req: NextRequest) {
  if (!(await isAdmin())) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });
  const body = await req.json().catch(() => ({}));
  const username = typeof body.username === "string" ? body.username.trim() : "";
  const rankCode = typeof body.rankCode === "string" ? body.rankCode.trim().toUpperCase() : "";
  if (!/^[A-Za-z0-9_]{3,20}$/.test(username) || !/^[A-Z0-9]{2,4}$/.test(rankCode)) {
    return NextResponse.json({ error: "Enter a valid Roblox username and rank." }, { status: 400 });
  }

  try {
    const lookup = await fetch("https://users.roblox.com/v1/usernames/users", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ usernames: [username], excludeBannedUsers: true }),
      cache: "no-store"
    });
    if (!lookup.ok) return NextResponse.json({ error: "Roblox username lookup failed. Try again." }, { status: 502 });
    const lookupData = await lookup.json();
    const account = lookupData.data?.[0];
    if (!account?.id) return NextResponse.json({ error: "Roblox username not found." }, { status: 404 });

    const sql = db();
    const validRank = await sql`SELECT code FROM ranks WHERE code = ${rankCode} LIMIT 1`;
    if (!validRank.length) return NextResponse.json({ error: "Unknown rank code." }, { status: 400 });

    const previous = await sql`SELECT rank_code FROM players WHERE roblox_user_id = ${String(account.id)} LIMIT 1`;
    await sql`
      INSERT INTO players (roblox_user_id, username, display_name, rank_code, updated_at, updated_by)
      VALUES (${String(account.id)}, ${account.name}, ${account.displayName || account.name}, ${rankCode}, NOW(), 'dashboard-admin')
      ON CONFLICT (roblox_user_id) DO UPDATE SET
        username = EXCLUDED.username, display_name = EXCLUDED.display_name,
        rank_code = EXCLUDED.rank_code, updated_at = NOW(), updated_by = 'dashboard-admin'
    `;
    await sql`
      INSERT INTO rank_audit (roblox_user_id, username, old_rank_code, new_rank_code, changed_by)
      VALUES (${String(account.id)}, ${account.name}, ${previous[0]?.rank_code || null}, ${rankCode}, 'dashboard-admin')
    `;
    return NextResponse.json({ ok: true, player: { userId: account.id, username: account.name, displayName: account.displayName, rankCode } });
  } catch {
    return NextResponse.json({ error: "Could not save rank. Check database setup." }, { status: 503 });
  }
}
