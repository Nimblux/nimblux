import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { issueSingleCertificateSchema } from "@/lib/certificates/validation";
import {
  issueSingleCertificate,
  verifyIssuerEventAuthorization,
} from "@/lib/certificates/service";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json(
        { error: "Forbidden: Only administrators and organizers may issue certificates." },
        { status: 403 }
      );
    }

    const raw = await req.json().catch(() => ({}));
    const parsed = issueSingleCertificateSchema.safeParse(raw);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid certificate payload." },
        { status: 400 }
      );
    }

    const data = parsed.data;
    const authCheck = await verifyIssuerEventAuthorization(
      user,
      data.hackathonId,
      data.opportunityId
    );
    if (!authCheck.authorized) {
      return NextResponse.json({ error: authCheck.reason || "Forbidden" }, { status: 403 });
    }

    const certificate = await issueSingleCertificate({
      issuer: user,
      templateId: data.templateId,
      recipientName: data.recipientName,
      recipientEmail: data.recipientEmail,
      category: data.category,
      hackathonId: data.hackathonId,
      opportunityId: data.opportunityId,
      organizationName: data.organizationName,
      organizationLogo: data.organizationLogo,
      certificateTitle: data.certificateTitle,
      eventName: data.eventName,
      achievement: data.achievement,
      rank: data.rank,
      teamName: data.teamName,
      collegeName: data.collegeName,
      participantRole: data.participantRole,
      eventDate: data.eventDate,
      signatoryName: data.signatoryName,
      signatoryDesignation: data.signatoryDesignation,
      signatorySignatureUrl: data.signatorySignatureUrl,
      signatures: data.signatures,
      signaturePreset: data.signaturePreset,
      customMessage: data.customMessage,
      customFields: data.customFields,
      expiresAt: data.expiresAt ? new Date(data.expiresAt) : null,
      publicVisibility: data.publicVisibility,
      sendEmail: data.sendEmail,
      attachPdf: data.attachPdf,
      allowDuplicate: data.allowDuplicate,
    });

    return NextResponse.json({ success: true, certificate });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message?.startsWith("DUPLICATE_CERTIFICATE")) {
      return NextResponse.json({ error: error.message }, { status: 409 });
    }
    if (error.message?.startsWith("FORBIDDEN")) {
      return NextResponse.json({ error: error.message }, { status: 403 });
    }
    if (
      error.message?.startsWith("SIGNATURE_LOAD_ERROR") ||
      error.message?.startsWith("LAYOUT_COLLISION_ERROR")
    ) {
      return NextResponse.json({ error: error.message }, { status: 400 });
    }
    return NextResponse.json({ error: error.message || "Failed to issue certificate" }, { status: 500 });
  }
}
