import { z } from "zod";
import { CERTIFICATE_CATEGORIES } from "./constants";

export const templateCreateSchema = z.object({
  name: z.string().trim().min(2, "Template name is required").max(120),
  description: z.string().trim().max(500).optional().nullable(),
  category: z.string().trim().min(2).max(100).default("Certificate of Participation"),
  backgroundAsset: z.string().trim().optional().nullable(),
  backgroundPublicId: z.string().trim().optional().nullable(),
  layoutConfiguration: z.union([z.string(), z.record(z.string(), z.any())]),
  width: z.number().int().min(300).max(4000).default(1123),
  height: z.number().int().min(300).max(4000).default(794),
  orientation: z.enum(["LANDSCAPE", "PORTRAIT"]).default("LANDSCAPE"),
  pagePreset: z
    .enum(["A4_LANDSCAPE", "A4_PORTRAIT", "LETTER_LANDSCAPE", "LETTER_PORTRAIT", "CUSTOM"])
    .default("A4_LANDSCAPE"),
  visibility: z.enum(["PUBLIC", "APPROVED_ORGANIZERS", "PRIVATE"]).default("PRIVATE"),
  approvalStatus: z.enum(["DRAFT", "PENDING", "APPROVED", "REJECTED"]).optional(),
});

export const signatureBlockSchema = z.object({
  id: z.string().trim().max(80).optional(),
  mode: z.enum(["UPLOAD", "DRAW", "TYPE", "TEXT_ONLY"]).optional(),
  assetId: z.string().trim().optional().nullable(),
  imageUrl: z.string().trim().optional().nullable(),
  typedText: z.string().trim().max(120).optional().nullable(),
  typedFont: z
    .enum([
      "SigGreatVibes",
      "SigSacramento",
      "SigPacifico",
      "SigAllura",
      "SigAlexBrush",
      "SigSatisfy",
      "SigParisienne",
      "SigPinyonScript",
    ])
    .optional()
    .nullable(),
  typedFontSize: z.number().min(12).max(72).optional(),
  typedColor: z.string().trim().max(24).optional(),
  typedLetterSpacing: z.number().min(-2).max(16).optional(),
  typedRotation: z.number().min(-45).max(45).optional(),
  typedOpacity: z.number().min(0.1).max(1).optional(),
  name: z.string().trim().min(1).max(120),
  designation: z.string().trim().max(120).default("Authorized Signatory"),
  organization: z.string().trim().max(120).optional().nullable(),
  x: z.number().min(0).max(4000).optional(),
  y: z.number().min(0).max(4000).optional(),
  blockWidth: z.number().min(100).max(500).optional(),
  align: z.enum(["left", "center", "right"]).optional(),
  customPosition: z.boolean().optional(),
  showLine: z.boolean().optional(),
  lineWidth: z.number().min(50).max(420).optional(),
  lineThickness: z.number().min(0.5).max(6).optional(),
  lineColor: z.string().trim().max(24).optional(),
  fontSize: z.number().min(8).max(36).optional(),
  nameFontWeight: z.enum(["normal", "bold"]).optional(),
  designationFontSize: z.number().min(7).max(28).optional(),
  organizationFontSize: z.number().min(7).max(28).optional(),
  color: z.string().trim().max(24).optional(),
  spacing: z.number().min(0).max(40).optional(),
  width: z.number().min(48).max(400).optional(),
  height: z.number().min(20).max(160).optional(),
  rotation: z.number().min(-45).max(45).optional(),
  opacity: z.number().min(0.1).max(1).optional(),
  zIndex: z.number().int().min(1).max(100).optional(),
  visible: z.boolean().optional(),
});

