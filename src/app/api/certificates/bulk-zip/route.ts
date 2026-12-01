import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import {
  buildPlaceholderValues,
  resolveIssuedCertificateLayout,
} from "@/lib/certificates/service";
import { generateCertificatePdf } from "@/lib/certificates/pdf";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const { certificateIds } = await req.json().catch(() => ({}));
    if (!Array.isArray(certificateIds) || certificateIds.length === 0) {
      return NextResponse.json({ error: "Select at least one certificate." }, { status: 400 });
    }

    const certs = await prisma.issuedCertificate.findMany({
      where: {
        id: { in: certificateIds.slice(0, 100) },
        ...(user.role !== "ADMIN" ? { issuedBy: user.id } : {}),
      },
      include: { template: true },
    });

    if (certs.length === 0) {
      return NextResponse.json({ error: "No accessible certificates found." }, { status: 404 });
    }

    const zip = new JSZip();

    for (const cert of certs) {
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

      const safeName = cert.recipientName.replace(/[^a-zA-Z0-9_-]/g, "_");
      zip.file(`${cert.credentialId}_${safeName}.pdf`, buffer);
    }

    const zipBuffer = await zip.generateAsync({ type: "nodebuffer" });

    return new NextResponse(new Uint8Array(zipBuffer), {
      status: 200,
      headers: {
        "Content-Type": "application/zip",
        "Content-Disposition": `attachment; filename="nimblux-certificates-${Date.now()}.zip"`,
      },
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to bundle ZIP" }, { status: 500 });
  }
}
