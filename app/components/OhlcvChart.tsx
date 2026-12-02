"use client";

import { useEffect, useMemo, useState } from "react";
import { fmtPrice } from "@/lib/format";

type Candle = [number, number, number, number, number, number]; // ts,o,h,l,c,vol

const RANGES: Array<{
  label: string;
  timeframe: "minute" | "hour" | "day";
  aggregate: number;
  limit: number;
}> = [
  { label: "1H", timeframe: "minute", aggregate: 1, limit: 60 },
  { label: "24H", timeframe: "hour", aggregate: 1, limit: 24 },
  { label: "7D", timeframe: "hour", aggregate: 6, limit: 28 },
  { label: "30D", timeframe: "day", aggregate: 1, limit: 30 },
];

const W = 720;
const H = 240;
const PAD = 6;

/** Candlestick chart rendered as SVG from real OHLCV API data. */
export default function OhlcvChart({ poolAddress }: { poolAddress: string }) {
  const [range, setRange] = useState(RANGES[1]);
  const [candles, setCandles] = useState<Candle[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    setCandles(null);
    setError(null);
    fetch(
      `/api/cg/pool/${poolAddress}/ohlcv?timeframe=${range.timeframe}&aggregate=${range.aggregate}&limit=${range.limit}`,
    )
      .then(async (r) => {
        const j = await r.json();
        if (!r.ok) throw new Error(j?.error || `HTTP ${r.status}`);
        return j as { data: { attributes: { ohlcv_list: Candle[] } } };
      })
      .then((j) => {
        if (!cancelled) setCandles(j.data.attributes.ohlcv_list ?? []);
      })
      .catch((e) => {
        if (!cancelled)
          setError(e instanceof Error ? e.message : "chart unavailable");
      });
    return () => {
      cancelled = true;
    };
  }, [poolAddress, range]);

  const { paths, min, max, last } = useMemo(() => {
    if (!candles?.length)
      return { paths: [] as React.ReactNode[], min: 0, max: 0, last: null as number | null };
    const highs = candles.map((c) => c[2]);
    const lows = candles.map((c) => c[3]);
    let lo = Math.min(...lows);
    let hi = Math.max(...highs);
    if (hi === lo) {
      hi = lo * 1.01 + 1e-12;
      lo = lo * 0.99;
    }
    const y = (v: number) => PAD + (1 - (v - lo) / (hi - lo)) * (H - 2 * PAD);
    const step = (W - 2 * PAD) / candles.length;
    const bodyW = Math.max(1, step * 0.7);
    const els: React.ReactNode[] = candles.map((c, i) => {
      const [ts, o, h, l, cl] = c;
      const x = PAD + i * step + step / 2;
      const up = cl >= o;
      const color = up ? "#22c55e" : "#ef4444";
      const yO = y(o);
      const yC = y(cl);
      const top = Math.min(yO, yC);
      const height = Math.max(1, Math.abs(yC - yO));
      return (
        <g key={ts}>
          <line x1={x} x2={x} y1={y(h)} y2={y(l)} stroke={color} strokeWidth={1} />
          <rect
            x={x - bodyW / 2}
            y={top}
            width={bodyW}
            height={height}
            fill={color}
          />
        </g>
      );
    });
    return { paths: els, min: lo, max: hi, last: candles[candles.length - 1][4] };
  }, [candles]);

  return (
    <div className="chart">
      <div className="chart-head">
        <div className="range-switch">
          {RANGES.map((r) => (
            <button
              key={r.label}
              className={r.label === range.label ? "active" : ""}
              onClick={() => setRange(r)}
            >
              {r.label}
            </button>
          ))}
        </div>
        {last !== null && (
          <span className="chart-last">Last {fmtPrice(last)}</span>
        )}
      </div>
      {error && (
        <p className="empty">
          Chart unavailable: {error}. Add a CoinGecko API key to unlock this
          endpoint if it is plan-gated.
        </p>
      )}
      {!error && candles === null && <p className="empty">Loading chart…</p>}
      {!error && candles !== null && candles.length === 0 && (
        <p className="empty">The API returned no OHLCV data for this range.</p>
      )}
      {!error && candles && candles.length > 0 && (
        <>
          <svg viewBox={`0 0 ${W} ${H}`} className="chart-svg" role="img">
            {paths}
          </svg>
          <div className="chart-scale">
            <span>High {fmtPrice(max)}</span>
            <span>Low {fmtPrice(min)}</span>
          </div>
        </>
      )}
    </div>
  );
}
