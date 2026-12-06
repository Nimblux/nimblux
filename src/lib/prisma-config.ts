export interface DatabaseUrlResolution {
  url: string | undefined;
  source: "DATABASE_URL_POOLED" | "POSTGRES_PRISMA_URL" | "derived_pooled_host" | "DATABASE_URL" | "unset";
  pooled: boolean;
  connectionLimit: number;
  hostKind: string;
}

const DEFAULT_SERVERLESS_CONNECTION_LIMIT = 3;

function parseBoundedLimit(raw: string | undefined): number {
  const n = raw ? parseInt(raw, 10) : NaN;
  if (!Number.isFinite(n) || n < 1) return DEFAULT_SERVERLESS_CONNECTION_LIMIT;
  return Math.min(10, n);
}

/**
 * Resolves the runtime database connection string cleanly without mutating
 * migration credentials. Prefers explicit pooled URLs (DATABASE_URL_POOLED /
 * POSTGRES_PRISMA_URL) and falls back to Prisma Postgres's verified PgBouncer
 * host (pooled.db.prisma.io) when only the direct db.prisma.io URL is set.
 */
export function resolveRuntimeDatabaseUrl(
  env: Record<string, string | undefined> = process.env
): DatabaseUrlResolution {
  const isProductionBuild = env.NEXT_PHASE === "phase-production-build";
  const limit = env.PRISMA_CONNECTION_LIMIT
    ? parseBoundedLimit(env.PRISMA_CONNECTION_LIMIT)
    : isProductionBuild
    ? 4
    : DEFAULT_SERVERLESS_CONNECTION_LIMIT;
  const directOverride = env.PRISMA_FORCE_DIRECT === "true";

  const explicitPooled = env.DATABASE_URL_POOLED?.trim();
  const vercelPooled = env.POSTGRES_PRISMA_URL?.trim();
  const primary = env.DATABASE_URL?.trim();

  let chosen = explicitPooled || vercelPooled || primary;
  let source: DatabaseUrlResolution["source"] = explicitPooled
    ? "DATABASE_URL_POOLED"
    : vercelPooled
    ? "POSTGRES_PRISMA_URL"
    : primary
    ? "DATABASE_URL"
    : "unset";

  if (!chosen) {
    return {
      url: undefined,
      source: "unset",
      pooled: false,
      connectionLimit: limit,
      hostKind: "none",
    };
  }

  // Prisma Accelerate / Data Proxy URLs handle pooling server-side
  if (chosen.startsWith("prisma://") || chosen.startsWith("prisma+postgres://")) {
    return {
      url: chosen,
      source,
      pooled: true,
      connectionLimit: limit,
      hostKind: "prisma-accelerate",
    };
  }

  try {
    const parsed = new URL(chosen);
    const originalHost = parsed.hostname.toLowerCase();

    if (!directOverride && originalHost === "db.prisma.io") {
      parsed.hostname = "pooled.db.prisma.io";
      if (source === "DATABASE_URL") {
        source = "derived_pooled_host";
      }
    }

    const host = parsed.hostname.toLowerCase();
    const isKnownPooler =
      host === "pooled.db.prisma.io" ||
      host.includes("pooler") ||
      parsed.port === "6543" ||
      parsed.searchParams.get("pgbouncer") === "true";

    if (isKnownPooler && !parsed.searchParams.has("pgbouncer")) {
      parsed.searchParams.set("pgbouncer", "true");
    }

    if (!parsed.searchParams.has("connection_limit")) {
      parsed.searchParams.set("connection_limit", String(limit));
    }

    if (!parsed.searchParams.has("pool_timeout")) {
      parsed.searchParams.set("pool_timeout", isProductionBuild ? "25" : "15");
    }

    const effectiveLimit = parseBoundedLimit(parsed.searchParams.get("connection_limit") || undefined);

    return {
      url: parsed.toString(),
      source,
      pooled: isKnownPooler,
      connectionLimit: effectiveLimit,
      hostKind: host.includes("prisma.io")
        ? host === "pooled.db.prisma.io"
          ? "prisma-postgres-pooled"
          : "prisma-postgres-direct"
        : isKnownPooler
        ? "external-pooler"
        : "direct-postgres",
    };
  } catch {
    return {
      url: chosen,
      source,
      pooled: chosen.includes("pgbouncer=true"),
      connectionLimit: limit,
      hostKind: "unparsed",
    };
  }
}
