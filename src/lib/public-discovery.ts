import { boundedPage, normalizeDiscoveryParams, isCacheableDiscoveryQuery } from "@/lib/discovery-query-limits";
import type { Prisma } from "@prisma/client";
import * as React from "react";
import type { MetadataRoute } from "next";
import { prisma } from "@/lib/prisma";
import { loadPublicWithResilience, ResilientPublicResult } from "@/lib/db-health";
import { AI_QUIZ_SLUG } from "@/lib/ai-quiz";
import { inferCompensationType, inferFeeType } from "@/lib/compensation";

const DAY_MS = 24 * 60 * 60 * 1000;
const rscCache: <T extends (...args: any[]) => any>(fn: T) => T =
  typeof React.cache === "function" ? React.cache : (fn) => fn;

export function buildOpportunityListWhere(params: {
  q?: string;
  category?: string;
  type?: string;
  mode?: string;
  paid?: string;
  comp?: string;
  fee?: string;
  skills?: string;
  location?: string;
  experience?: string;
  education?: string;
  deadline?: string;
  verified?: string;
  featured?: string;
  status?: string;
  includeExpired?: string;
  ids?: string;
  now?: Date;
}) {
  const {
    q,
    category,
    type,
    mode,
    paid,
    comp,
    fee,
    skills,
    location,
    experience,
    education,
    deadline,
    verified,
    featured,
    status = "open",
    includeExpired,
    ids,
    now = new Date(),
  } = params;

  const where: Prisma.OpportunityWhereInput = {
    status: "APPROVED",
  };
  const andClauses: Prisma.OpportunityWhereInput[] = [];

  const effectiveDeadline = (deadline || status || "open").trim().toLowerCase();
  const normalizedComp = (comp || "").trim().toLowerCase();
  const normalizedFee = (fee || "").trim().toLowerCase();
  const normalizedPaid = (paid || "").trim().toLowerCase();
  const normalizedVerified = (verified || "").trim().toLowerCase();
  const normalizedFeatured = (featured || "").trim().toLowerCase();

  if (effectiveDeadline === "24h") {
    where.deadline = { gte: now, lte: new Date(now.getTime() + DAY_MS) };
  } else if (effectiveDeadline === "7d") {
    where.deadline = { gte: now, lte: new Date(now.getTime() + 7 * DAY_MS) };
  } else if (effectiveDeadline === "30d") {
    where.deadline = { gte: now, lte: new Date(now.getTime() + 30 * DAY_MS) };
  } else if (effectiveDeadline === "open") {
    where.deadline = { gte: now };
  } else if (effectiveDeadline === "closed") {
    where.deadline = { lt: now };
  } else if (effectiveDeadline !== "all" && includeExpired !== "true" && !ids) {
    where.deadline = { gte: now };
  }

  if (category && category.trim().toLowerCase() !== "all") {
    where.category = category.trim().toLowerCase();
  }
  if (type && type.trim().toLowerCase() !== "all") {
    where.opportunityType = type.trim().toUpperCase();
  }
  if (mode && mode.trim().toLowerCase() !== "all") {
    where.mode = mode.trim().toUpperCase();
  }
  if (experience && experience.trim().toUpperCase() !== "ALL") {
    where.experienceLevel = { in: [experience.trim().toUpperCase(), "ALL"] };
  }
  if (education && education.trim().toUpperCase() !== "ANY") {
    where.educationLevel = { in: [education.trim().toUpperCase(), "ANY"] };
  }
  if (normalizedVerified === "true") {
    where.verified = true;
  }

  const NON_PAID_TEXT_VALUES = [
    "",
    "0",
    "unpaid",
    "volunteer",
    "voluntary",
    "no stipend",
    "not-disclosed",
    "not disclosed",
    "not discloser",
    "undisclosed",
    "not specified",
    "not stated",
    "not listed",
    "none",
    "n/a",
    "na",
    "tbd",
    "tba",
  ];

  if (normalizedComp === "paid") {
    andClauses.push({
      OR: [
        { compensationType: "PAID" },
        { minCompensation: { gt: 0 } },
        { stipend: { not: null, notIn: NON_PAID_TEXT_VALUES, mode: "insensitive" } },
        { salary: { not: null, notIn: NON_PAID_TEXT_VALUES, mode: "insensitive" } },
      ],
      AND: [
        {
          OR: [
            { salary: null },
            {
              NOT: {
                OR: [
                  { salary: { contains: "not-disclosed", mode: "insensitive" } },
                  { salary: { contains: "not disclosed", mode: "insensitive" } },
                  { salary: { contains: "not discloser", mode: "insensitive" } },
                  { salary: { equals: "unpaid", mode: "insensitive" } },
                ],
              },
            },
          ],
        },
        {
          OR: [
            { stipend: null },
            {
              NOT: {
                OR: [
                  { stipend: { contains: "not-disclosed", mode: "insensitive" } },
                  { stipend: { contains: "not disclosed", mode: "insensitive" } },
                  { stipend: { contains: "not discloser", mode: "insensitive" } },
                  { stipend: { equals: "unpaid", mode: "insensitive" } },
                ],
              },
            },
          ],
        },
      ],
    });
  } else if (normalizedComp === "unpaid") {
    where.compensationType = "UNPAID";
  } else if (normalizedComp === "not_disclosed") {
    andClauses.push({
      OR: [
        { compensationType: "NOT_DISCLOSED" },
        { salary: { contains: "not-disclosed", mode: "insensitive" } },
        { salary: { contains: "not disclosed", mode: "insensitive" } },
        { salary: { contains: "not discloser", mode: "insensitive" } },
        { stipend: { contains: "not-disclosed", mode: "insensitive" } },
        { stipend: { contains: "not disclosed", mode: "insensitive" } },
        { stipend: { contains: "not discloser", mode: "insensitive" } },
      ],
    });
  }

  if (normalizedFee === "free" || normalizedPaid === "free") {
    andClauses.push({
      feeType: "FREE",
      registrationFee: { not: null },
      AND: [
        { registrationFee: { not: "" } },
        { NOT: { registrationFee: { contains: "not disclosed", mode: "insensitive" } } },
        { NOT: { registrationFee: { contains: "not confirmed", mode: "insensitive" } } },
        { NOT: { registrationFee: { contains: "not stated", mode: "insensitive" } } },
        { NOT: { registrationFee: { contains: "not listed", mode: "insensitive" } } },
        { NOT: { description: { contains: "does not state a fee", mode: "insensitive" } } },
        { NOT: { description: { contains: "no fee is stated", mode: "insensitive" } } },
        { NOT: { description: { contains: "fee is not stated", mode: "insensitive" } } },
        { NOT: { description: { contains: "fee not disclosed", mode: "insensitive" } } },
        { NOT: { description: { contains: "for current tickets", mode: "insensitive" } } },
        { NOT: { description: { contains: "for fee categories", mode: "insensitive" } } },
        {
          NOT: {
            AND: [
              { isExternal: true },
              { category: { in: ["events", "workshops", "conferences", "webinars"] } },
              { registrationFee: { equals: "Free", mode: "insensitive" } },
              { OR: [{ price: null }, { price: "" }] },
            ],
          },
        },
        {
          NOT: {
            AND: [
              { category: { in: ["courses", "events", "workshops", "conferences", "webinars", "hackathons", "competitions"] } },
              { isPaid: true },
            ],
          },
        },
      ],
      OR: [
        { price: null },
        { price: "" },
        { price: { equals: "Free", mode: "insensitive" } },
      ],
    });
  } else if (normalizedFee === "paid" || normalizedPaid === "paid") {
    andClauses.push({
      OR: [
        { feeType: "PAID" },
        {
          AND: [
            { category: { in: ["courses", "events", "workshops", "conferences", "webinars", "hackathons", "competitions"] } },
            { isPaid: true },
          ],
        },
      ],
    });
  } else if (normalizedFee === "not_disclosed") {
    andClauses.push({
      OR: [
        { feeType: "NOT_DISCLOSED" },
        { registrationFee: null },
        { registrationFee: "" },
        { registrationFee: { contains: "not disclosed", mode: "insensitive" } },
        { registrationFee: { contains: "not confirmed", mode: "insensitive" } },
        { description: { contains: "does not state a fee", mode: "insensitive" } },
        { description: { contains: "no fee is stated", mode: "insensitive" } },
        {
          AND: [
            { isExternal: true },
            { category: { in: ["events", "workshops", "conferences", "webinars"] } },
            { registrationFee: { equals: "Free", mode: "insensitive" } },
            { OR: [{ price: null }, { price: "" }] },
          ],
        },
      ],
    });
  }

  if (normalizedFeatured === "true") {
    where.featured = true;
  }

  if (skills && skills.trim()) {
    const s = skills.trim();
    andClauses.push({
      OR: [
        { skills: { contains: s, mode: "insensitive" } },
        { title: { contains: s, mode: "insensitive" } },
      ],
    });
  }

  if (location && location.trim()) {
    andClauses.push({
      location: { contains: location.trim(), mode: "insensitive" },
    });
  }

  if (ids) {
    const idList = ids.split(",").map((i) => i.trim()).filter(Boolean).slice(0,50);
    if (idList.length > 0) {
      where.id = { in: idList };
    }
  }

  if (q && q.trim()) {
    const term = q.trim();
    andClauses.push({
      OR: [
        { title: { contains: term, mode: "insensitive" } },
        { organization: { contains: term, mode: "insensitive" } },
        { description: { contains: term, mode: "insensitive" } },
        { skills: { contains: term, mode: "insensitive" } },
        { location: { contains: term, mode: "insensitive" } },
        { eligibility: { contains: term, mode: "insensitive" } },
      ],
    });
  }

  if (andClauses.length > 0) {
    where.AND = andClauses;
  }

  return where;
}

