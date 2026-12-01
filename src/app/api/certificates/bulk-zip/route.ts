import { NextRequest, NextResponse } from "next/server";
import JSZip from "jszip";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { BUILT_IN_TEMPLATES, CertificateLayoutConfig } from "@/lib/certificates/constants";
import { buildPlaceholderValues } from "@/lib/certificates/service";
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
