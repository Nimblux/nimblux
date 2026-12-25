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
import {checkRateLimit} from "@/lib/security";
import {MAX_MATCH_RESUME_CHARS} from "@/lib/ai/limits";
import {z} from "zod";

const profileField = z.string().trim().max(2000).nullable().optional();
const MatcherRequest = z.object({
  category: z.string().trim().max(80).nullable().optional(),
  paidOnly: z.boolean().optional(),
  remoteOnly: z.boolean().optional(),
  deadline: z.enum(["open","24h","7d","30d"]).optional(),
  resumeText: z.string().max(MAX_MATCH_RESUME_CHARS).nullable().optional(),
  educationLevel: z.string().trim().max(40).nullable().optional(),
  graduationYear: z.string().trim().max(20).nullable().optional(),
  skills: profileField,
  interests: profileField,
  preferredModes: profileField,
  preferredCategories: profileField,
  preferredLocations: profileField,
  careerGoals: profileField,
});
function applyMatcherRateLimit(req: NextRequest) {
  const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() || req.headers.get("x-real-ip") || "anonymous";
  return checkRateLimit(`ai-matcher:${ip}`, 20, 60*1000).allowed;
}
const matcherRateError = () => NextResponse.json({error:"Too many matching requests. Wait a minute and retry.",code:"RATE_LIMITED"},{status:429});
const boundedParam = (params: URLSearchParams, key: string, max = 2000) => params.get(key)?.slice(0,max) || null;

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
    if (!applyMatcherRateLimit(req)) return matcherRateError();
    const sessionUser = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const category = boundedParam(searchParams,"category",80);
    const paidOnly = searchParams.get("paidOnly") === "true" || searchParams.get("comp") === "paid";
    const remoteOnly = searchParams.get("remoteOnly") === "true" || searchParams.get("mode")?.toLowerCase() === "remote";
    const rawDeadline = searchParams.get("deadline");
    const deadline: MatcherConstraints["deadline"] =
      rawDeadline === "24h" || rawDeadline === "7d" || rawDeadline === "30d" || rawDeadline === "open"
        ? rawDeadline
        : "open";

    let profile: StudentMatchProfile = {
      educationLevel: boundedParam(searchParams,"educationLevel",40) || "UG",
      graduationYear: boundedParam(searchParams,"graduationYear",20) || null,
      skills: boundedParam(searchParams,"skills",2000) || null,
      interests: boundedParam(searchParams,"interests",2000) || null,
      preferredModes: boundedParam(searchParams,"preferredModes",2000) || "REMOTE,HYBRID",
      preferredCategories: boundedParam(searchParams,"preferredCategories",2000) || null,
      preferredLocations: boundedParam(searchParams,"preferredLocations",2000) || null,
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
          educationLevel: boundedParam(searchParams,"educationLevel",40) || dbUser.educationLevel || "UG",
          graduationYear: boundedParam(searchParams,"graduationYear",20) || dbUser.graduationYear,
          skills: boundedParam(searchParams,"skills",2000) || dbUser.skills,
          interests: boundedParam(searchParams,"interests",2000) || dbUser.interests,
          preferredModes: boundedParam(searchParams,"preferredModes",2000) || dbUser.preferredModes,
          preferredCategories: boundedParam(searchParams,"preferredCategories",2000) || dbUser.preferredCategories,
          preferredLocations: boundedParam(searchParams,"preferredLocations",2000) || dbUser.preferredLocations,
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
    console.error("AI match GET error:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ error: "Failed to run opportunity matcher" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    if (!applyMatcherRateLimit(req)) return matcherRateError();
    const parsed = MatcherRequest.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({error:"Invalid matcher input. Check field types and keep the résumé text under 20,000 characters.",code:"INVALID_REQUEST"},{status:400});
    const body = parsed.data;
    const resumeText = body.resumeText || null;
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
    console.error("AI match POST error:", error instanceof Error ? error.name : "UnknownError");
    return NextResponse.json({ error: "Failed to run opportunity matcher" }, { status: 500 });
  }
}
