"use client";

import React, { useEffect, useState } from "react";
import { Code, ExternalLink, Github, Plus } from "lucide-react";
import Link from "next/link";
import { useClientSession } from "@/components/common/SessionAndBookmarkProvider";
import { isProjectLink } from "@/lib/project-links";

type Project = {
  id: string;
  title: string;
  tagline: string;
  description: string;
  techStack: string;
  hackathonName?: string;
  repoUrl?: string;
  demoUrl?: string;
  user?: { name: string; college?: string };
};

export default function ShowcasePage() {
  const { user, sessionLoaded } = useClientSession();
  const [projects, setProjects] = useState<Project[]>([]);
  const [failed, setFailed] = useState(false);
  const [published, setPublished] = useState(false);
  const [query, setQuery] = useState("");
  const matching = projects.filter(p =>
    [p.title, p.tagline, p.techStack, p.hackathonName, p.user?.name]
      .join(" ").toLowerCase().includes(query.trim().toLowerCase())
  );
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

  async function loadProjects(signal?: AbortSignal) {
    setLoading(true);
    setFailed(false);
    try {
      const response = await fetch("/api/showcase", { signal, cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json();
      if (!Array.isArray(data.projects)) throw new Error();
      if (!signal?.aborted) setProjects(data.projects);
    } catch {
      if (!signal?.aborted) setFailed(true);
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }

  useEffect(() => {
    const controller = new AbortController();
    void loadProjects(controller.signal);
    return () => controller.abort();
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
      if (res.status === 401) throw new Error("Your session expired. Sign in again in another tab, then retry.");
      const d = await res.json();
      if (!res.ok) throw new Error(d.error || "Sign in required to publish projects.");
      setQuery("");
      setPublished(true);
      setShowForm(false);
      setForm({ title: "", tagline: "", description: "", techStack: "", repoUrl: "", demoUrl: "", hackathonName: "" });
      loadProjects();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not publish. Please retry.");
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
          <h1 className="text-2xl sm:text-4xl font-bold text-[#F5F1E8]">Student projects and demos</h1>
          <p className="text-xs sm:text-sm text-[#A9AAA5] max-w-2xl">
            See what students built, explore their code and try live demos.
          </p>
        </div>

        {sessionLoaded && !user ? (
          <Link href="/login?redirect=%2Fshowcase" className="rounded-xl bg-[#D8B77A] text-[#090B0B] px-5 py-3 font-semibold text-sm text-center">Sign in to publish</Link>
        ) : (
        <button
          disabled={!sessionLoaded || submitting}
          aria-expanded={showForm}
          type="button"
          onClick={() => { setPublished(false); setShowForm(!showForm); }}
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs font-semibold flex-shrink-0"
        >
          <Plus className="w-3.5 h-3.5" />
          <span>{showForm ? "Close Form" : "Publish Project"}</span>
        </button>)}
      </div>

      {published && <p role="status">Project published successfully.</p>}
      {showForm && user && (
        <form onSubmit={handleSubmit} className="p-6 rounded-2xl bg-[#111615] border border-white/[0.08] space-y-4">
          <h2 className="text-base font-semibold text-[#F5F1E8]">Publish to Student Showcase</h2>
          {error && <div role="alert" className="p-3 rounded-lg bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">{error}</div>}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <label className="min-w-0 block text-sm font-medium">Project Title *
              <input type="text" required  value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} maxLength={140} className="mt-1 block w-full min-w-0 px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-base text-[#F5F1E8]" />
            </label>
            <label className="min-w-0 block text-sm font-medium">Short Tagline *
              <input type="text" required  value={form.tagline} onChange={(e) => setForm({ ...form, tagline: e.target.value })} maxLength={220} className="mt-1 block w-full min-w-0 px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-base text-[#F5F1E8]" />
            </label>
            <label className="min-w-0 block text-sm font-medium">Tech Stack (e.g., Next.js, Python, Postgres) *
              <input type="text" required  value={form.techStack} onChange={(e) => setForm({ ...form, techStack: e.target.value })} maxLength={250} className="mt-1 block w-full min-w-0 px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-base text-[#F5F1E8]" />
            </label>
            <label className="min-w-0 block text-sm font-medium">Hackathon / Program (optional)
              <input type="text"  value={form.hackathonName} onChange={(e) => setForm({ ...form, hackathonName: e.target.value })} maxLength={120} className="mt-1 block w-full min-w-0 px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-base text-[#F5F1E8]" />
            </label>
            <label className="min-w-0 block text-sm font-medium">GitHub Repo URL
              <input type="url" placeholder="https://…" value={form.repoUrl} onChange={(e) => setForm({ ...form, repoUrl: e.target.value })} maxLength={2048} className="mt-1 block w-full min-w-0 px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-base text-[#F5F1E8]" />
            </label>
            <label className="min-w-0 block text-sm font-medium">Live Demo URL
              <input type="url" placeholder="https://…" value={form.demoUrl} onChange={(e) => setForm({ ...form, demoUrl: e.target.value })} maxLength={2048} className="mt-1 block w-full min-w-0 px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-base text-[#F5F1E8]" />
            </label>
          </div>
            <label className="min-w-0 block text-sm font-medium">Architecture, problem solved, and real testing highlights *
              <textarea rows={3} required  value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} maxLength={4000} className="mt-1 block w-full min-w-0 w-full px-3 py-2 rounded-lg bg-[#090B0B] border border-white/[0.08] text-base text-[#F5F1E8]" />
            </label>
          <button type="submit" disabled={submitting} className="px-5 py-2.5 rounded-xl bg-[#D8B77A] text-[#090B0B] text-xs font-semibold disabled:opacity-50">
            {submitting ? "Publishing..." : "Publish Project"}
          </button>
        </form>
      )}

      {projects.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3">
          <input type="search" aria-label="Search projects" placeholder="Search projects, builders or tools"
            className="w-full sm:max-w-md rounded-xl border border-white/10 bg-[#111615] px-4 py-3 text-base text-[#F5F1E8]"
            value={query} onChange={e => setQuery(e.target.value)} />
          <span role="status" className="text-sm">{matching.length} {matching.length === 1 ? "project" : "projects"}</span>
        </div>
      )}
      {loading ? (
        <p role="status" className="py-12 text-center">Loading projects…</p>
      ) : failed ? (
        <div role="alert">Could not load projects. <button className="p-3 underline" onClick={() => loadProjects()}>Try again</button></div>
      ) : !projects.length ? (
        <p className="p-8 text-center">No projects yet. Be the first to share a build.</p>
      ) : !matching.length ? (
        <p>No matching projects. <button className="p-3 underline" onClick={() => setQuery("")}>Clear search</button></p>
      ) : (
        <div className={matching.length === 1 ? "max-w-3xl" : "grid grid-cols-1 lg:grid-cols-2 gap-5 items-start"}>
          {matching.map(p => (
            <article key={p.id} className="min-w-0 [overflow-wrap:anywhere] p-5 sm:p-7 rounded-2xl bg-[#111615] border border-white/10 space-y-4">
              <header>
                {p.hackathonName && <p className="text-sm text-[#A9AAA5]">{p.hackathonName}</p>}
                <h2 className="text-2xl font-bold text-[#F5F1E8]">{p.title}</h2>
                <p className="mt-1 text-base text-[#A9AAA5]">{p.tagline}</p>
              </header>
              <div className="flex flex-wrap gap-2">
                {Array.from(new Set(p.techStack.split(",").map(t => t.trim()).filter(Boolean))).map(t => (
                  <span key={t} className="max-w-full rounded-lg bg-[#D8B77A]/15 px-3 py-1 text-xs font-medium">{t}</span>
                ))}
              </div>
              <div className="text-sm leading-6 whitespace-pre-line">
                {p.description.length > 210 ? (
                  <details className="group">
                    <summary className="cursor-pointer">
                      <span className="group-open:hidden">{p.description.slice(0,210)}… </span>
                      <span className="underline group-open:hidden">Read more</span>
                      <span className="hidden underline group-open:inline">Show less</span>
                    </summary>
                    <p className="mt-2">{p.description}</p>
                  </details>
                ) : <p>{p.description}</p>}
              </div>
              <p className="text-sm text-[#A9AAA5]">{[p.user?.name, p.user?.college].filter(Boolean).join(" · ")}</p>
              <div className="flex flex-wrap gap-3">
                {p.demoUrl && isProjectLink(p.demoUrl) && (
                  /^https?:\/\/(www\.)?careerlense\.xyz\/?$/i.test(p.demoUrl.trim()) ? (
                    <span className="py-3 text-sm">Demo temporarily unavailable</span>
                  ) :
                  <a href={p.demoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-3 rounded-xl bg-[#D8B77A] text-[#090B0B] font-semibold text-sm">Live demo <ExternalLink size={16}/></a>
                )}
                {p.repoUrl && isProjectLink(p.repoUrl) && (
                  <a href={p.repoUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-3 rounded-xl border border-current font-semibold text-sm"><Github size={16}/> Source code</a>
                )}
              </div>
            </article>
          ))}
        </div>
      )}
    </div>
  );
}
