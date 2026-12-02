import Link from "next/link";
import {
  getCategories,
  getGlobal,
  getMegafilter,
  getNewPools,
  getTrendingPools,
  hasApiKey,
} from "@/lib/coingecko";
import { poolViews, type PoolView } from "@/lib/pools";
import { fmtPct, fmtUsd } from "@/lib/format";
import PoolTable from "./components/PoolTable";
import Flags from "./components/Flags";
import AutoRefresh from "./components/AutoRefresh";
import KeyBanner from "./components/KeyBanner";

export const dynamic = "force-dynamic";

async function settle<T>(p: Promise<T>): Promise<T | null> {
  try {
    return await p;
  } catch {
    return null;
  }
}

function severityScore(p: PoolView): number {
  return p.flags.reduce(
    (s, f) => s + (f.severity === "high" ? 3 : f.severity === "med" ? 2 : 1),
    0,
  );
}

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ dex?: string }>;
}) {
  const { dex } = await searchParams;
  const keyed = hasApiKey();

  const [radarRes, trendingRes, categories, global] = await Promise.all([
    settle(keyed ? getMegafilter() : getNewPools(1)),
    settle(getTrendingPools()),
    settle(getCategories()),
    settle(getGlobal()),
  ]);

  const radarSource = keyed ? "megafilter" : "new_pools";
  const radar: PoolView[] = radarRes
    ? poolViews(radarRes.data, radarRes.included)
    : [];
  const trending: PoolView[] = trendingRes
    ? poolViews(trendingRes.data, trendingRes.included)
    : [];

  // DEX / launchpad filter chips from what the feed actually contains.
  const dexCounts = new Map<string, { name: string; count: number }>();
  for (const p of radar) {
    const cur = dexCounts.get(p.dexId) ?? { name: p.dexName, count: 0 };
    cur.count += 1;
    dexCounts.set(p.dexId, cur);
  }
  const radarFiltered = dex
    ? radar.filter((p) => p.dexId === dex)
    : radar;

  // Anomaly board: flagged pools across radar + trending, worst first.
  const flaggedByPool = new Map<string, PoolView>();
  for (const p of [...radar, ...trending])
    if (p.flags.length && !flaggedByPool.has(p.poolAddress))
      flaggedByPool.set(p.poolAddress, p);
  const flagged = [...flaggedByPool.values()]
    .sort((a, b) => severityScore(b) - severityScore(a))
    .slice(0, 8);

  // Narrative rotation: category market-cap share + 24h movers.
  const totalMcap =
    global?.data.total_market_cap.usd ??
    (categories
      ? categories.reduce((s, c) => s + (c.market_cap ?? 0), 0)
      : null);
  const topCategories = categories
    ? [...categories]
        .filter((c) => c.market_cap)
        .sort((a, b) => (b.market_cap ?? 0) - (a.market_cap ?? 0))
        .slice(0, 8)
    : [];
  const movers = categories
    ? [...categories]
        .filter((c) => c.market_cap && c.market_cap > 1e9)
        .sort(
          (a, b) =>
            (b.market_cap_change_24h ?? 0) - (a.market_cap_change_24h ?? 0),
        )
    : [];
  const topGainer = movers[0];
  const topLoser = movers[movers.length - 1];

  return (
    <main>
      <AutoRefresh seconds={60} />
      <h1>TailLens</h1>
      <p className="tagline">
        A radar for Solana&apos;s long tail: tokens the moment they are born,
        how long they survive, and the volume/liquidity anomalies that show
        up before anyone else notices. Every number below comes live from the
        CoinGecko API — flags always show their raw inputs.
      </p>

      <KeyBanner />

      {global && (
        <div className="market-strip">
          <span>
            <span className="label">Total market cap</span>
            {fmtUsd(global.data.total_market_cap.usd)}
          </span>
          <span>
            <span className="label">24h change</span>
            <span
              className={
                global.data.market_cap_change_percentage_24h_usd >= 0
                  ? "pos"
                  : "neg"
              }
            >
              {fmtPct(global.data.market_cap_change_percentage_24h_usd, 2)}
            </span>
          </span>
          <span>
            <span className="label">24h volume</span>
            {fmtUsd(global.data.total_volume.usd)}
          </span>
          <span>
            <span className="label">Active cryptocurrencies</span>
            {global.data.active_cryptocurrencies.toLocaleString("en-US")}
          </span>
        </div>
      )}

      <section className="panel">
        <h2>Birth Radar</h2>
        <p className="sub">
          Newest Solana pools, newest first (source:{" "}
          <code>{radarSource}</code>
          {keyed ? "" : " — add an API key for megafilter"}). Auto-refreshes
          every minute. Click a token for its full report.
        </p>
        <div className="filters">
          <Link href="/" className={!dex ? "active" : ""}>
            All ({radar.length})
          </Link>
          {[...dexCounts.entries()]
            .sort((a, b) => b[1].count - a[1].count)
            .map(([id, { name, count }]) => (
              <Link
                key={id}
                href={`/?dex=${encodeURIComponent(id)}`}
                className={dex === id ? "active" : ""}
              >
                {name} ({count})
              </Link>
            ))}
        </div>
        {radarRes === null ? (
          <p className="empty">
            The Birth Radar feed could not be loaded from the CoinGecko API
            right now (rate limit or upstream error). Refresh to retry
            {keyed ? "" : ", or add COINGECKO_API_KEY for higher limits"}.
          </p>
        ) : (
          <PoolTable pools={radarFiltered} />
        )}
      </section>

      <div className="grid-2">
        <section className="panel">
          <h2>Anomaly Board</h2>
          <p className="sub">
            Pools from the radar and trending feeds that trip TailLens&apos;
            rules right now. Rules use only the pool&apos;s own API fields —
            the raw numbers are on every flag.
          </p>
          {flagged.length === 0 ? (
            <p className="empty">
              No pool in the current feed trips an anomaly rule.
            </p>
          ) : (
            <ul style={{ listStyle: "none", margin: 0, padding: 0 }}>
              {flagged.map((p) => (
                <li
                  key={p.poolAddress}
                  style={{ padding: "8px 0", borderBottom: "1px solid var(--border)" }}
                >
                  {p.baseTokenAddress ? (
                    <Link href={`/token/${p.baseTokenAddress}`}>
                      <strong>{p.baseSymbol}</strong>
                    </Link>
                  ) : (
                    <strong>{p.baseSymbol}</strong>
                  )}{" "}
                  <span style={{ color: "var(--muted)" }}>
                    on {p.dexName} · liquidity {fmtUsd(p.reserveUsd)} · 24h vol{" "}
                    {fmtUsd(p.volumeH24)}
                  </span>
                  <div style={{ marginTop: 4 }}>
                    <Flags flags={p.flags} />
                  </div>
                </li>
              ))}
            </ul>
          )}
        </section>

        <section className="panel">
          <h2>Narrative Rotation</h2>
          <p className="sub">
            Category share of total crypto market cap (CoinGecko categories
            are market-wide, all chains — context for the narratives Solana
            tokens trade in).
          </p>
          {topGainer && topLoser && topGainer.id !== topLoser.id && (
            <p>
              <strong>24h pulse:</strong> {topGainer.name} is gaining (
              {fmtPct(topGainer.market_cap_change_24h)} market cap today)
              while {topLoser.name} cools (
              {fmtPct(topLoser.market_cap_change_24h)}).
            </p>
          )}
          {topCategories.length === 0 ? (
            <p className="empty">Category data unavailable right now.</p>
          ) : (
            <table className="pools">
              <thead>
                <tr>
                  <th>Category</th>
                  <th className="num">Market cap</th>
                  <th className="num">Share</th>
                  <th className="num">24h %</th>
                </tr>
              </thead>
              <tbody>
                {topCategories.map((c) => (
                  <tr key={c.id}>
                    <td>{c.name}</td>
                    <td className="num">{fmtUsd(c.market_cap)}</td>
                    <td className="num">
                      {totalMcap && c.market_cap
                        ? `${((c.market_cap / totalMcap) * 100).toFixed(1)}%`
                        : "—"}
                    </td>
                    <td
                      className={`num ${(c.market_cap_change_24h ?? 0) >= 0 ? "pos" : "neg"}`}
                    >
                      {fmtPct(c.market_cap_change_24h)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </section>
      </div>

      <section className="panel">
        <h2>Trending Pools</h2>
        <p className="sub">
          Solana pools trending on CoinGecko right now — the head of the tail,
          for contrast with the newborn feed above.
        </p>
        {trendingRes === null ? (
          <p className="empty">
            Trending pools could not be loaded (upstream error). Refresh to
            retry.
          </p>
        ) : (
          <PoolTable pools={trending.slice(0, 10)} showAge={false} />
        )}
      </section>

      <p className="empty">
        Cohort survival readings live in the{" "}
        <Link href="/survival">Survival Tracker</Link> — daily snapshots start
        accumulating from the first <code>npm run snapshot</code>.
      </p>
    </main>
  );
}
