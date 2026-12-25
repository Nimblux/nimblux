import zlib from "zlib";
import JSZip from "jszip";
import { stripPiiFromText } from "./sanitize";

import { MAX_RESUME_FILE_BYTES, MAX_RESUME_TEXT_CHARS } from "./limits";
export { MAX_RESUME_FILE_BYTES } from "./limits";
const MAX_XML_BYTES = 2 * 1024 * 1024;
const MAX_PDF_STREAM_BYTES = 512 * 1024;
const MAX_PDF_DECODE_BUDGET = 4 * 1024 * 1024;
export const SUPPORTED_RESUME_EXTENSIONS = [".pdf", ".docx", ".txt", ".md"] as const;

export type ResumeExtractionErrorCode =
  | "EMPTY_INPUT"
  | "UNSUPPORTED_FORMAT"
  | "FILE_TOO_LARGE"
  | "TEXT_TOO_LONG"
  | "SCANNED_OR_UNREADABLE_PDF"
  | "CORRUPT_DOCX";

export class ResumeExtractionError extends Error {
  constructor(
    public readonly code: ResumeExtractionErrorCode,
    message: string,
    public readonly statusCode = 422
  ) {
    super(message);
    this.name = "ResumeExtractionError";
  }
}

export const KNOWN_SKILLS = [
  "TypeScript", "JavaScript", "React", "Next.js", "Node.js", "Python", "Java", "C++", "C",
  "Go", "Rust", "SQL", "PostgreSQL", "MongoDB", "Redis", "Prisma", "Docker", "Kubernetes",
  "AWS", "GCP", "Azure", "Linux", "Git", "TensorFlow", "PyTorch", "Scikit-learn", "LLM",
  "NLP", "Tailwind CSS", "GraphQL", "REST API", "FastAPI", "Django", "Spring Boot", "Figma",
  "HTML", "CSS", "C#", "Express", "Pandas", "NumPy", "Machine Learning", "Deep Learning",
];

const ACTION_VERBS = [
  "built", "engineered", "designed", "implemented", "architected", "optimized", "reduced",
  "increased", "launched", "automated", "developed", "led", "mentored", "deployed", "scaled",
  "created", "improved", "migrated", "integrated", "tested",
];

const PDF_NOISE_WORDS = new Set([
  "obj", "endobj", "stream", "endstream", "xref", "trailer", "startxref",
  "flatedecode", "type", "page", "pages", "font", "xobject", "catalog",
]);

function decodeXmlEntities(xmlText: string): string {
  return xmlText
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&#(\d+);/g, (_, num) => String.fromCharCode(Number(num)))
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => String.fromCharCode(parseInt(hex, 16)));
}

function decodePdfHexString(hexRaw: string): string {
  const cleaned = hexRaw.replace(/[^0-9a-fA-F]/g, "");
  if (cleaned.length < 2) return "";
  const even = cleaned.length % 2 === 0 ? cleaned : `${cleaned}0`;
  const bytes = Buffer.from(even, "hex");
  if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) {
    let out = "";
    for (let i = 2; i + 1 < bytes.length; i += 2) {
      out += String.fromCharCode((bytes[i] << 8) | bytes[i + 1]);
    }
    return out;
  }
  return bytes.toString("latin1");
}

/**
 * O(n) parser extracting PDF literal (...) and <hex> text operands near Tj/TJ/' operators.
 * Never returns raw PDF binary/xref structure as resume text.
 */
function parsePdfTextOperators(content: string): string {
  const out: string[] = [];
  let i = 0;
  const n = content.length;

  while (i < n) {
    const ch = content[i];

    // Parenthesized PDF string literal
    if (ch === "(") {
      let depth = 1;
      let j = i + 1;
      let str = "";
      while (j < n && depth > 0) {
        const c = content[j];
        if (c === "\\") {
          const next = content[j + 1] || "";
          if (next === "n") str += "\n";
          else if (next === "r" || next === "t") str += " ";
          else if (next >= "0" && next <= "7") {
            const oct = content.slice(j + 1, j + 4).match(/^[0-7]{1,3}/)?.[0] || "";
            if (oct) {
              str += String.fromCharCode(parseInt(oct, 8));
              j += 1 + oct.length;
              continue;
            }
          } else {
            str += next;
          }
          j += 2;
          continue;
        }
        if (c === "(") depth++;
        else if (c === ")") {
          depth--;
          if (depth === 0) break;
        }
        str += c;
        j++;
      }
      if (str.trim()) out.push(str);
      i = j + 1;
      continue;
    }

    // Hex string <...> inside text arrays/blocks (ignore << dict >>)
    if (ch === "<" && content[i + 1] !== "<") {
      const closeIdx = content.indexOf(">", i + 1);
      if (closeIdx !== -1 && closeIdx - i <= 2048) {
        const decoded = decodePdfHexString(content.slice(i + 1, closeIdx));
        if (decoded.trim()) out.push(decoded);
        i = closeIdx + 1;
        continue;
      }
    }

    if (ch === "T" && (content[i + 1] === "*" || content[i + 1] === "d" || content[i + 1] === "D")) {
      out.push(" ");
    }

    i++;
  }

  return out.join(" ");
}

