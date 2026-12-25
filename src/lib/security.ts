import crypto from "crypto";
import { prisma } from "./prisma";

let ephemeralDevSecret: string | null = null;

/**
 * Retrieves the JWT signing secret strictly from environment variables.
 * Never falls back to a hardcoded static secret in production.
 */
export function getJwtSecret(): string {
  const secret = process.env.JWT_SECRET?.trim();
  if (secret && secret.length >= 16) {
    return secret;
  }

  if (process.env.NODE_ENV === "production") {
    throw new Error("CRITICAL_SECURITY_CONFIG: JWT_SECRET environment variable must be set (min 16 chars) in production.");
  }

  if (!ephemeralDevSecret) {
    ephemeralDevSecret = crypto.randomBytes(32).toString("hex");
  }
  return ephemeralDevSecret;
}

/**
 * Retrieves the HMAC secret for OTP and password reset hashing.
 */
export function getHmacSecret(): string {
  const dedicated = process.env.OTP_HMAC_SECRET?.trim();
  if (dedicated && dedicated.length >= 16) {
    return dedicated;
  }
  return getJwtSecret();
}

/**
 * Prevents open-redirect vulnerabilities by allowing only safe relative paths.
 */
export function sanitizeRedirectPath(input: string | null | undefined, fallback = "/dashboard"): string {
  if (!input || typeof input !== "string") return fallback;
  const trimmed = input.trim();
  if (!trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
    return fallback;
  }
  try {
    const parsed = new URL(trimmed, "https://www.nimblux.xyz");
    if (parsed.origin !== "https://www.nimblux.xyz") {
      return fallback;
    }
    return `${parsed.pathname}${parsed.search}${parsed.hash}`;
  } catch {
    return fallback;
  }
}

/**
 * Escapes HTML special characters to prevent XSS in email templates and HTML outputs.
 */
export function escapeHtml(str: string): string {
  return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

/**
 * Validates that a URL uses http: or https: protocol (or relative /).
 */
export function isSafeUrl(url: string | null | undefined): boolean {
  if (!url) return false;
  const trimmed = url.trim();
  if (/[\x00-\x1f\x7f\\]/.test(trimmed)) return false;
  if (trimmed.startsWith("/") && !trimmed.startsWith("//")) return true;
  try {
    const parsed = new URL(trimmed);
    return parsed.protocol === "https:" || parsed.protocol === "http:";
  } catch {
    return false;
  }
}

/**
 * Strictly sanitizes SVG markup to remove scripts, event handlers, foreignObject, and unsafe URIs.
 * Returns null if the input does not look like valid SVG or still contains dangerous constructs.
 */
export function sanitizeSvg(rawSvg: string): string | null {
  if (!rawSvg || typeof rawSvg !== "string") return null;
  const trimmed = rawSvg.trim();
  if (!/<svg[\s>]/i.test(trimmed) || !/<\/svg>/i.test(trimmed)) {
    return null;
  }

  let cleaned = trimmed
    // Strip XML processing instructions, DOCTYPE, entity declarations
    .replace(/<\?[\s\S]*?\?>/gi, "")
    .replace(/<!DOCTYPE[\s\S]*?>/gi, "")
    .replace(/<!ENTITY[\s\S]*?>/gi, "")
    // Strip dangerous elements
    .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, "")
    .replace(/<script[^>]*\/>/gi, "")
    .replace(/<foreignObject[\s\S]*?>[\s\S]*?<\/foreignObject>/gi, "")
    .replace(/<iframe[\s\S]*?>[\s\S]*?<\/iframe>/gi, "")
    .replace(/<object[\s\S]*?>[\s\S]*?<\/object>/gi, "")
    .replace(/<embed[\s\S]*?>[\s\S]*?<\/embed>/gi, "")
    // Strip inline event handlers (onclick, onload, onerror, etc.)
    .replace(/\son[a-z]+\s*=\s*("[^"]*"|'[^']*'|[^\s>]+)/gi, "")
    // Strip javascript:, vbscript:, data:text/html URIs
    .replace(/(href|xlink:href|src)\s*=\s*["']\s*(javascript|vbscript|data:text\/html)[^"']*["']/gi, "");

  // Reject if script or event attributes somehow remain
  if (/<script/i.test(cleaned) || /javascript:/i.test(cleaned) || /\son[a-z]+\s*=/i.test(cleaned)) {
    return null;
  }

  return cleaned;
}

// Sliding-window in-memory rate limiter (bounded map size for serverless memory safety)
const rateLimitStore = new Map<string, { count: number; resetAt: number }>();

export interface RateLimitResult {
  allowed: boolean;
  remaining: number;
  retryAfterSeconds: number;
}

export function checkRateLimit(
  key: string,
  maxRequests: number,
  windowMs: number
): RateLimitResult {
  const now = Date.now();

  if (rateLimitStore.size > 5000) {
    for (const [k, v] of Array.from(rateLimitStore.entries())) {
      if (v.resetAt <= now) rateLimitStore.delete(k);
    }
  }

  const existing = rateLimitStore.get(key);
  if (!existing || existing.resetAt <= now) {
    rateLimitStore.set(key, { count: 1, resetAt: now + windowMs });
    return {
      allowed: true,
      remaining: Math.max(0, maxRequests - 1),
      retryAfterSeconds: Math.ceil(windowMs / 1000),
    };
  }

  existing.count += 1;
  if (existing.count > maxRequests) {
    return {
      allowed: false,
      remaining: 0,
      retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
    };
  }

  return {
    allowed: true,
    remaining: Math.max(0, maxRequests - existing.count),
    retryAfterSeconds: Math.max(1, Math.ceil((existing.resetAt - now) / 1000)),
  };
}

/**
 * Safely decodes URI components without throwing URIError on malformed percent sequences.
 */
export function safeDecodeURIComponent(value: string): string {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

/**
 * Generates a cryptographically secure, non-sequential credential ID:
 * Format: NMX-<YEAR>-<12 uppercase hex chars>
 */
export function generateCredentialId(year = new Date().getFullYear()): string {
  const token = crypto.randomBytes(6).toString("hex").toUpperCase();
  return `NMX-${year}-${token}`;
}

/**
 * Generates a SHA-256 integrity hash for an issued certificate payload or PDF buffer.
 */
export function computeDocumentHash(input: Buffer | string): string {
  return crypto.createHash("sha256").update(input).digest("hex");
}

/**
 * Records an immutable administrator audit log entry.
 */
export async function logAdminAudit(params: {
  adminId: string;
  action: string;
  targetType: string;
  targetId: string;
  details?: Record<string, unknown> | string;
  ipAddress?: string | null;
}) {
  try {
    await prisma.adminAuditLog.create({
      data: {
        adminId: params.adminId,
        action: params.action,
        targetType: params.targetType,
        targetId: params.targetId,
        details:
          typeof params.details === "string"
            ? params.details
            : params.details
            ? JSON.stringify(params.details)
            : null,
        ipAddress: params.ipAddress || null,
      },
    });
  } catch {
    // Non-blocking audit logger
  }
}
