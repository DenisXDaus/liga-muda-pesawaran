"use client";

import { usePathname } from "next/navigation";
import AdminHeader from "@/components/admin/admin-header";
import AdminSidebar from "@/components/admin/admin-sidebar";

type AdminRouteChromeProps = {
  name: string | null | undefined;
  email: string | null | undefined;
};

export default function AdminRouteChrome({
  name,
  email,
}: AdminRouteChromeProps) {
  const pathname = usePathname();
  const activeSection =
    pathname === "/admin"
      ? "overview"
      : pathname === "/admin/clubs" || pathname.startsWith("/admin/clubs/")
        ? "clubs"
        : pathname === "/admin/coaches" || pathname.startsWith("/admin/coaches/")
          ? "coaches"
          : pathname === "/admin/referees" || pathname.startsWith("/admin/referees/")
            ? "referees"
          : pathname === "/admin/players" || pathname.startsWith("/admin/players/")
            ? "players"
            : pathname === "/admin/age-categories" || pathname.startsWith("/admin/age-categories/")
              ? "ageCategories"
              : pathname === "/admin/seasons" || pathname.startsWith("/admin/seasons/")
                ? "seasons"
                : pathname === "/admin/competitions" || pathname.startsWith("/admin/competitions/")
                  ? "competitions"
                  : pathname === "/admin/matches" || pathname.startsWith("/admin/matches/")
                    ? "matches"
                    : "other";

  return (
    <>
      <AdminSidebar activeSection={activeSection} />
      <AdminHeader
        activeSection={activeSection}
        name={name}
        email={email}
      />
    </>
  );
}
