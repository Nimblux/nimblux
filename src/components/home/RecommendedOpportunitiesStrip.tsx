"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Sparkles, ChevronRight } from "lucide-react";
import OpportunityCard, { OpportunityCardData } from "@/components/cards/OpportunityCard";
import { useClientSession } from "@/components/common/SessionAndBookmarkProvider";

export default function RecommendedOpportunitiesStrip() {
  const { user, sessionLoaded } = useClientSession();
  const [personalized, setPersonalized] = useState(false);
  const [items, setItems] = useState<OpportunityCardData[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    if (!sessionLoaded) return;
    if (!user) {
      setPersonalized(false);
      setItems([]);
      setLoaded(true);
      return;
    }
    fetch("/api/opportunities/recommended?limit=4", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (data && data.personalized && Array.isArray(data.opportunities) && data.opportunities.length > 0) {
          setPersonalized(true);
          setItems(data.opportunities);
        }
      })
      .catch(() => {})
      .finally(() => setLoaded(true));
  }, [sessionLoaded, user]);

  if (!loaded || !personalized || items.length === 0) {
    return null;
  }

  return (
    <section className="py-16 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto relative z-10 border-t border-white/[0.06]">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between mb-8 gap-4">
        <div>
          <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono uppercase tracking-wider text-[#D8B77A] mb-1">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Opportunity Radar</span>
          </div>
          <h2 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8] tracking-tight">
            Recommended for your profile
          </h2>
          <p className="mt-1 text-sm text-[#A9AAA5]">
            Matched to your skills, interests, and preferred work modes.
          </p>
        </div>
        <Link
          href="/dashboard"
          className="inline-flex items-center space-x-1.5 text-xs font-semibold text-[#D8B77A] hover:text-[#E7D5B2] transition-colors"
        >
          <span>Tune preferences</span>
          <ChevronRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
        {items.map((opp) => (
          <OpportunityCard key={opp.id} opportunity={opp} compact />
        ))}
      </div>
    </section>
  );
}
