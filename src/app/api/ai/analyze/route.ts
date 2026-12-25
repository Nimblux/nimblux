import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import {
  analyzeResumeDetailed,
  extractTextFromUpload,
  MAX_RESUME_FILE_BYTES,
  ResumeExtractionError,
} from "@/lib/ai/resume";
import {
  executeStructuredAiCall,
  getAiProviderStatus,
} from "@/lib/ai/provider-adapter";
import { isFeatureEnabled } from "@/lib/feature-flags";
import { checkRateLimit } from "@/lib/security";

const AiSummarySchema = z.object({
  conciseSummary: z.string().min(10).max(500),
});

export async function POST(req: NextRequest) {
  try {
    const ip =
      req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
      req.headers.get("x-real-ip") ||
      "anonymous";
    const limit = checkRateLimit(`ai-analyze:${ip}`, 25, 60 * 1000);
    if (!limit.allowed) {
      return NextResponse.json(
        { error: "Too many analysis requests. Please wait a minute and retry.", code: "RATE_LIMITED" },
        { status: 429 }
      );
    }

    const contentType = req.headers.get("content-type") || "";
    let rawText = "";
    let inputMode: "file" | "pasted_text" = "pasted_text";
    let fileName: string | null = null;
    let targetRole = "Software Engineer";
    let jobDescription = "";
    let allowExternalNarrative = false;

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      allowExternalNarrative = form.get("allowExternalNarrative") === "true";
      const pasted = String(form.get("text") || "").trim();
      targetRole = String(form.get("targetRole") || "Software Engineer").trim().slice(0, 120) || "Software Engineer";
      jobDescription = String(form.get("jobDescription") || "").trim().slice(0, 6000);

      if (file && typeof file !== "string" && file.size > 0) {
        if (file.size > MAX_RESUME_FILE_BYTES) {
          return NextResponse.json(
            { error: "File exceeds the 4 MB size limit.", code: "FILE_TOO_LARGE" },
            { status: 400 }
          );
        }
        const buf = Buffer.from(await file.arrayBuffer());
        fileName = file.name || "resume.pdf";
        inputMode = "file";
        rawText = await extractTextFromUpload(buf, fileName, file.type || undefined);
      } else {
        rawText = pasted;
        inputMode = "pasted_text";
      }
    } else {
      let body: Record<string, unknown>;
      try {
        const parsed = await req.json();
        if (!parsed || typeof parsed !== "object" || Array.isArray(parsed)) throw new Error("Expected an object");
        body = parsed as Record<string, unknown>;
      } catch {
        return NextResponse.json(
          { error: "Invalid JSON payload.", code: "INVALID_REQUEST" },
          { status: 400 }
        );
      }
      allowExternalNarrative = body.allowExternalNarrative === true;
      rawText = typeof body.text === "string" ? body.text.trim() : "";
      targetRole =
        typeof body.targetRole === "string" && body.targetRole.trim()
          ? body.targetRole.trim().slice(0, 120)
          : "Software Engineer";
      jobDescription =
        typeof body.jobDescription === "string" ? body.jobDescription.trim().slice(0, 6000) : "";
    }

    const report = analyzeResumeDetailed({
      rawText,
      inputMode,
      fileName,
      targetRole,
      jobDescription,
    });

    const externalEnabled = allowExternalNarrative && await isFeatureEnabled("AI_EXTERNAL_LLM").catch(() => false);
    const providerStatus = getAiProviderStatus(externalEnabled);
    let analysisProvider: string = "LOCAL_DETERMINISTIC";
    let usedSyntheticFixture = false;
    let aiNarrativeNote: string | null = null;
    let externalEnhancementWarning: string | null = null;

    // Only invoke external LLM when explicitly enabled & keyed; PII is stripped in provider-adapter.
    if (providerStatus.configured) {
      try {
        const aiRes = await executeStructuredAiCall({
          systemInstruction:
            "Summarize this sanitized resume evaluation in 2 factual sentences without inventing skills, metrics, or guarantees. Return JSON {\"conciseSummary\": string}.",
          userPayload: JSON.stringify({
            detectedSkills: report.detectedSkills,
            overallScore: report.overallScore,
            prioritizedSections: report.prioritizedEdits.map((e) => e.section),
            hasRoleAlignment: Boolean(report.roleAlignment),
          }),
          schema: AiSummarySchema,
          externalFlagActive: externalEnabled,
          syntheticFallback: () => ({
            conciseSummary: `Detected ${report.detectedSkills.length} technical skills across ${report.wordCount} words with ${report.prioritizedEdits.length} priority edit suggestions.`,
          }),
        });
        analysisProvider = aiRes.provider;
        usedSyntheticFixture = aiRes.usedSyntheticFixture;
        aiNarrativeNote = aiRes.data.conciseSummary;
      } catch {
        externalEnhancementWarning =
          "Live AI narrative summary timed out or failed; deterministic ATS-readiness analysis completed locally.";
      }
    }

    return NextResponse.json({
      success: true,
      provider: analysisProvider,
      usedSyntheticFixture,
      aiNarrativeNote,
      externalEnhancementWarning,
      report,
    });
  } catch (err) {
    if (err instanceof ResumeExtractionError) {
      return NextResponse.json(
        { error: err.message, code: err.code },
        { status: err.statusCode }
      );
    }
    console.error("AI analyze error:", err instanceof Error ? err.name : "UnknownError");
    return NextResponse.json(
      { error: "Unable to analyze resume input right now.", code: "ANALYZE_FAILED" },
      { status: 500 }
    );
  }
}
