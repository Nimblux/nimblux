import zlib from "zlib";
import JSZip from "jszip";
import { PDFDocument } from "pdf-lib";
import { z } from "zod";
import { describe, expect, it, vi } from "vitest";
import {
  analyzeResumeDetailed,
  extractTextFromUpload,
  ResumeExtractionError,
} from "../src/lib/ai/resume";
import { EMPTY_RESUME_DRAFT, normalizeResumeDraftForRender, ResumeDraft } from "../src/lib/ai/resume-types";
import { generateResumePdfBytes } from "../src/lib/ai/resume-pdf";
import {
  extractMatchSignalsFromResume,
  filterAndRankOpportunitiesForMatcher,
  OpportunityMatchCandidate,
} from "../src/lib/ai/matching";
import { AiProviderError, executeStructuredAiCall } from "../src/lib/ai/provider-adapter";

const SAMPLE_STUDENT_DRAFT: ResumeDraft = {
  fullName: "Riya Deshmukh",
  headline: "B.Tech IT Student • Backend & Applied ML",
  email: "riya.deshmukh@example.edu",
  phone: "+91 98111 22334",
  location: "Pune, India",
  linkedin: "linkedin.com/in/riya-demo",
  github: "github.com/riya-demo",
  portfolio: "",
  summary:
    "Undergraduate software builder focused on TypeScript APIs, PostgreSQL indexing, and reliable full-stack applications.",
  skills: "TypeScript, React, Next.js, Node.js, Python, PostgreSQL, Docker, Git",
  education: [
    {
      id: "edu-1",
      institution: "Pune Institute of Computer Technology",
      degree: "B.Tech in Information Technology",
      period: "2023 - 2027",
      grade: "CGPA: 8.8/10",
      details: "Data Structures, DBMS, Operating Systems",
    },
  ],
  projects: [
    {
      id: "proj-1",
      title: "Automated Timetable Conflict Solver",
      techStack: "TypeScript, Next.js, PostgreSQL",
      period: "2026",
      link: "github.com/riya-demo/timetable-solver",
      bullets:
        "Built constraint solver REST APIs serving 450 students across 12 lab sections.\nReduced scheduling conflicts by 92% using indexed transaction locks.",
    },
  ],
  experience: [],
  achievements: [],
};

async function createMinimalDocxBuffer(paragraphText: string): Promise<Buffer> {
  const zip = new JSZip();
  zip.file(
    "word/document.xml",
    `<?xml version="1.0" encoding="UTF-8" standalone="yes"?>
    <w:document xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main">
      <w:body>
        <w:p><w:r><w:t>${paragraphText}</w:t></w:r></w:p>
      </w:body>
    </w:document>`
  );
  return zip.generateAsync({ type: "nodebuffer" });
}

async function extractTextPerPdfPage(pdfBytes: Uint8Array): Promise<string[]> {
  const doc = await PDFDocument.load(pdfBytes);
  const pages = doc.getPages();
  const pageTexts: string[] = [];

  for (const p of pages) {
    const refContents = p.node.Contents();
    const rawPieces: string[] = [];
    if (refContents) {
      const contentsObj = doc.context.lookup(refContents);
      const streamList =
        contentsObj && typeof (contentsObj as any).asArray === "function"
          ? (contentsObj as any).asArray().map((ref: any) => doc.context.lookup(ref))
          : [contentsObj];

      for (const stream of streamList) {
        if (!stream || typeof (stream as any).getContents !== "function") continue;
        let bytes = Buffer.from((stream as any).getContents());
        try {
          bytes = Buffer.from(zlib.inflateSync(bytes));
        } catch {
          // uncompressed stream
        }
        const text = bytes.toString("latin1");
        const literals = text.match(/\((?:\\.|[^\\()])*\)/g) || [];
        for (const lit of literals) {
          rawPieces.push(lit.slice(1, -1).replace(/\\([()\\])/g, "$1"));
        }
      }
    }
    pageTexts.push(rawPieces.join(" "));
  }
  return pageTexts;
}

