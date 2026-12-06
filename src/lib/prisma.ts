import { PrismaClient } from "@prisma/client";
import { resolveRuntimeDatabaseUrl } from "./prisma-config";

const globalForPrisma = globalThis as unknown as {
  prisma: PrismaClient | undefined;
};

const resolved = resolveRuntimeDatabaseUrl(process.env);

export const prismaRuntimeMeta = {
  source: resolved.source,
  pooled: resolved.pooled,
  connectionLimit: resolved.connectionLimit,
  hostKind: resolved.hostKind,
};

function createPrismaClient(): PrismaClient {
  return new PrismaClient({
    ...(resolved.url ? { datasources: { db: { url: resolved.url } } } : {}),
    log: process.env.NODE_ENV === "development" ? ["error", "warn"] : ["error"],
  });
}

export const prisma = globalForPrisma.prisma ?? createPrismaClient();

// Reuse the PrismaClient singleton in production serverless instances as well as dev
// to avoid spawning duplicate connection pools within a single warm runtime.
globalForPrisma.prisma = prisma;
