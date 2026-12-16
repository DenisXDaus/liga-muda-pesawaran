"use client";

import { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";

export default function MatchLivePoll({
  intervalMs = 10000,
  enabled = true,
}: {
  intervalMs?: number;
  enabled?: boolean;
}) {
  const router = useRouter();
  const [syncState, setSyncState] = useState<"syncing" | "synced" | "failed">("synced");
  const timer = useRef<ReturnType<typeof setInterval> | null>(null);

  useEffect(() => {
    if (!enabled) return;
    timer.current = setInterval(() => {
      if (typeof document !== "undefined" && document.visibilityState === "hidden") return;
      setSyncState("syncing");
      try {
        router.refresh();
        setSyncState("synced");
      } catch {
        setSyncState("failed");
      }
    }, intervalMs);
    return () => {
      if (timer.current) clearInterval(timer.current);
    };
  }, [enabled, intervalMs, router]);

  if (!enabled) {
    return (
      <p className="text-xs text-slate-500" role="status">
        Pertandingan sudah final; sinkronisasi otomatis dihentikan.
      </p>
    );
  }

  return (
    <p className={`text-xs ${syncState === "failed" ? "text-rose-700" : "text-slate-500"}`} role="status">
      {syncState === "syncing"
        ? "Memeriksa pembaruan..."
        : syncState === "failed"
          ? "Sinkronisasi gagal; muat ulang halaman."
          : `Sinkronisasi LIVE otomatis setiap ${Math.round(intervalMs / 1000)} detik.`}
    </p>
  );
}
