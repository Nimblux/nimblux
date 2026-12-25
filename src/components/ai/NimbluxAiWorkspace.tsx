"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  AlertTriangle,
  ArrowRight,
  CheckCircle2,
  FileSpreadsheet,
  FileText,
  Lock,
  Send,
  ShieldCheck,
  Sparkles,
  Target,
  Trash2,
  Upload,
  Wrench,
  XCircle,
} from "lucide-react";
import ResumeMaker from "@/components/ai/ResumeMaker";
import CareerToolResult from "@/components/ai/CareerToolResult";
import {MAX_RESUME_FILE_BYTES, MAX_RESUME_TEXT_CHARS, MAX_JOB_DESCRIPTION_CHARS, MAX_MATCH_RESUME_CHARS, MAX_AI_ROLE_CHARS, MAX_AI_PROMPT_CHARS} from "@/lib/ai/limits";

const TOOL_OPTIONS = [
  { key: "COVER_LETTER", label: "Cover Letter Generator" },
  { key: "SKILL_GAP", label: "Skill Gap Analyzer" },
  { key: "ROADMAP", label: "Career Roadmap" },
  { key: "INTERVIEW_COACH", label: "Interview Coach" },
  { key: "PROJECT_IDEAS", label: "Project Idea Generator" },
  { key: "HACKATHON_ASSISTANT", label: "Hackathon Assistant" },
  { key: "APPLICATION_ANSWER", label: "Application Answer Assistant" },
] as const;

type WorkspaceTab = "analyze" | "maker" | "matcher" | "tools";

function resolveTabParam(raw?: string | null): WorkspaceTab {
  if (raw === "analyze" || raw === "resume") return "analyze";
  if (raw === "maker" || raw === "build") return "maker";
  if (raw === "tools" || raw === "assistant") return "tools";
  return "analyze";
}

interface ProviderStatusProp {
  configured: boolean;
  provider: string;
  externalLlmEnabled: boolean;
}

