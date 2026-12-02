/**
 * Pool display model + anomaly flags.
 *
 * Every flag is computed from real API fields and carries its raw numbers in
 * `detail`. When the API does not provide the underlying field, the flag is
 * omitted entirely — nothing is estimated or fabricated.
 */
import type { CgIncluded, CgPool, CgTokenInfo } from "./types";
import { num } from "./format";

export interface Flag {
  kind: string;
  label: string;
  detail: string;
  severity: "high" | "med" | "low";
}

export interface PoolView {
  poolAddress: string;
  name: string;
  baseTokenAddress: string | null;
  baseSymbol: string;
  baseName: string;
  quoteSymbol: string;
  dexId: string;
  dexName: string;
  createdAt: string | null;
  priceUsd: number | null;
  reserveUsd: number | null;
  fdvUsd: number | null;
  volumeH1: number | null;
  volumeH24: number | null;
  changeH1: number | null;
  changeH24: number | null;
  buysH1: number | null;
  sellsH1: number | null;
  flags: Flag[];
}

const DEX_LABELS: Record<string, string> = {
  "pump-fun": "Pump.fun",
  "pump-fun-amm": "Pump.fun AMM",
  pumpswap: "PumpSwap",
  "letsbonk-fun": "LetsBonk.fun",
  raydium: "Raydium",
  "raydium-amm": "Raydium AMM",
  "raydium-clmm": "Raydium CLMM",
  "raydium-cpmm": "Raydium CPMM",
  meteora: "Meteora",
  "meteora-dlmm": "Meteora DLMM",
  "meteora-damm-v2": "Meteora DAMM v2",
  "meteora-pools": "Meteora",
  orca: "Orca",
  lifinity: "Lifinity",
  fluxbeam: "FluxBeam",
  "moonshot-app": "Moonshot",
  "virtuals-solana": "Virtuals",
};

export function dexLabel(dexId: string, apiName?: string): string {
  return DEX_LABELS[dexId] || apiName || dexId;
}

function includedById(included: CgIncluded[] | undefined) {
  const map = new Map<string, CgIncluded>();
  for (const item of included ?? []) map.set(item.id, item);
  return map;
}

function tokenAddrFromId(id: string | undefined): string | null {
  if (!id) return null;
  return id.startsWith("solana_") ? id.slice("solana_".length) : id;
}

/** Anomaly flags computed from a single pool's own API fields. */
export function computePoolFlags(p: CgPool): Flag[] {
  const a = p.attributes;
  const flags: Flag[] = [];
  const reserve = num(a.reserve_in_usd);
  const volH1 = num(a.volume_usd?.h1);
  const volH24 = num(a.volume_usd?.h24);
  const chgH1 = num(a.price_change_percentage?.h1);
  const txH1 = a.transactions?.h1;

  if (reserve !== null && reserve > 0 && volH24 !== null) {
    const ratio = volH24 / reserve;
    if (ratio >= 3) {
      flags.push({
        kind: "turnover",
        label: "Extreme turnover",
        detail: `24h volume is ${ratio.toFixed(1)}× the pool's liquidity`,
        severity: ratio >= 10 ? "high" : "med",
      });
    }
  }

  if (volH1 !== null && volH24 !== null && volH24 > 0) {
    const avgHour = volH24 / 24;
    if (avgHour > 0 && volH1 >= 4 * avgHour && volH1 >= 1000) {
      flags.push({
        kind: "volume-spike",
        label: "Volume spike",
        detail: `last hour $${Math.round(volH1).toLocaleString()} vs $${Math.round(avgHour).toLocaleString()} average hour (${(volH1 / avgHour).toFixed(1)}×)`,
        severity: "med",
      });
    }
  }

  if (reserve !== null && reserve > 0 && reserve < 1000) {
    flags.push({
      kind: "thin-liquidity",
      label: "Thin liquidity",
      detail: `only $${Math.round(reserve).toLocaleString()} in the pool`,
      severity: "med",
    });
  }

  if (chgH1 !== null && Math.abs(chgH1) >= 50) {
    flags.push({
      kind: "extreme-move",
      label: "Extreme 1h move",
      detail: `${chgH1 > 0 ? "+" : ""}${chgH1.toFixed(0)}% in the last hour`,
      severity: Math.abs(chgH1) >= 200 ? "high" : "med",
    });
  }

  if (txH1 && txH1.sells >= 10 && txH1.sells > 3 * Math.max(txH1.buys, 0)) {
    flags.push({
      kind: "sell-pressure",
      label: "Sell pressure",
      detail: `${txH1.sells} sells vs ${txH1.buys} buys in the last hour`,
      severity: "med",
    });
  }

  return flags;
}

