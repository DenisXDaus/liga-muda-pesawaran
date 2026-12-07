"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

type ActionResult = {
  message: string;
  status?: "warning" | "error";
  removed?: boolean;
};
type ActionResponse = void | ActionResult;

export default function ConfirmActionButton({
  action,
  children,
  confirmation,
  className,
  successMessage,
  onSuccess,
  disabled = false,
  removedHref,
  removedLabel,
}: {
  action: () => Promise<ActionResponse>;
  children: React.ReactNode;
  confirmation: string;
  className: string;
  successMessage?: string;
  onSuccess?: (result: ActionResponse) => void;
  disabled?: boolean;
  removedHref?: string;
  removedLabel?: string;
}) {
  const [pending, startTransition] = useTransition();
  const [open, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<ActionResult | null>(null);

  function runAction() {
    startTransition(async () => {
      try {
        const result = await action();
        const isError = result?.status === "error";
        setOutcome({
          message: result?.message ?? successMessage ?? "Perubahan berhasil disimpan.",
          status: result?.status,
          removed: result?.removed,
        });
        if (!isError) onSuccess?.(result);
      } catch (error) {
        console.error("Admin action failed.", error);
        setOutcome({
          message: "Tindakan belum berhasil karena terjadi kesalahan. Silakan coba lagi.",
          status: "error",
        });
      }
    });
  }

  const isError = outcome?.status === "error";
  const isWarning = outcome?.status === "warning";

  return (
    <>
      <button
        className={className}
        disabled={pending || disabled}
        onClick={() => {
          setOutcome(null);
          setOpen(true);
        }}
        type="button"
      >
        {pending ? "Memproses..." : children}
      </button>
      <Dialog
        description={outcome ? undefined : confirmation}
        onOpenChange={setOpen}
        open={open}
        title={outcome ? (isError ? "Tindakan gagal" : isWarning ? "Perlu perhatian" : "Berhasil") : "Konfirmasi tindakan"}
      >
        {outcome ? (
          <div className="space-y-5">
            <p className={`rounded-xl border p-4 text-sm leading-6 ${isError ? "border-rose-200 bg-rose-50 text-rose-800" : isWarning ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`} role={isError ? "alert" : "status"}>
              {outcome.message}
            </p>
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button onClick={() => setOpen(false)} variant="outline">Tutup</Button>
              {outcome.removed && removedHref && <Link className="inline-flex min-h-11 items-center justify-center rounded-control bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90" href={removedHref}>{removedLabel ?? "Kembali ke daftar"}</Link>}
            </div>
          </div>
        ) : (
          <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
            <Button disabled={pending} onClick={() => setOpen(false)} variant="outline">Batal</Button>
            <Button disabled={pending} loading={pending} onClick={runAction} variant="destructive">
              {pending ? "Memproses..." : "Ya, lanjutkan"}
            </Button>
          </div>
        )}
      </Dialog>
    </>
  );
}
