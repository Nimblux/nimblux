import { prisma } from "@/lib/prisma";
import { SessionUser } from "@/lib/auth";
import {
  applySignaturesToLayout,
  BUILT_IN_TEMPLATES,
  buildCategoryBodyStatement,
  CertificateLayoutConfig,
  detectLayoutCollisions,
  formatIssuerHeader,
  formatTeamAndCollegeMetadata,
  PlaceholderValues,
  resolvePageDimensions,
  SignatureBlockInput,
  SignatureLayoutPreset,
} from "./constants";
import { generateCertificatePdf, validateSignatureImageLoadable } from "./pdf";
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

function parseOrganizerIdList(raw: string | null | undefined): string[] {
  if (!raw) return [];
  try {
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.filter((x) => typeof x === "string") : [];
  } catch {
    return raw.split(",").map((s) => s.trim()).filter(Boolean);
  }
}

export function evaluateSignatureAssetAccess(
  user: Pick<SessionUser, "id" | "role">,
  asset: {
    name: string;
    isActive: boolean;
    uploadedBy: string;
    visibility: string;
    allowedOrganizerIds?: string | null;
  }
): { authorized: boolean; reason?: string } {
  if (!asset.isActive) {
    return {
      authorized: false,
      reason: `Signature asset "${asset.name}" has been deactivated/revoked by an administrator.`,
    };
  }
  if (user.role === "ADMIN") {
    return { authorized: true };
  }
  const isOwner = asset.uploadedBy === user.id;
  const isPublic = asset.visibility === "PUBLIC";
  const isExplicitlyAllowed =
    asset.visibility === "AUTHORIZED_ORGANIZERS" &&
    parseOrganizerIdList(asset.allowedOrganizerIds).includes(user.id);

  if (!isOwner && !isPublic && !isExplicitlyAllowed) {
    return {
      authorized: false,
      reason: `Forbidden: You do not have permission to use signature "${asset.name}".`,
    };
  }
  return { authorized: true };
}

/**
 * Enforces strict server-side authorization on signature assets so organizers
 * cannot use revoked, inactive, or another organization's signature without permission.
 */
