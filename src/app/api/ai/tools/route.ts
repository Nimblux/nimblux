import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { runIndependentAiTool } from "@/lib/ai/provider";
import { z } from "zod";
import {checkRateLimit} from "@/lib/security";
import {MAX_AI_PROMPT_CHARS, MAX_AI_ROLE_CHARS} from "@/lib/ai/limits";
import { isFeatureEnabled } from "@/lib/feature-flags";

const VALID_TOOLS = [
  "ASSISTANT",
  "RESUME_BUILDER",
  "COVER_LETTER",
  "SKILL_GAP",
  "ROADMAP",
  "INTERVIEW_COACH",
  "PROJECT_IDEAS",
  "HACKATHON_ASSISTANT",
  "APPLICATION_ANSWER",
] as const;
const ToolRequest = z.object({
  toolType: z.enum(VALID_TOOLS),
  targetRole: z.string().trim().max(MAX_AI_ROLE_CHARS).optional(),
  prompt: z.string().trim().max(MAX_AI_PROMPT_CHARS).optional(),
  opportunityId: z.string().trim().max(120).optional(),
  allowExternal: z.boolean().optional(),
});
export async function POST(req: NextRequest) {
  try {
    const parsed = ToolRequest.safeParse(await req.json().catch(() => null));
    if (!parsed.success) return NextResponse.json({error:"Invalid request. Use a supported career tool and keep your input within the displayed limits.",code:"INVALID_REQUEST"},{status:400});
    const {toolType, targetRole, prompt, opportunityId, allowExternal} = parsed.data;
    if (toolType === "ASSISTANT" && !prompt) return NextResponse.json({error:"Enter a career question.",code:"EMPTY_INPUT"},{status:400});
    const sessionUser = await requireAuth();
    const limit = checkRateLimit(`ai-tools:${sessionUser.id}`, 10, 60 * 1000);
    if (!limit.allowed) return NextResponse.json({error:"Too many career-tool requests. Wait a minute and retry."},{status:429});
    const enabled = await isFeatureEnabled("AI_CAREER_SUITE");
    if (!enabled) {
      return NextResponse.json(
        { error: "NIMBLUX AI suite is currently paused by administrator settings." },
        { status: 503 }
      );
    }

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

    let opportunityContext = undefined;
    if (opportunityId && typeof opportunityId === "string") {
      const opp = await prisma.opportunity.findFirst({
        where: { id: opportunityId, status: "APPROVED" },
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
      allowExternal: toolType === "ASSISTANT" && allowExternal === true,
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

    // Career Q&A is session-only in the browser. Preserve existing stored chats,
    // but do not create any new raw prompt/answer history or duplicate DB writes.

    return NextResponse.json({
      success: true,
      ...response,
    });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to run AI tool";
    const status = msg === "UNAUTHORIZED" ? 401 : msg.includes("quota") ? 429 : 500;
    return NextResponse.json({ error: status === 401 ? "Sign in to use personalized career tools." : status === 429 ? "Daily AI quota reached. Try again tomorrow." : "Could not run this career tool. Try again." }, { status });
  }
}
