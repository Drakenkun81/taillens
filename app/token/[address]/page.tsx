import Link from "next/link";
import { getTokenInfo, getTokenPools } from "@/lib/coingecko";
import { computeTokenFlags, poolViews } from "@/lib/pools";
import {
  fmtInt,
  fmtPct,
  fmtPrice,
  fmtUsd,
  num,
  solscanAccount,
  solscanToken,
  timeAgo,
} from "@/lib/format";
import Flags from "../../components/Flags";
import OhlcvChart from "../../components/OhlcvChart";
import TradesFeed from "../../components/TradesFeed";
import KeyBanner from "../../components/KeyBanner";

export const dynamic = "force-dynamic";

export default async function TokenPage({
  params,
}: {
  params: Promise<{ address: string }>;
}) {
  const { address } = await params;
  const [infoRes, poolsRes] = await Promise.allSettled([
    getTokenInfo(address),
    getTokenPools(address),
  ]);
  const info = infoRes.status === "fulfilled" ? infoRes.value.data : null;
  const pools = poolsRes.status === "fulfilled"
    ? poolViews(poolsRes.value.data, poolsRes.value.included)
    : [];

  if (!info && pools.length === 0) {
    return (
      <main>
        <KeyBanner />
        <div className="error-box">
          The CoinGecko API returned nothing for token {address}. It may not
          be indexed yet, or the endpoint needs an API key / hit a rate
          limit. <Link href="/">Back to the Birth Radar</Link>
        </div>
      </main>
    );
  }

  const topPool = [...pools].sort(
    (a, b) => (b.reserveUsd ?? 0) - (a.reserveUsd ?? 0),
  )[0];
  const a = info?.attributes;
  const tokenFlags = info ? computeTokenFlags(info) : [];
  const holders = a?.holders;
  const top10 = num(holders?.distribution_percentage?.top_10);
  const graduation = num(a?.launchpad_details?.graduation_percentage);
  const description = a?.description?.trim();

  return (
    <main>
      <KeyBanner />
      <p>
        <Link href="/">← Birth Radar</Link>
      </p>
      <div className="token-head">
        {a?.image_url && (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={a.image_url} alt="" />
        )}
        <div>
          <h1 style={{ margin: 0 }}>
            {a?.name ?? topPool?.baseName ?? "Unknown token"}{" "}
            <span style={{ color: "var(--muted)", fontSize: 20 }}>
              {a?.symbol ?? topPool?.baseSymbol ?? ""}
            </span>
          </h1>
          <div className="mint">
            Mint {address} ·{" "}
            <a href={solscanToken(address)} target="_blank" rel="noreferrer">
              Solscan ↗
            </a>
          </div>
        </div>
      </div>

      {(tokenFlags.length > 0 || (topPool && topPool.flags.length > 0)) && (
        <section className="panel" style={{ marginTop: 16 }}>
          <h2>Risk &amp; anomaly flags</h2>
          <p className="sub">
            Computed from this token&apos;s own API fields — raw numbers on
            every flag. A missing flag means the API did not provide the
            data, not that the token is clean.
          </p>
          <Flags flags={[...tokenFlags, ...(topPool?.flags ?? [])]} />
        </section>
      )}

      <div className="stat-grid">
        <div className="stat">
          <div className="k">Price (top pool)</div>
          <div className="v">{fmtPrice(topPool?.priceUsd)}</div>
        </div>
        <div className="stat">
          <div className="k">Liquidity (top pool)</div>
          <div className="v">{fmtUsd(topPool?.reserveUsd)}</div>
        </div>
        <div className="stat">
          <div className="k">FDV</div>
          <div className="v">{fmtUsd(topPool?.fdvUsd)}</div>
        </div>
        <div className="stat">
          <div className="k">24h volume (top pool)</div>
          <div className="v">{fmtUsd(topPool?.volumeH24)}</div>
        </div>
        <div className="stat">
          <div className="k">GT score</div>
          <div className="v">
            {num(a?.gt_score) != null ? num(a?.gt_score)!.toFixed(0) : "—"}
          </div>
        </div>
        <div className="stat">
          <div className="k">Holders</div>
          <div className="v">{fmtInt(num(holders?.count))}</div>
        </div>
      </div>

      <section className="panel">
        <h2>Token facts (as reported by the API)</h2>
        <div className="kv" style={{ marginTop: 10 }}>
          <div>
            <span className="k">Decimals: </span>
            {a?.decimals ?? "—"}
          </div>
          <div>
            <span className="k">Top-10 holder share: </span>
            {top10 != null ? `${top10.toFixed(1)}%` : "not provided"}
          </div>
          <div>
            <span className="k">Mint authority: </span>
            {a ? (a.mint_authority ? "active" : "revoked / none") : "—"}
          </div>
          <div>
            <span className="k">Freeze authority: </span>
            {a ? (a.freeze_authority ? "active" : "revoked / none") : "—"}
          </div>
          <div>
            <span className="k">Honeypot: </span>
            {a?.is_honeypot == null
              ? "not provided"
              : a.is_honeypot
                ? "reported"
                : "not reported"}
          </div>
          <div>
            <span className="k">Dev holding: </span>
            {num(a?.developer_holding_percentage) != null
              ? `${num(a?.developer_holding_percentage)!.toFixed(1)}%`
              : "not provided"}
          </div>
          <div>
            <span className="k">Launchpad graduation: </span>
            {graduation != null
              ? `${graduation.toFixed(1)}%${a?.launchpad_details?.completed ? " (completed)" : ""}`
              : "not provided"}
          </div>
          <div>
            <span className="k">Born (top pool): </span>
            {topPool?.createdAt
              ? `${timeAgo(topPool.createdAt)} (${new Date(topPool.createdAt).toUTCString()})`
              : "—"}
          </div>
          {a?.twitter_handle && (
            <div>
              <span className="k">X: </span>@{a.twitter_handle}
            </div>
          )}
          {a?.websites?.[0] && (
            <div>
              <span className="k">Website: </span>
              <a href={a.websites[0]} target="_blank" rel="noreferrer">
                {a.websites[0]}
              </a>
            </div>
          )}
        </div>
        {description && (
          <p style={{ color: "var(--muted)", marginTop: 12 }}>
            {description.length > 420
              ? `${description.slice(0, 420)}…`
              : description}
          </p>
        )}
        {!info && (
          <p className="empty">
            Token info endpoint returned nothing for this token (it may need
            an API key); pool data below is live.
          </p>
        )}
      </section>

      {topPool && (
        <>
          <section className="panel">
            <h2>Price chart — {topPool.dexName} pool</h2>
            <p className="sub">
              OHLCV from the CoinGecko API for the token&apos;s most liquid
              pool. Data by Coingecko API.
            </p>
            <OhlcvChart poolAddress={topPool.poolAddress} />
          </section>

          <section className="panel">
            <h2>Recent trades — {topPool.dexName} pool</h2>
            <p className="sub">Auto-refreshes every 30 seconds.</p>
            <TradesFeed
              poolAddress={topPool.poolAddress}
              baseSymbol={topPool.baseSymbol}
            />
          </section>
        </>
      )}

      <section className="panel">
        <h2>All pools for this token</h2>
        <p className="sub">{pools.length} pool(s) returned by the API.</p>
        {pools.length === 0 ? (
          <p className="empty">No pools returned by the API.</p>
        ) : (
          <div className="table-wrap">
            <table className="pools">
              <thead>
                <tr>
                  <th>Pool</th>
                  <th>DEX / Launchpad</th>
                  <th>Created</th>
                  <th className="num">Price</th>
                  <th className="num">Liquidity</th>
                  <th className="num">Vol 24h</th>
                  <th className="num">24h %</th>
                </tr>
              </thead>
              <tbody>
                {pools.map((p) => (
                  <tr key={p.poolAddress}>
                    <td>
                      <a
                        href={solscanAccount(p.poolAddress)}
                        target="_blank"
                        rel="noreferrer"
                      >
                        {p.name}
                      </a>
                    </td>
                    <td>{p.dexName}</td>
                    <td>{timeAgo(p.createdAt)}</td>
                    <td className="num">{fmtPrice(p.priceUsd)}</td>
                    <td className="num">{fmtUsd(p.reserveUsd)}</td>
                    <td className="num">{fmtUsd(p.volumeH24)}</td>
                    <td
                      className={`num ${(p.changeH24 ?? 0) >= 0 ? "pos" : "neg"}`}
                    >
                      {fmtPct(p.changeH24)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </main>
  );
}
