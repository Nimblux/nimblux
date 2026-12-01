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
  visibility: z.enum(["PUBLIC", "APPROVED_ORGANIZERS", "PRIVATE"]).default("PRIVATE"),
  approvalStatus: z.enum(["DRAFT", "PENDING", "APPROVED", "REJECTED"]).optional(),
});

export const issueSingleCertificateSchema = z.object({
  templateId: z.string().trim().optional().nullable(),
  recipientName: z.string().trim().min(2, "Recipient name is required").max(160),
  recipientEmail: z.string().trim().email("Valid recipient email is required").max(254),
  category: z.string().trim().min(2).max(100).default(CERTIFICATE_CATEGORIES[0]),
  hackathonId: z.string().trim().optional().nullable(),
  opportunityId: z.string().trim().optional().nullable(),
  organizationName: z.string().trim().min(2).max(160),
  certificateTitle: z.string().trim().min(2).max(200),
  eventName: z.string().trim().min(2).max(200),
  achievement: z.string().trim().max(300).optional().nullable(),
  rank: z.string().trim().max(80).optional().nullable(),
  teamName: z.string().trim().max(120).optional().nullable(),
  collegeName: z.string().trim().max(200).optional().nullable(),
  eventDate: z.string().trim().max(80).optional().nullable(),
  signatoryName: z.string().trim().max(120).optional().nullable(),
  signatoryDesignation: z.string().trim().max(120).optional().nullable(),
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
  customFields: z.record(z.string(), z.string()).optional(),
});
