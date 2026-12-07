"use client";

import { useState } from "react";

export default function ClubLogo({ logoUrl, name }: { logoUrl: string | null; name: string }) {
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const safeUrl = getHttpUrl(logoUrl);

  return (
    <span
      aria-label={`Logo ${name}`}
      className="flex size-10 shrink-0 items-center justify-center overflow-hidden rounded-xl border border-slate-200 bg-slate-50 text-xs font-bold text-emerald-900"
      role="img"
    >
      {safeUrl && failedUrl !== safeUrl ? (
        // External legacy URLs and Cloudinary images are intentionally displayed without Next image optimization.
        // eslint-disable-next-line @next/next/no-img-element
        <img
          alt=""
          aria-hidden="true"
          className="h-full w-full bg-white object-contain p-1"
          height={40}
          loading="lazy"
          onError={() => setFailedUrl(safeUrl)}
          referrerPolicy="no-referrer"
          src={safeUrl}
          width={40}
        />
      ) : (
        getInitials(name)
      )}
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