export function buildOpportunityOrderBy(sort = "latest") {
  const normSort = (sort || "latest").trim().toLowerCase();
  if (normSort === "deadline") {
    return { deadline: "asc" as const };
  }
  if (normSort === "popular") {
    return [{ clicksCount: "desc" as const }, { viewsCount: "desc" as const }];
  }
  if (normSort === "featured" || normSort === "relevance") {
    return [{ featured: "desc" as const }, { clicksCount: "desc" as const }, { createdAt: "desc" as const }];
  }
  return { createdAt: "desc" as const };
}

function serializeDates<T extends Record<string, any>>(row: T): T {
  const out: Record<string, any> = { ...row };
  for (const [k, v] of Object.entries(out)) {
    if (v instanceof Date) {
      out[k] = v.toISOString();
    } else if (Array.isArray(v)) {
      out[k] = v.map((item) => (item && typeof item === "object" && !(item instanceof Date) ? serializeDates(item) : item instanceof Date ? item.toISOString() : item));
    }
  }
  return out as T;
}

function isCourseSpotlightReady(opp: Record<string, any>): boolean {
  if (String(opp.category || "").toLowerCase() !== "courses") return true;
  const derivedFee = inferFeeType(opp);
  const rawPrice = String(opp.price || "").trim();
  const hasNumericPrice = /\d/.test(rawPrice) && parseFloat(rawPrice.replace(/[^0-9.]/g, "")) > 0;
  if (derivedFee !== "PAID" && !opp.isPaid && !hasNumericPrice) return true;
  const hasCurriculum = Boolean(opp.curriculum && String(opp.curriculum).trim().length >= 20);
  const hasOutcomes = Boolean(
    (opp.benefits && String(opp.benefits).trim().length >= 20) ||
      (opp.requirements && String(opp.requirements).trim().length >= 20) ||
      (opp.description && String(opp.description).trim().length >= 80)
  );
  const hasHostAndTerms = Boolean(
    opp.organization &&
      String(opp.organization).trim().length >= 2 &&
      (opp.instructor || opp.sourceName) &&
      (opp.currency || /[₹$€£]|INR|USD|EUR/i.test(rawPrice))
  );
  return hasCurriculum && hasOutcomes && hasHostAndTerms;
}

