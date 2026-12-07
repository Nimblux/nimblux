import { unstable_cache, unstable_noStore } from "next/cache";

export interface DbTelemetrySnapshot {
  totalRecordedQueries: number;
  errorCount: number;
  p2037Count: number;
  connectionErrorCount: number;
  fallbackServedCount: number;
  backoffCount: number;
  lastErrorAt: string | null;
  lastErrorRoute: string | null;
  lastErrorCode: string | null;
  lastBackoffAt: string | null;
  p50LatencyMs: number | null;
  p95LatencyMs: number | null;
}

interface LkgEntry<T> {
  data: T;
  fetchedAt: string;
  fetchedAtMs: number;
}

interface PublicRefresh<T> {
  payload: T;
  fetchedAt: string;
}

type PoolSaturationCode = "P2024" | "P2037";

interface PublicRefreshState {
  inFlight: Map<string, Promise<PublicRefresh<unknown>>>;
  saturation: { code: PoolSaturationCode; untilMs: number } | null;
}

const PUBLIC_POOL_BACKOFF_MS = 3_000;

class PublicPoolBackoffError extends Error {
  constructor(readonly causeCode: PoolSaturationCode) {
    super("Public data refresh deferred briefly while the database pool recovers");
    this.name = "PublicPoolBackoffError";
  }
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
    backoffCount: number;
    lastErrorAt: string | null;
    lastErrorRoute: string | null;
    lastErrorCode: string | null;
    lastBackoffAt: string | null;
    latencies: number[];
  };
  __nmxLkgCache?: Map<string, LkgEntry<unknown>>;
  __nmxPublicRefresh?: PublicRefreshState;
};

