import { NextRequest, NextResponse } from "next/server";
import { readStore, rankCatalog } from "@/lib/github-store";

export const runtime = "nodejs";

export async function GET(req: NextRequest) {
  const userId = req.nextUrl.searchParams.get("userId") || "";
  if (!/^\d{1,20}$/.test(userId)) {
    return NextResponse.json({ error: "A valid Roblox userId is required." }, { status: 400 });
  }

  try {
    const store = await readStore();
    const record = store.players.find(player => player.roblox_user_id === userId);

    if (!record) {
      return NextResponse.json({ found: false, userId }, {
        status: 404,
        headers: { "Cache-Control": "no-store, max-age=0" }
      });
    }

    const rank = rankCatalog().find(item => item.code === record.rank_code);
    const player = {
      ...record,
      division_name: record.subdivision_name ? `${record.division_name} / ${record.subdivision_name}` : record.division_name,
      rank_name: rank?.name || record.rank_name || record.rank_code,
      tier: rank?.tier || record.tier || "Unknown"
    };

    return NextResponse.json({ found: true, player }, {
      headers: { "Cache-Control": "no-store, max-age=0" }
    });
  } catch (error) {
    console.error("[USMA] Public rank API failed:", error);
    return NextResponse.json({ error: "Rank service is temporarily unavailable." }, { status: 503 });
  }
}
