import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { bulkRecipientRowSchema } from "@/lib/certificates/validation";
import {
  issueSingleCertificate,
  verifyIssuerEventAuthorization,
} from "@/lib/certificates/service";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json(
        { error: "Forbidden: Only administrators and organizers may bulk-issue certificates." },
        { status: 403 }
      );
    }

    const body = await req.json().catch(() => ({}));
    const {
      templateId,
      category = "Certificate of Participation",
      hackathonId,
      opportunityId,
      organizationName,
      certificateTitle,
      eventName,
      eventDate,
      signatoryName,
      signatoryDesignation,
      customMessage,
      publicVisibility = true,
      sendEmail = true,
      sourceMode = "MANUAL", // "MANUAL" | "HACKATHON_REGISTRATIONS" | "HACKATHON_WINNERS" | "HACKATHON_SUBMISSIONS" | "HACKATHON_ATTENDANCE" | "OPPORTUNITY_REGISTRATIONS"
      recipients: rawRecipients = [],
    } = body;

    if (!organizationName || !certificateTitle || !eventName) {
      return NextResponse.json(
        { error: "organizationName, certificateTitle, and eventName are required." },
        { status: 400 }
      );
    }

    const authCheck = await verifyIssuerEventAuthorization(user, hackathonId, opportunityId);
    if (!authCheck.authorized) {
      return NextResponse.json({ error: authCheck.reason || "Forbidden" }, { status: 403 });
    }

    let resolvedRecipients: Array<{
      recipientName: string;
      recipientEmail: string;
      achievement?: string | null;
      rank?: string | null;
      teamName?: string | null;
      collegeName?: string | null;
      customFields?: Record<string, string>;
    }> = [];

    if (sourceMode === "MANUAL") {
      if (!Array.isArray(rawRecipients) || rawRecipients.length === 0) {
        return NextResponse.json({ error: "Provide at least one recipient." }, { status: 400 });
      }
      resolvedRecipients = rawRecipients;
    } else if (hackathonId && sourceMode.startsWith("HACKATHON_")) {
      if (sourceMode === "HACKATHON_WINNERS") {
        const winners = await prisma.hackathonWinner.findMany({
          where: { hackathonId },
          include: {
            team: {
              include: {
                members: { include: { user: true } },
              },
            },
            submission: { include: { user: true } },
          },
        });
        for (const w of winners) {
          const members = w.team?.members?.map((m) => m.user) || [w.submission.user];
          for (const m of members) {
            resolvedRecipients.push({
              recipientName: m.name,
              recipientEmail: m.email,
              achievement: w.title,
              rank: `Rank #${w.rank}`,
              teamName: w.team?.name || null,
              collegeName: m.college || null,
            });
          }
        }
      } else if (sourceMode === "HACKATHON_SUBMISSIONS") {
        const subs = await prisma.hackathonSubmission.findMany({
          where: { hackathonId, status: { in: ["SUBMITTED", "UNDER_REVIEW", "JUDGED", "WINNER"] } },
          include: {
            user: true,
            team: { include: { members: { include: { user: true } } } },
          },
        });
        for (const s of subs) {
          const members = s.team?.members?.map((m) => m.user) || [s.user];
          for (const m of members) {
            resolvedRecipients.push({
              recipientName: m.name,
              recipientEmail: m.email,
              achievement: `project submission "${s.title}"`,
              teamName: s.team?.name || null,
              collegeName: m.college || null,
            });
          }
        }
      } else {
        const regs = await prisma.hackathonRegistration.findMany({
          where: {
            hackathonId,
            status: "APPROVED",
            ...(sourceMode === "HACKATHON_ATTENDANCE" ? { checkedIn: true } : {}),
          },
          include: { team: true },
        });
        resolvedRecipients = regs.map((r) => ({
          recipientName: r.name,
          recipientEmail: r.email,
          achievement: sourceMode === "HACKATHON_ATTENDANCE" ? "verified attendance and participation" : "active participation",
          teamName: r.team?.name || null,
          collegeName: r.college || null,
        }));
      }
    } else if (opportunityId && sourceMode === "OPPORTUNITY_REGISTRATIONS") {
      const regs = await prisma.opportunityRegistration.findMany({
        where: { opportunityId, status: { in: ["REGISTERED", "ATTENDED"] } },
      });
      resolvedRecipients = regs.map((r) => ({
        recipientName: r.name,
        recipientEmail: r.email,
        collegeName: r.college || null,
      }));
    }

    if (resolvedRecipients.length === 0) {
      return NextResponse.json(
        { error: "No eligible recipients found for the selected source." },
        { status: 400 }
      );
    }

    if (resolvedRecipients.length > 500) {
      return NextResponse.json(
        { error: "Maximum 500 recipients per bulk batch." },
        { status: 400 }
      );
    }

    const batch = await prisma.certificateBatch.create({
      data: {
        hackathonId: hackathonId || null,
        createdBy: user.id,
        templateId: templateId || null,
        totalRecipients: resolvedRecipients.length,
        processingStatus: "PROCESSING",
      },
    });

    const issued: any[] = [];
    const failures: Array<{ email: string; name: string; error: string }> = [];

    for (const row of resolvedRecipients) {
      const validRow = bulkRecipientRowSchema.safeParse(row);
      if (!validRow.success) {
        failures.push({
          email: String(row.recipientEmail || ""),
          name: String(row.recipientName || ""),
          error: validRow.error.issues[0]?.message || "Invalid recipient row",
        });
        continue;
      }

      try {
        const cert = await issueSingleCertificate({
          issuer: user,
          templateId,
          recipientName: validRow.data.recipientName,
          recipientEmail: validRow.data.recipientEmail,
          category,
          hackathonId,
          opportunityId,
          organizationName,
          certificateTitle,
          eventName,
          achievement: validRow.data.achievement,
          rank: validRow.data.rank,
          teamName: validRow.data.teamName,
          collegeName: validRow.data.collegeName,
          eventDate,
          signatoryName,
          signatoryDesignation,
          customMessage,
          customFields: validRow.data.customFields,
          publicVisibility,
          sendEmail,
          batchId: batch.id,
        });
        issued.push(cert);
      } catch (err: any) {
        failures.push({
          email: validRow.data.recipientEmail,
          name: validRow.data.recipientName,
          error: err.message || "Issuance failed",
        });
      }
    }

    const finalStatus =
      failures.length === 0
        ? "COMPLETED"
        : issued.length === 0
        ? "FAILED"
        : "PARTIAL";

    const updatedBatch = await prisma.certificateBatch.update({
      where: { id: batch.id },
      data: {
        successfulCount: issued.length,
        failedCount: failures.length,
        processingStatus: finalStatus,
        errorSummary: failures.length > 0 ? JSON.stringify(failures) : null,
        completedAt: new Date(),
      },
    });

    return NextResponse.json({
      success: issued.length > 0,
      batch: updatedBatch,
      issued,
      failures,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Bulk issuance failed" }, { status: 500 });
  }
}