export default function NimbluxAiWorkspace({
  initialUser,
  providerStatus,
}: {
  initialUser: {
    id: string;
    name?: string | null;
    skills?: string | null;
    educationLevel?: string | null;
    graduationYear?: string | null;
    interests?: string | null;
  } | null;
  providerStatus?: ProviderStatusProp;
}) {
  const searchParams = useSearchParams();
  const urlTabParam = searchParams.get("tab");
  const [activeTab, setActiveTab] = useState<WorkspaceTab>(() =>
    urlTabParam === "matcher" ? "matcher" : resolveTabParam(urlTabParam)
  );

  useEffect(() => {
    if (urlTabParam === "matcher") {
      setActiveTab("matcher");
    } else if (urlTabParam) {
      setActiveTab(resolveTabParam(urlTabParam));
    }
  }, [urlTabParam]);

  // Tab 1: Resume Analyzer state
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const resumeTextRef = useRef<HTMLTextAreaElement | null>(null);
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeText, setResumeText] = useState("");
  const [resumeTargetRole, setResumeTargetRole] = useState("Software Engineer");
  const [jobDescription, setJobDescription] = useState("");
  const [saveToVault, setSaveToVault] = useState(false);
  const [allowExternalNarrative,setAllowExternalNarrative]=useState(false);
  const [analyzingResume, setAnalyzingResume] = useState(false);
  const [resumeError, setResumeError] = useState<{ message: string; code?: string } | null>(null);
  const [analyzeMeta, setAnalyzeMeta] = useState<{
    provider: string;
    usedSyntheticFixture?: boolean;
    aiNarrativeNote?: string | null;
    externalEnhancementWarning?: string | null;
  } | null>(null);
  const [latestReport, setLatestReport] = useState<any>(null);
  const [resumes, setResumes] = useState<any[]>([]);
  const [vaultError,setVaultError] = useState("");
  const vaultLoadedRef = useRef(false);

  // Tab 3: Opportunity Matcher state
  const [matcherResumeText, setMatcherResumeText] = useState("");
  const [matchCategory, setMatchCategory] = useState("all");
  const [matchPaidOnly, setMatchPaidOnly] = useState(false);
  const [matchRemoteOnly, setMatchRemoteOnly] = useState(false);
  const [matchDeadline, setMatchDeadline] = useState<"open" | "24h" | "7d" | "30d">("open");
  const [matchSkillsInput, setMatchSkillsInput] = useState(initialUser?.skills || "");
  const [matchEdu, setMatchEdu] = useState(initialUser?.educationLevel || "UG");
  const [matchGradYear, setMatchGradYear] = useState(initialUser?.graduationYear || "");
  const [matches, setMatches] = useState<any[]>([]);
  const [matcherMeta, setMatcherMeta] = useState<{
    eligibleCount: number;
    totalEvaluated: number;
    totalAfterConstraints: number;
    extractedSignals?: { skills: string[]; educationLevel: string | null; graduationYear: string | null };
    relaxationSuggestions?: Array<{ key: "paidOnly" | "remoteOnly" | "category" | "deadline"; label: string; projectedCount: number }>;
  } | null>(null);
  const [matchError, setMatchError] = useState("");
  const [matchLoading, setMatchLoading] = useState(false);
  const matchAbortRef = useRef<AbortController | null>(null);
  const matchSeqRef = useRef(0);
  const matcherInitAttemptedRef = useRef(false);

  // Secondary Career Tools & Assistant state
  const [selectedTool, setSelectedTool] = useState<string>("COVER_LETTER");
  const [toolRole, setToolRole] = useState("Software Engineer");
  const [toolPrompt, setToolPrompt] = useState("");
  const [toolLoading, setToolLoading] = useState(false);
  const [toolResult, setToolResult] = useState<any>(null);
  const [toolError, setToolError] = useState("");
  const [chatInput, setChatInput] = useState("");
  const [chatHistory, setChatHistory] = useState<Array<{ role: "user" | "assistant"; text: string; provider?: string }>>([]);
  const [chatLoading, setChatLoading] = useState(false);
  const [chatError,setChatError] = useState("");
  const [allowLiveQuestion,setAllowLiveQuestion]=useState(false);

  const runMatcherWithOverrides = useCallback(
    async (overrides?: {
      category?: string;
      paidOnly?: boolean;
      remoteOnly?: boolean;
      deadline?: "open" | "24h" | "7d" | "30d";
      resumeText?: string;
      skills?: string;
    }) => {
      matcherInitAttemptedRef.current = true;
      matchAbortRef.current?.abort();
      const controller = new AbortController();
      matchAbortRef.current = controller;
      const requestSeq = ++matchSeqRef.current;

      setMatchLoading(true);
      setMatchError("");
      setMatches([]);
      setMatcherMeta(null);
      try {
        const res = await fetch("/api/ai/match", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            category: overrides?.category ?? matchCategory,
            paidOnly: overrides?.paidOnly ?? matchPaidOnly,
            remoteOnly: overrides?.remoteOnly ?? matchRemoteOnly,
            deadline: overrides?.deadline ?? matchDeadline,
            resumeText: overrides?.resumeText ?? matcherResumeText,
            skills: overrides?.skills ?? matchSkillsInput,
            educationLevel: matchEdu,
            graduationYear: matchGradYear,
          }),
        });
        const data = await res.json();
        if (requestSeq !== matchSeqRef.current) return;
        if (!res.ok) {
          setMatchError(data.error || "Unable to evaluate opportunity matches.");
          return;
        }
        setMatches(Array.isArray(data.matches) ? data.matches : []);
        setMatcherMeta({
          eligibleCount: Number(data.eligibleCount || 0),
          totalEvaluated: Number(data.totalEvaluated || 0),
          totalAfterConstraints: Number(data.totalAfterConstraints || 0),
          extractedSignals: data.extractedSignals,
          relaxationSuggestions: Array.isArray(data.relaxationSuggestions) ? data.relaxationSuggestions : [],
        });
      } catch (err) {
        if (err instanceof Error && err.name === "AbortError") return;
        if (requestSeq === matchSeqRef.current) {
          setMatchError("Network error while running NIMBLUX Opportunity Matcher.");
        }
      } finally {
        if (requestSeq === matchSeqRef.current) {
          setMatchLoading(false);
        }
      }
    },
    [matchCategory, matchDeadline, matchEdu, matchGradYear, matchPaidOnly, matchRemoteOnly, matchSkillsInput, matcherResumeText]
  );

  const fetchSavedResumes = useCallback(() => {
    if (!initialUser) return;
    setVaultError("");
    fetch("/api/ai/resumes", {cache:"no-store"})
      .then(async (r) => {if (!r.ok) throw new Error("Could not load your résumé vault."); return r.json();})
      .then((d) => {setResumes(Array.isArray(d.resumes) ? d.resumes : []); vaultLoadedRef.current=true;})
      .catch(() => {setVaultError("Could not load your saved résumés. Try again.");});
  }, [initialUser]);

  useEffect(() => {
    if (activeTab === "analyze" && !vaultLoadedRef.current) fetchSavedResumes();
  }, [activeTab,fetchSavedResumes]);
  useEffect(()=>()=>{
    matchAbortRef.current?.abort();
    matcherInitAttemptedRef.current = false;
  },[]);

  useEffect(() => {
    if (activeTab === "matcher" && !matcherInitAttemptedRef.current) {
      matcherInitAttemptedRef.current = true;
      runMatcherWithOverrides();
    }
  }, [activeTab, runMatcherWithOverrides]);

  const handleAnalyzeResume = async (e: React.FormEvent) => {
    e.preventDefault();
    if (analyzingResume) return;
    setResumeError(null);
    setLatestReport(null);
    setAnalyzeMeta(null);
    if (resumeFile ? resumeFile.size > MAX_RESUME_FILE_BYTES || resumeFile.size === 0 || !/\.(pdf|docx|txt|md)$/i.test(resumeFile.name) : resumeText.trim().length < 40 || resumeText.length > MAX_RESUME_TEXT_CHARS) {
      setResumeError({message:resumeFile ? "Choose a non-empty PDF, DOCX, TXT or MD file up to 4 MB." : "Paste at least 40 characters and no more than 30,000 characters of résumé text.",code:"INVALID_REQUEST"});
      return;
    }
    setAnalyzingResume(true);

    try {
      const endpoint = initialUser && saveToVault ? "/api/ai/resumes" : "/api/ai/analyze";
      let res: Response;

      if (resumeFile) {
        const fd = new FormData();
        fd.append("file", resumeFile);
        fd.append("targetRole", resumeTargetRole);
        if (endpoint === "/api/ai/analyze" && allowExternalNarrative) fd.append("allowExternalNarrative","true");
        if (jobDescription.trim()) fd.append("jobDescription", jobDescription.trim());

        if (endpoint === "/api/ai/resumes") {
          fd.append("title", resumeFile.name.replace(/\.[^/.]+$/, "") || "Uploaded Resume");
          fd.append("visibility", "PRIVATE");
        }
        res = await fetch(endpoint, { method: "POST", body: fd });
      } else {
        res = await fetch(endpoint, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            targetRole: resumeTargetRole,
            jobDescription: jobDescription.trim(),
            text: resumeText,
            allowExternalNarrative: endpoint === "/api/ai/analyze" && allowExternalNarrative,
          }),
        });
      }

      const data = await res.json();
      if (!res.ok) {
        // Reject scanned/empty/unsupported input without retaining any stale score
        setLatestReport(null);
        setAnalyzeMeta(null);
        setResumeError({
          message: data.error || "Could not extract readable text from this submission.",
          code: data.code,
        });
        return;
      }

      setLatestReport(data.report);
      setAnalyzeMeta({
        provider: data.provider || "LOCAL_DETERMINISTIC",
        usedSyntheticFixture: Boolean(data.usedSyntheticFixture),
        aiNarrativeNote: data.aiNarrativeNote || null,
        externalEnhancementWarning: data.externalEnhancementWarning || null,
      });
      if (endpoint === "/api/ai/resumes") {
        fetchSavedResumes();
      }
    } catch {
      setLatestReport(null);
      setAnalyzeMeta(null);
      setResumeError({
        message: "Network failure while analyzing your résumé. Retry or paste plain text.",
        code: "NETWORK_ERROR",
      });
    } finally {
      setAnalyzingResume(false);
      setAllowExternalNarrative(false);
    }
  };

  const handleDeleteResume = async (id: string) => {
    if (!window.confirm("Delete this saved résumé from your private vault?")) return;
    try {
      const res = await fetch(`/api/ai/resumes?id=${encodeURIComponent(id)}`, { method: "DELETE" });
      if (!res.ok) throw new Error();
      fetchSavedResumes();
    } catch { setVaultError("Could not delete this résumé. It remains in your vault; try again."); }
  };

  const handleApplyRelaxation = (key: "paidOnly" | "remoteOnly" | "category" | "deadline") => {
    const nextPaid = key === "paidOnly" ? false : matchPaidOnly;
    const nextRemote = key === "remoteOnly" ? false : matchRemoteOnly;
    const nextCat = key === "category" ? "all" : matchCategory;
    const nextDl = key === "deadline" ? "open" : matchDeadline;

    setMatchPaidOnly(nextPaid);
    setMatchRemoteOnly(nextRemote);
    setMatchCategory(nextCat);
    setMatchDeadline(nextDl);

    runMatcherWithOverrides({
      paidOnly: nextPaid,
      remoteOnly: nextRemote,
      category: nextCat,
      deadline: nextDl,
    });
  };

  const handleChatSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!initialUser || !chatInput.trim() || chatLoading) return;
    const question = chatInput.trim();
    setChatError("");
    setChatLoading(true);
    try {
      const res = await fetch("/api/ai/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toolType: "ASSISTANT",
          targetRole: toolRole,
          prompt: question,
          allowExternal: allowLiveQuestion,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Please sign in to chat with NIMBLUX AI.");
      setChatInput("");
      setAllowLiveQuestion(false);
      setChatHistory((prev) => [
        ...prev,
        {role:"user" as const,text:question},
        { role: "assistant" as const, text: data.result?.answer || "No output returned.", provider: data.provider },
      ].slice(-20));
    } catch (err: unknown) {
      setChatError(err instanceof Error ? err.message : "Unable to respond right now.");
    } finally {
      setChatLoading(false);
    }
  };

  const handleRunTool = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!initialUser || toolLoading) return;
    setToolError("");
    setToolLoading(true);
    setToolResult(null);
    try {
      const res = await fetch("/api/ai/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toolType: selectedTool,
          targetRole: toolRole,
          prompt: toolPrompt,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || "Please sign in to run additional AI career tools.");
      setToolResult(data);
    } catch (err: unknown) {
      setToolError(err instanceof Error ? err.message : "Unable to run tool.");
    } finally {
      setToolLoading(false);
    }
  };

  return (
    <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 sm:py-10 space-y-8">
      {/* Header & 3 Clear Primary Journeys */}
      <div className="print:hidden space-y-6">
        <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
          <div className="space-y-2 max-w-2xl">
            <span className="inline-flex items-center gap-1.5 text-[11px] font-mono uppercase tracking-wider text-[#D8B77A]">
              <Sparkles className="w-3.5 h-3.5" /> NIMBLUX AI Career Tools
            </span>
            <h1 className="font-serif-heading text-3xl sm:text-4xl font-bold text-[#F5F1E8]">
              Honest résumé analysis, clean PDF builder, and explainable job matching
            </h1>
            <p className="text-sm text-[#A9AAA5] leading-relaxed">
              Built for students: inspect how readable your résumé is, draft a single-column PDF without fabricated fluff, and match with verified opportunities.
            </p>
          </div>

          <div className="text-xs px-3.5 py-2 rounded-xl bg-[#111615] border border-white/[0.08] text-[#A9AAA5] shrink-0">
            <span className="block font-semibold text-[#F5F1E8]">Execution Mode</span>
            <span className="font-mono text-[11px] text-[#8FA58E]">
              {providerStatus?.configured
                ? `Local tools + optional ${providerStatus.provider === "GEMINI_API" ? "Gemini" : "OpenAI"} (opt-in)`
                : "Local deterministic engine"}
            </span>
          </div>
        </div>

        {/* 3 Plainly Labeled Entry Cards */}
        <div className="grid grid-cols-1 md:grid-cols-3 gap-4" role="tablist" aria-label="NIMBLUX AI tools">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "analyze"}
            onClick={() => setActiveTab("analyze")}
            className={`text-left p-5 rounded-xl border transition-colors ${
              activeTab === "analyze"
                ? "bg-[#151A18] border-[#D8B77A] shadow-sm"
                : "bg-[#111615] border-white/[0.08] hover:border-white/[0.2]"
            }`}
          >
            <div className="flex items-center gap-2 text-[#D8B77A] font-semibold text-sm mb-1.5">
              <FileText className="w-4 h-4" />
              <span>Analyze my résumé</span>
            </div>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              Upload a selectable PDF, DOCX, or TXT file—or paste text—for an honest ATS-readiness estimate and up to 3 prioritized edits.
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "maker"}
            onClick={() => setActiveTab("maker")}
            className={`text-left p-5 rounded-xl border transition-colors ${
              activeTab === "maker"
                ? "bg-[#151A18] border-[#D8B77A] shadow-sm"
                : "bg-[#111615] border-white/[0.08] hover:border-white/[0.2]"
            }`}
          >
            <div className="flex items-center gap-2 text-[#D8B77A] font-semibold text-sm mb-1.5">
              <FileSpreadsheet className="w-4 h-4" />
              <span>Build my résumé</span>
            </div>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              Create an A4 student résumé, review wording suggestions, and export the exact selectable PDF preview.
            </p>
          </button>

          <button
            type="button"
            role="tab"
            aria-selected={activeTab === "matcher"}
            onClick={() => setActiveTab("matcher")}
            className={`text-left p-5 rounded-xl border transition-colors ${
              activeTab === "matcher"
                ? "bg-[#151A18] border-[#D8B77A] shadow-sm"
                : "bg-[#111615] border-white/[0.08] hover:border-white/[0.2]"
            }`}
          >
            <div className="flex items-center gap-2 text-[#D8B77A] font-semibold text-sm mb-1.5">
              <Target className="w-4 h-4" />
              <span>Find matching jobs</span>
            </div>
            <p className="text-xs text-[#A9AAA5] leading-relaxed">
              Paste your résumé or select skills with Paid, Remote, and Deadline filters to find opportunities with transparent evidence.
            </p>
          </button>
        </div>

        {/* Secondary Career Suite link bar */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-2.5 rounded-xl bg-[#0E1110] border border-white/[0.06] text-xs">
          <div className="flex items-center gap-2 text-[#A9AAA5]">
            <ShieldCheck className="w-4 h-4 text-[#8FA58E] shrink-0" />
            <span>
              Privacy notice: Résumé Analyzer and Matcher run statelessly without saving your résumé unless you are signed in and choose Private Vault storage. Omit sensitive government IDs or home addresses before submitting.
            </span>
          </div>
          <button
            type="button"
            onClick={() => setActiveTab(activeTab === "tools" ? "analyze" : "tools")}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#D8B77A] hover:underline shrink-0"
          >
            <Wrench className="w-3.5 h-3.5" />
            {activeTab === "tools" ? "Back to main tools" : "More career tools & Q&A"}
          </button>
        </div>
      </div>

      {/* PANEL 1: ANALYZE MY RÉSUMÉ */}
      {activeTab === "analyze" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          <form
            onSubmit={handleAnalyzeResume}
            className="lg:col-span-5 p-6 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-4"
          >
            <div>
              <h2 className="text-lg font-bold text-[#F5F1E8]">Analyze my résumé</h2>
              <p className="text-xs text-[#A9AAA5] mt-1">
                Résumé analysis runs inside NIMBLUX. Raw résumé text and the job description are never sent to an external AI provider.
              </p>
            </div>

            <div>
              <label htmlFor="analyze-role-input" className="block text-xs font-semibold text-[#F5F1E8] mb-1">
                Target Role (optional)
              </label>
              <input
                id="analyze-role-input"
                type="text"
                value={resumeTargetRole}
                maxLength={MAX_AI_ROLE_CHARS}
                disabled={analyzingResume}
                onChange={(e) => {setResumeTargetRole(e.target.value);setLatestReport(null);}}
                placeholder="e.g. Software Engineer Intern, Backend Developer"
                className="w-full h-10 px-3 rounded-lg bg-[#090B0B] border border-white/[0.1] text-sm text-[#F5F1E8]"
              />
            </div>

            <div>
              <label htmlFor="analyze-file-input" className="block text-xs font-semibold text-[#F5F1E8] mb-1">
                Upload Résumé File
              </label>
              <input
                ref={fileInputRef}
                id="analyze-file-input"
                disabled={analyzingResume}
                type="file"
                accept=".pdf,.docx,.txt,.md"
                onChange={(e) => {
                  const chosen = e.target.files?.[0] || null;
                  setLatestReport(null);
                  setAnalyzeMeta(null);
                  if (chosen && (chosen.size===0 || chosen.size>MAX_RESUME_FILE_BYTES || !/\.(pdf|docx|txt|md)$/i.test(chosen.name))) {
                    setResumeFile(null);
                    setResumeError({message:"Choose a non-empty supported file up to 4 MB.",code:"INVALID_REQUEST"});
                    e.target.value="";
                  } else {setResumeFile(chosen);setResumeError(null);}
                }}
                className="block w-full text-xs text-[#A9AAA5] file:mr-3 file:py-2 file:px-3.5 file:rounded-lg file:border-0 file:bg-[#D8B77A]/15 file:text-[#D8B77A] file:font-semibold hover:file:bg-[#D8B77A]/25"
              />
              <p className="text-[11px] text-[#7E807B] mt-1.5 flex items-center gap-1.5">
                <Upload className="w-3.5 h-3.5" />
                <span>Supported formats: PDF (selectable text), DOCX, TXT, MD • Max 4 MB</span>
              </p>
              {resumeFile && (
                <div className="mt-2 flex items-center justify-between text-xs px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]">
                  <span className="truncate">{resumeFile.name}</span>
                  <button
                    type="button"
                    onClick={() => {
                      setResumeFile(null);
                      setLatestReport(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                    }}
                    className="text-[#D8B77A] hover:underline ml-2 shrink-0"
                  >
                    Remove
                  </button>
                </div>
              )}
            </div>

            <div>
              <label htmlFor="analyze-text-input" className="block text-xs font-semibold text-[#F5F1E8] mb-1">
                Or Paste Résumé Text Directly
              </label>
              <textarea
                ref={resumeTextRef}
                id="analyze-text-input"
                rows={6}
                value={resumeText}
                maxLength={MAX_RESUME_TEXT_CHARS}
                disabled={analyzingResume}
                onChange={(e) => {setResumeText(e.target.value);setLatestReport(null);}}
                placeholder="Paste your Education, Skills, Projects, and Experience here if you prefer plain text or have an image-based PDF..."
                className="w-full p-3 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8] leading-relaxed"
              />
              <p className="text-xs text-[#7E807B] mt-1">{resumeFile ? "The selected file will be analyzed instead of pasted text." : `${resumeText.length.toLocaleString("en-IN")} / 30,000 characters`}</p>
            </div>

            <div>
              <label htmlFor="analyze-jd-input" className="block text-xs font-semibold text-[#F5F1E8] mb-1">
                Optional Job Description (adds separate Role Alignment check)
              </label>
              <textarea
                id="analyze-jd-input"
                rows={3}
                value={jobDescription}
                maxLength={MAX_JOB_DESCRIPTION_CHARS}
                disabled={analyzingResume}
                onChange={(e) => {setJobDescription(e.target.value);setLatestReport(null);}}
                placeholder="Paste a target internship or job description to compare keywords separately without affecting your general score..."
                className="w-full p-3 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
              />
            </div>

            {initialUser && (
              <label className="flex items-center gap-2 text-xs text-[#A9AAA5] cursor-pointer">
                <input
                  type="checkbox"
                  checked={saveToVault}
                  disabled={analyzingResume}
                  onChange={(e) => setSaveToVault(e.target.checked)}
                  className="rounded border-white/20 bg-[#090B0B]"
                />
                <span>Save report to my signed-in Private Résumé Vault</span>
              </label>
            )}

            {providerStatus?.configured && !saveToVault && (
              <label className="flex items-start gap-2 text-xs text-[#A9AAA5] cursor-pointer">
                <input type="checkbox" className="mt-0.5" checked={allowExternalNarrative} disabled={analyzingResume} onChange={e=>setAllowExternalNarrative(e.target.checked)}/>
                <span>Optional AI summary: share only aggregate scores and detected technical skills with the configured provider, not your résumé or role description.</span>
              </label>
            )}
            {resumeError && (
              <div role="alert" className="p-3.5 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200 space-y-2">
                <p className="font-semibold text-rose-300">Could not analyze this input</p>
                <p>{resumeError.message}</p>
                {resumeError.code === "SCANNED_OR_UNREADABLE_PDF" && (
                  <button
                    type="button"
                    onClick={() => {
                      setResumeFile(null);
                      setLatestReport(null);
                      if (fileInputRef.current) fileInputRef.current.value = "";
                      resumeTextRef.current?.focus();
                    }}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-[#F5F1E8] font-semibold"
                  >
                    Clear file &amp; paste résumé text instead
                  </button>
                )}
              </div>
            )}

            <button
              type="submit"
              disabled={analyzingResume}
              className="w-full py-3 rounded-xl bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-sm font-bold transition-colors disabled:opacity-50"
            >
              {analyzingResume ? "Analyzing..." : "Analyze my résumé"}
            </button>
          </form>

          {/* Analysis Report Column */}
          <div className="lg:col-span-7 space-y-5">
            {latestReport ? (
              <div className="p-6 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-6">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-white/[0.08] pb-4">
                  <div>
                    <span className="text-[11px] font-mono uppercase tracking-wider text-[#D8B77A]">
                      {latestReport.estimateTitle || "NIMBLUX ATS-readiness estimate"}
                    </span>
                    <div className="text-4xl font-bold text-[#F5F1E8] mt-1">
                      {latestReport.overallScore}
                      <span className="text-lg font-normal text-[#A9AAA5]"> / 100</span>
                    </div>
                    <p className="text-xs text-[#A9AAA5] mt-1">
                      {latestReport.wordCount} words extracted •{" "}
                      {latestReport.inputMode === "file"
                        ? `File: ${latestReport.fileName || "uploaded file"}`
                        : "Pasted text"}
                    </p>
                  </div>

                  <div className="text-right space-y-1">
                    <span className="inline-block text-[11px] font-mono px-2.5 py-1 rounded-md bg-white/[0.05] text-[#8FA58E]">
                      {analyzeMeta?.provider === "LOCAL_DETERMINISTIC"
                        ? "Deterministic Local Rubric"
                        : `Analyzed (${analyzeMeta?.provider})`}
                    </span>
                    <div className="flex flex-wrap justify-end gap-2 pt-1">
                      <button
                        type="button"
                        onClick={() => {
                          const inferredSkills = (latestReport.detectedSkills || []).join(", ");
                          setMatchSkillsInput((prev: string) => inferredSkills || prev);
                          setMatcherResumeText(resumeText || latestReport.sanitizedPreview || "");
                          setActiveTab("matcher");
                        }}
                        className="text-xs font-semibold text-[#D8B77A] hover:underline"
                      >
                        Match jobs with these skills →
                      </button>
                    </div>
                  </div>
                </div>

                <p className="text-xs text-[#A9AAA5] bg-[#0B0E0D] border border-white/[0.06] rounded-lg px-3.5 py-2.5">
                  {latestReport.disclaimer}
                </p>

                {analyzeMeta?.aiNarrativeNote && (
                  <div className="p-3.5 rounded-xl bg-[#D8B77A]/10 border border-[#D8B77A]/25 text-xs text-[#F5F1E8]">
                    {analyzeMeta.aiNarrativeNote}
                  </div>
                )}

                {/* 4 Weighted General Dimensions */}
                <div className="space-y-3">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-[#F5F1E8]">
                    Weighted Readiness Dimensions (Independent of Job Description)
                  </h3>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {(latestReport.scoringDimensions || []).map((dim: any) => (
                      <div key={dim.key} className="p-3.5 rounded-xl bg-[#0B0E0D] border border-white/[0.06] space-y-1.5">
                        <div className="flex items-center justify-between text-xs font-semibold text-[#F5F1E8]">
                          <span>{dim.label}</span>
                          <span className="text-[#D8B77A]">
                            {dim.score}/{dim.maxScore} ({dim.weightPercent}%)
                          </span>
                        </div>
                        <ul className="text-[11px] text-[#A9AAA5] space-y-0.5">
                          {(dim.signals || []).map((sig: string, idx: number) => (
                            <li key={idx}>• {sig}</li>
                          ))}
                        </ul>
                      </div>
                    ))}
                  </div>
                </div>

                {/* Separate Role Alignment */}
                {latestReport.roleAlignment && (
                  <div className="p-4 rounded-xl bg-[#0E1110] border border-[#D8B77A]/30 space-y-2">
                    <div className="flex items-center justify-between">
                      <h3 className="text-xs font-mono uppercase tracking-wider text-[#D8B77A]">
                        Optional Job-Description Alignment ({latestReport.roleAlignment.targetRole})
                      </h3>
                      <span className="text-sm font-bold text-[#F5F1E8]">
                        {latestReport.roleAlignment.alignmentScore}% keyword overlap
                      </span>
                    </div>
                    <p className="text-xs text-[#A9AAA5]">{latestReport.roleAlignment.summary}</p>
                    <p className="text-[11px] text-[#7E807B]">
                      Separate from your general ATS-readiness score above so adding a job description never distorts base résumé quality.
                    </p>
                    {latestReport.roleAlignment.missingKeywords?.length > 0 && (
                      <div className="flex flex-wrap gap-1.5 pt-1">
                        {latestReport.roleAlignment.missingKeywords.map((kw: string) => (
                          <span
                            key={kw}
                            className="text-[11px] px-2 py-0.5 rounded bg-white/[0.05] text-[#D8B77A]"
                          >
                            Missing: {kw}
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* Up to 3 Prioritized Edits */}
                <div className="space-y-3">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-[#F5F1E8]">
                    Top Prioritized Edits (Max 3)
                  </h3>
                  {(latestReport.prioritizedEdits || []).length === 0 ? (
                    <p className="text-xs text-[#8FA58E]">
                      All key baseline structure and quantified-impact checks passed cleanly.
                    </p>
                  ) : (
                    <div className="space-y-2.5">
                      {latestReport.prioritizedEdits.slice(0, 3).map((edit: any) => (
                        <div key={edit.priority} className="p-3.5 rounded-xl bg-[#0B0E0D] border border-white/[0.07] space-y-1">
                          <div className="flex items-center justify-between gap-2 text-xs font-semibold text-[#F5F1E8]">
                            <span>
                              #{edit.priority} • {edit.section}
                            </span>
                            <span className="text-[11px] font-mono text-[#A9AAA5] truncate max-w-[260px]">
                              {edit.excerpt}
                            </span>
                          </div>
                          <p className="text-xs text-[#F5F1E8]">{edit.recommendation}</p>
                          <p className="text-[11px] text-[#A9AAA5]">{edit.whyItHelps}</p>
                        </div>
                      ))}
                    </div>
                  )}
                </div>

                {/* Checks Performed */}
                <div className="space-y-2">
                  <h3 className="text-xs font-mono uppercase tracking-wider text-[#F5F1E8]">
                    Observable Checks Performed
                  </h3>
                  <div className="grid grid-cols-1 gap-2">
                    {(latestReport.checksPerformed || []).map((c: any, idx: number) => (
                      <div
                        key={idx}
                        className="flex items-start justify-between gap-3 text-xs p-2.5 rounded-lg bg-[#090B0B] border border-white/[0.06]"
                      >
                        <div className="flex items-start gap-2">
                          {!c.applicable ? (
                            <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-white/[0.06] text-[#A9AAA5]">N/A</span>
                          ) : c.passed ? (
                            <CheckCircle2 className="w-4 h-4 text-[#8FA58E] shrink-0 mt-0.5" />
                          ) : (
                            <XCircle className="w-4 h-4 text-[#D8B77A] shrink-0 mt-0.5" />
                          )}
                          <div>
                            <p className="font-medium text-[#F5F1E8]">{c.item}</p>
                            <p className="text-[11px] text-[#A9AAA5]">{c.note}</p>
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="p-8 rounded-2xl bg-[#111615] border border-dashed border-white/[0.12] text-center space-y-2">
                <FileText className="w-8 h-8 text-[#D8B77A] mx-auto opacity-80" />
                <h3 className="text-base font-semibold text-[#F5F1E8]">Ready for an honest ATS-readiness check</h3>
                <p className="text-xs text-[#A9AAA5] max-w-md mx-auto leading-relaxed">
                  Upload a selectable-text PDF, DOCX, TXT, or Markdown résumé—or paste text on the left—to inspect readable sections, detected skills, and up to 3 grounded edits.
                </p>
              </div>
            )}

            {/* Saved Vault for signed-in users */}
            {vaultError && <div role="alert" className="text-sm text-[#A9AAA5]"> {vaultError} <button type="button" className="underline" onClick={fetchSavedResumes}>Retry vault</button></div>}
            {initialUser && resumes.length > 0 && (
              <div className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-3">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-[#F5F1E8] flex items-center gap-1.5">
                    <Lock className="w-3.5 h-3.5 text-[#8FA58E]" /> Saved Private Vault Copies
                  </span>
                </div>
                <div className="space-y-2">
                  {resumes.map((r) => (
                    <div key={r.id} className="flex items-center justify-between gap-3 p-3 rounded-lg bg-[#0B0E0D] border border-white/[0.06] text-xs">
                      <div>
                        <span className="font-semibold text-[#F5F1E8]">{r.title}</span>
                        <span className="text-[#A9AAA5] ml-2">({r.fileName})</span>
                      </div>
                      <button
                        type="button"
                        aria-label={`Delete saved resume ${r.title}`}
                        onClick={() => handleDeleteResume(r.id)}
                        className="text-[#A9AAA5] hover:text-rose-400"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        </div>
      )}

      {/* PANEL 2: BUILD MY RÉSUMÉ */}
      {activeTab === "maker" && (
        <ResumeMaker
          initialName={initialUser?.name}
          onUseInMatcher={(summaryText) => {
            setMatcherResumeText(summaryText);
            setActiveTab("matcher");
            runMatcherWithOverrides({ resumeText: summaryText });
          }}
        />
      )}

      {/* PANEL 3: FIND MATCHING JOBS */}
      {activeTab === "matcher" && (
        <div className="space-y-6">
          <div className="p-6 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h2 className="text-lg font-bold text-[#F5F1E8]">Find matching opportunities</h2>
                <p className="text-xs text-[#A9AAA5] mt-0.5">
                  Uses verified compensation &amp; mode metadata. Listings with undisclosed pay are excluded when &ldquo;Paid only&rdquo; is selected.
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="matcher-resume-text" className="block text-xs font-semibold text-[#F5F1E8] mb-1">
                Optional Résumé Text (extracts technical skills and cohort automatically)
              </label>
              <textarea
                id="matcher-resume-text"
                rows={3}
                value={matcherResumeText}
                maxLength={MAX_MATCH_RESUME_CHARS}
                onChange={(e) => setMatcherResumeText(e.target.value)}
                placeholder="Paste your résumé text or click 'Match jobs' after analyzing/building your résumé..."
                className="w-full p-3 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
              />
            </div>

            <div className="grid grid-cols-1 md:grid-cols-4 gap-3">
              <div>
                <label htmlFor="matcher-skills-input" className="block text-[11px] font-mono uppercase text-[#A9AAA5] mb-1">
                  Skills (comma-separated)
                </label>
                <input
                  id="matcher-skills-input"
                  type="text"
                  value={matchSkillsInput}
                  maxLength={2000}
                  onChange={(e) => setMatchSkillsInput(e.target.value)}
                  placeholder="React, Python, TypeScript, SQL"
                  className="w-full h-10 px-3 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
                />
              </div>

              <div>
                <label htmlFor="matcher-category-select" className="block text-[11px] font-mono uppercase text-[#A9AAA5] mb-1">
                  Category
                </label>
                <select
                  id="matcher-category-select"
                  value={matchCategory}
                  onChange={(e) => setMatchCategory(e.target.value)}
                  className="w-full h-10 px-3 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
                >
                  <option value="all">All Categories</option>
                  <option value="internships">Internships</option>
                  <option value="jobs">Jobs</option>
                  <option value="hackathons">Hackathons</option>
                  <option value="fellowships">Fellowships</option>
                  <option value="scholarships">Scholarships</option>
                  <option value="workshops">Workshops</option>
                </select>
              </div>

              <div>
                <label htmlFor="matcher-deadline-select" className="block text-[11px] font-mono uppercase text-[#A9AAA5] mb-1">
                  Deadline Window
                </label>
                <select
                  id="matcher-deadline-select"
                  value={matchDeadline}
                  onChange={(e) => setMatchDeadline(e.target.value as "open" | "24h" | "7d" | "30d")}
                  className="w-full h-10 px-3 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
                >
                  <option value="open">All Open Deadlines</option>
                  <option value="24h">Closing within 24h</option>
                  <option value="7d">Closing within 7 days</option>
                  <option value="30d">Closing within 30 days</option>
                </select>
              </div>

              <div>
                <label htmlFor="matcher-edu-select" className="block text-[11px] font-mono uppercase text-[#A9AAA5] mb-1">
                  Education Cohort
                </label>
                <div className="flex gap-2">
                  <select
                    id="matcher-edu-select"
                    value={matchEdu}
                    onChange={(e) => setMatchEdu(e.target.value)}
                    className="flex-1 h-10 px-2.5 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
                  >
                    <option value="HIGH_SCHOOL">High School</option>
                    <option value="UG">Undergraduate</option>
                    <option value="PG">Postgraduate</option>
                    <option value="PHD">PhD</option>
                    <option value="WORKING_PRO">Graduate / Pro</option>
                  </select>
                  <input
                    type="text"
                    aria-label="Graduation year"
                    placeholder="2027"
                    value={matchGradYear}
                    maxLength={20}
                    onChange={(e) => setMatchGradYear(e.target.value)}
                    className="w-20 h-10 px-2.5 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
                  />
                </div>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-1">
              <div className="flex flex-wrap items-center gap-5">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#F5F1E8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={matchPaidOnly}
                    onChange={(e) => setMatchPaidOnly(e.target.checked)}
                    className="rounded border-white/25 bg-[#090B0B]"
                  />
                  <span>Paid only</span>
                </label>

                <label className="inline-flex items-center gap-2 text-xs font-medium text-[#F5F1E8] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={matchRemoteOnly}
                    onChange={(e) => setMatchRemoteOnly(e.target.checked)}
                    className="rounded border-white/25 bg-[#090B0B]"
                  />
                  <span>Remote only</span>
                </label>
              </div>

              <button
                id="matcher-submit-btn"
                type="button"
                onClick={() => runMatcherWithOverrides()}
                disabled={matchLoading}
                className="px-6 py-2.5 rounded-xl bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs font-bold transition-colors"
              >
                {matchLoading ? "Finding matches..." : "Find matching jobs"}
              </button>
            </div>
          </div>

          {matchError && (
            <div role="alert" className="p-4 rounded-xl bg-rose-500/10 border border-rose-500/35 text-xs text-rose-200 flex items-center justify-between gap-3">
              <span>{matchError}</span>
              <button
                type="button"
                onClick={() => runMatcherWithOverrides()}
                className="px-3 py-1 rounded-md bg-white/10 hover:bg-white/20 text-[#F5F1E8] font-semibold shrink-0"
              >
                Retry
              </button>
            </div>
          )}

          {matcherMeta && (
            <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-[#A9AAA5] px-1">
              <span>
                Evaluated <strong className="text-[#F5F1E8]">{matcherMeta.totalEvaluated}</strong> live opportunities •{" "}
                <strong className="text-[#8FA58E]">{matcherMeta.eligibleCount}</strong> eligible match
                {matcherMeta.eligibleCount === 1 ? "" : "es"} under current constraints.
              </span>
              {matcherMeta.extractedSignals?.skills && matcherMeta.extractedSignals.skills.length > 0 && (
                <span className="text-[#D8B77A]">
                  Extracted résumé skills: {matcherMeta.extractedSignals.skills.slice(0, 6).join(", ")}
                </span>
              )}
            </div>
          )}

          {/* Zero-Match Constraint Relaxation */}
          {matcherMeta && matches.length === 0 && (
            <div className="p-6 rounded-2xl bg-[#111615] border border-[#D8B77A]/35 space-y-3">
              <h3 className="text-sm font-bold text-[#F5F1E8]">No opportunities matched every active constraint</h3>
              <p className="text-xs text-[#A9AAA5]">
                Listings without disclosed compensation are strictly withheld when Paid only is checked. Relax one filter below to broaden results:
              </p>
              <div className="flex flex-wrap gap-2">
                {(matcherMeta.relaxationSuggestions || []).map((sug) => (
                  <button
                    key={sug.key}
                    type="button"
                    onClick={() => handleApplyRelaxation(sug.key)}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg bg-[#D8B77A]/15 hover:bg-[#D8B77A]/25 border border-[#D8B77A]/40 text-xs font-semibold text-[#D8B77A]"
                  >
                    <span>{sug.label}</span>
                    <span className="font-mono text-[11px] text-[#F5F1E8]">({sug.projectedCount})</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Match Cards */}
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matches.map((item) => {
              const { opportunity: opp, match, financial, evidence, sparseNotice } = item;
              return (
                <div
                  key={opp.id}
                  className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] flex flex-col justify-between gap-4"
                >
                  <div className="space-y-3">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="text-[11px] font-mono uppercase tracking-wider text-[#D8B77A]">
                          {opp.category} • {opp.mode}
                        </span>
                        <h3 className="text-base font-bold text-[#F5F1E8] mt-1">{opp.title}</h3>
                        <p className="text-xs text-[#A9AAA5]">{opp.organization}</p>
                      </div>
                      <div className="text-right shrink-0">
                        <span className="inline-block px-2.5 py-1 rounded-full text-xs font-bold bg-[#D8B77A]/15 text-[#D8B77A]">
                          {match.score}% Match
                        </span>
                        <span
                          className={`block mt-1 text-[10px] font-mono ${
                            match.eligible ? "text-[#8FA58E]" : "text-rose-300"
                          }`}
                        >
                          {match.eligible ? "ELIGIBLE" : "GATE WARNING"}
                        </span>
                      </div>
                    </div>

                    {/* Financial Badges */}
                    <div className="flex flex-wrap gap-2 text-[11px] font-medium">
                      <span
                        className={`px-2.5 py-1 rounded-md border ${
                          financial?.compensationType === "PAID"
                            ? "bg-[#8FA58E]/10 border-[#8FA58E]/30 text-[#8FA58E]"
                            : "bg-white/[0.04] border-white/[0.08] text-[#A9AAA5]"
                        }`}
                      >
                        {financial?.compensationLabel || "Comp. not disclosed"}
                      </span>
                      <span className="px-2.5 py-1 rounded-md bg-white/[0.04] border border-white/[0.08] text-[#A9AAA5]">
                        {financial?.feeLabel || "Fee not disclosed"}
                      </span>
                    </div>

                    {/* Grounded Evidence */}
                    <div className="p-3 rounded-xl bg-[#0B0E0D] border border-white/[0.06] space-y-1.5 text-[11px]">
                      {evidence?.userSignals?.length > 0 && (
                        <p className="text-[#A9AAA5]">
                          <strong className="text-[#F5F1E8]">Your signals:</strong> {evidence.userSignals.join(" • ")}
                        </p>
                      )}
                      <p className="text-[#A9AAA5]">
                        <strong className="text-[#F5F1E8]">Listing details:</strong> {(match.reasons || []).join(" • ")}
                      </p>
                    </div>

                    {sparseNotice && (
                      <div className="flex items-start gap-1.5 text-[11px] text-[#D8B77A] bg-[#D8B77A]/10 border border-[#D8B77A]/25 rounded-lg px-2.5 py-2">
                        <AlertTriangle className="w-3.5 h-3.5 shrink-0 mt-0.5" />
                        <span>{sparseNotice}</span>
                      </div>
                    )}
                  </div>

                  <div className="flex items-center justify-between pt-3 border-t border-white/[0.06]">
                    <span className="text-[11px] text-[#A9AAA5]">
                      Deadline:{" "}
                      {new Date(opp.deadline).toLocaleDateString("en-IN", {
                        day: "numeric",
                        month: "short",
                        year: "numeric",
                      })}
                    </span>
                    <Link
                      href={`/opportunity/${opp.slug}`}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#D8B77A] hover:underline"
                    >
                      <span>View listing</span>
                      <ArrowRight className="w-3.5 h-3.5" />
                    </Link>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* SECONDARY PANEL: MORE CAREER TOOLS & ASSISTANT (signed-in enhanced tools preserved) */}
      {activeTab === "tools" && !initialUser && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50 p-5 text-[#1c2340]">
          <h2 className="font-semibold">Sign in to use personalized career tools</h2>
          <p className="mt-1 text-sm">The résumé builder, analyzer and opportunity matcher remain available without an account.</p>
          <Link href="/login?redirect=%2Fai%3Ftab%3Dtools" className="inline-flex mt-3 rounded-lg bg-indigo-600 text-white px-4 py-2 text-sm font-semibold">Sign in</Link>
        </div>
      )}
      {activeTab === "tools" && initialUser && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 p-5 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-4">
            <h2 className="text-base font-bold text-[#F5F1E8]">Career Q&amp;A Assistant</h2>
            <div className="space-y-2.5 max-h-64 overflow-y-auto">
              {chatHistory.length === 0 ? (
                <p className="text-xs text-[#A9AAA5]">
                  Ask a focused career question. Local guidance uses your profile; replies are not written to a new chat history in your account. Each question is handled independently.
                </p>
              ) : (
                chatHistory.map((m, idx) => (
                  <div key={idx} className="p-3 rounded-lg bg-[#0B0E0D] border border-white/[0.06] text-xs text-[#F5F1E8]">
                    <span className="block text-[10px] font-mono text-[#D8B77A] mb-1">
                      {m.role === "user" ? "You" : m.provider === "LOCAL_DETERMINISTIC" ? "NIMBLUX local guidance" : "NIMBLUX AI"}
                    </span>
                    <p className="whitespace-pre-wrap break-words">{m.text}</p>
                  </div>
                ))
              )}
            </div>
            {providerStatus?.configured && (
              <label className="flex items-start gap-2 text-xs text-[#A9AAA5]">
                <input type="checkbox" checked={allowLiveQuestion} disabled={chatLoading} onChange={e=>setAllowLiveQuestion(e.target.checked)}/>
                <span>Use live AI for this question only. It may send the question, not your saved profile or résumé, to the configured provider. Don't include names, contact details, IDs or secrets.</span>
              </label>
            )}
            {chatError && <p role="alert" className="text-sm text-rose-700">{chatError}</p>}
            <form onSubmit={handleChatSend} className="flex gap-2">
              <input
                type="text"
                value={chatInput}
                maxLength={MAX_AI_PROMPT_CHARS}
                disabled={chatLoading}
                aria-label="Career question"
                onChange={(e) => setChatInput(e.target.value)}
                placeholder="Ask a career or interview prep question..."
                className="flex-1 h-9 px-3 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
              />
              <button
                type="submit"
                disabled={chatLoading || !chatInput.trim()}
                className="inline-flex items-center gap-1 px-4 h-9 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-bold disabled:opacity-50"
              >
                <Send className="w-3.5 h-3.5" /> {chatLoading ? "Sending…" : "Ask"}
              </button>
            </form>
          </div>

          <div className="lg:col-span-7 p-5 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-4">
            <h2 className="text-base font-bold text-[#F5F1E8]">Additional Student Templates</h2>
            <p className="text-xs text-[#A9AAA5]">Local templates use your profile and role. Generated roadmaps are saved to your account.</p>
            <div className="flex flex-wrap gap-2">
              {TOOL_OPTIONS.map((t) => (
                <button
                  key={t.key}
                  type="button"
                  disabled={toolLoading}
                  aria-pressed={selectedTool===t.key}
                  onClick={() => {
                    setSelectedTool(t.key);
                    setToolResult(null);
                  }}
                  className={`px-3 py-1.5 rounded-lg border text-xs font-semibold ${
                    selectedTool === t.key
                      ? "bg-[#D8B77A]/15 border-[#D8B77A] text-[#D8B77A]"
                      : "bg-[#0B0E0D] border-white/[0.08] text-[#A9AAA5]"
                  }`}
                >
                  {t.label}
                </button>
              ))}
            </div>

            <form onSubmit={handleRunTool} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <input
                  type="text"
                  aria-label="Tool target role"
                  value={toolRole}
                  maxLength={MAX_AI_ROLE_CHARS}
                  disabled={toolLoading}
                  onChange={(e) => setToolRole(e.target.value)}
                  className="h-9 px-3 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
                />
                <input
                  type="text"
                  aria-label="Tool context prompt"
                  placeholder="Optional focus, track, or topic..."
                  value={toolPrompt}
                  maxLength={MAX_AI_PROMPT_CHARS}
                  disabled={toolLoading}
                  onChange={(e) => setToolPrompt(e.target.value)}
                  className="h-9 px-3 rounded-lg bg-[#090B0B] border border-white/[0.1] text-xs text-[#F5F1E8]"
                />
              </div>
              <button
                type="submit"
                disabled={toolLoading}
                className="px-4 py-2 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-bold disabled:opacity-50"
              >
                {toolLoading ? "Generating..." : "Run Selected Tool"}
              </button>
            </form>

            {toolError && (
              <div role="alert" className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-xs text-rose-200">
                {toolError}
              </div>
            )}

            {toolResult && (
              <CareerToolResult
                key={selectedTool}
                result={toolResult.result}
                provider={toolResult.provider}
                remaining={toolResult.quota?.remaining}
                label={TOOL_OPTIONS.find(t=>t.key===selectedTool)?.label || "Career guidance"}
              />
            )}
          </div>
        </div>
      )}
    </div>
  );
}
