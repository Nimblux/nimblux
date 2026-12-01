import { describe, it, expect } from "vitest";
import { PDFDocument, PDFName } from "pdf-lib";
import jsQR from "jsqr";
import { PNG } from "pngjs";
import {
  BUILT_IN_TEMPLATES,
  buildCategoryBodyStatement,
  buildSignatureBlockElements,
  formatIssuerHeader,
  formatTeamAndCollegeMetadata,
  resolvePageDimensions,
} from "@/lib/certificates/constants";
import { generateCertificatePdf, generateQrCodeDataUrl } from "@/lib/certificates/pdf";
import {
  buildPlaceholderValues,
  resolveIssuedCertificateLayout,
} from "@/lib/certificates/service";
import { safeDecodeURIComponent } from "@/lib/security";

describe("Unified Certificate Engine V3 — Regression & Fidelity Suite", () => {
  it("repairs NMX-2026-7446DDFE4882 wording, repeated NIMBLUX branding, and metadata formatting", () => {
    expect(formatIssuerHeader("NIMBLUX")).toBe("NIMBLUX  •  OFFICIAL VERIFIED CREDENTIAL");
    expect(formatIssuerHeader("Google DSC")).toBe("GOOGLE DSC  •  VERIFIED VIA NIMBLUX");

    const stmt = buildCategoryBodyStatement({
      category: "Certificate of Participation",
      recipientName: "Dev Kumar",
      eventName: "Innovathon 2026",
      achievement: "Participant",
    });
    expect(stmt).toBe(
      "This certificate is awarded to Dev Kumar for successfully participating in Innovathon 2026."
    );
    expect(stmt).not.toContain("for Participant in");

    const meta = formatTeamAndCollegeMetadata({
      teamName: "Dominator",
      collegeName: "FET Agra College",
    });
    expect(meta).toBe("Team: Dominator   •   Institution: FET Agra College");
  });

  it("handles winner, achievement, appreciation, and completion category sentences", () => {
    expect(
      buildCategoryBodyStatement({
        category: "Winner Certificate",
        recipientName: "Ananya",
        eventName: "ORVIX 2026",
        rank: "1st Place",
      })
    ).toContain("securing 1st Place in ORVIX 2026");

    expect(
      buildCategoryBodyStatement({
        category: "Certificate of Appreciation",
        recipientName: "Rohan",
        eventName: "ORVIX 2026",
      })
    ).toContain("valuable contribution and dedication to ORVIX 2026");

    expect(
      buildCategoryBodyStatement({
        category: "Certificate of Completion",
        recipientName: "Meera",
        eventName: "Systems Bootcamp",
      })
    ).toContain("successfully completing Systems Bootcamp");
  });

  it("decodes generated QR code and matches exact verification URL", async () => {
    const expectedUrl = "https://www.nimblux.xyz/certificates/verify/NMX-2026-7446DDFE4882";
    const dataUrl = await generateQrCodeDataUrl(expectedUrl);
    const base64 = dataUrl.replace(/^data:image\/png;base64,/, "");
    const png = PNG.sync.read(Buffer.from(base64, "base64"));
    const decoded = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
    expect(decoded?.data).toBe(expectedUrl);
  });

  it("embeds clickable verification hyperlink annotations and exact A4/Letter/Custom dimensions", async () => {
    const values = buildPlaceholderValues({
      credentialId: "NMX-2026-7446DDFE4882",
      recipientName: "Dev Kumar",
      eventName: "Innovathon 2026",
      certificateTitle: "Certificate of Participation",
      category: "Certificate of Participation",
      organizationName: "NIMBLUX",
      achievement: "Participant",
      teamName: "Dominator",
      collegeName: "FET Agra College",
      issueDate: new Date("2026-12-01T00:00:00.000Z"),
      signatoryName: "NIMBLUX Director",
      signatoryDesignation: "Program Organizer",
    });

    const { buffer, dimensions } = await generateCertificatePdf({
      layout: BUILT_IN_TEMPLATES[0].layout,
      pagePreset: "A4_LANDSCAPE",
      values,
    });

    expect(dimensions.pdfWidth).toBe(841.89);
    expect(dimensions.pdfHeight).toBe(595.28);

    const parsedDoc = await PDFDocument.load(buffer);
    const page = parsedDoc.getPages()[0];
    expect(Math.round(page.getWidth())).toBe(842);
    expect(Math.round(page.getHeight())).toBe(595);

    const annots = page.node.Annots();
    expect(annots).toBeDefined();
    expect(annots!.size()).toBeGreaterThanOrEqual(2); // QR block link + text verification link

    // Also test US Letter Portrait dimensions
    const letterRes = resolvePageDimensions({ pagePreset: "LETTER_PORTRAIT" });
    expect(letterRes.pdfWidth).toBe(612);
    expect(letterRes.pdfHeight).toBe(792);
  });

  it("embeds custom PNG and vector PDF backgrounds and multi-signature PNGs cleanly", async () => {
    // Minimal 1x1 PNG data URI
    const samplePng = new PNG({ width: 4, height: 4 });
    samplePng.data.fill(240);
    const pngBase64 = `data:image/png;base64,${PNG.sync.write(samplePng).toString("base64")}`;

    // Custom vector PDF background data URI
    const bgPdfDoc = await PDFDocument.create();
    const bgPage = bgPdfDoc.addPage([841.89, 595.28]);
    bgPage.drawText("CUSTOM TEMPLATE BACKGROUND", { x: 40, y: 520, size: 16 });
    const bgPdfBase64 = `data:application/pdf;base64,${Buffer.from(await bgPdfDoc.save()).toString("base64")}`;

    const customLayout = JSON.parse(JSON.stringify(BUILT_IN_TEMPLATES[0].layout));
    customLayout.elements.push(
      ...buildSignatureBlockElements(
        [
          { name: "Alice Lead", designation: "Director", imageUrl: pngBase64 },
          { name: "Bob Dean", designation: "Principal", imageUrl: pngBase64 },
        ],
        {
          canvasWidth: 1123,
          canvasHeight: 794,
          titleColor: "#111827",
          mutedColor: "#4B5563",
          accentColor: "#9A6B21",
        }
      )
    );

    const values = buildPlaceholderValues({
      credentialId: "NMX-2026-CUSTOMBG01",
      recipientName: "Ananya Rao",
      eventName: "Design Summit",
      certificateTitle: "Certificate of Excellence",
      organizationName: "ACM Chapter",
      issueDate: new Date("2026-12-01T00:00:00.000Z"),
    });

    const pngBgOut = await generateCertificatePdf({
      layout: customLayout,
      backgroundAsset: pngBase64,
      values,
    });
    expect(pngBgOut.buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");

    const pdfBgOut = await generateCertificatePdf({
      layout: customLayout,
      backgroundAsset: bgPdfBase64,
      values,
    });
    expect(pdfBgOut.buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
  });

  it("renders long names, Latin diacritics, and Devanagari Unicode names cleanly without WinAnsi failure", async () => {
    const values = buildPlaceholderValues({
      credentialId: "NMX-2026-UNICODE0001",
      recipientName: "Dr. Venkatanarasimharajuvaripeta José Łukasz देव कुमार",
      eventName: "Global AI & Systems Hackathon 2026",
      certificateTitle: "Certificate of Excellence",
      organizationName: "NIMBLUX",
      issueDate: new Date("2026-12-01T00:00:00.000Z"),
    });

    const { buffer } = await generateCertificatePdf({
      layout: BUILT_IN_TEMPLATES[0].layout,
      values,
    });
    expect(buffer.subarray(0, 5).toString("ascii")).toBe("%PDF-");
    expect(buffer.length).toBeGreaterThan(10000);
  });

  it("preserves issued certificate layout snapshot even after source template is edited", () => {
    const frozenLayout = JSON.parse(JSON.stringify(BUILT_IN_TEMPLATES[0].layout));
    frozenLayout.backgroundColor = "#FFFDF5";

    const mutatedTemplate = {
      id: "tpl-minimal-professional-white",
      layoutConfiguration: JSON.stringify({
        ...BUILT_IN_TEMPLATES[3].layout,
        backgroundColor: "#000000",
      }),
      backgroundAsset: "https://example.com/new-bg.png",
      width: 794,
      height: 1123,
      orientation: "PORTRAIT",
      pagePreset: "A4_PORTRAIT",
    };

    const resolved = resolveIssuedCertificateLayout({
      templateId: mutatedTemplate.id,
      layoutSnapshot: JSON.stringify(frozenLayout),
      backgroundSnapshot: null,
      canvasWidth: 1123,
      canvasHeight: 794,
      orientation: "LANDSCAPE",
      pagePreset: "A4_LANDSCAPE",
      template: mutatedTemplate,
    });

    expect(resolved.layout.backgroundColor).toBe("#FFFDF5");
    expect(resolved.width).toBe(1123);
    expect(resolved.height).toBe(794);
    expect(resolved.orientation).toBe("LANDSCAPE");
  });

  it("safely decodes malformed URL components without throwing URIError", () => {
    expect(safeDecodeURIComponent("NMX-2026-7446DDFE4882")).toBe("NMX-2026-7446DDFE4882");
    expect(safeDecodeURIComponent("%E0%A4%A")).toBe("%E0%A4%A");
    expect(safeDecodeURIComponent("%ZZ")).toBe("%ZZ");
  });
});
