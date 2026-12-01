import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId") || "";
  if (!/^\d{1,20}$/.test(userId)) {
    return NextResponse.json({ error: "A valid Roblox userId is required." }, { status: 400 });
  }

  try {
    const sql = db();
    const rows = await sql`
      SELECT
        p.roblox_user_id,
        p.username,
        p.display_name,
        p.rank_code,
        COALESCE(r.name, CASE WHEN p.rank_code = 'CIVILIAN' THEN 'Civilian' ELSE p.rank_code END) AS rank_name,
        COALESCE(r.tier, CASE WHEN p.rank_code = 'CIVILIAN' THEN 'Pre-Enlistment' ELSE 'Unknown' END) AS tier,
        p.division_name,
        p.division_rank,
        p.division_logo
      FROM players p
      LEFT JOIN ranks r ON r.code = p.rank_code
      WHERE p.roblox_user_id = ${userId}
      LIMIT 1
    `;

    if (!rows.length) {
      return NextResponse.json({ found: false, userId }, {
        status: 404,
        headers: { "Cache-Control": "no-store" }
      });
    }

    return NextResponse.json({ found: true, player: rows[0] }, {
      headers: { "Cache-Control": "no-store, max-age=0" }
    });
  } catch (error) {
    console.error("[USMA] Public rank API failed:", error);
    return NextResponse.json({ error: "Rank service is not configured. Check the database setup." }, { status: 503 });
  }
}