function hasMeaningfulNaturalText(text: string): boolean {
  const cleaned = text.replace(/[^\x20-\x7E\n]/g, " ").replace(/\s+/g, " ").trim();
  if (cleaned.length < 40) return false;
  const words = cleaned
    .split(/\s+/)
    .map((w) => w.replace(/[^a-zA-Z]/g, "").toLowerCase())
    .filter((w) => w.length >= 2 && !PDF_NOISE_WORDS.has(w));
  return words.length >= 6;
}

export function validateResumeFileMeta(fileName: string, mimeType: string | undefined, sizeBytes: number) {
  if (sizeBytes <= 0) {
    throw new ResumeExtractionError("EMPTY_INPUT", "Uploaded file is empty. Upload a readable file or paste your résumé text.", 400);
  }
  if (sizeBytes > MAX_RESUME_FILE_BYTES) {
    throw new ResumeExtractionError("FILE_TOO_LARGE", "Resume file exceeds the 4 MB limit.", 400);
  }
  const lower = (fileName || "").toLowerCase().trim();
  const hasSupportedExt = SUPPORTED_RESUME_EXTENSIONS.some((ext) => lower.endsWith(ext));
  const mimeLower = (mimeType || "").toLowerCase();
  const hasSupportedMime =
    mimeLower === "application/pdf" ||
    mimeLower.includes("wordprocessingml") ||
    mimeLower.startsWith("text/");
  if (!hasSupportedExt && !hasSupportedMime) {
    throw new ResumeExtractionError(
      "UNSUPPORTED_FORMAT",
      "Unsupported file type. Upload a text-based PDF (.pdf), DOCX (.docx), or TXT (.txt) file up to 4 MB, or paste your résumé text.",
      400
    );
  }
  if (lower && !hasSupportedExt) {
    throw new ResumeExtractionError(
      "UNSUPPORTED_FORMAT",
      "Unsupported file extension. Supported formats are text-based PDF (.pdf), DOCX (.docx), and TXT (.txt) up to 4 MB.",
      400
    );
  }
}

