"use client";

import React, { Suspense, useEffect, useState } from "react";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Filter, RotateCcw, Check, BookmarkPlus } from "lucide-react";
import { CATEGORIES, WORK_MODES } from "@/lib/constants";

interface FilterSidebarProps {
  selectedCategory?: string;
  selectedMode?: string;
  selectedPaid?: string;
  selectedComp?: string;
  selectedFee?: string;
  selectedExperience?: string;
  selectedEducation?: string;
  selectedDeadline?: string;
  selectedVerified?: string;
  selectedSkill?: string;
  selectedLocation?: string;
  selectedSort?: string;
}

const ENHANCED_SORT_OPTIONS = [
  { label: "Latest First", value: "latest" },
  { label: "Relevance", value: "relevance" },
  { label: "Closing Soonest", value: "deadline" },
  { label: "Most Popular", value: "popular" },
  { label: "Featured First", value: "featured" },
];

function FilterSidebarInner({
  selectedCategory = "all",
  selectedMode = "all",
  selectedPaid = "all",
  selectedComp = "all",
  selectedFee = "all",
  selectedExperience = "ALL",
  selectedEducation = "ANY",
  selectedDeadline = "open",
  selectedVerified = "all",
  selectedSkill = "",
  selectedLocation = "",
  selectedSort = "latest",
}: FilterSidebarProps) {
  const router = useRouter();
  const pathname = usePathname() || "/opportunities";
  const searchParams = useSearchParams();
  const [skillInput, setSkillInput] = useState(selectedSkill);
  const [locationInput, setLocationInput] = useState(selectedLocation);
  const [savingSearch, setSavingSearch] = useState(false);
  const [saveMessage, setSaveMessage] = useState("");

  useEffect(() => {
    setSkillInput(selectedSkill);
  }, [selectedSkill]);

  useEffect(() => {
    setLocationInput(selectedLocation);
  }, [selectedLocation]);

  const isCategoryRoute = pathname !== "/opportunities" && pathname !== "/";
  const basePath = keyTargetBase(pathname, isCategoryRoute);

  function keyTargetBase(currentPath: string, onCategory: boolean) {
    return onCategory ? currentPath : "/opportunities";
  }

  const updateParam = (key: string, value: string) => {
    const params = new URLSearchParams(searchParams ? searchParams.toString() : "");
    params.delete("page");
    if (value === "all" || value === "ALL" || value === "ANY" || !value) {
      params.delete(key);
    } else {
      params.set(key, value);
    }
    if (key === "category") {
      if (value === "all" || !value) {
        router.push(`/opportunities?${params.toString()}`);
      } else {
        params.delete("category");
        const qs = params.toString();
        router.push(qs ? `/${value}?${qs}` : `/${value}`);
      }
      return;
    }
    const qs = params.toString();
    router.push(qs ? `${basePath}?${qs}` : basePath);
  };

  const handleReset = () => {
    setSkillInput("");
    setLocationInput("");
    router.push(isCategoryRoute ? pathname : "/opportunities");
  };

  const handleSaveCurrentSearch = async () => {
    setSavingSearch(true);
    setSaveMessage("");
    try {
      const filtersObj = Object.fromEntries(searchParams ? searchParams.entries() : []);
      const labelParts = [
        selectedCategory !== "all" ? selectedCategory : null,
        selectedMode !== "all" ? selectedMode : null,
        skillInput || null,
        locationInput || null,
      ].filter(Boolean);
      const res = await fetch("/api/users/saved-searches", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: labelParts.length > 0 ? labelParts.join(" • ") : "Custom Opportunity Search",
          query: searchParams?.get("q") || "",
          filters: filtersObj,
        }),
      });
      if (res.status === 401) {
        setSaveMessage("Sign in to save searches");
      } else if (res.ok) {
        setSaveMessage("Search saved!");
      } else {
        setSaveMessage("Could not save");
      }
    } catch {
      setSaveMessage("Error saving");
    } finally {
      setSavingSearch(false);
      setTimeout(() => setSaveMessage(""), 2500);
    }
  };

  const hasActiveFilters =
    selectedCategory !== "all" ||
    selectedMode !== "all" ||
    selectedPaid !== "all" ||
    selectedComp !== "all" ||
    selectedFee !== "all" ||
    selectedExperience !== "ALL" ||
    selectedEducation !== "ANY" ||
    selectedDeadline !== "open" ||
    selectedVerified !== "all" ||
    Boolean(selectedSkill) ||
    Boolean(selectedLocation) ||
    selectedSort !== "latest";

  return (
    <aside className="w-full lg:w-72 bg-[#111615] rounded-2xl p-5 border border-white/[0.08] space-y-5 shadow-card">
      {/* Header */}
      <div className="flex items-center justify-between pb-3 border-b border-white/[0.08]">
        <div className="flex items-center space-x-2 text-[#F5F1E8] font-bold text-xs font-mono uppercase tracking-wider">
          <Filter className="w-3.5 h-3.5 text-[#D8B77A]" />
          <span>Filters</span>
        </div>
        <div className="flex items-center space-x-2">
          <button
            type="button"
            onClick={handleSaveCurrentSearch}
            disabled={savingSearch}
            className="inline-flex items-center space-x-1 text-[11px] text-[#D8B77A] hover:text-[#E7D5B2] font-medium"
            title="Save current search"
          >
            <BookmarkPlus className="w-3.5 h-3.5" />
            <span>Save</span>
          </button>
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleReset}
              className="flex items-center space-x-1 text-[11px] text-rose-400 hover:text-rose-300 font-medium transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Reset</span>
            </button>
          )}
        </div>
      </div>

      {saveMessage && (
        <div className="text-[11px] font-mono text-[#8FA58E] bg-[#8FA58E]/10 border border-[#8FA58E]/25 rounded-lg px-2.5 py-1.5">
          {saveMessage}
        </div>
      )}

      {/* Sort By */}
      <div className="space-y-1.5">
        <label htmlFor="filter-sort" className="text-[11px] font-mono font-semibold text-[#A9AAA5] uppercase tracking-wider block">
          Sort By
        </label>
        <select
          id="filter-sort"
          value={selectedSort}
          onChange={(e) => updateParam("sort", e.target.value)}
          className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B77A] cursor-pointer"
        >
          {ENHANCED_SORT_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value} className="bg-[#090B0B] text-[#F5F1E8]">
              {opt.label}
            </option>
          ))}
        </select>
      </div>

      {/* Skill & Location Inputs */}
      <div className="space-y-2.5">
        <div className="space-y-1">
          <label htmlFor="filter-skill" className="text-[11px] font-mono font-semibold text-[#A9AAA5] uppercase tracking-wider block">
            Skill Filter
          </label>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParam("skills", skillInput.trim());
            }}
            className="flex gap-1.5"
          >
            <input
              id="filter-skill"
              type="text"
              value={skillInput}
              onChange={(e) => setSkillInput(e.target.value)}
              placeholder="e.g. React, Python, ML"
              className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B77A]"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-[#151A18] border border-white/[0.08] text-[11px] text-[#D8B77A] hover:bg-[#181F1C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
            >
              Go
            </button>
          </form>
        </div>

        <div className="space-y-1">
          <label htmlFor="filter-location" className="text-[11px] font-mono font-semibold text-[#A9AAA5] uppercase tracking-wider block">
            Location
          </label>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              updateParam("location", locationInput.trim());
            }}
            className="flex gap-1.5"
          >
            <input
              id="filter-location"
              type="text"
              value={locationInput}
              onChange={(e) => setLocationInput(e.target.value)}
              placeholder="e.g. Bengaluru, Delhi, India"
              className="flex-1 min-w-0 px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] placeholder-[#7E807B] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B77A]"
            />
            <button
              type="submit"
              className="px-2.5 py-1.5 rounded-lg bg-[#151A18] border border-white/[0.08] text-[11px] text-[#D8B77A] hover:bg-[#181F1C] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A]"
            >
              Go
            </button>
          </form>
        </div>
      </div>

      {/* Work Mode */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-mono font-semibold text-[#A9AAA5] uppercase tracking-wider block">
          Work Mode
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          {WORK_MODES.map((m) => {
            const isSelected = selectedMode.toUpperCase() === m.value;
            return (
              <button
                key={m.value}
                type="button"
                onClick={() => updateParam("mode", isSelected ? "all" : m.value)}
                className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
                  isSelected
                    ? "bg-[#D8B77A]/15 text-[#D8B77A] border-[#D8B77A]/35"
                    : "bg-[#090B0B] text-[#A9AAA5] border-white/[0.06] hover:text-[#F5F1E8]"
                }`}
              >
                {m.label}
              </button>
            );
          })}
          <button
            type="button"
            onClick={() => updateParam("mode", "all")}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              selectedMode === "all"
                ? "bg-[#D8B77A]/15 text-[#D8B77A] border-[#D8B77A]/35"
                : "bg-[#090B0B] text-[#A9AAA5] border-white/[0.06] hover:text-[#F5F1E8]"
            }`}
          >
            All Modes
          </button>
        </div>
      </div>

      {/* Compensation (Stipend / Salary) - Separate from Registration Fee */}
      <div className="space-y-1.5">
        <label htmlFor="filter-comp" className="text-[11px] font-mono font-semibold text-[#A9AAA5] uppercase tracking-wider block">
          Stipend / Salary
        </label>
        <select
          id="filter-comp"
          value={selectedComp}
          onChange={(e) => updateParam("comp", e.target.value)}
          className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B77A] cursor-pointer"
        >
          <option value="all">Any Compensation</option>
          <option value="paid">Paid Stipend / Salary</option>
          <option value="unpaid">Unpaid / Volunteer</option>
          <option value="not_disclosed">Compensation Not Disclosed</option>
        </select>
      </div>

      {/* Registration Fee - Separate from Compensation */}
      <div className="space-y-1.5">
        <label className="text-[11px] font-mono font-semibold text-[#A9AAA5] uppercase tracking-wider block">
          Registration Fee
        </label>
        <div className="grid grid-cols-2 gap-1.5">
          <button
            type="button"
            onClick={() => updateParam("fee", selectedFee === "free" ? "all" : "free")}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              selectedFee === "free"
                ? "bg-[#8FA58E]/20 text-[#8FA58E] border-[#8FA58E]/40"
                : "bg-[#090B0B] text-[#A9AAA5] border-white/[0.06] hover:text-[#F5F1E8]"
            }`}
          >
            Free Registration
          </button>
          <button
            type="button"
            onClick={() => updateParam("fee", selectedFee === "paid" ? "all" : "paid")}
            className={`px-2.5 py-1.5 rounded-lg text-xs font-medium border transition-colors ${
              selectedFee === "paid"
                ? "bg-[#D8B77A]/15 text-[#D8B77A] border-[#D8B77A]/35"
                : "bg-[#090B0B] text-[#A9AAA5] border-white/[0.06] hover:text-[#F5F1E8]"
            }`}
          >
            Paid Entry
          </button>
        </div>
      </div>

      {/* Experience & Education */}
      <div className="grid grid-cols-1 gap-2.5">
        <div className="space-y-1">
          <label htmlFor="filter-experience" className="text-[11px] font-mono font-semibold text-[#A9AAA5] uppercase tracking-wider block">
            Experience Level
          </label>
          <select
            id="filter-experience"
            value={selectedExperience}
            onChange={(e) => updateParam("experience", e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B77A]"
          >
            <option value="ALL">All Levels</option>
            <option value="ENTRY">Entry / Fresher / Beginner</option>
            <option value="INTERMEDIATE">Intermediate</option>
            <option value="SENIOR">Advanced / Senior</option>
          </select>
        </div>

        <div className="space-y-1">
          <label htmlFor="filter-education" className="text-[11px] font-mono font-semibold text-[#A9AAA5] uppercase tracking-wider block">
            Education Eligibility
          </label>
          <select
            id="filter-education"
            value={selectedEducation}
            onChange={(e) => updateParam("education", e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B77A]"
          >
            <option value="ANY">Any Student / Graduate</option>
            <option value="HIGH_SCHOOL">High School</option>
            <option value="UNDERGRADUATE">Undergraduate (B.Tech / B.Sc / BCA)</option>
            <option value="POSTGRADUATE">Postgraduate (M.Tech / MCA / MBA)</option>
            <option value="GRADUATE">Recent Graduate</option>
          </select>
        </div>
      </div>

      {/* Deadline Window & Verified Only */}
      <div className="space-y-2.5">
        <div className="space-y-1">
          <label htmlFor="filter-deadline" className="text-[11px] font-mono font-semibold text-[#A9AAA5] uppercase tracking-wider block">
            Deadline
          </label>
          <select
            id="filter-deadline"
            value={selectedDeadline}
            onChange={(e) => updateParam("deadline", e.target.value)}
            className="w-full px-3 py-2 rounded-xl bg-[#090B0B] border border-white/[0.08] text-xs text-[#F5F1E8] focus:outline-none focus-visible:ring-2 focus-visible:ring-[#D8B77A]"
          >
            <option value="open">All Open Deadlines</option>
            <option value="24h">Closing in 24 Hours</option>
            <option value="7d">Closing in 7 Days</option>
            <option value="30d">Closing in 30 Days</option>
            <option value="all">Include Closed</option>
          </select>
        </div>

        <label className="flex items-center space-x-2 text-xs text-[#F5F1E8] cursor-pointer pt-1">
          <input
            type="checkbox"
            checked={selectedVerified === "true"}
            onChange={(e) => updateParam("verified", e.target.checked ? "true" : "all")}
            className="rounded bg-[#090B0B] border-white/[0.2] text-[#8FA58E]"
          />
          <span>Verified Opportunities Only</span>
        </label>
      </div>

      {/* Categories List */}
      <div className="space-y-2 pt-2 border-t border-white/[0.08]">
        <label className="text-[11px] font-mono font-semibold text-[#A9AAA5] uppercase tracking-wider block">
          Categories
        </label>
        <div className="max-h-56 overflow-y-auto space-y-1 pr-1">
          <button
            type="button"
            onClick={() => updateParam("category", "all")}
            className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors ${
              selectedCategory === "all"
                ? "bg-[#D8B77A]/15 text-[#D8B77A] font-semibold"
                : "text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-[#090B0B]"
            }`}
          >
            <span>All Categories</span>
            {selectedCategory === "all" && <Check className="w-3 h-3 text-[#D8B77A]" />}
          </button>
          {CATEGORIES.map((cat) => {
            const isSelected = selectedCategory.toLowerCase() === cat.slug.toLowerCase();
            return (
              <button
                key={cat.slug}
                type="button"
                onClick={() => updateParam("category", isSelected ? "all" : cat.slug)}
                className={`w-full flex items-center justify-between px-3 py-1.5 rounded-lg text-xs transition-colors ${
                  isSelected
                    ? "bg-[#D8B77A]/15 text-[#D8B77A] font-semibold"
                    : "text-[#A9AAA5] hover:text-[#F5F1E8] hover:bg-[#090B0B]"
                }`}
              >
                <span className="truncate">{cat.name}</span>
                {isSelected && <Check className="w-3 h-3 text-[#D8B77A] flex-shrink-0 ml-1" />}
              </button>
            );
          })}
        </div>
      </div>
    </aside>
  );
}

export default function FilterSidebar(props: FilterSidebarProps) {
  return (
    <Suspense fallback={<div className="w-full lg:w-72 h-96 rounded-2xl bg-[#111615] animate-pulse" />}>
      <FilterSidebarInner {...props} />
    </Suspense>
  );
}
