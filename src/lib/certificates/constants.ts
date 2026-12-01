export const CERTIFICATE_CATEGORIES = [
  "Certificate of Participation",
  "Certificate of Achievement",
  "Certificate of Appreciation",
  "Certificate of Excellence",
  "Certificate of Completion",
  "Winner Certificate",
  "Runner-up Certificate",
  "Finalist Certificate",
  "Campus Ambassador Certificate",
  "Volunteer Certificate",
  "Coordinator Certificate",
  "Mentor Certificate",
  "Judge Certificate",
  "Internship Certificate",
  "Custom Certificate",
] as const;

export const CERTIFICATE_PLACEHOLDERS = [
  "{{recipient_name}}",
  "{{event_name}}",
  "{{certificate_title}}",
  "{{body_statement}}",
  "{{achievement}}",
  "{{team_name}}",
  "{{rank}}",
  "{{college_name}}",
  "{{metadata_line}}",
  "{{organization_name}}",
  "{{issuer_header}}",
  "{{event_date}}",
  "{{issue_date}}",
  "{{credential_id}}",
  "{{verification_url}}",
  "{{qr_code}}",
  "{{organizer_name}}",
  "{{signatory_name}}",
  "{{signatory_designation}}",
  "{{custom_message}}",
] as const;

export type PagePresetKey =
  | "A4_LANDSCAPE"
  | "A4_PORTRAIT"
  | "LETTER_LANDSCAPE"
  | "LETTER_PORTRAIT"
  | "CUSTOM";

export interface PageDimensionsSpec {
  preset: PagePresetKey;
  label: string;
  orientation: "LANDSCAPE" | "PORTRAIT";
  canvasWidth: number; // 96 DPI canonical CSS/editor pixels
  canvasHeight: number;
  pdfWidth: number; // 72 DPI exact PDF points
  pdfHeight: number;
}

export const PAGE_PRESETS: Record<Exclude<PagePresetKey, "CUSTOM">, PageDimensionsSpec> = {
  A4_LANDSCAPE: {
    preset: "A4_LANDSCAPE",
    label: "A4 Landscape (841.89 × 595.28 pt)",
    orientation: "LANDSCAPE",
    canvasWidth: 1123,
    canvasHeight: 794,
    pdfWidth: 841.89,
    pdfHeight: 595.28,
  },
  A4_PORTRAIT: {
    preset: "A4_PORTRAIT",
    label: "A4 Portrait (595.28 × 841.89 pt)",
    orientation: "PORTRAIT",
    canvasWidth: 794,
    canvasHeight: 1123,
    pdfWidth: 595.28,
    pdfHeight: 841.89,
  },
  LETTER_LANDSCAPE: {
    preset: "LETTER_LANDSCAPE",
    label: "US Letter Landscape (792 × 612 pt)",
    orientation: "LANDSCAPE",
    canvasWidth: 1056,
    canvasHeight: 816,
    pdfWidth: 792,
    pdfHeight: 612,
  },
  LETTER_PORTRAIT: {
    preset: "LETTER_PORTRAIT",
    label: "US Letter Portrait (612 × 792 pt)",
    orientation: "PORTRAIT",
    canvasWidth: 816,
    canvasHeight: 1056,
    pdfWidth: 612,
    pdfHeight: 792,
  },
};

export function resolvePageDimensions(params: {
  pagePreset?: string | null;
  orientation?: string | null;
  width?: number | null;
  height?: number | null;
}): PageDimensionsSpec {
  const presetKey = (params.pagePreset || "") as PagePresetKey;
  if (presetKey && presetKey !== "CUSTOM" && PAGE_PRESETS[presetKey]) {
    return PAGE_PRESETS[presetKey];
  }

  const w = params.width && params.width >= 300 ? params.width : 1123;
  const h = params.height && params.height >= 300 ? params.height : 794;

  // Match canonical A4 or US Letter ratios cleanly
  if (w === 1123 && h === 794) return PAGE_PRESETS.A4_LANDSCAPE;
  if (w === 794 && h === 1123) return PAGE_PRESETS.A4_PORTRAIT;
  if (w === 1056 && h === 816) return PAGE_PRESETS.LETTER_LANDSCAPE;
  if (w === 816 && h === 1056) return PAGE_PRESETS.LETTER_PORTRAIT;

  const isPortrait = params.orientation === "PORTRAIT" || h > w;
  return {
    preset: "CUSTOM",
    label: `Custom (${w} × ${h} px)`,
    orientation: isPortrait ? "PORTRAIT" : "LANDSCAPE",
    canvasWidth: w,
    canvasHeight: h,
    pdfWidth: Number(((w * 72) / 96).toFixed(2)),
    pdfHeight: Number(((h * 72) / 96).toFixed(2)),
  };
}

export type SignatureFontId =
  | "SigGreatVibes"
  | "SigSacramento"
  | "SigPacifico"
  | "SigAllura"
  | "SigAlexBrush"
  | "SigSatisfy"
  | "SigParisienne"
  | "SigPinyonScript";

export interface SignatureFontOption {
  id: SignatureFontId;
  label: string;
  ttfFile: string;
  license: string;
}

export const SIGNATURE_HANDWRITTEN_FONTS: SignatureFontOption[] = [
  { id: "SigGreatVibes", label: "Great Vibes", ttfFile: "GreatVibes-Regular.ttf", license: "OFL-1.1" },
  { id: "SigSacramento", label: "Sacramento", ttfFile: "Sacramento-Regular.ttf", license: "OFL-1.1" },
  { id: "SigAllura", label: "Allura", ttfFile: "Allura-Regular.ttf", license: "OFL-1.1" },
  { id: "SigAlexBrush", label: "Alex Brush", ttfFile: "AlexBrush-Regular.ttf", license: "OFL-1.1" },
  { id: "SigParisienne", label: "Parisienne", ttfFile: "Parisienne-Regular.ttf", license: "OFL-1.1" },
  { id: "SigPinyonScript", label: "Pinyon Script", ttfFile: "PinyonScript-Regular.ttf", license: "OFL-1.1" },
  { id: "SigPacifico", label: "Pacifico", ttfFile: "Pacifico-Regular.ttf", license: "OFL-1.1" },
  { id: "SigSatisfy", label: "Satisfy", ttfFile: "Satisfy-Regular.ttf", license: "Apache-2.0" },
];

