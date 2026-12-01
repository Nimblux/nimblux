import { z } from "zod";

export const GALLERY_CATEGORIES = [
  { label: "All Events", value: "ALL" },
  { label: "Hackathons", value: "HACKATHON" },
  { label: "Workshops", value: "WORKSHOP" },
  { label: "Conferences", value: "CONFERENCE" },
  { label: "Community", value: "COMMUNITY" },
  { label: "NIMBLUX Events", value: "EVENT" },
] as const;

export const albumCreateSchema = z.object({
  title: z.string().trim().min(2, "Album title is required").max(160),
  slug: z.string().trim().max(180).optional(),
  description: z.string().trim().max(3000).optional().nullable(),
  category: z.enum(["HACKATHON", "WORKSHOP", "CONFERENCE", "COMMUNITY", "EVENT"]).default("EVENT"),
  eventId: z.string().trim().optional().nullable(),
  hackathonId: z.string().trim().optional().nullable(),
  eventDate: z.string().optional().nullable(),
  location: z.string().trim().max(200).optional().nullable(),
  coverImage: z.string().trim().url().optional().nullable().or(z.literal("")),
  isPublished: z.boolean().default(false),
  isFeatured: z.boolean().default(false),
  allowDownloads: z.boolean().default(false),
});

export const albumUpdateSchema = albumCreateSchema.partial().extend({
  isArchived: z.boolean().optional(),
});

export const photoUpdateSchema = z.object({
  caption: z.string().trim().max(500).optional().nullable(),
  altText: z.string().trim().min(2).max(300).optional(),
  displayOrder: z.number().int().min(0).optional(),
  albumId: z.string().trim().min(1).optional(),
});

export const GALLERY_ALLOWED_MIME = new Set([
  "image/jpeg",
  "image/jpg",
  "image/png",
  "image/webp",
  "image/avif",
]);

export const GALLERY_MAX_FILE_BYTES = 10 * 1024 * 1024; // 10MB per high-res event photo

export function isValidGalleryImageSignature(buffer: Buffer, mimeType: string): boolean {
  if (buffer.length < 4) return false;
  if (mimeType === "image/jpeg" || mimeType === "image/jpg") {
    return buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff;
  }
  if (mimeType === "image/png") {
    return buffer[0] === 0x89 && buffer[1] === 0x50 && buffer[2] === 0x4e && buffer[3] === 0x47;
  }
  if (mimeType === "image/webp") {
    return (
      buffer.length >= 12 &&
      buffer.subarray(0, 4).toString("ascii") === "RIFF" &&
      buffer.subarray(8, 12).toString("ascii") === "WEBP"
    );
  }
  if (mimeType === "image/avif") {
    return buffer.length >= 12 && buffer.subarray(4, 8).toString("ascii") === "ftyp";
  }
  return false;
}
