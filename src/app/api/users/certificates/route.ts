import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";
import { resolveIssuedCertificateLayout } from "@/lib/certificates/service";

export async function GET() {
  try {
    const user = await requireAuth();

    // Only match by recipientEmail when the user's email has been verified (never unverified claims)
    const issuedWhere = user.emailVerified
      ? { OR: [{ recipientId: user.id }, { recipientEmail: user.email.toLowerCase() }] }
      : { recipientId: user.id };

    const [issuedCerts, universalCerts, hackathonCerts] = await Promise.all([
      prisma.issuedCertificate.findMany({
        where: issuedWhere,
        orderBy: { issueDate: "desc" },
        include: {
          supersededBy: { select: { credentialId: true }, take: 1 },
          template: {
            select: {
              id: true,
              name: true,
              layoutConfiguration: true,
              width: true,
              height: true,
              orientation: true,
              pagePreset: true,
              backgroundAsset: true,
            },
          },
        },
      }),
      prisma.certificate.findMany({
        where: { userId: user.id },
        orderBy: { issueDate: "desc" },
        include: {
          opportunity: {
            select: { id: true, title: true, slug: true, organization: true, logo: true },
          },
        },
      }),
      prisma.hackathonCertificate.findMany({
        where: { userId: user.id },
        orderBy: { issueDate: "desc" },
        include: {
          hackathon: {
            select: { id: true, title: true, slug: true, organizerName: true, logo: true },
          },
        },
      }),
    ]);

    const formattedIssued = issuedCerts.map((c) => {
      const renderSpec = resolveIssuedCertificateLayout(c);
      return {
        id: c.id,
        source: "ISSUED_V2" as const,
        certificateCode: c.credentialId,
        credentialId: c.credentialId,
        recipientName: c.recipientName,
        opportunityTitle: c.eventName,
        certificateTitle: c.certificateTitle,
        opportunityType: c.category,
        organizationName: c.organizationName,
        role: c.participantRole || c.category,
        prizeTitle: c.achievement || c.rank,
        issueDate: c.issueDate,
        expiresAt: c.expiresAt,
        verificationStatus: c.verificationStatus,
        supersededByCredentialId: c.supersededBy[0]?.credentialId || null,
        publicVisibility: c.publicVisibility,
        verificationUrl: `/certificates/verify/${c.credentialId}`,
        downloadUrl: `/api/certificates/download/${c.credentialId}`,
        template: {
          layoutConfiguration: JSON.stringify(renderSpec.layout),
          width: renderSpec.width,
          height: renderSpec.height,
          orientation: renderSpec.orientation,
          backgroundAsset: renderSpec.backgroundAsset,
        },
        customFields: c.customFields,
      };
    });

    const formattedUniversal = universalCerts.map((c) => ({
      id: c.id,
      source: "LEGACY_OPP" as const,
      certificateCode: c.certificateCode,
      credentialId: c.certificateCode,
      recipientName: c.recipientName,
      opportunityTitle: c.opportunityTitle,
      certificateTitle: `Certificate of ${c.role}`,
      opportunityType: c.opportunityType,
      organizationName: c.organizationName,
      role: c.role,
      prizeTitle: c.prizeTitle,
      issueDate: c.issueDate,
      verificationStatus: "VALID",
      publicVisibility: true,
      slug: c.opportunity?.slug,
      verificationUrl: `/certificates/verify/${c.certificateCode}`,
      downloadUrl: null,
    }));

    const formattedHackathon = hackathonCerts.map((c) => ({
      id: c.id,
      source: "LEGACY_HACK" as const,
      certificateCode: c.certificateCode,
      credentialId: c.certificateCode,
      recipientName: c.recipientName,
      opportunityTitle: c.hackathon.title,
      certificateTitle: `Hackathon ${c.role} Certificate`,
      opportunityType: "HACKATHON",
      organizationName: c.hackathon.organizerName,
      role: c.role,
      prizeTitle: c.prizeTitle,
      issueDate: c.issueDate,
      verificationStatus: "VALID",
      publicVisibility: true,
      slug: c.hackathon.slug,
      verificationUrl: `/certificates/verify/${c.certificateCode}`,
      downloadUrl: null,
    }));

    return NextResponse.json({
      certificates: [...formattedIssued, ...formattedUniversal, ...formattedHackathon],
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json(
      { error: error.message || "Failed to fetch certificates" },
      { status: 500 }
    );
  }
}
