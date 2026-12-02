import { NextResponse } from "next/server";
import { getTrendingPools } from "@/lib/coingecko";
import { errorResponse } from "@/lib/route";

/** GET /api/cg/trending — trending Solana pools. */
export async function GET() {
  try {
    return NextResponse.json(await getTrendingPools());
  } catch (e) {
    return errorResponse(e);
  }
}
