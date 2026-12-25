import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  extractTextFromUpload,
  analyzeResumeDetailed,
  MAX_RESUME_FILE_BYTES,
  ResumeExtractionError,
} from "@/lib/ai/resume";
import { checkDailyAiQuota } from "@/lib/ai/provider";

export async function GET() {
  try {
    const user = await requireAuth();
    const resumes = await prisma.studentResume.findMany({
      where: { userId: user.id },
      orderBy: [{ isPrimary: "desc" }, { createdAt: "desc" }],
      select: { id: true, title: true, fileName: true, isPrimary: true, createdAt: true, visibility: true },
    });
    return NextResponse.json({ resumes });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to load resumes";
    return NextResponse.json({ error: msg === "UNAUTHORIZED" ? "Sign in to access your private résumé vault." : "Could not access your private résumé vault. Try again." }, { status: msg === "UNAUTHORIZED" ? 401 : 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const sessionUser = await requireAuth();
    const dbUser = await prisma.user.findUnique({
      where: { id: sessionUser.id },
      select: { id: true, resumeStorageConsent: true, aiConsent: true },
    });

    if (!dbUser) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }
    if (!dbUser.resumeStorageConsent) {
      return NextResponse.json(
        { error: "Resume vault storage is disabled in Settings & Privacy. Enable it to store and analyze resumes." },
        { status: 403 }
      );
    }

    const quota = await checkDailyAiQuota(sessionUser.id);
    if (!quota.allowed) {
      return NextResponse.json(
        { error: `Daily AI quota (${quota.limit}) reached. Try again tomorrow.` },
        { status: 429 }
      );
    }

    const contentType = req.headers.get("content-type") || "";
    let title = "Primary Resume";
    let fileName = "pasted-resume.txt";
    let mimeType = "text/plain";
    let fileSize = 0;
    let parsedText = "";
    let targetRole = "Software Engineer";
    let jobDescription = "";
    let inputMode: "file" | "pasted_text" = "pasted_text";
    let visibility: "PRIVATE" | "APPLICATIONS_ONLY" = "PRIVATE";

    if (contentType.includes("multipart/form-data")) {
      const form = await req.formData();
      const file = form.get("file");
      const rawTextInput = String(form.get("text") || "").trim();
      title = String(form.get("title") || "Uploaded Resume").trim().slice(0, 120) || "Uploaded Resume";
      targetRole = String(form.get("targetRole") || "Software Engineer").trim().slice(0, 120);
      jobDescription = String(form.get("jobDescription") || "").trim().slice(0, 6000);
      const vis = String(form.get("visibility") || "PRIVATE");
      visibility = vis === "APPLICATIONS_ONLY" ? "APPLICATIONS_ONLY" : "PRIVATE";

      if (file && typeof file !== "string" && file.size > 0) {
        if (file.size > MAX_RESUME_FILE_BYTES) {
          return NextResponse.json(
            { error: "Resume file exceeds 4 MB limit.", code: "FILE_TOO_LARGE" },
            { status: 400 }
          );
        }
        const arrayBuf = await file.arrayBuffer();
        fileName = file.name || "resume.pdf";
        mimeType = file.type || "application/octet-stream";
        fileSize = arrayBuf.byteLength;
        inputMode = "file";
        parsedText = await extractTextFromUpload(Buffer.from(arrayBuf), fileName, mimeType);
      } else if (rawTextInput) {
        parsedText = rawTextInput;
        fileSize = Buffer.byteLength(parsedText, "utf8");
      }
    } else {
      const raw = await req.json().catch(() => null);
      if (!raw || typeof raw !== "object" || Array.isArray(raw) || typeof raw.text !== "string") {
        return NextResponse.json({error:"Provide résumé text in a valid JSON object.",code:"INVALID_REQUEST"},{status:400});
      }
      const body = raw;
      title = String(body.title || "My Resume").trim().slice(0, 120) || "My Resume";
      targetRole = String(body.targetRole || "Software Engineer").trim().slice(0, 120);
      jobDescription = String(body.jobDescription || "").trim().slice(0, 6000);
      visibility = body.visibility === "APPLICATIONS_ONLY" ? "APPLICATIONS_ONLY" : "PRIVATE";
      parsedText = String(body.text || "").trim();
      fileSize = Buffer.byteLength(parsedText, "utf8");
    }

    const startedAt = Date.now();
    const report = analyzeResumeDetailed({
      rawText: parsedText,
      inputMode,
      fileName: inputMode === "file" ? fileName : null,
      targetRole,
      jobDescription,
    });

    const created = await prisma.$transaction(async (tx) => {
      await tx.studentResume.updateMany({
        where: { userId: sessionUser.id },
        data: { isPrimary: false },
      });

      const resume = await tx.studentResume.create({
        data: {
          userId: sessionUser.id,
          title,
          fileName,
          mimeType,
          fileSize,
          parsedText: parsedText.slice(0, 30000),
          extractedJson: JSON.stringify({
            detectedSkills: report.detectedSkills,
            wordCount: report.wordCount,
          }),
          visibility,
          isPrimary: true,
        },
      });

      const analysis = await tx.resumeAnalysis.create({
        data: {
          resumeId: resume.id,
          userId: sessionUser.id,
          targetRole,
          overallScore: report.overallScore,
          sectionScoresJson: JSON.stringify(report.sectionScores),
          missingKeywordsJson: JSON.stringify(report.missingKeywords),
          improvementsJson: JSON.stringify(report.improvements),
          atsChecklistJson: JSON.stringify(report.atsChecklist),
          provider: "LOCAL_DETERMINISTIC",
        },
      });

      await tx.aiUsageLog.create({
        data: {
          userId: sessionUser.id,
          toolType: "RESUME_ANALYZER",
          provider: "LOCAL_DETERMINISTIC",
          status: "SUCCESS",
          latencyMs: Date.now() - startedAt,
        },
      });

      return { resume, analysis };
    });

    return NextResponse.json({
      success: true,
      resume: created.resume,
      analysis: created.analysis,
      report,
    });
  } catch (error: unknown) {
    if (error instanceof ResumeExtractionError) {
      return NextResponse.json(
        { error: error.message, code: error.code },
        { status: error.statusCode }
      );
    }
    const msg = error instanceof Error ? error.message : "Failed to analyze resume";
    return NextResponse.json({ error: msg === "UNAUTHORIZED" ? "Sign in to access your private résumé vault." : "Could not access your private résumé vault. Try again." }, { status: msg === "UNAUTHORIZED" ? 401 : 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(req.url);
    const id = searchParams.get("id");
    if (!id) {
      return NextResponse.json({ error: "Resume ID required" }, { status: 400 });
    }

    const existing = await prisma.studentResume.findFirst({
      where: { id, userId: user.id },
    });
    if (!existing) {
      return NextResponse.json({ error: "Resume not found" }, { status: 404 });
    }

    await prisma.studentResume.delete({ where: { id: existing.id } });
    return NextResponse.json({ success: true });
  } catch (error: unknown) {
    const msg = error instanceof Error ? error.message : "Failed to delete resume";
    return NextResponse.json({ error: msg === "UNAUTHORIZED" ? "Sign in to access your private résumé vault." : "Could not access your private résumé vault. Try again." }, { status: msg === "UNAUTHORIZED" ? 401 : 500 });
  }
}
