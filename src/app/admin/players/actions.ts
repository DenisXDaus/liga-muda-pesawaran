"use server";

import { createHash } from "node:crypto";
import { hash } from "bcryptjs";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@/generated/prisma/client";
import { UserRole } from "@/generated/prisma/enums";
import { requireRole } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { createPlayerSchema, playerAccountSchema, playerInvitationSchema, playerSchema, type PlayerFormState } from "@/lib/validations/player";
import { z } from "zod";

const emptyState: PlayerFormState = { status: "idle", message: null, fieldErrors: {} };
const idSchema = z.string().uuid();

async function assertCanManageClub(clubId: string, userId: string, role: UserRole, allowInactive = false) {
  const club = await prisma.clubs.findFirst({
    where: { id: clubId, ...(role === UserRole.COACH || !allowInactive ? { isActive: true } : {}), ...(role === UserRole.COACH ? { assignments: { some: { coach: { userId }, endedAt: null } } } : {}) },
    select: { id: true },
  });
  return Boolean(club);
}

async function assertCanManagePlayer(playerId: string, userId: string, role: UserRole) {
  const player = await prisma.player_profiles.findFirst({
    where: { id: playerId, ...(role === UserRole.COACH ? { isActive: true, club: { isActive: true, assignments: { some: { coach: { userId }, endedAt: null } } } } : {}) },
    select: { id: true, clubId: true, userId: true, isActive: true },
  });
  return player;
}

