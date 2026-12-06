import { describe, it, expect } from "vitest";
import { sanitizeRedirectPath, isSafeUrl } from "../src/lib/url-safety";
import { escapeHtml, computeDocumentHash } from "../src/lib/security";

describe("Phase 0 Security & Validation Controls", () => {
  describe("sanitizeRedirectPath", () => {
    it("allows valid internal paths and preserves query/hash", () => {
      expect(sanitizeRedirectPath("/opportunities?category=hackathons#top")).toBe(
        "/opportunities?category=hackathons#top"
      );
      expect(sanitizeRedirectPath("/dashboard/profile")).toBe("/dashboard/profile");
    });

    it("rejects protocol-relative, backslash, and external open redirects", () => {
      expect(sanitizeRedirectPath("//evil.example")).toBe("/dashboard");
      expect(sanitizeRedirectPath("/\\evil.example")).toBe("/dashboard");
      expect(sanitizeRedirectPath("https://evil.example/steal")).toBe("/dashboard");
      expect(sanitizeRedirectPath("javascript:alert(1)")).toBe("/dashboard");
      expect(sanitizeRedirectPath("/dashboard\r\nSet-Cookie: evil=1")).toBe("/dashboard");
    });
  });

  describe("isSafeUrl", () => {
    it("permits http, https, and clean relative paths", () => {
      expect(isSafeUrl("https://www.nimblux.xyz/opportunities")).toBe(true);
      expect(isSafeUrl("http://localhost:3000/test")).toBe(true);
      expect(isSafeUrl("/opportunities/ai-fellowship")).toBe(true);
    });

    it("rejects dangerous schemes and malformed inputs", () => {
      expect(isSafeUrl("javascript:alert(document.cookie)")).toBe(false);
      expect(isSafeUrl("data:text/html,<script>alert(1)</script>")).toBe(false);
      expect(isSafeUrl("vbscript:msgbox(1)")).toBe(false);
      expect(isSafeUrl("//evil.example")).toBe(false);
      expect(isSafeUrl("")).toBe(false);
      expect(isSafeUrl(null)).toBe(false);
    });
  });

  describe("escapeHtml & Integrity Hashing", () => {
    it("escapes unsafe HTML entities cleanly to block email/UI injection", () => {
      const payload = `<script>alert("xss")</script> & 'quote'`;
      const escaped = escapeHtml(payload);
      expect(escaped).not.toContain("<script>");
      expect(escaped).toContain("&lt;script&gt;");
      expect(escaped).toContain("&amp;");
    });

    it("computes deterministic SHA-256 hashes", () => {
      const h1 = computeDocumentHash("nimblux-test-payload");
      const h2 = computeDocumentHash("nimblux-test-payload");
      expect(h1).toHaveLength(64);
      expect(h1).toBe(h2);
    });
  });
});
