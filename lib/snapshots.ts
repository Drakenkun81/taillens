/**
 * Survival Tracker data — reads daily cohort snapshots written by
 * scripts/snapshot.mjs into data/snapshots/YYYY-MM-DD.json. SERVER ONLY.
 *
 * A cohort is the set of pools first seen on one UTC day. Survival readings
 * are only computed once a cohort is old enough (7 / 30 days); before that
 * the UI states plainly when the reading lands. Nothing is back-filled or
 * fabricated: if no snapshot exists for a day, there is no cohort for it.
 */
import type { CgPool } from "./types";
import { dexLabel } from "./pools";
import { num } from "./format";

export interface SnapshotPool {
  poolAddress: string;
  tokenAddress: string | null;
  dexId: string;
  reserveInUsd: number | null;
  createdAt: string | null;
  symbol: string | null;
}

export interface Cohort {
  day: string; // YYYY-MM-DD (UTC)
  source: string | null;
  pools: SnapshotPool[];
}

interface SnapshotFile {
  day?: string;
  source?: string;
  pools?: unknown[];
}

function normalizePool(raw: unknown): SnapshotPool | null {
  if (!raw || typeof raw !== "object") return null;
  const r = raw as Record<string, unknown>;
  // Normalized record written by snapshot.mjs
  if (typeof r.poolAddress === "string") {
    return {
      poolAddress: r.poolAddress,
      tokenAddress: (r.tokenAddress as string) ?? null,
      dexId: (r.dexId as string) ?? "unknown",
      reserveInUsd: num(r.reserveInUsd as number),
      createdAt: (r.createdAt as string) ?? null,
      symbol: (r.symbol as string) ?? null,
    };
  }
  // Raw CoinGecko pool object
  const p = raw as CgPool;
  if (p.attributes?.address) {
    const baseId = p.relationships?.base_token?.data?.id;
    return {
      poolAddress: p.attributes.address,
      tokenAddress: baseId
        ? baseId.startsWith("solana_")
          ? baseId.slice("solana_".length)
          : baseId
        : null,
      dexId: p.relationships?.dex?.data?.id ?? "unknown",
      reserveInUsd: num(p.attributes.reserve_in_usd),
      createdAt: p.attributes.pool_created_at,
      symbol: null,
    };
  }
  return null;
}

export function loadCohorts(): Cohort[] {
  try {
    const fs = require("fs") as typeof import("fs");
    const path = require("path") as typeof import("path");
    const dir = path.join(process.cwd(), "data", "snapshots");
    if (!fs.existsSync(dir)) return [];
    const files = fs
      .readdirSync(dir)
      .filter((f: string) => /^\d{4}-\d{2}-\d{2}\.json$/.test(f))
      .sort()
      .reverse();
    const cohorts: Cohort[] = [];
    for (const f of files) {
      try {
        const parsed = JSON.parse(
          fs.readFileSync(path.join(dir, f), "utf8"),
        ) as SnapshotFile;
        const pools = (parsed.pools ?? [])
          .map(normalizePool)
          .filter((p): p is SnapshotPool => p !== null);
        cohorts.push({
          day: parsed.day ?? f.replace(".json", ""),
          source: parsed.source ?? null,
          pools,
        });
      } catch {
        /* skip unreadable snapshot */
      }
    }
    return cohorts;
  } catch {
    return [];
  }
}

export interface DexBreakdown {
  dexId: string;
  dexName: string;
  count: number;
  medianReserveUsd: number | null;
}

export function cohortBreakdown(cohort: Cohort): DexBreakdown[] {
  const byDex = new Map<string, number[]>();
  for (const p of cohort.pools) {
    const arr = byDex.get(p.dexId) ?? [];
    if (p.reserveInUsd !== null) arr.push(p.reserveInUsd);
    byDex.set(p.dexId, arr);
  }
  const counts = new Map<string, number>();
  for (const p of cohort.pools)
    counts.set(p.dexId, (counts.get(p.dexId) ?? 0) + 1);
  return [...counts.entries()]
    .map(([dexId, count]) => {
      const reserves = (byDex.get(dexId) ?? []).sort((a, b) => a - b);
      const median = reserves.length
        ? reserves[Math.floor(reserves.length / 2)]
        : null;
      return { dexId, dexName: dexLabel(dexId), count, medianReserveUsd: median };
    })
    .sort((a, b) => b.count - a.count);
}

/** Age of a cohort in whole days (UTC day granularity). */
export function cohortAgeDays(day: string, now = new Date()): number {
  const start = new Date(`${day}T00:00:00Z`).getTime();
  const today = Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate());
  return Math.max(0, Math.floor((today - start) / 86400000));
}

export function addDays(day: string, days: number): string {
  const d = new Date(`${day}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}
