import { describe, it, expect } from "vitest";
import {
  BUILT_IN_TEMPLATES,
  CERTIFICATE_CATEGORIES,
  CERTIFICATE_PLACEHOLDERS,
  resolvePlaceholders,
} from "@/lib/certificates/constants";
import { generateCertificatePdf, generateQrCodeDataUrl } from "@/lib/certificates/pdf";
import {
  albumCreateSchema,
  isValidGalleryImageSignature,
} from "@/lib/gallery/validation";

describe("Certificates Engine & Gallery Validation", () => {
  it("provides all 8 built-in templates and 15 certificate categories", () => {
    expect(BUILT_IN_TEMPLATES.length).toBe(8);
    expect(CERTIFICATE_CATEGORIES.length).toBe(15);
    expect(CERTIFICATE_PLACEHOLDERS).toContain("{{recipient_name}}");
    expect(CERTIFICATE_PLACEHOLDERS).toContain("{{credential_id}}");
    expect(CERTIFICATE_PLACEHOLDERS).toContain("{{qr_code}}");
  });

  it("resolves dynamic placeholders cleanly", () => {
    const text = "Awarded to {{recipient_name}} for {{event_name}} (ID: {{credential_id}})";
    const resolved = resolvePlaceholders(text, {
      recipient_name: "Ananya Rao",
      event_name: "ORVIX 2026",
      credential_id: "NMX-2026-ABCDEF123456",
    });
    expect(resolved).toBe("Awarded to Ananya Rao for ORVIX 2026 (ID: NMX-2026-ABCDEF123456)");
  });

  it("generates a valid PDF with embedded QR code and SHA-256 hash", async () => {
    const qrDataUrl = await generateQrCodeDataUrl("https://www.nimblux.xyz/certificates/verify/NMX-2026-TEST0001");
    expect(qrDataUrl.startsWith("data:image/png;base64,")).toBe(true);

    const { buffer, documentHash } = await generateCertificatePdf({
      layout: BUILT_IN_TEMPLATES[0].layout,
      canvasWidth: 1123,
      canvasHeight: 794,
      orientation: "LANDSCAPE",
      values: {
        recipient_name: "Test Recipient",
        event_name: "Innovathon 2026",
        certificate_title: "Winner Certificate",
        achievement: "1st Place",
        organization_name: "NIMBLUX",
        issue_date: "Dec 1, 2026",
        credential_id: "NMX-2026-TEST0001",
        verification_url: "https://www.nimblux.xyz/certificates/verify/NMX-2026-TEST0001",
        signatory_name: "Director",
        signatory_designation: "NIMBLUX",
      },
    });

    expect(buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(buffer.length).toBeGreaterThan(2000);
    expect(documentHash).toHaveLength(64);
  });

  it("validates gallery album payloads and binary image signatures", () => {
    const parsed = albumCreateSchema.safeParse({
      title: "ORVIX 2026",
      category: "HACKATHON",
      isPublished: true,
      allowDownloads: false,
    });
    expect(parsed.success).toBe(true);

    const pngHeader = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
    expect(isValidGalleryImageSignature(pngHeader, "image/png")).toBe(true);
    expect(isValidGalleryImageSignature(Buffer.from("not-an-image"), "image/png")).toBe(false);
  });
});
