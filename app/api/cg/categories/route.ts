import { NextResponse } from "next/server";
import { getCategories } from "@/lib/coingecko";
import { errorResponse } from "@/lib/route";

/** GET /api/cg/categories — coin categories with market data. */
export async function GET() {
  try {
    return NextResponse.json(await getCategories());
  } catch (e) {
    return errorResponse(e);
  }
}