export type CertificateElementType = "text" | "qr" | "image" | "shape";

export interface CertificateElement {
  id: string;
  type: CertificateElementType;
  label?: string;
  blockId?: string;
  content?: string; // supports {{placeholders}}
  src?: string; // supports URL or {{organization_logo}} / {{signature_1_image}} placeholders
  x: number; // 96 DPI canonical canvas top-left X
  y: number; // 96 DPI canonical canvas top-left Y
  width: number;
  height: number;
  rotation?: number; // degrees clockwise
  locked?: boolean;
  hidden?: boolean;
  allowOverlap?: boolean;
  fontFamily?: "Helvetica" | "Times" | "Courier" | "Sans" | "Serif" | "Mono" | SignatureFontId;
  fontSize?: number;
  minFontSize?: number;
  autoFit?: boolean;
  fontWeight?: "normal" | "bold";
  color?: string;
  bgColor?: string;
  textAlign?: "left" | "center" | "right";
  lineHeight?: number;
  letterSpacing?: number;
  fillColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  objectFit?: "contain" | "cover";
  cropZoom?: number;
  aspectLocked?: boolean;
  opacity?: number;
  zIndex?: number;
  href?: string;
}

export interface CertificateLayoutConfig {
  backgroundColor: string;
  backgroundImage?: string;
  borderColor: string;
  borderWidth: number;
  innerBorderColor?: string;
  accentColor: string;
  isDarkTheme?: boolean;
  showQrLabel?: boolean;
  signaturePreset?: SignatureLayoutPreset;
  elements: CertificateElement[];
}

export interface BuiltInTemplatePreset {
  id: string;
  name: string;
  description: string;
  category: string;
  orientation: "LANDSCAPE" | "PORTRAIT";
  pagePreset: PagePresetKey;
  width: number;
  height: number;
  layout: CertificateLayoutConfig;
}

export type SignatureMode = "UPLOAD" | "DRAW" | "TYPE" | "TEXT_ONLY";
export type SignatureLayoutPreset =
  | "AUTO"
  | "SINGLE_LEFT"
  | "SINGLE_CENTER"
  | "SINGLE_RIGHT"
  | "CUSTOM";

export interface SignatureBlockInput {
  id?: string;
  mode?: SignatureMode;
  assetId?: string | null;
  imageUrl?: string | null;
  typedText?: string | null;
  typedFont?: SignatureFontId | null;
  typedFontSize?: number;
  typedColor?: string;
  typedLetterSpacing?: number;
  typedRotation?: number;
  typedOpacity?: number;
  name: string;
  designation: string;
  organization?: string | null;
  // Position & block sizing (preserved when additional signatories are added)
  x?: number;
  y?: number;
  blockWidth?: number;
  align?: "left" | "center" | "right";
  customPosition?: boolean;
  // Signature graphic / line / typography tuning
  width?: number;
  height?: number;
  rotation?: number;
  opacity?: number;
  showLine?: boolean;
  lineWidth?: number;
  lineThickness?: number;
  lineColor?: string;
  fontSize?: number;
  nameFontWeight?: "normal" | "bold";
  designationFontSize?: number;
  organizationFontSize?: number;
  color?: string;
  spacing?: number;
  zIndex?: number;
  visible?: boolean;
}

/**
 * Generates clean, category-aware formal wording without awkward phrases such as
 * "for Participant in Event".
 */
export function buildCategoryBodyStatement(params: {
  category: string;
  recipientName: string;
  eventName: string;
  achievement?: string | null;
  rank?: string | null;
  customMessage?: string | null;
}): string {
  const cat = (params.category || "").toLowerCase();
  const recipient = params.recipientName.trim();
  const event = params.eventName.trim();
  const rawAchievement = (params.achievement || "").trim();
  const isGenericRoleOnly =
    !rawAchievement ||
    /^(participant|participation|attendee|attended|member|completed|completion)$/i.test(rawAchievement);
  const rankOrAchievement =
    (params.rank || "").trim() ||
    (!isGenericRoleOnly ? rawAchievement : "a winning distinction");

  let sentence = "";
  if (cat.includes("winner") || cat.includes("runner") || cat.includes("finalist")) {
    sentence = `This certificate is awarded to ${recipient} for securing ${rankOrAchievement} in ${event}.`;
  } else if (
    cat.includes("appreciation") ||
    cat.includes("volunteer") ||
    cat.includes("coordinator") ||
    cat.includes("mentor") ||
    cat.includes("judge")
  ) {
    sentence = `This certificate is presented to ${recipient} in recognition of their valuable contribution and dedication to ${event}.`;
  } else if (cat.includes("completion") || cat.includes("internship")) {
    sentence = `This certificate is awarded to ${recipient} for successfully completing ${event}.`;
  } else if (cat.includes("achievement") || cat.includes("excellence")) {
    sentence = isGenericRoleOnly
      ? `This certificate is awarded to ${recipient} in recognition of outstanding achievement in ${event}.`
      : `This certificate is awarded to ${recipient} in recognition of outstanding achievement (${rawAchievement}) in ${event}.`;
  } else if (cat.includes("ambassador")) {
    sentence = `This certificate is awarded to ${recipient} for successfully serving as a Campus Ambassador for ${event}.`;
  } else if (cat.includes("participation")) {
    sentence = isGenericRoleOnly
      ? `This certificate is awarded to ${recipient} for successfully participating in ${event}.`
      : `This certificate is awarded to ${recipient} for successfully participating in ${event} — ${rawAchievement}.`;
  } else {
    sentence = isGenericRoleOnly
      ? `This certificate is awarded to ${recipient} in recognition of active participation in ${event}.`
      : `This certificate is awarded to ${recipient} for ${rawAchievement} in ${event}.`;
  }

  const custom = (params.customMessage || "").trim();
  return custom ? `${sentence} ${custom}` : sentence;
}

