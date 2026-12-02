import type { Metadata } from "next";
import type { ReactNode } from "react";
import Link from "next/link";
import "./globals.css";

export const metadata: Metadata = {
  title: "TailLens — Solana Long-Tail Token Radar",
  description:
    "Track tokens born on Solana, measure how long they survive, and spot volume/liquidity anomalies. Data by Coingecko API.",
};

export default function RootLayout({ children }: { children: ReactNode }) {
  return (
    <html lang="en">
      <body>
        <header className="site-header">
          <Link href="/" className="logo">
            Tail<span>Lens</span>
          </Link>
          <nav>
            <Link href="/">Birth Radar</Link>
            <Link href="/survival">Survival Tracker</Link>
          </nav>
          <span className="attribution">Data by Coingecko API</span>
        </header>
        {children}
        <footer className="site-footer">
          <span>Data by Coingecko API</span>
          <span>
            TailLens — built for the Long Tail Hackathon (Coingecko API ×
            Superteam), Analytics track.
          </span>
        </footer>
      </body>
    </html>
  );
}