const UNVERIFIED_RECRUITER_CLAIM_RE =
  /connect with top recruiters from|google,\s*microsoft,\s*and\s*high-growth\s*yc\s*startups/i;

function sanitizePublicEvent<T extends Record<string, any>>(ev: T, now: Date) {
  const serialized = serializeDates(ev);
  const eventMs = ev.eventDate ? new Date(ev.eventDate).getTime() : 0;
  const isPastEvent = eventMs > 0 && eventMs < now.getTime();
  const hasUnsupportedRecruiterClaim = UNVERIFIED_RECRUITER_CLAIM_RE.test(
    String(ev.description || "")
  );
  const isLegacySeedDomain = /https?:\/\/(?:www\.)?nimblux\.com\b/i.test(
    String(ev.registrationUrl || "")
  );

  return {
    ...serialized,
    isPastEvent,
    description: hasUnsupportedRecruiterClaim
      ? "Community session archive hosted on NIMBLUX. Event schedule and registration details are retained as a historical record."
      : serialized.description,
    registrationUrl:
      isPastEvent || isLegacySeedDomain ? "" : serialized.registrationUrl,
  };
}

function normalizeOpportunityTruth<T extends Record<string, any>>(opp: T): T {
  const serialized = serializeDates(opp);
  const derivedComp = inferCompensationType(serialized);
  const derivedFee = inferFeeType(serialized);
  return {
    ...serialized,
    compensationType: derivedComp,
    feeType: derivedFee,
  };
}

/**
 * Homepage public payload fetched in small sequential batches (<=3 queries per step)
 * so cold revalidation never spikes >3 DB connections and stays cached via Next Data Cache + LKG.
 */