export function formatIssuerHeader(organizationName: string): string {
  const org = (organizationName || "NIMBLUX").trim();
  if (/nimblux/i.test(org)) {
    return "NIMBLUX  •  OFFICIAL VERIFIED CREDENTIAL";
  }
  return `${org.toUpperCase()}  •  VERIFIED VIA NIMBLUX`;
}

export function formatTeamAndCollegeMetadata(params: {
  rank?: string | null;
  teamName?: string | null;
  collegeName?: string | null;
  participantRole?: string | null;
}): string {
  const parts: string[] = [];
  if (params.participantRole?.trim()) parts.push(`Role: ${params.participantRole.trim()}`);
  if (params.rank?.trim()) parts.push(params.rank.trim());
  if (params.teamName?.trim()) {
    const t = params.teamName.trim();
    parts.push(/^team\s+/i.test(t) ? t : `Team: ${t}`);
  }
  if (params.collegeName?.trim()) parts.push(`Institution: ${params.collegeName.trim()}`);
  return parts.join("   •   ");
}

function createStandardElements(opts: {
  titleColor: string;
  bodyColor: string;
  nameColor: string;
  accentColor: string;
  mutedColor: string;
  surfaceTint?: string;
  isDarkTheme?: boolean;
  defaultTitle?: string;
  logoPath?: string;
}): CertificateElement[] {
  const logoSrc = opts.logoPath || (opts.isDarkTheme ? "/nimblux-logo-white.png" : "/nimblux-logo-dark.png");

  const elements: CertificateElement[] = [];

  if (opts.surfaceTint) {
    elements.push({
      id: "top-accent-band",
      type: "shape",
      label: "Header Accent Band",
      x: 28,
      y: 28,
      width: 1067,
      height: 10,
      fillColor: opts.surfaceTint,
      zIndex: 1,
    });
  }

  elements.push(
    {
      id: "brand-logo",
      type: "image",
      label: "Organization Logo",
      src: logoSrc,
      x: 501,
      y: 48,
      width: 121,
      height: 36,
      objectFit: "contain",
      zIndex: 2,
    },
    {
      id: "brand-header",
      type: "text",
      label: "Issuer Header",
      content: "{{issuer_header}}",
      x: 112,
      y: 94,
      width: 900,
      height: 24,
      fontFamily: "Mono",
      fontSize: 11,
      fontWeight: "bold",
      color: opts.accentColor,
      textAlign: "center",
      letterSpacing: 2.5,
      zIndex: 3,
    },
    {
      id: "cert-title",
      type: "text",
      label: "Certificate Title",
      content: opts.defaultTitle || "{{certificate_title}}",
      x: 92,
      y: 132,
      width: 940,
      height: 52,
      fontFamily: "Serif",
      fontSize: 38,
      minFontSize: 22,
      autoFit: true,
      fontWeight: "bold",
      color: opts.titleColor,
      textAlign: "center",
      zIndex: 4,
    },
    {
      id: "presented-to",
      type: "text",
      label: "Subtitle",
      content: "THIS CREDENTIAL IS PROUDLY PRESENTED TO",
      x: 162,
      y: 204,
      width: 800,
      height: 22,
      fontFamily: "Sans",
      fontSize: 11,
      fontWeight: "bold",
      color: opts.mutedColor,
      textAlign: "center",
      letterSpacing: 2,
      zIndex: 4,
    },
    {
      id: "recipient-name",
      type: "text",
      label: "Recipient Name",
      content: "{{recipient_name}}",
      x: 92,
      y: 238,
      width: 940,
      height: 62,
      fontFamily: "Serif",
      fontSize: 44,
      minFontSize: 24,
      autoFit: true,
      fontWeight: "bold",
      color: opts.nameColor,
      textAlign: "center",
      zIndex: 5,
    },
    {
      id: "divider-line",
      type: "shape",
      label: "Accent Rule",
      x: 382,
      y: 312,
      width: 360,
      height: 2,
      fillColor: opts.accentColor,
      zIndex: 5,
    },
    {
      id: "achievement-copy",
      type: "text",
      label: "Formal Statement",
      content: "{{body_statement}}",
      x: 142,
      y: 334,
      width: 840,
      height: 82,
      fontFamily: "Sans",
      fontSize: 16,
      minFontSize: 11,
      autoFit: true,
      fontWeight: "normal",
      color: opts.bodyColor,
      textAlign: "center",
      lineHeight: 1.5,
      zIndex: 6,
    },
    {
      id: "team-rank",
      type: "text",
      label: "Team & Institution Metadata",
      content: "{{metadata_line}}",
      x: 112,
      y: 428,
      width: 900,
      height: 30,
      fontFamily: "Sans",
      fontSize: 13,
      fontWeight: "bold",
      color: opts.accentColor,
      textAlign: "center",
      zIndex: 7,
    },
    {
      id: "event-date-line",
      type: "text",
      label: "Event Date",
      content: "Event Date: {{event_date}}",
      x: 262,
      y: 462,
      width: 600,
      height: 22,
      fontFamily: "Sans",
      fontSize: 12,
      fontWeight: "normal",
      color: opts.mutedColor,
      textAlign: "center",
      zIndex: 7,
    },
    {
      id: "signature-1-image",
      type: "image",
      label: "Signatory Signature Image",
      src: "{{signature_1_image}}",
      x: 142,
      y: 526,
      width: 180,
      height: 52,
      objectFit: "contain",
      zIndex: 8,
    },
    {
      id: "signature-line",
      type: "shape",
      label: "Signature Rule",
      x: 102,
      y: 584,
      width: 260,
      height: 1.5,
      fillColor: opts.accentColor,
      opacity: 0.7,
      zIndex: 8,
    },
    {
      id: "signatory-name",
      type: "text",
      label: "Signatory Name",
      content: "{{signatory_name}}",
      x: 92,
      y: 594,
      width: 280,
      height: 26,
      fontFamily: "Serif",
      fontSize: 17,
      fontWeight: "bold",
      color: opts.titleColor,
      textAlign: "center",
      zIndex: 8,
    },
    {
      id: "signatory-role",
      type: "text",
      label: "Signatory Designation",
      content: "{{signatory_designation}}",
      x: 92,
      y: 622,
      width: 280,
      height: 22,
      fontFamily: "Sans",
      fontSize: 11.5,
      fontWeight: "normal",
      color: opts.mutedColor,
      textAlign: "center",
      zIndex: 8,
    },
    {
      id: "issue-date",
      type: "text",
      label: "Issue Date",
      content: "Issued on {{issue_date}}",
      x: 412,
      y: 588,
      width: 300,
      height: 22,
      fontFamily: "Sans",
      fontSize: 13,
      fontWeight: "bold",
      color: opts.titleColor,
      textAlign: "center",
      zIndex: 8,
    },
    {
      id: "credential-id",
      type: "text",
      label: "Credential ID",
      content: "ID: {{credential_id}}",
      x: 392,
      y: 616,
      width: 340,
      height: 20,
      fontFamily: "Mono",
      fontSize: 11,
      fontWeight: "bold",
      color: opts.accentColor,
      textAlign: "center",
      zIndex: 8,
    },
    {
      id: "verification-link",
      type: "text",
      label: "Verification Link",
      content: "Verify: {{verification_url}}",
      x: 342,
      y: 642,
      width: 440,
      height: 18,
      fontFamily: "Sans",
      fontSize: 9.5,
      fontWeight: "normal",
      color: opts.mutedColor,
      textAlign: "center",
      href: "{{verification_url}}",
      zIndex: 8,
    },
    {
      id: "qr-code",
      type: "qr",
      label: "Verification QR",
      content: "{{verification_url}}",
      x: 890,
      y: 540,
      width: 112,
      height: 112,
      href: "{{verification_url}}",
      zIndex: 9,
    },
    {
      id: "verify-caption",
      type: "text",
      label: "Verify Caption",
      content: "Scan to verify",
      x: 876,
      y: 658,
      width: 140,
      height: 18,
      fontFamily: "Mono",
      fontSize: 9.5,
      fontWeight: "normal",
      color: opts.mutedColor,
      textAlign: "center",
      href: "{{verification_url}}",
      zIndex: 9,
    }
  );

  return elements;
}