/** Flags that need token-info fields (holders, authorities, honeypot). */
export function computeTokenFlags(info: CgTokenInfo): Flag[] {
  const a = info.attributes;
  const flags: Flag[] = [];

  const top10 = num(a.holders?.distribution_percentage?.top_10);
  if (top10 !== null && top10 !== undefined && top10 > 50) {
    flags.push({
      kind: "holder-concentration",
      label: "Concentrated holders",
      detail: `top 10 wallets hold ${top10.toFixed(1)}% of supply`,
      severity: top10 > 80 ? "high" : "med",
    });
  }

  if (a.is_honeypot === true) {
    flags.push({
      kind: "honeypot",
      label: "Honeypot reported",
      detail: "the API flags this token as a honeypot",
      severity: "high",
    });
  }

  if (a.mint_authority) {
    flags.push({
      kind: "mint-authority",
      label: "Mint authority active",
      detail: "new supply can still be minted",
      severity: "low",
    });
  }

  if (a.freeze_authority) {
    flags.push({
      kind: "freeze-authority",
      label: "Freeze authority active",
      detail: "token accounts can be frozen by the authority",
      severity: "low",
    });
  }

  const dev = num(a.developer_holding_percentage);
  if (dev !== null && dev > 10) {
    flags.push({
      kind: "dev-holding",
      label: "Large dev holding",
      detail: `developer holds ${dev.toFixed(1)}% of supply`,
      severity: "med",
    });
  }

  return flags;
}

export function poolView(pool: CgPool, included?: CgIncluded[]): PoolView {
  const a = pool.attributes;
  const inc = includedById(included);
  const baseId = pool.relationships?.base_token?.data?.id;
  const quoteId = pool.relationships?.quote_token?.data?.id;
  const dexId = pool.relationships?.dex?.data?.id ?? "unknown";
  const baseInc = baseId ? inc.get(baseId) : undefined;
  const quoteInc = quoteId ? inc.get(quoteId) : undefined;
  const dexInc = inc.get(dexId);
  const nameParts = a.name?.split("/") ?? [];
  const txH1 = a.transactions?.h1;

  return {
    poolAddress: a.address,
    name: a.name,
    baseTokenAddress: tokenAddrFromId(baseId),
    baseSymbol:
      baseInc?.attributes?.symbol || nameParts[0]?.trim() || "—",
    baseName: baseInc?.attributes?.name || nameParts[0]?.trim() || "",
    quoteSymbol:
      quoteInc?.attributes?.symbol || nameParts[1]?.trim() || "",
    dexId,
    dexName: dexLabel(dexId, dexInc?.attributes?.name),
    createdAt: a.pool_created_at,
    priceUsd: num(a.base_token_price_usd),
    reserveUsd: num(a.reserve_in_usd),
    fdvUsd: num(a.fdv_usd),
    volumeH1: num(a.volume_usd?.h1),
    volumeH24: num(a.volume_usd?.h24),
    changeH1: num(a.price_change_percentage?.h1),
    changeH24: num(a.price_change_percentage?.h24),
    buysH1: txH1?.buys ?? null,
    sellsH1: txH1?.sells ?? null,
    flags: computePoolFlags(pool),
  };
}

export function poolViews(
  pools: CgPool[],
  included?: CgIncluded[],
): PoolView[] {
  return pools.map((p) => poolView(p, included));
}
