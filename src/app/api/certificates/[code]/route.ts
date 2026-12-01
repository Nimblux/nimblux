import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

export async function GET(
  req: NextRequest,
  { params }: { params: { code: string } }
) {
  try {
    const ip = getClientIp(req.headers);
    const rate = checkRateLimit(`cert-verify:${ip}`, 60, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { valid: false, status: "RATE_LIMITED", error: "Too many verification requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const code = decodeURIComponent(params.code).trim().toUpperCase();

    // 1. Check new enterprise IssuedCertificate registry first
    const issuedCert = await prisma.issuedCertificate.findUnique({
      where: { credentialId: code },
      include: {
        supersededBy: {
          select: { credentialId: true },
          take: 1,
        },
        template: {
          select: {
            id: true,
            name: true,
            layoutConfiguration: true,
            width: true,
            height: true,
            orientation: true,
            backgroundAsset: true,
          },
        },
      },
    });

    if (issuedCert) {
      const now = new Date();
      let effectiveStatus = issuedCert.verificationStatus;
      if (effectiveStatus === "VALID" && issuedCert.expiresAt && issuedCert.expiresAt < now) {
        effectiveStatus = "EXPIRED";
      }

      const isValid = effectiveStatus === "VALID";
      const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://www.nimblux.xyz").replace(/\/$/, "");

      return NextResponse.json({
        valid: isValid,
        status: effectiveStatus,
        certificate: {
          credentialId: issuedCert.credentialId,
          certificateCode: issuedCert.credentialId,
          recipientName: issuedCert.publicVisibility ? issuedCert.recipientName : "Verified Recipient (Private)",
          certificateTitle: issuedCert.certificateTitle,
          category: issuedCert.category,
          eventName: issuedCert.eventName,
          opportunityTitle: issuedCert.eventName,
          organizationName: issuedCert.organizationName,
          achievement: issuedCert.achievement,
          rank: issuedCert.rank,
          teamName: issuedCert.teamName,
          issueDate: issuedCert.issueDate,
          expiresAt: issuedCert.expiresAt,
          verificationStatus: effectiveStatus,
          revokedReason: effectiveStatus === "REVOKED" ? issuedCert.revokedReason : null,
          supersededByCredentialId: issuedCert.supersededBy[0]?.credentialId || null,
          publicVisibility: issuedCert.publicVisibility,
          documentHash: issuedCert.documentHash,
          issuer: "NIMBLUX Credential Verification Registry",
          verificationUrl: `${baseUrl}/certificates/verify/${issuedCert.credentialId}`,
          downloadUrl: issuedCert.publicVisibility && isValid ? `/api/certificates/download/${issuedCert.credentialId}` : null,
          template: issuedCert.publicVisibility ? issuedCert.template : null,
          customFields: issuedCert.publicVisibility ? issuedCert.customFields : null,
        },
      });
    }

    // 2. Try legacy Certificate
    const universalCert = await prisma.certificate.findUnique({
      where: { certificateCode: code },
      include: {
        opportunity: {
          select: { id: true, title: true, slug: true, organization: true, logo: true },
        },
      },
    });

    if (universalCert) {
      return NextResponse.json({
        valid: true,
        status: "VALID",
        certificate: {
          credentialId: universalCert.certificateCode,
          certificateCode: universalCert.certificateCode,
          recipientName: universalCert.recipientName,
          certificateTitle: `Certificate of ${universalCert.role}`,
          role: universalCert.role,
          prizeTitle: universalCert.prizeTitle,
          issueDate: universalCert.issueDate,
          eventName: universalCert.opportunityTitle,
          opportunityTitle: universalCert.opportunityTitle,
          opportunityType: universalCert.opportunityType,
          opportunitySlug: universalCert.opportunity?.slug,
          organizationName: universalCert.organizationName,
          organizationLogo: universalCert.opportunity?.logo,
          verificationStatus: "VALID",
          publicVisibility: true,
          issuer: "NIMBLUX Platform Registry",
          verificationUrl: `https://www.nimblux.xyz/certificates/verify/${universalCert.certificateCode}`,
        },
      });
    }

    // 3. Try legacy HackathonCertificate
    const hackCert = await prisma.hackathonCertificate.findUnique({
      where: { certificateCode: code },
      include: {
        hackathon: {
          select: { id: true, title: true, slug: true, organizerName: true, organizerLogo: true },
        },
      },
    });

    if (hackCert) {
      return NextResponse.json({
        valid: true,
        status: "VALID",
        certificate: {
          credentialId: hackCert.certificateCode,
          certificateCode: hackCert.certificateCode,
          recipientName: hackCert.recipientName,
          certificateTitle: `Hackathon ${hackCert.role} Certificate`,
          role: hackCert.role,
          prizeTitle: hackCert.prizeTitle,
          issueDate: hackCert.issueDate,
          eventName: hackCert.hackathon.title,
          opportunityTitle: hackCert.hackathon.title,
          opportunityType: "HACKATHON",
          opportunitySlug: hackCert.hackathon.slug,
          organizationName: hackCert.hackathon.organizerName,
          organizationLogo: hackCert.hackathon.organizerLogo,
          verificationStatus: "VALID",
          publicVisibility: true,
          issuer: "NIMBLUX Official Verification Registry",
          verificationUrl: `https://www.nimblux.xyz/certificates/verify/${hackCert.certificateCode}`,
        },
      });
    }

    return NextResponse.json(
      {
        valid: false,
        status: "NOT_FOUND",
        error: "Credential ID not found. Please check the code and try again.",
      },
      { status: 404 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { valid: false, error: error.message || "Failed to verify certificate." },
      { status: 500 }
    );
  }
}
