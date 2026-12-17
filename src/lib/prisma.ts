import "server-only";

import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../generated/prisma/client";
import { securePostgresUrl } from "./postgres-url";

const createPrismaClient = () => {
  const connectionString = process.env.DATABASE_URL;

  if (!connectionString) {
    throw new Error("DATABASE_URL must be set to connect to PostgreSQL.");
  }

  const adapter = new PrismaPg({
    connectionString: securePostgresUrl(connectionString),
  });

  return new PrismaClient({ adapter });
};

const PRISMA_CLIENT_SCHEMA_VERSION = "20261217000000_match_officer_and_lineup_details";

const globalForPrisma = globalThis as unknown as {
  prisma: ReturnType<typeof createPrismaClient> | undefined;
  prismaSchemaVersion: string | undefined;
};

const isStaleDevClient =
  process.env.NODE_ENV !== "production" &&
  globalForPrisma.prisma !== undefined &&
  globalForPrisma.prismaSchemaVersion !== PRISMA_CLIENT_SCHEMA_VERSION;

if (isStaleDevClient) {
  void globalForPrisma.prisma?.$disconnect().catch(() => {});
  globalForPrisma.prisma = undefined;
}

export const prisma =
  globalForPrisma.prisma ?? createPrismaClient();

if (process.env.NODE_ENV !== "production") {
  globalForPrisma.prisma = prisma;
  globalForPrisma.prismaSchemaVersion = PRISMA_CLIENT_SCHEMA_VERSION;
}
