import "server-only";

import { notFound, redirect } from "next/navigation";
import { getOwnPlayerProfile } from "@/lib/dal/players";

export async function getPlayerPortalProfile() {
  let profile: Awaited<ReturnType<typeof getOwnPlayerProfile>>;
  try {
    profile = await getOwnPlayerProfile();
  } catch (error) {
    if (error instanceof Error && error.message === "Unauthorized") redirect("/login");
    if (error instanceof Error && error.message === "Forbidden") notFound();
    throw error;
  }
  if (!profile) notFound();
  return profile;
}
