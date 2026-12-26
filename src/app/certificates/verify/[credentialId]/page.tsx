import React from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import { publicSiteOrigin } from "@/lib/site-origin";
import { safeDecodeURIComponent } from "@/lib/security";
import { resolveIssuedCertificateLayout } from "@/lib/certificates/service";
import CertificateVerificationClient from "@/features/certificates/CertificateVerificationClient";

export const revalidate = 0;

interface PageProps {
  params: Promise<{ credentialId: string }>;
}

export async function generateMetadata({ params: paramsPromise }: PageProps): Promise<Metadata> {
  const params = await paramsPromise;
  const code = safeDecodeURIComponent(params.credentialId).trim().toUpperCase();
  return {
    title: `Verify Credential ${code} `,
    description: `Public credential verification portal for NIMBLUX credential ${code}.`,
    robots: { index: false, follow: false },
  };
}

export default async function CertificateVerifyDetailPage({ params: paramsPromise }: PageProps) {
  const params = await paramsPromise;
  const code = safeDecodeURIComponent(params.credentialId).trim().toUpperCase();
  const baseUrl = publicSiteOrigin(process.env.NEXT_PUBLIC_APP_URL);
  const verifiedAt = new Date().toISOString();

  if (!code || code.length > 80 || !/^[A-Z0-9_-]+$/.test(code)) {
    return (
      <CertificateVerificationClient
        initialCode={code}
        initialResult={{
          valid: false,
          status: "INVALID_FORMAT",
          verifiedAt,
          error: "Malformed or unsupported credential ID format.",
        }}
      />
    );
  }

  let initialResult: any = null;

  try {
    const issuedCert = await prisma.issuedCertificate.findUnique({
      where: { credentialId: code },
      include: {
        supersededBy: { select: { credentialId: true }, take: 1 },
        template: {
          select: {
            id: true,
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

      initialResult = {
        valid: isValid,
        status: effectiveStatus,
        verifiedAt,
        certificate: {
          credentialId: issuedCert.credentialId,
          recipientName: isPublic ? issuedCert.recipientName : "Verified Recipient (Private)",
          certificateTitle: issuedCert.certificateTitle,
          category: issuedCert.category,
          eventName: issuedCert.eventName,
          organizationName: issuedCert.organizationName,
          achievement: isPublic ? issuedCert.achievement : null,
          rank: isPublic ? issuedCert.rank : null,
          teamName: isPublic ? issuedCert.teamName : null,
          collegeName: isPublic ? issuedCert.collegeName : null,
          participantRole: isPublic ? issuedCert.participantRole : null,
          issueDate: issuedCert.issueDate.toISOString(),
          expiresAt: issuedCert.expiresAt ? issuedCert.expiresAt.toISOString() : null,
          verificationStatus: effectiveStatus,
          revokedReason: effectiveStatus === "SUPERSEDED" ? issuedCert.revokedReason : null,
          supersededByCredentialId: issuedCert.supersededBy[0]?.credentialId || null,
          publicVisibility: isPublic,
          documentHash: issuedCert.documentHash,
          issuer: "NIMBLUX Credential Verification Registry",
          verificationUrl: `${baseUrl}/certificates/verify/${issuedCert.credentialId}`,
          downloadUrl:
            isPublic && isValid
              ? `/api/certificates/download/${issuedCert.credentialId}`
              : null,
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
      };
    } else {
      const [legacyOpp, legacyHack] = await Promise.all([
        prisma.certificate.findUnique({
          where: { certificateCode: code },
          include: { opportunity: { select: { status: true } } },
        }),
        prisma.hackathonCertificate.findUnique({
          where: { certificateCode: code },
          include: { hackathon: { select: { title: true, organizerName: true, status: true } } },
        }),
      ]);

      if (legacyOpp) {
        const legacyRejected = legacyOpp.opportunity?.status === "REJECTED";
        const legacyOppApproved =
          !legacyOpp.opportunity ||
          ["APPROVED", "PUBLISHED", "COMPLETED"].includes(legacyOpp.opportunity.status);
        const isLegacyValid =
          !legacyRejected && legacyOppApproved && Boolean(legacyOpp.recipientName?.trim());
        const legacyStatus = legacyRejected
          ? "REVOKED"
          : isLegacyValid
          ? "VALID"
          : "UNVERIFIED_LEGACY";
        initialResult = {
          valid: isLegacyValid,
          status: legacyStatus,
          verifiedAt,
          certificate: {
            credentialId: legacyOpp.certificateCode,
            recipientName: legacyOpp.recipientName,
            certificateTitle: `Certificate of ${legacyOpp.role}`,
            eventName: legacyOpp.opportunityTitle,
            organizationName: legacyOpp.organizationName,
            achievement: legacyOpp.prizeTitle,
            issueDate: legacyOpp.issueDate.toISOString(),
            verificationStatus: legacyRejected ? "REVOKED" : "VALID",
            publicVisibility: true,
            isLegacy: true,
            issuer: "NIMBLUX Legacy Opportunity Registry",
            verificationUrl: `${baseUrl}/certificates/verify/${legacyOpp.certificateCode}`,
          },
        };
      } else if (legacyHack) {
        const hackValid = ["PUBLISHED", "APPROVED", "COMPLETED"].includes(legacyHack.hackathon.status);
        initialResult = {
          valid: hackValid,
          status: hackValid ? "VALID" : "UNVERIFIED_LEGACY",
          verifiedAt,
          certificate: {
            credentialId: legacyHack.certificateCode,
            recipientName: legacyHack.recipientName,
            certificateTitle: `Hackathon ${legacyHack.role} Certificate`,
            eventName: legacyHack.hackathon.title,
            organizationName: legacyHack.hackathon.organizerName,
            achievement: legacyHack.prizeTitle,
            issueDate: legacyHack.issueDate.toISOString(),
            verificationStatus: hackValid ? "VALID" : "UNVERIFIED_LEGACY",
            publicVisibility: true,
            isLegacy: true,
            issuer: "NIMBLUX Legacy Hackathon Registry",
            verificationUrl: `${baseUrl}/certificates/verify/${legacyHack.certificateCode}`,
          },
        };
      } else {
        initialResult = {
          valid: false,
          status: "NOT_FOUND",
          verifiedAt,
          error: "Credential ID not found or invalid.",
        };
      }
    }
  } catch {
    initialResult = {
      valid: false,
      status: "ERROR",
      verifiedAt,
      error: "Verification registry temporarily unavailable. Please retry in a moment.",
    };
  }

  return <CertificateVerificationClient initialCode={code} initialResult={initialResult} />;
}
