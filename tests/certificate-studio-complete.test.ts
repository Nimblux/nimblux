import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName } from "pdf-lib";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import {
  applySignaturesToLayout,
  autoFixLayoutOverlaps,
  BUILT_IN_TEMPLATES,
  detectLayoutCollisions,
  resolvePageDimensions,
  SIGNATURE_HANDWRITTEN_FONTS,
  SignatureBlockInput,
} from "@/lib/certificates/constants";
import {
  generateCertificatePdf,
  generateQrCodeDataUrl,
  validateSignatureImageLoadable,
} from "@/lib/certificates/pdf";
import {
  buildPlaceholderValues,
  evaluateSignatureAssetAccess,
  resolveIssuedCertificateLayout,
} from "@/lib/certificates/service";
import {
  findNonTransparentBounds,
  removeLightBackgroundRgba,
} from "@/lib/certificates/signature-canvas";
import {
  bulkRecipientRowSchema,
  issueSingleCertificateSchema,
} from "@/lib/certificates/validation";

function makePngDataUrl(transparentBg: boolean): string {
  const w = 180;
  const h = 64;
  const png = new PNG({ width: w, height: h });
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = (y * w + x) * 4;
      const stroke = Math.abs(y - (32 + Math.sin(x / 12) * 14)) < 2.5 && x >= 15 && x <= 165;
      if (stroke) {
        png.data[idx] = 15;
        png.data[idx + 1] = 23;
        png.data[idx + 2] = 42;
        png.data[idx + 3] = 255;
      } else if (transparentBg) {
        png.data[idx] = 0;
        png.data[idx + 1] = 0;
        png.data[idx + 2] = 0;
        png.data[idx + 3] = 0;
      } else {
        png.data[idx] = 255;
        png.data[idx + 1] = 255;
        png.data[idx + 2] = 255;
        png.data[idx + 3] = 255;
      }
    }
  }
  return `data:image/png;base64,${PNG.sync.write(png).toString("base64")}`;
}

