import { NextResponse } from "next/server";
import { solanaTokenPrices } from "@/lib/coingecko";

/**
 * Example server-side proxy route: SOL price via CoinGecko onchain simple price.
 * The API key stays on the server; the browser only sees the JSON response.
 * GET /api/cg/sol-price
 */
export async function GET() {
  try {
    const data = await solanaTokenPrices([
      "So11111111111111111111111111111111111111112", // wSOL
    ]);
    return NextResponse.json(data);
  } catch (e) {
    return NextResponse.json(
      { error: e instanceof Error ? e.message : "upstream error" },
      { status: 502 },
    );
  }
}
