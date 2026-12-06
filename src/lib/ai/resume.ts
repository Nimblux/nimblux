import JSZip from "jszip";
import { stripPiiFromText } from "./sanitize";

const KNOWN_SKILLS = [
  "TypeScript", "JavaScript", "React", "Next.js", "Node.js", "Python", "Java", "C++", "C",
  "Go", "Rust", "SQL", "PostgreSQL", "MongoDB", "Redis", "Prisma", "Docker", "Kubernetes",
  "AWS", "GCP", "Azure", "Linux", "Git", "TensorFlow", "PyTorch", "Scikit-learn", "LLM",
  "NLP", "Tailwind CSS", "GraphQL", "REST API", "FastAPI", "Django", "Spring Boot", "Figma",
];

const ACTION_VERBS = [
  "built", "engineered", "designed", "implemented", "architected", "optimized", "reduced",
  "increased", "launched", "automated", "developed", "led", "mentored", "deployed", "scaled",
];

export async function extractTextFromUpload(buffer: Buffer, fileName: string, mimeType?: string): Promise<string> {
  const lower = fileName.toLowerCase();

  if (lower.endsWith(".txt") || lower.endsWith(".md") || mimeType?.startsWith("text/")) {
    return buffer.toString("utf8").replace(/\0/g, " ").trim();
  }

  if (lower.endsWith(".docx") || mimeType?.includes("wordprocessingml")) {
    try {
      const zip = await JSZip.loadAsync(buffer);
      const xmlFile = zip.file("word/document.xml");
      if (xmlFile) {
        const xml = await xmlFile.async("string");
        const stripped = xml
          .replace(/<\/w:p>/g, "\n")
          .replace(/<[^>]+>/g, " ")
          .replace(/[ \t]+/g, " ")
          .replace(/\n{3,}/g, "\n\n")
          .trim();
        if (stripped.length > 20) return stripped;
      }
    } catch {
      // Fallback below
    }
  }

  // Safe lightweight PDF readable text extractor (parenthesized PDF text strings + ASCII stream fallback)
  if (lower.endsWith(".pdf") || mimeType === "application/pdf") {
    const rawLatin = buffer.toString("latin1");
    const chunks: string[] = [];
    const tjRegex = /\(([^()\\]{2,200})\)\s*Tj/g;
    let m: RegExpExecArray | null;
    while ((m = tjRegex.exec(rawLatin)) !== null) {
      if (m[1]) chunks.push(m[1]);
    }
    const tjArrayRegex = /\[((?:[^\[\]]|\([^)]*\))*)\]\s*TJ/g;
    let block: RegExpExecArray | null;
    while ((block = tjArrayRegex.exec(rawLatin)) !== null) {
      const innerRegex = /\(([^()\\]{1,120})\)/g;
      let inner: RegExpExecArray | null;
      const parts: string[] = [];
      while ((inner = innerRegex.exec(block[1] || "")) !== null) {
        if (inner[1]) parts.push(inner[1]);
      }
      if (parts.length > 0) chunks.push(parts.join(""));
    }
    const joined = chunks
      .join(" ")
      .replace(/[^\x20-\x7E\n]/g, " ")
      .replace(/\s+/g, " ")
      .trim();

    if (joined.length >= 40) return joined;

    // Fallback: extract printable ASCII sequences for uncompressed PDFs
    const ascii = buffer
      .toString("utf8")
      .replace(/[^\x20-\x7E\n]/g, " ")
      .replace(/\s+/g, " ")
      .trim();
    return ascii.slice(0, 25000);
  }

  return buffer.toString("utf8").replace(/[^\x20-\x7E\n]/g, " ").trim();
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

