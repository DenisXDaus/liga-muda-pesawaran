import "dotenv/config";
import { defineConfig, env } from "prisma/config";
import { securePostgresUrl } from "./src/lib/postgres-url";

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: securePostgresUrl(env("DIRECT_URL")),
  },
});
