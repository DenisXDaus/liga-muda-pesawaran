
import "server-only";

import { auth } from "../../auth";
import { prisma } from "./prisma";
import type { UserRole } from "../generated/prisma/enums";

export async function getSession() {
  return auth();
}

export async function requireUser() {
  const session = await getSession();

  if (!session?.user?.id) {
    throw new Error("Unauthorized");
  }

  // Periksa ulang akun dan role dari database.
  const user = await prisma.users.findUnique({
    where: { id: session.user.id },
    select: {
      id: true,
      role: true,
      isActive: true,
    },
  });

  if (!user || !user.isActive) {
    throw new Error("Unauthorized");
  }

  // Gunakan role terbaru dari database, bukan hanya JWT.
  return {
    ...session.user,
    id: user.id,
    role: user.role,
  };
}

export async function requireRole(
  ...allowedRoles: [UserRole, ...UserRole[]]
) {
  const user = await requireUser();

  if (!allowedRoles.includes(user.role)) {
    throw new Error("Forbidden");
  }

  return user;
}
