"use client";

import React, { useEffect, useRef, useState } from "react";
import {
  ArrowDown,
  ArrowUp,
  Check,
  Download,
  Eye,
  FilePlus2,
  PencilLine,
  Plus,
  Printer,
  RotateCcw,
  Sparkles,
  Trash2,
  X,
} from "lucide-react";
import {
  EMPTY_RESUME_DRAFT,
  normalizeResumeDraftForRender,
  ResumeAchievementEntry,
  ResumeDraft,
  ResumeEducationEntry,
  ResumeExperienceEntry,
  ResumeProjectEntry,
} from "@/lib/ai/resume-types";
import { generateResumePdfBytes } from "@/lib/ai/resume-pdf";

const DRAFT_STORAGE_KEY = "nimblux_resume_maker_draft_v1";

const STUDENT_SAMPLE_DRAFT: ResumeDraft = {
  fullName: "Aarav Kulkarni",
  headline: "B.Tech Computer Science Student • Full-Stack & ML Engineering",
  email: "aarav.kulkarni@example.edu",
  phone: "+91 98000 12345",
  location: "Pune, India",
  linkedin: "linkedin.com/in/aarav-kulkarni-demo",
  github: "github.com/aarav-demo",
  portfolio: "",
  summary:
    "Final-year undergraduate building accessible Next.js web applications and Python APIs with clean TypeScript interfaces and tested backend workflows.",
  skills: "TypeScript, React, Next.js, Node.js, Python, PostgreSQL, Prisma, Docker, Git",
  education: [
    {
      id: "edu-sample-1",
      institution: "COEP Technological University",
      degree: "B.Tech in Computer Engineering",
      period: "2023 – 2027",
      grade: "CGPA: 8.6 / 10",
      details: "Relevant coursework: Data Structures, Operating Systems, Database Management Systems",
    },
  ],
  projects: [
    {
      id: "proj-sample-1",
      title: "Campus Queue & Lab Scheduler",
      techStack: "Next.js, TypeScript, PostgreSQL, Prisma",
      period: "Jan 2026 – Mar 2026",
      link: "github.com/aarav-demo/lab-scheduler",
      bullets:
        "Built role-based lab slot booking APIs serving 320 undergraduate students during peak exam weeks.\nReduced double-booking conflicts by implementing transactional database locks and automated calendar ICS exports.",
    },
    {
      id: "proj-sample-2",
      title: "Offline Lecture Transcript Indexer",
      techStack: "Python, FastAPI, SQLite",
      period: "Aug 2025 – Nov 2025",
      link: "",
      bullets:
        "Implemented keyword and timestamp indexing across 45 recorded course lectures with sub-120ms query response.",
    },
  ],
  experience: [],
  achievements: [],
};

interface RewritePreviewState {
  targetKey: string;
  sectionType: "summary" | "project_bullet" | "experience_bullet" | "achievement";
  originalText: string;
  proposedText: string;
  provider: string;
  usedSyntheticFixture: boolean;
  safeToReview: boolean;
  apply: (acceptedText: string) => void;
}

function moveItem<T>(list: T[], index: number, direction: -1 | 1): T[] {
  const nextIndex = index + direction;
  if (nextIndex < 0 || nextIndex >= list.length) return list;
  const copy = [...list];
  const [picked] = copy.splice(index, 1);
  copy.splice(nextIndex, 0, picked);
  return copy;
}

