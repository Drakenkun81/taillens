import { NextResponse } from "next/server";
import { CgError } from "./coingecko";

/** Uniform error body for the /api/cg/* proxy routes. */
export function errorResponse(e: unknown): NextResponse {
  if (e instanceof CgError) {
    return NextResponse.json(
      { error: e.message, needsKey: e.needsKey },
      { status: e.status === 429 ? 429 : 502 },
    );
  }
  return NextResponse.json(
    { error: e instanceof Error ? e.message : "upstream error" },
    { status: 502 },
  );
}
