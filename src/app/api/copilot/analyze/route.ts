import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function POST(req: NextRequest) {
  try {
    const sessionUser = await requireAuth();
    const { opportunityId, goal = "" } = await req.json().catch(() => ({}));

    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        name: true,
        skills: true,
        interests: true,
        degree: true,
        educationLevel: true,
        graduationYear: true,
        preferredModes: true,
      },
    });

    const userSkills = (user?.skills || "")
      .toLowerCase()
      .split(",")
      .map((s) => s.trim())
      .filter(Boolean);

    if (opportunityId) {
      const opp = await prisma.opportunity.findUnique({
        where: { id: opportunityId },
      });
      if (!opp || opp.status !== "APPROVED") {
        return NextResponse.json({ error: "Opportunity not found." }, { status: 404 });
      }

      const requiredSkills = (opp.skills || "")
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
      const matchedSkills = requiredSkills.filter((sk) =>
        userSkills.some((u) => sk.toLowerCase().includes(u) || u.includes(sk.toLowerCase()))
      );
      const missingSkills = requiredSkills.filter((sk) => !matchedSkills.includes(sk));

      const matchRatio =
        requiredSkills.length > 0
          ? Math.round((matchedSkills.length / requiredSkills.length) * 100)
          : 75;

      const guidance = [
        `Eligibility Summary: ${opp.eligibility || "Open to eligible students matching the stated level (" + (opp.experienceLevel || "ALL") + ")."}`,
        matchedSkills.length > 0
          ? `Your matching skills: ${matchedSkills.join(", ")}. Highlight these at the top of your resume.`
          : "Add relevant skills to your NIMBLUX profile to boost matching accuracy.",
        missingSkills.length > 0
          ? `Skills to prepare before applying: ${missingSkills.slice(0, 4).join(", ")}.`
          : "You cover the listed technical skill tags for this role.",
        `Deadline: ${new Date(opp.deadline).toLocaleDateString()} — submit early and verify your GitHub/LinkedIn links.`,
      ];

      return NextResponse.json({
        mode: "OPPORTUNITY_ANALYSIS",
        matchScore: matchRatio,
        matchedSkills,
        missingSkills,
        guidance,
      });
    }

    // General Opportunity Radar + Career Prep Plan
    const now = new Date();
    const candidates = await prisma.opportunity.findMany({
      where: {
        status: "APPROVED",
        deadline: { gte: now },
        ...(goal.trim()
          ? {
              OR: [
                { title: { contains: goal.trim(), mode: "insensitive" } },
                { skills: { contains: goal.trim(), mode: "insensitive" } },
                { category: { contains: goal.trim(), mode: "insensitive" } },
              ],
            }
          : {}),
      },
      orderBy: [{ featured: "desc" }, { createdAt: "desc" }],
      take: 6,
      select: {
        id: true,
        title: true,
        slug: true,
        organization: true,
        category: true,
        deadline: true,
        mode: true,
      },
    });

    const checklist = [
      userSkills.length >= 3
        ? `Profile strengths detected: ${userSkills.slice(0, 5).join(", ")}.`
        : "Add at least 4–6 technical skills in Profile & Resume to unlock higher-precision matches.",
      "Review closing-soon roles in NIMBLUX Daily and set 48-hour deadline reminders.",
      "Attach a tailored PDF resume and ensure your GitHub/portfolio URLs are public and active.",
    ];

    return NextResponse.json({
      mode: "CAREER_COPILOT",
      recommendations: candidates,
      checklist,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Copilot analysis failed" }, { status: 500 });
  }
}