export async function getHomePublicData() {
  return loadPublicWithResilience({
    cacheKey: "public:home:v4",
    route: "/",
    revalidateSeconds: 1800,
    tags: ["public-home", "opportunities"],
    fetcher: async () => {
      const now = new Date();
      const sevenDaysFromNow = new Date(now.getTime() + 7 * DAY_MS);

      const [trendingRaw, recentRaw, closingSoonOpportunities] = await Promise.all([
        prisma.opportunity.findMany({
          where: { status: "APPROVED", deadline: { gte: now } },
          orderBy: [{ clicksCount: "desc" }, { viewsCount: "desc" }, { featured: "desc" }],
          take: 8,
        }),
        prisma.opportunity.findMany({
          where: { status: "APPROVED", deadline: { gte: now } },
          orderBy: { createdAt: "desc" },
          take: 8,
        }),
        prisma.opportunity.findMany({
          where: { status: "APPROVED", deadline: { gte: now, lte: sevenDaysFromNow } },
          orderBy: { deadline: "asc" },
          take: 4,
        }),
      ]);

      const trendingOpportunities = trendingRaw.filter(isCourseSpotlightReady).slice(0, 4);
      const recentOpportunities = recentRaw.filter(isCourseSpotlightReady).slice(0, 4);

      const [featuredInternships, scholarshipsList, freeHackathonOpportunities] = await Promise.all([
        prisma.opportunity.findMany({
          where: {
            status: "APPROVED",
            category: "internships",
            compensationType: "PAID",
            deadline: { gte: now },
          },
          orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
          take: 4,
        }),
        prisma.opportunity.findMany({
          where: { status: "APPROVED", category: "scholarships", deadline: { gte: now } },
          orderBy: [{ featured: "desc" }, { deadline: "asc" }],
          take: 4,
        }),
        prisma.opportunity.findMany({
          where: {
            status: "APPROVED",
            category: "hackathons",
            feeType: "FREE",
            deadline: { gte: now },
          },
          orderBy: [{ featured: "desc" }, { deadline: "asc" }],
          take: 4,
        }),
      ]);

      const [hackathonsList, nimbluxEvents, recentWinners] = await Promise.all([
        prisma.hackathon.findMany({
          where: { status: { in: ["PUBLISHED", "APPROVED"] }, endDate: { gte: now } },
          orderBy: { startDate: "asc" },
          take: 3,
          include: {
            _count: { select: { registrations: true, teams: true, submissions: true } },
          },
        }),
        prisma.event.findMany({
          orderBy: { eventDate: "desc" },
          take: 6,
        }),
        prisma.hackathonWinner.findMany({
          orderBy: { announcedAt: "desc" },
          take: 4,
          include: {
            hackathon: { select: { title: true, slug: true } },
            team: { select: { name: true } },
            submission: { select: { title: true } },
          },
        }),
      ]);

      const [galleryAlbums, latestArticles, sponsorsList] = await Promise.all([
        prisma.galleryAlbum.findMany({
          where: { isPublished: true, isArchived: false },
          orderBy: [{ isFeatured: "desc" }, { eventDate: "desc" }],
          take: 3,
          include: { _count: { select: { photos: true } } },
        }),
        prisma.blogPost.findMany({
          where: { status: "PUBLISHED" },
          orderBy: { publishedAt: "desc" },
          take: 3,
          select: {
            id: true,
            title: true,
            slug: true,
            excerpt: true,
            category: true,
            readingTimeMin: true,
            publishedAt: true,
            coverImage: true,
          },
        }),
        prisma.hackathonSponsor.findMany({
          where: {
            hackathon: {
              status: { in: ["PUBLISHED", "APPROVED"] },
              endDate: { gte: now },
            },
          },
          distinct: ["name"],
          take: 8,
          select: { id: true, name: true, logo: true, websiteUrl: true, tier: true },
        }),
      ]);

      const [categoryCounts, totalApprovedCount, distinctOrgs] = await Promise.all([
        prisma.opportunity.groupBy({
          by: ["category"],
          where: { status: "APPROVED", deadline: { gte: now } },
          _count: { id: true },
        }),
        prisma.opportunity.count({ where: { status: "APPROVED", deadline: { gte: now } } }),
        prisma.opportunity.findMany({
          where: { status: "APPROVED", deadline: { gte: now } },
          select: { organization: true },
          distinct: ["organization"],
        }),
      ]);

      const [nativeHackathonsCount, nativeEventsCount, issuedCertsCount, externalHackathonsCount, externalEventsCount] = await Promise.all([
        prisma.hackathon.count({
          where: { status: { in: ["PUBLISHED", "APPROVED"] }, endDate: { gte: now } },
        }),
        prisma.event.count({ where: { eventDate: { gte: now } } }),
        prisma.issuedCertificate.count({ where: { verificationStatus: "VALID" } }),
        // Most live hackathons/events are external Opportunity listings, not
        // native Hackathon/Event rows — counting only native tables showed 0.
        prisma.opportunity.count({
          where: { status: "APPROVED", category: "hackathons", deadline: { gte: now } },
        }),
        prisma.opportunity.count({
          where: {
            status: "APPROVED",
            category: { in: ["events", "workshops", "conferences", "webinars", "competitions"] },
            deadline: { gte: now },
          },
        }),
      ]);
      const hackathonsCount = nativeHackathonsCount + externalHackathonsCount;
      const eventsCount = nativeEventsCount + externalEventsCount;

      const [legacyCertsCount, legacyHackCertsCount, nativeQuiz] = await Promise.all([
        prisma.certificate.count(),
        prisma.hackathonCertificate.count(),
        prisma.opportunity.findFirst({
          where: { slug: AI_QUIZ_SLUG, status: "APPROVED", isExternal: false },
          select: { id: true },
        }),
      ]);

      const sanitizedEvents = nimbluxEvents.map((ev) => sanitizePublicEvent(ev, now));
      const upcomingEvents = sanitizedEvents.filter((ev) => !ev.isPastEvent);
      const pastEvents = sanitizedEvents.filter((ev) => ev.isPastEvent);

      return {
        trendingOpportunities: trendingOpportunities.map(normalizeOpportunityTruth),
        recentOpportunities: recentOpportunities.map(normalizeOpportunityTruth),
        closingSoonOpportunities: closingSoonOpportunities.map(normalizeOpportunityTruth),
        featuredInternships: featuredInternships.map(normalizeOpportunityTruth),
        scholarshipsList: scholarshipsList.map(normalizeOpportunityTruth),
        freeHackathonOpportunities: freeHackathonOpportunities.map(normalizeOpportunityTruth),
        hackathonsList: hackathonsList.map(serializeDates),
        nimbluxEvents: sanitizedEvents,
        upcomingEvents,
        pastEvents,
        recentWinners: recentWinners.map(serializeDates),
        galleryAlbums: galleryAlbums.map(serializeDates),
        latestArticles: latestArticles.map(serializeDates),
        sponsorsList,
        categoryCounts,
        totalApprovedCount,
        totalOrganizationsCount: distinctOrgs.length,
        hackathonsCount,
        eventsCount,
        totalIssuedCredentialsCount: legacyCertsCount + legacyHackCertsCount + issuedCertsCount,
        hasNativeQuiz: Boolean(nativeQuiz),
      };
    },
  });
}

export interface DirectoryQueryParams {
  q?: string;
  category?: string;
  mode?: string;
  paid?: string;
  comp?: string;
  fee?: string;
  skills?: string;
  location?: string;
  experience?: string;
  education?: string;
  deadline?: string;
  verified?: string;
  sort?: string;
  featured?: string;
  page?: string;
  status?: string;
  limit?: number;
}

