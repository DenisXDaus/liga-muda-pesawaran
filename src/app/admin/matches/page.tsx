import { Suspense } from "react";
import { connection } from "next/server";
import { MatchStatus } from "@/generated/prisma/enums";
import { getAdminMatches, getMatchFormOptions } from "@/lib/dal/matches";
import { PENDING_MATCH_MIGRATION_MESSAGE } from "@/lib/match-rules";
import MatchCenterClient from "./_components/match-center-client";

export default function AdminMatchesPage({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    competitionId?: string;
    seasonId?: string;
    ageCategoryId?: string;
    tab?: string;
  }>;
}) {
  return (
    <Suspense fallback={<div className="h-96 animate-pulse rounded-2xl bg-white" />}>
      <MatchList searchParams={searchParams} />
    </Suspense>
  );
}

async function MatchList({
  searchParams,
}: {
  searchParams: Promise<{
    q?: string;
    status?: string;
    competitionId?: string;
    seasonId?: string;
    ageCategoryId?: string;
    tab?: string;
  }>;
}) {
  await connection();
  const query = await searchParams;
  const status = Object.values(MatchStatus).includes(query.status as MatchStatus)
    ? (query.status as MatchStatus)
    : "ALL";
  const tab =
    query.tab === "upcoming" || query.tab === "live" || query.tab === "pending" || query.tab === "finished"
      ? query.tab
      : "all";

  const [matchResult, options] = await Promise.all([
    getAdminMatches(query.q, status, query.competitionId, query.seasonId, query.ageCategoryId),
    getMatchFormOptions(),
  ]);
  const migrationRequired = matchResult.migrationRequired || options.migrationRequired;

  return (
    <div className="space-y-4">
      {migrationRequired && (
        <p className="rounded-2xl border border-amber-200 bg-amber-50 p-4 text-sm text-amber-950" role="alert">
          {PENDING_MATCH_MIGRATION_MESSAGE} Jalankan{" "}
          <code className="rounded bg-amber-100 px-1.5 py-0.5 font-mono text-xs">pnpm exec prisma migrate deploy</code>{" "}
          untuk mengaktifkan kolom dan tabel pertandingan terbaru.
        </p>
      )}
      <MatchCenterClient
        ageCategories={options.ageCategories}
        competitions={options.competitions}
        initialFilters={{
          q: query.q?.trim().slice(0, 100) ?? "",
          status,
          competitionId: query.competitionId ?? "",
          seasonId: query.seasonId ?? "",
          ageCategoryId: query.ageCategoryId ?? "",
          tab,
        }}
        matches={matchResult.matches.map((m) => ({
          ...m,
          kickoffAt: m.kickoffAt.toISOString(),
        }))}
        referees={options.referees}
        seasons={options.seasons}
      />
    </div>
  );
}