describe("Phase 4A: Resume Extractor & Detailed ATS-Readiness Analyzer", () => {
  it("extracts text cleanly from generated selectable PDF and DOCX files", async () => {
    const pdfBytes = await generateResumePdfBytes(SAMPLE_STUDENT_DRAFT);
    const extractedPdf = await extractTextFromUpload(Buffer.from(pdfBytes), "riya-resume.pdf", "application/pdf");
    expect(extractedPdf).toContain("Riya Deshmukh");
    expect(extractedPdf).toContain("Automated Timetable Conflict Solver");
    expect(extractedPdf).toContain("PostgreSQL");

    const docxBuf = await createMinimalDocxBuffer(
      "Education: B.Tech Computer Science 2027. Skills: TypeScript, Python, SQL. Built API gateway serving 500 users."
    );
    const extractedDocx = await extractTextFromUpload(docxBuf, "student.docx");
    expect(extractedDocx).toContain("TypeScript, Python, SQL");
  });

  it("rejects empty text, unsupported files, and image-only scanned PDFs without emitting a score", async () => {
    await expect(
      extractTextFromUpload(Buffer.from("png-binary-bytes"), "avatar.png", "image/png")
    ).rejects.toMatchObject({ code: "UNSUPPORTED_FORMAT" });

    const scannedPdfBuffer = Buffer.from(
      "%PDF-1.4\n1 0 obj\n<< /Type /XObject /Subtype /Image /Width 800 /Height 1000 >>\nstream\n\x00\x01\x02\x03imagebytes\nendstream\nendobj\n%%EOF"
    );
    await expect(
      extractTextFromUpload(scannedPdfBuffer, "scanned.pdf", "application/pdf")
    ).rejects.toBeInstanceOf(ResumeExtractionError);
    await expect(
      extractTextFromUpload(scannedPdfBuffer, "scanned.pdf", "application/pdf")
    ).rejects.toMatchObject({ code: "SCANNED_OR_UNREADABLE_PDF" });

    expect(() => analyzeResumeDetailed({ rawText: "too short", inputMode: "pasted_text" })).toThrowError(
      ResumeExtractionError
    );
  });

  it("keeps general ATS-readiness overallScore identical when omitting vs supplying a Job Description, and caps edits at 3", () => {
    const sampleText = `
      Education: B.Tech Computer Engineering, COEP (2023-2027)
      Skills: TypeScript, React, Next.js, PostgreSQL
      Projects: Built lab booking scheduler for 320 students reducing conflicts.
      GitHub: github.com/student-demo
    `;

    const withoutJd = analyzeResumeDetailed({
      rawText: sampleText,
      inputMode: "pasted_text",
      targetRole: "Backend Engineer",
    });

    const withJd = analyzeResumeDetailed({
      rawText: sampleText,
      inputMode: "pasted_text",
      targetRole: "Backend Engineer",
      jobDescription: "Looking for Go, Kubernetes, Kafka, Terraform, gRPC microservices experience with 50% latency SLA.",
    });

    expect(withoutJd.estimateTitle).toBe("NIMBLUX ATS-readiness estimate");
    expect(withoutJd.scoringDimensions).toHaveLength(4);
    expect(withoutJd.overallScore).toBe(withJd.overallScore);
    expect(withoutJd.roleAlignment).toBeNull();
    expect(withJd.roleAlignment).not.toBeNull();
    expect(withJd.roleAlignment?.missingKeywords).toContain("Kubernetes");
    expect(withoutJd.prioritizedEdits.length).toBeLessThanOrEqual(3);
    expect(withJd.prioritizedEdits.length).toBeLessThanOrEqual(3);
    expect(withoutJd.checksPerformed.find((c) => c.item.includes("File container"))?.applicable).toBe(false);
  });
});

