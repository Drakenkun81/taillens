"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

/** Re-runs the server component on an interval (live radar feel). */
export default function AutoRefresh({ seconds = 60 }: { seconds?: number }) {
  const router = useRouter();
  useEffect(() => {
    const id = setInterval(() => router.refresh(), seconds * 1000);
    return () => clearInterval(id);
  }, [router, seconds]);
  return null;
}
