import { NextRequest, NextResponse } from "next/server";
import { requireAuth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import {
  applySignaturesToLayout,
  BUILT_IN_TEMPLATES,
  CertificateLayoutConfig,
  detectLayoutCollisions,
  resolvePageDimensions,
} from "@/lib/certificates/constants";
import { generateCertificatePdf } from "@/lib/certificates/pdf";
import {
  buildPlaceholderValues,
  verifySignatureAssetAuthorization,
} from "@/lib/certificates/service";

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    if (user.role !== "ADMIN" && !user.isOrganizer) {
      return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    }

    const body = await req.json().catch(() => ({}));
    const templateId: string | undefined = body.templateId;
    const category: string = body.category || "Certificate of Participation";
    const organizationName: string = body.organizationName || "NIMBLUX";
    const organizationLogo: string | null = body.organizationLogo || null;
    const certificateTitle: string = body.certificateTitle || category;
    const eventName: string = body.eventName || "Sample Event 2026";
    const recipientName: string = body.recipientName || "Sample Recipient";
    const signatures = Array.isArray(body.signatures) ? body.signatures : [];
    const signaturePreset = body.signaturePreset || undefined;

    const sigAuth = await verifySignatureAssetAuthorization(user, signatures);
    if (!sigAuth.authorized) {
      return NextResponse.json({ error: sigAuth.reason || "Forbidden signature" }, { status: 403 });
    }

    const templateRecord = templateId
      ? await prisma.certificateTemplate.findUnique({ where: { id: templateId } })
      : null;
    const builtinMatch = templateId
      ? BUILT_IN_TEMPLATES.find((t) => t.id === templateId)
      : undefined;

    let layout: CertificateLayoutConfig =
      (body.customLayout as CertificateLayoutConfig | undefined) ||
      builtinMatch?.layout ||
      BUILT_IN_TEMPLATES[0].layout;

    if (!body.customLayout && templateRecord?.layoutConfiguration) {
      try {
        layout = JSON.parse(templateRecord.layoutConfiguration);
      } catch {}
    }

    const dims = resolvePageDimensions({
      pagePreset: body.pagePreset || templateRecord?.pagePreset || builtinMatch?.pagePreset,
      orientation: body.orientation || templateRecord?.orientation || builtinMatch?.orientation,
      width: body.width || templateRecord?.width || builtinMatch?.width,
      height: body.height || templateRecord?.height || builtinMatch?.height,
    });

    if (organizationLogo) {
      const cloned: CertificateLayoutConfig = JSON.parse(JSON.stringify(layout));
      const logoEl = cloned.elements.find((e) => e.id === "brand-logo");
      if (logoEl) logoEl.src = organizationLogo;
      layout = cloned;
    }

    const finalLayout = applySignaturesToLayout(
      layout,
      sigAuth.resolvedSignatures || signatures,
      dims.canvasWidth,
      dims.canvasHeight,
      signaturePreset
    );

    const collisions = detectLayoutCollisions(
      finalLayout,
      dims.canvasWidth,
      dims.canvasHeight
    ).filter((c) => c.severity === "critical");
    if (collisions.length > 0) {
      return NextResponse.json(
        { error: `Layout collision detected: ${collisions[0].message}` },
        { status: 400 }
      );
    }

    const values = buildPlaceholderValues({
      credentialId: "NMX-SAMPLE-PREVIEW",
      recipientName,
      eventName,
      certificateTitle,
      category,
      organizationName,
      organizationLogo,
      achievement: body.achievement || null,
      rank: body.rank || null,
      teamName: body.teamName || null,
      collegeName: body.collegeName || null,
      participantRole: body.participantRole || null,
      eventDate: body.eventDate || "Dec 2026",
      issueDate: new Date(),
      customMessage: body.customMessage || null,
    });

    const { buffer } = await generateCertificatePdf({
      layout: finalLayout,
      canvasWidth: dims.canvasWidth,
      canvasHeight: dims.canvasHeight,
      orientation: dims.orientation,
      pagePreset: dims.preset,
      backgroundAsset: body.backgroundAsset || templateRecord?.backgroundAsset || finalLayout.backgroundImage || null,
      category,
      isSample: true,
      values,
    });

    return new NextResponse(new Uint8Array(buffer), {
      status: 200,
      headers: {
        "Content-Type": "application/pdf",
        "Content-Disposition": 'attachment; filename="NIMBLUX-SAMPLE-CERTIFICATE.pdf"',
        "Cache-Control": "no-store",
      },
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    return NextResponse.json({ error: error.message || "Failed to generate sample PDF" }, { status: 500 });
  }
}
