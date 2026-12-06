import "server-only";

import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";

export async function getAdminDashboardData() {
  const admin = await requireRole(UserRole.ADMIN);

  const [clubCount, activeClubCount, inactiveClubCount, playerCount, coachCount, competitionCount, matchCount, auditLogs] =
    await prisma.$transaction([
      prisma.clubs.count(),
      prisma.clubs.count({ where: { isActive: true } }),
      prisma.clubs.count({ where: { isActive: false } }),
      prisma.player_profiles.count(),
      prisma.coach_profiles.count(),
      prisma.competitions.count(),
      prisma.matches.count(),
      prisma.audit_logs.findMany({
        orderBy: { createdAt: "desc" },
        take: 6,
        select: {
          action: true,
          entityType: true,
          entityId: true,
          createdAt: true,
          actor: {
            select: { fullName: true },
          },
        },
      }),
    ]);

  return {
    adminName: admin.name ?? null,
    stats: {
      clubs: {
        total: clubCount,
        active: activeClubCount,
        inactive: inactiveClubCount,
      },
      players: playerCount,
      coaches: coachCount,
      competitions: competitionCount,
      matches: matchCount,
    },
    activities: auditLogs.map((log) => ({
      action: log.action,
      entityType: log.entityType,
      entityId: log.entityId,
      createdAt: log.createdAt,
      actorName: log.actor?.fullName ?? null,
    })),
  };
}
