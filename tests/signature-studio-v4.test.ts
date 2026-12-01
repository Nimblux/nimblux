import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName } from "pdf-lib";
import { PNG } from "pngjs";
import {
  removeLightBackgroundRgba,
  findNonTransparentBounds,
} from "@/lib/certificates/signature-canvas";
import {
  BUILT_IN_TEMPLATES,
  applySignaturesToLayout,
  SignatureBlockInput,
} from "@/lib/certificates/constants";
import { generateCertificatePdf } from "@/lib/certificates/pdf";
import {
  buildPlaceholderValues,
  evaluateSignatureAssetAccess,
  resolveIssuedCertificateLayout,
} from "@/lib/certificates/service";
import { issueSingleCertificateSchema, certificateAssetCreateSchema } from "@/lib/certificates/validation";

function createTestSignaturePngDataUrl(opts: {
  width?: number;
  height?: number;
  transparentBg?: boolean;
}): string {
  const width = opts.width ?? 160;
  const height = opts.height ?? 64;
  const png = new PNG({ width, height });

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const idx = (y * width + x) * 4;
      const onStroke =
        Math.abs(y - (height / 2 + Math.sin(x / 10) * 14)) < 3 && x >= 12 && x <= width - 12;

      if (onStroke) {
        png.data[idx] = 15;
        png.data[idx + 1] = 23;
        png.data[idx + 2] = 42;
        png.data[idx + 3] = 255;
      } else if (opts.transparentBg) {
        png.data[idx] = 0;
        png.data[idx + 1] = 0;
        png.data[idx + 2] = 0;
        png.data[idx + 3] = 0;
      } else {
        png.data[idx] = 252;
        png.data[idx + 1] = 252;
        png.data[idx + 2] = 250;
        png.data[idx + 3] = 255;
      }
    }
  }
  const buffer = PNG.sync.write(png);
  return `data:image/png;base64,${buffer.toString("base64")}`;
}

