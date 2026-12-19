import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { NextRequest } from "next/server";
import { clearLastKnownGoodForTests } from "@/lib/db-health";
import { AI_QUIZ_SLUG, QUIZ_END, QUIZ_START, REGISTRATION_CLOSE } from "@/lib/ai-quiz";

const { mockGetCurrentUser, mockPrisma } = vi.hoisted(() => ({
  mockGetCurrentUser: vi.fn(),
  mockPrisma: {
    opportunity: {
      findMany: vi.fn(),
      findFirst: vi.fn(),
      findUnique: vi.fn(),
      count: vi.fn(),
    },
    opportunityRegistration: {
      findUnique: vi.fn(),
      createMany: vi.fn(),
      updateMany: vi.fn(),
    },
    hackathon: { findMany: vi.fn() },
    blogPost: { findMany: vi.fn() },
    galleryAlbum: { findMany: vi.fn() },
    bookmark: { findMany: vi.fn() },
    user: { findUnique: vi.fn() },
    newsletterSubscriber: { findFirst: vi.fn(), findUnique: vi.fn(), update: vi.fn() },
  },
}));

vi.mock("@/lib/auth", () => ({
  getCurrentUser: mockGetCurrentUser,
}));

vi.mock("@/lib/prisma", () => ({
  prisma: mockPrisma,
}));

import { GET as getRecommended } from "@/app/api/opportunities/recommended/route";
import { GET as getOpportunities } from "@/app/api/opportunities/route";
import { POST as postNewsletterSubscribe } from "@/app/api/newsletter/subscribe/route";
import { GET as getNewsletterUnsubscribe } from "@/app/api/newsletter/unsubscribe/route";
import { GET as getAiQuiz, POST as postAiQuiz } from "@/app/api/ai-quiz/route";
import sitemap from "@/app/sitemap";

const SAMPLE_BANK = JSON.stringify(
  Array.from({ length: 15 }, (_, i) => [`Question ${i + 1}`, ["A", "B", "C", "D"], i % 4])
);

