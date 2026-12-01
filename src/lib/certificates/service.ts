import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import {
  BUILT_IN_TEMPLATES,
  buildCategoryBodyStatement,
  buildSignatureBlockElements,
  CertificateLayoutConfig,
  formatIssuerHeader,
  formatTeamAndCollegeMetadata,
  PlaceholderValues,
  resolvePageDimensions,
  SignatureBlockInput,
} from "./constants";
import { generateCertificatePdf } from "./pdf";
import { generateCredentialId } from "@/lib/security";
import { sendCertificateIssuedEmail } from "@/lib/email";
import { isCloudinaryConfigured, uploadRawAsset } from "@/lib/cloudinary";

export async function ensureBuiltInTemplatesSeeded(adminUserId?: string) {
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
        pagePreset: preset.pagePreset,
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
        pagePreset: preset.pagePreset,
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
  category?: string | null;
  organizationName: string;
  organizationLogo?: string | null;
  achievement?: string | null;
  teamName?: string | null;
  rank?: string | null;
  collegeName?: string | null;
  participantRole?: string | null;
  eventDate?: string | null;
  issueDate: Date;
  signatoryName?: string | null;
  signatoryDesignation?: string | null;
  signatorySignatureUrl?: string | null;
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

  const bodyStatement = buildCategoryBodyStatement({
    category: params.category || params.certificateTitle,
    recipientName: params.recipientName,
    eventName: params.eventName,
    achievement: params.achievement,
    rank: params.rank,
    customMessage: params.customMessage,
  });

  const metadataLine = formatTeamAndCollegeMetadata({
    rank: params.rank,
    teamName: params.teamName,
    collegeName: params.collegeName,
    participantRole: params.participantRole,
  });

  const issuerHeader = formatIssuerHeader(params.organizationName);
  const custom = params.customFields || {};

  return {
    recipient_name: params.recipientName,
    event_name: params.eventName,
    certificate_title: params.certificateTitle,
    body_statement: bodyStatement,
    achievement: params.achievement || "outstanding participation and contribution",
    team_name: params.teamName ? (/^team\s+/i.test(params.teamName.trim()) ? params.teamName.trim() : `Team ${params.teamName.trim()}`) : "",
    rank: params.rank || "",
    college_name: params.collegeName || "",
    participant_role: params.participantRole || "",
    metadata_line: metadataLine,
    organization_name: params.organizationName,
    organization_logo: params.organizationLogo || custom.organization_logo || "",
    organizer_name: params.organizationName,
    issuer_header: issuerHeader,
    event_date: params.eventDate || formattedIssue,
    issue_date: formattedIssue,
    credential_id: params.credentialId,
    verification_url: verificationUrl,
    qr_code: verificationUrl,
    signatory_name: params.signatoryName || custom.signatory_name || params.organizationName,
    signatory_designation: params.signatoryDesignation || custom.signatory_designation || "Authorized Signatory",
    signature_1_image: params.signatorySignatureUrl || custom.signature_1_image || "",
    custom_message: params.customMessage || custom.custom_message || "",
    ...custom,
  };
}

/**
 * Extracts immutable template layout and dimension snapshot stored on an IssuedCertificate,
 * falling back cleanly to the linked template or default print-friendly preset for older records.
 */
