"use client";

import { useActionState } from "react";
import { ValidationPopup } from "@/components/ui/validation-popup";
import StatusChangeControl from "@/components/admin/status-change-control";
import { createCompetitionClubAction, registerCompetitionPlayerAction, setCompetitionClubStatusAction } from "../actions";
import { RegistrationStatus } from "@/generated/prisma/enums";

type FormResult = { message: string | null; error: boolean };
const initialState: FormResult = { message: null, error: false };

export function AddClubForm({ competitionId, clubs, open }: { competitionId: string; clubs: Array<{ id: string; name: string; city: string | null }>; open: boolean }) {
  const action = createCompetitionClubAction.bind(null, competitionId);
  const [state, formAction, pending] = useActionState(action, initialState);
  return (
    <>
      <form action={formAction} className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="clubId">Pilih klub peserta</label>
        <select className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm" defaultValue="" disabled={!open} id="clubId" name="clubId" required>
          <option disabled value="">Pilih klub aktif</option>
          {clubs.map((club) => <option key={club.id} value={club.id}>{club.name}{club.city ? ` · ${club.city}` : ""}</option>)}
        </select>
        <button className="min-h-11 rounded-xl bg-[#123d2e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" disabled={pending || !clubs.length || !open} type="submit">{pending ? "Menambahkan..." : "Tambah klub"}</button>
      </form>
      {!open && <p className="mt-2 text-xs text-amber-800">Klub dapat ditambahkan saat kompetisi masih draf atau pendaftaran sedang dibuka.</p>}
      {!clubs.length && <p className="mt-2 text-xs text-slate-500">Tidak ada klub aktif lain yang dapat ditambahkan.</p>}
      {state.message && <p className={`mt-3 rounded-xl border p-3 text-sm ${state.error ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`} role={state.error ? "alert" : "status"}>{state.message}</p>}
      <ValidationPopup fieldErrors={{}} message={state.error ? state.message : null} trigger={state} />
    </>
  );
}

export function CompetitionClubStatus({ id, status }: { id: string; status: RegistrationStatus }) {
  const options: Record<RegistrationStatus, { value: RegistrationStatus; label: string }[]> = {
    PENDING: [
      { value: RegistrationStatus.PENDING, label: "Menunggu" },
      { value: RegistrationStatus.APPROVED, label: "Disetujui" },
      { value: RegistrationStatus.REJECTED, label: "Ditolak" },
      { value: RegistrationStatus.WITHDRAWN, label: "Ditarik" },
    ],
    APPROVED: [
      { value: RegistrationStatus.APPROVED, label: "Disetujui" },
      { value: RegistrationStatus.WITHDRAWN, label: "Ditarik" },
    ],
    REJECTED: [
      { value: RegistrationStatus.REJECTED, label: "Ditolak" },
      { value: RegistrationStatus.PENDING, label: "Menunggu ulang" },
      { value: RegistrationStatus.WITHDRAWN, label: "Ditarik" },
    ],
    WITHDRAWN: [
      { value: RegistrationStatus.WITHDRAWN, label: "Ditarik" },
      { value: RegistrationStatus.PENDING, label: "Menunggu ulang" },
    ],
  };
  return <StatusChangeControl
    action={setCompetitionClubStatusAction.bind(null, id)}
    description={(next) => `Ubah status pendaftaran klub menjadi ${options[status].find((item) => item.value === next)?.label.toLowerCase()}. Riwayat pendaftaran tetap dipertahankan.`}
    options={options[status]}
    reasonLabel="Alasan penolakan"
    reasonRequiredFor={[RegistrationStatus.REJECTED]}
    title="Ubah status pendaftaran klub"
    value={status}
  />;
}

export function AddPlayerForm({ competitionId, open, players }: { competitionId: string; open: boolean; players: Array<{ id: string; fullName: string; age: number; jerseyNumber: number | null; club: { name: string } }> }) {
  const action = registerCompetitionPlayerAction.bind(null, competitionId);
  const [state, formAction, pending] = useActionState(action, initialState);
  return (
    <>
      <form action={formAction} className="flex flex-col gap-2 sm:flex-row">
        <label className="sr-only" htmlFor="playerId">Pilih pemain eligible</label>
        <select className="min-h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-sm" defaultValue="" disabled={!open} id="playerId" name="playerId" required>
          <option disabled value="">Pilih pemain dari klub yang disetujui</option>
          {players.map((player) => <option key={player.id} value={player.id}>{player.fullName} · {player.age} tahun · {player.club.name}{player.jerseyNumber ? ` · #${player.jerseyNumber}` : ""}</option>)}
        </select>
        <button className="min-h-11 rounded-xl bg-[#123d2e] px-4 py-2 text-sm font-semibold text-white disabled:opacity-60" disabled={pending || !open || !players.length} type="submit">{pending ? "Mendaftarkan..." : "Daftarkan pemain"}</button>
      </form>
      {!open && <p className="mt-2 text-xs text-amber-800">Pendaftaran pemain belum dibuka, berada di luar periode, atau musim/kategori tidak memenuhi syarat.</p>}
      {open && !players.length && <p className="mt-2 text-xs text-slate-500">Belum ada pemain eligible yang belum terdaftar pada musim ini.</p>}
      {state.message && <p className={`mt-3 rounded-xl border p-3 text-sm ${state.error ? "border-rose-200 bg-rose-50 text-rose-800" : "border-emerald-200 bg-emerald-50 text-emerald-900"}`} role={state.error ? "alert" : "status"}>{state.message}</p>}
      <ValidationPopup fieldErrors={{}} message={state.error ? state.message : null} trigger={state} />
    </>
  );
}
