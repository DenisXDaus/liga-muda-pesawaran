"use client";

import Link from "next/link";
import ConfirmActionButton from "@/components/admin/confirm-action-button";
import { deleteAgeCategoryAction, setAgeCategoryStatusAction } from "../actions";

export default function AgeCategoryActions({ id, isActive }: { id: string; isActive: boolean }) {
  const toggle = setAgeCategoryStatusAction.bind(null, id, !isActive);
  const remove = deleteAgeCategoryAction.bind(null, id);

  return (
    <div className="flex flex-wrap items-center gap-2">
      <Link className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50" href={`/admin/age-categories/${id}/edit`}>Edit</Link>
      <ConfirmActionButton
        action={toggle}
        className={`rounded-lg border px-3 py-2 text-xs font-semibold ${isActive ? "border-amber-200 text-amber-800 hover:bg-amber-50" : "border-emerald-200 text-emerald-800 hover:bg-emerald-50"}`}
        confirmation={`Apakah Anda yakin ingin ${isActive ? "menonaktifkan" : "mengaktifkan"} kategori ini?`}
      >
        {isActive ? "Nonaktifkan" : "Aktifkan"}
      </ConfirmActionButton>
      <ConfirmActionButton
        action={remove}
        className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 hover:bg-rose-50"
        confirmation="Hapus kategori ini secara permanen? Jika masih digunakan penugasan atau kompetisi, penghapusan akan ditolak."
      >
        Hapus
      </ConfirmActionButton>
    </div>
  );
}
