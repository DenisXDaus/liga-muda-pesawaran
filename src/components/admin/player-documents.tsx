"use client";

import { useRouter } from "next/navigation";
import { useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Dialog } from "@/components/ui/dialog";
import { ValidationPopup } from "@/components/ui/validation-popup";

const documentTypes = [
  { value: "DIPLOMA", label: "Ijazah" },
  { value: "REPORT_CARD", label: "Rapor" },
  { value: "BIRTH_CERTIFICATE", label: "Akta kelahiran" },
  { value: "FAMILY_CARD", label: "Kartu Keluarga (KK)" },
  { value: "NIS_SUPPORT", label: "Dokumen pendukung NIS/NISN" },
] as const;

type DocumentType = (typeof documentTypes)[number]["value"];
type DocumentStatus = "NOT_UPLOADED" | "PENDING" | "APPROVED" | "REJECTED";
type PlayerDocument = {
  id: string;
  type: DocumentType;
  contentType: string;
  sizeBytes: number;
  createdAt: Date;
  status: DocumentStatus;
  reviewNote: string | null;
  reviewedAt: Date | null;
  coachCheckedAt: Date | null;
};
type Mode = "admin" | "coach" | "player";

export default function PlayerDocuments({ playerId, documents, mode, presentation = "default" }: { playerId: string; documents: PlayerDocument[]; mode: Mode; presentation?: "default" | "portal" }) {
  const router = useRouter();
  const fileInput = useRef<HTMLInputElement>(null);
  const [type, setType] = useState<DocumentType>("DIPLOMA");
  const [pending, setPending] = useState(false);
  const [rejectionType, setRejectionType] = useState<DocumentType | null>(null);
  const [documentToDelete, setDocumentToDelete] = useState<DocumentType | null>(null);
  const [reviewNote, setReviewNote] = useState("");
  const [message, setMessage] = useState<{ kind: "success" | "error"; text: string } | null>(null);
  const byType = new Map<PlayerDocument["type"], PlayerDocument>();
  for (const document of documents) if (!byType.has(document.type)) byType.set(document.type, document);
  const canUpload = mode === "admin" || mode === "coach" || mode === "player";

  async function upload(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const file = fileInput.current?.files?.[0];
    if (!file) return setMessage({ kind: "error", text: "Pilih file terlebih dahulu." });
    const data = new FormData();
    data.set("file", file);
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/player-documents/${playerId}/${type}`, { method: "POST", body: data });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Upload belum berhasil.");
      if (fileInput.current) fileInput.current.value = "";
      setMessage({ kind: "success", text: "Dokumen disimpan dan berstatus menunggu pemeriksaan Admin." });
      router.refresh();
    } catch (error) {
      setMessage({ kind: "error", text: error instanceof Error ? error.message : "Upload belum berhasil." });
    } finally { setPending(false); }
  }

  async function remove(documentType: DocumentType) {
    await request(documentType, "DELETE", undefined, "Dokumen berhasil dihapus.");
  }

  async function coachCheck(documentType: DocumentType) {
    await request(documentType, "PATCH", { action: "COACH_CHECK" }, "Dokumen ditandai sudah diperiksa Coach.");
  }

  async function decide(documentType: DocumentType, decision: "APPROVE" | "REJECT") {
    if (decision === "REJECT" && !reviewNote.trim()) {
      setMessage({ kind: "error", text: "Tulis alasan penolakan agar Player tahu apa yang perlu diperbaiki." });
      return;
    }
    await request(documentType, "PATCH", { action: decision, note: reviewNote.trim() }, decision === "APPROVE" ? "Dokumen disetujui." : "Dokumen ditolak dengan catatan perbaikan.");
    setRejectionType(null);
    setReviewNote("");
  }

  async function request(documentType: DocumentType, method: "PATCH" | "DELETE", body: object | undefined, success: string) {
    setPending(true);
    setMessage(null);
    try {
      const response = await fetch(`/api/player-documents/${playerId}/${documentType}`, {
        method,
        ...(body ? { headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) } : {}),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error || "Tindakan belum berhasil.");
      setMessage({ kind: "success", text: success });
      router.refresh();
    } catch (error) {
      setMessage({ kind: "error", text: error instanceof Error ? error.message : "Tindakan belum berhasil." });
    } finally { setPending(false); }
  }

  return (
    <section aria-labelledby="player-documents-heading" className={`rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6 ${presentation === "portal" ? "lg:p-7" : ""}`}>
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div><h2 className="text-lg font-semibold text-slate-900" id="player-documents-heading">{presentation === "portal" ? "Lima dokumen pendaftaran" : "Dokumen pemain"}</h2><p className="mt-1 max-w-2xl text-xs leading-5 text-slate-500">Dokumen bersifat privat. Hanya pemilik profil, Admin, dan Coach yang ditugaskan pada klub ini yang dapat membukanya.</p></div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-medium text-slate-600">PDF, JPG, PNG · maks. 3 MiB</span>
      </div>

      <ul className={`mt-5 ${presentation === "portal" ? "grid gap-3 sm:grid-cols-2 xl:grid-cols-3" : "divide-y divide-slate-100"}`}>
        {documentTypes.map((item) => {
          const document = byType.get(item.value);
          const status = document?.status ?? "NOT_UPLOADED";
          const portalStatusClass = status === "APPROVED" ? "border-emerald-200 bg-emerald-50" : status === "REJECTED" ? "border-rose-200 bg-rose-50" : status === "PENDING" ? "border-amber-200 bg-amber-50" : "border-slate-200 bg-slate-50";
          return <li className={presentation === "portal"
            ? `flex min-w-0 flex-col justify-between gap-4 rounded-2xl border p-4 sm:p-5 ${portalStatusClass}`
            : "flex flex-col gap-3 py-4 first:pt-0 last:pb-0 sm:flex-row sm:items-start sm:justify-between"} key={item.value}>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-slate-800">{item.label}</p>
              {presentation === "portal" && <span className={`mt-3 inline-flex rounded-full border px-2.5 py-1 text-xs font-semibold ${status === "APPROVED" ? "border-emerald-200 bg-white text-emerald-800" : status === "REJECTED" ? "border-rose-200 bg-white text-rose-800" : status === "PENDING" ? "border-amber-200 bg-white text-amber-800" : "border-slate-200 bg-white text-slate-600"}`}>{formatStatus(status)}</span>}
              <p className={`mt-1 text-xs ${status === "REJECTED" ? "text-rose-700" : status === "APPROVED" ? "text-emerald-800" : "text-slate-500"}`}>{presentation === "portal" ? (document ? `${formatBytes(document.sizeBytes)} · ${formatDate(document.createdAt)}` : "Belum ada berkas yang diunggah") : `Status: ${formatStatus(status)}${document ? ` · ${formatBytes(document.sizeBytes)} · ${formatDate(document.createdAt)}` : ""}`}</p>
              {document?.status === "REJECTED" && document.reviewNote && <p className="mt-2 rounded-lg bg-rose-50 p-2.5 text-xs text-rose-800"><strong>Catatan Admin:</strong> {document.reviewNote}</p>}
              {document?.status === "APPROVED" && document.reviewedAt && <p className="mt-1 text-xs text-emerald-800">Disetujui Admin · {formatDate(document.reviewedAt)}</p>}
              {document?.coachCheckedAt && <p className="mt-1 text-xs text-slate-500">Sudah diperiksa Coach · {formatDate(document.coachCheckedAt)}</p>}
              {document && mode === "player" && <p className="mt-1 text-xs text-slate-500">{document.status === "PENDING" ? "Menunggu verifikasi Admin." : document.status === "APPROVED" ? "Dokumen telah lolos verifikasi." : "Perbaiki dokumen sesuai catatan, lalu unggah kembali."}</p>}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2">
              {document && <a className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-emerald-800 hover:bg-emerald-50" href={`/api/player-documents/${playerId}/${item.value}`} rel="noreferrer" target="_blank">Lihat privat</a>}
              {mode === "admin" && document && <>
                {document.status === "PENDING" && <>
                  <button className="rounded-lg bg-emerald-800 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" disabled={pending} onClick={() => void decide(item.value, "APPROVE")} type="button">Setujui</button>
                  <button className="rounded-lg border border-rose-200 px-3 py-2 text-xs font-semibold text-rose-700 disabled:opacity-50" disabled={pending} onClick={() => { setRejectionType(rejectionType === item.value ? null : item.value); setReviewNote(""); }} type="button">Tolak</button>
                </>}
                <button className="rounded-lg border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 disabled:opacity-50" disabled={pending} onClick={() => setDocumentToDelete(item.value)} type="button">Hapus</button>
              </>}
              {mode === "coach" && document && document.status === "PENDING" && !document.coachCheckedAt && <button className="rounded-lg border border-emerald-200 px-3 py-2 text-xs font-semibold text-emerald-800 disabled:opacity-50" disabled={pending} onClick={() => void coachCheck(item.value)} type="button">Tandai diperiksa</button>}
            </div>
            {mode === "admin" && rejectionType === item.value && <div className="w-full basis-full"><label className="text-xs font-semibold text-slate-700" htmlFor={`review-note-${item.value}`}>Alasan penolakan (wajib)</label><textarea className="mt-1.5 w-full rounded-xl border border-slate-200 px-3 py-2 text-sm" id={`review-note-${item.value}`} maxLength={500} onChange={(event) => setReviewNote(event.target.value)} rows={3} value={reviewNote} /><button className="mt-2 rounded-lg bg-rose-700 px-3 py-2 text-xs font-semibold text-white disabled:opacity-50" disabled={pending} onClick={() => void decide(item.value, "REJECT")} type="button">Kirim penolakan</button></div>}
          </li>;
        })}
      </ul>

      {canUpload && <form className="mt-6 grid gap-3 border-t border-slate-100 pt-5 sm:grid-cols-[minmax(0,1fr)_minmax(0,1.3fr)_auto] sm:items-end" onSubmit={upload}>
        <div><label className="text-xs font-semibold text-slate-700" htmlFor={`document-type-${mode}`}>Jenis dokumen</label><select className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm" disabled={pending} id={`document-type-${mode}`} onChange={(event) => setType(event.target.value as DocumentType)} value={type}>{documentTypes.map((item) => <option key={item.value} value={item.value}>{item.label}</option>)}</select></div>
        <div><label className="text-xs font-semibold text-slate-700" htmlFor={`document-file-${mode}`}>Pilih file</label><input accept=".pdf,.jpg,.jpeg,.png,application/pdf,image/jpeg,image/png" className="mt-1.5 block min-h-11 w-full rounded-xl border border-slate-200 bg-white px-2 py-2 text-xs file:mr-3 file:rounded-lg file:border-0 file:bg-emerald-50 file:px-3 file:py-1.5 file:text-xs file:font-semibold file:text-emerald-900" disabled={pending} id={`document-file-${mode}`} name="file" ref={fileInput} type="file" /></div>
        <button className="min-h-11 rounded-xl bg-[#123d2e] px-4 text-sm font-semibold text-white disabled:cursor-wait disabled:opacity-60" disabled={pending} type="submit">{pending ? "Memproses..." : byType.has(type) ? "Ganti dokumen" : "Unggah dokumen"}</button>
      </form>}
      {message && <p className={`mt-4 rounded-xl border px-4 py-3 text-sm ${message.kind === "success" ? "border-emerald-200 bg-emerald-50 text-emerald-900" : "border-rose-200 bg-rose-50 text-rose-800"}`} role={message.kind === "error" ? "alert" : "status"}>{message.text}</p>}
      {mode === "coach" && <p className="mt-4 text-xs text-slate-500">Coach dapat mencatat pemeriksaan awal. Persetujuan atau penolakan akhir hanya dilakukan Admin.</p>}
      <ValidationPopup message={message?.kind === "error" ? message.text : null} trigger={message} />
      <Dialog
        description="Dokumen akan dihapus dari penyimpanan privat. Tindakan ini tidak dapat dibatalkan."
        onOpenChange={(open) => { if (!open) setDocumentToDelete(null); }}
        open={documentToDelete !== null}
        title="Hapus dokumen?"
      >
        <div className="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
          <Button disabled={pending} onClick={() => setDocumentToDelete(null)} variant="outline">Batal</Button>
          <Button
            disabled={pending || documentToDelete === null}
            loading={pending}
            onClick={() => {
              const selectedType = documentToDelete;
              if (!selectedType) return;
              setDocumentToDelete(null);
              void remove(selectedType);
            }}
            variant="destructive"
          >
            Hapus dokumen
          </Button>
        </div>
      </Dialog>
    </section>
  );
}

function formatStatus(status: DocumentStatus) { return status === "NOT_UPLOADED" ? "Belum diunggah" : status === "APPROVED" ? "Disetujui" : status === "REJECTED" ? "Perlu diperbaiki" : "Menunggu pemeriksaan"; }
function formatBytes(value: number) { return new Intl.NumberFormat("id-ID", { maximumFractionDigits: 1 }).format(value / (1024 * 1024)) + " MB"; }
function formatDate(value: Date) { return new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeZone: "Asia/Jakarta" }).format(new Date(value)); }