export default function ResumeMaker({
  initialName,
  onUseInMatcher,
}: {
  initialName?: string | null;
  onUseInMatcher?: (text: string) => void;
}) {
  const [draft, setDraft] = useState<ResumeDraft>(() => ({
    ...EMPTY_RESUME_DRAFT,
    fullName: initialName || "",
  }));
  const [hydrated, setHydrated] = useState(false);
  const [mobilePane, setMobilePane] = useState<"editor" | "preview">("editor");
  const [targetRole, setTargetRole] = useState("Software Engineer Intern");
  const [exportingPdf, setExportingPdf] = useState(false);
  const [statusMessage, setStatusMessage] = useState("");
  const [rewriteLoadingKey, setRewriteLoadingKey] = useState<string | null>(null);
  const [rewriteError, setRewriteError] = useState("");
  const [rewritePreview, setRewritePreview] = useState<RewritePreviewState | null>(null);
  const lastSavedRef = useRef<string>("");

  useEffect(() => {
    try {
      const saved = window.localStorage.getItem(DRAFT_STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved) as Partial<ResumeDraft>;
        if (parsed && typeof parsed === "object") {
          setDraft({
            ...EMPTY_RESUME_DRAFT,
            ...parsed,
            education: Array.isArray(parsed.education) ? parsed.education : EMPTY_RESUME_DRAFT.education,
            projects: Array.isArray(parsed.projects) ? parsed.projects : EMPTY_RESUME_DRAFT.projects,
            experience: Array.isArray(parsed.experience) ? parsed.experience : [],
            achievements: Array.isArray(parsed.achievements) ? parsed.achievements : [],
          });
          lastSavedRef.current = saved;
        }
      }
    } catch {
      // ignore localStorage read errors cleanly
    } finally {
      setHydrated(true);
    }
  }, []);

  useEffect(() => {
    if (!hydrated) return;
    try {
      const serialized = JSON.stringify(draft);
      if (serialized !== lastSavedRef.current) {
        window.localStorage.setItem(DRAFT_STORAGE_KEY, serialized);
        lastSavedRef.current = serialized;
      }
    } catch {
      // ignore storage quota errors
    }
  }, [draft, hydrated]);

  const normalizedPreview = normalizeResumeDraftForRender(draft);

  const requestRewrite = async (
    targetKey: string,
    sectionType: "summary" | "project_bullet" | "experience_bullet" | "achievement",
    text: string,
    apply: (acceptedText: string) => void
  ) => {
    if (rewriteLoadingKey) return;
    setRewriteError("");
    setRewritePreview(null);
    const trimmed = text.trim();
    if (trimmed.length < 15) {
      setRewriteError("Write at least 15 characters in that field before requesting a phrasing suggestion.");
      return;
    }

    setRewriteLoadingKey(targetKey);
    try {
      const res = await fetch("/api/ai/rewrite", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          sectionType,
          text: trimmed,
          targetRole,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        setRewriteError(data.error || "Unable to generate wording suggestion.");
        return;
      }
      setRewritePreview({
        targetKey,
        sectionType,
        originalText: trimmed,
        proposedText: data.proposedText,
        provider: data.provider || "SYNTHETIC_FIXTURE",
        usedSyntheticFixture: Boolean(data.usedSyntheticFixture),
        safeToReview: Boolean(data.preservedFactsCheck?.safeToReview),
        apply,
      });
    } catch {
      setRewriteError("Network error while reaching AI phrasing helper. You can keep editing manually.");
    } finally {
      setRewriteLoadingKey(null);
    }
  };

  const handleDownloadPdf = async () => {
    if (exportingPdf) return;
    setExportingPdf(true);
    setStatusMessage("");
    try {
      const bytes = await generateResumePdfBytes(draft);
      const bufferCopy = new Uint8Array(bytes.byteLength);
      bufferCopy.set(bytes);
      const blob = new Blob([bufferCopy.buffer], { type: "application/pdf" });
      const url = URL.createObjectURL(blob);
      const slugBase = (normalizedPreview.fullName || "nimblux-resume")
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      const link = document.createElement("a");
      link.href = url;
      link.download = `${slugBase || "nimblux"}-resume.pdf`;
      document.body.appendChild(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
      setStatusMessage("Exported selectable-text single-column PDF.");
    } catch {
      setStatusMessage("Could not generate PDF export. Check that characters are valid text and retry.");
    } finally {
      setExportingPdf(false);
    }
  };

  const handlePrintPdf = () => {
    setMobilePane("preview");
    setTimeout(() => {
      window.print();
    }, 60);
  };

  const buildPlainTextSummaryForMatcher = () => {
    const parts = [
      normalizedPreview.headline,
      normalizedPreview.summary,
      normalizedPreview.skillsList.length ? `Skills: ${normalizedPreview.skillsList.join(", ")}` : "",
      ...normalizedPreview.education.map((e) => `${e.degree} at ${e.institution} ${e.period}`),
      ...normalizedPreview.projects.map((p) => `${p.title} (${p.techStack}): ${p.bulletList.join(" ")}`),
      ...normalizedPreview.experience.map((x) => `${x.role} at ${x.organization}: ${x.bulletList.join(" ")}`),
    ].filter(Boolean);
    return parts.join("\n");
  };

  const addEducation = () =>
    setDraft((prev) => ({
      ...prev,
      education: [
        ...prev.education,
        { id: `edu-${Date.now()}`, institution: "", degree: "", period: "", grade: "", details: "" },
      ],
    }));

  const addProject = () =>
    setDraft((prev) => ({
      ...prev,
      projects: [
        ...prev.projects,
        { id: `proj-${Date.now()}`, title: "", techStack: "", period: "", link: "", bullets: "" },
      ],
    }));

  const addExperience = () =>
    setDraft((prev) => ({
      ...prev,
      experience: [
        ...prev.experience,
        { id: `exp-${Date.now()}`, role: "", organization: "", location: "", period: "", bullets: "" },
      ],
    }));

  const addAchievement = () =>
    setDraft((prev) => ({
      ...prev,
      achievements: [
        ...prev.achievements,
        { id: `ach-${Date.now()}`, title: "", issuer: "", year: "", details: "" },
      ],
    }));

  return (
    <div className="space-y-6">
      {/* Toolbar */}
      <div className="print:hidden bg-[#111615] border border-white/[0.08] rounded-xl p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div>
          <h2 className="text-lg font-bold text-[#F5F1E8]">Single-Column Student Résumé Maker</h2>
          <p className="text-xs text-[#A9AAA5] mt-1">
            Drafts autosave locally in your browser. Empty sections are omitted cleanly, and exported PDFs keep selectable text.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <button
            type="button"
            onClick={() => {
              setDraft(STUDENT_SAMPLE_DRAFT);
              setRewritePreview(null);
              setRewriteError("");
              setStatusMessage("Loaded editable 1-page student sample (no empty Work Experience section shown).");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-xs font-medium text-[#F5F1E8] transition-colors"
          >
            <FilePlus2 className="w-3.5 h-3.5 text-[#D8B77A]" /> Load Student Sample
          </button>

          <button
            type="button"
            onClick={() => {
              setDraft(EMPTY_RESUME_DRAFT);
              setRewritePreview(null);
              setRewriteError("");
              setStatusMessage("Cleared draft to blank template.");
            }}
            className="inline-flex items-center gap-1.5 px-3 py-2 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs font-medium text-[#A9AAA5] hover:text-[#F5F1E8] transition-colors"
          >
            <RotateCcw className="w-3.5 h-3.5" /> Clear Draft
          </button>

          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#151A18] hover:bg-white/[0.08] border border-white/[0.12] text-xs font-semibold text-[#F5F1E8] transition-colors"
          >
            <Printer className="w-3.5 h-3.5 text-[#D8B77A]" /> Print / Save PDF
          </button>

          <button
            type="button"
            onClick={handleDownloadPdf}
            disabled={exportingPdf}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-lg bg-[#D8B77A] hover:bg-[#e5c589] text-[#090B0B] text-xs font-bold transition-colors disabled:opacity-60"
          >
            <Download className="w-3.5 h-3.5" />
            {exportingPdf ? "Generating PDF..." : "Download Selectable PDF"}
          </button>
        </div>
      </div>

      {statusMessage && (
        <div role="status" className="print:hidden px-4 py-2.5 rounded-lg bg-[#8FA58E]/10 border border-[#8FA58E]/30 text-xs text-[#8FA58E]">
          {statusMessage}
        </div>
      )}

      {rewriteError && (
        <div role="alert" className="print:hidden px-4 py-3 rounded-lg bg-[#D8B77A]/10 border border-[#D8B77A]/35 text-xs text-[#F5F1E8] flex items-start justify-between gap-3">
          <span>{rewriteError}</span>
          <button
            type="button"
            onClick={() => setRewriteError("")}
            aria-label="Dismiss phrasing error"
            className="text-[#A9AAA5] hover:text-white"
          >
            <X className="w-4 h-4" />
          </button>
        </div>
      )}

      {rewritePreview && (
        <div
          role="region"
          aria-label="AI wording suggestion review"
          className="print:hidden bg-[#151A18] border border-[#D8B77A]/40 rounded-xl p-4 sm:p-5 space-y-3"
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-[#D8B77A]" />
              <span className="text-sm font-semibold text-[#F5F1E8]">
                Review AI Wording Suggestion Before Applying
              </span>
            </div>
            <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-white/[0.06] text-[#D8B77A]">
              {rewritePreview.usedSyntheticFixture
                ? "Local Synthetic Rewrite (Dev/Test)"
                : `Provider: ${rewritePreview.provider}`}
            </span>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
            <div className="p-3 rounded-lg bg-[#0B0E0D] border border-white/[0.06]">
              <p className="text-[10px] uppercase tracking-wider text-[#A9AAA5] mb-1">Your current text</p>
              <p className="text-[#A9AAA5] whitespace-pre-line">{rewritePreview.originalText}</p>
            </div>
            <div className="p-3 rounded-lg bg-[#0B0E0D] border border-[#D8B77A]/30">
              <p className="text-[10px] uppercase tracking-wider text-[#D8B77A] mb-1">Proposed polish (editable after applying)</p>
              <p className="text-[#F5F1E8] whitespace-pre-line">{rewritePreview.proposedText}</p>
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-[11px] text-[#A9AAA5]">
              {rewritePreview.safeToReview
                ? "Fact check: all original numbers/metrics preserved; no invented figures detected. Verify wording matches your real experience."
                : "Notice: verify every date, figure, and detail before accepting."}
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setRewritePreview(null)}
                className="px-3 py-1.5 rounded-lg bg-white/[0.06] hover:bg-white/[0.1] text-xs font-medium text-[#A9AAA5]"
              >
                Discard
              </button>
              <button
                type="button"
                onClick={() => {
                  rewritePreview.apply(rewritePreview.proposedText);
                  setRewritePreview(null);
                  setStatusMessage("Applied wording revision to draft.");
                }}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-[#D8B77A] hover:bg-[#e5c589] text-[#090B0B] text-xs font-bold"
              >
                <Check className="w-3.5 h-3.5" /> Accept Revision
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Mobile / Tablet View Toggle */}
      <div className="print:hidden xl:hidden flex items-center gap-2">
        <button
          type="button"
          onClick={() => setMobilePane("editor")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border ${
            mobilePane === "editor"
              ? "bg-[#D8B77A] text-[#090B0B] border-[#D8B77A]"
              : "bg-[#111615] text-[#A9AAA5] border-white/[0.08]"
          }`}
        >
          <PencilLine className="w-3.5 h-3.5" /> Edit Sections
        </button>
        <button
          type="button"
          onClick={() => setMobilePane("preview")}
          className={`inline-flex items-center gap-1.5 px-4 py-2 rounded-lg text-xs font-semibold border ${
            mobilePane === "preview"
              ? "bg-[#D8B77A] text-[#090B0B] border-[#D8B77A]"
              : "bg-[#111615] text-[#A9AAA5] border-white/[0.08]"
          }`}
        >
          <Eye className="w-3.5 h-3.5" /> Live Sheet Preview
        </button>
      </div>

      {/* Main Split Workspace */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-6 items-start">
        {/* Structured Form Column */}
        <div className={`print:hidden xl:col-span-6 space-y-5 ${mobilePane === "preview" ? "hidden xl:block" : ""}`}>
          {/* Target role for optional AI polish */}
          <div className="bg-[#111615] border border-white/[0.08] rounded-xl p-4 space-y-2">
            <label htmlFor="maker-target-role" className="block text-xs font-semibold text-[#F5F1E8]">
              Target Role Context (used only if you click &ldquo;Polish with AI&rdquo;)
            </label>
            <input
              id="maker-target-role"
              type="text"
              value={targetRole}
              onChange={(e) => setTargetRole(e.target.value)}
              placeholder="e.g. Software Engineer Intern, Backend Developer"
              className="w-full h-9 px-3 rounded-lg bg-[#0B0E0D] border border-white/[0.08] text-sm text-[#F5F1E8]"
            />
          </div>

          {/* Contact */}
          <section aria-labelledby="maker-contact-h" className="bg-[#111615] border border-white/[0.08] rounded-xl p-5 space-y-3">
            <h3 id="maker-contact-h" className="text-sm font-bold text-[#F5F1E8]">1. Contact Information</h3>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="maker-fullName" className="block text-[11px] text-[#A9AAA5] mb-1">Full Name</label>
                <input
                  id="maker-fullName"
                  type="text"
                  value={draft.fullName}
                  onChange={(e) => setDraft({ ...draft, fullName: e.target.value })}
                  placeholder="Ananya Verma"
                  className="w-full h-9 px-3 rounded-lg bg-[#0B0E0D] border border-white/[0.08] text-sm text-[#F5F1E8]"
                />
              </div>
              <div>
                <label htmlFor="maker-headline" className="block text-[11px] text-[#A9AAA5] mb-1">Headline / Track</label>
                <input
                  id="maker-headline"
                  type="text"
                  value={draft.headline}
                  onChange={(e) => setDraft({ ...draft, headline: e.target.value })}
                  placeholder="B.Tech CSE • Backend & AI Systems"
                  className="w-full h-9 px-3 rounded-lg bg-[#0B0E0D] border border-white/[0.08] text-sm text-[#F5F1E8]"
                />
              </div>
              <div>
                <label htmlFor="maker-email" className="block text-[11px] text-[#A9AAA5] mb-1">Email</label>
                <input
                  id="maker-email"
                  type="email"
                  value={draft.email}
                  onChange={(e) => setDraft({ ...draft, email: e.target.value })}
                  placeholder="you@university.edu"
                  className="w-full h-9 px-3 rounded-lg bg-[#0B0E0D] border border-white/[0.08] text-sm text-[#F5F1E8]"
                />
              </div>
              <div>
                <label htmlFor="maker-phone" className="block text-[11px] text-[#A9AAA5] mb-1">Phone (optional)</label>
                <input
                  id="maker-phone"
                  type="text"
                  value={draft.phone}
                  onChange={(e) => setDraft({ ...draft, phone: e.target.value })}
                  placeholder="+91 ..."
                  className="w-full h-9 px-3 rounded-lg bg-[#0B0E0D] border border-white/[0.08] text-sm text-[#F5F1E8]"
                />
              </div>
              <div>
                <label htmlFor="maker-location" className="block text-[11px] text-[#A9AAA5] mb-1">City / Country</label>
                <input
                  id="maker-location"
                  type="text"
                  value={draft.location}
                  onChange={(e) => setDraft({ ...draft, location: e.target.value })}
                  placeholder="Bengaluru, India"
                  className="w-full h-9 px-3 rounded-lg bg-[#0B0E0D] border border-white/[0.08] text-sm text-[#F5F1E8]"
                />
              </div>
              <div>
                <label htmlFor="maker-github" className="block text-[11px] text-[#A9AAA5] mb-1">GitHub</label>
                <input
                  id="maker-github"
                  type="text"
                  value={draft.github}
                  onChange={(e) => setDraft({ ...draft, github: e.target.value })}
                  placeholder="github.com/username"
                  className="w-full h-9 px-3 rounded-lg bg-[#0B0E0D] border border-white/[0.08] text-sm text-[#F5F1E8]"
                />
              </div>
              <div>
                <label htmlFor="maker-linkedin" className="block text-[11px] text-[#A9AAA5] mb-1">LinkedIn</label>
                <input
                  id="maker-linkedin"
                  type="text"
                  value={draft.linkedin}
                  onChange={(e) => setDraft({ ...draft, linkedin: e.target.value })}
                  placeholder="linkedin.com/in/username"
                  className="w-full h-9 px-3 rounded-lg bg-[#0B0E0D] border border-white/[0.08] text-sm text-[#F5F1E8]"
                />
              </div>
              <div>
                <label htmlFor="maker-portfolio" className="block text-[11px] text-[#A9AAA5] mb-1">Portfolio / Website</label>
                <input
                  id="maker-portfolio"
                  type="text"
                  value={draft.portfolio}
                  onChange={(e) => setDraft({ ...draft, portfolio: e.target.value })}
                  placeholder="portfolio.dev"
                  className="w-full h-9 px-3 rounded-lg bg-[#0B0E0D] border border-white/[0.08] text-sm text-[#F5F1E8]"
                />
              </div>
            </div>
          </section>

          {/* Summary */}
          <section aria-labelledby="maker-summary-h" className="bg-[#111615] border border-white/[0.08] rounded-xl p-5 space-y-3">
            <div className="flex items-center justify-between gap-2">
              <h3 id="maker-summary-h" className="text-sm font-bold text-[#F5F1E8]">2. Summary (optional)</h3>
              <button
                type="button"
                disabled={rewriteLoadingKey === "summary"}
                onClick={() =>
                  requestRewrite("summary", "summary", draft.summary, (accepted) =>
                    setDraft((prev) => ({ ...prev, summary: accepted }))
                  )
                }
                className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-white/[0.05] hover:bg-white/[0.1] border border-white/[0.1] text-[11px] font-semibold text-[#D8B77A] disabled:opacity-50"
              >
                <Sparkles className="w-3 h-3" />
                {rewriteLoadingKey === "summary" ? "Checking..." : "Polish wording"}
              </button>
            </div>
            <textarea
              rows={3}
              aria-label="Resume summary"
              value={draft.summary}
              onChange={(e) => setDraft({ ...draft, summary: e.target.value })}
              placeholder="2–3 concise sentences on your engineering focus and verified technical work..."
              className="w-full p-3 rounded-lg bg-[#0B0E0D] border border-white/[0.08] text-sm text-[#F5F1E8]"
            />
          </section>

          {/* Education */}
          <section aria-labelledby="maker-edu-h" className="bg-[#111615] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 id="maker-edu-h" className="text-sm font-bold text-[#F5F1E8]">3. Education</h3>
              <button
                type="button"
                onClick={addEducation}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#D8B77A]/15 text-[#D8B77A] text-xs font-semibold hover:bg-[#D8B77A]/25"
              >
                <Plus className="w-3.5 h-3.5" /> Add Education
              </button>
            </div>

            {draft.education.map((entry: ResumeEducationEntry, idx: number) => (
              <div key={entry.id} className="p-3.5 rounded-lg bg-[#0B0E0D] border border-white/[0.06] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#A9AAA5]">Education #{idx + 1}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Move education ${idx + 1} up`}
                      disabled={idx === 0}
                      onClick={() => setDraft((prev) => ({ ...prev, education: moveItem(prev.education, idx, -1) }))}
                      className="p-1 text-[#A9AAA5] hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move education ${idx + 1} down`}
                      disabled={idx === draft.education.length - 1}
                      onClick={() => setDraft((prev) => ({ ...prev, education: moveItem(prev.education, idx, 1) }))}
                      className="p-1 text-[#A9AAA5] hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove education ${idx + 1}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          education: prev.education.filter((x) => x.id !== entry.id),
                        }))
                      }
                      className="p-1 text-[#A9AAA5] hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Institution name"
                    aria-label="Institution name"
                    value={entry.institution}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        education: prev.education.map((x) => (x.id === entry.id ? { ...x, institution: e.target.value } : x)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    placeholder="Degree & branch (e.g. B.Tech CSE)"
                    aria-label="Degree and branch"
                    value={entry.degree}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        education: prev.education.map((x) => (x.id === entry.id ? { ...x, degree: e.target.value } : x)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    placeholder="Period (e.g. 2023 – 2027)"
                    aria-label="Education period"
                    value={entry.period}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        education: prev.education.map((x) => (x.id === entry.id ? { ...x, period: e.target.value } : x)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    placeholder="Grade / CGPA (optional)"
                    aria-label="Grade or CGPA"
                    value={entry.grade}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        education: prev.education.map((x) => (x.id === entry.id ? { ...x, grade: e.target.value } : x)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                </div>
                <input
                  type="text"
                  placeholder="Coursework or honors (optional)"
                  aria-label="Coursework or honors"
                  value={entry.details}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      education: prev.education.map((x) => (x.id === entry.id ? { ...x, details: e.target.value } : x)),
                    }))
                  }
                  className="w-full h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                />
              </div>
            ))}
          </section>

          {/* Skills */}
          <section aria-labelledby="maker-skills-h" className="bg-[#111615] border border-white/[0.08] rounded-xl p-5 space-y-2">
            <label htmlFor="maker-skills-input" id="maker-skills-h" className="block text-sm font-bold text-[#F5F1E8]">
              4. Technical Skills (comma-separated)
            </label>
            <input
              id="maker-skills-input"
              type="text"
              value={draft.skills}
              onChange={(e) => setDraft({ ...draft, skills: e.target.value })}
              placeholder="TypeScript, React, Next.js, Python, SQL, Docker"
              className="w-full h-10 px-3 rounded-lg bg-[#0B0E0D] border border-white/[0.08] text-sm text-[#F5F1E8]"
            />
          </section>

          {/* Projects */}
          <section aria-labelledby="maker-proj-h" className="bg-[#111615] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between">
              <h3 id="maker-proj-h" className="text-sm font-bold text-[#F5F1E8]">5. Projects</h3>
              <button
                type="button"
                onClick={addProject}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-[#D8B77A]/15 text-[#D8B77A] text-xs font-semibold hover:bg-[#D8B77A]/25"
              >
                <Plus className="w-3.5 h-3.5" /> Add Project
              </button>
            </div>

            {draft.projects.map((proj: ResumeProjectEntry, idx: number) => (
              <div key={proj.id} className="p-3.5 rounded-lg bg-[#0B0E0D] border border-white/[0.06] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#A9AAA5]">Project #{idx + 1}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={rewriteLoadingKey === proj.id}
                      onClick={() =>
                        requestRewrite(proj.id, "project_bullet", proj.bullets, (accepted) =>
                          setDraft((prev) => ({
                            ...prev,
                            projects: prev.projects.map((p) => (p.id === proj.id ? { ...p, bullets: accepted } : p)),
                          }))
                        )
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[11px] text-[#D8B77A] mr-1"
                    >
                      <Sparkles className="w-3 h-3" /> Polish
                    </button>
                    <button
                      type="button"
                      aria-label={`Move project ${idx + 1} up`}
                      disabled={idx === 0}
                      onClick={() => setDraft((prev) => ({ ...prev, projects: moveItem(prev.projects, idx, -1) }))}
                      className="p-1 text-[#A9AAA5] hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move project ${idx + 1} down`}
                      disabled={idx === draft.projects.length - 1}
                      onClick={() => setDraft((prev) => ({ ...prev, projects: moveItem(prev.projects, idx, 1) }))}
                      className="p-1 text-[#A9AAA5] hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove project ${idx + 1}`}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, projects: prev.projects.filter((p) => p.id !== proj.id) }))
                      }
                      className="p-1 text-[#A9AAA5] hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Project title"
                    aria-label="Project title"
                    value={proj.title}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) => (p.id === proj.id ? { ...p, title: e.target.value } : p)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    placeholder="Tech stack (e.g. React, PostgreSQL)"
                    aria-label="Project tech stack"
                    value={proj.techStack}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) => (p.id === proj.id ? { ...p, techStack: e.target.value } : p)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    placeholder="Period (optional)"
                    aria-label="Project period"
                    value={proj.period}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) => (p.id === proj.id ? { ...p, period: e.target.value } : p)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    placeholder="Repo or live link (optional)"
                    aria-label="Project link"
                    value={proj.link}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        projects: prev.projects.map((p) => (p.id === proj.id ? { ...p, link: e.target.value } : p)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                </div>
                <textarea
                  rows={3}
                  placeholder="Bullet points (one per line) describing what you built and measurable outcomes..."
                  aria-label="Project bullet points"
                  value={proj.bullets}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      projects: prev.projects.map((p) => (p.id === proj.id ? { ...p, bullets: e.target.value } : p)),
                    }))
                  }
                  className="w-full p-2.5 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                />
              </div>
            ))}
          </section>

          {/* Optional Experience */}
          <section aria-labelledby="maker-exp-h" className="bg-[#111615] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 id="maker-exp-h" className="text-sm font-bold text-[#F5F1E8]">6. Experience (optional)</h3>
                <p className="text-[11px] text-[#A9AAA5]">Hidden automatically from preview and PDF if empty.</p>
              </div>
              <button
                type="button"
                onClick={addExperience}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-[#F5F1E8]"
              >
                <Plus className="w-3.5 h-3.5" /> Add Experience
              </button>
            </div>

            {draft.experience.map((exp: ResumeExperienceEntry, idx: number) => (
              <div key={exp.id} className="p-3.5 rounded-lg bg-[#0B0E0D] border border-white/[0.06] space-y-2.5">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold text-[#A9AAA5]">Experience #{idx + 1}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={rewriteLoadingKey === exp.id}
                      onClick={() =>
                        requestRewrite(exp.id, "experience_bullet", exp.bullets, (accepted) =>
                          setDraft((prev) => ({
                            ...prev,
                            experience: prev.experience.map((x) => (x.id === exp.id ? { ...x, bullets: accepted } : x)),
                          }))
                        )
                      }
                      className="inline-flex items-center gap-1 px-2 py-0.5 rounded bg-white/[0.05] hover:bg-white/[0.1] text-[11px] text-[#D8B77A] mr-1"
                    >
                      <Sparkles className="w-3 h-3" /> Polish
                    </button>
                    <button
                      type="button"
                      aria-label={`Move experience ${idx + 1} up`}
                      disabled={idx === 0}
                      onClick={() => setDraft((prev) => ({ ...prev, experience: moveItem(prev.experience, idx, -1) }))}
                      className="p-1 text-[#A9AAA5] hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move experience ${idx + 1} down`}
                      disabled={idx === draft.experience.length - 1}
                      onClick={() => setDraft((prev) => ({ ...prev, experience: moveItem(prev.experience, idx, 1) }))}
                      className="p-1 text-[#A9AAA5] hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove experience ${idx + 1}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          experience: prev.experience.filter((x) => x.id !== exp.id),
                        }))
                      }
                      className="p-1 text-[#A9AAA5] hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  <input
                    type="text"
                    placeholder="Role / Title"
                    aria-label="Experience role"
                    value={exp.role}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        experience: prev.experience.map((x) => (x.id === exp.id ? { ...x, role: e.target.value } : x)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    placeholder="Organization"
                    aria-label="Experience organization"
                    value={exp.organization}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        experience: prev.experience.map((x) =>
                          x.id === exp.id ? { ...x, organization: e.target.value } : x
                        ),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    placeholder="Location (or Remote)"
                    aria-label="Experience location"
                    value={exp.location}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        experience: prev.experience.map((x) => (x.id === exp.id ? { ...x, location: e.target.value } : x)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    placeholder="Period (e.g. May 2026 – Jul 2026)"
                    aria-label="Experience period"
                    value={exp.period}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        experience: prev.experience.map((x) => (x.id === exp.id ? { ...x, period: e.target.value } : x)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                </div>
                <textarea
                  rows={3}
                  placeholder="Bullet points (one per line)"
                  aria-label="Experience bullet points"
                  value={exp.bullets}
                  onChange={(e) =>
                    setDraft((prev) => ({
                      ...prev,
                      experience: prev.experience.map((x) => (x.id === exp.id ? { ...x, bullets: e.target.value } : x)),
                    }))
                  }
                  className="w-full p-2.5 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                />
              </div>
            ))}
          </section>

          {/* Optional Achievements & Certifications */}
          <section aria-labelledby="maker-ach-h" className="bg-[#111615] border border-white/[0.08] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between gap-2">
              <div>
                <h3 id="maker-ach-h" className="text-sm font-bold text-[#F5F1E8]">7. Achievements &amp; Certifications (optional)</h3>
                <p className="text-[11px] text-[#A9AAA5]">Hidden automatically if left blank.</p>
              </div>
              <button
                type="button"
                onClick={addAchievement}
                className="inline-flex items-center gap-1 px-2.5 py-1 rounded-md bg-white/[0.06] hover:bg-white/[0.1] text-xs font-semibold text-[#F5F1E8]"
              >
                <Plus className="w-3.5 h-3.5" /> Add Item
              </button>
            </div>

            {draft.achievements.map((ach: ResumeAchievementEntry, idx: number) => (
              <div key={ach.id} className="p-3.5 rounded-lg bg-[#0B0E0D] border border-white/[0.06] space-y-2.5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#A9AAA5]">Item #{idx + 1}</span>
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      aria-label={`Move achievement ${idx + 1} up`}
                      disabled={idx === 0}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, achievements: moveItem(prev.achievements, idx, -1) }))
                      }
                      className="p-1 text-[#A9AAA5] hover:text-white disabled:opacity-30"
                    >
                      <ArrowUp className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Move achievement ${idx + 1} down`}
                      disabled={idx === draft.achievements.length - 1}
                      onClick={() =>
                        setDraft((prev) => ({ ...prev, achievements: moveItem(prev.achievements, idx, 1) }))
                      }
                      className="p-1 text-[#A9AAA5] hover:text-white disabled:opacity-30"
                    >
                      <ArrowDown className="w-3.5 h-3.5" />
                    </button>
                    <button
                      type="button"
                      aria-label={`Remove achievement ${idx + 1}`}
                      onClick={() =>
                        setDraft((prev) => ({
                          ...prev,
                          achievements: prev.achievements.filter((a) => a.id !== ach.id),
                        }))
                      }
                      className="p-1 text-[#A9AAA5] hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                  <input
                    type="text"
                    placeholder="Title (e.g. SIH Finalist)"
                    aria-label="Achievement title"
                    value={ach.title}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        achievements: prev.achievements.map((a) => (a.id === ach.id ? { ...a, title: e.target.value } : a)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    placeholder="Issuer"
                    aria-label="Achievement issuer"
                    value={ach.issuer}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        achievements: prev.achievements.map((a) => (a.id === ach.id ? { ...a, issuer: e.target.value } : a)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                  <input
                    type="text"
                    placeholder="Year"
                    aria-label="Achievement year"
                    value={ach.year}
                    onChange={(e) =>
                      setDraft((prev) => ({
                        ...prev,
                        achievements: prev.achievements.map((a) => (a.id === ach.id ? { ...a, year: e.target.value } : a)),
                      }))
                    }
                    className="h-9 px-3 rounded-md bg-[#111615] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                </div>
              </div>
            ))}
          </section>

          {onUseInMatcher && (
            <button
              type="button"
              onClick={() => onUseInMatcher(buildPlainTextSummaryForMatcher())}
              className="w-full py-2.5 rounded-lg bg-[#151A18] hover:bg-white/[0.08] border border-white/[0.1] text-xs font-semibold text-[#D8B77A]"
            >
              Find Matching Opportunities Using This Résumé Draft
            </button>
          )}
        </div>

        {/* Single-Column Print & Live Preview Sheet */}
        <div className={`xl:col-span-6 ${mobilePane === "editor" ? "hidden xl:block" : ""}`}>
          <div className="print:hidden flex items-center justify-between mb-2 px-1">
            <span className="text-xs font-semibold text-[#A9AAA5]">Live Single-Column Preview (ATS-Safe Format)</span>
            <span className="text-[11px] text-[#7E807B]">Empty optional sections omitted</span>
          </div>

          <article
            id="nimblux-resume-print-sheet"
            aria-label="Resume live preview"
            className="bg-white text-[#141716] rounded-xl shadow-lg border border-black/10 p-7 sm:p-9 space-y-4 font-sans print:shadow-none print:border-0 print:rounded-none print:p-0"
          >
            {/* Header */}
            <header className="border-b border-gray-300 pb-3">
              <h3 className="text-2xl font-bold tracking-tight text-[#111827]">{normalizedPreview.fullName}</h3>
              {normalizedPreview.headline && (
                <p className="text-xs font-semibold text-[#8A5E16] mt-0.5">{normalizedPreview.headline}</p>
              )}
              {normalizedPreview.contactItems.length > 0 && (
                <p className="text-[11px] text-[#4B5563] mt-1.5 break-words">
                  {normalizedPreview.contactItems.join("  |  ")}
                </p>
              )}
            </header>

            {normalizedPreview.summary && (
              <section className="space-y-1">
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-[#8A5E16] border-b border-gray-200 pb-0.5">
                  Summary
                </h4>
                <p className="text-xs leading-relaxed text-[#1F2937]">{normalizedPreview.summary}</p>
              </section>
            )}

            {normalizedPreview.skillsList.length > 0 && (
              <section className="space-y-1">
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-[#8A5E16] border-b border-gray-200 pb-0.5">
                  Technical Skills
                </h4>
                <p className="text-xs leading-relaxed text-[#1F2937]">
                  {normalizedPreview.skillsList.join(", ")}
                </p>
              </section>
            )}

            {normalizedPreview.education.length > 0 && (
              <section className="space-y-2">
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-[#8A5E16] border-b border-gray-200 pb-0.5">
                  Education
                </h4>
                {normalizedPreview.education.map((edu) => (
                  <div key={edu.id} className="space-y-0.5 break-inside-avoid">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-[#111827]">
                        {[edu.institution, edu.degree].filter(Boolean).join(" — ")}
                      </span>
                      {edu.period && <span className="text-[11px] text-[#4B5563]">{edu.period}</span>}
                    </div>
                    {(edu.grade || edu.details) && (
                      <p className="text-[11px] text-[#374151]">
                        {[edu.grade, edu.details].filter(Boolean).join(" • ")}
                      </p>
                    )}
                  </div>
                ))}
              </section>
            )}

            {normalizedPreview.projects.length > 0 && (
              <section className="space-y-2.5">
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-[#8A5E16] border-b border-gray-200 pb-0.5">
                  Projects
                </h4>
                {normalizedPreview.projects.map((proj) => (
                  <div key={proj.id} className="space-y-1 break-inside-avoid">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-[#111827]">
                        {proj.title || "Untitled Project"}
                        {proj.techStack ? <span className="font-normal text-[#4B5563]"> ({proj.techStack})</span> : null}
                      </span>
                      {proj.period && <span className="text-[11px] text-[#4B5563]">{proj.period}</span>}
                    </div>
                    {proj.link && <p className="text-[10px] text-[#8A5E16]">{proj.link}</p>}
                    {proj.bulletList.length > 0 && (
                      <ul className="list-disc pl-4 space-y-0.5 text-[11.5px] leading-snug text-[#1F2937]">
                        {proj.bulletList.map((b, idx) => (
                          <li key={idx}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </section>
            )}

            {normalizedPreview.experience.length > 0 && (
              <section className="space-y-2.5">
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-[#8A5E16] border-b border-gray-200 pb-0.5">
                  Experience
                </h4>
                {normalizedPreview.experience.map((exp) => (
                  <div key={exp.id} className="space-y-1 break-inside-avoid">
                    <div className="flex flex-wrap items-baseline justify-between gap-2">
                      <span className="text-xs font-bold text-[#111827]">
                        {[exp.role, exp.organization].filter(Boolean).join(" — ")}
                      </span>
                      {(exp.period || exp.location) && (
                        <span className="text-[11px] text-[#4B5563]">
                          {[exp.location, exp.period].filter(Boolean).join(" | ")}
                        </span>
                      )}
                    </div>
                    {exp.bulletList.length > 0 && (
                      <ul className="list-disc pl-4 space-y-0.5 text-[11.5px] leading-snug text-[#1F2937]">
                        {exp.bulletList.map((b, idx) => (
                          <li key={idx}>{b}</li>
                        ))}
                      </ul>
                    )}
                  </div>
                ))}
              </section>
            )}

            {normalizedPreview.achievements.length > 0 && (
              <section className="space-y-1.5">
                <h4 className="text-[11px] font-bold uppercase tracking-widest text-[#8A5E16] border-b border-gray-200 pb-0.5">
                  Achievements &amp; Certifications
                </h4>
                <ul className="list-disc pl-4 space-y-0.5 text-[11.5px] text-[#1F2937]">
                  {normalizedPreview.achievements.map((ach) => (
                    <li key={ach.id}>
                      <span className="font-semibold">{ach.title}</span>
                      {ach.issuer || ach.year ? (
                        <span className="text-[#4B5563]">
                          {" — "}
                          {[ach.issuer, ach.year, ach.details].filter(Boolean).join(" • ")}
                        </span>
                      ) : null}
                    </li>
                  ))}
                </ul>
              </section>
            )}
          </article>
        </div>
      </div>
    </div>
  );
}
