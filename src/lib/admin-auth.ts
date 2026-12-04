import "server-only";

import { cache } from "react";
import { notFound, redirect } from "next/navigation";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";

/** Reuse the verified admin session across the Admin route render. */
export const requireAdmin = cache(async () => {
  try {
    return await requireRole(UserRole.ADMIN);
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") {
      redirect("/login");
    }

    if (error instanceof Error && error.message === "Forbidden") {
      notFound();
    }

    throw error;
  }
});