function getMetrics() {
  if (!globalForTelemetry.__nmxDbMetrics) {
    globalForTelemetry.__nmxDbMetrics = {
      totalRecordedQueries: 0,
      errorCount: 0,
      p2037Count: 0,
      connectionErrorCount: 0,
      fallbackServedCount: 0,
      backoffCount: 0,
      lastErrorAt: null,
      lastErrorRoute: null,
      lastErrorCode: null,
      lastBackoffAt: null,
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

function getPublicRefreshState(): PublicRefreshState {
  return (globalForTelemetry.__nmxPublicRefresh ??= {
    inFlight: new Map(),
    saturation: null,
  });
}

export function extractPrismaErrorCode(error: unknown): string | null {
  if (error instanceof PublicPoolBackoffError) return error.causeCode;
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
    backoffCount: m.backoffCount,
    lastErrorAt: m.lastErrorAt,
    lastErrorRoute: m.lastErrorRoute,
    lastErrorCode: m.lastErrorCode,
    lastBackoffAt: m.lastBackoffAt,
    p50LatencyMs: percentile(50),
    p95LatencyMs: percentile(95),
  };
}

export function setLastKnownGood<T>(key: string, data: T, fetchedAt = new Date().toISOString()) {
  const store = getLkgStore();
  const fetchedAtMs = Date.parse(fetchedAt);
  if (!Number.isFinite(fetchedAtMs)) return;
  const existing = store.get(key);
  // A stale Data Cache response can arrive after a successful refresh and must
  // never overwrite newer data or reset the snapshot's age.
  if (existing && existing.fetchedAtMs >= fetchedAtMs) return;
  if (store.size >= MAX_LKG_ENTRIES && !existing) {
    const oldestKey = store.keys().next().value;
    if (oldestKey) store.delete(oldestKey);
  }
  store.set(key, {
    data,
    fetchedAt,
    fetchedAtMs,
  });
}

export function getLastKnownGood<T>(
  key: string,
  maxAgeMs = DEFAULT_LKG_MAX_AGE_MS
): { data: T; fetchedAt: string } | null {
  const entry = getLkgStore().get(key);
  if (!entry) return null;
  if (Date.now() - entry.fetchedAtMs > maxAgeMs) {
    getLkgStore().delete(key);
    return null;
  }
  return { data: entry.data as T, fetchedAt: entry.fetchedAt };
}

export function clearLastKnownGoodForTests() {
  getLkgStore().clear();
  getPublicRefreshState().saturation = null;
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
  let settledInForeground = false;

  const recordBackoff = (causeCode: PoolSaturationCode, usedFallback: boolean) => {
    const m = getMetrics();
    const nowIso = new Date().toISOString();
    m.backoffCount += 1;
    m.lastBackoffAt = nowIso;
    if (usedFallback) m.fallbackServedCount += 1;
    console.warn(
      JSON.stringify({
        event: "db_pool_backoff",
        route,
        code: causeCode,
        usedFallback,
        timestamp: nowIso,
      })
    );
  };

  const runFetch = async (): Promise<PublicRefresh<T>> => {
    const state = getPublicRefreshState();
    // Shared by cold misses and stale revalidations in this worker. Each key
    // represents one public payload (and includes query parameters when relevant).
    const existing = state.inFlight.get(cacheKey);
    if (existing) return existing as Promise<PublicRefresh<T>>;

    const saturation = state.saturation;
    if (!isBuildPhase && saturation && Date.now() < saturation.untilMs) {
      const backoffErr = new PublicPoolBackoffError(saturation.code);
      if (settledInForeground) {
        recordBackoff(saturation.code, true);
      }
      throw backoffErr;
    }

    const refreshStart = Date.now();
    // Defer entering the fetcher until the in-flight entry is installed, so
    // even an immediate rejection cannot strand an entry or branch retries.
    const refresh = Promise.resolve().then(async () => {
      for (let attempt = 0; ; attempt++) {
        try {
          return {
            payload: await fetcher(),
            fetchedAt: new Date().toISOString(),
          };
        } catch (err) {
          const code = extractPrismaErrorCode(err);
          if (code === "P2024" || code === "P2037") {
            if (!isBuildPhase) {
              state.saturation = { code, untilMs: Date.now() + PUBLIC_POOL_BACKOFF_MS };
            }
            if (settledInForeground) {
              recordDbQueryResult({
                route,
                durationMs: Date.now() - refreshStart,
                error: err,
                usedFallback: true,
              });
            }
            // Do not retry an exhausted pool. Also let Next keep its previous
            // cache entry: writing the fallback here would reset its freshness.
            throw err;
          }
          const isTransientReachability =
            code !== null &&
            ["P1001", "P1002", "P1017", "PrismaClientInitializationError"].includes(code);
          if (attempt + 1 >= maxAttempts || !isTransientReachability) {
            if (settledInForeground) {
              recordDbQueryResult({
                route,
                durationMs: Date.now() - refreshStart,
                error: err,
                usedFallback: true,
              });
            }
            throw err;
          }
          const delayMs = isBuildPhase ? 400 * (attempt + 1) : 250;
          await new Promise((resolve) => setTimeout(resolve, delayMs));
        }
      }
    });

    state.inFlight.set(cacheKey, refresh);
    try {
      return await refresh;
    } finally {
      state.inFlight.delete(cacheKey);
    }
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

    settledInForeground = true;
    setLastKnownGood(cacheKey, result.payload, result.fetchedAt);
    recordDbQueryResult({ route, durationMs: Date.now() - start });
    return {
      status: "ok",
      data: result.payload,
      fetchedAt: result.fetchedAt,
    };
  } catch (err) {
    settledInForeground = true;
    const durationMs = Date.now() - start;
    const errorCode = extractPrismaErrorCode(err);
    const lkg = getLastKnownGood<T>(cacheKey, maxStaleMs);
    if (err instanceof PublicPoolBackoffError) {
      // No database call was made, so this is not another pool error.
      recordBackoff(err.causeCode, Boolean(lkg));
    } else {
      recordDbQueryResult({
        route,
        durationMs,
        error: err,
        usedFallback: Boolean(lkg),
      });
    }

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
