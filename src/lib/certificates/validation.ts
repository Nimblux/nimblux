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
  imageUrl: z.string().trim().optional().nullable(),
  name: z.string().trim().min(1).max(120),
  designation: z.string().trim().min(1).max(120),
  organization: z.string().trim().max(120).optional().nullable(),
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
  signatures: z.array(signatureBlockSchema).max(4).optional().nullable(),
  customMessage: z.string().trim().max(400).optional().nullable(),
  customFields: z.record(z.string(), z.string()).optional(),
  expiresAt: z.string().optional().nullable(),
  publicVisibility: z.boolean().default(true),
  sendEmail: z.boolean().default(true),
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
  url: z.string().trim().min(1),
  publicId: z.string().trim().optional().nullable(),
  width: z.number().int().optional().nullable(),
  height: z.number().int().optional().nullable(),
  format: z.string().trim().optional().nullable(),
  signatoryName: z.string().trim().max(120).optional().nullable(),
  signatoryDesignation: z.string().trim().max(120).optional().nullable(),
  signatoryOrg: z.string().trim().max(120).optional().nullable(),
  visibility: z.enum(["PUBLIC", "ADMIN_ONLY", "PRIVATE"]).default("PRIVATE"),
  isProtected: z.boolean().optional(),
});
