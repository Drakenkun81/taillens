import { NextResponse } from "next/server";
import { getPoolOhlcv } from "@/lib/coingecko";
import { errorResponse } from "@/lib/route";

/** GET /api/cg/pool/[address]/ohlcv?timeframe=hour&aggregate=1&limit=100 */
export async function GET(
  req: Request,
  { params }: { params: Promise<{ address: string }> },
) {
  const { address } = await params;
  const sp = new URL(req.url).searchParams;
  const tfRaw = sp.get("timeframe") ?? "hour";
  const timeframe = (["minute", "hour", "day"].includes(tfRaw)
    ? tfRaw
    : "hour") as "minute" | "hour" | "day";
  const aggregate = Number(sp.get("aggregate") ?? 1) || 1;
  const limit = Math.min(Number(sp.get("limit") ?? 100) || 100, 1000);
  try {
    return NextResponse.json(
      await getPoolOhlcv(address, timeframe, aggregate, limit),
    );
  } catch (e) {
    return errorResponse(e);
  }
}
