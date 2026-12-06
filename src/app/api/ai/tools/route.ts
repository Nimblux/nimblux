import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { runIndependentAiTool, AiToolType } from "@/lib/ai/provider";
import { isFeatureEnabled } from "@/lib/feature-flags";

const VALID_TOOLS: AiToolType[] = [
  "ASSISTANT",
  "RESUME_BUILDER",
  "COVER_LETTER",
  "SKILL_GAP",
  "ROADMAP",
  "INTERVIEW_COACH",
  "PROJECT_IDEAS",
  "HACKATHON_ASSISTANT",
  "APPLICATION_ANSWER",
];

export async function POST(req: NextRequest) {
  try {
    const enabled = await isFeatureEnabled("AI_CAREER_SUITE");
    if (!enabled) {
      return NextResponse.json(
        { error: "NIMBLUX AI suite is currently paused by administrator settings." },
        { status: 503 }
      );
    }

    const sessionUser = await requireAuth();
    const user = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: {
        id: true,
        aiConsent: true,
        educationLevel: true,
        graduationYear: true,
        skills: true,
        interests: true,
        careerGoals: true,
        currentCourse: true,
      },
    });

    if (!user) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (!user.aiConsent) {
      return NextResponse.json(
        { error: "AI features are disabled per your Privacy Settings. Enable AI assistance in Dashboard > Settings to run tools." },
        { status: 403 }
      );
    }

    const body = await req.json();
    const { toolType, targetRole, prompt, opportunityId } = body;

    if (!toolType || !VALID_TOOLS.includes(toolType)) {
      return NextResponse.json({ error: "Invalid AI tool type" }, { status: 400 });
    }

    let opportunityContext = undefined;
    if (opportunityId && typeof opportunityId === "string") {
      const opp = await prisma.opportunity.findUnique({
        where: { id: opportunityId },
        select: {
          title: true,
          organization: true,
          category: true,
          skills: true,
          eligibility: true,
          description: true,
        },
      });
      if (opp) opportunityContext = opp;
    }

    const response = await runIndependentAiTool({
      userId: user.id,
      toolType,
      targetRole,
      prompt,
      profile: user,
      opportunityContext,
    });

    if (toolType === "ROADMAP" && response.result) {
      await prisma.careerRoadmap.create({
        data: {
          userId: user.id,
          targetRole: String(targetRole || "Software Engineer").slice(0, 120),
          timeframeWeeks: Number((response.result as any).timeframeWeeks || 8),
          roadmapJson: JSON.stringify(response.result),
        },
      });
    }

    if (toolType === "ASSISTANT" && prompt) {
      await prisma.aiConversation.create({
        data: {
          userId: user.id,
          title: String(prompt).slice(0, 80),
          toolType: "ASSISTANT",
          messagesJson: JSON.stringify([
            { role: "user", content: String(prompt).slice(0, 2000), at: new Date().toISOString() },
            { role: "assistant", content: (response.result as any).answer || "", at: new Date().toISOString() },
          ]),
        },
      });
    }

    return NextResponse.json({
      success: true,
      ...response,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to run AI tool";
    const status = msg === "UNAUTHORIZED" ? 401 : msg.includes("quota") ? 429 : 500;
    return NextResponse.json({ error: msg }, { status });
  }
}