export async function verifySignatureAssetAuthorization(
  user: SessionUser,
  signatures?: SignatureBlockInput[] | null,
  singleSigUrl?: string | null
): Promise<{ authorized: boolean; reason?: string; resolvedSignatures?: SignatureBlockInput[] }> {
  if (user.role === "ADMIN") {
    if (!signatures || signatures.length === 0) {
      return { authorized: true, resolvedSignatures: signatures || [] };
    }
    const assetIds = signatures.map((s) => s.assetId).filter(Boolean) as string[];
    if (assetIds.length === 0) return { authorized: true, resolvedSignatures: signatures };
    const assets = await prisma.certificateAsset.findMany({ where: { id: { in: assetIds } } });
    const assetMap = new Map(assets.map((a) => [a.id, a]));
    for (const a of assets) {
      const decision = evaluateSignatureAssetAccess(user, a);
      if (!decision.authorized) return decision;
    }
    const resolved = signatures.map((sig) => {
      const a = sig.assetId ? assetMap.get(sig.assetId) : null;
      return a ? { ...sig, imageUrl: sig.imageUrl || a.url } : sig;
    });
    return { authorized: true, resolvedSignatures: resolved };
  }

  const candidateIds = new Set<string>();
  const candidateUrls = new Set<string>();

  if (singleSigUrl?.trim()) candidateUrls.add(singleSigUrl.trim());
  for (const s of signatures || []) {
    if (s.assetId) candidateIds.add(s.assetId);
    if (s.imageUrl?.trim()) candidateUrls.add(s.imageUrl.trim());
  }

  if (candidateIds.size === 0 && candidateUrls.size === 0) {
    return { authorized: true, resolvedSignatures: signatures || [] };
  }

  const matchingAssets = await prisma.certificateAsset.findMany({
    where: {
      OR: [
        ...(candidateIds.size > 0 ? [{ id: { in: Array.from(candidateIds) } }] : []),
        ...(candidateUrls.size > 0 ? [{ url: { in: Array.from(candidateUrls) } }] : []),
      ],
    },
  });

  for (const asset of matchingAssets) {
    const decision = evaluateSignatureAssetAccess(user, asset);
    if (!decision.authorized) return decision;
  }

  // Verify any explicit assetId actually exists
  for (const id of Array.from(candidateIds)) {
    if (!matchingAssets.some((a) => a.id === id)) {
      return { authorized: false, reason: "Referenced signature asset not found or inaccessible." };
    }
  }

  return { authorized: true, resolvedSignatures: signatures || [] };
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
  signaturePreset?: SignatureLayoutPreset | null;
  customMessage?: string | null;
  customFields?: Record<string, string>;
  expiresAt?: Date | null;
  publicVisibility?: boolean;
  sendEmail?: boolean;
  attachPdf?: boolean;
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

  // Enforce signature authorization (organizers cannot reuse revoked or other orgs' signatures)
  const sigAuth = await verifySignatureAssetAuthorization(
    params.issuer,
    params.signatures,
    params.signatorySignatureUrl
  );
  if (!sigAuth.authorized) {
    throw new Error(`FORBIDDEN_SIGNATURE: ${sigAuth.reason || "Unauthorized signature asset."}`);
  }

  // Deep-clone layout for immutable per-certificate snapshot
  let snapshotLayout: CertificateLayoutConfig = JSON.parse(JSON.stringify(baseLayout));

  // If custom organization logo was selected, override the primary brand-logo element in the snapshot
  if (params.organizationLogo) {
    const logoEl = snapshotLayout.elements.find((e) => e.id === "brand-logo");
    if (logoEl) logoEl.src = params.organizationLogo;
  }

  // Support 0..6 signature blocks cleanly when passed explicitly
  const activeSignatures = (sigAuth.resolvedSignatures || params.signatures || []).filter(
    (s) => s.visible !== false && s.name?.trim()
  );

  // Pre-validate every required uploaded/drawn signature image so missing assets fail fast before DB write
  for (const sig of activeSignatures) {
    if ((sig.mode === "UPLOAD" || sig.mode === "DRAW" || (!sig.mode && sig.imageUrl)) && sig.imageUrl) {
      const ok = await validateSignatureImageLoadable(sig.imageUrl);
      if (!ok) {
        throw new Error(
          `SIGNATURE_LOAD_ERROR: Failed to load signature asset for "${sig.name}". Please re-upload or select a valid signature.`
        );
      }
    }
  }

  if (Array.isArray(params.signatures)) {
    snapshotLayout = applySignaturesToLayout(
      snapshotLayout,
      activeSignatures,
      dims.canvasWidth,
      dims.canvasHeight,
      params.signaturePreset || undefined
    );
  } else if (
    activeSignatures.length > 0 ||
    params.signatorySignatureUrl
  ) {
    const fallbackSig: SignatureBlockInput[] =
      activeSignatures.length > 0
        ? activeSignatures
        : params.signatoryName
        ? [
            {
              name: params.signatoryName,
              designation: params.signatoryDesignation || "Authorized Signatory",
              imageUrl: params.signatorySignatureUrl || "",
              mode: params.signatorySignatureUrl ? "UPLOAD" : "TEXT_ONLY",
            },
          ]
        : [];
    if (fallbackSig.length > 0) {
      snapshotLayout = applySignaturesToLayout(
        snapshotLayout,
        fallbackSig,
        dims.canvasWidth,
        dims.canvasHeight,
        params.signaturePreset || undefined
      );
    }
  }

  // Enforce layout collision guard on critical verification elements (QR code, Credential ID, Verify URL)
  const criticalCollisions = detectLayoutCollisions(
    snapshotLayout,
    dims.canvasWidth,
    dims.canvasHeight
  ).filter((issue) => issue.severity === "critical");
  if (criticalCollisions.length > 0) {
    throw new Error(`LAYOUT_COLLISION_ERROR: ${criticalCollisions[0].message}`);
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
      pdfBuffer: params.attachPdf ? buffer : undefined,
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
