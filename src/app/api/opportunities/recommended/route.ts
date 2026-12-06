import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      // Anonymous browsing skips personalized DB scoring completely
      return NextResponse.json(
        { personalized: false, opportunities: [] },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const { searchParams } = new URL(req.url);
    const limit = Math.min(12, Math.max(1, parseInt(searchParams.get("limit") || "4", 10)));

    const now = new Date();
    const candidates = await prisma.opportunity.findMany({
      where: {
        status: "APPROVED",
        deadline: { gte: now },
      },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: 40,
    });

    const dbUser = await prisma.user.findUnique({
      where: { id: user.id },
      select: {
        skills: true,
        interests: true,
        preferredModes: true,
        educationLevel: true,
        location: true,
      },
    });

    const userSkills = (dbUser?.skills || "")
      .toLowerCase()
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const userInterests = (dbUser?.interests || "")
      .toLowerCase()
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);
    const userModes = (dbUser?.preferredModes || "")
      .toUpperCase()
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: user.id },
      select: { opportunityId: true },
    });
    const bookmarkedIds = new Set(bookmarks.map((b) => b.opportunityId));

    const scored = candidates.map((opp) => {
      let score = 0;
      const matchReasons: string[] = [];
      const oppText = `${opp.title} ${opp.skills || ""} ${opp.description}`.toLowerCase();

      if (userInterests.includes(opp.category.toLowerCase())) {
        score += 30;
        matchReasons.push(`Matches ${opp.category} interest`);
      }

      const matchedSkills = userSkills.filter((sk) => oppText.includes(sk));
      if (matchedSkills.length > 0) {
        score += Math.min(40, matchedSkills.length * 15);
        matchReasons.push(`Skill match: ${matchedSkills.slice(0, 2).join(", ")}`);
      }

      if (userModes.includes(opp.mode.toUpperCase())) {
        score += 15;
        matchReasons.push(`${opp.mode} mode`);
      }

      if (
        dbUser?.educationLevel &&
        opp.educationLevel &&
        (opp.educationLevel === "ANY" || opp.educationLevel === dbUser.educationLevel)
      ) {
        score += 10;
      }

      if (opp.featured) score += 5;

      return {
        ...opp,
        isBookmarked: bookmarkedIds.has(opp.id),
        matchScore: score,
        matchReason: matchReasons[0] || "Curated for your profile",
      };
    });

    scored.sort((a, b) => b.matchScore - a.matchScore);

    return NextResponse.json({
      personalized: true,
      opportunities: scored.slice(0, limit),
    });
  } catch {
    return NextResponse.json({ personalized: false, opportunities: [] });
  }
}
