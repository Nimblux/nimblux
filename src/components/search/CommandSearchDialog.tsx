"use client";

import React, { useEffect, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import {
  Search,
  X,
  Briefcase,
  Code,
  Calendar,
  Sparkles,
  BookOpen,
  Trophy,
  ArrowRight,
  Clock,
} from "lucide-react";

interface SearchResultPayload {
  opportunities: Array<{
    id: string;
    title: string;
    slug: string;
    organization: string;
    category: string;
    compensationType?: string;
    feeType?: string;
    deadline: string;
  }>;
  hackathons: Array<{
    id: string;
    title: string;
    slug: string;
    organizerName: string;
    regEndDate: string;
    mode: string;
  }>;
  events: Array<{
    id: string;
    title: string;
    slug: string;
    organizer: string;
    eventDate: string;
    mode: string;
  }>;
  popularCategories: Array<{ category: string; count: number }>;
}

const QUICK_DESTINATIONS = [
  { label: "Explore All Opportunities", href: "/opportunities", icon: Briefcase },
  { label: "NIMBLUX AI Career Hub", href: "/ai", icon: Sparkles },
  { label: "Learn & Career Tracks", href: "/learn", icon: BookOpen },
  { label: "Student Leaderboard", href: "/leaderboard", icon: Trophy },
];

export default function CommandSearchDialog({
  open,
  onClose,
}: {
  open: boolean;
  onClose: () => void;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [query, setQuery] = useState("");
  const [loading, setLoading] = useState(false);
  const [recent, setRecent] = useState<string[]>([]);
  const [results, setResults] = useState<SearchResultPayload>({
    opportunities: [],
    hackathons: [],
    events: [],
    popularCategories: [],
  });

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 40);
      try {
        const stored = JSON.parse(localStorage.getItem("nimblux_recent_searches") || "[]");
        if (Array.isArray(stored)) setRecent(stored.slice(0, 5));
      } catch {}
    }
  }, [open]);

  useEffect(() => {
    if (!open) return;
    const handle = setTimeout(() => {
      setLoading(true);
      fetch(`/api/search?q=${encodeURIComponent(query.trim())}`)
        .then((r) => (r.ok ? r.json() : null))
        .then((d) => {
          if (d) setResults(d);
        })
        .catch(() => {})
        .finally(() => setLoading(false));
    }, 180);
    return () => clearTimeout(handle);
  }, [query, open]);

  if (!open) return null;

  const navigateTo = (href: string, searchQuery?: string) => {
    if (searchQuery && searchQuery.trim()) {
      try {
        const next = [searchQuery.trim(), ...recent.filter((r) => r !== searchQuery.trim())].slice(0, 5);
        localStorage.setItem("nimblux_recent_searches", JSON.stringify(next));
      } catch {}
    }
    onClose();
    router.push(href);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = query.trim();
    if (!cleaned) {
      navigateTo("/opportunities");
      return;
    }
    navigateTo(`/opportunities?q=${encodeURIComponent(cleaned)}`, cleaned);
  };

  return (
    <div
      className="fixed inset-0 z-[70] flex items-start justify-center pt-[6vh] px-4"
      role="dialog"
      aria-modal="true"
      aria-label="Global NIMBLUX Search"
    >
      <div className="fixed inset-0 bg-black/75 backdrop-blur-sm" onClick={onClose} />

      <div className="relative z-10 w-full max-w-2xl max-h-[84vh] flex flex-col rounded-[18px] bg-[#111615] border border-white/[0.12] shadow-2xl overflow-hidden">
        <form onSubmit={handleSubmit} className="flex items-center px-4 py-3.5 border-b border-white/[0.08]">
          <Search className="w-4 h-4 text-[#D8B77A] mr-3 flex-shrink-0" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Search internships, hackathons, scholarships, events, or skills..."
            className="w-full bg-transparent text-sm text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery("")}
              className="p-1 text-[#7E807B] hover:text-[#F5F1E8]"
              aria-label="Clear search"
            >
              <X className="w-4 h-4" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            className="ml-2 px-2 py-0.5 rounded bg-white/[0.06] text-[10px] font-mono text-[#A9AAA5]"
          >
            ESC
          </button>
        </form>

        <div className="flex-1 overflow-y-auto p-4 space-y-5">
          {loading && (
            <div className="text-xs font-mono text-[#A9AAA5] px-2">Searching live listings...</div>
          )}

          {!query && recent.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#7E807B] px-2">
                Recent Searches
              </div>
              <div className="flex flex-wrap gap-2 px-2">
                {recent.map((item) => (
                  <button
                    key={item}
                    type="button"
                    onClick={() => setQuery(item)}
                    className="inline-flex items-center space-x-1.5 px-2.5 py-1 rounded-lg bg-white/[0.04] hover:bg-white/[0.08] border border-white/[0.08] text-xs text-[#F5F1E8]"
                  >
                    <Clock className="w-3 h-3 text-[#D8B77A]" />
                    <span>{item}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          {!query && results.popularCategories.length > 0 && (
            <div className="space-y-2">
              <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#7E807B] px-2">
                Live Categories
              </div>
              <div className="flex flex-wrap gap-2 px-2">
                {results.popularCategories.map((c) => (
                  <button
                    key={c.category}
                    type="button"
                    onClick={() => navigateTo(`/${c.category}`)}
                    className="px-3 py-1 rounded-lg bg-[#D8B77A]/10 hover:bg-[#D8B77A]/20 border border-[#D8B77A]/25 text-xs text-[#D8B77A] font-medium"
                  >
                    {c.category} ({c.count})
                  </button>
                ))}
              </div>
            </div>
          )}

          {results.opportunities.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#7E807B] px-2">
                Opportunities
              </div>
              {results.opportunities.map((opp) => (
                <button
                  key={opp.id}
                  type="button"
                  onClick={() => navigateTo(`/opportunity/${opp.slug}`, query)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-[10px] hover:bg-white/[0.05] text-left transition-colors"
                >
                  <div className="min-w-0 pr-3">
                    <div className="text-sm font-medium text-[#F5F1E8] truncate">{opp.title}</div>
                    <div className="text-[11px] text-[#A9AAA5] font-mono truncate">
                      {opp.organization} • {opp.category}
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#7E807B] flex-shrink-0" />
                </button>
              ))}
            </div>
          )}

          {results.hackathons.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#7E807B] px-2">
                Hackathons
              </div>
              {results.hackathons.map((hk) => (
                <button
                  key={hk.id}
                  type="button"
                  onClick={() => navigateTo(`/hackathon/${hk.slug}`, query)}
                  className="w-full flex items-center justify-between px-3 py-2.5 rounded-[10px] hover:bg-white/[0.05] text-left transition-colors"
                >
                  <div className="min-w-0 pr-3 flex items-center space-x-2.5">
                    <Code className="w-4 h-4 text-[#D8B77A] flex-shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F5F1E8] truncate">{hk.title}</div>
                      <div className="text-[11px] text-[#A9AAA5] font-mono truncate">
                        {hk.organizerName} • {hk.mode}
                      </div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#7E807B] flex-shrink-0" />
                </button>
              ))}
            </div>
          )}

          {results.events.length > 0 && (
            <div className="space-y-1.5">
              <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#7E807B] px-2">
                Events
              </div>
              {results.events.map((ev) => (
                <button
                  key={ev.id}
                  type="button"
                  onClick={() => navigateTo(`/events`, query)}
                  className="w-full flex items-center justify-between px-3 py-2 rounded-[10px] hover:bg-white/[0.05] text-left transition-colors"
                >
                  <div className="min-w-0 pr-3 flex items-center space-x-2.5">
                    <Calendar className="w-4 h-4 text-[#8FA58E] flex-shrink-0" />
                    <div className="min-w-0">
                      <div className="text-sm font-medium text-[#F5F1E8] truncate">{ev.title}</div>
                      <div className="text-[11px] text-[#A9AAA5] font-mono truncate">{ev.organizer}</div>
                    </div>
                  </div>
                  <ArrowRight className="w-3.5 h-3.5 text-[#7E807B] flex-shrink-0" />
                </button>
              ))}
            </div>
          )}

          <div className="pt-2 border-t border-white/[0.06] grid grid-cols-2 gap-2">
            {QUICK_DESTINATIONS.map((dest) => {
              const Icon = dest.icon;
              return (
                <button
                  key={dest.href}
                  type="button"
                  onClick={() => navigateTo(dest.href)}
                  className="flex items-center space-x-2 px-3 py-2 rounded-[9px] bg-white/[0.02] hover:bg-white/[0.06] border border-white/[0.06] text-xs text-[#F5F1E8] text-left"
                >
                  <Icon className="w-3.5 h-3.5 text-[#D8B77A]" />
                  <span>{dest.label}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