/**
 * Generates bounded, collision-safe elements for 0 to 6 customizable signature blocks.
 * Root cause fix for NMX-2026-C31F0EDD9705:
 *  - Signature block width and signature rule width are ALWAYS bounded per block (never stretched across usableW).
 *  - Supports independent modes: UPLOAD, DRAW, TYPE (8 bundled handwritten fonts), and TEXT_ONLY.
 *  - Preserves explicit manual (x, y) coordinates so adding new signatories never overwrites custom placements.
 */
export function buildSignatureBlockElements(
  signatures: SignatureBlockInput[],
  opts: {
    canvasWidth: number;
    canvasHeight: number;
    titleColor: string;
    mutedColor: string;
    accentColor: string;
    preset?: SignatureLayoutPreset;
  }
): CertificateElement[] {
  const valid = signatures.filter((s) => s.visible !== false && s.name?.trim());
  if (valid.length === 0) return [];
  const count = Math.min(6, valid.length);
  const preset = opts.preset || "AUTO";

  // 1-row for 1..3 signatures; 2-row compact grid for 4..6
  const cols = count <= 3 ? count : count === 4 ? 2 : 3;
  const rows = Math.ceil(count / cols);

  const marginX = 68;
  const reservedRightW = count === 1 && preset === "SINGLE_CENTER" ? 260 : 255;
  const usableW = Math.max(420, opts.canvasWidth - marginX - reservedRightW);
  const cellW = Math.floor(usableW / cols);
  const rowHeight = rows === 1 ? 124 : 98;
  const startY = rows === 1 ? opts.canvasHeight - 218 : opts.canvasHeight - 252;

  const elements: CertificateElement[] = [];

  valid.slice(0, 6).forEach((sig, idx) => {
    const blockId = sig.id || `sig-block-${idx}`;
    const hasCustomPos =
      Boolean(sig.customPosition) ||
      (typeof sig.x === "number" && typeof sig.y === "number");

    // Strictly clamp block width so 1 signature never stretches across the full certificate!
    const defaultBlockW =
      count === 1 ? 236 : Math.min(220, Math.max(150, cellW - 16));
    const blockW = Math.max(
      120,
      Math.min(360, sig.blockWidth || defaultBlockW)
    );

    let blockX: number;
    let yBase: number;

    if (hasCustomPos) {
      blockX = Math.max(
        28,
        Math.min(opts.canvasWidth - blockW - 28, Math.round(sig.x ?? marginX))
      );
      yBase = Math.max(
        28,
        Math.min(opts.canvasHeight - 95, Math.round(sig.y ?? opts.canvasHeight - 210))
      );
    } else if (count === 1) {
      yBase = opts.canvasHeight - 214;
      if (preset === "SINGLE_CENTER") {
        blockX = Math.round((opts.canvasWidth - blockW) / 2);
      } else if (preset === "SINGLE_RIGHT") {
        blockX = Math.max(marginX, opts.canvasWidth - 260 - blockW - 24);
      } else {
        // Default crisp bottom-left slot (x: 72..308), zero overlap with center metadata (342..782) & right QR (890)
        blockX = 72;
      }
    } else {
      const colIdx = idx % cols;
      const rowIdx = Math.floor(idx / cols);
      const cellX = marginX + colIdx * cellW;
      blockX = cellX + Math.round((cellW - blockW) / 2);
      yBase = startY + rowIdx * rowHeight;
    }

    const mode: SignatureMode =
      sig.mode ||
      (sig.typedText && sig.typedFont
        ? "TYPE"
        : sig.imageUrl
        ? "UPLOAD"
        : "TEXT_ONLY");

    const imgW = Math.min(
      blockW - 12,
      Math.max(48, sig.width || (rows === 1 ? 156 : 112))
    );
    const imgH = Math.max(20, Math.min(120, sig.height || (rows === 1 ? 48 : 34)));
    const yLine = yBase + imgH + 6;
    const spacing = sig.spacing ?? 6;
    const textColor = sig.color || opts.titleColor;
    const nameSize = sig.fontSize || (rows === 2 ? 12 : count >= 3 ? 13 : 15);
    const desigSize =
      sig.designationFontSize || Math.max(8.5, Math.round((nameSize - 3.5) * 10) / 10);
    const orgSize = sig.organizationFontSize || Math.max(8, desigSize - 0.5);
    const align = sig.align || "center";
    const zBase = sig.zIndex || 10;
    const alignedGraphicX =
      align === "left"
        ? blockX + 4
        : align === "right"
        ? blockX + blockW - imgW - 4
        : blockX + Math.round((blockW - imgW) / 2);

    if ((mode === "UPLOAD" || mode === "DRAW") && sig.imageUrl) {
      elements.push({
        id: `sig-img-${idx + 1}`,
        blockId,
        type: "image",
        label: `Signature ${idx + 1}: ${sig.name.trim()}`,
        src: sig.imageUrl,
        x: alignedGraphicX,
        y: yBase,
        width: imgW,
        height: imgH,
        rotation: sig.rotation || 0,
        opacity: sig.opacity ?? 1,
        objectFit: "contain",
        aspectLocked: true,
        zIndex: zBase,
      });
    } else if (mode === "TYPE") {
      const displaySigText = (sig.typedText || sig.name).trim();
      const typedFont: SignatureFontId = sig.typedFont || "SigGreatVibes";
      const typedSize = sig.typedFontSize || (rows === 2 ? 26 : 32);
      elements.push({
        id: `sig-typed-${idx + 1}`,
        blockId,
        type: "text",
        label: `Typed Signature ${idx + 1}: ${sig.name.trim()}`,
        content: displaySigText,
        x: alignedGraphicX,
        y: yBase + Math.max(0, Math.round((imgH - typedSize * 1.15) / 2)),
        width: imgW + 24 > blockW ? blockW : imgW + 24,
        height: Math.max(26, imgH),
        fontFamily: typedFont,
        fontSize: typedSize,
        minFontSize: 14,
        autoFit: true,
        fontWeight: "normal",
        color: sig.typedColor || textColor,
        letterSpacing: sig.typedLetterSpacing ?? 0.5,
        rotation: sig.typedRotation ?? sig.rotation ?? 0,
        opacity: sig.typedOpacity ?? sig.opacity ?? 1,
        textAlign: align,
        zIndex: zBase,
      });
    }

    if (sig.showLine !== false) {
      const clampedLineW = Math.min(
        blockW,
        Math.max(70, sig.lineWidth ?? Math.round(blockW * 0.82))
      );
      const lineX =
        align === "left"
          ? blockX + 4
          : align === "right"
          ? blockX + blockW - clampedLineW - 4
          : blockX + Math.round((blockW - clampedLineW) / 2);

      elements.push({
        id: `sig-line-${idx + 1}`,
        blockId,
        type: "shape",
        label: `Signature Line ${idx + 1}`,
        x: lineX,
        y: yLine,
        width: clampedLineW,
        height: Math.max(0.5, Math.min(6, sig.lineThickness ?? 1.5)),
        fillColor: sig.lineColor || opts.accentColor,
        opacity: 0.78,
        zIndex: zBase,
      });
    }

    elements.push({
      id: `sig-name-${idx + 1}`,
      blockId,
      type: "text",
      label: `Signatory Name ${idx + 1}`,
      content: sig.name.trim(),
      x: blockX,
      y: yLine + spacing,
      width: blockW,
      height: Math.round(nameSize * 1.45),
      fontFamily: "Serif",
      fontSize: nameSize,
      minFontSize: 9,
      autoFit: true,
      fontWeight: sig.nameFontWeight || "bold",
      color: textColor,
      textAlign: align,
      opacity: sig.opacity ?? 1,
      zIndex: zBase,
    });

    if (sig.designation?.trim()) {
      elements.push({
        id: `sig-desig-${idx + 1}`,
        blockId,
        type: "text",
        label: `Signatory Role ${idx + 1}`,
        content: sig.designation.trim(),
        x: blockX,
        y: yLine + spacing + Math.round(nameSize * 1.4),
        width: blockW,
        height: Math.round(desigSize * 1.45),
        fontFamily: "Sans",
        fontSize: desigSize,
        fontWeight: "normal",
        color: sig.color || opts.mutedColor,
        textAlign: align,
        opacity: sig.opacity ?? 1,
        zIndex: zBase,
      });
    }

    if (sig.organization?.trim()) {
      elements.push({
        id: `sig-org-${idx + 1}`,
        blockId,
        type: "text",
        label: `Signatory Organization ${idx + 1}`,
        content: sig.organization.trim(),
        x: blockX,
        y:
          yLine +
          spacing +
          Math.round(nameSize * 1.4) +
          (sig.designation?.trim() ? Math.round(desigSize * 1.35) : 0),
        width: blockW,
        height: Math.round(orgSize * 1.4),
        fontFamily: "Sans",
        fontSize: orgSize,
        fontWeight: "normal",
        color: sig.color || opts.mutedColor,
        textAlign: align,
        opacity: sig.opacity ?? 1,
        zIndex: zBase,
      });
    }
  });

  return elements;
}