export async function extractTextFromUpload(buffer: Buffer, fileName: string, mimeType?: string): Promise<string> {
  validateResumeFileMeta(fileName, mimeType, buffer.byteLength);
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".txt") || lower.endsWith(".md") || mimeType?.startsWith("text/")) {
    const txt = buffer.toString("utf8").replace(/\0/g, " ").trim();
    if (!hasMeaningfulNaturalText(txt) && txt.length < 30) {
      throw new ResumeExtractionError(
        "EMPTY_INPUT",
        "The uploaded text file is too short or empty. Paste at least 30 characters of résumé content.",
        400
      );
    }
    return txt;
  }

  if (lower.endsWith(".docx") || mimeType?.includes("wordprocessingml")) {
    try {
      const zip = await JSZip.loadAsync(buffer);
      const xmlFile = zip.file("word/document.xml");
      if (!xmlFile) {
        throw new ResumeExtractionError(
          "CORRUPT_DOCX",
          "Could not read document content from this DOCX file. Try saving a clean DOCX or paste your résumé text.",
          422
        );
      }
      const xml = await new Promise<string>((resolve, reject) => {
        const stream = xmlFile.nodeStream();
        let size = 0;
        let rejected = false;
        const chunks: Buffer[] = [];
        stream.on("data", (bytes: Buffer) => {
          if (rejected) return;
          size += bytes.byteLength;
          if (size > MAX_XML_BYTES) {
            rejected = true;
            stream.pause();
            reject(new ResumeExtractionError("FILE_TOO_LARGE", "The document text is too large to process safely. Paste a shorter résumé.", 400));
            return;
          }
          chunks.push(bytes);
        });
        stream.on("error", reject);
        stream.on("end", () => { if (!rejected) resolve(Buffer.concat(chunks).toString("utf8")); });
      });
      const stripped = decodeXmlEntities(
        xml
          .replace(/<\/w:p>/g, "\n")
          .replace(/<\/w:tr>/g, "\n")
          .replace(/<[^>]+>/g, " ")
      )
        .replace(/[ \t]+/g, " ")
        .replace(/\n{3,}/g, "\n\n")
        .trim();

      if (!hasMeaningfulNaturalText(stripped)) {
        throw new ResumeExtractionError(
          "CORRUPT_DOCX",
          "This DOCX file contains no readable text (it may only contain embedded images). Paste your résumé text instead.",
          422
        );
      }
      return stripped;
    } catch (err) {
      if (err instanceof ResumeExtractionError) throw err;
      throw new ResumeExtractionError(
        "CORRUPT_DOCX",
        "Could not parse this DOCX file. Please upload a valid DOCX, text-based PDF, or paste your résumé text.",
        422
      );
    }
  }

  // Text-based PDF extraction (uncompressed & FlateDecode streams, zero raw binary fallback)
  if (lower.endsWith(".pdf") || mimeType === "application/pdf") {
    const header = buffer.subarray(0, 8).toString("latin1");
    if (!header.includes("%PDF-")) {
      throw new ResumeExtractionError(
        "SCANNED_OR_UNREADABLE_PDF",
        "This file is not a valid PDF document. Upload a text-based PDF or paste your résumé text.",
        422
      );
    }

    const rawLatin = buffer.toString("latin1");
    const chunks: string[] = [];
    let pos = 0;
    let streamCount = 0;
    let decodedBytes = 0;

    while (streamCount < 400 && decodedBytes < MAX_PDF_DECODE_BUDGET) {
      const startIdx = rawLatin.indexOf("stream", pos);
      if (startIdx === -1) break;
      let dataStart = startIdx + 6;
      if (rawLatin[dataStart] === "\r" && rawLatin[dataStart + 1] === "\n") dataStart += 2;
      else if (rawLatin[dataStart] === "\n" || rawLatin[dataStart] === "\r") dataStart += 1;
      const endIdx = rawLatin.indexOf("endstream", dataStart);
      if (endIdx === -1) break;

      const streamBuf = buffer.subarray(dataStart, endIdx);
      let decodedStream = "";
      try {
        const inflated = zlib.inflateSync(streamBuf, {maxOutputLength: Math.min(MAX_PDF_STREAM_BYTES, MAX_PDF_DECODE_BUDGET - decodedBytes)});
        decodedStream = inflated.toString("latin1");
      } catch (err) {
        // Do not try reading a decompression-bomb stream as text.
        if ((err as NodeJS.ErrnoException)?.code !== "ERR_BUFFER_TOO_LARGE" && streamBuf.byteLength <= MAX_PDF_STREAM_BYTES && streamBuf.byteLength + decodedBytes <= MAX_PDF_DECODE_BUDGET) {
          decodedStream = streamBuf.toString("latin1");
        }
      }
      decodedBytes += decodedStream.length;

      if (
        decodedStream.includes("Tj") ||
        decodedStream.includes("TJ") ||
        decodedStream.includes("BT")
      ) {
        const extracted = parsePdfTextOperators(decodedStream);
        if (extracted.trim()) chunks.push(extracted);
      }
      streamCount++;
      pos = endIdx + 9;
    }

    // Also capture top-level uncompressed Tj/TJ operators if a minimal PDF lacked stream wrappers
    if (chunks.length === 0 && streamCount === 0 && rawLatin.length <= MAX_PDF_STREAM_BYTES && (rawLatin.includes("Tj") || rawLatin.includes("TJ"))) {
      chunks.push(parsePdfTextOperators(rawLatin));
    }

    const joined = chunks
      .join("\n")
      .replace(/[^\x20-\x7E\n]/g, " ")
      .replace(/[ \t]+/g, " ")
      .replace(/\n{3,}/g, "\n\n")
      .trim();

    if (!hasMeaningfulNaturalText(joined)) {
      throw new ResumeExtractionError(
        "SCANNED_OR_UNREADABLE_PDF",
        "No selectable text was found in this PDF (it looks like a scanned or image-only PDF). Paste your résumé text below to analyze it.",
        422
      );
    }

    return joined.slice(0, 30000);
  }

  throw new ResumeExtractionError(
    "UNSUPPORTED_FORMAT",
    "Unsupported file type. Upload a text-based PDF, DOCX, or TXT file, or paste your résumé text.",
    400
  );
}

