import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { loadPublicWithResilience } from "@/lib/db-health";

export async function GET(req: NextRequest) {
  const { searchParams } = new URL(req.url);
  const q = (searchParams.get("q") || "").trim();
  const normalizedQ = q.toLowerCase();

  const res = await loadPublicWithResilience({
    cacheKey: `api:search:${normalizedQ || "popular"}`,
    route: "/api/search",
    revalidateSeconds: 300,
    tags: ["opportunities", "hackathons"],
    fetcher: async () => {
      const now = new Date();

      if (!q) {
        const [popularOpps, upcomingHackathons, categoryCounts] = await Promise.all([
          prisma.opportunity.findMany({
            where: { status: "APPROVED", deadline: { gte: now } },
            orderBy: [{ featured: "desc" }, { viewsCount: "desc" }],
            take: 5,
            select: {
              id: true,
              title: true,
              slug: true,
              organization: true,
              category: true,
              compensationType: true,
              feeType: true,
              deadline: true,
            },
          }),
          prisma.hackathon.findMany({
            where: { status: { in: ["PUBLISHED", "APPROVED"] } },
            orderBy: [{ featured: "desc" }, { regEndDate: "asc" }],
            take: 3,
            select: {
              id: true,
              title: true,
              slug: true,
              organizerName: true,
              regEndDate: true,
              mode: true,
            },
          }),
          prisma.opportunity.groupBy({
            by: ["category"],
            where: { status: "APPROVED" },
            _count: { id: true },
            orderBy: { _count: { id: "desc" } },
            take: 6,
          }),
        ]);

        return {
          opportunities: popularOpps,
          hackathons: upcomingHackathons,
          events: [],
          popularCategories: categoryCounts.map((c) => ({
            category: c.category,
            count: c._count.id,
          })),
        };
      }

      const terms = q
        .split(/\s+/)
        .map((t) => t.trim())
        .filter((t) => t.length >= 2)
        .slice(0, 5);

      const oppWhere =
        terms.length > 0
          ? {
              status: "APPROVED",
              AND: terms.map((term) => ({
                OR: [
                  { title: { contains: term, mode: "insensitive" as const } },
                  { organization: { contains: term, mode: "insensitive" as const } },
                  { category: { contains: term, mode: "insensitive" as const } },
                  { skills: { contains: term, mode: "insensitive" as const } },
                  { location: { contains: term, mode: "insensitive" as const } },
                ],
              })),
            }
          : { status: "APPROVED" };

      const [opportunities, hackathons, events] = await Promise.all([
        prisma.opportunity.findMany({
          where: oppWhere,
          orderBy: [{ featured: "desc" }, { deadline: "asc" }],
          take: 16,
          select: {
            id: true,
            title: true,
            slug: true,
            organization: true,
            category: true,
            compensationType: true,
            feeType: true,
            deadline: true,
          },
        }),
        prisma.hackathon.findMany({
          where: {
            status: { in: ["PUBLISHED", "APPROVED", "COMPLETED"] },
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { organizerName: { contains: q, mode: "insensitive" } },
              { shortDescription: { contains: q, mode: "insensitive" } },
            ],
          },
          orderBy: [{ featured: "desc" }, { regEndDate: "asc" }],
          take: 4,
          select: {
            id: true,
            title: true,
            slug: true,
            organizerName: true,
            regEndDate: true,
            mode: true,
          },
        }),
        prisma.event.findMany({
          where: {
            OR: [
              { title: { contains: q, mode: "insensitive" } },
              { organizer: { contains: q, mode: "insensitive" } },
              { location: { contains: q, mode: "insensitive" } },
            ],
          },
          orderBy: { eventDate: "asc" },
          take: 4,
          select: {
            id: true,
            title: true,
            slug: true,
            organizer: true,
            eventDate: true,
            mode: true,
          },
        }),
      ]);

      const cleanOrg = (org: string) =>
        org.replace(/^(.+?)\s+Logo\s+\1$/i, "$1").trim();

      const seenOpps = new Set<string>();
      const uniqueOpportunities = opportunities
        .map((o) => ({ ...o, organization: cleanOrg(o.organization) }))
        .filter((o) => {
          const key = `${o.title.trim().toLowerCase()}::${o.category.trim().toLowerCase()}`;
          if (seenOpps.has(key)) return false;
          seenOpps.add(key);
          return true;
        })
        .slice(0, 8);

      const oppTitleSet = new Set(uniqueOpportunities.map((o) => o.title.trim().toLowerCase()));
      const dedupedHackathons = hackathons.filter((h) => !oppTitleSet.has(h.title.trim().toLowerCase()));

      return {
        opportunities: uniqueOpportunities,
        hackathons: dedupedHackathons,
        events,
        popularCategories: [],
      };
    },
  });

  if (res.status === "unavailable" || !res.data) {
    return NextResponse.json(
      {
        status: "unavailable",
        error: "Search is temporarily unavailable due to high database load. Please retry shortly.",
        opportunities: [],
        hackathons: [],
        events: [],
        popularCategories: [],
      },
      {
        status: 503,
        headers: { "Cache-Control": "no-store", "Retry-After": "30" },
      }
    );
  }

  return NextResponse.json(
    {
      ...res.data,
      status: res.status,
      fetchedAt: res.fetchedAt,
    },
    {
      headers: {
        "Cache-Control": "public, s-maxage=300, stale-while-revalidate=900",
      },
    }
  );
}
