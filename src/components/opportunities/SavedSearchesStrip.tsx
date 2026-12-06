"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Bookmark } from "lucide-react";
import { useClientSession } from "@/components/common/SessionAndBookmarkProvider";

interface SavedSearchItem {
  id: string;
  name: string;
  filters: string;
}

export default function SavedSearchesStrip() {
  const { user, sessionLoaded } = useClientSession();
  const [savedSearches, setSavedSearches] = useState<SavedSearchItem[]>([]);

  useEffect(() => {
    if (!sessionLoaded || !user) {
      setSavedSearches([]);
      return;
    }
    let cancelled = false;
    fetch("/api/users/saved-searches", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.savedSearches)) {
          setSavedSearches(data.savedSearches.slice(0, 5));
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [sessionLoaded, user]);

  if (!user || savedSearches.length === 0) return null;

  return (
    <div className="mb-6 flex items-center flex-wrap gap-2 text-xs">
      <span className="inline-flex items-center space-x-1 text-[#7E807B] font-mono">
        <Bookmark className="w-3 h-3 text-[#D8B77A]" />
        <span>Saved Searches:</span>
      </span>
      {savedSearches.map((ss) => {
        let qs = "";
        try {
          const parsed = JSON.parse(ss.filters);
          qs = new URLSearchParams(parsed).toString();
        } catch {}
        return (
          <Link
            key={ss.id}
            href={`/opportunities${qs ? `?${qs}` : ""}`}
            className="px-2.5 py-1 rounded-lg bg-[#111615] border border-white/[0.08] text-[#A9AAA5] hover:text-[#D8B77A] hover:border-[#D8B77A]/40 transition-colors"
          >
            {ss.name}
          </Link>
        );
      })}
    </div>
  );
}
