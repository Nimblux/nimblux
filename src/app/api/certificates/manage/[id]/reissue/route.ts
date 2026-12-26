import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { issueSingleCertificate } from "@/lib/certificates/service";

export async function POST(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await requireAuth();
    const existing = await prisma.issuedCertificate.findUnique({ where: { id: params.id } });
    if (!existing) {
      return NextResponse.json({ error: "Certificate not found." }, { status: 404 });
    }

    if (user.role !== "ADMIN" && existing.issuedBy !== user.id) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const reason = (body.reason as string)?.trim() || "Correction / versioned reissue";

    let existingCustomFields: Record<string, string> = {};
    if (existing.customFields) {
      try {
        existingCustomFields = JSON.parse(existing.customFields);
      } catch {}
    }

    let preservedSignatures: any = undefined;
    if (existing.signaturesSnapshot) {
      try {
        preservedSignatures = JSON.parse(existing.signaturesSnapshot);
      } catch {}
    }

    // 1. Issue replacement certificate referencing previousCertificateId
    const replacement = await issueSingleCertificate({
      issuer: user,
      templateId: body.templateId !== undefined ? body.templateId : existing.templateId,
      recipientName: body.recipientName?.trim() || existing.recipientName,
      recipientEmail: body.recipientEmail?.trim() || existing.recipientEmail,
      category: body.category || existing.category,
      hackathonId: existing.hackathonId,
      opportunityId: existing.opportunityId,
      organizationName: body.organizationName?.trim() || existing.organizationName,
      organizationLogo: existing.organizationLogoSnapshot || existingCustomFields.organization_logo || null,
      certificateTitle: body.certificateTitle?.trim() || existing.certificateTitle,
      eventName: body.eventName?.trim() || existing.eventName,
      achievement: body.achievement !== undefined ? body.achievement : existing.achievement,
      rank: body.rank !== undefined ? body.rank : existing.rank,
      teamName: body.teamName !== undefined ? body.teamName : existing.teamName,
      collegeName: body.collegeName !== undefined ? body.collegeName : existing.collegeName,
      participantRole: body.participantRole !== undefined ? body.participantRole : existing.participantRole,
      signatures: body.signatures !== undefined ? body.signatures : preservedSignatures,
      customFields: existingCustomFields,
      publicVisibility: body.publicVisibility !== undefined ? Boolean(body.publicVisibility) : existing.publicVisibility,
      sendEmail: body.sendEmail !== false,
      allowDuplicate: true,
      previousCertificateId: existing.id,
    });

    // 2. Mark previous certificate SUPERSEDED and write audit trail atomically
    await prisma.$transaction([
      prisma.issuedCertificate.update({
        where: { id: existing.id },
        data: {
          verificationStatus: "SUPERSEDED",
          revokedReason: `Superseded by ${replacement.credentialId}: ${reason}`,
        },
      }),
      prisma.certificateAuditLog.create({
        data: {
          certificateId: existing.id,
          performedBy: user.id,
          action: "REISSUED",
          previousVersion: JSON.stringify({
            credentialId: existing.credentialId,
            recipientName: existing.recipientName,
            achievement: existing.achievement,
          }),
          newVersion: JSON.stringify({
            supersededBy: replacement.credentialId,
            recipientName: replacement.recipientName,
            achievement: replacement.achievement,
          }),
          reason,
        },
      }),
    ]);

    return NextResponse.json({
      success: true,
      previousCertificateId: existing.id,
      certificate: replacement,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to reissue certificate" }, { status: 500 });
  }
}
