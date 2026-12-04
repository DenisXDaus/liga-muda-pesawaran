import "server-only";

import { notFound, redirect } from "next/navigation";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";

export async function requireCoach() {
  try {
    return await requireRole(UserRole.COACH);
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") redirect("/login");
    if (error instanceof Error && error.message === "Forbidden") notFound();
    throw error;
  }
}
