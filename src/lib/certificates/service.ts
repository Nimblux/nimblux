import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import {
  BUILT_IN_TEMPLATES,
  CertificateLayoutConfig,
  PlaceholderValues,
} from "./constants";
import { generateCertificatePdf } from "./pdf";
import { generateCredentialId } from "@/lib/security";
import { sendCertificateIssuedEmail } from "@/lib/email";
import { isCloudinaryConfigured, uploadRawAsset } from "@/lib/cloudinary";

export async function ensureBuiltInTemplatesSeeded(adminUserId?: string) {
  const existingCount = await prisma.certificateTemplate.count({
    where: { isBuiltIn: true },
  });
  if (existingCount >= BUILT_IN_TEMPLATES.length) return;

  let creatorId = adminUserId;
  if (!creatorId) {
    const admin = await prisma.user.findFirst({
      where: { role: "ADMIN" },
      select: { id: true },
    });
    const fallback = admin || (await prisma.user.findFirst({ select: { id: true } }));
    if (!fallback) return;
    creatorId = fallback.id;
  }

  for (const preset of BUILT_IN_TEMPLATES) {
    await prisma.certificateTemplate.upsert({
      where: { id: preset.id },
      update: {
        name: preset.name,
        description: preset.description,
        category: preset.category,
        layoutConfiguration: JSON.stringify(preset.layout),
        width: preset.width,
        height: preset.height,
        orientation: preset.orientation,
        isBuiltIn: true,
        visibility: "PUBLIC",
        approvalStatus: "APPROVED",
        isActive: true,
      },
      create: {
        id: preset.id,
        name: preset.name,
        description: preset.description,
        category: preset.category,
        isBuiltIn: true,
        layoutConfiguration: JSON.stringify(preset.layout),
        width: preset.width,
        height: preset.height,
        orientation: preset.orientation,
        createdBy: creatorId,
        visibility: "PUBLIC",
        approvalStatus: "APPROVED",
        isActive: true,
      },
    });
  }
}

export function buildPlaceholderValues(params: {
  credentialId: string;
  recipientName: string;
  eventName: string;
  certificateTitle: string;
  organizationName: string;
  achievement?: string | null;
  teamName?: string | null;
  rank?: string | null;
  collegeName?: string | null;
  eventDate?: string | null;
  issueDate: Date;
  signatoryName?: string | null;
  signatoryDesignation?: string | null;
  customMessage?: string | null;
  customFields?: Record<string, string> | null;
}): PlaceholderValues {
  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://www.nimblux.xyz").replace(/\/$/, "");
  const verificationUrl = `${baseUrl}/certificates/verify/${params.credentialId}`;
  const formattedIssue = params.issueDate.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });

  return {
    recipient_name: params.recipientName,
    event_name: params.eventName,
    certificate_title: params.certificateTitle,
    achievement: params.achievement || "outstanding participation and contribution",
    team_name: params.teamName ? `Team ${params.teamName}` : "",
    rank: params.rank || "",
    college_name: params.collegeName || "",
    organization_name: params.organizationName,
    organizer_name: params.organizationName,
    event_date: params.eventDate || formattedIssue,
    issue_date: formattedIssue,
    credential_id: params.credentialId,
    verification_url: verificationUrl,
    qr_code: verificationUrl,
    signatory_name: params.signatoryName || params.organizationName,
    signatory_designation: params.signatoryDesignation || "Authorized Signatory",
    custom_message: params.customMessage || "",
    ...(params.customFields || {}),
  };
}

export async function verifyIssuerEventAuthorization(
  user: SessionUser,
  hackathonId?: string | null,
  opportunityId?: string | null
): Promise<{ authorized: boolean; reason?: string }> {
  if (user.role === "ADMIN") return { authorized: true };
  if (!user.isOrganizer) {
    return { authorized: false, reason: "Organizer or administrator privileges required." };
  }

  if (hackathonId) {
    const hack = await prisma.hackathon.findUnique({
      where: { id: hackathonId },
      select: { createdById: true },
    });
    if (!hack || hack.createdById !== user.id) {
      return { authorized: false, reason: "You may only issue certificates for hackathons you own." };
    }
  }

  if (opportunityId) {
    const opp = await prisma.opportunity.findUnique({
      where: { id: opportunityId },
      select: { createdById: true },
    });
    if (!opp || opp.createdById !== user.id) {
      return { authorized: false, reason: "You may only issue certificates for opportunities you own." };
    }
  }

  return { authorized: true };
}

