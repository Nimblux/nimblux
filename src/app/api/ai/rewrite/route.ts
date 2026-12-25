import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { checkRateLimit } from "@/lib/security";
import {MAX_AI_ROLE_CHARS, MAX_AI_REWRITE_CHARS} from "@/lib/ai/limits";

const RewriteRequestSchema = z.object({
  sectionType: z.enum(["summary", "project_bullet", "experience_bullet", "achievement"]),
  text: z.string().trim().min(15, "Provide at least 15 characters to polish.").max(MAX_AI_REWRITE_CHARS),
  targetRole: z.string().trim().max(MAX_AI_ROLE_CHARS).optional(),
});

function extractNumericTokens(str: string): string[] {
  return Array.from(new Set((str.match(/\d+(?:[,.]\d+)*(?:\s?%)?/g) || []).map((t) => t.replace(/\s/g, ""))));
}

function deterministicLocalPolish(text: string): string {
  const lines = text
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const polished = lines.map((line) => {
    const clean = line.replace(/^[-•*]\s*/, "").trim();
    const withStrongLead = clean
      .replace(/^(i\s+)?worked on\s+/i, "Contributed to ")
      .replace(/^(i\s+)?helped (with|in|to)\s+/i, "Contributed to ")
      .replace(/^(was\s+)?responsible for\s+/i, "Responsible for ")
      .replace(/^(i\s+)?made\s+/i, "Built ")
      .replace(/\s+/g, " ")
      .trim();
    const capitalized = withStrongLead.charAt(0).toUpperCase() + withStrongLead.slice(1);
    return /[.!?]$/.test(capitalized) ? capitalized : `${capitalized}.`;
  });

  return polished.join("\n");
}

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "anonymous";
    const limit = checkRateLimit(`ai-rewrite:${ip}`, 20, 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many rewrite requests. Please wait a minute and retry.", code: "RATE_LIMITED" },
        { status: 429 }
      );
    }

    let rawBody: unknown;
    try {
      rawBody = await req.json();
    } catch {
      return NextResponse.json({ error: "Invalid JSON payload.", code: "INVALID_REQUEST" }, { status: 400 });
    }

    const parsed = RewriteRequestSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        {
          error: parsed.error.issues[0]?.message || "Invalid rewrite request.",
          code: "INVALID_REQUEST",
        },
        { status: 400 }
      );
    }

    const { sectionType, text, targetRole } = parsed.data;
    const suiteEnabled = await isFeatureEnabled("AI_CAREER_SUITE").catch(() => true);
    if (!suiteEnabled) {
      return NextResponse.json(
        { error: "NIMBLUX AI suite is currently paused by administrator settings.", code: "SUITE_PAUSED" },
        { status: 503 }
      );
    }

    // Résumé snippets can contain private names, addresses and employment details.
    // Keep this tool local even if the administrator enabled a live provider.
    const result = {
      data: {proposedText: deterministicLocalPolish(text)},
      provider: "LOCAL_DETERMINISTIC",
      usedSyntheticFixture: false,
    };

    const originalNumbers = extractNumericTokens(text);
    const proposedNumbers = extractNumericTokens(result.data.proposedText);
    const droppedNumbers = originalNumbers.filter((n) => !proposedNumbers.includes(n));
    const inventedNumbers = proposedNumbers.filter((n) => !originalNumbers.includes(n));

    if ((inventedNumbers.length > 0 || droppedNumbers.length > 0) && !result.usedSyntheticFixture) {
      return NextResponse.json(
        {
          error: "Draft suggestion changed or omitted supplied metrics and was withheld to protect résumé accuracy. Edit wording manually.",
          code: "UNVERIFIED_METRICS_BLOCKED",
        },
        { status: 422 }
      );
    }

    return NextResponse.json({
      success: true,
      sectionType,
      originalText: text,
      proposedText: result.data.proposedText,
      provider: result.provider,
      usedSyntheticFixture: result.usedSyntheticFixture,
      preservedFactsCheck: {
        originalNumbers,
        droppedNumbers,
        inventedNumbers,
        safeToReview: droppedNumbers.length === 0 && inventedNumbers.length === 0,
      },
    });
  } catch (err) {
    console.error("AI rewrite error:", err instanceof Error ? err.name : "UnknownError");
    return NextResponse.json(
      { error: "Unable to generate wording suggestion right now.", code: "REWRITE_FAILED" },
      { status: 500 }
    );
  }
}
