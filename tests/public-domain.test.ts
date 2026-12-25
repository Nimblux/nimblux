import { NextRequest } from "next/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { middleware } from "@/middleware";
import { PRIMARY_SITE_ORIGIN, LEGACY_SITE_ORIGIN, CERTIFICATE_VERIFY_URL } from "@/lib/site-origin";

function visit(path: string, {
  origin = LEGACY_SITE_ORIGIN, method = "GET", headers = {},
}: { origin?: string; method?: string; headers?: Record<string, string> } = {}) {
  return middleware(new NextRequest(origin + path, {
    method, headers: { host: new URL(origin).host, ...headers },
  }));
}

describe("NIMBLUX public domain", () => {
  beforeEach(() => { vi.stubEnv("NODE_ENV", "production"); });
  afterEach(() => { vi.unstubAllEnvs(); });

  it.each([
    "/", "/internships", "/ai-ml-internships", "/ai-quiz", "/opportunity/example?ref=student",
    "/opportunities?q=software%20engineer&mode=remote", "/hackathon/example",
    "/certificates/verify/EXAMPLE-123", "/certificate/EXAMPLE-123",
  ])("keeps the public path and query for %s without a second redirect", (path) => {
    const response = visit(path);
    expect(response.status).toBe(308);
    expect(response.headers.get("location")).toBe(PRIMARY_SITE_ORIGIN + path);
    expect(response.headers.get("cache-control")).toContain("no-store");
    expect(visit(path, { origin: PRIMARY_SITE_ORIGIN }).headers.has("location")).toBe(false);
  });

  it.each([
    "/api/auth/google/callback", "/api/auth/linkedin/callback", "/login", "/register",
    "/forgot-password", "/reset-password?token=test", "/dashboard", "/saved", "/admin",
    "/organizer", "/hackathon/example/judge", "/ai", "/?code=example", "/?access_token=test",
  ])("does not move private, callback or recovery requests for %s", (path) => {
    expect(visit(path).headers.has("location")).toBe(false);
  });

  it("keeps sessions, form submissions, internal navigation and unrelated hosts on their own origins", () => {
    const session = visit("/", { headers: {cookie: "nimblux_session=fixture; nimblux_has_session=1"} });
    expect(session.headers.has("location")).toBe(false);
    expect(session.headers.has("set-cookie")).toBe(false);
    expect(visit("/", { method: "POST" }).headers.has("location")).toBe(false);
    expect(visit("/", { headers: {rsc:"1"} }).headers.has("location")).toBe(false);
    expect(visit("/", { origin: "https://www.nimblux.xyz.example" }).headers.has("location")).toBe(false);
    expect(visit("/", { method: "HEAD" }).status).toBe(308);
    expect(CERTIFICATE_VERIFY_URL).toBe("https://www.nimblux.in/certificates/verify");
  });

  it("keeps public internship and quiz pages indexable and excludes the private AI workspace", () => {
    for (const path of ["/ai-ml-internships", "/ai-quiz"]) {
      expect(visit(path, {origin: PRIMARY_SITE_ORIGIN}).headers.has("x-robots-tag")).toBe(false);
    }
    for (const path of ["/ai", "/ai/resume-builder"]) {
      expect(visit(path, {origin: PRIMARY_SITE_ORIGIN}).headers.get("x-robots-tag")).toContain("noindex");
    }
  });
});
