import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import {
  filterAndRankOpportunitiesForMatcher,
  MatcherConstraints,
  OpportunityMatchCandidate,
  StudentMatchProfile,
} from "@/lib/ai/matching";
import { loadPublicWithResilience } from "@/lib/db-health";

class MatcherPoolUnavailableError extends Error {
  constructor(public readonly errorCode?: string | null) {
    super("Opportunity database is temporarily busy. Retry shortly.");
    this.name = "MatcherPoolUnavailableError";
  }
}

async function evaluateMatches(
  overrideProfile: StudentMatchProfile,
  options: {
    resumeText?: string | null;
    constraints?: MatcherConstraints;
  }
) {
  const now = new Date();
  const resilient = await loadPublicWithResilience<OpportunityMatchCandidate[]>({
    cacheKey: "ai_matcher_candidates_v1",
    route: "/api/ai/match",
    revalidateSeconds: 180,
    useNextCache: true,
    fetcher: () =>
      prisma.opportunity.findMany({
        where: {
          status: "APPROVED",
          deadline: { gte: now },
        },
        orderBy: [{ featured: "desc" }, { deadline: "asc" }],
        take: 150,
        select: {
          id: true,
          title: true,
          slug: true,
          category: true,
          opportunityType: true,
          organization: true,
          mode: true,
          location: true,
          skills: true,
          preferredSkills: true,
          educationLevel: true,
          graduationYear: true,
          experienceLevel: true,
          eligibility: true,
          compensationType: true,
          feeType: true,
          stipend: true,
          salary: true,
          registrationFee: true,
          price: true,
          currency: true,
          minCompensation: true,
          maxCompensation: true,
          isPaid: true,
          isExternal: true,
          description: true,
          deadline: true,
          status: true,
          hasPrizePool: true,
        },
      }),
  });

  if (resilient.status === "unavailable" || !resilient.data) {
    throw new MatcherPoolUnavailableError(resilient.errorCode);
  }

  const result = filterAndRankOpportunitiesForMatcher({
    profile: overrideProfile,
    resumeText: options.resumeText,
    constraints: options.constraints,
    candidates: resilient.data,
    now,
  });

  return {
    ...result,
    matches: result.matches.slice(0, 24),
  };
}

export async function GET(req: NextRequest) {
  try {
    const sessionUser = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");
    const paidOnly = searchParams.get("paidOnly") === "true" || searchParams.get("comp") === "paid";
    const remoteOnly = searchParams.get("remoteOnly") === "true" || searchParams.get("mode")?.toLowerCase() === "remote";
    const rawDeadline = searchParams.get("deadline");
    const deadline: MatcherConstraints["deadline"] =
      rawDeadline === "24h" || rawDeadline === "7d" || rawDeadline === "30d" || rawDeadline === "open"
        ? rawDeadline
        : "open";

    let profile: StudentMatchProfile = {
      educationLevel: searchParams.get("educationLevel") || "UG",
      graduationYear: searchParams.get("graduationYear") || null,
      skills: searchParams.get("skills") || null,
      interests: searchParams.get("interests") || null,
      preferredModes: searchParams.get("preferredModes") || "REMOTE,HYBRID",
      preferredCategories: searchParams.get("preferredCategories") || null,
      preferredLocations: searchParams.get("preferredLocations") || null,
    };

    if (sessionUser) {
      const dbUser = await prisma.user.findUnique({
        where: { id: sessionUser.id },
        select: {
          educationLevel: true,
          graduationYear: true,
          skills: true,
          interests: true,
          preferredModes: true,
          preferredCategories: true,
          preferredLocations: true,
          location: true,
          careerGoals: true,
        },
      });
      if (dbUser) {
        profile = {
          educationLevel: searchParams.get("educationLevel") || dbUser.educationLevel || "UG",
          graduationYear: searchParams.get("graduationYear") || dbUser.graduationYear,
          skills: searchParams.get("skills") || dbUser.skills,
          interests: searchParams.get("interests") || dbUser.interests,
          preferredModes: searchParams.get("preferredModes") || dbUser.preferredModes,
          preferredCategories: searchParams.get("preferredCategories") || dbUser.preferredCategories,
          preferredLocations: searchParams.get("preferredLocations") || dbUser.preferredLocations,
          location: dbUser.location,
          careerGoals: dbUser.careerGoals,
        };
      }
    }

    const result = await evaluateMatches(profile, {
      constraints: { category, paidOnly, remoteOnly, deadline },
    });
    return NextResponse.json({
      profileUsed: profile,
      ...result,
    });
  } catch (error) {
    if (error instanceof MatcherPoolUnavailableError) {
      return NextResponse.json(
        { error: error.message, errorCode: error.errorCode || "POOL_BACKOFF" },
        { status: 503 }
      );
    }
    console.error("AI match GET error:", error);
    return NextResponse.json({ error: "Failed to run opportunity matcher" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const resumeText = typeof body.resumeText === "string" ? body.resumeText.slice(0, 20000) : null;
    const paidOnly = Boolean(body.paidOnly);
    const remoteOnly = Boolean(body.remoteOnly);
    const rawDeadline = typeof body.deadline === "string" ? body.deadline : "open";
    const deadline: MatcherConstraints["deadline"] =
      rawDeadline === "24h" || rawDeadline === "7d" || rawDeadline === "30d" || rawDeadline === "open"
        ? rawDeadline
        : "open";

    const profile: StudentMatchProfile = {
      educationLevel: body.educationLevel || "UG",
      graduationYear: body.graduationYear || null,
      skills: body.skills || null,
      interests: body.interests || null,
      preferredModes: remoteOnly ? "REMOTE" : body.preferredModes || "REMOTE,HYBRID",
      preferredCategories: body.preferredCategories || null,
      preferredLocations: body.preferredLocations || null,
      careerGoals: body.careerGoals || null,
    };

    const result = await evaluateMatches(profile, {
      resumeText,
      constraints: {
        category: typeof body.category === "string" ? body.category : "all",
        paidOnly,
        remoteOnly,
        deadline,
      },
    });

    return NextResponse.json({
      profileUsed: profile,
      ...result,
    });
  } catch (error) {
    if (error instanceof MatcherPoolUnavailableError) {
      return NextResponse.json(
        { error: error.message, errorCode: error.errorCode || "POOL_BACKOFF" },
        { status: 503 }
      );
    }
    console.error("AI match POST error:", error);
    return NextResponse.json({ error: "Failed to run opportunity matcher" }, { status: 500 });
  }
}
