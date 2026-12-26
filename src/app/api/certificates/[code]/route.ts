import { publicSiteOrigin } from "@/lib/site-origin";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { checkRateLimit, safeDecodeURIComponent } from "@/lib/security";
import { getClientIp } from "@/lib/otp";
import { resolveIssuedCertificateLayout } from "@/lib/certificates/service";

export async function GET(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ code: string }> }
) {
  const params = await routeParams;
  try {
    const ip = getClientIp(req.headers);
    const rate = checkRateLimit(`cert-verify:${ip}`, 60, 60 * 1000);
    if (!rate.allowed) {
      return NextResponse.json(
        { valid: false, status: "RATE_LIMITED", error: "Too many verification requests. Please wait a minute." },
        { status: 429 }
      );
    }

    const code = safeDecodeURIComponent(params.code).trim().toUpperCase();
    if (!code || code.length > 80 || !/^[A-Z0-9_-]+$/.test(code)) {
      return NextResponse.json(
        { valid: false, status: "INVALID_FORMAT", error: "Invalid credential ID format." },
        { status: 400 }
      );
    }

    const baseUrl = publicSiteOrigin(process.env.NEXT_PUBLIC_APP_URL);
    const verifiedAt = new Date().toISOString();

    // 1. Check IssuedCertificate registry first (uses immutable snapshot for previews)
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
            pagePreset: true,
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
      const isPublic = issuedCert.publicVisibility;
      const snapshot = isPublic ? resolveIssuedCertificateLayout(issuedCert) : null;

      // Redact any sensitive customFields keys (keep only safe display fields)
      let safeCustomDisplay: Record<string, string> | null = null;
      if (isPublic && issuedCert.customFields) {
        try {
          const raw = JSON.parse(issuedCert.customFields);
          safeCustomDisplay = {
            ...(raw.signatory_name ? { signatory_name: String(raw.signatory_name) } : {}),
            ...(raw.signatory_designation ? { signatory_designation: String(raw.signatory_designation) } : {}),
            ...(raw.event_date ? { event_date: String(raw.event_date) } : {}),
            ...(raw.custom_message ? { custom_message: String(raw.custom_message) } : {}),
            ...(raw.organization_logo ? { organization_logo: String(raw.organization_logo) } : {}),
          };
        } catch {}
      }

      return NextResponse.json({
        valid: isValid,
        status: effectiveStatus,
        verifiedAt,
        certificate: {
          credentialId: issuedCert.credentialId,
          certificateCode: issuedCert.credentialId,
          recipientName: isPublic ? issuedCert.recipientName : "Verified Recipient (Private)",
          certificateTitle: issuedCert.certificateTitle,
          category: issuedCert.category,
          eventName: issuedCert.eventName,
          opportunityTitle: issuedCert.eventName,
          organizationName: issuedCert.organizationName,
          achievement: isPublic ? issuedCert.achievement : null,
          rank: isPublic ? issuedCert.rank : null,
          teamName: isPublic ? issuedCert.teamName : null,
          collegeName: isPublic ? issuedCert.collegeName : null,
          participantRole: isPublic ? issuedCert.participantRole : null,
          issueDate: issuedCert.issueDate,
          expiresAt: issuedCert.expiresAt,
          verificationStatus: effectiveStatus,
          revokedReason: effectiveStatus === "SUPERSEDED" ? issuedCert.revokedReason : null,
          supersededByCredentialId: issuedCert.supersededBy[0]?.credentialId || null,
          publicVisibility: isPublic,
          documentHash: issuedCert.documentHash,
          issuer: "NIMBLUX Credential Verification Registry",
          verificationUrl: `${baseUrl}/certificates/verify/${issuedCert.credentialId}`,
          downloadUrl: isPublic && isValid ? `/api/certificates/download/${issuedCert.credentialId}` : null,
          template: snapshot
            ? {
                layoutConfiguration: JSON.stringify(snapshot.layout),
                width: snapshot.width,
                height: snapshot.height,
                orientation: snapshot.orientation,
                pagePreset: snapshot.pagePreset,
                backgroundAsset: snapshot.backgroundAsset,
              }
            : null,
          customFields: safeCustomDisplay ? JSON.stringify(safeCustomDisplay) : null,
        },
      });
    }

    // 2. Legacy Certificate policy: verify referenced opportunity/metadata rather than blindly trusting every row
    const universalCert = await prisma.certificate.findUnique({
      where: { certificateCode: code },
      include: {
        opportunity: {
          select: { id: true, title: true, slug: true, organization: true, logo: true, status: true },
        },
      },
    });

    if (universalCert) {
      const legacyRejected = universalCert.opportunity?.status === "REJECTED";
      const legacyOppApproved =
        !universalCert.opportunity ||
        ["APPROVED", "PUBLISHED", "COMPLETED"].includes(universalCert.opportunity.status);
      const legacyHasValidFields = Boolean(universalCert.recipientName?.trim() && universalCert.organizationName?.trim());
      const isLegacyValid = !legacyRejected && legacyOppApproved && legacyHasValidFields;
      const legacyStatus = legacyRejected
        ? "REVOKED"
        : isLegacyValid
        ? "VALID"
        : "UNVERIFIED_LEGACY";
      return NextResponse.json({
        valid: isLegacyValid,
        status: legacyStatus,
        verifiedAt,
        certificate: {
          credentialId: universalCert.certificateCode,
          certificateCode: universalCert.certificateCode,
          recipientName: universalCert.recipientName,
          certificateTitle: `Certificate of ${universalCert.role}`,
          role: universalCert.role,
          prizeTitle: universalCert.prizeTitle,
          achievement: universalCert.prizeTitle,
          issueDate: universalCert.issueDate,
          eventName: universalCert.opportunityTitle,
          opportunityTitle: universalCert.opportunityTitle,
          opportunityType: universalCert.opportunityType,
          opportunitySlug: universalCert.opportunity?.slug,
          organizationName: universalCert.organizationName,
          organizationLogo: universalCert.opportunity?.logo,
          verificationStatus: legacyStatus,
          publicVisibility: true,
          isLegacy: true,
          issuer: "NIMBLUX Legacy Opportunity Registry",
          verificationUrl: `${baseUrl}/certificates/verify/${universalCert.certificateCode}`,
        },
      });
    }

    // 3. Legacy HackathonCertificate policy: verify hackathon status is valid
    const hackCert = await prisma.hackathonCertificate.findUnique({
      where: { certificateCode: code },
      include: {
        hackathon: {
          select: { id: true, title: true, slug: true, organizerName: true, organizerLogo: true, status: true },
        },
      },
    });

    if (hackCert) {
      const hackValid = ["PUBLISHED", "APPROVED", "COMPLETED"].includes(hackCert.hackathon.status);
      const legacyStatus = hackValid ? "VALID" : "UNVERIFIED_LEGACY";
      return NextResponse.json({
        valid: hackValid,
        status: legacyStatus,
        verifiedAt,
        certificate: {
          credentialId: hackCert.certificateCode,
          certificateCode: hackCert.certificateCode,
          recipientName: hackCert.recipientName,
          certificateTitle: `Hackathon ${hackCert.role} Certificate`,
          role: hackCert.role,
          prizeTitle: hackCert.prizeTitle,
          achievement: hackCert.prizeTitle,
          issueDate: hackCert.issueDate,
          eventName: hackCert.hackathon.title,
          opportunityTitle: hackCert.hackathon.title,
          opportunityType: "HACKATHON",
          opportunitySlug: hackCert.hackathon.slug,
          organizationName: hackCert.hackathon.organizerName,
          organizationLogo: hackCert.hackathon.organizerLogo,
          verificationStatus: legacyStatus,
          publicVisibility: true,
          isLegacy: true,
          issuer: "NIMBLUX Legacy Hackathon Registry",
          verificationUrl: `${baseUrl}/certificates/verify/${hackCert.certificateCode}`,
        },
      });
    }

    return NextResponse.json(
      {
        valid: false,
        status: "NOT_FOUND",
        verifiedAt,
        error: "Credential ID not found. Please check the code and try again.",
      },
      { status: 404 }
    );
  } catch (error: any) {
    return NextResponse.json(
      { valid: false, status: "ERROR", error: "Verification lookup temporarily unavailable." },
      { status: 500 }
    );
  }
}
