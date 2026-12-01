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
  "{{achievement}}",
  "{{team_name}}",
  "{{rank}}",
  "{{college_name}}",
  "{{organization_name}}",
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

export type CertificateElementType = "text" | "qr" | "image" | "shape";

export interface CertificateElement {
  id: string;
  type: CertificateElementType;
  label?: string;
  content?: string; // supports {{placeholders}}
  src?: string; // for logos/signatures/images
  x: number; // canvas coordinate
  y: number;
  width: number;
  height: number;
  fontFamily?: "Helvetica" | "Times" | "Courier";
  fontSize?: number;
  fontWeight?: "normal" | "bold";
  color?: string;
  textAlign?: "left" | "center" | "right";
  lineHeight?: number;
  letterSpacing?: number;
  fillColor?: string;
  borderColor?: string;
  borderWidth?: number;
  borderRadius?: number;
  opacity?: number;
  zIndex?: number;
}

export interface CertificateLayoutConfig {
  backgroundColor: string;
  backgroundImage?: string;
  borderColor: string;
  borderWidth: number;
  innerBorderColor?: string;
  accentColor: string;
  elements: CertificateElement[];
}

export interface BuiltInTemplatePreset {
  id: string;
  name: string;
  description: string;
  category: string;
  orientation: "LANDSCAPE" | "PORTRAIT";
  width: number;
  height: number;
  layout: CertificateLayoutConfig;
}

function createStandardElements(opts: {
  titleColor: string;
  bodyColor: string;
  nameColor: string;
  accentColor: string;
  mutedColor: string;
  defaultTitle?: string;
}): CertificateElement[] {
  return [
    {
      id: "brand-header",
      type: "text",
      label: "Issuer Brand",
      content: "{{organization_name}}  •  NIMBLUX VERIFIED",
      x: 112,
      y: 78,
      width: 900,
      height: 30,
      fontFamily: "Courier",
      fontSize: 13,
      fontWeight: "bold",
      color: opts.accentColor,
      textAlign: "center",
      letterSpacing: 3,
      zIndex: 2,
    },
    {
      id: "cert-title",
      type: "text",
      label: "Certificate Title",
      content: opts.defaultTitle || "{{certificate_title}}",
      x: 92,
      y: 135,
      width: 940,
      height: 54,
      fontFamily: "Times",
      fontSize: 40,
      fontWeight: "bold",
      color: opts.titleColor,
      textAlign: "center",
      zIndex: 3,
    },
    {
      id: "presented-to",
      type: "text",
      label: "Subtitle",
      content: "THIS CERTIFICATE IS PROUDLY PRESENTED TO",
      x: 162,
      y: 218,
      width: 800,
      height: 26,
      fontFamily: "Helvetica",
      fontSize: 12,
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
      y: 265,
      width: 940,
      height: 64,
      fontFamily: "Times",
      fontSize: 48,
      fontWeight: "bold",
      color: opts.nameColor,
      textAlign: "center",
      zIndex: 5,
    },
    {
      id: "divider-line",
      type: "shape",
      label: "Accent Rule",
      x: 362,
      y: 342,
      width: 400,
      height: 2,
      fillColor: opts.accentColor,
      zIndex: 5,
    },
    {
      id: "achievement-copy",
      type: "text",
      label: "Achievement & Event",
      content:
        "for {{achievement}} in {{event_name}}. {{custom_message}}",
      x: 152,
      y: 372,
      width: 820,
      height: 88,
      fontFamily: "Helvetica",
      fontSize: 17,
      fontWeight: "normal",
      color: opts.bodyColor,
      textAlign: "center",
      lineHeight: 1.5,
      zIndex: 6,
    },
    {
      id: "team-rank",
      type: "text",
      label: "Rank / College",
      content: "{{rank}} {{team_name}} {{college_name}}",
      x: 162,
      y: 468,
      width: 800,
      height: 28,
      fontFamily: "Courier",
      fontSize: 13,
      fontWeight: "bold",
      color: opts.accentColor,
      textAlign: "center",
      zIndex: 7,
    },
    {
      id: "signatory-name",
      type: "text",
      label: "Signatory Name",
      content: "{{signatory_name}}",
      x: 96,
      y: 595,
      width: 280,
      height: 30,
      fontFamily: "Times",
      fontSize: 18,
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
      x: 96,
      y: 630,
      width: 280,
      height: 24,
      fontFamily: "Helvetica",
      fontSize: 12,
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
      x: 420,
      y: 605,
      width: 280,
      height: 24,
      fontFamily: "Helvetica",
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
      x: 400,
      y: 636,
      width: 320,
      height: 22,
      fontFamily: "Courier",
      fontSize: 11,
      fontWeight: "bold",
      color: opts.accentColor,
      textAlign: "center",
      zIndex: 8,
    },
    {
      id: "qr-code",
      type: "qr",
      label: "Verification QR",
      content: "{{verification_url}}",
      x: 880,
      y: 560,
      width: 110,
      height: 110,
      zIndex: 9,
    },
    {
      id: "verify-caption",
      type: "text",
      label: "Verify Caption",
      content: "Scan to verify",
      x: 865,
      y: 676,
      width: 140,
      height: 20,
      fontFamily: "Courier",
      fontSize: 10,
      fontWeight: "normal",
      color: opts.mutedColor,
      textAlign: "center",
      zIndex: 9,
    },
  ];
}