export async function createPlayerAction(_state: PlayerFormState, formData: FormData): Promise<PlayerFormState> {
  const actor = await requireRole(UserRole.ADMIN, UserRole.COACH);
  const parsed = createPlayerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Periksa kembali data pemain.", fieldErrors: parsed.error.flatten().fieldErrors };
  if (parsed.data.password && Buffer.byteLength(parsed.data.password, "utf8") > 72) return { ...emptyState, status: "error", message: "Password awal terlalu panjang." };
  if (!(await assertCanManageClub(parsed.data.clubId, actor.id, actor.role))) return { ...emptyState, status: "error", message: "Klub tidak tersedia atau Anda tidak memiliki akses." };
  const passwordHash = parsed.data.password ? await hash(parsed.data.password, 12) : null;
  const basePath = actor.role === UserRole.ADMIN ? "/admin/players" : "/coach/players";
  let playerId: string;
  try {
    playerId = await prisma.$transaction(async (tx) => {
      const club = await tx.clubs.findFirst({ where: { id: parsed.data.clubId, isActive: true, ...(actor.role === UserRole.COACH ? { assignments: { some: { endedAt: null, coach: { userId: actor.id } } } } : {}) }, select: { id: true } });
      if (!club) throw new Error("CLUB_NOT_AVAILABLE");
      const created = await tx.player_profiles.create({ data: { fullName: parsed.data.fullName, clubId: parsed.data.clubId, birthDate: new Date(`${parsed.data.birthDate}T00:00:00.000Z`), position: parsed.data.position, jerseyNumber: parsed.data.jerseyNumber, school: parsed.data.school, photoUrl: parsed.data.photoUrl, nis: parsed.data.nis, nisn: parsed.data.nisn, address: parsed.data.address, guardianName: parsed.data.guardianName, guardianPhone: parsed.data.guardianPhone }, select: { id: true, fullName: true, clubId: true, birthDate: true, position: true, jerseyNumber: true, school: true, photoUrl: true, nis: true, nisn: true } });
      await tx.audit_logs.create({ data: { actorId: actor.id, action: "CREATE", entityType: "player", entityId: created.id, beforeData: Prisma.DbNull, afterData: created } });
      if (parsed.data.email && passwordHash) {
        const user = await tx.users.create({ data: { fullName: created.fullName, email: parsed.data.email, passwordHash, role: UserRole.PLAYER, isActive: true }, select: { id: true } });
        await tx.player_profiles.update({ where: { id: created.id }, data: { userId: user.id } });
        await tx.audit_logs.create({ data: { actorId: actor.id, action: "CREATE_ACCOUNT", entityType: "player", entityId: created.id, beforeData: Prisma.DbNull, afterData: { userId: user.id, role: UserRole.PLAYER, email: parsed.data.email, isActive: true } } });
      }
      return created.id;
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "CLUB_NOT_AVAILABLE") return { ...emptyState, status: "error", message: "Klub tidak tersedia atau Anda tidak memiliki akses." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") return { ...emptyState, status: "error", message: "Klub tidak ditemukan." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { ...emptyState, status: "error", message: "Email tersebut sudah digunakan.", fieldErrors: { email: ["Gunakan email yang berbeda."] } };
    return { ...emptyState, status: "error", message: "Pemain belum berhasil disimpan. Silakan coba lagi." };
  }
  revalidatePath(basePath);
  redirect(`${basePath}/${playerId}?created=1`);
}

export async function updatePlayerAction(id: string, _state: PlayerFormState, formData: FormData): Promise<PlayerFormState> {
  const actor = await requireRole(UserRole.ADMIN, UserRole.COACH);
  if (!idSchema.safeParse(id).success) return { ...emptyState, status: "error", message: "ID pemain tidak valid." };
  const parsed = playerSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Periksa kembali data pemain.", fieldErrors: parsed.error.flatten().fieldErrors };
  const current = await assertCanManagePlayer(id, actor.id, actor.role);
  if (!current) return { ...emptyState, status: "error", message: "Pemain tidak ditemukan atau Anda tidak memiliki akses." };
  if (!(await assertCanManageClub(parsed.data.clubId, actor.id, actor.role, actor.role === UserRole.ADMIN && parsed.data.clubId === current.clubId))) return { ...emptyState, status: "error", message: "Klub tidak tersedia atau Anda tidak memiliki akses." };
  const basePath = actor.role === UserRole.ADMIN ? "/admin/players" : "/coach/players";
  try {
    await prisma.$transaction(async (tx) => {
      const before = await tx.player_profiles.findFirst({ where: { id, ...(actor.role === UserRole.COACH ? { isActive: true, club: { isActive: true, assignments: { some: { endedAt: null, coach: { userId: actor.id } } } } } : {}) }, select: { id: true, userId: true, fullName: true, clubId: true, birthDate: true, position: true, jerseyNumber: true, school: true, photoUrl: true, nis: true, nisn: true, isActive: true, address: true, guardianName: true, guardianPhone: true } });
      if (!before) throw new Error("PLAYER_NOT_FOUND");
      const targetClub = await tx.clubs.findFirst({ where: { id: parsed.data.clubId, ...(actor.role === UserRole.COACH || parsed.data.clubId !== before.clubId ? { isActive: true } : {}), ...(actor.role === UserRole.COACH ? { assignments: { some: { endedAt: null, coach: { userId: actor.id } } } } : {}) }, select: { id: true } });
      if (!targetClub) throw new Error("CLUB_NOT_AVAILABLE");
      if (before.clubId !== parsed.data.clubId && await tx.competition_players.count({ where: { playerProfileId: id } })) throw new Error("PLAYER_HAS_REGISTRATIONS");
      const after = await tx.player_profiles.update({ where: { id }, data: { ...parsed.data, birthDate: new Date(`${parsed.data.birthDate}T00:00:00.000Z`) }, select: { id: true, fullName: true, clubId: true, birthDate: true, position: true, jerseyNumber: true, school: true, photoUrl: true, nis: true, nisn: true } });
      if (before.userId) await tx.users.update({ where: { id: before.userId }, data: { fullName: parsed.data.fullName } });
      const sensitiveFieldsChanged = [
        before.address !== parsed.data.address ? "address" : null,
        before.guardianName !== parsed.data.guardianName ? "guardianName" : null,
        before.guardianPhone !== parsed.data.guardianPhone ? "guardianPhone" : null,
      ].filter((field): field is string => field !== null);
      const safeBefore = {
        id: before.id,
        fullName: before.fullName,
        clubId: before.clubId,
        birthDate: before.birthDate,
        position: before.position,
        jerseyNumber: before.jerseyNumber,
        school: before.school,
        photoUrl: before.photoUrl,
        nis: before.nis,
        nisn: before.nisn,
      };
      await tx.audit_logs.create({ data: { actorId: actor.id, action: "UPDATE", entityType: "player", entityId: id, beforeData: safeBefore, afterData: { ...after, sensitiveFieldsChanged } } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "CLUB_NOT_AVAILABLE") return { ...emptyState, status: "error", message: "Klub tidak tersedia atau Anda tidak memiliki akses." };
    if (error instanceof Error && error.message === "PLAYER_NOT_FOUND") return { ...emptyState, status: "error", message: "Pemain tidak ditemukan." };
    if (error instanceof Error && error.message === "PLAYER_HAS_REGISTRATIONS") return { ...emptyState, status: "error", message: "Klub tidak dapat diganti karena pemain sudah memiliki riwayat pendaftaran kompetisi." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2003") return { ...emptyState, status: "error", message: "Klub tidak ditemukan." };
    return { ...emptyState, status: "error", message: "Perubahan biodata belum berhasil disimpan." };
  }
  revalidatePath(basePath);
  revalidatePath(`${basePath}/${id}`);
  redirect(`${basePath}/${id}?updated=1`);
}

export async function setPlayerAccountActiveAction(id: string, active: boolean) {
  const actor = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success || typeof active !== "boolean") return;
  const profile = await prisma.player_profiles.findUnique({ where: { id }, select: { id: true, isActive: true, userId: true, user: { select: { isActive: true } } } });
  if (!profile?.userId || !profile.user) return;
  if (active && !profile.isActive) return;
  await prisma.$transaction(async (tx) => {
    await tx.users.update({ where: { id: profile.userId! }, data: { isActive: active } });
    await tx.audit_logs.create({ data: { actorId: actor.id, action: active ? "ACTIVATE_ACCOUNT" : "DEACTIVATE_ACCOUNT", entityType: "player", entityId: id, beforeData: { accountActive: profile.user!.isActive }, afterData: { accountActive: active } } });
  });
  revalidatePath("/admin/players");
  revalidatePath(actor.role === UserRole.ADMIN ? `/admin/players/${id}` : `/coach/players/${id}`);
}

export async function setPlayerProfileActiveAction(id: string, active: boolean) {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success || typeof active !== "boolean") return;
  await prisma.$transaction(async (tx) => {
    const before = await tx.player_profiles.findUnique({ where: { id }, select: { id: true, isActive: true, userId: true, user: { select: { isActive: true } } } });
    if (!before) return;
    if (!active) {
      await tx.player_invitations.updateMany({
        where: { playerId: id, acceptedAt: null, revokedAt: null },
        data: { revokedAt: new Date() },
      });
    }
    if (before.isActive === active) return;
    await tx.player_profiles.update({ where: { id }, data: { isActive: active } });
    if (!active && before.userId && before.user?.isActive) {
      await tx.users.update({ where: { id: before.userId }, data: { isActive: false } });
    }
    await tx.audit_logs.create({ data: { actorId: admin.id, action: active ? "RESTORE" : "ARCHIVE", entityType: "player", entityId: id, beforeData: { profileActive: before.isActive, accountActive: before.user?.isActive ?? null }, afterData: { profileActive: active, accountActive: active ? (before.user?.isActive ?? null) : false } } });
  });
  revalidatePath("/admin/players");
  revalidatePath(`/admin/players/${id}`);
}

export async function deletePlayerAction(id: string) {
  const actor = await requireRole(UserRole.ADMIN, UserRole.COACH);
  if (!idSchema.safeParse(id).success) return;
  const profile = await assertCanManagePlayer(id, actor.id, actor.role);
  if (!profile) return;
  await prisma.$transaction(async (tx) => {
    const current = await tx.player_profiles.findFirst({ where: { id, ...(actor.role === UserRole.COACH ? { isActive: true, club: { isActive: true, assignments: { some: { endedAt: null, coach: { userId: actor.id } } } } } : {}) }, select: { id: true, fullName: true, clubId: true, userId: true, isActive: true, user: { select: { isActive: true } } } });
    if (!current) return;
    const [registrations, documents, invitations, userDocuments, createdInvitations, coachProfile, reviewedDocuments, checkedDocuments, news, media, approvals, adjustments] = await Promise.all([
      tx.competition_players.count({ where: { playerProfileId: id } }),
      tx.player_documents.count({ where: { playerId: id } }),
      tx.player_invitations.count({ where: { playerId: id } }),
      current.userId ? tx.player_documents.count({ where: { uploadedBy: current.userId } }) : Promise.resolve(0),
      current.userId ? tx.player_invitations.count({ where: { createdBy: current.userId } }) : Promise.resolve(0),
      current.userId ? tx.coach_profiles.count({ where: { userId: current.userId } }) : Promise.resolve(0),
      current.userId ? tx.player_documents.count({ where: { reviewedBy: current.userId } }) : Promise.resolve(0),
      current.userId ? tx.player_documents.count({ where: { coachCheckedBy: current.userId } }) : Promise.resolve(0),
      current.userId ? tx.news.count({ where: { authorId: current.userId } }) : Promise.resolve(0),
      current.userId ? tx.match_media.count({ where: { uploadedBy: current.userId } }) : Promise.resolve(0),
      current.userId ? tx.matches.count({ where: { approvedBy: current.userId } }) : Promise.resolve(0),
      current.userId ? tx.standing_adjustments.count({ where: { createdBy: current.userId } }) : Promise.resolve(0),
    ]);
    const hasHistory = registrations + documents + invitations + userDocuments + createdInvitations + coachProfile + reviewedDocuments + checkedDocuments + news + media + approvals + adjustments > 0;
    if (!hasHistory) {
      await tx.player_profiles.delete({ where: { id } });
      if (current.userId) await tx.users.delete({ where: { id: current.userId } });
      await tx.audit_logs.create({ data: { actorId: actor.id, action: "DELETE", entityType: "player", entityId: id, beforeData: { fullName: current.fullName, clubId: current.clubId }, afterData: { deleted: true } } });
      return;
    }
    await tx.player_profiles.update({ where: { id }, data: { isActive: false } });
    if (current.userId && current.user?.isActive) await tx.users.update({ where: { id: current.userId }, data: { isActive: false } });
    await tx.player_invitations.updateMany({ where: { playerId: id, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
    await tx.audit_logs.create({ data: { actorId: actor.id, action: "ARCHIVE", entityType: "player", entityId: id, beforeData: { profileActive: current.isActive, accountActive: current.user?.isActive ?? null }, afterData: { profileActive: false, accountActive: false, retainedHistory: true } } });
  }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  const basePath = actor.role === UserRole.ADMIN ? "/admin/players" : "/coach/players";
  revalidatePath(basePath);
  revalidatePath(`${basePath}/${id}`);
}

export async function createPlayerAccountAction(id: string, _state: PlayerFormState, formData: FormData): Promise<PlayerFormState> {
  const actor = await requireRole(UserRole.ADMIN, UserRole.COACH);
  if (!idSchema.safeParse(id).success) return { ...emptyState, status: "error", message: "ID pemain tidak valid." };
  const parsed = playerAccountSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { status: "error", message: "Periksa email dan password awal.", fieldErrors: parsed.error.flatten().fieldErrors };
  if (Buffer.byteLength(parsed.data.password, "utf8") > 72) return { ...emptyState, status: "error", message: "Password awal terlalu panjang." };
  const profile = await assertCanManagePlayer(id, actor.id, actor.role);
  if (!profile?.isActive) return { ...emptyState, status: "error", message: "Profil tidak ditemukan, tidak aktif, atau Anda tidak memiliki akses." };
  if (profile.userId) return { ...emptyState, status: "error", message: "Profil ini sudah memiliki akun." };
  const passwordHash = await hash(parsed.data.password, 12);
  try {
    await prisma.$transaction(async (tx) => {
      const current = await tx.player_profiles.findFirst({ where: { id, isActive: true, userId: null, ...(actor.role === UserRole.COACH ? { club: { isActive: true, assignments: { some: { endedAt: null, coach: { userId: actor.id } } } } } : {}) }, select: { id: true, fullName: true } });
      if (!current) throw new Error("PLAYER_NOT_AVAILABLE");
      const user = await tx.users.create({ data: { fullName: current.fullName, email: parsed.data.email, passwordHash, role: UserRole.PLAYER, isActive: true }, select: { id: true } });
      const linked = await tx.player_profiles.updateMany({ where: { id, userId: null, isActive: true }, data: { userId: user.id } });
      if (linked.count !== 1) throw new Error("PLAYER_NOT_AVAILABLE");
      await tx.player_invitations.updateMany({ where: { playerId: id, acceptedAt: null, revokedAt: null }, data: { revokedAt: new Date() } });
      await tx.audit_logs.create({ data: { actorId: actor.id, action: "CREATE_ACCOUNT", entityType: "player", entityId: id, beforeData: Prisma.DbNull, afterData: { userId: user.id, email: parsed.data.email, role: UserRole.PLAYER } } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "PLAYER_NOT_AVAILABLE") return { ...emptyState, status: "error", message: "Profil tidak tersedia atau sudah memiliki akun." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { status: "error", message: "Email sudah digunakan.", fieldErrors: { email: ["Gunakan email yang berbeda."] } };
    return { ...emptyState, status: "error", message: "Akun Player belum berhasil dibuat." };
  }
  revalidatePath(actor.role === UserRole.ADMIN ? `/admin/players/${id}` : `/coach/players/${id}`);
  return { status: "idle", message: "Akun Player berhasil dibuat. Sampaikan email dan password secara pribadi.", fieldErrors: {} };
}

export async function resetPlayerPasswordAction(id: string, _state: PlayerFormState, formData: FormData): Promise<PlayerFormState> {
  const admin = await requireRole(UserRole.ADMIN);
  if (!idSchema.safeParse(id).success) return { ...emptyState, status: "error", message: "ID pemain tidak valid." };
  const parsed = z.object({ password: z.string().min(12).max(72) }).safeParse({ password: formData.get("password") });
  if (!parsed.success || Buffer.byteLength(parsed.data.password, "utf8") > 72) return { ...emptyState, status: "error", message: "Password baru minimal 12 karakter dan maksimal 72 byte." };
  const profile = await prisma.player_profiles.findUnique({ where: { id }, select: { id: true, userId: true } });
  if (!profile?.userId) return { ...emptyState, status: "error", message: "Akun Player belum tersedia." };
  const passwordHash = await hash(parsed.data.password, 12);
  await prisma.$transaction(async (tx) => {
    await tx.users.update({ where: { id: profile.userId! }, data: { passwordHash } });
    await tx.audit_logs.create({ data: { actorId: admin.id, action: "RESET_PASSWORD", entityType: "player", entityId: id, beforeData: { passwordChanged: false }, afterData: { passwordChanged: true } } });
  });
  revalidatePath(`/admin/players/${id}`);
  return { status: "idle", message: "Password berhasil diubah. Sampaikan secara pribadi kepada Player.", fieldErrors: {} };
}

export async function acceptPlayerInvitationAction(_state: { error: string | null }, formData: FormData): Promise<{ error: string | null }> {
  const parsed = playerInvitationSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: "Periksa email, token undangan, dan password." };
  if (Buffer.byteLength(parsed.data.password, "utf8") > 72) return { error: "Password terlalu panjang." };
  const tokenHash = createHash("sha256").update(parsed.data.token).digest("hex");
  const passwordHash = await hash(parsed.data.password, 12);
  try {
    await prisma.$transaction(async (tx) => {
      const invitation = await tx.player_invitations.findUnique({ where: { tokenHash }, select: { id: true, playerId: true, expiresAt: true, acceptedAt: true, revokedAt: true, player: { select: { fullName: true, userId: true, isActive: true } } } });
      if (!invitation || invitation.acceptedAt || invitation.revokedAt || invitation.expiresAt <= new Date() || invitation.player.userId || !invitation.player.isActive) throw new Error("INVITATION_INVALID");
      const consumed = await tx.player_invitations.updateMany({ where: { id: invitation.id, acceptedAt: null, revokedAt: null, expiresAt: { gt: new Date() } }, data: { acceptedAt: new Date() } });
      if (consumed.count !== 1) throw new Error("INVITATION_INVALID");
      const user = await tx.users.create({ data: { fullName: invitation.player.fullName, email: parsed.data.email, passwordHash, role: UserRole.PLAYER, isActive: true }, select: { id: true } });
      const linked = await tx.player_profiles.updateMany({ where: { id: invitation.playerId, userId: null, isActive: true }, data: { userId: user.id } });
      if (linked.count !== 1) throw new Error("INVITATION_INVALID");
      await tx.audit_logs.create({ data: { actorId: null, action: "ACCEPT_INVITATION", entityType: "player", entityId: invitation.playerId, beforeData: { account: "unlinked" }, afterData: { account: "linked", role: UserRole.PLAYER } } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
  } catch (error) {
    if (error instanceof Error && error.message === "INVITATION_INVALID") return { error: "Undangan tidak berlaku, sudah digunakan, atau telah kedaluwarsa." };
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return { error: "Email tersebut sudah memiliki akun." };
    return { error: "Akun belum berhasil dibuat. Silakan periksa email atau coba lagi." };
  }
  redirect("/login?account=created");
}
