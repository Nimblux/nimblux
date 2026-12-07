"use client";

import React, { useEffect, useState } from "react";
import { Code, ExternalLink, Github, Plus } from "lucide-react";
import { isSafeUrl } from "@/lib/url-safety";

export default function ShowcasePage() {
  const [projects, setProjects] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [form, setForm] = useState({
    title: "",
    tagline: "",
    description: "",
    techStack: "",
    repoUrl: "",
    demoUrl: "",
    hackathonName: "",
  });
  const [error, setError] = useState("");
  const [submitting, setSubmitting] = useState(false);

  const loadProjects = () => {
    fetch("/api/showcase")
      .then((r) => (r.ok ? r.json() : { projects: [] }))
      .then((d) => setProjects(Array.isArray(d.projects) ? d.projects : []))
      .finally(() => setLoading(false));
  };

  useEffect(() => {
    loadProjects();
  }, []);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const res = await fetch("/api/showcase", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(form),
      });
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Sign in required to publish projects.");
      setShowForm(false);
      setForm({ title: "", tagline: "", description: "", techStack: "", repoUrl: "", demoUrl: "", hackathonName: "" });
      loadProjects();
    } catch (err: any) {
      setError(err.message);
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-8">
      <div className="rounded-[20px] p-6 sm:p-8 bg-[#111615] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded bg-[#D8B77A]/15 text-[#D8B77A] text-[11px] font-mono font-semibold uppercase">
            <Code className="w-3.5 h-3.5" />
            <span>STUDENT INNOVATION SHOWCASE</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold text-[#F5F1E8]">Student Built Projects &amp; Demos</h1>
          <p className="text-xs sm:text-sm text-[#A9AAA5] max-w-2xl">
            Real student software engineering projects, hackathon MVPs, and open-source tools published across the NIMBLUX builder ecosystem.
          </p>
        </div>

        <button
          type="button"
          onClick={() => setShowForm(!showForm)}
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs font-semibold flex-shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showForm ? "Close Form" : "Publish Project"}</span>
        </button>
      </div>

      {showForm && (
        <form onSubmit={handleSubmit} className="p-6 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-4">
          <h2 className="text-base font-semibold text-[#F5F1E8]">Publish to Student Showcase</h2>
          {error && <div className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <input type="text" required placeholder="Project Title *" value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
            <input type="text" required placeholder="Short Tagline *" value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} className="px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
            <input type="text" required placeholder="Tech Stack (e.g., Next.js, Python, Postgres) *" value={form.techStack} onChange={(e) => setForm({ ...form, techStack: e.target.value })} className="px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
            <input type="text" placeholder="Hackathon / Program (optional)" value={form.hackathonName} onChange={(e) => setForm({ ...form, hackathonName: e.target.value })} className="px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
            <input type="url" placeholder="GitHub Repo URL" value={form.repoUrl} onChange={(e) => setForm({ ...form, repoUrl: e.target.value })} className="px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
            <input type="url" placeholder="Live Demo URL" value={form.demoUrl} onChange={(e) => setForm({ ...form, demoUrl: e.target.value })} className="px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
          </div>
          <textarea rows={3} required placeholder="Architecture, problem solved, and real testing highlights *" value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} className="w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8]" />
          <button type="submit" disabled={submitting} className="px-5 py-2.5 rounded-xl bg-[#D8B77A] text-[#090B0B] text-xs font-semibold disabled:opacity-50">
            {submitting ? "Publishing..." : "Publish Project"}
          </button>
        </form>
      )}

      {loading ? (
        <div className="py-12 flex justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-[#D8B77A] border-t-transparent animate-spin" />
        </div>
      ) : projects.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#111615] border border-white/[0.08] text-xs text-[#A9AAA5]">
          No student showcase projects published yet. Click &ldquo;Publish Project&rdquo; above to share the first build!
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {projects.map((p) => (
            <div key={p.id} className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] flex flex-col justify-between space-y-4">
              <div className="space-y-2">
                {p.hackathonName && (
                  <span className="inline-block px-2 py-0.5 rounded bg-[#D8B77A]/15 text-[#D8B77A] text-[10px] font-mono">
                    {p.hackathonName}
                  </span>
                )}
                <h3 className="text-base font-semibold text-[#F5F1E8]">{p.title}</h3>
                <p className="text-xs text-[#D8B77A]">{p.tagline}</p>
                <p className="text-xs text-[#A9AAA5] line-clamp-3">{p.description}</p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {String(p.techStack || "").split(",").slice(0, 4).map((t: string) => (
                    <span key={t} className="px-2 py-0.5 rounded bg-white/[0.05] text-[10.5px] font-mono text-[#A9AAA5]">{t.trim()}</span>
                  ))}
                </div>
              </div>

              <div className="pt-3 border-t border-white/[0.06] flex items-center justify-between text-xs">
                <span className="text-[#7E807B] truncate">{p.user?.name} • {p.user?.college || "Student"}</span>
                <div className="flex items-center space-x-2">
                  {p.repoUrl && isSafeUrl(p.repoUrl) && (
                    <a href={p.repoUrl} target="_blank" rel="noopener noreferrer" className="text-[#A9AAA5] hover:text-[#F5F1E8]" title="Source Code">
                      <Github className="w-4 h-4" />
                    </a>
                  )}
                  {p.demoUrl && isSafeUrl(p.demoUrl) && (
                    <a href={p.demoUrl} target="_blank" rel="noopener noreferrer" className="text-[#D8B77A] hover:underline inline-flex items-center space-x-1">
                      <span>Demo</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
