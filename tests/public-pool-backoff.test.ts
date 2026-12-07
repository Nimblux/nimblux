import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import SoftwareDevelopmentInternshipsPage from "@/app/software-development-internships/page";
import {
  clearLastKnownGoodForTests,
  getDbTelemetrySnapshot,
  getLastKnownGood,
  loadPublicWithResilience,
  setLastKnownGood,
} from "@/lib/db-health";

import { getPublicOpportunityBySlug } from "@/lib/public-discovery";

const mock = vi.hoisted(() => ({
  findMany: vi.fn(),
  findFirst: vi.fn(),
  cache: vi.fn(),
}));
vi.mock("@/lib/prisma", () => ({
  prisma: { opportunity: { findMany: mock.findMany, findFirst: mock.findFirst } },
}));
vi.mock("next/cache", () => ({
  unstable_cache: mock.cache,
  unstable_noStore: vi.fn(),
}));

describe("Public discovery pool pressure", () => {
  beforeEach(() => {
    clearLastKnownGoodForTests();
    mock.findMany.mockReset();
    mock.findFirst.mockReset();
    mock.cache.mockReset().mockImplementation((refresh) => refresh);
  });
  afterEach(() => {
    vi.restoreAllMocks();
  });

  it("serves simultaneous cold requests to the actual software internship page with one database query", async () => {
    let complete!: (value: unknown[]) => void;
    mock.findMany.mockReturnValue(new Promise((resolve) => { complete = resolve; }));

    const requests = Array.from({ length: 8 }, () => SoftwareDevelopmentInternshipsPage());
    await Promise.resolve();
    expect(mock.findMany).toHaveBeenCalledTimes(1);
    expect(mock.findMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({ category: "internships", status: "APPROVED" }),
      take: 12,
    }));

    complete([]);
    const pages = await Promise.all(requests);
    expect(pages.every((page) => page.props.status === "ok")).toBe(true);
    expect(new Set(pages.map((page) => page.props.fetchedAt)).size).toBe(1);
    await SoftwareDevelopmentInternshipsPage();
    expect(mock.findMany).toHaveBeenCalledTimes(2);
  });

  it.each(["P2024", "P2037"] as const)("backs off on %s, serves existing data, then resumes", async (code) => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const timestamp = Date.parse("2026-12-06T00:00:00.000Z");
    const now = vi.spyOn(Date, "now").mockReturnValue(timestamp + 1_000);
    const opts = (cacheKey: string, fetcher: () => Promise<string>) => ({
      cacheKey, route: "/" + cacheKey, revalidateSeconds: 300, useNextCache: false, fetcher,
    });
    const read = vi.fn().mockRejectedValueOnce(Object.assign(new Error("pool exhausted"), { code }))
      .mockResolvedValue("new");
    setLastKnownGood("landing", "old", "2026-12-06T00:00:00.000Z");

    expect(await loadPublicWithResilience(opts("landing", read))).toEqual({
      status: "stale_fallback", data: "old", fetchedAt: "2026-12-06T00:00:00.000Z", errorCode: code,
    });
    const countAfterActualFailure = getDbTelemetrySnapshot().connectionErrorCount;
    const coldRead = vi.fn().mockResolvedValue("other");
    expect(await loadPublicWithResilience(opts("other", coldRead))).toMatchObject({ status: "unavailable", errorCode: code });
    expect(await loadPublicWithResilience(opts("landing", read))).toMatchObject({
      status: "stale_fallback", data: "old", errorCode: code,
    });
    expect(read).toHaveBeenCalledTimes(1);
    expect(coldRead).not.toHaveBeenCalled();
    expect(getDbTelemetrySnapshot().connectionErrorCount).toBe(countAfterActualFailure);

    now.mockReturnValue(timestamp + 4_001);
    expect(await loadPublicWithResilience(opts("landing", read))).toMatchObject({ status: "ok", data: "new" });
    expect(read).toHaveBeenCalledTimes(2);
  });

  it("keeps distinct cache keys independent before saturation", async () => {
    const get = (key: string) => loadPublicWithResilience({
      cacheKey: key, route: "/" + key, revalidateSeconds: 300,
      useNextCache: false, fetcher: async () => key,
    });
    const results = await Promise.all([get("paid-internships"), get("remote-internships")]);
    expect(results.map((r) => r.data)).toEqual(["paid-internships", "remote-internships"]);
  });

  it("does not convert other query errors into pool backoff", async () => {
    vi.spyOn(console, "error").mockImplementation(() => {});
    const other = Object.assign(new Error("query failed"), { code: "P2021" });
    await expect(loadPublicWithResilience({
      cacheKey: "bad-query", route: "/bad-query", revalidateSeconds: 300,
      useNextCache: false, fetcher: async () => { throw other; },
    })).resolves.toMatchObject({ status: "unavailable", errorCode: "P2021" });
    await expect(loadPublicWithResilience({
      cacheKey: "good-query", route: "/good-query", revalidateSeconds: 300,
      useNextCache: false, fetcher: async () => "available",
    })).resolves.toMatchObject({ status: "ok", data: "available" });
  });

  it("does not reset a stale snapshot's lifetime or let it overwrite newer data", () => {
    const fetchedAt = "2026-12-06T00:00:00.000Z";
    const timestamp = Date.parse(fetchedAt);
    const now = vi.spyOn(Date, "now").mockReturnValue(timestamp + 10);
    setLastKnownGood("landing", "fresh", fetchedAt);
    now.mockReturnValue(timestamp + 1_001);
    setLastKnownGood("landing", "cached", fetchedAt);
    expect(getLastKnownGood("landing", 1_000)).toBeNull();

    setLastKnownGood("landing", "newer", new Date(timestamp + 100).toISOString());
    setLastKnownGood("landing", "older", fetchedAt);
    expect(getLastKnownGood("landing", 1_000)?.data).toBe("newer");
  });

  it("shares background refresh work across requests without putting fallback into the persistent cache", async () => {
    const refreshes: Promise<unknown>[] = [];
    const old = { payload: [], fetchedAt: "2026-12-06T00:00:00.000Z" };
    mock.cache.mockImplementation((refresh) => async () => {
      const background = refresh();
      refreshes.push(background);
      void background.catch(() => {});
      return old;
    });
    const failure = Object.assign(new Error("pool timeout"), { code: "P2024" });
    mock.findMany.mockRejectedValueOnce(failure);

    const pages = await Promise.all(Array.from({ length: 4 }, () => SoftwareDevelopmentInternshipsPage()));
    expect(pages.every((page) => page.props.fetchedAt === old.fetchedAt)).toBe(true);
    expect(mock.findMany).toHaveBeenCalledTimes(1);
    expect(await Promise.allSettled(refreshes)).toEqual(
      Array.from({ length: 4 }, () => ({ status: "rejected", reason: failure }))
    );
    // A valid Data Cache hit can still be returned during local backoff.
    mock.cache.mockImplementation(() => async () => old);
    const cached = await SoftwareDevelopmentInternshipsPage();
    expect(cached.props.fetchedAt).toBe(old.fetchedAt);
    expect(mock.findMany).toHaveBeenCalledTimes(1);
  });

  it("handles background P2024 on /opportunity/[slug] with single telemetry error, backoffCount, and cold unavailable state", async () => {
    const warnSpy = vi.spyOn(console, "warn").mockImplementation(() => {});
    const errSpy = vi.spyOn(console, "error").mockImplementation(() => {});
    const before = getDbTelemetrySnapshot();

    const cachedQuiz = {
      payload: {
        opportunity: {
          id: "quiz_1",
          slug: "nimblux-ai-quiz-from-prompts-to-predictions",
          title: "NIMBLUX AI Quiz",
        },
        related: [],
      },
      fetchedAt: "2026-12-07T10:15:59.000Z",
    };

    const backgroundRefreshes: Promise<unknown>[] = [];
    mock.cache.mockImplementation((refresh) => async () => {
      const bg = refresh();
      backgroundRefreshes.push(bg);
      void bg.catch(() => {});
      return cachedQuiz;
    });
    const p2024 = Object.assign(new Error("Timed out fetching a new connection from the connection pool"), {
      code: "P2024",
    });
    mock.findFirst.mockRejectedValueOnce(p2024);

    // 1. Stale background refresh fails with P2024: cached opportunity still returns cleanly
    const res1 = await getPublicOpportunityBySlug("nimblux-ai-quiz-from-prompts-to-predictions");
    expect(res1.status).toBe("ok");
    expect(res1.data?.opportunity.slug).toBe("nimblux-ai-quiz-from-prompts-to-predictions");
    await Promise.allSettled(backgroundRefreshes);

    const mid = getDbTelemetrySnapshot();
    expect(mid.lastErrorCode).toBe("P2024");
    expect(mid.connectionErrorCount).toBe(before.connectionErrorCount + 1);

    // 2. Subsequent cold request during 3s backoff uses backoff (zero DB query) and increments backoffCount
    mock.cache.mockReset().mockImplementation((refresh) => refresh);
    const coldRes = await loadPublicWithResilience({
      cacheKey: "public:opportunity:cold-miss-during-backoff",
      route: "/opportunity/[slug]",
      revalidateSeconds: 600,
      fetcher: async () => {
        throw new Error("Should not hit DB during active backoff");
      },
    });
    expect(coldRes.status).toBe("unavailable");
    expect(coldRes.errorCode).toBe("P2024");
    const after = getDbTelemetrySnapshot();
    expect(after.backoffCount).toBeGreaterThanOrEqual(before.backoffCount + 1);
    expect(after.lastBackoffAt).toBeTruthy();
    expect(errSpy).toHaveBeenCalledTimes(1);
    expect(warnSpy).toHaveBeenCalled();
  });
});
