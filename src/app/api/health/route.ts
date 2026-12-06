import { NextResponse } from "next/server";
import { prisma, prismaRuntimeMeta } from "@/lib/prisma";
import {
  extractPrismaErrorCode,
  getDbTelemetrySnapshot,
  isPrismaConnectionError,
  recordDbQueryResult,
} from "@/lib/db-health";

export const dynamic = "force-dynamic";

export async function GET() {
  const started = Date.now();
  try {
    await prisma.$queryRaw`SELECT 1`;
    const latencyMs = Date.now() - started;
    recordDbQueryResult({ route: "/api/health", durationMs: latencyMs });

    return NextResponse.json(
      {
        status: "ok",
        database: "connected",
        latencyMs,
        pool: prismaRuntimeMeta,
        telemetry: getDbTelemetrySnapshot(),
        timestamp: new Date().toISOString(),
      },
      {
        status: 200,
        headers: { "Cache-Control": "no-store" },
      }
    );
  } catch (err) {
    const latencyMs = Date.now() - started;
    const code = extractPrismaErrorCode(err);
    const saturated = isPrismaConnectionError(err);
    recordDbQueryResult({ route: "/api/health", durationMs: latencyMs, error: err });

    return NextResponse.json(
      {
        status: "degraded",
        database: saturated ? "saturated_or_unreachable" : "error",
        errorCode: code,
        latencyMs,
        pool: prismaRuntimeMeta,
        telemetry: getDbTelemetrySnapshot(),
        timestamp: new Date().toISOString(),
      },
      {
        status: 503,
        headers: {
          "Cache-Control": "no-store",
          "Retry-After": "15",
        },
      }
    );
  }
}