export interface ScoringDimensionDetail {
  key: "extractableStructure" | "recognizableSections" | "actionClarity" | "quantifiedImpact";
  label: string;
  weightPercent: number;
  score: number;
  maxScore: number;
  signals: string[];
}

export interface ResumeCheckItem {
  item: string;
  passed: boolean;
  applicable: boolean;
  note: string;
}

export interface PrioritizedEditItem {
  priority: 1 | 2 | 3;
  section: string;
  excerpt: string;
  recommendation: string;
  whyItHelps: string;
}

export interface RoleAlignmentSummary {
  targetRole: string;
  alignmentScore: number;
  matchedKeywords: string[];
  missingKeywords: string[];
  summary: string;
}

export interface DetailedResumeEstimate {
  estimateTitle: "NIMBLUX ATS-readiness estimate";
  inputMode: "file" | "pasted_text";
  fileName: string | null;
  overallScore: number;
  wordCount: number;
  detectedSkills: string[];
  scoringDimensions: ScoringDimensionDetail[];
  sectionScores: {
    sectionsCompleteness: number;
    quantifiedImpact: number;
    actionClarity: number;
    keywordRelevance: number;
  };
  missingKeywords: string[];
  prioritizedEdits: PrioritizedEditItem[];
  improvements: string[];
  checksPerformed: ResumeCheckItem[];
  atsChecklist: Array<{ item: string; passed: boolean; note: string }>;
  roleAlignment: RoleAlignmentSummary | null;
  sanitizedPreview: string;
  disclaimer: string;
}

export interface DeterministicResumeReport {
  overallScore: number;
  wordCount: number;
  detectedSkills: string[];
  sectionScores: {
    sectionsCompleteness: number;
    quantifiedImpact: number;
    actionClarity: number;
    keywordRelevance: number;
  };
  missingKeywords: string[];
  improvements: string[];
  atsChecklist: Array<{ item: string; passed: boolean; note: string }>;
  sanitizedPreview: string;
}

function findShortExcerpt(rawText: string, pattern: RegExp, fallbackLabel: string): string {
  const lines = rawText
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);
  const hit = lines.find((l) => pattern.test(l));
  const chosen = hit || lines[0] || fallbackLabel;
  return stripPiiFromText(chosen).slice(0, 120);
}

function extractKeywordsFromJobDescription(jd: string, targetRole: string): string[] {
  const lowerJd = jd.toLowerCase();
  const matchedKnown = KNOWN_SKILLS.filter((sk) =>
    new RegExp(`(^|[^a-z0-9])${sk.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").toLowerCase()}([^a-z0-9]|$)`, "i").test(lowerJd)
  );
  if (matchedKnown.length > 0) return matchedKnown.slice(0, 12);

  const roleKeywordBank: Record<string, string[]> = {
    software: ["TypeScript", "JavaScript", "Python", "SQL", "Git", "REST API", "React", "Docker"],
    ai: ["Python", "PyTorch", "TensorFlow", "SQL", "LLM", "NLP", "FastAPI", "Docker"],
    ml: ["Python", "PyTorch", "Scikit-learn", "SQL", "TensorFlow", "Docker"],
    backend: ["Node.js", "Python", "PostgreSQL", "Redis", "Docker", "REST API", "SQL"],
    frontend: ["React", "TypeScript", "Next.js", "Tailwind CSS", "JavaScript", "Git"],
    product: ["SQL", "Figma", "Python", "REST API", "Git"],
  };
  const roleLower = `${targetRole} ${jd}`.toLowerCase();
  return Object.entries(roleKeywordBank).find(([k]) => roleLower.includes(k))?.[1] || roleKeywordBank.software;
}

/**
 * Produces the grounded "NIMBLUX ATS-readiness estimate".
 * General readiness score is computed purely from observable resume text signals
 * and is NEVER penalized when an optional job description is omitted.
 */