describe("Phase 4B: Single-Column Resume Maker & Selectable PDF Export", () => {
  it("omits empty sections cleanly and exports a 1-page selectable-text student PDF with 0 Experience", async () => {
    const normalized = normalizeResumeDraftForRender({
      ...EMPTY_RESUME_DRAFT,
      ...SAMPLE_STUDENT_DRAFT,
    });
    expect(normalized.experience).toHaveLength(0);
    expect(normalized.achievements).toHaveLength(0);

    const pdfBytes = await generateResumePdfBytes(SAMPLE_STUDENT_DRAFT);
    const doc = await PDFDocument.load(pdfBytes);
    expect(doc.getPageCount()).toBe(1);

    const extracted = await extractTextFromUpload(Buffer.from(pdfBytes), "student-1p.pdf");
    expect(extracted).toContain("Riya Deshmukh");
    expect(extracted).not.toContain("EXPERIENCE");
    expect(extracted).not.toContain("ACHIEVEMENTS");
  });

  it("handles a multi-section 2-page PDF cleanly without trailing orphan headings", async () => {
    const richDraft: ResumeDraft = {
      ...SAMPLE_STUDENT_DRAFT,
      projects: Array.from({ length: 4 }, (_, i) => ({
        id: `p-${i}`,
        title: `Distributed Telemetry Platform v${i + 1}`,
        techStack: "TypeScript, Go, PostgreSQL, Redis, Docker",
        period: `2025 - 2026`,
        link: `github.com/riya-demo/telemetry-${i + 1}`,
        bullets: [
          `Architected low-overhead ingestion workers processing 1800 events per second in benchmark environment ${i + 1}.`,
          `Designed normalized PostgreSQL partitions cutting analytical query p95 response times from 640ms to 110ms.`,
          `Implemented deterministic schema validation and zero-downtime migration scripts for three staging clusters.`,
        ].join("\n"),
      })),
      experience: Array.from({ length: 3 }, (_, i) => ({
        id: `x-${i}`,
        role: `Software Engineering Intern Cohort ${i + 1}`,
        organization: `Apex Cloud Systems Unit ${i + 1}`,
        location: "Remote",
        period: `Summer 202${4 + (i % 2)}`,
        bullets: [
          `Developed modular TypeScript SDK wrappers covering 24 authenticated REST endpoints and typed error handling.`,
          `Automated nightly integration suites across 48 test assertions with reproducible PostgreSQL snapshots.`,
          `Collaborated with backend maintainers on rate-limiting middleware holding p99 under 85ms.`,
        ].join("\n"),
      })),
      achievements: [
        {
          id: "ach-1",
          title: "Smart India Hackathon Software Track Finalist",
          issuer: "Ministry of Education Innovation Cell",
          year: "2025",
          details: "Built offline-first transit validator across 5 student engineers",
        },
      ],
    };

    const pdfBytes = await generateResumePdfBytes(richDraft);
    const doc = await PDFDocument.load(pdfBytes);
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(2);

    const perPageTexts = await extractTextPerPdfPage(pdfBytes);
    const sectionHeadings = ["SUMMARY", "TECHNICAL SKILLS", "EDUCATION", "PROJECTS", "EXPERIENCE", "ACHIEVEMENTS & CERTIFICATIONS"];

    // No page may end immediately after emitting one of the section headings with no body lines after it
    for (const pageText of perPageTexts) {
      const trimmed = pageText.trim();
      for (const heading of sectionHeadings) {
        expect(trimmed.endsWith(heading)).toBe(false);
      }
    }
  });
});

describe("Phase 4C: Matcher Grounding, Paid Enforcement & Zero-Match Relaxation", () => {
  const future = new Date(Date.now() + 10 * 24 * 60 * 60 * 1000);
  const candidates: OpportunityMatchCandidate[] = [
    {
      id: "paid-remote",
      title: "Backend Engineering Intern (Stipend ₹25,000/month)",
      slug: "backend-eng-intern-paid-remote",
      category: "internships",
      organization: "Credence Stack",
      mode: "REMOTE",
      location: "Remote, India",
      skills: "TypeScript, Node.js, PostgreSQL",
      educationLevel: "UG",
      graduationYear: "2026, 2027",
      compensationType: "PAID",
      stipend: "₹25,000/month",
      feeType: "FREE",
      registrationFee: "Free",
      deadline: future,
      status: "APPROVED",
    },
    {
      id: "undisclosed-remote",
      title: "ML Research Fellow — Sustainable AI",
      slug: "ml-fellow-undisclosed",
      category: "fellowships",
      organization: "Research Lab",
      mode: "REMOTE",
      location: "Remote",
      skills: "Python, PyTorch",
      educationLevel: "UG",
      compensationType: "NOT_DISCLOSED",
      feeType: "NOT_DISCLOSED",
      deadline: future,
      status: "APPROVED",
    },
    {
      id: "unpaid-remote",
      title: "Open Source Volunteer Mentorship",
      slug: "oss-volunteer-unpaid",
      category: "internships",
      organization: "OSS Org",
      mode: "REMOTE",
      location: "Remote",
      skills: "TypeScript, Git",
      educationLevel: "UG",
      compensationType: "UNPAID",
      stipend: "Unpaid",
      feeType: "FREE",
      deadline: future,
      status: "APPROVED",
    },
    {
      id: "onsite-paid",
      title: "On-site Systems Intern",
      slug: "onsite-systems-intern",
      category: "internships",
      organization: "Bengaluru Core",
      mode: "ONSITE",
      location: "Bengaluru",
      skills: "C++, Linux",
      educationLevel: "UG",
      compensationType: "PAID",
      stipend: "₹30,000/month",
      feeType: "FREE",
      deadline: future,
      status: "APPROVED",
    },
    {
      id: "sparse-hackathon",
      title: "Weekend Campus Build Sprint",
      slug: "campus-build-sprint",
      category: "hackathons",
      organization: "Student Guild",
      mode: "REMOTE",
      location: "Remote",
      skills: null,
      preferredSkills: null,
      eligibility: null,
      compensationType: "NOT_DISCLOSED",
      feeType: "NOT_DISCLOSED",
      deadline: future,
      status: "APPROVED",
    },
  ];

  it("extracts resume skills, enforces Paid + Remote strictly, and flags sparse listings", () => {
    const signals = extractMatchSignalsFromResume(
      "B.Tech CS 2027 student skilled in TypeScript, Node.js, PostgreSQL, and Git."
    );
    expect(signals.skills).toEqual(expect.arrayContaining(["TypeScript", "Node.js", "PostgreSQL"]));

    const paidRemote = filterAndRankOpportunitiesForMatcher({
      profile: { educationLevel: "UG", graduationYear: "2027" },
      resumeText: "B.Tech CS 2027 student with TypeScript, Node.js, PostgreSQL",
      constraints: { paidOnly: true, remoteOnly: true, category: "all", deadline: "open" },
      candidates,
    });

    expect(paidRemote.matches.map((m) => m.opportunity.id)).toEqual(["paid-remote"]);
    expect(paidRemote.matches[0].financial.compensationLabel).toContain("25,000");
    expect(paidRemote.matches[0].evidence.userSignals.join(" ")).toContain("TypeScript");

    const allRemote = filterAndRankOpportunitiesForMatcher({
      profile: { educationLevel: "UG", graduationYear: "2027", skills: "TypeScript" },
      constraints: { paidOnly: false, remoteOnly: true, category: "all", deadline: "open" },
      candidates,
    });
    const sparseCard = allRemote.matches.find((m) => m.opportunity.id === "sparse-hackathon");
    expect(sparseCard?.sparseNotice).toContain("Limited listing evidence");
  });

  it("suggests concrete constraint relaxations when 0 listings satisfy strict filters", () => {
    const empty = filterAndRankOpportunitiesForMatcher({
      profile: { educationLevel: "UG", skills: "TypeScript, Python" },
      constraints: { paidOnly: true, remoteOnly: true, category: "hackathons", deadline: "open" },
      candidates,
    });

    expect(empty.eligibleCount).toBe(0);
    expect(empty.matches).toHaveLength(0);
    expect(empty.relaxationSuggestions.some((s) => s.key === "paidOnly" && s.projectedCount >= 1)).toBe(true);
    expect(empty.relaxationSuggestions.some((s) => s.key === "category" && s.projectedCount >= 1)).toBe(true);
  });
});