export const BUILT_IN_TEMPLATES: BuiltInTemplatePreset[] = [
  {
    id: "tpl-premium-gold-excellence",
    name: "Premium Gold Excellence",
    description: "Signature dark charcoal and warm gold official NIMBLUX credential layout.",
    category: "Certificate of Excellence",
    orientation: "LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#0B0E0D",
      borderColor: "#D8B77A",
      borderWidth: 8,
      innerBorderColor: "#4A3F2A",
      accentColor: "#D8B77A",
      elements: createStandardElements({
        titleColor: "#F5F1E8",
        bodyColor: "#D6D5CD",
        nameColor: "#D8B77A",
        accentColor: "#D8B77A",
        mutedColor: "#A9AAA5",
      }),
    },
  },
  {
    id: "tpl-modern-corporate-blue",
    name: "Modern Corporate Blue",
    description: "Clean executive navy-slate palette suited for internships & corporate programs.",
    category: "Internship Certificate",
    orientation: "LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#F8FAFC",
      borderColor: "#1E3A8A",
      borderWidth: 10,
      innerBorderColor: "#93C5FD",
      accentColor: "#1D4ED8",
      elements: createStandardElements({
        titleColor: "#0F172A",
        bodyColor: "#334155",
        nameColor: "#1E3A8A",
        accentColor: "#1D4ED8",
        mutedColor: "#64748B",
      }),
    },
  },
  {
    id: "tpl-minimal-professional-white",
    name: "Minimal Professional White",
    description: "Crisp gallery-white print-ready design with refined slate typography.",
    category: "Certificate of Completion",
    orientation: "LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#FFFFFF",
      borderColor: "#18181B",
      borderWidth: 4,
      innerBorderColor: "#D4D4D8",
      accentColor: "#A16207",
      elements: createStandardElements({
        titleColor: "#18181B",
        bodyColor: "#3F3F46",
        nameColor: "#09090B",
        accentColor: "#A16207",
        mutedColor: "#71717A",
      }),
    },
  },
  {
    id: "tpl-elegant-black-gold",
    name: "Elegant Black and Gold",
    description: "High-contrast obsidian backdrop with luminous champagne-gold accents.",
    category: "Certificate of Achievement",
    orientation: "LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#09090B",
      borderColor: "#E7D5B2",
      borderWidth: 6,
      innerBorderColor: "#D8B77A",
      accentColor: "#E7D5B2",
      elements: createStandardElements({
        titleColor: "#FAFAF7",
        bodyColor: "#D4D4D8",
        nameColor: "#E7D5B2",
        accentColor: "#D8B77A",
        mutedColor: "#A1A1AA",
      }),
    },
  },
  {
    id: "tpl-academic-achievement",
    name: "Academic Achievement",
    description: "Classic ivory parchment style tailored for university & scholarship credentials.",
    category: "Certificate of Appreciation",
    orientation: "LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#FBF8F1",
      borderColor: "#78350F",
      borderWidth: 8,
      innerBorderColor: "#D97706",
      accentColor: "#92400E",
      elements: createStandardElements({
        titleColor: "#292524",
        bodyColor: "#44403C",
        nameColor: "#78350F",
        accentColor: "#B45309",
        mutedColor: "#78716C",
      }),
    },
  },
  {
    id: "tpl-hackathon-winner",
    name: "Hackathon Winner",
    description: "Bold emerald & gold competitive layout celebrating top hackathon builders.",
    category: "Winner Certificate",
    orientation: "LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#09120E",
      borderColor: "#8FA58E",
      borderWidth: 8,
      innerBorderColor: "#D8B77A",
      accentColor: "#D8B77A",
      elements: createStandardElements({
        titleColor: "#F5F1E8",
        bodyColor: "#D1D5DB",
        nameColor: "#D8B77A",
        accentColor: "#8FA58E",
        mutedColor: "#9CA3AF",
        defaultTitle: "Hackathon Winner Certificate",
      }),
    },
  },
  {
    id: "tpl-technology-innovation",
    name: "Technology Innovation",
    description: "Modern engineering motif for technical summits, AI/ML cohorts, and bootcamps.",
    category: "Certificate of Excellence",
    orientation: "LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#0B1117",
      borderColor: "#38BDF8",
      borderWidth: 6,
      innerBorderColor: "#1E293B",
      accentColor: "#38BDF8",
      elements: createStandardElements({
        titleColor: "#F1F5F9",
        bodyColor: "#CBD5E1",
        nameColor: "#38BDF8",
        accentColor: "#D8B77A",
        mutedColor: "#94A3B8",
      }),
    },
  },
  {
    id: "tpl-participation-certificate",
    name: "Participation Certificate",
    description: "Balanced dark-surface template for verified event & hackathon participants.",
    category: "Certificate of Participation",
    orientation: "LANDSCAPE",
    width: 1123,
    height: 794,
    layout: {
      backgroundColor: "#111615",
      borderColor: "#D8B77A",
      borderWidth: 6,
      innerBorderColor: "#2C3532",
      accentColor: "#8FA58E",
      elements: createStandardElements({
        titleColor: "#F5F1E8",
        bodyColor: "#A9AAA5",
        nameColor: "#F5F1E8",
        accentColor: "#D8B77A",
        mutedColor: "#7E807B",
        defaultTitle: "Certificate of Participation",
      }),
    },
  },
];

export type PlaceholderValues = Record<string, string>;

export function resolvePlaceholders(template: string, values: PlaceholderValues): string {
  if (!template) return "";
  return template.replace(/\{\{\s*([a-zA-Z0-9_]+)\s*\}\}/g, (_match, key: string) => {
    const val = values[key];
    return val !== undefined ? val : "";
  });
}
