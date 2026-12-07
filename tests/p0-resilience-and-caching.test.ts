import { describe, it, expect, beforeEach } from "vitest";
import { resolveRuntimeDatabaseUrl } from "@/lib/prisma-config";
import {
  clearLastKnownGoodForTests,
  extractPrismaErrorCode,
  getDbTelemetrySnapshot,
  isPrismaConnectionError,
  loadPublicWithResilience,
} from "@/lib/db-health";
import { formatDate, formatDateTimeIst, deriveTimelineDisplay } from "@/lib/utils";
import { buildDeadlineCalendarEvent, buildIcsContent } from "@/lib/ics";
import { buildOpportunityListWhere, buildOpportunityOrderBy } from "@/lib/public-discovery";
import { sanitizeAnalyticsMetadata } from "@/lib/analytics";

describe("P0 Database Pooling Configuration", () => {
  it("prefers DATABASE_URL_POOLED over direct DATABASE_URL and enforces pooler parameters", () => {
    const res = resolveRuntimeDatabaseUrl({
      DATABASE_URL_POOLED: "postgres://user:pass@pooled.db.prisma.io:5432/postgres?sslmode=require",
      DATABASE_URL: "postgres://user:pass@db.prisma.io:5432/postgres?sslmode=require",
    });
    expect(res.source).toBe("DATABASE_URL_POOLED");
    expect(res.pooled).toBe(true);
    expect(res.url).toContain("@pooled.db.prisma.io:5432");
    expect(res.url).toContain("pgbouncer=true");
    expect(res.url).toContain("connection_limit=3");
    expect(res.url).not.toContain("@db.prisma.io:");
  });

  it("auto-maps db.prisma.io runtime connections to pooled.db.prisma.io unless PRISMA_FORCE_DIRECT is true", () => {
    const pooledRes = resolveRuntimeDatabaseUrl({
      DATABASE_URL: "postgres://user:pass@db.prisma.io:5432/postgres?sslmode=require",
      PRISMA_CONNECTION_LIMIT: "4",
    });
    expect(pooledRes.source).toBe("derived_pooled_host");
    expect(pooledRes.pooled).toBe(true);
    expect(pooledRes.url).toContain("pooled.db.prisma.io");
    expect(pooledRes.url).toContain("connection_limit=4");

    const directRes = resolveRuntimeDatabaseUrl({
      DATABASE_URL: "postgres://user:pass@db.prisma.io:5432/postgres?sslmode=require",
      PRISMA_FORCE_DIRECT: "true",
    });
    expect(directRes.source).toBe("DATABASE_URL");
    expect(directRes.url).toContain("@db.prisma.io:");
  });
});

describe("P0 Database Failure Detection & Bounded LKG Fallback", () => {
  beforeEach(() => {
    clearLastKnownGoodForTests();
  });

  it("identifies Prisma P2037 / connection saturation errors without leaking secrets", () => {
    const p2037 = { code: "P2037", message: 'FATAL: too many connections for role "prisma_migration"' };
    expect(extractPrismaErrorCode(p2037)).toBe("P2037");
    expect(isPrismaConnectionError(p2037)).toBe(true);

    const generic = new Error("Can't reach database server at `db.prisma.io`:5432");
    expect(isPrismaConnectionError(generic)).toBe(true);
  });

  it("serves bounded LKG fallback on transient DB error and returns explicit unavailable when cache expires", async () => {
    const okRes = await loadPublicWithResilience({
      cacheKey: "test:home:fallback",
      route: "/test",
      revalidateSeconds: 60,
      fetcher: async () => ({ items: ["opp-1"] }),
    });
    expect(okRes.status).toBe("ok");
    expect(okRes.data).toEqual({ items: ["opp-1"] });
    expect(okRes.fetchedAt).toBeTruthy();

    // Subsequent DB P2037 outage serves last-known-good snapshot with status stale_fallback
    const staleRes = await loadPublicWithResilience({
      cacheKey: "test:home:fallback",
      route: "/test",
      revalidateSeconds: 60,
      maxStaleMs: 60_000,
      fetcher: async () => {
        throw Object.assign(new Error("too many connections"), { code: "P2037" });
      },
    });
    expect(staleRes.status).toBe("stale_fallback");
    expect(staleRes.data).toEqual({ items: ["opp-1"] });
    expect(staleRes.errorCode).toBe("P2037");

    // End the first outage before simulating another actual database failure.
    clearLastKnownGoodForTests();
    // When cache is absent returns unavailable (not an empty successful result).
    const unavailableRes = await loadPublicWithResilience({
      cacheKey: "test:home:missing",
      route: "/test-missing",
      revalidateSeconds: 60,
      fetcher: async () => {
        throw Object.assign(new Error("too many connections"), { code: "P2037" });
      },
    });
    expect(unavailableRes.status).toBe("unavailable");
    expect(unavailableRes.data).toBeNull();

    const snap = getDbTelemetrySnapshot();
    expect(snap.p2037Count).toBeGreaterThanOrEqual(2);
    expect(snap.fallbackServedCount).toBeGreaterThanOrEqual(1);
  });
});