export async function getOpportunitiesDirectoryData(params: DirectoryQueryParams) {
  params = normalizeDiscoveryParams(params);
  const pageNum = boundedPage(params.page);
  const pageSize = Math.min(50, Math.max(1, params.limit || 12));
  const sort = params.sort || "latest";
  const effectiveDeadline = params.deadline || params.status || "open";

  // Bucket timestamp to current minute so cache keys stay stable inside the 120s window
  const canonicalKeyObj = {
    q: params.q?.trim().toLowerCase() || "",
    category: params.category?.toLowerCase() || "all",
    mode: params.mode?.toUpperCase() || "all",
    paid: params.paid || "",
    comp: params.comp || "all",
    fee: params.fee || "all",
    skills: params.skills?.trim().toLowerCase() || "",
    location: params.location?.trim().toLowerCase() || "",
    experience: params.experience?.toUpperCase() || "ALL",
    education: params.education?.toUpperCase() || "ANY",
    deadline: effectiveDeadline,
    verified: params.verified || "all",
    featured: params.featured || "",
    sort,
    page: pageNum,
    pageSize,
  };
  const cacheKey = `public:opportunities:${JSON.stringify(canonicalKeyObj)}`;

  return loadPublicWithResilience({
    cacheKey,
    route: "/opportunities",
    useNextCache:isCacheableDiscoveryQuery(params),
    revalidateSeconds: 900,
    tags: ["opportunities"],
    fetcher: async () => {
      const where = buildOpportunityListWhere({
        ...params,
        status: params.status || "open",
        now: new Date(),
      });
      const orderBy = buildOpportunityOrderBy(sort);
      const [opportunities, totalCount] = await Promise.all([
        prisma.opportunity.findMany({
          where,
          orderBy,
          skip: (pageNum - 1) * pageSize,
          take: pageSize,
          include: {
            createdBy: {
              select: { id: true, name: true, profileImage: true },
            },
          },
        }),
        prisma.opportunity.count({ where }),
      ]);
      return {
        opportunities: opportunities.map(normalizeOpportunityTruth),
        totalCount,
        pageNum,
        pageSize,
      };
    },
  });
}

export async function getCategoryDirectoryData(categorySlug: string, params: DirectoryQueryParams) {
  params = normalizeDiscoveryParams(params);
  const pageNum = boundedPage(params.page);
  const pageSize = 12;
  const sort = (params.sort || "latest").toLowerCase();
  const effectiveDeadline = (params.deadline || params.status || "open").toLowerCase();

  const canonicalKeyObj = {
    category: categorySlug.toLowerCase(),
    q: params.q?.trim().toLowerCase() || "",
    mode: params.mode?.toUpperCase() || "all",
    paid: params.paid || "",
    comp: params.comp?.toLowerCase() || "all",
    fee: params.fee?.toLowerCase() || "all",
    experience: params.experience?.toUpperCase() || "ALL",
    education: params.education?.toUpperCase() || "ANY",
    verified: params.verified || "all",
    skills: params.skills?.trim().toLowerCase() || "",
    location: params.location?.trim().toLowerCase() || "",
    sort,
    deadline: effectiveDeadline,
    page: pageNum,
  };
  const cacheKey = `public:category:${JSON.stringify(canonicalKeyObj)}`;

  return loadPublicWithResilience({
    cacheKey,
    route: `/${categorySlug}`,
    useNextCache:isCacheableDiscoveryQuery(params),
    revalidateSeconds: 1800,
    tags: ["opportunities", `category:${categorySlug}`],
    fetcher: async () => {
      const where = buildOpportunityListWhere({
        ...params,
        category: categorySlug,
        deadline: effectiveDeadline,
        status: effectiveDeadline,
        now: new Date(),
      });
      const orderBy = buildOpportunityOrderBy(sort);

      const [opportunities, totalCount, communityEvents] = await Promise.all([
        prisma.opportunity.findMany({
          where,
          orderBy,
          skip: (pageNum - 1) * pageSize,
          take: pageSize,
          include: {
            createdBy: {
              select: { id: true, name: true, profileImage: true },
            },
          },
        }),
        prisma.opportunity.count({ where }),
        categorySlug === "events"
          ? prisma.event.findMany({ orderBy: { eventDate: "desc" }, take: 12 })
          : Promise.resolve([]),
      ]);

      const now = new Date();
      return {
        opportunities: opportunities.map(normalizeOpportunityTruth),
        totalCount,
        communityEvents: communityEvents.map((ev) => sanitizePublicEvent(ev, now)),
        pageNum,
        pageSize,
      };
    },
  });
}

export async function getDailyRadarData(dateParam?: string) {
  const archiveDate = dateParam ? new Date(dateParam) : null;
  const isValidArchive = Boolean(archiveDate && !Number.isNaN(archiveDate.getTime()));
  const keyDate = isValidArchive && dateParam ? dateParam.slice(0, 10) : "today";

  return loadPublicWithResilience({
    cacheKey: `public:daily:${keyDate}`,
    route: "/daily",
    revalidateSeconds: 1800,
    tags: ["opportunities", "daily"],
    fetcher: async () => {
      const now = new Date();
      const dayStart =
        isValidArchive && archiveDate
          ? new Date(archiveDate.getFullYear(), archiveDate.getMonth(), archiveDate.getDate(), 0, 0, 0)
          : null;
      const dayEnd =
        isValidArchive && archiveDate
          ? new Date(archiveDate.getFullYear(), archiveDate.getMonth(), archiveDate.getDate(), 23, 59, 59)
          : null;
      const threeDaysFromNow = new Date(now.getTime() + 3 * DAY_MS);

      const [closingSoonOpps, trendingToday, todaysInternshipsAndJobs] = await Promise.all([
        prisma.opportunity.findMany({
          where: { status: "APPROVED", deadline: { gte: now, lte: threeDaysFromNow } },
          orderBy: { deadline: "asc" },
          take: 4,
        }),
        prisma.opportunity.findMany({
          where: {
            status: "APPROVED",
            deadline: { gte: now },
            ...(dayStart && dayEnd ? { createdAt: { gte: dayStart, lte: dayEnd } } : {}),
          },
          orderBy: [{ clicksCount: "desc" }, { viewsCount: "desc" }, { createdAt: "desc" }],
          take: 4,
        }),
        prisma.opportunity.findMany({
          where: {
            status: "APPROVED",
            category: { in: ["internships", "jobs"] },
            deadline: { gte: now },
          },
          orderBy: { createdAt: "desc" },
          take: 4,
        }),
      ]);

      const [scholarshipOfDay, hackathonOfDay, learningResources] = await Promise.all([
        prisma.opportunity.findFirst({
          where: { status: "APPROVED", category: "scholarships", deadline: { gte: now } },
          orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
        }),
        prisma.hackathon.findFirst({
          where: { status: { in: ["PUBLISHED", "APPROVED"] }, endDate: { gte: now } },
          orderBy: [{ featured: "desc" }, { startDate: "asc" }],
          include: {
            _count: { select: { registrations: true, teams: true, submissions: true } },
          },
        }),
        prisma.blogPost.findMany({
          where: { status: "PUBLISHED" },
          orderBy: { publishedAt: "desc" },
          take: 3,
          select: { id: true, title: true, slug: true, excerpt: true, category: true, readingTimeMin: true },
        }),
      ]);

      return {
        closingSoonOpps: closingSoonOpps.map(normalizeOpportunityTruth),
        trendingToday: trendingToday.map(normalizeOpportunityTruth),
        todaysInternshipsAndJobs: todaysInternshipsAndJobs.map(normalizeOpportunityTruth),
        scholarshipOfDay: scholarshipOfDay ? normalizeOpportunityTruth(scholarshipOfDay) : null,
        hackathonOfDay: hackathonOfDay ? serializeDates(hackathonOfDay) : null,
        learningResources,
      };
    },
  });
}

