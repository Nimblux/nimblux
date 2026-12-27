"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useClientSession } from "@/components/common/SessionAndBookmarkProvider";
import {
  Search,
  PlusCircle,
  Trophy,
  Inbox,
  SlidersHorizontal,
} from "lucide-react";
import HackathonCard from "@/components/cards/HackathonCard";
import ListingView from "@/components/cards/ListingView";
import OpportunityCard from "@/components/cards/OpportunityCard";
import {
  filterHackathonCatalog,
  isHackathonRegistrationOpen,
  type ExternalHackathonListing,
  type NativeHackathonListing,
} from "@/lib/hackathon-catalog";

interface HackathonsClientProps {
  initialHackathons: NativeHackathonListing[];
  externalHackathons: ExternalHackathonListing[];
  referenceTime: number;
}

export default function HackathonsClient({ initialHackathons, externalHackathons, referenceTime }: HackathonsClientProps) {
  const { user, sessionLoaded } = useClientSession();
  const [registeredIds, setRegisteredIds] = useState<Set<string>>(new Set());
  const [searchQuery, setSearchQuery] = useState("");
  const [modeFilter, setModeFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [prizeFilter, setPrizeFilter] = useState("all");
  const [sortFilter, setSortFilter] = useState("openFirst");

  useEffect(() => {
    if (!sessionLoaded || !user) {
      setRegisteredIds(new Set());
      return;
    }
    let cancelled = false;
    fetch("/api/hackathons", { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!cancelled && data && Array.isArray(data.hackathons)) {
          const ids = new Set<string>(
            data.hackathons
              .filter((h: any) => Boolean(h.isUserRegistered))
              .map((h: any) => String(h.id))
          );
          setRegisteredIds(ids);
        }
      })
      .catch(() => {});
    return () => {
      cancelled = true;
    };
  }, [sessionLoaded, user]);

  const filtered = useMemo(() => filterHackathonCatalog(initialHackathons, externalHackathons, {
    query: searchQuery,
    mode: modeFilter,
    onlyOpen: statusFilter === "open",
    onlyPrize: prizeFilter === "prize",
    sort: sortFilter,
  }, referenceTime), [initialHackathons, externalHackathons, searchQuery, modeFilter, statusFilter, prizeFilter, sortFilter, referenceTime]);

  const openEntries = filtered.filter((e) => isHackathonRegistrationOpen(e, referenceTime));
  const pastEntries = filtered.filter((e) => !isHackathonRegistrationOpen(e, referenceTime));
  const hasFilters = Boolean(searchQuery || modeFilter !== "all" || statusFilter !== "all" || prizeFilter !== "all" || sortFilter !== "openFirst");
  const clearFilters = () => {
    setSearchQuery("");
    setModeFilter("all");
    setPrizeFilter("all");
    setStatusFilter("all");
    setSortFilter("openFirst");
  };
  const renderEntry = (entry: (typeof filtered)[number]) => entry.source === "native" ? (
    <HackathonCard
      key={`native:${entry.data.id}`}
      hackathon={{
        ...entry.data,
        isUserRegistered: entry.data.isUserRegistered || registeredIds.has(entry.data.id),
      }}
    />
  ) : (
    <OpportunityCard key={`external:${entry.data.id}`} opportunity={entry.data} />
  );

  return (
    <div className="hack-catalog listing-results min-h-screen py-6 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-4">
      <section data-category="hackathons" className="hack-intro nmx-hackathon-hero nmx-listing-hero">
        <img src="/discover/hackathon.svg" width={84} height={84} alt="" />
        <div>
          <Link href="/opportunities" className="nmx-hero-link">← All opportunities</Link>
          <h1>Hackathons for students in India</h1>
          <p>Compare prizes, deadlines and eligibility for online and in-person events.</p>
        </div>
        <Link href="/organize-hackathon" className="hack-host">
          <PlusCircle size={17} aria-hidden="true" /> Organize a hackathon
        </Link>
      </section>

      {/* 2. SEARCH & FILTER CONTROLS BAR */}
      <section className="nmx-hackathon-controls p-3 sm:p-4 rounded-2xl bg-charcoal-card border border-charcoal-cardBorder space-y-3">
        <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-2">
          {/* Search Input */}
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-ivory-500 absolute left-3.5 top-3" />
            <input
              type="search"
              aria-label="Search hackathons"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Title, host, tech or city"
              className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-charcoal-900 border border-charcoal-cardBorder text-base sm:text-sm text-ivory-100 placeholder-ivory-500 focus:outline-none focus:border-bronze-500/50 transition-colors"
            />
          </div>

          {/* Sort Selector */}
          <div className="flex items-center space-x-3">
            <span className="text-sm text-ivory-500 hidden sm:inline-block">Sort:</span>
            <select
              aria-label="Sort hackathons"
              value={sortFilter}
              onChange={(e) => setSortFilter(e.target.value)}
              className="px-3.5 py-2.5 rounded-xl bg-charcoal-900 border border-charcoal-cardBorder text-sm text-ivory-200 focus:outline-none focus:border-bronze-500/50 cursor-pointer"
            >
              <option value="openFirst">Open first</option>
              <option value="latest">Latest First</option>
              <option value="deadline">Deadline first</option>
              <option value="startDate">Event Start Date</option>
              <option value="featured">Featured First</option>
              <option value="popular">Most Popular</option>
            </select>
          </div>
        </div>

        {/* Filter Pills */}
        <div className="hack-pills flex flex-wrap items-center gap-2 text-xs">
          <div className="hidden md:flex items-center space-x-1 text-ivory-500 text-sm mr-2">
            <SlidersHorizontal className="w-3.5 h-3.5" />
            <span>Filters:</span>
          </div>

          {/* Mode Pills */}
          {[
            { label: "All modes", value: "all" },
            { label: "Online", value: "online" },
            { label: "On-site", value: "offline" },
            { label: "Hybrid", value: "hybrid" },
          ].map((mode) => (
            <button
              key={mode.value}
              aria-pressed={modeFilter === mode.value}
              onClick={() => setModeFilter(mode.value)}
              className={`px-3 py-2 rounded-lg transition-colors ${
                modeFilter === mode.value
                  ? "bg-bronze-500 text-charcoal-950 font-bold "
                  : "bg-charcoal-900 text-ivory-400 hover:text-ivory-200 border border-charcoal-cardBorder"
              }`}
            >
              {mode.label}
            </button>
          ))}

          {/* Prize Pool Toggle Pill */}
          <button
            aria-pressed={prizeFilter === "prize"}
            onClick={() => setPrizeFilter(prizeFilter === "prize" ? "all" : "prize")}
            className={`px-3 py-2 rounded-lg transition-colors flex items-center space-x-1 ${
              prizeFilter === "prize"
                ? "bg-amber-500 text-charcoal-950 font-bold "
                : "bg-charcoal-900 text-ivory-400 hover:text-amber-300 border border-charcoal-cardBorder"
            }`}
          >
            <Trophy className="w-3 h-3" />
            <span>With prizes</span>
          </button>

          {/* Status Filter */}
          <button
            aria-pressed={statusFilter === "open"}
            onClick={() => setStatusFilter(statusFilter === "open" ? "all" : "open")}
            className={`px-3 py-2 rounded-lg transition-colors ${
              statusFilter === "open"
                ? "bg-forest-500 text-charcoal-950 font-bold "
                : "bg-charcoal-900 text-ivory-400 hover:text-forest-300 border border-charcoal-cardBorder"
            }`}
          >
            Open only
          </button>
          {hasFilters && <button type="button" className="hack-reset" onClick={clearFilters}>Clear filters</button>}
        </div>
      </section>

      {/* 3. RESULTS SUMMARY */}
      <div className="listing-summary flex items-center justify-between pb-2 border-b border-charcoal-cardBorder text-sm text-ivory-500">
        <div role="status" className="hack-count">
          <span>{openEntries.length} open</span>
          {pastEntries.length > 0 && <span>{pastEntries.length} inactive</span>}
        </div>
        {filtered.length > 0 && <ListingView />}
      </div>

      {/* 4. HACKATHONS GRID */}
      {filtered.length === 0 ? (
        <div className="text-center py-20 rounded-3xl bg-charcoal-card border border-charcoal-cardBorder p-8 space-y-4 shadow-card">
          <div className="w-14 h-14 rounded-2xl bg-charcoal-900 border border-charcoal-cardBorder flex items-center justify-center mx-auto text-ivory-500">
            <Inbox className="w-6 h-6" />
          </div>
          <h3 className="text-base font-bold text-ivory-100">
            No hackathons match your active filters
          </h3>
          <p className="text-xs text-ivory-500 max-w-md mx-auto leading-relaxed">
            Try adjusting your search terms or filters to discover other competitions, or organize your own community hackathon.
          </p>
          <div className="pt-2">
            <Link
              href="/organize-hackathon"
              className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-xl font-bold text-xs text-charcoal-950 bg-bronze-500 hover:bg-bronze-400 transition-all "
            >
              <PlusCircle className="w-3.5 h-3.5" />
              <span>Organize a Hackathon</span>
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-10">
          {openEntries.length > 0 && (
            <section aria-label="Open and upcoming hackathons">
              <h2 className="text-xl font-bold text-ivory-100 mb-4">Open for registration</h2>
              <div className="listing-grid grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {openEntries.map(renderEntry)}
              </div>
            </section>
          )}
          {pastEntries.length > 0 && (
            <section aria-label="Registration unavailable">
              <h2 className="text-lg font-bold text-ivory-400 mb-5">Registration unavailable</h2>
              <div className="listing-grid grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-5">
                {pastEntries.map(renderEntry)}
              </div>
            </section>
          )}
        </div>
      )}
    </div>
  );
}
