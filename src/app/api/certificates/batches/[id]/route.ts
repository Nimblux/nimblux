import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { bulkRecipientRowSchema } from "@/lib/certificates/validation";
import { issueSingleCertificate } from "@/lib/certificates/service";

export async function POST(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    const batch = await prisma.certificateBatch.findUnique({ where: { id: params.id } });
    if (!batch) {
      return NextResponse.json({ error: "Batch not found." }, { status: 404 });
    }
    if (user.role !== "ADMIN" && batch.createdBy !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const action = body.action as "process_chunk" | "cancel" | "retry_failed";

    if (action === "cancel") {
      if (batch.processingStatus !== "PROCESSING") {
        return NextResponse.json({ error: "Only active processing batches can be cancelled." }, { status: 400 });
      }
      const updated = await prisma.certificateBatch.update({
        where: { id: batch.id },
        data: {
          processingStatus: "CANCELLED",
          cancelledAt: new Date(),
          completedAt: new Date(),
        },
      });
      return NextResponse.json({ success: true, batch: updated });
    }

    if (!batch.configSnapshot) {
      return NextResponse.json({ error: "Batch configuration snapshot unavailable." }, { status: 400 });
    }

    const config = JSON.parse(batch.configSnapshot);

    if (action === "retry_failed") {
      const existingFailures: Array<{ email: string; name: string }> = batch.errorSummary
        ? JSON.parse(batch.errorSummary)
        : [];
      if (existingFailures.length === 0) {
        return NextResponse.json({ success: true, batch, issued: [], failures: [] });
      }

      const failedEmails = new Set(existingFailures.map((f) => f.email.toLowerCase()));
      const retryRows = (config.recipients || []).filter((r: any) =>
        failedEmails.has(String(r.recipientEmail || "").toLowerCase())
      );

      let retriedSuccess = 0;
      const remainingFailures: Array<{ email: string; name: string; error: string }> = [];

      for (const row of retryRows.slice(0, 20)) {
        const validRow = bulkRecipientRowSchema.safeParse(row);
        if (!validRow.success) {
          remainingFailures.push({
            email: String(row.recipientEmail || ""),
            name: String(row.recipientName || ""),
            error: validRow.error.issues[0]?.message || "Invalid row",
          });
          continue;
        }
        try {
          await issueSingleCertificate({
            issuer: user,
            templateId: config.templateId,
            recipientName: validRow.data.recipientName,
            recipientEmail: validRow.data.recipientEmail,
            category: config.category,
            hackathonId: config.hackathonId,
            opportunityId: config.opportunityId,
            organizationName: config.organizationName,
            organizationLogo: config.organizationLogo,
            certificateTitle: config.certificateTitle,
            eventName: config.eventName,
            achievement: validRow.data.achievement,
            rank: validRow.data.rank,
            teamName: validRow.data.teamName,
            collegeName: validRow.data.collegeName,
            participantRole: validRow.data.participantRole,
            eventDate: config.eventDate,
            signatoryName: config.signatoryName,
            signatoryDesignation: config.signatoryDesignation,
            signatorySignatureUrl: config.signatorySignatureUrl,
            signatures: config.signatures,
            signaturePreset: config.signaturePreset,
            customMessage: config.customMessage,
            customFields: validRow.data.customFields,
            publicVisibility: config.publicVisibility,
            sendEmail: config.sendEmail,
            attachPdf: config.attachPdf,
            batchId: batch.id,
          });
          retriedSuccess++;
        } catch (err: any) {
          remainingFailures.push({
            email: validRow.data.recipientEmail,
            name: validRow.data.recipientName,
            error: err.message || "Retry failed",
          });
        }
      }

      const updated = await prisma.certificateBatch.update({
        where: { id: batch.id },
        data: {
          successfulCount: { increment: retriedSuccess },
          failedCount: remainingFailures.length,
          processingStatus: remainingFailures.length === 0 ? "COMPLETED" : "PARTIAL",
          errorSummary: remainingFailures.length > 0 ? JSON.stringify(remainingFailures) : null,
          completedAt: new Date(),
        },
      });

      return NextResponse.json({
        success: true,
        batch: updated,
        retriedSuccess,
        failures: remainingFailures,
      });
    }

    // Default: process_chunk
    if (batch.processingStatus === "CANCELLED") {
      return NextResponse.json({ success: false, batch, hasMoreChunks: false });
    }

    const offset = Math.max(0, Number(body.offset) || 0);
    const limit = Math.min(20, Math.max(1, Number(body.limit) || 15));
    const recipients: any[] = config.recipients || [];
    const slice = recipients.slice(offset, offset + limit);

    let chunkSuccess = 0;
    const prevFailures: Array<{ email: string; name: string; error: string }> = batch.errorSummary
      ? JSON.parse(batch.errorSummary)
      : [];
    const newFailures: Array<{ email: string; name: string; error: string }> = [];

    for (const row of slice) {
      const validRow = bulkRecipientRowSchema.safeParse(row);
      if (!validRow.success) {
        newFailures.push({
          email: String(row.recipientEmail || ""),
          name: String(row.recipientName || ""),
          error: validRow.error.issues[0]?.message || "Invalid row",
        });
        continue;
      }

      try {
        await issueSingleCertificate({
          issuer: user,
          templateId: config.templateId,
          recipientName: validRow.data.recipientName,
          recipientEmail: validRow.data.recipientEmail,
          category: config.category,
          hackathonId: config.hackathonId,
          opportunityId: config.opportunityId,
          organizationName: config.organizationName,
          organizationLogo: config.organizationLogo,
          certificateTitle: config.certificateTitle,
          eventName: config.eventName,
          achievement: validRow.data.achievement,
          rank: validRow.data.rank,
          teamName: validRow.data.teamName,
          collegeName: validRow.data.collegeName,
          participantRole: validRow.data.participantRole,
          eventDate: config.eventDate,
          signatoryName: config.signatoryName,
          signatoryDesignation: config.signatoryDesignation,
          signatorySignatureUrl: config.signatorySignatureUrl,
          signatures: config.signatures,
          signaturePreset: config.signaturePreset,
          customMessage: config.customMessage,
          customFields: validRow.data.customFields,
          publicVisibility: config.publicVisibility,
          sendEmail: config.sendEmail,
          attachPdf: config.attachPdf,
          batchId: batch.id,
        });
        chunkSuccess++;
      } catch (err: any) {
        newFailures.push({
          email: validRow.data.recipientEmail,
          name: validRow.data.recipientName,
          error: err.message || "Issuance failed",
        });
      }
    }

    const nextOffset = offset + slice.length;
    const hasMoreChunks = nextOffset < recipients.length;
    const allFailures = [...prevFailures, ...newFailures];
    const totalSucceeded = batch.successfulCount + chunkSuccess;

    const finalStatus = hasMoreChunks
      ? "PROCESSING"
      : allFailures.length === 0
      ? "COMPLETED"
      : totalSucceeded === 0
      ? "FAILED"
      : "PARTIAL";

    const updated = await prisma.certificateBatch.update({
      where: { id: batch.id },
      data: {
        successfulCount: totalSucceeded,
        failedCount: allFailures.length,
        processingStatus: finalStatus,
        errorSummary: allFailures.length > 0 ? JSON.stringify(allFailures) : null,
        completedAt: hasMoreChunks ? null : new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      batch: updated,
      hasMoreChunks,
      nextOffset: hasMoreChunks ? nextOffset : null,
      failures: allFailures,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Batch operation failed" }, { status: 500 });
  }
}
