import type { UserRole } from "@/generated/prisma/enums";

export const dashboardByRole: Record<UserRole, string> = {
  ADMIN: "/admin",
  COACH: "/coach",
  PLAYER: "/player",
  REFEREE: "/referee",
};

export function getDashboardPathForRole(role: string | null | undefined): string | null {
  if (!role || !Object.hasOwn(dashboardByRole, role)) return null;
  return dashboardByRole[role as UserRole];
}