export async function getHackathonsPublicData() {
  return loadPublicWithResilience({
    cacheKey: "public:hackathons:v4",
    route: "/hackathons",
    revalidateSeconds: 1800,
    tags: ["hackathons", "opportunities"],
    fetcher: async () => {
      const now = new Date();
      const [hackathons, externalHackathons] = await Promise.all([
        prisma.hackathon.findMany({
          where: { status: { in: ["PUBLISHED", "APPROVED", "COMPLETED"] } },
          orderBy: { createdAt: "desc" },
          include: {
            tracks: { select: { id: true, name: true } },
            prizes: { select: { id: true, name: true, amount: true, currency: true } },
            _count: {
              select: { registrations: true, teams: true, submissions: true },
            },
          },
        }),
        prisma.opportunity.findMany({
          where: {
            category: "hackathons",
            status: "APPROVED",
            isExternal: true,
            deadline: { gte: now },
          },
          orderBy: [{ deadline: "asc" }, { slug: "asc" }],
          select: {
            id: true, title: true, slug: true, description: true, category: true,
            organization: true, logo: true, location: true, mode: true, skills: true,
            applicationUrl: true, externalUrl: true, isExternal: true, deadline: true,
            startDate: true, endDate: true, openingDate: true, deadlineTimezone: true,
            registrationFee: true, feeType: true, hasPrizePool: true, totalPrizePool: true,
            prizeCurrency: true, featured: true, verified: true, clicksCount: true,
            sourceName: true, lastVerifiedAt: true,
          },
        }),
      ]);

      return {
        referenceTime: now.getTime(),
        hackathons: hackathons.map((h) => ({
          id: h.id,
          title: h.title,
          slug: h.slug,
          tagline: h.tagline,
          shortDescription: h.shortDescription,
          coverImage: h.coverImage,
          logo: h.logo,
          organizerName: h.organizerName,
          organizerLogo: h.organizerLogo,
          mode: h.mode,
          location: h.location,
          startDate: h.startDate.toISOString(),
          endDate: h.endDate.toISOString(),
          regStartDate: h.regStartDate.toISOString(),
          regEndDate: h.regEndDate.toISOString(),
          isRegistrationOpen: h.isRegistrationOpen,
          submissionDeadline: h.submissionDeadline.toISOString(),
          hasPrizePool: h.hasPrizePool,
          totalPrizePool: h.totalPrizePool,
          prizeCurrency: h.prizeCurrency,
          status: h.status,
          featured: h.featured,
          verified: h.verified,
          registrationCount: h._count.registrations,
          teamCount: h._count.teams,
          submissionCount: h._count.submissions,
          tracks: h.tracks.map((track) => track.name),
          isExternalRegistration: h.isExternalRegistration,
          externalRegistrationUrl: h.externalRegistrationUrl,
        })),
        externalHackathons: externalHackathons.map(normalizeOpportunityTruth),
      };
    },
  });
}

export async function getClusterOpportunitiesData(options: {
  cacheKey: string;
  route: string;
  buildWhere: (now: Date) => Record<string, any>;
  take?: number;
  orderBy?: Record<string, any> | Record<string, any>[];
  postFilter?: (opp: Record<string, any>) => boolean;
}) {
  return loadPublicWithResilience({
    cacheKey: `public:cluster:${options.cacheKey}`,
    route: options.route,
    revalidateSeconds: 1800,
    tags: ["opportunities"],
    fetcher: async () => {
      const now = new Date();
      const rows = await prisma.opportunity.findMany({
        where: options.buildWhere(now),
        orderBy: options.orderBy || { createdAt: "desc" },
        take: options.postFilter ? Math.max((options.take ?? 12) * 2, 24) : (options.take ?? 12),
      });
      const normalized = rows.map(normalizeOpportunityTruth);
      return options.postFilter
        ? normalized.filter(options.postFilter).slice(0, options.take ?? 12)
        : normalized;
    },
  });
}

