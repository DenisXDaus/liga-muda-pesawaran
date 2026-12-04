import type { ReactNode } from "react";
import AdminRouteChrome from "@/components/admin/admin-route-chrome";

type AdminShellProps = {
  children: ReactNode;
  name: string | null | undefined;
  email: string | null | undefined;
};

export default function AdminShell({ children, name, email }: AdminShellProps) {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <div className="min-h-screen lg:pl-72">
        <AdminRouteChrome name={name} email={email} />
        <main className="mx-auto w-full max-w-[1440px] px-5 py-7 sm:px-8 sm:py-9 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
