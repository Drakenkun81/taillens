import { NextResponse } from "next/server";
import { getNewPools } from "@/lib/coingecko";
import { errorResponse } from "@/lib/route";

/** GET /api/cg/new-pools?page=1 — newest Solana pools (Birth Radar feed). */
export async function GET(req: Request) {
  const page = Number(new URL(req.url).searchParams.get("page") ?? 1) || 1;
  try {
    return NextResponse.json(await getNewPools(page));
  } catch (e) {
    return errorResponse(e);
  }
}