export function analyzeResumeText(rawText: string, targetRole = "Software Engineer"): DeterministicResumeReport {
  const sanitized = stripPiiFromText(rawText || "");
  const lower = (rawText || "").toLowerCase();
  const words = sanitized.split(/\s+/).filter(Boolean);
  const wordCount = words.length;

  const hasEducation = /\b(education|university|college|b\.?tech|b\.?e\.?|bachelor|master|cgpa|gpa)\b/i.test(rawText);
  const hasSkills = /\b(skills|technologies|languages|frameworks|tools)\b/i.test(rawText);
  const hasProjectsOrExp = /\b(experience|internship|projects?|built|work history)\b/i.test(rawText);
  const hasLinksOrContact = /\b(github|linkedin|portfolio|@)\b/i.test(rawText);

  const sectionCount = [hasEducation, hasSkills, hasProjectsOrExp, hasLinksOrContact].filter(Boolean).length;
  const sectionsCompleteness = Math.round((sectionCount / 4) * 25);

  const metricMatches = (rawText.match(/\b\d+(?:\.\d+)?%|\b\d{2,}\+?\s*(?:users|ms|x|requests|students|hours|days)\b/gi) || []).length;
  const quantifiedImpact = Math.min(25, metricMatches * 6 + (metricMatches > 0 ? 7 : 0));

  const verbHits = ACTION_VERBS.filter((v) => new RegExp(`\\b${v}\\b`, "i").test(rawText)).length;
  const actionClarity = Math.min(25, verbHits * 4);

  const detectedSkills = KNOWN_SKILLS.filter((sk) =>
    new RegExp(`(^|[^a-z0-9])${sk.replace(/[.*+?^${}()|[\]\\]/g, "\\$&").toLowerCase()}([^a-z0-9]|$)`, "i").test(lower)
  );

  const roleKeywordBank: Record<string, string[]> = {
    "software": ["TypeScript", "JavaScript", "Python", "SQL", "Git", "REST API", "React", "Docker"],
    "ai": ["Python", "PyTorch", "TensorFlow", "SQL", "LLM", "NLP", "FastAPI", "Docker"],
    "ml": ["Python", "PyTorch", "Scikit-learn", "SQL", "TensorFlow", "Docker"],
    "backend": ["Node.js", "Python", "PostgreSQL", "Redis", "Docker", "REST API", "SQL"],
    "frontend": ["React", "TypeScript", "Next.js", "Tailwind CSS", "JavaScript", "Git"],
    "product": ["SQL", "Figma", "Python", "REST API", "Git"],
  };

  const roleLower = targetRole.toLowerCase();
  const expectedKeywords =
    Object.entries(roleKeywordBank).find(([k]) => roleLower.includes(k))?.[1] ||
    roleKeywordBank.software;

  const missingKeywords = expectedKeywords.filter(
    (k) => !detectedSkills.some((d) => d.toLowerCase() === k.toLowerCase())
  );

  const roleMatched = expectedKeywords.length - missingKeywords.length;
  const keywordRelevance = Math.min(25, Math.round((roleMatched / Math.max(1, expectedKeywords.length)) * 25) + Math.min(5, detectedSkills.length));

  const overallScore = Math.min(
    98,
    Math.max(15, sectionsCompleteness + quantifiedImpact + actionClarity + keywordRelevance)
  );

  const improvements: string[] = [];
  if (!hasEducation) improvements.push("Add an explicit Education section with degree, institution, and expected graduation year.");
  if (!hasProjectsOrExp) improvements.push("Add concrete Experience or Technical Projects bullets describing architecture and outcomes.");
  if (metricMatches < 2) improvements.push("Quantify at least 2–3 achievements with concrete numbers (latency reduced, users served, % accuracy/speedup).");
  if (verbHits < 3) improvements.push("Start bullet points with strong engineering verbs (Built, Designed, Optimized, Automated).");
  if (wordCount < 140) improvements.push("Resume text appears sparse; expand project stack, trade-offs, and measurable impact.");
  if (wordCount > 900) improvements.push("Tighten wording toward 1 concise page (~350–650 words) for student/fresher screening clarity.");
  if (missingKeywords.length > 0) improvements.push(`Consider highlighting verified experience in missing ${targetRole} keywords: ${missingKeywords.slice(0, 4).join(", ")}.`);

  const atsChecklist = [
    { item: "Standard section headings (Education, Skills, Experience/Projects)", passed: sectionCount >= 3, note: `${sectionCount}/4 standard sections detected` },
    { item: "Quantifiable engineering or leadership impact metrics", passed: metricMatches >= 2, note: `${metricMatches} metric statements detected` },
    { item: "Strong action verbs across experience bullets", passed: verbHits >= 3, note: `${verbHits} action verbs matched` },
    { item: "Concise readable resume word budget (140–850 words)", passed: wordCount >= 140 && wordCount <= 850, note: `${wordCount} words parsed` },
    { item: "Verifiable portfolio / GitHub / LinkedIn links included", passed: hasLinksOrContact, note: hasLinksOrContact ? "Profile link indicators present" : "No GitHub/LinkedIn/email marker found" },
  ];

  return {
    overallScore,
    wordCount,
    detectedSkills,
    sectionScores: {
      sectionsCompleteness,
      quantifiedImpact,
      actionClarity,
      keywordRelevance,
    },
    missingKeywords,
    improvements,
    atsChecklist,
    sanitizedPreview: sanitized.slice(0, 600),
  };
}