/**
 * Applies 0-6 signature blocks cleanly onto a cloned CertificateLayoutConfig.
 * Only shifts footer metadata (`issue-date`, `credential-id`, `verification-link`) to the right
 * column when 2+ signatures or SINGLE_CENTER/SINGLE_RIGHT require the center bottom area.
 */
export function applySignaturesToLayout(
  baseLayout: CertificateLayoutConfig,
  signatures: SignatureBlockInput[],
  canvasWidth: number,
  canvasHeight: number,
  presetOverride?: SignatureLayoutPreset
): CertificateLayoutConfig {
  const valid = signatures.filter((s) => s.visible !== false && s.name?.trim());
  const cloned: CertificateLayoutConfig = JSON.parse(JSON.stringify(baseLayout));
  const preset = presetOverride || cloned.signaturePreset || "AUTO";

  // Remove stale signature placeholders cleanly
  cloned.elements = cloned.elements.filter(
    (e) =>
      ![
        "signature-1-image",
        "signature-line",
        "signatory-name",
        "signatory-role",
      ].includes(e.id) && !e.id.startsWith("sig-")
  );

  if (valid.length === 0) return cloned;

  const origNameEl = baseLayout.elements.find((e) => e.id === "signatory-name");
  const origRoleEl = baseLayout.elements.find((e) => e.id === "signatory-role");
  const titleColor = origNameEl?.color || (cloned.isDarkTheme ? "#F5F1E8" : "#111827");
  const mutedColor = origRoleEl?.color || (cloned.isDarkTheme ? "#B7B8B2" : "#4B5563");
  const accentColor = cloned.accentColor || "#9A6B21";

  const hasRightCenterSig =
    valid.length >= 2 ||
    preset === "SINGLE_CENTER" ||
    preset === "SINGLE_RIGHT" ||
    valid.some((s) => (s.customPosition || s.x !== undefined) && (s.x ?? 0) > 250);

  if (hasRightCenterSig) {
    const qrX = canvasWidth - 220;
    cloned.elements = cloned.elements.map((el) => {
      if (preset === "SINGLE_RIGHT" && valid.length === 1) {
        if (el.id === "issue-date") return { ...el, x: 72, y: canvasHeight - 170, width: 320, textAlign: "left" as const, fontSize: 12 };
        if (el.id === "credential-id") return { ...el, x: 72, y: canvasHeight - 144, width: 340, textAlign: "left" as const, fontSize: 10.5 };
        if (el.id === "verification-link") return { ...el, x: 72, y: canvasHeight - 118, width: 380, textAlign: "left" as const, fontSize: 9 };
        return el;
      }
      if (el.id === "issue-date") {
        return { ...el, x: qrX - 30, y: canvasHeight - 284, width: 220, textAlign: "center" as const, fontSize: 11 };
      }
      if (el.id === "credential-id") {
        return { ...el, x: qrX - 35, y: canvasHeight - 262, width: 230, textAlign: "center" as const, fontSize: 9.5 };
      }
      if (el.id === "verification-link") {
        return { ...el, x: qrX - 50, y: canvasHeight - 102, width: 240, textAlign: "center" as const, fontSize: 8 };
      }
      if (el.id === "qr-code") {
        return { ...el, x: qrX + 24, y: canvasHeight - 232, width: 102, height: 102 };
      }
      if (el.id === "verify-caption") {
        return { ...el, x: qrX + 5, y: canvasHeight - 124, width: 140 };
      }
      return el;
    });
  }

  cloned.elements.push(
    ...buildSignatureBlockElements(valid, {
      canvasWidth,
      canvasHeight,
      titleColor,
      mutedColor,
      accentColor,
      preset,
    })
  );

  return cloned;
}

