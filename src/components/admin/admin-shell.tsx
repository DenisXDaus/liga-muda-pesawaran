"use client";

import { useState, type ReactNode } from "react";
import { usePathname } from "next/navigation";
import AdminHeader from "@/components/admin/admin-header";
import AdminSidebar, { type AdminActiveSection } from "@/components/admin/admin-sidebar";

type AdminShellProps = {
  children: ReactNode;
  name: string | null | undefined;
  email: string | null | undefined;
};

export function resolveAdminSection(pathname: string): AdminActiveSection {
  if (pathname === "/admin") return "overview";
  if (pathname === "/admin/clubs" || pathname.startsWith("/admin/clubs/")) return "clubs";
  if (pathname === "/admin/coaches" || pathname.startsWith("/admin/coaches/")) return "coaches";
  if (pathname === "/admin/referees" || pathname.startsWith("/admin/referees/")) return "referees";
  if (pathname === "/admin/players" || pathname.startsWith("/admin/players/")) return "players";
  if (pathname === "/admin/age-categories" || pathname.startsWith("/admin/age-categories/")) return "ageCategories";
  if (pathname === "/admin/seasons" || pathname.startsWith("/admin/seasons/")) return "seasons";
  if (pathname === "/admin/competitions" || pathname.startsWith("/admin/competitions/")) return "competitions";
  if (pathname === "/admin/registrations" || pathname.startsWith("/admin/registrations/")) return "registrations";
  if (pathname === "/admin/matches" || pathname.startsWith("/admin/matches/")) return "matches";
  if (pathname === "/admin/live" || pathname.startsWith("/admin/live/")) return "live";
  if (pathname === "/admin/standings" || pathname.startsWith("/admin/standings/")) return "standings";
  if (pathname === "/admin/stats" || pathname.startsWith("/admin/stats/")) return "stats";
  return "other";
}

export default function AdminShell({ children, name, email }: AdminShellProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeSection = resolveAdminSection(pathname);

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      <AdminSidebar
        activeSection={activeSection}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
      />
      <div className={`min-h-screen transition-[padding] duration-200 ${collapsed ? "lg:pl-20" : "lg:pl-68"}`}>
        <AdminHeader
          activeSection={activeSection}
          email={email}
          name={name}
          onOpenMobile={() => setMobileOpen(true)}
        />
        <main className="mx-auto w-full max-w-[1440px] px-4 py-6 sm:px-8 sm:py-8 lg:px-10">
          {children}
        </main>
      </div>
    </div>
  );
}