describe("NIMBLUX Signature Studio V4 — Processing, 6-Block Layout, RBAC & PDF Integration", () => {
  it("removes white/light paper backgrounds cleanly and computes tight crop bounds", () => {
    const w = 100;
    const h = 60;
    const rgba = new Uint8ClampedArray(w * h * 4);

    // Fill pure white paper background
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = 250;
      rgba[i + 1] = 249;
      rgba[i + 2] = 247;
      rgba[i + 3] = 255;
    }

    // Draw dark ink stroke from (20,25) to (70,35)
    for (let y = 25; y <= 35; y++) {
      for (let x = 20; x <= 70; x++) {
        const idx = (y * w + x) * 4;
        rgba[idx] = 16;
        rgba[idx + 1] = 24;
        rgba[idx + 2] = 40;
        rgba[idx + 3] = 255;
      }
    }

    removeLightBackgroundRgba(rgba, 225, 28);
    let transparentCount = 0;
    for (let i = 3; i < rgba.length; i += 4) {
      if (rgba[i] === 0) transparentCount++;
    }
    expect(transparentCount).toBeGreaterThan(5000);

    // Corner pixel is now completely transparent
    expect(rgba[3]).toBe(0);
    // Center ink pixel remains opaque
    const centerIdx = (30 * w + 45) * 4;
    expect(rgba[centerIdx + 3]).toBe(255);

    const bounds = findNonTransparentBounds(rgba, w, h, 4);
    expect(bounds.x).toBe(16);
    expect(bounds.y).toBe(21);
    expect(bounds.width).toBe(59); // 70 - 20 + 1 + 8 padding
    expect(bounds.height).toBe(19); // 35 - 25 + 1 + 8 padding
  });

  it("renders up to 6 customizable signature blocks without overlapping body or QR code", async () => {
    const sigPngUrl = createTestSignaturePngDataUrl({ transparentBg: true });
    const sixSignatures: SignatureBlockInput[] = [
      { name: "Devendra Yadav", designation: "Founder & CEO", organization: "NIMBLUX", imageUrl: sigPngUrl },
      { name: "Dr. R. K. Verma", designation: "Head of Department", imageUrl: sigPngUrl },
      { name: "Prof. S. Nair", designation: "Principal", imageUrl: sigPngUrl },
      { name: "Ananya Verma", designation: "Head of Organising Committee", imageUrl: sigPngUrl },
      { name: "Rohan Sharma", designation: "Event Coordinator", imageUrl: sigPngUrl },
      { name: "K. Mehta", designation: "Authorized Signatory", imageUrl: sigPngUrl, showLine: false },
    ];

    const parsed = issueSingleCertificateSchema.safeParse({
      recipientName: "Aarav Sharma",
      recipientEmail: "aarav@example.com",
      organizationName: "NIMBLUX",
      certificateTitle: "Certificate of Excellence",
      eventName: "Innovathon 2026",
      signatures: sixSignatures,
    });
    expect(parsed.success).toBe(true);

    const baseLayout = BUILT_IN_TEMPLATES[0].layout;
    const mergedLayout = applySignaturesToLayout(baseLayout, sixSignatures, 1123, 794);

    const sigImages = mergedLayout.elements.filter((e) => e.id.startsWith("sig-img-"));
    const sigLines = mergedLayout.elements.filter((e) => e.id.startsWith("sig-line-"));
    const qrEl = mergedLayout.elements.find((e) => e.id === "qr-code")!;
    const bodyEl = mergedLayout.elements.find((e) => e.id === "achievement-copy")!;

    expect(sigImages).toHaveLength(6);
    // 6th signature had showLine: false so only 5 lines should be rendered
    expect(sigLines).toHaveLength(5);

    // Assert every signature block sits cleanly below body text and to the left of QR code
    for (const img of sigImages) {
      expect(img.y).toBeGreaterThanOrEqual(bodyEl.y + bodyEl.height);
      expect(img.x + img.width).toBeLessThan(qrEl.x);
    }

    // Generate actual PDF with 6 embedded transparent PNG signature images
    const values = buildPlaceholderValues({
      credentialId: "NMX-2026-SIG6TEST0001",
      recipientName: "Aarav Sharma",
      eventName: "Innovathon 2026",
      certificateTitle: "Certificate of Excellence",
      organizationName: "NIMBLUX",
      issueDate: new Date("2026-12-01T00:00:00.000Z"),
    });

    const { buffer } = await generateCertificatePdf({
      layout: mergedLayout,
      pagePreset: "A4_LANDSCAPE",
      values,
    });

    const loaded = await PDFDocument.load(buffer);
    expect(loaded.getPageCount()).toBe(1);
    const xObjects = loaded.getPage(0).node.Resources()?.lookup(PDFName.of("XObject"));
    expect(xObjects).toBeTruthy();
  });

  it("handles missing optional signature assets gracefully without crashing PDF generation", async () => {
    const sigsWithMissingUrl: SignatureBlockInput[] = [
      {
        name: "Dr. Missing Asset",
        designation: "Dean",
        imageUrl: "https://res.cloudinary.com/invalid-missing/image/upload/v1/nonexistent.png",
      },
    ];
    const layout = applySignaturesToLayout(BUILT_IN_TEMPLATES[0].layout, sigsWithMissingUrl, 1123, 794);
    const values = buildPlaceholderValues({
      credentialId: "NMX-2026-SIGSAFE00001",
      recipientName: "Priya Nair",
      eventName: "DevSummit 2026",
      certificateTitle: "Certificate of Participation",
      organizationName: "NIMBLUX",
      issueDate: new Date("2026-12-01T00:00:00.000Z"),
    });

    const { buffer } = await generateCertificatePdf({ layout, pagePreset: "A4_LANDSCAPE", values });
    expect(buffer.length).toBeGreaterThan(2000);
  });

  it("enforces strict RBAC & revocation rules on signature library usage", () => {
    const adminUser = { id: "admin-1", role: "ADMIN" as const };
    const organizerA = { id: "org-a", role: "USER" as const };
    const organizerB = { id: "org-b", role: "USER" as const };

    const privateOrgAAsset = {
      name: "Org A Dean Signature",
      isActive: true,
      uploadedBy: "org-a",
      visibility: "PRIVATE",
      allowedOrganizerIds: null,
    };

    expect(evaluateSignatureAssetAccess(organizerA, privateOrgAAsset).authorized).toBe(true);
    expect(evaluateSignatureAssetAccess(organizerB, privateOrgAAsset).authorized).toBe(false);
    expect(evaluateSignatureAssetAccess(adminUser, privateOrgAAsset).authorized).toBe(true);

    const grantedAsset = {
      name: "NIMBLUX Founder Signature",
      isActive: true,
      uploadedBy: "admin-1",
      visibility: "AUTHORIZED_ORGANIZERS",
      allowedOrganizerIds: "org-b,org-c",
    };
    expect(evaluateSignatureAssetAccess(organizerA, grantedAsset).authorized).toBe(false);
    expect(evaluateSignatureAssetAccess(organizerB, grantedAsset).authorized).toBe(true);

    const revokedAsset = { ...grantedAsset, isActive: false };
    expect(evaluateSignatureAssetAccess(organizerB, revokedAsset).authorized).toBe(false);
    expect(evaluateSignatureAssetAccess(adminUser, revokedAsset).authorized).toBe(false);

    // Validate asset creation Zod accepts AUTHORIZED_ORGANIZERS & SVG format metadata
    const validCreate = certificateAssetCreateSchema.safeParse({
      name: "Founder Ink Signature",
      type: "SIGNATURE",
      url: "https://res.cloudinary.com/demo/image/authenticated/s--abc--/v1/nimblux/signatures/test.png",
      visibility: "AUTHORIZED_ORGANIZERS",
      allowedOrganizerIds: ["org-b"],
    });
    expect(validCreate.success).toBe(true);
  });

  it("keeps issued certificate signature snapshots immutable even if library signature changes", () => {
    const sigUrlV1 = createTestSignaturePngDataUrl({ transparentBg: true });
    const frozenLayout = applySignaturesToLayout(
      BUILT_IN_TEMPLATES[0].layout,
      [{ name: "Founder", designation: "CEO", imageUrl: sigUrlV1 }],
      1123,
      794
    );

    // Mutate template afterwards (simulating library replacement/removal)
    const mutatedTemplate = {
      id: BUILT_IN_TEMPLATES[1].id,
      layoutConfiguration: JSON.stringify(BUILT_IN_TEMPLATES[1].layout),
      width: 1123,
      height: 794,
      orientation: "LANDSCAPE",
      pagePreset: "A4_LANDSCAPE",
      backgroundAsset: null,
    };

    const resolved = resolveIssuedCertificateLayout({
      layoutSnapshot: JSON.stringify(frozenLayout),
      backgroundSnapshot: null,
      templateId: BUILT_IN_TEMPLATES[0].id,
      template: mutatedTemplate,
    });

    const resolvedSig = resolved.layout.elements.find((e) => e.id === "sig-img-1");
    expect(resolvedSig?.src).toBe(sigUrlV1);
  });
});