export interface LayoutCollisionIssue {
  id: string;
  severity: "critical" | "warning";
  elementA: string;
  elementB?: string;
  message: string;
}

const REQUIRED_VERIFY_IDS = new Set(["qr-code", "credential-id", "verification-link"]);
const DECORATIVE_ELEMENT_IDS = new Set(["top-accent-band", "divider-line"]);

export function detectLayoutCollisions(
  layout: CertificateLayoutConfig,
  canvasWidth: number,
  canvasHeight: number
): LayoutCollisionIssue[] {
  const issues: LayoutCollisionIssue[] = [];
  const safeMargin = 20;
  const visible = (layout.elements || []).filter((el) => !el.hidden);

  // 1. Printable safe margin & boundary checks
  for (const el of visible) {
    if (DECORATIVE_ELEMENT_IDS.has(el.id) || el.allowOverlap) continue;
    const isCritical = REQUIRED_VERIFY_IDS.has(el.id) || el.id === "recipient-name";
    if (
      el.x < safeMargin ||
      el.y < safeMargin ||
      el.x + el.width > canvasWidth - safeMargin ||
      el.y + el.height > canvasHeight - safeMargin
    ) {
      issues.push({
        id: `oob-${el.id}`,
        severity: isCritical ? "critical" : "warning",
        elementA: el.label || el.id,
        message: `${el.label || el.id} extends outside the printable safe zone (${safeMargin}px inset).`,
      });
    }
  }

  // 2. Pairwise bounding-box intersection checks (thin lines get zero pad so 1.5px rules never slip past checks)
  for (let i = 0; i < visible.length; i++) {
    const a = visible[i];
    if (a.allowOverlap || DECORATIVE_ELEMENT_IDS.has(a.id)) continue;
    for (let j = i + 1; j < visible.length; j++) {
      const b = visible[j];
      if (b.allowOverlap || DECORATIVE_ELEMENT_IDS.has(b.id)) continue;
      if (a.blockId && b.blockId && a.blockId === b.blockId) continue;

      const padX = Math.min(2, Math.floor(Math.min(a.width, b.width) / 4));
      const padY = Math.min(2, Math.floor(Math.min(a.height, b.height) / 4));
      const overlapX = a.x + padX < b.x + b.width - padX && a.x + a.width - padX > b.x + padX;
      const overlapY = a.y + padY < b.y + b.height - padY && a.y + a.height - padY > b.y + padY;
      if (overlapX && overlapY) {
        const isCritical =
          REQUIRED_VERIFY_IDS.has(a.id) || REQUIRED_VERIFY_IDS.has(b.id);
        issues.push({
          id: `overlap-${a.id}-${b.id}`,
          severity: isCritical ? "critical" : "warning",
          elementA: a.label || a.id,
          elementB: b.label || b.id,
          message: `"${a.label || a.id}" overlaps with "${b.label || b.id}".`,
        });
      }
    }
  }

  return issues;
}

