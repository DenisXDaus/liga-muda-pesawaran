/**
 * Require certificate and hostname verification for every PostgreSQL URL.
 * pg-connection-string treats legacy modes such as `require` as aliases and
 * warns about them; `verify-full` keeps TLS enabled and verifies the host.
 */
export function securePostgresUrl(connectionString: string) {
  let url: URL;
  try {
    url = new URL(connectionString);
  } catch {
    throw new Error("A valid PostgreSQL connection URL is required.");
  }

  if (url.protocol !== "postgres:" && url.protocol !== "postgresql:") {
    throw new Error("The database connection URL must use PostgreSQL.");
  }

  url.searchParams.set("sslmode", "verify-full");
  return url.toString();
}
