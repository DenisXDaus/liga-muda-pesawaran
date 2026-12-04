
import { Suspense, type ReactNode } from "react";
import { connection } from "next/server";
import { requireAdmin } from "@/lib/admin-auth";
import AdminShell from "@/components/admin/admin-shell";

export default function AdminLayout({ children }: { children: ReactNode }) {
  return (
    <Suspense fallback={<AdminLoading />}>
      <AuthorizedAdminLayout>{children}</AuthorizedAdminLayout>
    </Suspense>
  );
}

async function AuthorizedAdminLayout({ children }: { children: ReactNode }) {
  await connection();

  const admin = await requireAdmin();

  return (
    <AdminShell name={admin.name} email={admin.email}>
      {children}
    </AdminShell>
  );
}

function AdminLoading() {
  return (
    <main
      className="flex min-h-screen items-center justify-center bg-slate-50 px-6"
      role="status"
    >
      <div className="flex items-center gap-3 rounded-2xl border border-slate-200 bg-white px-5 py-4 shadow-sm">
        <span
          aria-hidden="true"
          className="h-5 w-5 animate-spin rounded-full border-2 border-emerald-900/20 border-t-emerald-900"
        />
        <span className="text-sm font-medium text-slate-700">
          Memeriksa akses admin…
        </span>
      </div>
    </main>
  );
}
