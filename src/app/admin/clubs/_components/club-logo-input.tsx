"use client";

import { useEffect, useRef, useState } from "react";
import ConfirmActionButton from "@/components/admin/confirm-action-button";
import { removeClubLogoAction } from "../actions";

function safeImageUrl(value: string | null) {
  if (!value) return null;
  try {
    const url = new URL(value);
    return url.protocol === "http:" || url.protocol === "https:" ? url.toString() : null;
  } catch {
    return null;
  }
}

export default function ClubLogoInput({ clubId, currentLogoUrl, error, disabled = false }: { clubId?: string; currentLogoUrl?: string | null; error?: string; disabled?: boolean }) {
  const [previewUrl, setPreviewUrl] = useState<string | null>(() => safeImageUrl(currentLogoUrl ?? null));
  const [hasNewPreview, setHasNewPreview] = useState(false);
  const [logoRemoved, setLogoRemoved] = useState(false);
  const objectUrlRef = useRef<string | null>(null);

  useEffect(() => () => {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
  }, []);

  function updatePreview(file: File | null) {
    if (objectUrlRef.current) URL.revokeObjectURL(objectUrlRef.current);
    objectUrlRef.current = file ? URL.createObjectURL(file) : null;
    setHasNewPreview(Boolean(file));
    setPreviewUrl(objectUrlRef.current ?? (logoRemoved ? null : safeImageUrl(currentLogoUrl ?? null)));
  }

  return (
    <div>
      <label className="mb-2 block text-sm font-medium text-slate-700" htmlFor="club-logo">
        Logo klub <span className="font-normal text-slate-400">(opsional)</span>
      </label>
      <input
        accept=".jpg,.jpeg,.png,.webp,image/jpeg,image/png,image/webp"
        aria-describedby={error ? "club-logo-error" : "club-logo-help"}
        aria-invalid={Boolean(error)}
        className="min-h-11 w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3 py-2 text-sm text-slate-900 outline-none transition file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-emerald-900 focus:border-emerald-700 focus:bg-white focus:ring-4 focus:ring-emerald-700/10 disabled:cursor-not-allowed disabled:opacity-60"
        disabled={disabled}
        id="club-logo"
        name="logo"
        onChange={(event) => updatePreview(event.currentTarget.files?.[0] ?? null)}
        type="file"
      />
      {error ? (
        <p className="mt-2 text-xs text-rose-700" id="club-logo-error">{error}</p>
      ) : (
        <p className="mt-2 text-xs text-slate-500" id="club-logo-help">Pilih JPG, PNG, atau WebP. Maksimal 5 MB.</p>
      )}
      {previewUrl && (
        <div className="mt-3 flex items-center gap-3">
          {/* Existing external logo URLs and Cloudinary URLs are displayed without Next image optimization. */}
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img alt="Preview logo klub" className="size-16 rounded-xl border border-slate-200 bg-white object-contain p-1" referrerPolicy="no-referrer" src={previewUrl} />
          <span className="text-xs text-slate-500">{hasNewPreview ? "Preview logo baru" : "Logo saat ini"}</span>
        </div>
      )}
      {clubId && currentLogoUrl && !hasNewPreview && !logoRemoved && (
        <div className="mt-3">
          <ConfirmActionButton
            action={removeClubLogoAction.bind(null, clubId)}
            className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-60"
            confirmation="Hapus logo klub? Tindakan ini tidak dapat dibatalkan."
            disabled={disabled}
            successMessage="Logo klub berhasil dihapus."
            onSuccess={(result) => {
              if (result && "removed" in result && result.removed) {
                setLogoRemoved(true);
                setPreviewUrl(null);
              }
            }}
          >
            Hapus logo
          </ConfirmActionButton>
        </div>
      )}
    </div>
  );
}
