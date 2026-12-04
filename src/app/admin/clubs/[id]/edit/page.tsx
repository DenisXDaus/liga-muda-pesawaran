import { Suspense } from "react";
import { connection } from "next/server";
import { notFound } from "next/navigation";
import Link from "next/link";
import { getClubById } from "@/lib/dal/clubs";
import EditClubForm from "../../_components/edit-club-form";

type EditClubPageProps = {
  params: Promise<{ id: string }>;
};

async function EditClubContent({ params }: EditClubPageProps) {
  await connection();

  const { id } = await params;
  const club = await getClubById(id);

  if (!club) notFound();

  return (
    <div className="space-y-6">
      <div>
        <Link
          href={`/admin/clubs/${club.id}`}
          className="text-sm font-medium text-emerald-700 hover:text-emerald-800"
        >
          ← Kembali ke detail klub
        </Link>

        <h1 className="mt-3 text-2xl font-bold text-slate-900">
          Edit Klub
        </h1>

        <p className="mt-1 text-sm text-slate-500">
          Perbarui informasi klub {club.name}.
        </p>
      </div>

      <EditClubForm club={club} />
    </div>
  );
}

function EditClubLoading() {
  return (
    <div className="animate-pulse space-y-4">
      <div className="h-8 w-40 rounded bg-slate-200" />
      <div className="h-64 rounded-xl bg-slate-100" />
    </div>
  );
}

export default function EditClubPage(props: EditClubPageProps) {
  return (
    <Suspense fallback={<EditClubLoading />}>
      <EditClubContent {...props} />
    </Suspense>
  );
}