"use client";

import { useEffect, useState } from "react";
import type { CgTrade } from "@/lib/types";
import { fmtPrice, fmtUsd, shortAddr, solscanAccount, solscanTx } from "@/lib/format";

/** Recent trades for a pool, refreshed from the server proxy every 30s. */
export default function TradesFeed({
  poolAddress,
  baseSymbol,
}: {
  poolAddress: string;
  baseSymbol: string;
}) {
  const [trades, setTrades] = useState<CgTrade[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    const load = () =>
      fetch(`/api/cg/pool/${poolAddress}/trades`)
        .then(async (r) => {
          const j = await r.json();
          if (!r.ok) throw new Error(j?.error || `HTTP ${r.status}`);
          return j as { data: CgTrade[] };
        })
        .then((j) => {
          if (!cancelled) {
            setTrades(j.data ?? []);
            setError(null);
          }
        })
        .catch((e) => {
          if (!cancelled)
            setError(e instanceof Error ? e.message : "trades unavailable");
        });
    load();
    const id = setInterval(load, 30000);
    return () => {
      cancelled = true;
      clearInterval(id);
    };
  }, [poolAddress]);

  if (error)
    return (
      <p className="empty">
        Trades unavailable: {error}. Add a CoinGecko API key if this endpoint
        is plan-gated.
      </p>
    );
  if (trades === null) return <p className="empty">Loading trades…</p>;
  if (!trades.length)
    return <p className="empty">No trades returned by the API for this pool yet.</p>;

  return (
    <div className="table-wrap">
      <table className="pools">
        <thead>
          <tr>
            <th>Time</th>
            <th>Side</th>
            <th className="num">Value</th>
            <th className="num">{baseSymbol} amount</th>
            <th className="num">Price</th>
            <th>Trader</th>
            <th>Tx</th>
          </tr>
        </thead>
        <tbody>
          {trades.slice(0, 25).map((t) => {
            const a = t.attributes;
            const baseAmount =
              a.kind === "sell" ? a.from_token_amount : a.to_token_amount;
            const price =
              a.kind === "sell" ? a.price_from_in_usd : a.price_to_in_usd;
            return (
              <tr key={t.id}>
                <td>{new Date(a.block_timestamp).toLocaleTimeString()}</td>
                <td className={a.kind === "buy" ? "pos" : "neg"}>
                  {a.kind.toUpperCase()}
                </td>
                <td className="num">{fmtUsd(Number(a.volume_in_usd))}</td>
                <td className="num">
                  {Number(baseAmount).toLocaleString("en-US", {
                    maximumFractionDigits: 2,
                  })}
                </td>
                <td className="num">{fmtPrice(Number(price))}</td>
                <td>
                  <a
                    href={solscanAccount(a.tx_from_address)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    {shortAddr(a.tx_from_address)}
                  </a>
                </td>
                <td>
                  <a href={solscanTx(a.tx_hash)} target="_blank" rel="noreferrer">
                    {shortAddr(a.tx_hash, 6)}
                  </a>
                </td>
              </tr>
            );
          })}
        </tbody>
      </table>
    </div>
  );
}
