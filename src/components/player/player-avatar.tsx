"use client";

import { useState } from "react";

export default function PlayerAvatar({
  name,
  photoUrl,
  size = "sm",
  shape = "circle",
}: {
  name: string;
  photoUrl: string | null;
  size?: "sm" | "lg";
  shape?: "circle" | "rounded";
}) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const safeUrl = getHttpUrl(photoUrl);
  const dimension = size === "lg" ? 112 : 44;
  const sizeClass = size === "lg" ? "size-28 text-2xl" : "size-11 text-xs";
  const shapeClass = shape === "circle" ? "rounded-full" : "rounded-2xl";

  return (
    <span
      aria-hidden="true"
      className={`flex shrink-0 items-center justify-center overflow-hidden border border-slate-200 bg-emerald-50 font-bold text-emerald-900 ${sizeClass} ${shapeClass}`}
    >
      {safeUrl && failedUrl !== safeUrl ? (
        // Player photos use user-managed external URLs and aren't configured for Next Image optimization.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          className="h-full w-full object-cover"
          height={dimension}
          loading="lazy"
          onError={() => setFailedUrl(safeUrl)}
          referrerPolicy="no-referrer"
          src={safeUrl}
          width={dimension}
        />
      ) : getInitials(name)}
    </span>
  );
}

function getHttpUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

function getInitials(name: string) {
  return name.trim().split(/\s+/).slice(0, 2).map((part) => part[0]).join("").toUpperCase() || "?";
}
