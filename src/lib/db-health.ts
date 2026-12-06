import { unstable_cache, unstable_noStore } from "next/cache";

export interface DbTelemetrySnapshot {
  totalRecordedQueries: number;
  errorCount: number;
  p2037Count: number;
  connectionErrorCount: number;
  fallbackServedCount: number;
  lastErrorAt: string | null;
  lastErrorRoute: string | null;
  lastErrorCode: string | null;
  p50LatencyMs: number | null;
  p95LatencyMs: number | null;
}

interface LkgEntry<T> {
  data: T;
  fetchedAt: string;
  storedAtMs: number;
}

const MAX_LATENCY_SAMPLES = 200;
const MAX_LKG_ENTRIES = 120;
export const DEFAULT_LKG_MAX_AGE_MS = 6 * 60 * 60 * 1000; // 6 hours bounded fallback

const globalForTelemetry = globalThis as unknown as {
  __nmxDbMetrics?: {
    totalRecordedQueries: number;
    errorCount: number;
    p2037Count: number;
    connectionErrorCount: number;
    fallbackServedCount: number;
    lastErrorAt: string | null;
    lastErrorRoute: string | null;
    lastErrorCode: string | null;
    latencies: number[];
  };
  __nmxLkgCache?: Map<string, LkgEntry<unknown>>;
};

function getMetrics() {
  if (!globalForTelemetry.__nmxDbMetrics) {
    globalForTelemetry.__nmxDbMetrics = {
      totalRecordedQueries: 0,
      errorCount: 0,
      p2037Count: 0,
      connectionErrorCount: 0,
      fallbackServedCount: 0,
      lastErrorAt: null,
      lastErrorRoute: null,
      lastErrorCode: null,
      latencies: [],
    };
  }
  return globalForTelemetry.__nmxDbMetrics;
}

function getLkgStore(): Map<string, LkgEntry<unknown>> {
  if (!globalForTelemetry.__nmxLkgCache) {
    globalForTelemetry.__nmxLkgCache = new Map();
  }
  return globalForTelemetry.__nmxLkgCache;
}

export function extractPrismaErrorCode(error: unknown): string | null {
  if (!error || typeof error !== "object") return null;
  const err = error as { code?: unknown; name?: unknown; message?: unknown };
  if (typeof err.code === "string" && err.code) return err.code;
  if (typeof err.message === "string") {
    if (/P2037|too many connections/i.test(err.message)) return "P2037";
    if (/Can't reach database server|ECONNREFUSED|ETIMEDOUT|ENOTFOUND/i.test(err.message)) {
      return "P1001";
    }
    if (/Timed out fetching a new connection from the connection pool/i.test(err.message)) {
      return "P2024";
    }
  }
  if (typeof err.name === "string" && err.name.includes("PrismaClient")) return err.name;
  return null;
}

export function isPrismaConnectionError(error: unknown): boolean {
  const code = extractPrismaErrorCode(error);
  if (code && ["P2037", "P1001", "P1002", "P1008", "P1017", "P2024", "PrismaClientInitializationError"].includes(code)) {
    return true;
  }
  if (error && typeof error === "object" && "message" in error && typeof (error as { message: unknown }).message === "string") {
    const msg = (error as { message: string }).message;
    return /too many connections|can't reach database server|connection pool|ECONNRESET|ECONNREFUSED|ETIMEDOUT|prisma_migration/i.test(
      msg
    );
  }
  return false;
}

export function recordDbQueryResult(params: {
  route: string;
  durationMs: number;
  error?: unknown;
  usedFallback?: boolean;
}) {
  const m = getMetrics();
  m.totalRecordedQueries += 1;
  if (Number.isFinite(params.durationMs) && params.durationMs >= 0) {
    m.latencies.push(Math.round(params.durationMs));
    if (m.latencies.length > MAX_LATENCY_SAMPLES) {
      m.latencies.shift();
    }
  }
  if (params.usedFallback) {
    m.fallbackServedCount += 1;
  }
  if (params.error) {
    const code = extractPrismaErrorCode(params.error) || "UNKNOWN";
    const isSaturation = isPrismaConnectionError(params.error);
    m.errorCount += 1;
    if (code === "P2037") m.p2037Count += 1;
    if (isSaturation) m.connectionErrorCount += 1;
    m.lastErrorAt = new Date().toISOString();
    m.lastErrorRoute = params.route;
    m.lastErrorCode = code;

    // Structured non-PII diagnostic log for Vercel Runtime Logs
    console.error(
      JSON.stringify({
        event: "db_query_error",
        route: params.route,
        code,
        isSaturation,
        usedFallback: Boolean(params.usedFallback),
        durationMs: Math.round(params.durationMs),
        timestamp: m.lastErrorAt,
      })
    );
  } else if (params.durationMs >= 1500) {
    console.warn(
      JSON.stringify({
        event: "db_slow_query",
        route: params.route,
        durationMs: Math.round(params.durationMs),
        timestamp: new Date().toISOString(),
      })
    );
  }
}