export async function getFreeBeginnerHackathonsData() {
  return loadPublicWithResilience({
    cacheKey: "public:free-hackathons-first-second-year:v1",
    route: "/free-hackathons-for-first-and-second-year-students-india",
    revalidateSeconds: 1800,
    tags: ["opportunities", "hackathons"],
    fetcher: async () => {
      const now = new Date();
      const [opportunities, nativeHackathons] = await Promise.all([
        prisma.opportunity.findMany({
          where: {
            category: "hackathons",
            status: "APPROVED",
            feeType: "FREE",
            isPaid: false,
            deadline: { gte: now },
          },
          orderBy: [{ featured: "desc" }, { deadline: "asc" }],
          take: 24,
        }),
        prisma.hackathon.findMany({
          where: {
            status: { in: ["PUBLISHED", "APPROVED"] },
            isPaid: false,
            regEndDate: { gte: now },
            endDate: { gte: now },
          },
          orderBy: [{ featured: "desc" }, { regEndDate: "asc" }],
          take: 6,
          include: {
            _count: { select: { registrations: true, teams: true, submissions: true } },
          },
        }),
      ]);

      const normalizedOpps = opportunities
        .map(normalizeOpportunityTruth)
        .filter((opp) => inferFeeType(opp) === "FREE");

      return {
        opportunities: normalizedOpps,
        nativeHackathons: nativeHackathons.map(serializeDates),
      };
    },
  });
}

export async function getLearnPublicData() {
  return loadPublicWithResilience({
    cacheKey: "public:learn:v1",
    route: "/learn",
    revalidateSeconds: 1800,
    tags: ["blog", "opportunities"],
    fetcher: async () => {
      const now = new Date();
      const [articles, learningOpps] = await Promise.all([
        prisma.blogPost.findMany({
          where: { status: "PUBLISHED" },
          orderBy: { publishedAt: "desc" },
          take: 6,
          select: {
            id: true,
            title: true,
            slug: true,
            excerpt: true,
            category: true,
            readingTimeMin: true,
          },
        }),
        prisma.opportunity.findMany({
          where: {
            status: "APPROVED",
            category: { in: ["courses", "workshops"] },
            deadline: { gte: now },
          },
          orderBy: { deadline: "asc" },
          take: 12,
        }),
      ]);

      return {
        articles,
        learningOpps: learningOpps
          .filter(isCourseSpotlightReady)
          .slice(0, 6)
          .map((o) => ({
            id: o.id,
            title: o.title,
            slug: o.slug,
            organization: o.organization,
            category: o.category,
            feeType: inferFeeType(o),
          })),
      };
    },
  });
}

export const getPublicOpportunityBySlug = rscCache(async (slug: string) => {
  return loadPublicWithResilience({
    cacheKey: `public:opportunity:${slug}`,
    route: "/opportunity/[slug]",
    revalidateSeconds: 600,
    tags: ["opportunities", `opportunity:${slug}`],
    fetcher: async () => {
      const opportunity = await prisma.opportunity.findFirst({
        where: {
          OR: [{ slug }, { id: slug }],
          status: "APPROVED",
        },
        include: {
          createdBy: {
            select: { id: true, name: true, profileImage: true, college: true },
          },
        },
      });

      if (!opportunity) return null;

      const related = await prisma.opportunity.findMany({
        where: {
          category: opportunity.category,
          status: "APPROVED",
          id: { not: opportunity.id },
          deadline: { gte: new Date() },
        },
        take: 3,
        orderBy: { createdAt: "desc" },
      });

      return {
        opportunity: normalizeOpportunityTruth(opportunity),
        related: related.map(normalizeOpportunityTruth),
      };
    },
  });
});

export const getPublicBlogPostBySlug = rscCache(async (slug: string) => {
  return loadPublicWithResilience({
    cacheKey: `public:blog:${slug}`,
    route: "/blog/[slug]",
    revalidateSeconds: 600,
    tags: ["blog", `blog:${slug}`],
    fetcher: async () => {
      const post = await prisma.blogPost.findUnique({
        where: { slug },
      });
      if (!post || post.status !== "PUBLISHED") return null;

      const [relatedPosts, relatedOpportunities] = await Promise.all([
        prisma.blogPost.findMany({
          where: { category: post.category, status: "PUBLISHED", id: { not: post.id } },
          take: 3,
          orderBy: { publishedAt: "desc" },
        }),
        prisma.opportunity.findMany({
          where: { status: "APPROVED", deadline: { gte: new Date() } },
          take: 3,
          orderBy: { createdAt: "desc" },
        }),
      ]);

      return {
        post: serializeDates(post),
        relatedPosts: relatedPosts.map(serializeDates),
        relatedOpportunities: relatedOpportunities.map(normalizeOpportunityTruth),
      };
    },
  });
});

export async function getBlogIndexPublicData(category?: string, q?: string) {
  const key = `public:blog-index:${category || "all"}:${q?.trim().toLowerCase() || ""}`;
  return loadPublicWithResilience({
    cacheKey: key,
    route: "/blog",
    revalidateSeconds: 300,
    tags: ["blog"],
    fetcher: async () => {
      const where: Record<string, any> = { status: "PUBLISHED" };
      if (category && category !== "all") where.category = category.toLowerCase();
      if (q && q.trim()) {
        const term = q.trim();
        where.OR = [
          { title: { contains: term, mode: "insensitive" } },
          { excerpt: { contains: term, mode: "insensitive" } },
          { tags: { contains: term, mode: "insensitive" } },
        ];
      }
      const posts = await prisma.blogPost.findMany({
        where,
        orderBy: { publishedAt: "desc" },
      });
      return posts.map(serializeDates);
    },
  });
}