describe("Phase 4D: Isolated AI Provider Adapter Error & PII Handling", () => {
  it("strips PII before external calls and surfaces 429, timeout, malformed JSON, and prod unconfigured errors cleanly", async () => {
    const originalEnv = { ...process.env };
    try {
      vi.stubEnv("NODE_ENV", "production");
      delete process.env.GEMINI_API_KEY;
      delete process.env.OPENAI_API_KEY;

      await expect(
        executeStructuredAiCall({
          systemInstruction: "Polish",
          userPayload: "secret@email.com",
          schema: z.object({ ok: z.boolean() }),
          syntheticFallback: () => ({ ok: true }),
        })
      ).rejects.toMatchObject({ code: "PROVIDER_UNCONFIGURED", statusCode: 503 });

      vi.stubEnv("GEMINI_API_KEY", "test-only-key");
      let capturedBody = "";
      await expect(
        executeStructuredAiCall({
          systemInstruction: "Polish",
          userPayload: "Reach student@university.edu or +91 9876543210",
          schema: z.object({ ok: z.boolean() }),
          syntheticFallback: () => ({ ok: true }),
          fetchImpl: async (_url, init) => {
            capturedBody = String(init?.body || "");
            return new Response("{}", { status: 429 });
          },
        })
      ).rejects.toBeInstanceOf(AiProviderError);
      expect(capturedBody).not.toContain("student@university.edu");
      expect(capturedBody).toContain("[email-redacted]");

      await expect(
        executeStructuredAiCall({
          systemInstruction: "Polish",
          userPayload: "valid payload",
          schema: z.object({ proposedText: z.string() }),
          syntheticFallback: () => ({ proposedText: "ok" }),
          fetchImpl: async () =>
            new Response(
              JSON.stringify({ candidates: [{ content: { parts: [{ text: "not-valid-json{" }] } }] }),
              { status: 200 }
            ),
        })
      ).rejects.toMatchObject({ code: "MALFORMED_RESPONSE", statusCode: 502 });

      await expect(
        executeStructuredAiCall({
          systemInstruction: "Polish",
          userPayload: "valid payload",
          schema: z.object({ proposedText: z.string() }),
          syntheticFallback: () => ({ proposedText: "ok" }),
          fetchImpl: async () => {
            const err = new Error("Aborted");
            err.name = "AbortError";
            throw err;
          },
        })
      ).rejects.toMatchObject({ code: "TIMEOUT", statusCode: 504 });
    } finally {
      vi.unstubAllEnvs();
      process.env = originalEnv;
    }
  });
});