export function analyzeResumeDetailed(options: {
  rawText: string;
  inputMode?: "file" | "pasted_text";
  fileName?: string | null;
  targetRole?: string;
  jobDescription?: string | null;
}): DetailedResumeEstimate {
  const rawText = (options.rawText || "").trim();
  if (rawText.length > MAX_RESUME_TEXT_CHARS) throw new ResumeExtractionError("TEXT_TOO_LONG", `Résumé text exceeds ${MAX_RESUME_TEXT_CHARS.toLocaleString("en-IN")} characters. Submit a shorter résumé for reliable analysis.`, 400);
  if (rawText.length < 30 || !hasMeaningfulNaturalText(rawText)) {
    throw new ResumeExtractionError(
      "EMPTY_INPUT",
      "Provide at least 30 characters of readable résumé text to compute an ATS-readiness estimate.",
      400
    );
  }

  const inputMode = options.inputMode || "pasted_text";
  const targetRole = (options.targetRole || "Software Engineer").trim() || "Software Engineer";
  const jdText = (options.jobDescription || "").trim();
  const sanitized = stripPiiFromText(rawText);
  const lower = rawText.toLowerCase();
  const words = sanitized.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  // Observable section signals
  const hasEducation = /\b(education|university|college|b\.?tech|b\.?e\.?|bachelor|master|cgpa|gpa)\b/i.test(rawText);
  const hasSkillsSection = /\b(skills|technologies|languages|frameworks|tools)\b/i.test(rawText);
  const hasProjectsOrExp = /\b(experience|internship|projects?|built|work history|engineer)\b/i.test(rawText);
  const hasLinksOrContact = /\b(github|linkedin|portfolio|@|\+?\d[\d\s-]{8,})\b/i.test(rawText);
  const sectionHits = [hasEducation, hasSkillsSection, hasProjectsOrExp, hasLinksOrContact].filter(Boolean).length;

  // Dimension 1 (25%): Extractable text & structure
  const wordBudgetScore =
    wordCount >= 180 && wordCount <= 850 ? 12 : wordCount >= 100 && wordCount <= 1100 ? 8 : 4;
  const lineCount = rawText.split(/\r?\n/).filter((l) => l.trim().length > 0).length;
  const structureScore = lineCount >= 8 ? 8 : lineCount >= 4 ? 5 : 2;
  const extractableScore = (inputMode === "file" ? 5 : 5); // Both passed readable text threshold
  const extractableStructure = Math.min(25, wordBudgetScore + structureScore + extractableScore);

  // Dimension 2 (25%): Recognizable sections
  const recognizableSections = Math.round((sectionHits / 4) * 25);

  // Dimension 3 (25%): Action & technical clarity
  const verbHits = ACTION_VERBS.filter((v) => new RegExp(`\\b${v}\\b`, "i").test(rawText)).length;
  const detectedSkills = KNOWN_SKILLS.filter((sk) =>
    new RegExp(`(^|[^a-z0-9])${sk.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").toLowerCase()}([^a-z0-9]|$)`, "i").test(lower)
  );
  const actionClarity = Math.min(25, verbHits * 4 + Math.min(9, detectedSkills.length * 2));

  // Dimension 4 (25%): Measurable / quantified impact
  const metricMatches = (
    rawText.match(/\b\d+(?:\.\d+)?%|\b\d{2,}\+?\s*(?:users|ms|x|requests|students|hours|days|k\b|m\b)/gi) || []
  ).length;
  const quantifiedImpact = Math.min(25, metricMatches * 6 + (metricMatches > 0 ? 7 : 0));

  const overallScore = Math.min(
    98,
    Math.max(15, extractableStructure + recognizableSections + actionClarity + quantifiedImpact)
  );

  // Separate Role Alignment (only computed when jobDescription is provided; NEVER lowers overallScore)
  const expectedForRole = extractKeywordsFromJobDescription(jdText, targetRole);
  const missingRoleKeywords = expectedForRole.filter(
    (k) => !detectedSkills.some((d) => d.toLowerCase() === k.toLowerCase())
  );

  let roleAlignment: RoleAlignmentSummary | null = null;
  if (jdText.length >= 20) {
    const jdKeywords = extractKeywordsFromJobDescription(jdText, targetRole);
    const matchedJd = jdKeywords.filter((k) =>
      detectedSkills.some((d) => d.toLowerCase() === k.toLowerCase()) ||
      lower.includes(k.toLowerCase())
    );
    const missingJd = jdKeywords.filter((k) => !matchedJd.includes(k));
    const alignmentScore = Math.round((matchedJd.length / Math.max(1, jdKeywords.length)) * 100);
    roleAlignment = {
      targetRole,
      alignmentScore,
      matchedKeywords: matchedJd,
      missingKeywords: missingJd,
      summary:
        matchedJd.length > 0
          ? `Matched ${matchedJd.length} of ${jdKeywords.length} observable keywords from the provided job description (${matchedJd.join(", ")}).`
          : `None of the extracted job-description keywords (${jdKeywords.slice(0, 5).join(", ")}) were matched directly in the résumé text.`,
    };
  }

  // Up to 3 prioritized edits grounded in observed sections/excerpts
  const prioritizedEdits: PrioritizedEditItem[] = [];
  if (!hasEducation) {
    prioritizedEdits.push({
      priority: 1,
      section: "Education",
      excerpt: findShortExcerpt(rawText, /education|degree|university|college/i, "No Education heading detected"),
      recommendation: "Add an Education section listing your degree, institution, and graduation year.",
      whyItHelps: "Automated screeners and student recruiters check academic degree and graduation cohort first.",
    });
  }
  if (!hasProjectsOrExp) {
    prioritizedEdits.push({
      priority: (prioritizedEdits.length + 1) as 1 | 2 | 3,
      section: "Projects / Experience",
      excerpt: findShortExcerpt(rawText, /project|experience|intern/i, "No Projects or Experience section detected"),
      recommendation: "Add 2–3 technical project or experience entries with clear deliverables and stack details.",
      whyItHelps: "Concrete project evidence demonstrates applied skill beyond keyword lists.",
    });
  }
  if (metricMatches < 2 && prioritizedEdits.length < 3) {
    prioritizedEdits.push({
      priority: (prioritizedEdits.length + 1) as 1 | 2 | 3,
      section: "Impact Metrics",
      excerpt: findShortExcerpt(rawText, /built|developed|implemented|created|worked/i, rawText.slice(0, 100)),
      recommendation: "Quantify real outcomes you actually measured (e.g., latency reduction, test coverage, users served).",
      whyItHelps: "Verifiable metrics distinguish active engineering work from passive coursework summaries.",
    });
  }
  if (verbHits < 3 && prioritizedEdits.length < 3) {
    prioritizedEdits.push({
      priority: (prioritizedEdits.length + 1) as 1 | 2 | 3,
      section: "Bullet Clarity",
      excerpt: findShortExcerpt(rawText, /responsible|worked|helped|made|project/i, rawText.slice(0, 100)),
      recommendation: "Start each bullet with a specific action verb (Built, Designed, Tested, Automated) while keeping facts exact.",
      whyItHelps: "Clear verb-first bullets make your direct contribution easy to scan in seconds.",
    });
  }
  if (roleAlignment && roleAlignment.missingKeywords.length > 0 && prioritizedEdits.length < 3) {
    prioritizedEdits.push({
      priority: (prioritizedEdits.length + 1) as 1 | 2 | 3,
      section: "Job Alignment",
      excerpt: findShortExcerpt(rawText, /skills|technologies|stack/i, rawText.slice(0, 100)),
      recommendation: `If you genuinely have hands-on experience with ${roleAlignment.missingKeywords.slice(0, 3).join(", ")}, mention where you used them in Skills or Projects.`,
      whyItHelps: "Helps recruiters and keyword filters connect your real work to the role description.",
    });
  }
  if (wordCount < 140 && prioritizedEdits.length < 3) {
    prioritizedEdits.push({
      priority: (prioritizedEdits.length + 1) as 1 | 2 | 3,
      section: "Detail Depth",
      excerpt: `${wordCount} words parsed`,
      recommendation: "Expand project architecture, tools used, and verified outcomes toward ~300–600 words.",
      whyItHelps: "Very short drafts omit context needed to evaluate technical depth.",
    });
  }

  const trimmedEdits = prioritizedEdits.slice(0, 3).map((e, i) => ({
    ...e,
    priority: (i + 1) as 1 | 2 | 3,
  }));

  const scoringDimensions: ScoringDimensionDetail[] = [
    {
      key: "extractableStructure",
      label: "Extractable Text & Structure",
      weightPercent: 25,
      score: extractableStructure,
      maxScore: 25,
      signals: [
        `${wordCount} words extracted across ${lineCount} lines`,
        wordCount >= 140 && wordCount <= 850 ? "Within 1-page concise student range" : "Word budget outside 140–850 range",
      ],
    },
    {
      key: "recognizableSections",
      label: "Recognizable Sections",
      weightPercent: 25,
      score: recognizableSections,
      maxScore: 25,
      signals: [
        `Education: ${hasEducation ? "detected" : "missing"}`,
        `Skills: ${hasSkillsSection ? "detected" : "missing"}`,
        `Projects/Experience: ${hasProjectsOrExp ? "detected" : "missing"}`,
        `Links/Contact: ${hasLinksOrContact ? "detected" : "missing"}`,
      ],
    },
    {
      key: "actionClarity",
      label: "Action & Technical Clarity",
      weightPercent: 25,
      score: actionClarity,
      maxScore: 25,
      signals: [
        `${verbHits} strong action verbs matched`,
        `${detectedSkills.length} technical keywords recognized`,
      ],
    },
    {
      key: "quantifiedImpact",
      label: "Measurable Impact",
      weightPercent: 25,
      score: quantifiedImpact,
      maxScore: 25,
      signals: [`${metricMatches} quantified outcome indicators detected`],
    },
  ];

  const checksPerformed: ResumeCheckItem[] = [
    {
      item: "File container & selectable text extraction",
      applicable: inputMode === "file",
      passed: inputMode === "file",
      note:
        inputMode === "file"
          ? `Extracted ${wordCount} words cleanly from ${options.fileName || "uploaded file"}`
          : "Not applicable (pasted plain text analyzed directly)",
    },
    {
      item: "Standard section headings (Education, Skills, Projects/Experience, Contact)",
      applicable: true,
      passed: sectionHits >= 3,
      note: `${sectionHits}/4 section groups detected`,
    },
    {
      item: "Strong action verbs across entries",
      applicable: true,
      passed: verbHits >= 3,
      note: `${verbHits} action verbs matched`,
    },
    {
      item: "Quantifiable engineering or project metrics",
      applicable: true,
      passed: metricMatches >= 2,
      note: `${metricMatches} metric statements detected`,
    },
    {
      item: "Concise readable word budget (140–850 words)",
      applicable: true,
      passed: wordCount >= 140 && wordCount <= 850,
      note: `${wordCount} words parsed`,
    },
  ];

  const improvements = trimmedEdits.map((e) => `${e.section}: ${e.recommendation}`);

  return {
    estimateTitle: "NIMBLUX ATS-readiness estimate",
    inputMode,
    fileName: options.fileName || null,
    overallScore,
    wordCount,
    detectedSkills,
    scoringDimensions,
    sectionScores: {
      sectionsCompleteness: recognizableSections,
      quantifiedImpact,
      actionClarity,
      keywordRelevance: extractableStructure,
    },
    missingKeywords: roleAlignment ? roleAlignment.missingKeywords : missingRoleKeywords,
    prioritizedEdits: trimmedEdits,
    improvements,
    checksPerformed,
    atsChecklist: checksPerformed.map((c) => ({
      item: c.item,
      passed: c.applicable ? c.passed : true,
      note: c.note,
    })),
    roleAlignment,
    sanitizedPreview: sanitized.slice(0, 600),
    disclaimer:
      "NIMBLUX ATS-readiness estimate evaluates observable text extractability and section structure only. It does not guarantee interviews or employer screening decisions.",
  };
}

export function analyzeResumeText(rawText: string, targetRole = "Software Engineer"): DeterministicResumeReport {
  const detailed = analyzeResumeDetailed({ rawText, targetRole, inputMode: "pasted_text" });
  return {
    overallScore: detailed.overallScore,
    wordCount: detailed.wordCount,
    detectedSkills: detailed.detectedSkills,
    sectionScores: detailed.sectionScores,
    missingKeywords: detailed.missingKeywords,
    improvements: detailed.improvements,
    atsChecklist: detailed.atsChecklist,
    sanitizedPreview: detailed.sanitizedPreview,
  };
}