export function autoFixLayoutOverlaps(
  layout: CertificateLayoutConfig,
  canvasWidth: number,
  canvasHeight: number
): CertificateLayoutConfig {
  const safeMargin = 28;
  const fixed: CertificateLayoutConfig = JSON.parse(JSON.stringify(layout));

  fixed.elements = fixed.elements.map((el) => {
    if (DECORATIVE_ELEMENT_IDS.has(el.id)) return el;
    const clampedW = Math.min(el.width, canvasWidth - safeMargin * 2);
    const clampedH = Math.min(el.height, canvasHeight - safeMargin * 2);
    let nextX = Math.max(safeMargin, Math.min(canvasWidth - clampedW - safeMargin, el.x));
    let nextY = Math.max(safeMargin, Math.min(canvasHeight - clampedH - safeMargin, el.y));

    // Guard full-width signature lines if found in legacy templates
    if (el.id.startsWith("sig-line-") || el.id === "signature-line") {
      return {
        ...el,
        width: Math.min(clampedW, 220),
        x: Math.min(nextX, Math.max(safeMargin, 280)),
        y: nextY,
      };
    }

    return { ...el, width: clampedW, height: clampedH, x: nextX, y: nextY };
  });

  // Shift metadata right cleanly if any left/center signature overlaps verification-link/credential-id
  const qrX = canvasWidth - 220;
  const hasFooterOverlap = detectLayoutCollisions(fixed, canvasWidth, canvasHeight).some(
    (issue) =>
      issue.severity === "critical" &&
      (issue.elementA.includes("Credential") ||
        issue.elementA.includes("Verification") ||
        issue.elementB?.includes("Verification") ||
        issue.elementB?.includes("Credential"))
  );

  if (hasFooterOverlap) {
    fixed.elements = fixed.elements.map((el) => {
      if (el.id === "issue-date") return { ...el, x: qrX - 30, y: canvasHeight - 284, width: 220, textAlign: "center" as const, fontSize: 11 };
      if (el.id === "credential-id") return { ...el, x: qrX - 35, y: canvasHeight - 262, width: 230, textAlign: "center" as const, fontSize: 9.5 };
      if (el.id === "verification-link") return { ...el, x: qrX - 50, y: canvasHeight - 102, width: 240, textAlign: "center" as const, fontSize: 8 };
      if (el.id === "qr-code") return { ...el, x: qrX + 24, y: canvasHeight - 232, width: 102, height: 102 };
      if (el.id === "verify-caption") return { ...el, x: qrX + 5, y: canvasHeight - 124, width: 140 };
      return el;
    });
  }

  return fixed;
}

