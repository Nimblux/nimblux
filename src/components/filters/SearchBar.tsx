"use client";

import React, { Suspense, useEffect, useRef, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Search, Compass, MapPin, ArrowRight, Clock, Sparkles, X } from "lucide-react";
import { CATEGORIES } from "@/lib/constants";
import { trackEvent } from "@/lib/analytics";
import {
  buildSearchNavigationUrl,
  normalizeCategoryParam,
  normalizeModeParam,
  readCommittedSearchBarState,
} from "@/lib/opportunity-filters";

interface SearchBarProps {
  initialQuery?: string;
  initialCategory?: string;
  initialMode?: string;
  largeHero?: boolean;
}

const SUGGESTED_TERMS = [
  "React Internship",
  "AI ML",
  "Remote Internship",
  "Online Hackathon",
  "Scholarship",
  "Python",
  "Campus Ambassador",
];

const RECENT_STORAGE_KEY = "nimblux_recent_searches";

function SearchBarInner({
  initialQuery = "",
  initialCategory = "all",
  initialMode = "all",
  largeHero = false,
}: SearchBarProps) {
  const router = useRouter();
  const pathname = usePathname() || "/";
  const searchParams = useSearchParams();

  const committed = readCommittedSearchBarState({
    pathname,
    searchParams,
    initialQuery,
    initialCategory,
    initialMode,
  });

  const [query, setQuery] = useState(committed.query);
  const [category, setCategory] = useState(committed.category);
  const [mode, setMode] = useState(committed.mode);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [recentSearches, setRecentSearches] = useState<string[]>([]);
  const containerRef = useRef<HTMLDivElement>(null);
  const suggestionsRef = useRef<HTMLDivElement>(null);

  // Sync draft controls whenever committed URL parameters or route change
  // (shortcut links, sidebar updates, Reset, Back/Forward browser history).
  useEffect(() => {
    setQuery(committed.query);
  }, [committed.query]);

  useEffect(() => {
    setCategory(committed.category);
  }, [committed.category]);

  useEffect(() => {
    setMode(committed.mode);
  }, [committed.mode]);

  useEffect(() => {
    try {
      const raw = localStorage.getItem(RECENT_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setRecentSearches(parsed.filter((term) => typeof term === "string" && term.trim()).slice(0, 5));
        }
      }
    } catch {}
  }, []);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setShowSuggestions(false);
      }
    };
    document.addEventListener("mousedown", handleOutside);
    return () => document.removeEventListener("mousedown", handleOutside);
  }, []);

  const saveRecentSearch = (term: string) => {
    if (!term.trim()) return;
    try {
      const updated = [term.trim(), ...recentSearches.filter((t) => t.toLowerCase() !== term.trim().toLowerCase())].slice(0, 5);
      setRecentSearches(updated);
      localStorage.setItem(RECENT_STORAGE_KEY, JSON.stringify(updated));
    } catch {}
  };

  const executeSearch = (override?: { query?: string; category?: string; mode?: string }) => {
    const finalQuery = (override?.query !== undefined ? override.query : query).trim();
    const finalCategory = override?.category !== undefined ? override.category : category;
    const finalMode = override?.mode !== undefined ? override.mode : mode;

    if (finalQuery) saveRecentSearch(finalQuery);

    trackEvent("search", { query: finalQuery, category: finalCategory, mode: finalMode });

    const nextUrl = buildSearchNavigationUrl({
      pathname,
      searchParams: pathname === "/" ? null : searchParams,
      query: finalQuery,
      category: finalCategory,
      mode: finalMode,
    });

    setShowSuggestions(false);
    router.push(nextUrl);
  };

  const handleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    executeSearch();
  };

  const filteredSuggestions = query.trim()
    ? SUGGESTED_TERMS.filter((s) => s.toLowerCase().includes(query.trim().toLowerCase()))
    : SUGGESTED_TERMS;

  return (
    <div ref={containerRef} className="relative w-full">
      <form
        onSubmit={handleSearch}
        className={`w-full rounded-[14px] p-2 border transition-all ${
          largeHero
            ? "bg-[#111615]/95 backdrop-blur-md border-white/[0.1] shadow-2xl"
            : "bg-[#111615] border-white/[0.08]"
        }`}
      >
        <div className="flex flex-col md:flex-row items-stretch md:items-center gap-2">
          {/* Keyword Search Input */}
          <div className="flex-1 min-w-0 flex items-center space-x-2 px-3 py-2 sm:py-2.5 nmx-search-control bg-[#090B0B]/70 rounded-[10px] border border-white/[0.06] focus-within:border-[#D8B77A] focus-within:ring-2 focus-within:ring-[#D8B77A]/80 transition-colors">
            <Search className="w-4 h-4 text-[#D8B77A] flex-shrink-0" aria-hidden="true" />
            <input
              type="text"
              value={query}
              onFocus={() => setShowSuggestions(true)}
              onBlur={(e) => {
                if (!suggestionsRef.current?.contains(e.relatedTarget as Node)) {
                  setShowSuggestions(false);
                }
              }}
              onKeyDown={(e) => {
                if (e.key === "Escape") {
                  setShowSuggestions(false);
                }
              }}
              onChange={(e) => {
                setQuery(e.target.value);
                setShowSuggestions(true);
              }}
              placeholder="Role, skill or company"
              aria-label="Search opportunities"
              className="w-full min-w-0 bg-transparent text-base sm:text-sm text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none"
            />
            {query.trim().length > 0 && (
              <button
                type="button"
                aria-label="Clear search keyword"
                onClick={() => {
                  setQuery("");
                  if (committed.query) {
                    executeSearch({ query: "" });
                  }
                }}
                className="p-1 rounded-md text-[#7E807B] hover:text-[#F5F1E8] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
              >
                <X className="w-3.5 h-3.5" aria-hidden="true" />
              </button>
            )}
          </div>

          {/* Category Select */}
          <div className="flex items-center space-x-2 px-2.5 py-2 sm:py-2.5 nmx-search-control bg-[#090B0B]/70 rounded-[10px] border border-white/[0.06] focus-within:border-[#D8B77A] focus-within:ring-2 focus-within:ring-[#D8B77A]/80 transition-colors md:w-40 flex-shrink-0">
            <Compass className="w-4 h-4 text-[#A9AAA5] flex-shrink-0" aria-hidden="true" />
            <select
              value={normalizeCategoryParam(category)}
              onChange={(e) => setCategory(normalizeCategoryParam(e.target.value))}
              aria-label="Filter by category"
              className="w-full min-w-0 bg-transparent text-base md:text-xs text-[#D6D5CD] focus:outline-none cursor-pointer"
            >
              <option value="all" className="bg-[#111615] text-[#F5F1E8]">
                All Categories
              </option>
              {CATEGORIES.map((cat) => (
                <option key={cat.slug} value={cat.slug} className="bg-[#111615] text-[#F5F1E8]">
                  {cat.name}
                </option>
              ))}
            </select>
          </div>

          {/* Mode Select */}
          <div className="flex items-center space-x-2 px-2.5 py-2 sm:py-2.5 nmx-search-control bg-[#090B0B]/70 rounded-[10px] border border-white/[0.06] focus-within:border-[#D8B77A] focus-within:ring-2 focus-within:ring-[#D8B77A]/80 transition-colors md:w-[138px] flex-shrink-0">
            <MapPin className="w-4 h-4 text-[#A9AAA5] flex-shrink-0" aria-hidden="true" />
            <select
              value={normalizeModeParam(mode)}
              onChange={(e) => setMode(normalizeModeParam(e.target.value))}
              aria-label="Filter by work mode"
              className="w-full min-w-0 bg-transparent text-base md:text-xs text-[#D6D5CD] focus:outline-none cursor-pointer whitespace-nowrap"
            >
              <option value="all" className="bg-[#111615] text-[#F5F1E8]">
                Any Mode
              </option>
              <option value="REMOTE" className="bg-[#111615] text-[#F5F1E8]">
                Remote
              </option>
              <option value="HYBRID" className="bg-[#111615] text-[#F5F1E8]">
                Hybrid
              </option>
              <option value="ONSITE" className="bg-[#111615] text-[#F5F1E8]">
                On-site
              </option>
            </select>
          </div>

          {/* Search Button */}
          <button
            type="submit"
            className="flex items-center justify-center space-x-1.5 px-4 py-2.5 sm:py-3 rounded-[10px] font-semibold text-xs sm:text-[13px] text-[#090B0B] bg-[#D8B77A] hover:bg-[#E7D5B2] shadow-sm transition-all flex-shrink-0 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#D8B77A]"
          >
            <span>Search</span>
            <ArrowRight className="w-3.5 h-3.5" aria-hidden="true" />
          </button>
        </div>
      </form>

      {/* Suggestions & Recent Searches Dropdown */}
      {showSuggestions && (recentSearches.length > 0 || filteredSuggestions.length > 0) && (
        <div
          ref={suggestionsRef}
          className="absolute left-0 right-0 top-full mt-2 rounded-[14px] bg-[#111615] border border-white/[0.1] shadow-2xl p-3.5 z-40 space-y-3"
        >
          {recentSearches.length > 0 && (
            <div>
              <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#7E807B] mb-1.5 flex items-center space-x-1.5">
                <Clock className="w-3 h-3" aria-hidden="true" />
                <span>Recent Searches</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {recentSearches.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      executeSearch({ query: term });
                    }}
                    className="max-w-full [overflow-wrap:anywhere] px-2.5 py-1 rounded-lg bg-[#090B0B] border border-white/[0.06] text-xs text-[#F5F1E8] hover:border-[#D8B77A]/40 transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}

          {filteredSuggestions.length > 0 && (
            <div>
              <div className="text-[10.5px] font-mono uppercase tracking-wider text-[#7E807B] mb-1.5 flex items-center space-x-1.5">
                <Sparkles className="w-3 h-3 text-[#D8B77A]" aria-hidden="true" />
                <span>Popular Suggestions</span>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {filteredSuggestions.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setQuery(term);
                      executeSearch({ query: term });
                    }}
                    className="px-2.5 py-1 rounded-lg bg-[#151A18] border border-white/[0.06] text-xs text-[#A9AAA5] hover:text-[#D8B77A] hover:border-[#D8B77A]/40 transition-colors"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}

export default function SearchBar(props: SearchBarProps) {
  return (
    <Suspense
      fallback={
        <div
          className={`w-full h-[58px] rounded-[14px] border border-white/[0.08] ${
            props.largeHero ? "bg-[#111615]/95" : "bg-[#111615]"
          }`}
        />
      }
    >
      <SearchBarInner {...props} />
    </Suspense>
  );
}
