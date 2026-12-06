"use client";

import { useState, useTransition } from "react";

export default function ConfirmActionButton({
  action,
  children,
  confirmation,
  className,
  successMessage,
  onSuccess,
  disabled = false,
}: {
  action: () => Promise<void | { message: string; status?: "warning"; removed?: boolean }>;
  children: React.ReactNode;
  confirmation: string;
  className: string;
  successMessage?: string;
  onSuccess?: (result: void | { message: string; status?: "warning"; removed?: boolean }) => void;
  disabled?: boolean;
}) {
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<string | null>(null);
  const [warning, setWarning] = useState(false);
  return (
    <span className="inline-flex flex-col items-start gap-2">
      <button
        className={className}
        disabled={pending || disabled}
        onClick={() => {
          if (!window.confirm(confirmation)) return;
          setMessage(null);
          setWarning(false);
          startTransition(async () => {
            try {
              const result = await action();
              setMessage(result?.message ?? successMessage ?? "Perubahan berhasil disimpan.");
              setWarning(result?.status === "warning");
              onSuccess?.(result);
            } catch {
              setMessage("Tindakan belum berhasil. Silakan coba lagi.");
            }
          });
        }}
        type="button"
      >
        {pending ? "Memproses..." : children}
      </button>
      {message && <span className={`text-xs ${warning ? "text-amber-800" : "text-emerald-800"}`} role="status">{message}</span>}
    </span>
  );
}