describe("Route Handlers: Cache Isolation, DB Outage Resilience & Security Regressions", () => {
  const prevBank = process.env.NIMBLUX_AI_QUIZ_BANK;

  beforeEach(() => {
    vi.clearAllMocks();
    clearLastKnownGoodForTests();
    process.env.NIMBLUX_AI_QUIZ_BANK = SAMPLE_BANK;
  });

  afterEach(() => {
    vi.useRealTimers();
    if (prevBank === undefined) delete process.env.NIMBLUX_AI_QUIZ_BANK;
    else process.env.NIMBLUX_AI_QUIZ_BANK = prevBank;
  });

  it("skips DB queries on /api/opportunities/recommended for anonymous users and sets private no-store", async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    const req = new NextRequest("https://www.nimblux.xyz/api/opportunities/recommended");
    const res = await getRecommended(req);
    expect(res.status).toBe(200);
    expect(res.headers.get("Cache-Control")).toBe("private, no-store");
    expect(await res.json()).toEqual({ personalized: false, opportunities: [] });
    expect(mockPrisma.opportunity.findMany).not.toHaveBeenCalled();
  });

  it("isolates anonymous public caching vs signed-in private headers on /api/opportunities and returns 503 on outage", async () => {
    mockGetCurrentUser.mockResolvedValueOnce(null);
    mockPrisma.opportunity.findMany.mockResolvedValueOnce([
      {
        id: "opp1",
        slug: "test-intern",
        title: "Software Intern",
        category: "internships",
        organization: "NIMBLUX",
        mode: "REMOTE",
        location: "Remote",
        deadline: new Date("2027-02-01T00:00:00.000Z"),
        createdAt: new Date("2026-12-01T00:00:00.000Z"),
        updatedAt: new Date("2026-12-01T00:00:00.000Z"),
        stipend: "₹15,000 / month",
        salary: null,
        registrationFee: "Free",
        isPaid: false,
      },
    ]);
    mockPrisma.opportunity.count.mockResolvedValueOnce(1);

    const anonReq = new NextRequest("https://www.nimblux.xyz/api/opportunities?category=internships");
    const anonRes = await getOpportunities(anonReq);
    expect(anonRes.status).toBe(200);
    expect(anonRes.headers.get("Cache-Control")).toContain("public");

    // Signed-in request must never be publicly cached
    clearLastKnownGoodForTests();
    mockGetCurrentUser.mockResolvedValueOnce({ id: "user-1", role: "USER" });
    mockPrisma.opportunity.findMany.mockResolvedValueOnce([]);
    mockPrisma.opportunity.count.mockResolvedValueOnce(0);
    mockPrisma.bookmark.findMany.mockResolvedValueOnce([]);
    const authRes = await getOpportunities(
      new NextRequest("https://www.nimblux.xyz/api/opportunities?category=scholarships")
    );
    expect(authRes.status).toBe(200);
    expect(authRes.headers.get("Cache-Control")).toBe("private, no-store");

    // DB P2037 without LKG must return 503 instead of empty 200
    clearLastKnownGoodForTests();
    mockGetCurrentUser.mockResolvedValueOnce(null);
    mockPrisma.opportunity.findMany.mockRejectedValueOnce(
      Object.assign(new Error('FATAL: too many connections for role "prisma_migration"'), {
        code: "P2037",
      })
    );
    const outageRes = await getOpportunities(
      new NextRequest("https://www.nimblux.xyz/api/opportunities?category=jobs&q=unique-miss")
    );
    expect(outageRes.status).toBe(503);
    const outageBody = await outageRes.json();
    expect(outageBody.retryable).toBe(true);
    expect(outageBody.code).toBe("P2037");
  });

  it("enforces explicit opt-in consent on newsletter subscribe and safe OR query on unsubscribe", async () => {
    const unconsentedReq = new NextRequest("https://www.nimblux.xyz/api/newsletter/subscribe", {
      method: "POST",
      body: JSON.stringify({ email: "student@college.edu", consentGiven: false }),
      headers: { "Content-Type": "application/json" },
    });
    const subRes = await postNewsletterSubscribe(unconsentedReq);
    expect(subRes.status).toBe(400);
    expect(mockPrisma.newsletterSubscriber.findUnique).not.toHaveBeenCalled();

    mockPrisma.newsletterSubscriber.findFirst.mockResolvedValueOnce({
      id: "sub_1",
      email: "student@college.edu",
    });
    mockPrisma.newsletterSubscriber.update.mockResolvedValueOnce({ id: "sub_1" });

    const unsubRes = await getNewsletterUnsubscribe(
      new NextRequest("https://www.nimblux.xyz/api/newsletter/unsubscribe?token=secret-token-xyz")
    );
    expect(unsubRes.status).toBe(307);
    const findFirstCall = mockPrisma.newsletterSubscriber.findFirst.mock.calls[0][0];
    expect(findFirstCall.where.OR).toEqual([{ token: "secret-token-xyz" }]);
    expect(findFirstCall.where.OR).not.toContainEqual({});
  });

  it("enforces AI Quiz cutoff, round window, single-attempt recovery, score reveal, and 503 on P2037", async () => {
    vi.useFakeTimers();

    mockPrisma.opportunity.findUnique.mockResolvedValue({
      id: "quiz_opp_1",
      slug: AI_QUIZ_SLUG,
      status: "APPROVED",
      isExternal: false,
      organization: "NIMBLUX",
    });

    // 1. After registration closes, POST action=register must reject
    vi.setSystemTime(new Date(REGISTRATION_CLOSE + 1000));
    mockGetCurrentUser.mockResolvedValue({ id: "u1", name: "Test Student", email: "s@test.edu" });
    const lateReg = await postAiQuiz(
      new NextRequest("https://www.nimblux.xyz/api/ai-quiz", {
        method: "POST",
        body: JSON.stringify({ action: "register" }),
      })
    );
    expect(lateReg.status).toBe(400);

    // 2. Inside quiz window: GET lets active registered user resume without leaking answer key
    vi.setSystemTime(new Date(QUIZ_START + 60_000));
    mockPrisma.opportunityRegistration.findUnique.mockResolvedValueOnce({
      status: "REGISTERED",
      answers: JSON.stringify({ startedAt: QUIZ_START }),
    });
    const duringGet = await getAiQuiz();
    expect(duringGet.status).toBe(200);
    const duringJson = await duringGet.json();
    expect(duringJson.questions).toHaveLength(15);
    expect(duringJson.score).toBeUndefined();

    // 3. Before QUIZ_END, submitted user score stays hidden
    mockPrisma.opportunityRegistration.findUnique.mockResolvedValueOnce({
      status: "REGISTERED",
      answers: JSON.stringify({ startedAt: QUIZ_START, submittedAt: QUIZ_START + 120_000, score: 13 }),
    });
    const preEndGet = await getAiQuiz();
    const preEndJson = await preEndGet.json();
    expect(preEndJson.submitted).toBe(true);
    expect(preEndJson.score).toBeUndefined();

    // 4. After QUIZ_END, submitted user sees score
    vi.setSystemTime(new Date(QUIZ_END + 1000));
    mockPrisma.opportunityRegistration.findUnique.mockResolvedValueOnce({
      status: "REGISTERED",
      answers: JSON.stringify({ startedAt: QUIZ_START, submittedAt: QUIZ_START + 120_000, score: 13 }),
    });
    const postEndGet = await getAiQuiz();
    const postEndJson = await postEndGet.json();
    expect(postEndJson.score).toBe(13);

    // 5. P2037 database error returns 503 cleanly
    mockPrisma.opportunity.findUnique.mockRejectedValueOnce(
      Object.assign(new Error("too many connections"), { code: "P2037" })
    );
    const errRes = await getAiQuiz();
    expect(errRes.status).toBe(503);
  });

  it("keeps core and 1st/2nd year hackathon guide URLs in sitemap even during DB failures", async () => {
    mockPrisma.opportunity.findMany.mockRejectedValueOnce(
      Object.assign(new Error("too many connections"), { code: "P2037" })
    );
    const entries = await sitemap();
    const urls = entries.map((e) => e.url);
    expect(urls).toContain("https://www.nimblux.xyz/");
    expect(urls).toContain(
      "https://www.nimblux.xyz/free-hackathons-for-first-and-second-year-students-india"
    );
  });
});
