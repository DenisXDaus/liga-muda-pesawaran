"use client";

import { useState, useTransition } from "react";

export default function ConfirmActionButton({
  action,
  children,
  confirmation,
  className,
  successMessage,
}: {
  action: () => Promise<void>;
  children: React.ReactNode;
  confirmation: string;
  className: string;
  successMessage?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  return (
    <span className="inline-flex flex-col items-start gap-2">
      <button
        className={className}
        disabled={pending}
        onClick={() => {
          if (!window.confirm(confirmation)) return;
          setMessage(null);
          startTransition(async () => {
            try {
              await action();
              setMessage(successMessage ?? "Perubahan berhasil disimpan.");
            } catch {
              setMessage("Tindakan belum berhasil. Silakan coba lagi.");
            }
          });
        }}
        type="button"
      >
        {pending ? "Memproses..." : children}
      </button>
      {message && <span className="text-xs text-emerald-800" role="status">{message}</span>}
    </span>
  );
}