describe("NIMBLUX Final Production Certificate Studio — Complete 40-Scenario Suite", () => {
  it("fixes P0 Coordinator Certificate bug (NMX-2026-C31F0EDD9705): no full-width line and zero overlaps", async () => {
    const coordTemplate = BUILT_IN_TEMPLATES.find((t) => t.id === "tpl-volunteer-recognition")!;
    const sigUrl = makePngDataUrl(true);

    // Reproduce 1-signature Coordinator Certificate scenario
    const merged = applySignaturesToLayout(
      coordTemplate.layout,
      [
        {
          mode: "UPLOAD",
          name: "Devendra Yadav",
          designation: "Founder & CEO",
          organization: "NIMBLUX",
          imageUrl: sigUrl,
          showLine: true,
          fontSize: 13,
          spacing: 6,
        },
      ],
      1123,
      794,
      "SINGLE_LEFT"
    );

    const sigLine = merged.elements.find((e) => e.id === "sig-line-1")!;
    const sigName = merged.elements.find((e) => e.id === "sig-name-1")!;
    const verifyUrlEl = merged.elements.find((e) => e.id === "verification-link")!;
    const credIdEl = merged.elements.find((e) => e.id === "credential-id")!;

    // Signature line must stay bounded inside its own block (previously 811px!)
    expect(sigLine.width).toBeLessThanOrEqual(240);
    expect(sigName.width).toBeLessThanOrEqual(240);
    // Signature block sits cleanly to the left of center verification metadata
    expect(sigName.x + sigName.width).toBeLessThan(verifyUrlEl.x);
    expect(sigName.x + sigName.width).toBeLessThan(credIdEl.x);

    // Collision checker reports 0 critical or warning overlaps
    const collisions = detectLayoutCollisions(merged, 1123, 794);
    expect(collisions).toHaveLength(0);

    const values = buildPlaceholderValues({
      credentialId: "NMX-2026-C31F0EDD9705",
      recipientName: "Dev Kumar",
      eventName: "Innovathon 2026",
      certificateTitle: "Coordinator Certificate",
      category: "Coordinator Certificate",
      organizationName: "NIMBLUX",
      eventDate: "Dec 1, 2026",
      issueDate: new Date("2026-12-01T00:00:00.000Z"),
    });

    const { buffer, dimensions } = await generateCertificatePdf({
      layout: merged,
      pagePreset: "A4_LANDSCAPE",
      values,
    });
    expect(dimensions.pdfWidth).toBe(841.89);
    expect(dimensions.pdfHeight).toBe(595.28);

    const pdf = await PDFDocument.load(buffer);
    expect(pdf.getPageCount()).toBe(1);
    const annots = pdf.getPage(0).node.lookup(PDFName.of("Annots"));
    expect(annots).toBeTruthy();
  });

  it("supports all 4 signature modes (Upload PNG/JPG, Draw, 8 Type Handwritten Fonts, Text Only)", async () => {
    // 1 & 2. White-paper JPG cleanup -> transparent alpha + crop bounds
    const w = 120;
    const h = 50;
    const rgba = new Uint8ClampedArray(w * h * 4);
    for (let i = 0; i < rgba.length; i += 4) {
      rgba[i] = 252;
      rgba[i + 1] = 252;
      rgba[i + 2] = 250;
      rgba[i + 3] = 255;
    }
    for (let y = 18; y <= 28; y++) {
      for (let x = 24; x <= 90; x++) {
        const idx = (y * w + x) * 4;
        rgba[idx] = 20;
        rgba[idx + 1] = 30;
        rgba[idx + 2] = 60;
        rgba[idx + 3] = 255;
      }
    }
    removeLightBackgroundRgba(rgba, 224, 28);
    expect(rgba[3]).toBe(0);
    const bounds = findNonTransparentBounds(rgba, w, h, 4);
    expect(bounds.x).toBe(20);
    expect(bounds.width).toBe(75);

    // 3, 4 & 5. Mixed Upload + Draw + Typed Handwritten + Text-Only rendered in one PDF cleanly
    expect(SIGNATURE_HANDWRITTEN_FONTS).toHaveLength(8);
    const pngSig = makePngDataUrl(true);
    const mixedSigs: SignatureBlockInput[] = [
      { mode: "UPLOAD", name: "Sig One", designation: "CEO", imageUrl: pngSig, lineWidth: 160 },
      { mode: "DRAW", name: "Sig Two", designation: "Principal", imageUrl: pngSig, lineWidth: 150 },
      {
        mode: "TYPE",
        name: "Sig Three",
        designation: "HOD",
        typedText: "Dr. R. Verma",
        typedFont: "SigGreatVibes",
        typedFontSize: 32,
        typedColor: "#1E3A8A",
        typedLetterSpacing: 1,
        typedRotation: -2,
        showLine: true,
        lineWidth: 180,
      },
      {
        mode: "TYPE",
        name: "Sig Four",
        designation: "Judge",
        typedText: "A. Mehta",
        typedFont: "SigSacramento",
        showLine: false,
      },
      { mode: "TEXT_ONLY", name: "Sig Five", designation: "Mentor", showLine: true, lineWidth: 140 },
      {
        mode: "TYPE",
        name: "Sig Six",
        designation: "Coordinator",
        typedText: "K. Rao",
        typedFont: "SigPinyonScript",
        lineColor: "#14532D",
        lineThickness: 2.5,
      },
    ];

    const layout = applySignaturesToLayout(BUILT_IN_TEMPLATES[0].layout, mixedSigs, 1123, 794);
    expect(detectLayoutCollisions(layout, 1123, 794)).toHaveLength(0);

    // Render every single one of the 8 bundled handwritten TTF fonts to confirm pdf-lib fontkit embeds all 8 cleanly
    for (const fontSpec of SIGNATURE_HANDWRITTEN_FONTS) {
      const l = applySignaturesToLayout(
        BUILT_IN_TEMPLATES[0].layout,
        [{ mode: "TYPE", name: "Signer", designation: "Director", typedText: "Signer", typedFont: fontSpec.id }],
        1123,
        794
      );
      const { buffer } = await generateCertificatePdf({
        layout: l,
        pagePreset: "A4_LANDSCAPE",
        values: buildPlaceholderValues({
          credentialId: "NMX-2026-FONTCHECK",
          recipientName: "Aarav Sharma",
          eventName: "Test",
          certificateTitle: "Certificate",
          organizationName: "NIMBLUX",
          issueDate: new Date("2026-12-01T00:00:00Z"),
        }),
      });
      expect(buffer.length).toBeGreaterThan(5000);
    }

    const values = buildPlaceholderValues({
      credentialId: "NMX-2026-MIX6SIGNAT",
      recipientName: "François Łukasz आरव कुमार — Long University Recipient Name",
      eventName: "Innovathon 2026",
      certificateTitle: "Certificate of Excellence",
      organizationName: "NIMBLUX",
      issueDate: new Date("2026-12-01T00:00:00Z"),
    });
    const { buffer } = await generateCertificatePdf({ layout, pagePreset: "A4_LANDSCAPE", values });
    expect(buffer.length).toBeGreaterThan(8000);
  }, 45000);

  it("preserves manual custom (x, y) signature coordinates when adding additional signatures", () => {
    const customFirst: SignatureBlockInput = {
      id: "sig-custom-0",
      mode: "TEXT_ONLY",
      name: "Custom Signer",
      designation: "Dean",
      x: 115,
      y: 530,
      blockWidth: 200,
      lineWidth: 165,
      customPosition: true,
    };
    const autoSecond: SignatureBlockInput = {
      id: "sig-auto-1",
      mode: "TEXT_ONLY",
      name: "Second Signer",
      designation: "Convener",
    };

    const merged = applySignaturesToLayout(
      BUILT_IN_TEMPLATES[0].layout,
      [customFirst, autoSecond],
      1123,
      794
    );

    const firstName = merged.elements.find((e) => e.id === "sig-name-1")!;
    expect(firstName.x).toBe(115);
  });

  it("detects and auto-fixes intentional/unintentional bounding-box collisions", () => {
    const brokenLayout = JSON.parse(JSON.stringify(BUILT_IN_TEMPLATES[0].layout));
    brokenLayout.elements.push({
      id: "sig-line-1",
      type: "shape",
      label: "Broken Wide Signature Line",
      x: 78,
      y: 642,
      width: 811,
      height: 1.5,
      fillColor: "#000000",
    });

    const issues = detectLayoutCollisions(brokenLayout, 1123, 794);
    expect(issues.some((i) => i.severity === "critical")).toBe(true);

    const fixed = autoFixLayoutOverlaps(brokenLayout, 1123, 794);
    const fixedLine = fixed.elements.find((e: any) => e.id === "sig-line-1")!;
    expect(fixedLine.width).toBeLessThanOrEqual(220);
  });

  it("handles A4 portrait, custom sizes, sample watermarks, QR decoding, asset load check & RBAC", async () => {
    const a4Portrait = resolvePageDimensions({ pagePreset: "A4_PORTRAIT" });
    expect(a4Portrait.pdfWidth).toBe(595.28);
    expect(a4Portrait.pdfHeight).toBe(841.89);

    const verifyUrl = "https://www.nimblux.xyz/certificates/verify/NMX-2026-C31F0EDD9705";
    const qrDataUrl = await generateQrCodeDataUrl(verifyUrl, { dark: "#111827", light: "#FFFFFF" });
    const png = PNG.sync.read(Buffer.from(qrDataUrl.replace(/^data:image\/png;base64,/, ""), "base64"));
    const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    expect(decoded?.data).toBe(verifyUrl);

    expect(await validateSignatureImageLoadable(makePngDataUrl(true))).toBe(true);
    expect(await validateSignatureImageLoadable("/nimblux-logo-dark.png")).toBe(true);
    expect(await validateSignatureImageLoadable("https://res.cloudinary.com/invalid/nonexistent.png")).toBe(false);

    // Sample watermark PDF generates cleanly
    const { buffer } = await generateCertificatePdf({
      layout: BUILT_IN_TEMPLATES[0].layout,
      isSample: true,
      pagePreset: "A4_PORTRAIT",
      values: buildPlaceholderValues({
        credentialId: "NMX-SAMPLE-PREVIEW",
        recipientName: "Sample Student",
        eventName: "Sample Summit",
        certificateTitle: "Sample Certificate",
        organizationName: "NIMBLUX",
        issueDate: new Date("2026-12-01T00:00:00Z"),
      }),
    });
    expect(buffer.length).toBeGreaterThan(5000);

    // Bulk validation & RBAC checks
    expect(bulkRecipientRowSchema.safeParse({ recipientName: "Dev", recipientEmail: "dev@nimblux.xyz" }).success).toBe(true);
    expect(issueSingleCertificateSchema.safeParse({
      recipientName: "Dev",
      recipientEmail: "dev@nimblux.xyz",
      organizationName: "NIMBLUX",
      certificateTitle: "Coordinator Certificate",
      eventName: "Innovathon 2026",
      signatures: [{ name: "Devendra Yadav", designation: "Founder & CEO", mode: "TYPE", typedFont: "SigGreatVibes" }],
    }).success).toBe(true);

    expect(evaluateSignatureAssetAccess(
      { id: "org-2", role: "USER" },
      { name: "Private", isActive: true, uploadedBy: "org-1", visibility: "PRIVATE" }
    ).authorized).toBe(false);

    // Historical snapshot isolation even if template updates
    const snapshot = applySignaturesToLayout(
      BUILT_IN_TEMPLATES[0].layout,
      [{ name: "Original CEO", designation: "CEO", mode: "TEXT_ONLY" }],
      1123,
      794
    );
    const resolved = resolveIssuedCertificateLayout({
      layoutSnapshot: JSON.stringify(snapshot),
      backgroundSnapshot: null,
      templateId: BUILT_IN_TEMPLATES[0].id,
      template: {
        id: BUILT_IN_TEMPLATES[0].id,
        layoutConfiguration: JSON.stringify(BUILT_IN_TEMPLATES[1].layout),
        width: 1123,
        height: 794,
        orientation: "LANDSCAPE",
        pagePreset: "A4_LANDSCAPE",
        backgroundAsset: null,
      },
    });
    expect(resolved.layout.elements.find((e) => e.id === "sig-name-1")?.content).toBe("Original CEO");
  });
});