export const issueSingleCertificateSchema = z.object({
  templateId: z.string().trim().optional().nullable(),
  recipientName: z.string().trim().min(2, "Recipient name is required").max(160),
  recipientEmail: z.string().trim().email("Valid recipient email is required").max(254),
  category: z.string().trim().min(2).max(100).default(CERTIFICATE_CATEGORIES[0]),
  hackathonId: z.string().trim().optional().nullable(),
  opportunityId: z.string().trim().optional().nullable(),
  organizationName: z.string().trim().min(2).max(160),
  organizationLogo: z.string().trim().optional().nullable(),
  certificateTitle: z.string().trim().min(2).max(200),
  eventName: z.string().trim().min(2).max(200),
  achievement: z.string().trim().max(300).optional().nullable(),
  rank: z.string().trim().max(80).optional().nullable(),
  teamName: z.string().trim().max(120).optional().nullable(),
  collegeName: z.string().trim().max(200).optional().nullable(),
  participantRole: z.string().trim().max(100).optional().nullable(),
  eventDate: z.string().trim().max(80).optional().nullable(),
  signatoryName: z.string().trim().max(120).optional().nullable(),
  signatoryDesignation: z.string().trim().max(120).optional().nullable(),
  signatorySignatureUrl: z.string().trim().optional().nullable(),
  signatures: z.array(signatureBlockSchema).max(6).optional().nullable(),
  signaturePreset: z
    .enum(["AUTO", "SINGLE_LEFT", "SINGLE_CENTER", "SINGLE_RIGHT", "CUSTOM"])
    .optional()
    .nullable(),
  customMessage: z.string().trim().max(400).optional().nullable(),
  customFields: z.record(z.string(), z.string()).optional(),
  expiresAt: z.string().optional().nullable(),
  publicVisibility: z.boolean().default(true),
  sendEmail: z.boolean().default(true),
  attachPdf: z.boolean().default(false),
  allowDuplicate: z.boolean().default(false),
});

export const bulkRecipientRowSchema = z.object({
  recipientName: z.string().trim().min(2).max(160),
  recipientEmail: z.string().trim().email().max(254),
  achievement: z.string().trim().max(300).optional().nullable(),
  rank: z.string().trim().max(80).optional().nullable(),
  teamName: z.string().trim().max(120).optional().nullable(),
  collegeName: z.string().trim().max(200).optional().nullable(),
  participantRole: z.string().trim().max(100).optional().nullable(),
  customFields: z.record(z.string(), z.string()).optional(),
});

export const certificateAssetCreateSchema = z.object({
  name: z.string().trim().min(2, "Asset name is required").max(120),
  type: z.enum([
    "NIMBLUX_LOGO",
    "COLLEGE_LOGO",
    "ORG_LOGO",
    "SPONSOR_LOGO",
    "PARTNER_LOGO",
    "SIGNATURE",
    "SEAL",
    "BACKGROUND",
  ]),
  url: z.string().trim().optional().default(""),
  publicId: z.string().trim().optional().nullable(),
  width: z.number().int().optional().nullable(),
  height: z.number().int().optional().nullable(),
  format: z.string().trim().optional().nullable(),
  signatureMode: z.enum(["UPLOAD", "DRAW", "TYPE", "TEXT_ONLY"]).default("UPLOAD"),
  typedConfig: z.string().trim().max(2000).optional().nullable(),
  signatoryName: z.string().trim().max(120).optional().nullable(),
  signatoryDesignation: z.string().trim().max(120).optional().nullable(),
  signatoryOrg: z.string().trim().max(120).optional().nullable(),
  visibility: z
    .enum(["PUBLIC", "AUTHORIZED_ORGANIZERS", "ADMIN_ONLY", "PRIVATE"])
    .default("PRIVATE"),
  isProtected: z.boolean().optional(),
  isActive: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  allowedOrganizerIds: z.array(z.string().trim()).optional(),
});

export const certificateAssetUpdateSchema = z.object({
  name: z.string().trim().min(2).max(120).optional(),
  url: z.string().trim().optional(),
  publicId: z.string().trim().optional().nullable(),
  width: z.number().int().optional().nullable(),
  height: z.number().int().optional().nullable(),
  format: z.string().trim().optional().nullable(),
  signatureMode: z.enum(["UPLOAD", "DRAW", "TYPE", "TEXT_ONLY"]).optional(),
  typedConfig: z.string().trim().max(2000).optional().nullable(),
  signatoryName: z.string().trim().max(120).optional().nullable(),
  signatoryDesignation: z.string().trim().max(120).optional().nullable(),
  signatoryOrg: z.string().trim().max(120).optional().nullable(),
  visibility: z
    .enum(["PUBLIC", "AUTHORIZED_ORGANIZERS", "ADMIN_ONLY", "PRIVATE"])
    .optional(),
  isActive: z.boolean().optional(),
  isArchived: z.boolean().optional(),
  allowedOrganizerIds: z.array(z.string().trim()).optional(),
  replaceImage: z.boolean().optional(),
});