describe("Directory Filters, Ordering & Privacy-Safe Analytics", () => {
  it("builds separate paid compensation vs free entry query clauses cleanly and SQL-NULL safely", () => {
    const paidWhere = buildOpportunityListWhere({ comp: "paid", mode: "remote", deadline: "7d" });
    expect(paidWhere.mode).toBe("REMOTE");
    expect(paidWhere.AND).toBeDefined();
    const serializedPaid = JSON.stringify(paidWhere.AND);
    expect(serializedPaid).toContain('"salary":null');
    expect(serializedPaid).toContain('"stipend":null');
    expect(serializedPaid).toContain("not-disclosed");
    expect(serializedPaid).toContain("not discloser");
    expect(serializedPaid).toContain('"compensationType":"PAID"');

    const freeWhere = buildOpportunityListWhere({ fee: "free", category: "courses" });
    expect(freeWhere.category).toBe("courses");
    const serializedFree = JSON.stringify(freeWhere.AND);
    expect(serializedFree).toContain('"feeType":"FREE"');
    expect(serializedFree).toContain('"registrationFee":{"not":null}');
    expect(serializedFree).toContain('"isExternal":true');

    const undisclosedWhere = buildOpportunityListWhere({ fee: "not_disclosed" });
    expect(JSON.stringify(undisclosedWhere.AND)).toContain('"feeType":"NOT_DISCLOSED"');

    expect(buildOpportunityOrderBy("deadline")).toEqual({ deadline: "asc" });
  });

  it("renders midnight IST boundaries accurately and separates event dates from cutoffs", () => {
    // 2027-01-01 23:59:59 IST == 2027-01-01T18:29:59.999Z
    expect(formatDate("2027-01-01T18:29:59.999Z")).toBe("Jan 1, 2027");
    expect(formatDateTimeIst("2027-01-01T18:29:59.999Z")).toContain("Jan 1, 2027");
    expect(formatDateTimeIst("2027-01-01T18:29:59.999Z")).toContain("11:59 PM IST");

    // 2027-01-02 00:00:00 IST == 2027-01-01T18:30:00.000Z
    expect(formatDate("2027-01-01T18:30:00.000Z")).toBe("Jan 2, 2027");
    expect(formatDateTimeIst("2027-01-01T18:30:00.000Z")).toContain("Jan 2, 2027");

    // Meetup without published RSVP cutoff must NOT produce a countdown or calendar deadline save
    const meetup = deriveTimelineDisplay({
      deadline: "2027-05-18T00:00:00.000Z",
      description: "In-person meetup. No separate RSVP cutoff is published; the date shown is the event date.",
    });
    expect(meetup.kind).toBe("EVENT_DATE_NO_CUTOFF");
    expect(meetup.hasKnownDeadlineForCalendar).toBe(false);
    expect(meetup.primaryLabel).toContain("Event Date");

    // Rolling listing does not expose fake fixed deadline calendar export
    const rolling = deriveTimelineDisplay({
      deadline: "2027-06-30T00:00:00.000Z",
      description: "Applications open in June 2027 and are reviewed on a rolling basis.",
    });
    expect(rolling.kind).toBe("ROLLING");
    expect(rolling.hasKnownDeadlineForCalendar).toBe(false);

    // Known hard cutoff generates valid RFC 5545 .ics event
    const hardCutoff = deriveTimelineDisplay({
      deadline: "2027-01-01T18:29:59.999Z",
      description: "Apply before 11:59 PM IST.",
    });
    expect(hardCutoff.kind).toBe("CUTOFF");
    expect(hardCutoff.hasKnownDeadlineForCalendar).toBe(true);
    const ev = buildDeadlineCalendarEvent({
      id: "opp_1",
      slug: "test-opp",
      title: "Test Opportunity",
      organization: "NIMBLUX",
      deadline: "2027-01-01T18:29:59.999Z",
      hasExplicitCutoffTime: hardCutoff.hasExplicitCutoffTime,
    });
    expect(ev).not.toBeNull();
    const ics = buildIcsContent([ev!]);
    expect(ics).toContain("BEGIN:VEVENT");
    expect(ics).toContain("Deadline: Test Opportunity (NIMBLUX)");
  });

  it("strips PII and resume fields from analytics metadata", () => {
    const clean = sanitizeAnalyticsMetadata({
      opportunity_id: "opp-1",
      category: "hackathons",
      email: "student@example.com",
      resumeText: "secret resume content",
      phone: "9999999999",
    });
    expect(clean).toEqual({ opportunity_id: "opp-1", category: "hackathons" });
  });
});
