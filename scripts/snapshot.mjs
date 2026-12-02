#!/usr/bin/env node
/**
 * Daily cohort snapshot for the Survival Tracker.
 *
 * Records today's newborn Solana pools as a cohort and writes it to
 * data/snapshots/YYYY-MM-DD.json in a normalized shape the app reads.
 * Run daily: `npm run snapshot` (cron during the hackathon).
 *
 * Source order:
 *  - With COINGECKO_API_KEY (env or ../.coingecko-key): Pro megafilter,
 *    sorted by creation time (paid plans).
 *  - Keyless: public CoinGecko `new_pools`; if that is rejected, the public
 *    GeckoTerminal API (same CoinGecko onchain surface).
 * The key is never logged.
 */
import { readFileSync, existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const INCLUDE = "base_token,quote_token,dex";

function apiKey() {
  if (process.env.COINGECKO_API_KEY) return process.env.COINGECKO_API_KEY;
  const f = join(root, ".coingecko-key");
  if (existsSync(f)) return readFileSync(f, "utf8").trim();
  return "";
}

async function fetchJson(url, headers) {
  const res = await fetch(url, {
    headers: { accept: "application/json", ...headers },
  });
  if (!res.ok) throw new Error(`CoinGecko ${res.status} for ${url.split("?")[0]}`);
  return res.json();
}

async function fetchPools() {
  const key = apiKey();
  if (key) {
    const json = await fetchJson(
      `https://pro-api.coingecko.com/api/v3/onchain/networks/solana/pools/megafilter?sort=pool_created_at_desc&page=1&include=${INCLUDE}`,
      { "x-cg-pro-api-key": key },
    );
    return { json, source: "megafilter" };
  }
  try {
    const pages = [];
    for (const page of [1, 2]) {
      pages.push(
        await fetchJson(
          `https://api.coingecko.com/api/v3/onchain/networks/solana/new_pools?include=${INCLUDE}&page=${page}`,
          {},
        ),
      );
    }
    return { json: mergePages(pages), source: "new_pools" };
  } catch {
    const pages = [];
    for (const page of [1, 2]) {
      pages.push(
        await fetchJson(
          `https://api.geckoterminal.com/api/v2/networks/solana/new_pools?include=${INCLUDE}&page=${page}`,
          {},
        ),
      );
    }
    return { json: mergePages(pages), source: "new_pools (geckoterminal)" };
  }
}

function mergePages(pages) {
  const seen = new Set();
  const data = [];
  const included = [];
  for (const p of pages) {
    for (const pool of p.data ?? []) {
      if (!seen.has(pool.id)) {
        seen.add(pool.id);
        data.push(pool);
      }
    }
    included.push(...(p.included ?? []));
  }
  return { data, included };
}

function normalize(json) {
  const tokens = new Map();
  for (const inc of json.included ?? []) {
    if (inc.type === "token") tokens.set(inc.id, inc.attributes ?? {});
  }
  const seen = new Set();
  const pools = [];
  for (const p of json.data ?? []) {
    const a = p.attributes ?? {};
    if (!a.address || seen.has(a.address)) continue;
    seen.add(a.address);
    const baseId = p.relationships?.base_token?.data?.id;
    const reserve = a.reserve_in_usd != null ? Number(a.reserve_in_usd) : null;
    pools.push({
      poolAddress: a.address,
      tokenAddress: baseId
        ? baseId.startsWith("solana_")
          ? baseId.slice("solana_".length)
          : baseId
        : null,
      dexId: p.relationships?.dex?.data?.id ?? "unknown",
      reserveInUsd: Number.isFinite(reserve) ? reserve : null,
      createdAt: a.pool_created_at ?? null,
      symbol: baseId ? (tokens.get(baseId)?.symbol ?? null) : null,
    });
  }
  return pools;
}

async function main() {
  const { json, source } = await fetchPools();
  const pools = normalize(json);
  const day = new Date().toISOString().slice(0, 10);
  const dir = join(root, "data", "snapshots");
  mkdirSync(dir, { recursive: true });
  const out = join(dir, `${day}.json`);
  writeFileSync(out, JSON.stringify({ day, source, pools }, null, 2));
  console.log(`snapshot written: ${out} (${pools.length} pools, source: ${source})`);
}

main().catch((e) => {
  console.error(e.message);
  process.exit(1);
});
