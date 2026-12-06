"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  Sparkles,
  FileText,
  Target,
  MessageSquare,
  Wrench,
  Upload,
  CheckCircle2,
  XCircle,
  Trash2,
  ArrowRight,
  Lock,
  Send,
} from "lucide-react";

const TOOL_OPTIONS = [
  { key: "RESUME_BUILDER", label: "Resume Builder" },
  { key: "COVER_LETTER", label: "Cover Letter Generator" },
  { key: "SKILL_GAP", label: "Skill Gap Analyzer" },
  { key: "ROADMAP", label: "Career Roadmap" },
  { key: "INTERVIEW_COACH", label: "Interview Coach" },
  { key: "PROJECT_IDEAS", label: "Project Idea Generator" },
  { key: "HACKATHON_ASSISTANT", label: "Hackathon Assistant" },
  { key: "APPLICATION_ANSWER", label: "Application Answer Assistant" },
] as const;

export default function NimbluxAiWorkspace({ initialUser }: { initialUser: any }) {
  const searchParams = useSearchParams();
  const initialTab = searchParams.get("tab") || "matcher";
  const [activeTab, setActiveTab] = useState<"matcher" | "resume" | "assistant" | "tools">(
    initialTab === "resume" || initialTab === "assistant" || initialTab === "tools"
      ? initialTab
      : "matcher"
  );

  // Matcher state
  const [matchCategory, setMatchCategory] = useState("all");
  const [matchSkillsInput, setMatchSkillsInput] = useState(initialUser?.skills || "");
  const [matchEdu, setMatchEdu] = useState(initialUser?.educationLevel || "UG");
  const [matchGradYear, setMatchGradYear] = useState(initialUser?.graduationYear || "");
  const [matches, setMatches] = useState<any[]>([]);
  const [matchLoading, setMatchLoading] = useState(false);

  // Resume analyzer state
  const [resumes, setResumes] = useState<any[]>([]);
  const [resumeText, setResumeText] = useState("");
  const [resumeTitle, setResumeTitle] = useState("Primary Student Resume");
  const [resumeTargetRole, setResumeTargetRole] = useState("Software Engineer");
  const [resumeFile, setResumeFile] = useState<File | null>(null);
  const [resumeVisibility, setResumeVisibility] = useState<"PRIVATE" | "APPLICATIONS_ONLY">("PRIVATE");
  const [analyzingResume, setAnalyzingResume] = useState(false);
  const [latestReport, setLatestReport] = useState<any>(null);
  const [resumeError, setResumeError] = useState("");

  // Assistant state
  const [chatInput, setChatInput] = useState("");
  const [chatHistory, setChatHistory] = useState<Array<{ role: "user" | "assistant"; text: string; provider?: string }>>([]);
  const [chatLoading, setChatLoading] = useState(false);

  // Tools Suite state
  const [selectedTool, setSelectedTool] = useState<string>("RESUME_BUILDER");
  const [toolRole, setToolRole] = useState("Software Engineer");
  const [toolPrompt, setToolPrompt] = useState("");
  const [toolLoading, setToolLoading] = useState(false);
  const [toolResult, setToolResult] = useState<any>(null);
  const [toolError, setToolError] = useState("");

  const runMatcher = async () => {
    setMatchLoading(true);
    try {
      const res = await fetch("/api/ai/match", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          category: matchCategory,
          skills: matchSkillsInput,
          educationLevel: matchEdu,
          graduationYear: matchGradYear,
        }),
      });
      const data = await res.json();
      if (res.ok && Array.isArray(data.matches)) {
        setMatches(data.matches);
      }
    } finally {
      setMatchLoading(false);
    }
  };

  const fetchResumes = () => {
    if (!initialUser) return;
    fetch("/api/ai/resumes")
      .then((r) => (r.ok ? r.json() : { resumes: [] }))
      .then((d) => setResumes(Array.isArray(d.resumes) ? d.resumes : []))
      .catch(() => {});
  };

  useEffect(() => {
    runMatcher();
    fetchResumes();
  }, []);

  const handleAnalyzeResume = async (e: React.FormEvent) => {
    e.preventDefault();
    setResumeError("");
    setAnalyzingResume(true);
    try {
      let res: Response;
      if (resumeFile) {
        const fd = new FormData();
        fd.append("file", resumeFile);
        fd.append("title", resumeTitle);
        fd.append("targetRole", resumeTargetRole);
        fd.append("visibility", resumeVisibility);
        if (resumeText.trim()) fd.append("text", resumeText.trim());
        res = await fetch("/api/ai/resumes", { method: "POST", body: fd });
      } else {
        res = await fetch("/api/ai/resumes", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            title: resumeTitle,
            targetRole: resumeTargetRole,
            visibility: resumeVisibility,
            text: resumeText,
          }),
        });
      }
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Unable to analyze resume.");
      }
      setLatestReport(data.report);
      setResumeFile(null);
      fetchResumes();
    } catch (err: any) {
      setResumeError(err.message || "Failed to analyze resume.");
    } finally {
      setAnalyzingResume(false);
    }
  };

  const handleDeleteResume = async (id: string) => {
    const res = await fetch(`/api/ai/resumes?id=${encodeURIComponent(id)}`, { method: "DELETE" });
    if (res.ok) fetchResumes();
  };

  const handleChatSend = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!chatInput.trim() || chatLoading) return;
    const question = chatInput.trim();
    setChatInput("");
    setChatHistory((prev) => [...prev, { role: "user", text: question }]);
    setChatLoading(true);
    try {
      const res = await fetch("/api/ai/tools", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          toolType: "ASSISTANT",
          targetRole: toolRole,
          prompt: question,
        }),
      });
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || "Please sign in to chat with NIMBLUX AI.");
      }
      setChatHistory((prev) => [
        ...prev,
        { role: "assistant", text: data.result?.answer || "No output returned.", provider: data.provider },
      ]);
    } catch (err: any) {
      setChatHistory((prev) => [...prev, { role: "assistant", text: err.message }]);
    } finally {
      setChatLoading(false);
    }
  };

  const handleRunTool = async (e: React.FormEvent) => {
    e.preventDefault();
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
      if (!res.ok) throw new Error(data.error || "Sign in required to run AI tools.");
      setToolResult(data);
    } catch (err: any) {
      setToolError(err.message || "Failed to run tool.");
    } finally {
      setToolLoading(false);
    }
  };

  return (
    <div className="min-h-screen py-10 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      {/* Hero Banner */}
      <div className="rounded-[20px] p-6 sm:p-8 bg-[#111615] border border-white/[0.08] space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#D8B77A]/15 text-[#D8B77A] text-[11px] font-mono font-semibold uppercase tracking-wider">
            <Sparkles className="w-3.5 h-3.5" />
            <span>INDEPENDENT NIMBLUX AI PLATFORM</span>
          </div>
          <span className="inline-flex items-center space-x-1.5 text-[11px] font-mono text-[#8FA58E]">
            <Lock className="w-3.5 h-3.5" />
            <span>Private Vault • PII-Stripped • Zero Third-Party Sharing</span>
          </span>
        </div>

        <div>
          <h1 className="text-2xl sm:text-4xl font-bold text-[#F5F1E8] tracking-tight">
            NIMBLUX AI Career Workspace
          </h1>
          <p className="text-xs sm:text-sm text-[#A9AAA5] mt-1.5 max-w-3xl leading-relaxed">
            Transparent opportunity matching with strict mandatory eligibility verification, private resume analysis, skill gap breakdowns, and structured career tools — engineered independently inside NIMBLUX.
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="flex flex-wrap gap-2 pt-2">
          {[
            { key: "matcher", label: "Explainable Matcher", icon: Target },
            { key: "resume", label: "Resume Analyzer & Vault", icon: FileText },
            { key: "assistant", label: "AI Career Assistant", icon: MessageSquare },
            { key: "tools", label: "8 AI Career Tools", icon: Wrench },
          ].map(({ key, label, icon: Icon }) => (
            <button
              key={key}
              type="button"
              onClick={() => setActiveTab(key as any)}
              className={`inline-flex items-center space-x-2 px-4 py-2 rounded-[10px] text-xs font-semibold border transition-colors ${
                activeTab === key
                  ? "bg-[#D8B77A] text-[#090B0B] border-[#D8B77A]"
                  : "bg-[#090B0B] text-[#A9AAA5] border-white/[0.08] hover:text-[#F5F1E8]"
              }`}
            >
              <Icon className="w-3.5 h-3.5" />
              <span>{label}</span>
            </button>
          ))}
        </div>
      </div>

      {/* TAB 1: EXPLAINABLE MATCHER */}
      {activeTab === "matcher" && (
        <div className="space-y-6">
          <div className="p-5 rounded-[16px] bg-[#111615] border border-white/[0.08] grid grid-cols-1 sm:grid-cols-12 gap-3 items-end">
            <div className="sm:col-span-4">
              <label className="text-[10.5px] font-mono uppercase text-[#A9AAA5] block mb-1">Your Skills (comma separated)</label>
              <input
                type="text"
                value={matchSkillsInput}
                onChange={(e) => setMatchSkillsInput(e.target.value)}
                placeholder="TypeScript, React, Python, SQL"
                className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[10.5px] font-mono uppercase text-[#A9AAA5] block mb-1">Education Level</label>
              <select
                value={matchEdu}
                onChange={(e) => setMatchEdu(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
              >
                <option value="HIGH_SCHOOL">High School</option>
                <option value="UG">Undergraduate (UG)</option>
                <option value="PG">Postgraduate (PG)</option>
                <option value="PHD">PhD</option>
                <option value="WORKING_PRO">Graduate / Pro</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <label className="text-[10.5px] font-mono uppercase text-[#A9AAA5] block mb-1">Grad Year</label>
              <input
                type="text"
                value={matchGradYear}
                onChange={(e) => setMatchGradYear(e.target.value)}
                placeholder="2027"
                className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
              />
            </div>
            <div className="sm:col-span-2">
              <label className="text-[10.5px] font-mono uppercase text-[#A9AAA5] block mb-1">Category</label>
              <select
                value={matchCategory}
                onChange={(e) => setMatchCategory(e.target.value)}
                className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
              >
                <option value="all">All Categories</option>
                <option value="internships">Internships</option>
                <option value="jobs">Jobs</option>
                <option value="hackathons">Hackathons</option>
                <option value="scholarships">Scholarships</option>
                <option value="fellowships">Fellowships</option>
              </select>
            </div>
            <div className="sm:col-span-2">
              <button
                type="button"
                onClick={runMatcher}
                disabled={matchLoading}
                className="w-full py-2 rounded-lg bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs font-semibold"
              >
                {matchLoading ? "Scoring..." : "Compute Matches"}
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {matches.map(({ opportunity, match }) => (
              <div
                key={opportunity.id}
                className="p-5 rounded-[16px] bg-[#111615] border border-white/[0.08] flex flex-col justify-between space-y-4"
              >
                <div className="space-y-2.5">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <div className="text-[11px] font-mono text-[#A9AAA5]">
                        {opportunity.organization} • {opportunity.category}
                      </div>
                      <Link
                        href={`/opportunity/${opportunity.slug}`}
                        className="text-base font-semibold text-[#F5F1E8] hover:text-[#D8B77A]"
                      >
                        {opportunity.title}
                      </Link>
                    </div>
                    {match.eligible ? (
                      <span className="px-2.5 py-1 rounded-lg bg-[#D8B77A]/15 border border-[#D8B77A]/35 text-[#D8B77A] text-xs font-mono font-bold flex-shrink-0">
                        {match.score}% Match
                      </span>
                    ) : (
                      <span className="px-2.5 py-1 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-[11px] font-mono font-semibold flex-shrink-0">
                        Ineligible
                      </span>
                    )}
                  </div>

                  {/* Explanations */}
                  <ul className="space-y-1 text-xs text-[#A9AAA5]">
                    {match.reasons.map((r: string) => (
                      <li key={r} className="flex items-start space-x-1.5">
                        {match.eligible ? (
                          <CheckCircle2 className="w-3.5 h-3.5 text-[#8FA58E] mt-0.5 flex-shrink-0" />
                        ) : (
                          <XCircle className="w-3.5 h-3.5 text-rose-400 mt-0.5 flex-shrink-0" />
                        )}
                        <span>{r}</span>
                      </li>
                    ))}
                  </ul>

                  {match.missingSkills.length > 0 && match.eligible && (
                    <div className="text-[11px] font-mono text-[#7E807B]">
                      Skill gaps to note: <span className="text-amber-300">{match.missingSkills.slice(0, 4).join(", ")}</span>
                    </div>
                  )}
                </div>

                <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
                  <span className="text-[10.5px] font-mono text-[#7E807B]">
                    Skills {match.breakdown.skillsScore} • Interests {match.breakdown.interestsScore} • Academic {match.breakdown.academicScore}
                  </span>
                  <Link
                    href={`/opportunity/${opportunity.slug}`}
                    className="inline-flex items-center space-x-1 text-[#D8B77A] font-semibold hover:underline"
                  >
                    <span>Open</span>
                    <ArrowRight className="w-3 h-3" />
                  </Link>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* TAB 2: RESUME ANALYZER */}
      {activeTab === "resume" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-5 p-6 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-4">
            <h2 className="text-lg font-semibold text-[#F5F1E8]">Upload or Paste Resume</h2>
            {!initialUser ? (
              <div className="p-4 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#A9AAA5] space-y-2">
                <p>Sign in to store private resumes and run structured AI resume diagnostics.</p>
                <Link href="/login?redirect=/ai?tab=resume" className="inline-block px-4 py-2 rounded-lg bg-[#D8B77A] text-[#090B0B] font-semibold">
                  Sign In to Continue
                </Link>
              </div>
            ) : (
              <form onSubmit={handleAnalyzeResume} className="space-y-3.5">
                {resumeError && (
                  <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">{resumeError}</div>
                )}
                <div>
                  <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Resume Title</label>
                  <input
                    type="text"
                    value={resumeTitle}
                    onChange={(e) => setResumeTitle(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                </div>
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Target Role</label>
                    <input
                      type="text"
                      value={resumeTargetRole}
                      onChange={(e) => setResumeTargetRole(e.target.value)}
                      placeholder="AI / Backend Engineer"
                      className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
                    />
                  </div>
                  <div>
                    <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Vault Visibility</label>
                    <select
                      value={resumeVisibility}
                      onChange={(e) => setResumeVisibility(e.target.value as any)}
                      className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
                    >
                      <option value="PRIVATE">Strictly Private (Default)</option>
                      <option value="APPLICATIONS_ONLY">NIMBLUX Applications Only</option>
                    </select>
                  </div>
                </div>
                <div>
                  <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Upload File (PDF, DOCX, TXT ≤ 4 MB)</label>
                  <input
                    type="file"
                    accept=".pdf,.docx,.txt,.md"
                    onChange={(e) => setResumeFile(e.target.files?.[0] || null)}
                    className="w-full text-xs text-[#A9AAA5]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Or Paste Resume Text</label>
                  <textarea
                    rows={5}
                    value={resumeText}
                    onChange={(e) => setResumeText(e.target.value)}
                    placeholder="Paste plain resume text to analyze skills, measurable impact, and role readiness..."
                    className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                </div>
                <button
                  type="submit"
                  disabled={analyzingResume}
                  className="w-full py-2.5 rounded-lg bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs font-semibold flex items-center justify-center space-x-2 disabled:opacity-50"
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{analyzingResume ? "Analyzing Privately..." : "Analyze & Save Privately"}</span>
                </button>
              </form>
            )}
          </div>

          <div className="lg:col-span-7 space-y-5">
            {latestReport && (
              <div className="p-6 rounded-[16px] bg-[#111615] border border-[#D8B77A]/35 space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <div className="text-[11px] font-mono uppercase text-[#D8B77A]">Structural &amp; Readiness Review</div>
                    <h3 className="text-xl font-bold text-[#F5F1E8]">Score: {latestReport.overallScore} / 100</h3>
                  </div>
                  <span className="text-[11px] font-mono text-[#A9AAA5]">{latestReport.wordCount} words parsed</span>
                </div>

                <div className="grid grid-cols-2 sm:grid-cols-4 gap-2 text-xs">
                  {Object.entries(latestReport.sectionScores || {}).map(([k, v]) => (
                    <div key={k} className="p-3 rounded-xl bg-[#090B0B] border border-white/[0.06]">
                      <div className="text-[10px] font-mono text-[#7E807B] uppercase">{k.replace(/([A-Z])/g, " $1")}</div>
                      <div className="text-base font-bold text-[#F5F1E8] mt-0.5">{String(v)}/25</div>
                    </div>
                  ))}
                </div>

                {latestReport.missingKeywords?.length > 0 && (
                  <div className="text-xs">
                    <span className="font-mono text-[#7E807B]">Missing target keywords: </span>
                    <span className="text-amber-300 font-mono">{latestReport.missingKeywords.join(", ")}</span>
                  </div>
                )}

                <div className="space-y-1.5">
                  <div className="text-[11px] font-mono uppercase text-[#A9AAA5]">Honest Improvements Checklist</div>
                  {latestReport.improvements?.map((imp: string) => (
                    <div key={imp} className="text-xs text-[#F5F1E8] flex items-start space-x-2">
                      <span className="text-[#D8B77A]">•</span>
                      <span>{imp}</span>
                    </div>
                  ))}
                </div>
              </div>
            )}

            <div className="p-6 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-3">
              <h3 className="text-sm font-semibold text-[#F5F1E8]">Your Saved Private Resumes ({resumes.length})</h3>
              {resumes.length === 0 ? (
                <p className="text-xs text-[#7E807B]">No resumes uploaded yet.</p>
              ) : (
                resumes.map((r) => (
                  <div key={r.id} className="p-3.5 rounded-xl bg-[#090B0B] border border-white/[0.08] flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <div className="font-semibold text-[#F5F1E8] truncate">{r.title}</div>
                      <div className="text-[11px] font-mono text-[#7E807B]">
                        {r.fileName} • {r.visibility} • Score {r.analyses?.[0]?.overallScore ?? "—"}
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={() => handleDeleteResume(r.id)}
                      className="p-1.5 text-rose-400 hover:text-rose-300"
                      aria-label={`Delete ${r.title}`}
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 3: AI ASSISTANT */}
      {activeTab === "assistant" && (
        <div className="p-6 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-4">
          <div className="space-y-3 max-h-[420px] overflow-y-auto">
            {chatHistory.length === 0 && (
              <div className="p-6 rounded-xl bg-[#090B0B] border border-white/[0.06] text-xs text-[#A9AAA5] space-y-2">
                <p className="font-semibold text-[#F5F1E8]">Ask NIMBLUX AI Assistant anything about your career path</p>
                <p>Examples: &ldquo;What backend skills should I build for a 2027 internship?&rdquo; or &ldquo;How should I structure my hackathon demo pitch?&rdquo;</p>
              </div>
            )}
            {chatHistory.map((m, idx) => (
              <div
                key={idx}
                className={`p-4 rounded-xl text-xs whitespace-pre-line leading-relaxed ${
                  m.role === "user"
                    ? "bg-[#D8B77A]/15 border border-[#D8B77A]/30 text-[#F5F1E8] ml-8"
                    : "bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8] mr-8"
                }`}
              >
                <div className="text-[10px] font-mono uppercase text-[#D8B77A] mb-1">
                  {m.role === "user" ? "You" : `NIMBLUX AI (${m.provider || "LOCAL"})`}
                </div>
                {m.text}
              </div>
            ))}
          </div>

          <form onSubmit={handleChatSend} className="flex gap-2">
            <input
              type="text"
              value={chatInput}
              onChange={(e) => setChatInput(e.target.value)}
              placeholder="Ask about internships, skill roadmaps, interview prep, or resumes..."
              className="flex-1 px-4 py-2.5 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
            />
            <button
              type="submit"
              disabled={chatLoading}
              className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs font-semibold disabled:opacity-50"
            >
              <Send className="w-3.5 h-3.5" />
              <span>{chatLoading ? "Thinking..." : "Ask AI"}</span>
            </button>
          </form>
        </div>
      )}

      {/* TAB 4: 8 AI CAREER TOOLS */}
      {activeTab === "tools" && (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-4 space-y-2">
            {TOOL_OPTIONS.map((t) => (
              <button
                key={t.key}
                type="button"
                onClick={() => {
                  setSelectedTool(t.key);
                  setToolResult(null);
                }}
                className={`w-full text-left px-4 py-3 rounded-xl border text-xs font-semibold transition-colors ${
                  selectedTool === t.key
                    ? "bg-[#D8B77A]/15 border-[#D8B77A]/40 text-[#D8B77A]"
                    : "bg-[#111615] border-white/[0.08] text-[#A9AAA5] hover:text-[#F5F1E8]"
                }`}
              >
                {t.label}
              </button>
            ))}
          </div>

          <div className="lg:col-span-8 p-6 rounded-[16px] bg-[#111615] border border-white/[0.08] space-y-4">
            <form onSubmit={handleRunTool} className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Target Role / Domain</label>
                  <input
                    type="text"
                    value={toolRole}
                    onChange={(e) => setToolRole(e.target.value)}
                    className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                </div>
                <div>
                  <label className="text-[11px] font-mono uppercase text-[#A9AAA5] block mb-1">Context / Prompt (Optional)</label>
                  <input
                    type="text"
                    value={toolPrompt}
                    onChange={(e) => setToolPrompt(e.target.value)}
                    placeholder="Specific question, hackathon track, or company..."
                    className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  />
                </div>
              </div>
              <button
                type="submit"
                disabled={toolLoading}
                className="px-5 py-2.5 rounded-lg bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs font-semibold disabled:opacity-50"
              >
                {toolLoading ? "Generating..." : "Run Tool"}
              </button>
            </form>

            {toolError && (
              <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">{toolError}</div>
            )}

            {toolResult && (
              <pre className="p-4 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] overflow-x-auto whitespace-pre-wrap font-mono leading-relaxed">
                {JSON.stringify(toolResult.result, null, 2)}
              </pre>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
