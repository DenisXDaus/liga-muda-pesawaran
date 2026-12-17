"use client";

import { useState } from "react";
import { usePathname } from "next/navigation";
import AdminHeader from "@/components/admin/admin-header";
import AdminSidebar from "@/components/admin/admin-sidebar";
import { resolveAdminSection } from "@/components/admin/admin-shell";

type AdminRouteChromeProps = {
  name: string | null | undefined;
  email: string | null | undefined;
};

export default function AdminRouteChrome({
  name,
  email,
}: AdminRouteChromeProps) {
  const pathname = usePathname();
  const [collapsed, setCollapsed] = useState(false);
  const [mobileOpen, setMobileOpen] = useState(false);
  const activeSection = resolveAdminSection(pathname);

  return (
    <>
      <AdminSidebar
        activeSection={activeSection}
        collapsed={collapsed}
        mobileOpen={mobileOpen}
        onCloseMobile={() => setMobileOpen(false)}
        onToggleCollapse={() => setCollapsed((prev) => !prev)}
      />
      <AdminHeader
        activeSection={activeSection}
        email={email}
        name={name}
        onOpenMobile={() => setMobileOpen(true)}
      />
    </>
  );
}