export function resolveIssuedCertificateLayout(cert: {
  templateId?: string | null;
  layoutSnapshot?: string | null;
  backgroundSnapshot?: string | null;
  canvasWidth?: number | null;
  canvasHeight?: number | null;
  orientation?: string | null;
  pagePreset?: string | null;
  template?: {
    id: string;
    layoutConfiguration: string;
    backgroundAsset?: string | null;
    width: number;
    height: number;
    orientation: string;
    pagePreset?: string | null;
  } | null;
}): {
  layout: CertificateLayoutConfig;
  backgroundAsset: string | null;
  width: number;
  height: number;
  orientation: "LANDSCAPE" | "PORTRAIT";
  pagePreset: string;
} {
  let layout: CertificateLayoutConfig | null = null;

  if (cert.layoutSnapshot) {
    try {
      layout = JSON.parse(cert.layoutSnapshot);
    } catch {}
  }

  if (!layout && cert.template?.layoutConfiguration) {
    try {
      layout = JSON.parse(cert.template.layoutConfiguration);
    } catch {}
  }

  if (!layout && cert.templateId) {
    const matchedPreset = BUILT_IN_TEMPLATES.find((t) => t.id === cert.templateId);
    if (matchedPreset) layout = matchedPreset.layout;
  }

  if (!layout) {
    layout = BUILT_IN_TEMPLATES[0].layout;
  }

  const width = cert.canvasWidth || cert.template?.width || 1123;
  const height = cert.canvasHeight || cert.template?.height || 794;
  const orientation = (
    cert.orientation || cert.template?.orientation || (height > width ? "PORTRAIT" : "LANDSCAPE")
  ) as "LANDSCAPE" | "PORTRAIT";
  const pagePreset = cert.pagePreset || cert.template?.pagePreset || "A4_LANDSCAPE";
  const backgroundAsset =
    cert.backgroundSnapshot !== undefined && cert.backgroundSnapshot !== null
      ? cert.backgroundSnapshot
      : cert.template?.backgroundAsset || layout.backgroundImage || null;

  return { layout, backgroundAsset, width, height, orientation, pagePreset };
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
  organizationLogo?: string | null;
  certificateTitle: string;
  eventName: string;
  achievement?: string | null;
  rank?: string | null;
  teamName?: string | null;
  collegeName?: string | null;
  participantRole?: string | null;
  eventDate?: string | null;
  signatoryName?: string | null;
  signatoryDesignation?: string | null;
  signatorySignatureUrl?: string | null;
  signatures?: SignatureBlockInput[] | null;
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

  // Resolve template safely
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

  // Associate ONLY with verified, active accounts (never unverified email claims)
  const recipientUser = await prisma.user.findUnique({
    where: { email: normalizedEmail },
    select: { id: true, emailVerified: true, status: true },
  });
  const verifiedRecipientId =
    recipientUser && (recipientUser.emailVerified || recipientUser.status === "ACTIVE") && recipientUser.status !== "PENDING_VERIFICATION"
      ? recipientUser.id
      : null;

  const placeholderValues = buildPlaceholderValues({
    credentialId,
    recipientName: params.recipientName.trim(),
    eventName: params.eventName.trim(),
    certificateTitle: params.certificateTitle.trim(),
    category: params.category,
    organizationName: params.organizationName.trim(),
    organizationLogo: params.organizationLogo,
    achievement: params.achievement,
    teamName: params.teamName,
    rank: params.rank,
    collegeName: params.collegeName,
    participantRole: params.participantRole,
    eventDate: params.eventDate,
    issueDate,
    signatoryName: params.signatoryName,
    signatoryDesignation: params.signatoryDesignation,
    signatorySignatureUrl: params.signatorySignatureUrl,
    customMessage: params.customMessage,
    customFields: params.customFields,
  });

  const builtinMatch = params.templateId
    ? BUILT_IN_TEMPLATES.find((t) => t.id === params.templateId)
    : undefined;

  let baseLayout: CertificateLayoutConfig =
    builtinMatch?.layout || BUILT_IN_TEMPLATES[0].layout;
  if (templateRecord?.layoutConfiguration) {
    try {
      baseLayout = JSON.parse(templateRecord.layoutConfiguration);
    } catch {}
  }

  const dims = resolvePageDimensions({
    pagePreset: templateRecord?.pagePreset || builtinMatch?.pagePreset,
    orientation: templateRecord?.orientation || builtinMatch?.orientation,
    width: templateRecord?.width || builtinMatch?.width,
    height: templateRecord?.height || builtinMatch?.height,
  });

  // Deep-clone layout for immutable per-certificate snapshot
  const snapshotLayout: CertificateLayoutConfig = JSON.parse(JSON.stringify(baseLayout));

  // If custom organization logo was selected, override the primary brand-logo element in the snapshot
  if (params.organizationLogo) {
    const logoEl = snapshotLayout.elements.find((e) => e.id === "brand-logo");
    if (logoEl) logoEl.src = params.organizationLogo;
  }

  // Support 1..4 signature blocks cleanly when passed explicitly
  const activeSignatures = (params.signatures || []).filter((s) => s.name?.trim());
  if (activeSignatures.length > 1 || (activeSignatures.length === 1 && activeSignatures[0].imageUrl)) {
    const titleColor =
      snapshotLayout.elements.find((e) => e.id === "signatory-name")?.color || "#111827";
    const mutedColor =
      snapshotLayout.elements.find((e) => e.id === "signatory-role")?.color || "#4B5563";
    const accentColor = snapshotLayout.accentColor || "#9A6B21";

    snapshotLayout.elements = snapshotLayout.elements.filter(
      (e) =>
        !["signature-1-image", "signature-line", "signatory-name", "signatory-role"].includes(e.id)
    );
    snapshotLayout.elements.push(
      ...buildSignatureBlockElements(activeSignatures, {
        canvasWidth: dims.canvasWidth,
        canvasHeight: dims.canvasHeight,
        titleColor,
        mutedColor,
        accentColor,
      })
    );
  }

  const snapshotBackground =
    templateRecord?.backgroundAsset || snapshotLayout.backgroundImage || null;

  const { buffer, documentHash } = await generateCertificatePdf({
    layout: snapshotLayout,
    canvasWidth: dims.canvasWidth,
    canvasHeight: dims.canvasHeight,
    orientation: dims.orientation,
    pagePreset: dims.preset,
    backgroundAsset: snapshotBackground,
    category: params.category,
    values: placeholderValues,
  });

  let pdfUrl: string | null = null;
  if (isCloudinaryConfigured) {
    try {
      const uploaded = await uploadRawAsset(buffer, "certificates", credentialId);
      pdfUrl = uploaded.url;
    } catch {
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
    ...(params.signatorySignatureUrl ? { signature_1_image: params.signatorySignatureUrl } : {}),
    ...(params.organizationLogo ? { organization_logo: params.organizationLogo } : {}),
    ...(params.customMessage ? { custom_message: params.customMessage } : {}),
  };

  const created = await prisma.issuedCertificate.create({
    data: {
      credentialId,
      templateId: templateRecord?.id || null,
      templateVersion: templateRecord?.version || 1,
      recipientId: verifiedRecipientId,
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
      participantRole: params.participantRole?.trim() || null,
      customFields: Object.keys(mergedCustomFields).length > 0 ? JSON.stringify(mergedCustomFields) : null,
      layoutSnapshot: JSON.stringify(snapshotLayout),
      backgroundSnapshot: snapshotBackground,
      canvasWidth: dims.canvasWidth,
      canvasHeight: dims.canvasHeight,
      orientation: dims.orientation,
      pagePreset: dims.preset,
      fontConfig: JSON.stringify({ engine: "fontkit", families: ["NotoSans", "NotoSerif", "JetBrainsMono"] }),
      organizationLogoSnapshot: params.organizationLogo || null,
      signaturesSnapshot: activeSignatures.length > 0 ? JSON.stringify(activeSignatures) : null,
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
        templateVersion: created.templateVersion,
      }),
      reason: params.previousCertificateId ? "Versioned certificate reissuance" : "Initial issuance",
    },
  });

  if (verifiedRecipientId) {
    await prisma.notification
      .create({
        data: {
          userId: verifiedRecipientId,
          title: "New Verified Certificate Issued",
          message: `You received "${created.certificateTitle}" for ${created.eventName} (ID: ${created.credentialId}).`,
          type: "SYSTEM",
          link: `/certificates/verify/${created.credentialId}`,
        },
      })
      .catch(() => {});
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
