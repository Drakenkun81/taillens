# TailLens

**Solana long-tail token radar.** TailLens tracks tokens and pools born on Solana,
measures how long they actually survive (liquidity after 7 and 30 days), and flags
volume/liquidity anomalies — turning raw long-tail market data into insight.

Built for the **Long Tail Hackathon** (Coingecko API × Superteam, 1–15 Dec 2026),
track **Analytics, Data & Media**. Everything in this repo was built from 2 Dec 2026
onwards, inside the hackathon build window.

**Pitch:** a trader researching Solana's long tail today opens a dozen DEX-screener
tabs with zero historical context. TailLens answers the question those tabs can't:
*this token was just born — how does its birth compare to the thousands of others
this week, and is anything about it already abnormal?*

## What it does

- **Birth Radar** — the newest Solana pools as a live feed (auto-refreshes every
  minute), filterable by DEX/launchpad (Pump.fun, LetsBonk, Raydium, Meteora, Orca,
  …), with age, price, liquidity, 1h/24h volume and price change per pool.
- **Anomaly Flags** — rules computed per pool/token from the API's own fields, each
  flag displaying its raw numbers:
  - *Extreme turnover* — 24h volume ≥ 3× pool liquidity
  - *Volume spike* — last hour ≥ 4× the average hour (and ≥ $1,000)
  - *Thin liquidity* — under $1,000 in the pool
  - *Extreme 1h move* — ±50% or more within an hour
  - *Sell pressure* — ≥ 10 sells and ≥ 3× more sells than buys in the last hour
  - *Concentrated holders* — top 10 wallets hold > 50% (only when the API provides
    holder distribution; otherwise the flag is omitted, never guessed)
  - *Honeypot reported*, *mint/freeze authority still active*, *large dev holding* —
    from the token-info security fields
- **Token Detail** — OHLCV candlestick chart (1H / 24H / 7D / 30D), live recent
  trades (30s refresh), token facts (GT score, holders, authorities, launchpad
  graduation), all pools for the token, and Solscan links for mint, pools, traders
  and transactions.
- **Survival Tracker** — a daily snapshot job (`npm run snapshot`) records each
  day's newborn-pool cohort. A token counts as *survived* when at least one of its
  pools still holds ≥ $1,000 of liquidity at the reading date. Day-7 and day-30
  readings are computed live against the stored cohort (sampling up to 12 tokens
  per cohort, disclosed in the UI). A cohort younger than 7 days honestly shows
  "lands <date>" instead of a number — survival is measured by waiting, never
  fabricated or back-filled.
- **Narrative Rotation** — CoinGecko category market-cap share with a 24h
  gainers/losers pulse line (categories are market-wide; the panel says so).

## How Coingecko API is used

CoinGecko API is the core and only data source. All calls happen **server-side
only** — the API key never reaches the browser; pages fetch through the proxy
routes in `app/api/cg/*` and the client in `lib/coingecko.ts`.

Onchain endpoints (network `solana`):

- `/onchain/networks/solana/pools/megafilter` — Birth Radar + cohort snapshots
  when a paid key is configured (sorted by `pool_created_at`)
- `/onchain/networks/solana/new_pools` — Birth Radar in keyless mode
- `/onchain/networks/solana/trending_pools` — Trending panel + anomaly board
- `/onchain/networks/solana/tokens/{address}/info` — holders, supply, security
  flags, GT score, launchpad details
- `/onchain/networks/solana/tokens/{address}/pools` — all pools per token;
  also the live survival check
- `/onchain/networks/solana/pools/{address}/ohlcv` — detail-page charts
- `/onchain/networks/solana/pools/{address}/trades` — recent trades feed
- `/onchain/simple/networks/solana/token_price/{addresses}` — batch prices

Coins endpoints:

- `/coins/categories` — Narrative Rotation panel
- `/global` — market context strip

**Keyless mode:** without a key, coins endpoints use the public CoinGecko API and
onchain endpoints fall back to the public GeckoTerminal API
(`api.geckoterminal.com`) — the same CoinGecko onchain API surface with identical
response shapes — so the app runs end-to-end for anyone. Paid-only endpoints
(megafilter) report a clear "connect API key" state instead of failing silently.
With an Analyst/Pro key, everything is served from `pro-api.coingecko.com`.

Data by Coingecko API — attribution is shown on every screen that displays data
(header, footer, and per-panel notes), per the CoinGecko attribution guide.

## How Solana is used

The product is built entirely on **Solana onchain data**: every token, pool,
trade and holder figure is a Solana mainnet object fetched through CoinGecko's
onchain endpoints (network `solana`). Token detail pages expose the mint address
and link out to Solscan for the token, its pools, traders and transactions, so
every number on screen can be verified on-chain in one click.

## Run it

```bash
cp .env.example .env.local   # optional: add your CoinGecko Pro API key
npm install
npm run dev                  # http://localhost:3000
```

Production:

```bash
npm run build
npm run start
```

Survival Tracker snapshots (run daily, e.g. from cron):

```bash
npm run snapshot             # writes data/snapshots/YYYY-MM-DD.json
```

Without a key, TailLens runs in keyless demo mode (see above) at public rate
limits. With an Analyst/Pro key it unlocks megafilter and higher limits.

## Layout

- `app/` — Next.js App Router pages (`/`, `/survival`, `/token/[address]`),
  components, and the server-side API proxy routes (`app/api/cg/*`)
- `lib/coingecko.ts` — CoinGecko API client (server-only; key handling + keyless
  fallback)
- `lib/pools.ts` — pool display model + anomaly-flag rules
- `lib/snapshots.ts` — cohort snapshot reading for the Survival Tracker
- `scripts/snapshot.mjs` — daily cohort snapshot job

## Notes

- Never commit API keys. `.env*` and `.coingecko-key` are git-ignored, and
  `data/snapshots/` is regenerated by the snapshot job.
- No data is mocked anywhere: when an endpoint fails or a field is not provided
  by the API, the UI shows an honest empty/error state.
