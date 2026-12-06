import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { rankOpportunitiesForStudent, StudentMatchProfile } from "@/lib/ai/matching";

async function evaluateMatches(overrideProfile: StudentMatchProfile, category?: string | null) {
  const now = new Date();
  const where: any = {
    status: "APPROVED",
    deadline: { gte: now },
  };
  if (category && category !== "all") {
    where.category = category.toLowerCase();
  }

  const candidates = await prisma.opportunity.findMany({
    where,
    orderBy: [{ featured: "desc" }, { deadline: "asc" }],
    take: 80,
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
      deadline: true,
      status: true,
      hasPrizePool: true,
    },
  });

  const ranked = rankOpportunitiesForStudent(overrideProfile, candidates, now);
  return {
    eligibleCount: ranked.filter((r) => r.match.eligible).length,
    ineligibleCount: ranked.filter((r) => !r.match.eligible).length,
    matches: ranked.slice(0, 24),
  };
}

export async function GET(req: NextRequest) {
  try {
    const sessionUser = await getCurrentUser();
    const { searchParams } = new URL(req.url);
    const category = searchParams.get("category");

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

    const result = await evaluateMatches(profile, category);
    return NextResponse.json({
      profileUsed: profile,
      ...result,
    });
  } catch (error) {
    console.error("AI match GET error:", error);
    return NextResponse.json({ error: "Failed to run opportunity matcher" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const profile: StudentMatchProfile = {
      educationLevel: body.educationLevel || "UG",
      graduationYear: body.graduationYear || null,
      skills: body.skills || null,
      interests: body.interests || null,
      preferredModes: body.preferredModes || "REMOTE,HYBRID",
      preferredCategories: body.preferredCategories || null,
      preferredLocations: body.preferredLocations || null,
      careerGoals: body.careerGoals || null,
    };
    const result = await evaluateMatches(profile, body.category);
    return NextResponse.json({
      profileUsed: profile,
      ...result,
    });
  } catch (error) {
    console.error("AI match POST error:", error);
    return NextResponse.json({ error: "Failed to run opportunity matcher" }, { status: 500 });
  }
}