export async function getGalleryIndexPublicData() {
  return loadPublicWithResilience({
    cacheKey: "public:gallery:index",
    route: "/gallery",
    revalidateSeconds: 120,
    tags: ["gallery"],
    fetcher: async () => {
      const pageSize = 12;
      const wherePublished = { isPublished: true, isArchived: false };
      const [albums, totalCount, recentPhotos] = await Promise.all([
        prisma.galleryAlbum.findMany({
          where: wherePublished,
          orderBy: [{ isFeatured: "desc" }, { eventDate: "desc" }, { createdAt: "desc" }],
          take: pageSize,
          include: {
            _count: { select: { photos: true } },
            photos: {
              orderBy: { displayOrder: "asc" },
              take: 1,
              select: { thumbnailUrl: true },
            },
          },
        }),
        prisma.galleryAlbum.count({ where: wherePublished }),
        prisma.galleryPhoto.findMany({
          where: { album: wherePublished },
          orderBy: { createdAt: "desc" },
          take: 12,
          include: { album: { select: { title: true, slug: true } } },
        }),
      ]);

      const formattedAlbums = albums.map((a) => ({
        id: a.id,
        title: a.title,
        slug: a.slug,
        description: a.description,
        category: a.category,
        eventDate: a.eventDate ? a.eventDate.toISOString() : null,
        location: a.location,
        coverImage: a.coverImage || a.photos[0]?.thumbnailUrl || null,
        isFeatured: a.isFeatured,
        photoCount: a._count.photos,
      }));

      return {
        albums: formattedAlbums,
        recentPhotos: recentPhotos.map(serializeDates),
        totalPages: Math.max(1, Math.ceil(totalCount / pageSize)),
        totalCount,
      };
    },
  });
}

export const getPublicGalleryAlbumBySlug = rscCache(async (slug: string) => {
  return loadPublicWithResilience({
    cacheKey: `public:gallery:album:${slug}`,
    route: "/gallery/[slug]",
    revalidateSeconds: 120,
    tags: ["gallery", `gallery:${slug}`],
    fetcher: async () => {
      const album = await prisma.galleryAlbum.findFirst({
        where: {
          OR: [{ slug }, { id: slug }],
          isPublished: true,
          isArchived: false,
        },
        include: {
          hackathon: { select: { title: true, slug: true } },
          photos: { orderBy: [{ displayOrder: "asc" }, { createdAt: "asc" }] },
        },
      });
      return album ? serializeDates(album) : null;
    },
  });
});

export async function getResilientSitemapDynamicRoutes(
  baseUrl = "https://www.nimblux.in"
): Promise<ResilientPublicResult<MetadataRoute.Sitemap>> {
  return loadPublicWithResilience({
    cacheKey: `public:sitemap:dynamic:v4:${baseUrl}`,
    route: "/sitemap.xml",
    revalidateSeconds: 21600,
    maxStaleMs: 24 * 60 * 60 * 1000,
    allowBuildFallback: true,
    tags: ["sitemap", "opportunities", "hackathons", "blog", "gallery"],
    fetcher: async () => {
      const [opps, hacks] = await Promise.all([
        prisma.opportunity.findMany({
          // Only live listings: expired ones dilute crawl/index selection.
          where: { status: "APPROVED", deadline: { gte: new Date() } },
          select: { slug: true, updatedAt: true },
        }),
        prisma.hackathon.findMany({
          where: {
            status: { in: ["PUBLISHED", "APPROVED"] },
            endDate: { gte: new Date() },
          },
          select: { slug: true, updatedAt: true },
        }),
      ]);

      const [posts, albums] = await Promise.all([
        prisma.blogPost.findMany({
          where: { status: "PUBLISHED" },
          select: { slug: true, updatedAt: true },
        }),
        prisma.galleryAlbum.findMany({
          where: { isPublished: true, isArchived: false },
          select: { slug: true, updatedAt: true },
        }),
      ]);

      const entries: MetadataRoute.Sitemap = [
        ...opps.map((opp) => ({
          url: `${baseUrl}/opportunity/${encodeURIComponent(opp.slug)}`,
          lastModified: opp.updatedAt.toISOString(),
        })),
        ...hacks.map((hack) => ({
          url: `${baseUrl}/hackathon/${encodeURIComponent(hack.slug)}`,
          lastModified: hack.updatedAt.toISOString(),
        })),
        ...posts.map((post) => ({
          url: `${baseUrl}/blog/${encodeURIComponent(post.slug)}`,
          lastModified: post.updatedAt.toISOString(),
        })),
        ...albums.map((album) => ({
          url: `${baseUrl}/gallery/${encodeURIComponent(album.slug)}`,
          lastModified: album.updatedAt.toISOString(),
        })),
      ];

      return entries;
    },
  });
}

export async function getCommunityPublicData() {
  return loadPublicWithResilience({
    cacheKey: "public:community:v1",
    route: "/community",
    revalidateSeconds: 1800,
    tags: ["community", "hackathons"],
    fetcher: async () => {
      const [recentWinners, collegesRaw] = await Promise.all([
        prisma.hackathonWinner.findMany({
          orderBy: { announcedAt: "desc" },
          take: 6,
          include: {
            hackathon: { select: { title: true, slug: true } },
            team: { select: { name: true } },
            submission: { select: { title: true, tagline: true } },
          },
        }),
        prisma.user.groupBy({
          by: ["college"],
          where: { college: { not: null } },
          _count: { id: true },
          orderBy: { _count: { id: "desc" } },
          take: 8,
        }),
      ]);

      const [totalBuilders, totalCerts] = await Promise.all([
        prisma.user.count({ where: { status: "ACTIVE" } }),
        prisma.issuedCertificate.count({ where: { verificationStatus: "VALID" } }),
      ]);

      return {
        recentWinners: serializeDates(recentWinners),
        collegesRaw,
        totalBuilders,
        totalCerts,
      };
    },
  });
}
