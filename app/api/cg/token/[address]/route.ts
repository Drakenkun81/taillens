import { NextResponse } from "next/server";
import { getTokenInfo, getTokenPools } from "@/lib/coingecko";

/**
 * GET /api/cg/token/[address] — token info + its pools.
 * Partial failures are reported per-section instead of failing the whole
 * response, so the detail page can show what the API did return.
 */
export async function GET(
  _req: Request,
  { params }: { params: Promise<{ address: string }> },
) {
  const { address } = await params;
  const [info, pools] = await Promise.allSettled([
    getTokenInfo(address),
    getTokenPools(address),
  ]);
  return NextResponse.json({
    info: info.status === "fulfilled" ? info.value.data : null,
    infoError:
      info.status === "rejected"
        ? info.reason instanceof Error
          ? info.reason.message
          : "info unavailable"
        : null,
    pools: pools.status === "fulfilled" ? pools.value : null,
    poolsError:
      pools.status === "rejected"
        ? pools.reason instanceof Error
          ? pools.reason.message
          : "pools unavailable"
        : null,
  });
}
