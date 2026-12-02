import Link from "next/link";
import type { PoolView } from "@/lib/pools";
import { fmtPct, fmtPrice, fmtUsd, timeAgo } from "@/lib/format";
import Flags from "./Flags";

function changeClass(v: number | null): string {
  if (v === null) return "";
  return v >= 0 ? "pos" : "neg";
}

/** Pool table used by the Birth Radar and Trending panels. */
export default function PoolTable({
  pools,
  showAge = true,
}: {
  pools: PoolView[];
  showAge?: boolean;
}) {
  if (!pools.length) {
    return <p className="empty">No pools returned by the API for this view.</p>;
  }
  return (
    <div className="table-wrap">
      <table className="pools">
        <thead>
          <tr>
            <th>Token</th>
            <th>DEX / Launchpad</th>
            {showAge && <th>Age</th>}
            <th className="num">Price</th>
            <th className="num">Liquidity</th>
            <th className="num">Vol 1h</th>
            <th className="num">Vol 24h</th>
            <th className="num">1h %</th>
            <th className="num">24h %</th>
            <th>Flags</th>
          </tr>
        </thead>
        <tbody>
          {pools.map((p) => (
            <tr key={p.poolAddress}>
              <td>
                {p.baseTokenAddress ? (
                  <Link href={`/token/${p.baseTokenAddress}`} className="token-link">
                    <strong>{p.baseSymbol}</strong>
                    <span className="token-name">{p.baseName}</span>
                  </Link>
                ) : (
                  <strong>{p.baseSymbol}</strong>
                )}
              </td>
              <td>{p.dexName}</td>
              {showAge && <td>{timeAgo(p.createdAt)}</td>}
              <td className="num">{fmtPrice(p.priceUsd)}</td>
              <td className="num">{fmtUsd(p.reserveUsd)}</td>
              <td className="num">{fmtUsd(p.volumeH1)}</td>
              <td className="num">{fmtUsd(p.volumeH24)}</td>
              <td className={`num ${changeClass(p.changeH1)}`}>
                {fmtPct(p.changeH1)}
              </td>
              <td className={`num ${changeClass(p.changeH24)}`}>
                {fmtPct(p.changeH24)}
              </td>
              <td>
                <Flags flags={p.flags} />
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
