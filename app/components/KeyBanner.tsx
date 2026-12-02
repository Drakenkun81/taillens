import { hasApiKey } from "@/lib/coingecko";

/**
 * Shown in keyless mode: explains exactly which features are limited and
 * how to unlock them, instead of letting sections fail silently.
 */
export default function KeyBanner() {
  if (hasApiKey()) return null;
  return (
    <div className="key-banner" role="note">
      <strong>Keyless demo mode.</strong> No CoinGecko API key is configured,
      so TailLens runs on the public CoinGecko / GeckoTerminal endpoints:
      the Birth Radar uses <code>new_pools</code> and paid-only views
      (megafilter) are disabled. Add <code>COINGECKO_API_KEY</code> to{" "}
      <code>.env.local</code> to unlock the full Pro API surface.
    </div>
  );
}
