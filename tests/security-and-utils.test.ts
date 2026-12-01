import { describe, it, expect } from "vitest";
import {
  sanitizeRedirectPath,
  escapeHtml,
  isSafeUrl,
  sanitizeSvg,
  checkRateLimit,
  generateCredentialId,
  computeDocumentHash,
  getJwtSecret,
} from "@/lib/security";
import { generateSecureOtp, hashOtp, timingSafeOtpCompare, normalizeEmail } from "@/lib/otp";
import { signJwt, verifyJwt } from "@/lib/auth";

describe("Security & Authentication Hardening", () => {
  it("prevents open-redirect attacks via sanitizeRedirectPath", () => {
    expect(sanitizeRedirectPath("/dashboard/certificates")).toBe("/dashboard/certificates");
    expect(sanitizeRedirectPath("https://evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath("//evil.com/login")).toBe("/dashboard");
    expect(sanitizeRedirectPath("/\\evil.com")).toBe("/dashboard");
    expect(sanitizeRedirectPath(null)).toBe("/dashboard");
  });

  it("escapes HTML to prevent XSS in emails", () => {
    expect(escapeHtml('<script>alert("xss")</script>')).toBe(
      "&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt;"
    );
  });

  it("validates safe URLs and rejects javascript:/data: schemes", () => {
    expect(isSafeUrl("https://www.nimblux.xyz/opportunities")).toBe(true);
    expect(isSafeUrl("/gallery")).toBe(true);
    expect(isSafeUrl("javascript:alert(1)")).toBe(false);
    expect(isSafeUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
  });

  it("sanitizes SVG uploads to strip scripts and event handlers", () => {
    const dirtySvg =
      '<svg xmlns="http://www.w3.org/2000/svg" onload="alert(1)"><script>fetch("http://evil")</script><rect width="10" height="10" onclick="hack()"/></svg>';
    const cleaned = sanitizeSvg(dirtySvg);
    expect(cleaned).not.toBeNull();
    expect(cleaned!).not.toContain("<script");
    expect(cleaned!).not.toContain("onload");
    expect(cleaned!).not.toContain("onclick");
  });

  it("enforces sliding-window rate limits", () => {
    const key = `test-rate-${Date.now()}`;
    expect(checkRateLimit(key, 2, 60000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60000).allowed).toBe(true);
    expect(checkRateLimit(key, 2, 60000).allowed).toBe(false);
  });

  it("does not use hardcoded static secret in production", () => {
    const prevEnv = process.env.NODE_ENV;
    const prevSecret = process.env.JWT_SECRET;
    try {
      (process.env as any).NODE_ENV = "production";
      delete process.env.JWT_SECRET;
      expect(() => getJwtSecret()).toThrow();
    } finally {
      (process.env as any).NODE_ENV = prevEnv;
      if (prevSecret) process.env.JWT_SECRET = prevSecret;
    }
  });

  it("signs and verifies JWTs and timing-safe OTP hashes", () => {
    process.env.JWT_SECRET = "test_secret_minimum_32_characters_long_1234";
    const token = signJwt({ id: "u1", email: "user@nimblux.xyz", role: "USER" });
    const decoded = verifyJwt(token);
    expect(decoded?.id).toBe("u1");
    expect(decoded?.role).toBe("USER");

    const email = normalizeEmail("  Student@College.EDU ")!;
    expect(email).toBe("student@college.edu");
    const otp = generateSecureOtp();
    expect(otp).toMatch(/^\d{6}$/);
    const hash = hashOtp(email, otp);
    expect(timingSafeOtpCompare(email, otp, hash)).toBe(true);
    expect(timingSafeOtpCompare(email, "000000", hash)).toBe(false);
  });

  it("generates unique non-sequential NMX credential IDs and SHA-256 document hashes", () => {
    const id1 = generateCredentialId(2026);
    const id2 = generateCredentialId(2026);
    expect(id1).toMatch(/^NMX-2026-[A-F0-9]{12}$/);
    expect(id2).toMatch(/^NMX-2026-[A-F0-9]{12}$/);
    expect(id1).not.toBe(id2);

    const h1 = computeDocumentHash(Buffer.from("certificate-pdf-bytes"));
    expect(h1).toHaveLength(64);
  });
});