export const BUILT_IN_TEMPLATES: BuiltInTemplatePreset[] = [
  {
    id: "tpl-minimal-professional-white",
    name: "Minimal White",
    description:
      "Print-first gallery white layout with balanced whitespace, high-contrast typography, and bronze accents.",
    category: "Certificate of Participation",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#FFFFFF",
      borderColor: "#18181B",
      borderWidth: 5,
      innerBorderColor: "#D4D4D8",
      accentColor: "#9A6B21",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#111827",
        bodyColor: "#374151",
        nameColor: "#090B0B",
        accentColor: "#9A6B21",
        mutedColor: "#4B5563",
        surfaceTint: "#D8B77A",
        isDarkTheme: false,
      }),
    },
  },
  {
    id: "tpl-premium-gold-excellence",
    name: "Premium Academic Gold",
    description: "Warm ivory parchment credential with double gold border and classical serif hierarchy.",
    category: "Certificate of Excellence",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#FCF9F2",
      borderColor: "#B48636",
      borderWidth: 8,
      innerBorderColor: "#E4C992",
      accentColor: "#9A6B21",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#1C1917",
        bodyColor: "#3F3A36",
        nameColor: "#78350F",
        accentColor: "#9A6B21",
        mutedColor: "#57534E",
        surfaceTint: "#B48636",
        isDarkTheme: false,
      }),
    },
  },
  {
    id: "tpl-modern-corporate-blue",
    name: "Corporate Professional Blue",
    description: "Clean executive navy-slate palette designed for internships, corporate bootcamps, and cohorts.",
    category: "Internship Certificate",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#F8FAFC",
      borderColor: "#1E3A8A",
      borderWidth: 8,
      innerBorderColor: "#93C5FD",
      accentColor: "#1D4ED8",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#0F172A",
        bodyColor: "#334155",
        nameColor: "#1E3A8A",
        accentColor: "#1D4ED8",
        mutedColor: "#475569",
        surfaceTint: "#1E3A8A",
        isDarkTheme: false,
      }),
    },
  },
  {
    id: "tpl-elegant-black-gold",
    name: "Black and Gold Excellence",
    description: "Signature obsidian charcoal presentation layout with luminous champagne-gold accents.",
    category: "Certificate of Achievement",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#0B0E0D",
      borderColor: "#D8B77A",
      borderWidth: 7,
      innerBorderColor: "#4A3F2A",
      accentColor: "#D8B77A",
      isDarkTheme: true,
      elements: createStandardElements({
        titleColor: "#F5F1E8",
        bodyColor: "#E5E2D9",
        nameColor: "#E7D5B2",
        accentColor: "#D8B77A",
        mutedColor: "#B7B8B2",
        isDarkTheme: true,
      }),
    },
  },
  {
    id: "tpl-hackathon-winner",
    name: "Hackathon Champion",
    description: "Clean high-contrast award sheet celebrating hackathon winners, runners-up, and finalists.",
    category: "Winner Certificate",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#F7FAF8",
      borderColor: "#14532D",
      borderWidth: 8,
      innerBorderColor: "#D8B77A",
      accentColor: "#15803D",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#0F291E",
        bodyColor: "#334139",
        nameColor: "#14532D",
        accentColor: "#B48636",
        mutedColor: "#4B5E53",
        surfaceTint: "#14532D",
        isDarkTheme: false,
        defaultTitle: "{{certificate_title}}",
      }),
    },
  },
  {
    id: "tpl-technology-innovation",
    name: "Technology Innovation",
    description: "Crisp modern engineering credential for technical summits, AI/ML cohorts, and developer tracks.",
    category: "Certificate of Excellence",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#F8FAFC",
      borderColor: "#0369A1",
      borderWidth: 6,
      innerBorderColor: "#BAE6FD",
      accentColor: "#0284C7",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#0C4A6E",
        bodyColor: "#334155",
        nameColor: "#0F172A",
        accentColor: "#0284C7",
        mutedColor: "#475569",
        surfaceTint: "#0284C7",
        isDarkTheme: false,
      }),
    },
  },
  {
    id: "tpl-academic-achievement",
    name: "University Achievement",
    description: "Classical burgundy & parchment university recognition template for academic excellence.",
    category: "Certificate of Achievement",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#FDFBF7",
      borderColor: "#7F1D1D",
      borderWidth: 8,
      innerBorderColor: "#D97706",
      accentColor: "#991B1B",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#1C1917",
        bodyColor: "#44403C",
        nameColor: "#7F1D1D",
        accentColor: "#991B1B",
        mutedColor: "#57534E",
        surfaceTint: "#7F1D1D",
        isDarkTheme: false,
      }),
    },
  },
  {
    id: "tpl-appreciation-certificate",
    name: "Appreciation Certificate",
    description: "Warm cream & bronze recognition certificate for speakers, mentors, judges, and partners.",
    category: "Certificate of Appreciation",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#FAF8F5",
      borderColor: "#78350F",
      borderWidth: 6,
      innerBorderColor: "#D6D3CD",
      accentColor: "#B45309",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#292524",
        bodyColor: "#44403C",
        nameColor: "#78350F",
        accentColor: "#B45309",
        mutedColor: "#57534E",
        surfaceTint: "#B45309",
        isDarkTheme: false,
      }),
    },
  },
  {
    id: "tpl-internship-completion",
    name: "Internship Completion",
    description: "Clean corporate slate-and-emerald credential tailored for internship & fellowship graduates.",
    category: "Internship Certificate",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#FFFFFF",
      borderColor: "#1F2937",
      borderWidth: 6,
      innerBorderColor: "#8FA58E",
      accentColor: "#047857",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#111827",
        bodyColor: "#374151",
        nameColor: "#065F46",
        accentColor: "#047857",
        mutedColor: "#4B5563",
        surfaceTint: "#065F46",
        isDarkTheme: false,
      }),
    },
  },
  {
    id: "tpl-campus-ambassador",
    name: "Campus Ambassador",
    description: "Structured collegiate leadership credential for campus representatives and program leads.",
    category: "Campus Ambassador Certificate",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#F9FAFB",
      borderColor: "#312E81",
      borderWidth: 7,
      innerBorderColor: "#D8B77A",
      accentColor: "#4338CA",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#1E1B4B",
        bodyColor: "#374151",
        nameColor: "#312E81",
        accentColor: "#B48636",
        mutedColor: "#4B5563",
        surfaceTint: "#312E81",
        isDarkTheme: false,
      }),
    },
  },
  {
    id: "tpl-volunteer-recognition",
    name: "Volunteer Recognition",
    description: "Warm community recognition design honoring hackathon volunteers, coordinators, and organizers.",
    category: "Volunteer Certificate",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#FAFBF9",
      borderColor: "#3F6212",
      borderWidth: 6,
      innerBorderColor: "#BEF264",
      accentColor: "#4D7C0F",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#1A2E05",
        bodyColor: "#365314",
        nameColor: "#3F6212",
        accentColor: "#4D7C0F",
        mutedColor: "#4B5563",
        surfaceTint: "#4D7C0F",
        isDarkTheme: false,
      }),
    },
  },
  {
    id: "tpl-participation-certificate",
    name: "Modern Participation",
    description: "Clean print-friendly off-white credential with subtle warm bronze framing for event participants.",
    category: "Certificate of Participation",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#FAFAFA",
      borderColor: "#27272A",
      borderWidth: 6,
      innerBorderColor: "#D8B77A",
      accentColor: "#9A6B21",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#18181B",
        bodyColor: "#3F3F46",
        nameColor: "#090B0B",
        accentColor: "#9A6B21",
        mutedColor: "#52525B",
        surfaceTint: "#D8B77A",
        isDarkTheme: false,
      }),
    },
  },
  {
    id: "tpl-coordinator-recognition",
    name: "Coordinator Recognition",
    description: "Structured organizing committee & student coordinator leadership credential.",
    category: "Coordinator Certificate",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#FAFBF9",
      borderColor: "#3F6212",
      borderWidth: 6,
      innerBorderColor: "#D8B77A",
      accentColor: "#4D7C0F",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#1A2E05",
        bodyColor: "#365314",
        nameColor: "#3F6212",
        accentColor: "#4D7C0F",
        mutedColor: "#4B5563",
        surfaceTint: "#4D7C0F",
        isDarkTheme: false,
      }),
    },
  },
  {
    id: "tpl-mentor-recognition",
    name: "Mentor Recognition",
    description: "Refined slate-and-amber recognition sheet honoring hackathon mentors and technical guides.",
    category: "Mentor Certificate",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#FFFFFF",
      borderColor: "#1E293B",
      borderWidth: 6,
      innerBorderColor: "#F59E0B",
      accentColor: "#B45309",
      isDarkTheme: false,
      elements: createStandardElements({
        titleColor: "#0F172A",
        bodyColor: "#334155",
        nameColor: "#78350F",
        accentColor: "#B45309",
        mutedColor: "#475569",
        surfaceTint: "#1E293B",
        isDarkTheme: false,
      }),
    },
  },
  {
    id: "tpl-judge-recognition",
    name: "Judge Panel Honor",
    description: "Executive dark obsidian & brushed champagne appreciation design for jury panelists.",
    category: "Judge Certificate",
    orientation: "LANDSCAPE",
    pagePreset: "A4_LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#0C1010",
      borderColor: "#D8B77A",
      borderWidth: 7,
      innerBorderColor: "#334155",
      accentColor: "#D8B77A",
      isDarkTheme: true,
      elements: createStandardElements({
        titleColor: "#F5F1E8",
        bodyColor: "#E2E8F0",
        nameColor: "#D8B77A",
        accentColor: "#D8B77A",
        mutedColor: "#A9AAA5",
        isDarkTheme: true,
      }),
    },
  },
];

export type PlaceholderValues = Record<string, string>;

export function resolvePlaceholders(template: string, values: PlaceholderValues): string {
  if (!template) return "";
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const val = values[key];
    return val !== undefined && val !== "undefined" && val !== "null" ? val : "";
  });
}
