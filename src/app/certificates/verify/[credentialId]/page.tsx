import React from "react";
import type { Metadata } from "next";
import { prisma } from "@/lib/prisma";
import CertificateVerificationClient from "@/features/certificates/CertificateVerificationClient";

export const revalidate = 0;

interface PageProps {
  params: { credentialId: string };
}

export async function generateMetadata({ params }: PageProps): Promise<Metadata> {
  const code = decodeURIComponent(params.credentialId).trim().toUpperCase();
  return {
    title: `Verify Credential ${code} | NIMBLUX`,
    description: `Public credential verification portal for NIMBLUX credential ${code}.`,
    // Privacy-conscious indexing: keep verification pages accessible without indexing recipient records
    robots: { index: false, follow: false },
  };
}

export default async function CertificateVerifyDetailPage({ params }: PageProps) {
  const code = decodeURIComponent(params.credentialId).trim().toUpperCase();
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://www.nimblux.xyz").replace(/\/$/, "");

  const issuedCert = await prisma.issuedCertificate.findUnique({
    where: { credentialId: code },
    include: {
      supersededBy: { select: { credentialId: true }, take: 1 },
      template: {
        select: {
          layoutConfiguration: true,
          width: true,
          height: true,
          backgroundAsset: true,
        },
      },
    },
  });

  let initialResult: any = null;

  if (issuedCert) {
    const now = new Date();
    let effectiveStatus = issuedCert.verificationStatus;
    if (effectiveStatus === "VALID" && issuedCert.expiresAt && issuedCert.expiresAt < now) {
      effectiveStatus = "EXPIRED";
    }
    const isValid = effectiveStatus === "VALID";

    initialResult = {
      valid: isValid,
      status: effectiveStatus,
      certificate: {
        credentialId: issuedCert.credentialId,
        recipientName: issuedCert.publicVisibility
          ? issuedCert.recipientName
          : "Verified Recipient (Private)",
        certificateTitle: issuedCert.certificateTitle,
        eventName: issuedCert.eventName,
        organizationName: issuedCert.organizationName,
        achievement: issuedCert.achievement,
        rank: issuedCert.rank,
        teamName: issuedCert.teamName,
        issueDate: issuedCert.issueDate.toISOString(),
        expiresAt: issuedCert.expiresAt ? issuedCert.expiresAt.toISOString() : null,
        verificationStatus: effectiveStatus,
        revokedReason: effectiveStatus === "REVOKED" ? issuedCert.revokedReason : null,
        supersededByCredentialId: issuedCert.supersededBy[0]?.credentialId || null,
        publicVisibility: issuedCert.publicVisibility,
        issuer: "NIMBLUX Credential Verification Registry",
        verificationUrl: `${baseUrl}/certificates/verify/${issuedCert.credentialId}`,
        downloadUrl:
          issuedCert.publicVisibility && isValid
            ? `/api/certificates/download/${issuedCert.credentialId}`
            : null,
        template: issuedCert.publicVisibility ? issuedCert.template : null,
        customFields: issuedCert.publicVisibility ? issuedCert.customFields : null,
      },
    };
  } else {
    // Check legacy Certificate / HackathonCertificate
    const [legacyOpp, legacyHack] = await Promise.all([
      prisma.certificate.findUnique({ where: { certificateCode: code } }),
      prisma.hackathonCertificate.findUnique({
        where: { certificateCode: code },
        include: { hackathon: { select: { title: true, organizerName: true } } },
      }),
    ]);

    if (legacyOpp) {
      initialResult = {
        valid: true,
        status: "VALID",
        certificate: {
          credentialId: legacyOpp.certificateCode,
          recipientName: legacyOpp.recipientName,
          certificateTitle: `Certificate of ${legacyOpp.role}`,
          eventName: legacyOpp.opportunityTitle,
          organizationName: legacyOpp.organizationName,
          achievement: legacyOpp.prizeTitle,
          issueDate: legacyOpp.issueDate.toISOString(),
          verificationStatus: "VALID",
          publicVisibility: true,
          issuer: "NIMBLUX Platform Registry",
          verificationUrl: `${baseUrl}/certificates/verify/${legacyOpp.certificateCode}`,
        },
      };
    } else if (legacyHack) {
      initialResult = {
        valid: true,
        status: "VALID",
        certificate: {
          credentialId: legacyHack.certificateCode,
          recipientName: legacyHack.recipientName,
          certificateTitle: `Hackathon ${legacyHack.role} Certificate`,
          eventName: legacyHack.hackathon.title,
          organizationName: legacyHack.hackathon.organizerName,
          achievement: legacyHack.prizeTitle,
          issueDate: legacyHack.issueDate.toISOString(),
          verificationStatus: "VALID",
          publicVisibility: true,
          issuer: "NIMBLUX Official Verification Registry",
          verificationUrl: `${baseUrl}/certificates/verify/${legacyHack.certificateCode}`,
        },
      };
    } else {
      initialResult = {
        valid: false,
        status: "NOT_FOUND",
        error: "Credential ID not found or invalid.",
      };
    }
  }

  return <CertificateVerificationClient initialCode={code} initialResult={initialResult} />;
}
