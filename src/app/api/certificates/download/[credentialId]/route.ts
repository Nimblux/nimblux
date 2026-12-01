import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";
import { BUILT_IN_TEMPLATES, CertificateLayoutConfig } from "@/lib/certificates/constants";
import { buildPlaceholderValues } from "@/lib/certificates/service";
import { generateCertificatePdf } from "@/lib/certificates/pdf";

export async function GET(
  _req: NextRequest,
  { params }: { params: { credentialId: string } }
) {
  try {
    const credentialId = decodeURIComponent(params.credentialId).trim().toUpperCase();
    const user = await getCurrentUser().catch(() => null);

    const cert = await prisma.issuedCertificate.findUnique({
      where: { credentialId },
      include: { template: true },
    });

    if (!cert) {
      return NextResponse.json({ error: "Certificate not found." }, { status: 404 });
    }

    const isOwnerOrIssuerOrAdmin =
      user &&
      (user.role === "ADMIN" ||
        user.id === cert.issuedBy ||
        user.id === cert.recipientId ||
        user.email.toLowerCase() === cert.recipientEmail.toLowerCase());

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

    let layout: CertificateLayoutConfig = BUILT_IN_TEMPLATES[0].layout;
    if (cert.template?.layoutConfiguration) {
      try {
        layout = JSON.parse(cert.template.layoutConfiguration);
      } catch {}
    }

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
      organizationName: cert.organizationName,
      achievement: cert.achievement,
      teamName: cert.teamName,
      rank: cert.rank,
      collegeName: cert.collegeName,
      issueDate: cert.issueDate,
      customFields,
    });

    const { buffer } = await generateCertificatePdf({
      layout,
      canvasWidth: cert.template?.width || 1123,
      canvasHeight: cert.template?.height || 794,
      orientation: cert.template?.orientation || "LANDSCAPE",
      backgroundAsset: cert.template?.backgroundAsset,
      values,
    });

    await prisma.issuedCertificate.update({
      where: { id: cert.id },
      data: { downloadsCount: { increment: 1 } },
    }).catch(() => {});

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
