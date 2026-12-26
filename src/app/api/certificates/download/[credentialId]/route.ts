import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { safeDecodeURIComponent } from "@/lib/security";
import {
  buildPlaceholderValues,
  resolveIssuedCertificateLayout,
} from "@/lib/certificates/service";
import { generateCertificatePdf } from "@/lib/certificates/pdf";

export async function GET(
  _req: NextRequest,
  { params: routeParams }: { params: Promise<{ credentialId: string }> }
) {
  const params = await routeParams;
  try {
    const credentialId = safeDecodeURIComponent(params.credentialId).trim().toUpperCase();
    if (!credentialId || credentialId.length > 80) {
      return NextResponse.json({ error: "Invalid credential ID." }, { status: 400 });
    }

    const user = await getCurrentUser().catch(() => null);

    const cert = await prisma.issuedCertificate.findUnique({
      where: { credentialId },
      include: { template: true },
    });

    if (!cert) {
      return NextResponse.json({ error: "Certificate not found." }, { status: 404 });
    }

    const isVerifiedRecipientEmail =
      Boolean(user?.emailVerified) &&
      user?.email.toLowerCase() === cert.recipientEmail.toLowerCase();

    const isOwnerOrIssuerOrAdmin = Boolean(
      user &&
        (user.role === "ADMIN" ||
          user.id === cert.issuedBy ||
          user.id === cert.recipientId ||
          isVerifiedRecipientEmail)
    );

    if (!cert.publicVisibility && !isOwnerOrIssuerOrAdmin) {
      return NextResponse.json(
        { error: "Forbidden: Private certificate download requires recipient or issuer authentication." },
        { status: 403 }
      );
    }

    if (cert.verificationStatus === "REVOKED" && !isOwnerOrIssuerOrAdmin) {
      return NextResponse.json(
        { error: "This credential has been revoked and cannot be downloaded publicly." },
        { status: 403 }
      );
    }

    const renderSpec = resolveIssuedCertificateLayout(cert);

    let customFields: Record<string, string> = {};
    if (cert.customFields) {
      try {
        customFields = JSON.parse(cert.customFields);
      } catch {}
    }

    const values = buildPlaceholderValues({
      credentialId: cert.credentialId,
      recipientName: cert.recipientName,
      eventName: cert.eventName,
      certificateTitle: cert.certificateTitle,
      category: cert.category,
      organizationName: cert.organizationName,
      organizationLogo: cert.organizationLogoSnapshot || customFields.organization_logo || null,
      achievement: cert.achievement,
      teamName: cert.teamName,
      rank: cert.rank,
      collegeName: cert.collegeName,
      participantRole: cert.participantRole,
      issueDate: cert.issueDate,
      customFields,
    });

    const { buffer } = await generateCertificatePdf({
      layout: renderSpec.layout,
      canvasWidth: renderSpec.width,
      canvasHeight: renderSpec.height,
      orientation: renderSpec.orientation,
      pagePreset: renderSpec.pagePreset,
      backgroundAsset: renderSpec.backgroundAsset,
      category: cert.category,
      values,
    });

    await prisma.issuedCertificate
      .update({
        where: { id: cert.id },
        data: { downloadsCount: { increment: 1 } },
      })
      .catch(() => {});

    const safeFileName = `${cert.credentialId}-${cert.recipientName.replace(/[^a-zA-Z0-9_-]/g, "_")}.pdf`;

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": `attachment; filename="${safeFileName}"`,
        "Cache-Control": cert.publicVisibility ? "private, max-age=300" : "no-store",
      },
    });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to generate PDF." },
      { status: 500 }
    );
  }
}
