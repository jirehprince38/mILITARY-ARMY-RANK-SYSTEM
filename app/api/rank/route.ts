import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId") || "";
  if (!/^\\d{1,20}$/.test(userId)) return NextResponse.json({ error: "A valid Roblox userId is required." }, { status: 400 });
  try {
    const sql = db();
    const rows = await sql`
      SELECT p.roblox_user_id, p.username, p.display_name, p.rank_code, r.name AS rank_name, r.tier
      FROM players p JOIN ranks r ON r.code = p.rank_code
      WHERE p.roblox_user_id = ${userId}
      LIMIT 1
    `;
    if (!rows.length) return NextResponse.json({ found: false, userId }, { status: 404 });
    return NextResponse.json({ found: true, player: rows[0] }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Rank service is not configured. Check the database setup." }, { status: 503 });
  }
}
