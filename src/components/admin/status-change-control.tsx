"use client";

import { useId, useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";

type ActionResult = { message: string; status?: "warning" | "error" };
type StatusOption<T extends string> = { value: T; label: string };

export default function StatusChangeControl<T extends string>({
  value,
  options,
  action,
  title,
  description,
  disabled = false,
  reasonRequiredFor,
  reasonLabel = "Alasan",
}: {
  value: T;
  options: StatusOption<T>[];
  action: (status: T, reason?: string) => Promise<ActionResult>;
  title: string;
  description: (status: T) => string;
  disabled?: boolean;
  reasonRequiredFor?: T[];
  reasonLabel?: string;
}) {
  const [selection, setSelection] = useState({ basedOn: value, value });
  const selected = selection.basedOn === value ? selection.value : value;
  const [open, setOpen] = useState(false);
  const [outcome, setOutcome] = useState<ActionResult | null>(null);
  const [pending, startTransition] = useTransition();
  const id = useId();
  const [reason, setReason] = useState("");
  const reasonRequired = reasonRequiredFor?.includes(selected) ?? false;

  function submit() {
    if (reasonRequired && reason.trim().length < 3) {
      setOutcome({ message: `${reasonLabel} wajib diisi minimal 3 karakter.`, status: "error" });
      return;
    }
    startTransition(async () => {
      try {
        const result = await action(selected, reason.trim() || undefined);
        setOutcome(result);
      } catch (error) {
        console.error("Status update failed.", error);
        setOutcome({ message: "Perubahan status belum berhasil. Silakan coba lagi.", status: "error" });
      }
    });
  }

  const isError = outcome?.status === "error";
  const isWarning = outcome?.status === "warning";
  return (
    <div className="flex flex-wrap items-center gap-2">
      <label className="sr-only" htmlFor={id}>Pilih status</label>
      <select
        className="min-h-10 rounded-lg border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700"
        disabled={disabled || pending}
        id={id}
        onChange={(event) => setSelection({ basedOn: value, value: event.target.value as T })}
        value={selected}
      >
        {options.map((option) => <option key={option.value} value={option.value}>{option.label}</option>)}
      </select>
      <button
        className="min-h-10 rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800 transition hover:bg-emerald-50 disabled:opacity-50"
        disabled={disabled || pending || selected === value}
        onClick={() => { setOutcome(null); setReason(""); setOpen(true); }}
        type="button"
      >
        Ubah status
      </button>
      <Dialog
        description={outcome ? undefined : description(selected)}
        onOpenChange={setOpen}
        open={open}
        title={outcome ? (isError ? "Perubahan gagal" : isWarning ? "Perlu perhatian" : "Status diperbarui") : title}
      >
        {outcome ? (
          <div className="space-y-5">
            <p className={`rounded-xl border p-4 text-sm leading-6 ${isError ? "border-rose-200 bg-rose-50 text-rose-800" : isWarning ? "border-amber-200 bg-amber-50 text-amber-900" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`} role={isError ? "alert" : "status"}>{outcome.message}</p>
            <div className="flex justify-end"><Button onClick={() => setOpen(false)} variant="outline">Tutup</Button></div>
          </div>
        ) : (
          <div className="space-y-5">
            {reasonRequired && (
              <label className="block text-sm font-medium text-slate-700">
                {reasonLabel}
                <textarea
                  className="mt-2 min-h-24 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm text-slate-900 outline-none focus:border-emerald-700 focus:ring-4 focus:ring-emerald-700/10"
                  maxLength={2000}
                  onChange={(event) => setReason(event.target.value)}
                  required
                  value={reason}
                />
              </label>
            )}
            <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
              <Button disabled={pending} onClick={() => setOpen(false)} variant="outline">Batal</Button>
              <Button disabled={pending} loading={pending} onClick={submit}>{pending ? "Menyimpan..." : "Ya, lanjutkan"}</Button>
            </div>
          </div>
        )}
      </Dialog>
    </div>
  );
}
