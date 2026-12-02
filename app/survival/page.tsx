import Link from "next/link";
import { getTokenPools } from "@/lib/coingecko";
import { fmtUsd } from "@/lib/format";
import {
  addDays,
  cohortAgeDays,
  cohortBreakdown,
  loadCohorts,
  type Cohort,
} from "@/lib/snapshots";
import KeyBanner from "../components/KeyBanner";

export const dynamic = "force-dynamic";

/**
 * A token counts as "still liquid" when at least one of its pools currently
 * holds at least this much reserve. The threshold is shown in the UI —
 * survival numbers are meaningless without it.
 */
const LIQUIDITY_THRESHOLD_USD = 1000;
const SAMPLE_SIZE = 12;

interface SurvivalReading {
  checked: number;
  liquid: number;
  pct: number;
}

async function liveSurvivalReading(
  cohort: Cohort,
): Promise<SurvivalReading | null> {
  const tokens = [
    ...new Set(
      cohort.pools
        .map((p) => p.tokenAddress)
        .filter((t): t is string => Boolean(t)),
    ),
  ].slice(0, SAMPLE_SIZE);
  if (!tokens.length) return null;
  let checked = 0;
  let liquid = 0;
  const results = await Promise.allSettled(
    tokens.map((t) => getTokenPools(t, 3600)),
  );
  for (const r of results) {
    if (r.status !== "fulfilled") continue;
    checked += 1;
    const alive = r.value.data.some(
      (pool) => (Number(pool.attributes.reserve_in_usd) || 0) >= LIQUIDITY_THRESHOLD_USD,
    );
    if (alive) liquid += 1;
  }
  if (!checked) return null;
  return { checked, liquid, pct: (liquid / checked) * 100 };
}

function ReadingCell({
  cohort,
  days,
  age,
  reading,
}: {
  cohort: Cohort;
  days: 7 | 30;
  age: number;
  reading: SurvivalReading | null;
}) {
  if (age < days) {
    return (
      <span>
        lands {addDays(cohort.day, days)} ({days - age}d to go)
      </span>
    );
  }
  if (!reading) {
    return <span>due — live check unavailable right now (API limit)</span>;
  }
  return (
    <span>
      <strong>{reading.pct.toFixed(0)}%</strong> still liquid (
      {reading.liquid}/{reading.checked} sampled)
    </span>
  );
}

export default async function SurvivalPage() {
  const cohorts = loadCohorts();

  // Live readings only for cohorts old enough, newest due first, max 2.
  const readings = new Map<string, SurvivalReading | null>();
  const due = cohorts
    .filter((c) => cohortAgeDays(c.day) >= 7)
    .slice(0, 2);
  for (const c of due) readings.set(c.day, await liveSurvivalReading(c));

  return (
    <main>
      <KeyBanner />
      <h1>Survival Tracker</h1>
      <p className="tagline">
        Every day, TailLens snapshots the newborn Solana pool cohort (
        <code>npm run snapshot</code>). A token counts as <em>survived</em>{" "}
        when at least one of its pools still holds ≥{" "}
        {fmtUsd(LIQUIDITY_THRESHOLD_USD)} of liquidity at the reading date.
        Readings are computed live from the CoinGecko API against the stored
        cohort — never back-filled, never estimated. A cohort younger than 7
        days has no day-7 reading yet, by definition.
      </p>

      {cohorts.length === 0 ? (
        <section className="panel">
          <h2>Cohort tracking starts with the first snapshot</h2>
          <p className="sub">
            No snapshots found in <code>data/snapshots/</code> yet. Run{" "}
            <code>npm run snapshot</code> to record today&apos;s cohort; the
            first survival readings land 7 days later, and the day-30
            readings a month after that. Until then this page will show the
            cohorts accumulating — that honesty is the product: long-tail
            survival can only be measured by waiting and measuring.
          </p>
          <p>
            <Link href="/">← Back to the Birth Radar</Link>
          </p>
        </section>
      ) : (
        cohorts.map((cohort) => {
          const age = cohortAgeDays(cohort.day);
          const breakdown = cohortBreakdown(cohort);
          const uniqueTokens = new Set(
            cohort.pools.map((p) => p.tokenAddress).filter(Boolean),
          ).size;
          const reading = readings.get(cohort.day) ?? null;
          return (
            <section className="panel" key={cohort.day}>
              <h2>
                Cohort {cohort.day} (UTC) — day {age}
              </h2>
              <p className="sub">
                {cohort.pools.length} pools · {uniqueTokens} unique tokens
                {cohort.source ? ` · snapshot source: ${cohort.source}` : ""}
              </p>
              <div className="stat-grid">
                <div className="stat">
                  <div className="k">Day-7 survival</div>
                  <div className="v" style={{ fontSize: 15 }}>
                    <ReadingCell cohort={cohort} days={7} age={age} reading={reading} />
                  </div>
                </div>
                <div className="stat">
                  <div className="k">Day-30 survival</div>
                  <div className="v" style={{ fontSize: 15 }}>
                    <ReadingCell cohort={cohort} days={30} age={age} reading={reading} />
                  </div>
                </div>
              </div>
              <table className="pools">
                <thead>
                  <tr>
                    <th>DEX / Launchpad</th>
                    <th className="num">Pools born</th>
                    <th className="num">Share</th>
                    <th className="num">Median starting liquidity</th>
                  </tr>
                </thead>
                <tbody>
                  {breakdown.map((b) => (
                    <tr key={b.dexId}>
                      <td>{b.dexName}</td>
                      <td className="num">{b.count}</td>
                      <td className="num">
                        {cohort.pools.length
                          ? `${((b.count / cohort.pools.length) * 100).toFixed(0)}%`
                          : "—"}
                      </td>
                      <td className="num">{fmtUsd(b.medianReserveUsd)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          );
        })
      )}
      <p className="empty">
        Survival definition: at least one pool of the token holds ≥{" "}
        {fmtUsd(LIQUIDITY_THRESHOLD_USD)} reserve at reading time. Live
        readings sample up to {SAMPLE_SIZE} tokens per cohort and say so.
        Data by Coingecko API.
      </p>
    </main>
  );
}