export async function issueSingleCertificate(params: {
  issuer: SessionUser;
  templateId?: string | null;
  recipientName: string;
  recipientEmail: string;
  category: string;
  hackathonId?: string | null;
  opportunityId?: string | null;
  organizationName: string;
  certificateTitle: string;
  eventName: string;
  achievement?: string | null;
  rank?: string | null;
  teamName?: string | null;
  collegeName?: string | null;
  eventDate?: string | null;
  signatoryName?: string | null;
  signatoryDesignation?: string | null;
  customMessage?: string | null;
  customFields?: Record<string, string>;
  expiresAt?: Date | null;
  publicVisibility?: boolean;
  sendEmail?: boolean;
  allowDuplicate?: boolean;
  batchId?: string | null;
  previousCertificateId?: string | null;
}) {
  const normalizedEmail = params.recipientEmail.trim().toLowerCase();

  // Duplicate prevention check (same active cert for same email, event/opp, category)
  if (!params.allowDuplicate && !params.previousCertificateId) {
    const existing = await prisma.issuedCertificate.findFirst({
      where: {
        recipientEmail: normalizedEmail,
        verificationStatus: "VALID",
        category: params.category,
        eventName: params.eventName,
        hackathonId: params.hackathonId || null,
        opportunityId: params.opportunityId || null,
      },
    });
    if (existing) {
      throw new Error(
        `DUPLICATE_CERTIFICATE: Active certificate (${existing.credentialId}) already exists for ${normalizedEmail} in ${params.eventName}.`
      );
    }
  }

  // Resolve template
  let templateRecord = null;
  if (params.templateId) {
    templateRecord = await prisma.certificateTemplate.findUnique({
      where: { id: params.templateId },
    });
    if (
      templateRecord &&
      params.issuer.role !== "ADMIN" &&
      templateRecord.createdBy !== params.issuer.id &&
      templateRecord.approvalStatus !== "APPROVED"
    ) {
      throw new Error("FORBIDDEN_TEMPLATE: Template is not approved for organizer use.");
    }
  }

  const issueDate = new Date();
  let credentialId = generateCredentialId(issueDate.getFullYear());
  while (await prisma.issuedCertificate.findUnique({ where: { credentialId } })) {
    credentialId = generateCredentialId(issueDate.getFullYear());
  }

  // Link recipient user account if one exists
  const recipientUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true },
  });

  const placeholderValues = buildPlaceholderValues({
    credentialId,
    recipientName: params.recipientName.trim(),
    eventName: params.eventName.trim(),
    certificateTitle: params.certificateTitle.trim(),
    organizationName: params.organizationName.trim(),
    achievement: params.achievement,
    teamName: params.teamName,
    rank: params.rank,
    collegeName: params.collegeName,
    eventDate: params.eventDate,
    issueDate,
    signatoryName: params.signatoryName,
    signatoryDesignation: params.signatoryDesignation,
    customMessage: params.customMessage,
    customFields: params.customFields,
  });

  let parsedLayout: CertificateLayoutConfig = BUILT_IN_TEMPLATES[0].layout;
  if (templateRecord?.layoutConfiguration) {
    try {
      parsedLayout = JSON.parse(templateRecord.layoutConfiguration);
    } catch {}
  }

  const { buffer, documentHash } = await generateCertificatePdf({
    layout: parsedLayout,
    canvasWidth: templateRecord?.width || 1123,
    canvasHeight: templateRecord?.height || 794,
    orientation: templateRecord?.orientation || "LANDSCAPE",
    backgroundAsset: templateRecord?.backgroundAsset,
    values: placeholderValues,
  });

  let pdfUrl: string | null = null;
  if (isCloudinaryConfigured) {
    try {
      const uploaded = await uploadRawAsset(buffer, "certificates", credentialId);
      pdfUrl = uploaded.url;
    } catch {
      // Fallback to dynamic server-side PDF download route /api/certificates/download/[credentialId]
      pdfUrl = null;
    }
  }

  const baseUrl = (process.env.NEXT_PUBLIC_APP_URL || "https://www.nimblux.xyz").replace(/\/$/, "");
  const fallbackDownloadUrl = `${baseUrl}/api/certificates/download/${credentialId}`;
  const verifyUrl = `${baseUrl}/certificates/verify/${credentialId}`;

  const mergedCustomFields = {
    ...(params.customFields || {}),
    ...(params.eventDate ? { event_date: params.eventDate } : {}),
    ...(params.signatoryName ? { signatory_name: params.signatoryName } : {}),
    ...(params.signatoryDesignation ? { signatory_designation: params.signatoryDesignation } : {}),
    ...(params.customMessage ? { custom_message: params.customMessage } : {}),
  };

  const created = await prisma.issuedCertificate.create({
    data: {
      credentialId,
      templateId: templateRecord?.id || null,
      templateVersion: templateRecord?.version || 1,
      recipientId: recipientUser?.id || null,
      recipientName: params.recipientName.trim(),
      recipientEmail: normalizedEmail,
      category: params.category,
      hackathonId: params.hackathonId || null,
      opportunityId: params.opportunityId || null,
      organizationId: params.issuer.id,
      organizationName: params.organizationName.trim(),
      issuedBy: params.issuer.id,
      certificateTitle: params.certificateTitle.trim(),
      eventName: params.eventName.trim(),
      achievement: params.achievement?.trim() || null,
      rank: params.rank?.trim() || null,
      teamName: params.teamName?.trim() || null,
      collegeName: params.collegeName?.trim() || null,
      customFields: Object.keys(mergedCustomFields).length > 0 ? JSON.stringify(mergedCustomFields) : null,
      issueDate,
      expiresAt: params.expiresAt || null,
      verificationStatus: "VALID",
      pdfUrl: pdfUrl || fallbackDownloadUrl,
      documentHash,
      publicVisibility: params.publicVisibility !== false,
      previousCertificateId: params.previousCertificateId || null,
      emailStatus: params.sendEmail === false ? "SKIPPED" : "PENDING",
      batchId: params.batchId || null,
    },
  });

  await prisma.certificateAuditLog.create({
    data: {
      certificateId: created.id,
      performedBy: params.issuer.id,
      action: params.previousCertificateId ? "REISSUED" : "ISSUED",
      newVersion: JSON.stringify({
        credentialId: created.credentialId,
        recipientName: created.recipientName,
        certificateTitle: created.certificateTitle,
        achievement: created.achievement,
      }),
      reason: params.previousCertificateId ? "Versioned certificate reissuance" : "Initial issuance",
    },
  });

  if (recipientUser?.id) {
    await prisma.notification.create({
      data: {
        userId: recipientUser.id,
        title: "New Verified Certificate Issued",
        message: `You received "${created.certificateTitle}" for ${created.eventName} (ID: ${created.credentialId}).`,
        type: "SYSTEM",
        link: `/certificates/verify/${created.credentialId}`,
      },
    }).catch(() => {});
  }

  if (params.sendEmail !== false) {
    const emailRes = await sendCertificateIssuedEmail({
      to: normalizedEmail,
      recipientName: created.recipientName,
      eventName: created.eventName,
      certificateTitle: created.certificateTitle,
      credentialId: created.credentialId,
      verifyUrl,
      downloadUrl: fallbackDownloadUrl,
      organizationName: created.organizationName,
    });

    await prisma.issuedCertificate.update({
      where: { id: created.id },
      data: {
        emailStatus: emailRes.success ? "SENT" : "FAILED",
        emailSentAt: emailRes.success ? new Date() : null,
        emailError: emailRes.success ? null : emailRes.error || "Email delivery failed",
      },
    });
  }

  return created;
}
