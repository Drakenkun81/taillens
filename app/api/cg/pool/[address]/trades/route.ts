import { NextResponse } from "next/server";
import { getPoolTrades } from "@/lib/coingecko";
import { errorResponse } from "@/lib/route";

/** GET /api/cg/pool/[address]/trades — most recent trades in the pool. */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ address: string }> },
) {
  const { address } = await params;
  try {
    return NextResponse.json(await getPoolTrades(address));
  } catch (e) {
    return errorResponse(e);
  }
}