export function getDbTelemetrySnapshot(): DbTelemetrySnapshot {
  const m = getMetrics();
  const sorted = [...m.latencies].sort((a, b) => a - b);
  const percentile = (p: number) => {
    if (sorted.length === 0) return null;
    const idx = Math.min(sorted.length - 1, Math.floor((p / 100) * sorted.length));
    return sorted[idx];
  };
  return {
    totalRecordedQueries: m.totalRecordedQueries,
    errorCount: m.errorCount,
    p2037Count: m.p2037Count,
    connectionErrorCount: m.connectionErrorCount,
    fallbackServedCount: m.fallbackServedCount,
    lastErrorAt: m.lastErrorAt,
    lastErrorRoute: m.lastErrorRoute,
    lastErrorCode: m.lastErrorCode,
    p50LatencyMs: percentile(50),
    p95LatencyMs: percentile(95),
  };
}

export function setLastKnownGood<T>(key: string, data: T, fetchedAt = new Date().toISOString()) {
  const store = getLkgStore();
  if (store.size >= MAX_LKG_ENTRIES && !store.has(key)) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }
  store.set(key, {
    data,
    fetchedAt,
    storedAtMs: Date.now(),
  });
}

export function getLastKnownGood<T>(
  key: string,
  maxAgeMs = DEFAULT_LKG_MAX_AGE_MS
): { data: T; fetchedAt: string } | null {
  const entry = getLkgStore().get(key);
  if (!entry) return null;
  if (Date.now() - entry.storedAtMs > maxAgeMs) {
    getLkgStore().delete(key);
    return null;
  }
  return { data: entry.data as T, fetchedAt: entry.fetchedAt };
}

export function clearLastKnownGoodForTests() {
  getLkgStore().clear();
}

export interface ResilientPublicResult<T> {
  status: "ok" | "stale_fallback" | "unavailable";
  data: T | null;
  fetchedAt: string | null;
  errorCode?: string | null;
}

/**
 * Fetches public, non-personalized data through Next.js Data Cache (when
 * available) with a bounded in-memory Last-Known-Good (LKG) fallback.
 * Never swallows errors silently into empty results — returns explicit
 * "unavailable" status when no valid cached data exists.
 */
export async function loadPublicWithResilience<T>(options: {
  cacheKey: string;
  route: string;
  revalidateSeconds: number;
  tags?: string[];
  maxStaleMs?: number;
  useNextCache?: boolean;
  allowBuildFallback?: boolean;
  fetcher: () => Promise<T>;
}): Promise<ResilientPublicResult<T>> {
  const {
    cacheKey,
    route,
    revalidateSeconds,
    tags,
    maxStaleMs = DEFAULT_LKG_MAX_AGE_MS,
    useNextCache = true,
    allowBuildFallback = false,
    fetcher,
  } = options;

  const isBuildPhase = process.env.NEXT_PHASE === "phase-production-build";
  const start = Date.now();
  const maxAttempts = process.env.VITEST ? 1 : isBuildPhase ? 3 : 2;
  const runFetch = async () => {
    let lastErr: unknown;
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      try {
        const payload = await fetcher();
        return {
          payload,
          fetchedAt: new Date().toISOString(),
        };
      } catch (err) {
        lastErr = err;
        const code = extractPrismaErrorCode(err);
        // Retry only on transient socket/reachability blips, never on P2037 pool saturation
        const isTransientReachability =
          code !== "P2037" &&
          code !== null &&
          ["P1001", "P1002", "P1017", "PrismaClientInitializationError"].includes(code);
        if (attempt + 1 < maxAttempts && isTransientReachability) {
          const delayMs = isBuildPhase ? 400 * (attempt + 1) : 250;
          await new Promise((resolve) => setTimeout(resolve, delayMs));
          continue;
        }
        throw err;
      }
    }
    throw lastErr;
  };

  try {
    let result: { payload: T; fetchedAt: string };
    if (useNextCache) {
      try {
        const cachedFn = unstable_cache(runFetch, [cacheKey], {
          revalidate: revalidateSeconds,
          ...(tags ? { tags } : {}),
        });
        result = await cachedFn();
      } catch (cacheErr: unknown) {
        // Vitest / non-Next runtime lacks incrementalCache store; fall back cleanly to direct fetcher
        const msg = cacheErr instanceof Error ? cacheErr.message : String(cacheErr);
        if (msg.includes("incrementalCache") || msg.includes("staticGenerationAsyncStorage")) {
          result = await runFetch();
        } else {
          throw cacheErr;
        }
      }
    } else {
      result = await runFetch();
    }

    setLastKnownGood(cacheKey, result.payload, result.fetchedAt);
    recordDbQueryResult({ route, durationMs: Date.now() - start });
    return {
      status: "ok",
      data: result.payload,
      fetchedAt: result.fetchedAt,
    };
  } catch (err) {
    const durationMs = Date.now() - start;
    const errorCode = extractPrismaErrorCode(err);
    const lkg = getLastKnownGood<T>(cacheKey, maxStaleMs);
    recordDbQueryResult({
      route,
      durationMs,
      error: err,
      usedFallback: Boolean(lkg),
    });

    if (lkg) {
      return {
        status: "stale_fallback",
        data: lkg.data,
        fetchedAt: lkg.fetchedAt,
        errorCode,
      };
    }

    if (isBuildPhase && !allowBuildFallback) {
      throw err;
    }

    // Prevent Next.js ISR/CDN from caching an unavailable fallback HTML response for minutes
    if (!process.env.VITEST) {
      try {
        unstable_noStore();
      } catch {}
    }

    return {
      status: "unavailable",
      data: null,
      fetchedAt: null,
      errorCode,
    };
  }
}
