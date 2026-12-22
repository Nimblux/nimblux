"use client";

import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
  Briefcase,
  Building2,
  Calendar,
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Code2,
  GraduationCap,
  Sparkles,
  Trophy,
  type LucideIcon,
} from "lucide-react";

export type FeaturedOpportunityItem = {
  id: string;
  slug: string;
  title: string;
  organization: string;
  categoryLabel: string;
  categoryKey: string;
  banner: string | null;
  feeLabel: string;
  isFree: boolean;
  modeLabel: string;
  daysLeft: number | null;
  deadlineLabel: string;
  reward: string | null;
};

type PosterTheme = {
  icon: LucideIcon;
  gradient: string;
  pattern: string;
  accent: string;
  ring: string;
};

// Richer generated posters per category — NIMBLUX dark/gold/sage palette,
// each category gets its own gradient + pattern so cards look designed
// even when a listing has no banner image.
const POSTER_THEMES: Record<string, PosterTheme> = {
  hackathons: {
    icon: Code2,
    gradient: "linear-gradient(160deg,#2A2113 0%,#17130C 55%,#111615 100%)",
    pattern:
      "repeating-linear-gradient(135deg, rgba(216,183,122,0.10) 0 2px, transparent 2px 18px)",
    accent: "text-[#D8B77A]",
    ring: "border-[#D8B77A]/35 bg-[#D8B77A]/10 text-[#E7D5B2]",
  },
  internships: {
    icon: Briefcase,
    gradient: "linear-gradient(160deg,#241A10 0%,#16110B 55%,#111615 100%)",
    pattern:
      "radial-gradient(rgba(216,183,122,0.16) 1.5px, transparent 1.6px)",
    accent: "text-[#D8B77A]",
    ring: "border-[#D8B77A]/35 bg-[#D8B77A]/10 text-[#E7D5B2]",
  },
  scholarships: {
    icon: GraduationCap,
    gradient: "linear-gradient(160deg,#16211A 0%,#101713 55%,#111615 100%)",
    pattern:
      "repeating-radial-gradient(circle at 85% 15%, rgba(143,165,142,0.18) 0 2px, transparent 2px 26px)",
    accent: "text-[#A9C4A8]",
    ring: "border-[#8FA58E]/40 bg-[#8FA58E]/10 text-[#D7E8D6]",
  },
  jobs: {
    icon: Building2,
    gradient: "linear-gradient(160deg,#1B1E1A 0%,#12140F 55%,#111615 100%)",
    pattern:
      "linear-gradient(rgba(245,241,232,0.05) 1px, transparent 1px), linear-gradient(90deg, rgba(245,241,232,0.05) 1px, transparent 1px)",
    accent: "text-[#C9CFC4]",
    ring: "border-white/20 bg-white/[0.06] text-[#F5F1E8]",
  },
  events: {
    icon: CalendarDays,
    gradient: "linear-gradient(160deg,#201A12 0%,#14110B 55%,#111615 100%)",
    pattern:
      "radial-gradient(rgba(231,213,178,0.14) 1.5px, transparent 1.6px)",
    accent: "text-[#E7D5B2]",
    ring: "border-[#D8B77A]/35 bg-[#D8B77A]/10 text-[#E7D5B2]",
  },
  competitions: {
    icon: Trophy,
    gradient: "linear-gradient(160deg,#2A2113 0%,#191309 55%,#111615 100%)",
    pattern:
      "repeating-linear-gradient(45deg, rgba(216,183,122,0.08) 0 10px, transparent 10px 28px)",
    accent: "text-[#D8B77A]",
    ring: "border-[#D8B77A]/35 bg-[#D8B77A]/10 text-[#E7D5B2]",
  },
};

const DEFAULT_THEME: PosterTheme = {
  icon: Sparkles,
  gradient: "linear-gradient(160deg,#1D1A14 0%,#14120E 55%,#111615 100%)",
  pattern:
    "radial-gradient(rgba(216,183,122,0.12) 1.5px, transparent 1.6px)",
  accent: "text-[#D8B77A]",
  ring: "border-[#D8B77A]/35 bg-[#D8B77A]/10 text-[#E7D5B2]",
};

function themeFor(categoryKey: string): PosterTheme {
  const key = categoryKey.toLowerCase();
  if (key.includes("hackathon")) return POSTER_THEMES.hackathons;
  if (key.includes("internship")) return POSTER_THEMES.internships;
  if (key.includes("scholarship")) return POSTER_THEMES.scholarships;
  if (key.includes("job")) return POSTER_THEMES.jobs;
  if (key.includes("competition") || key.includes("quiz") || key.includes("challenge"))
    return POSTER_THEMES.competitions;
  if (
    key.includes("event") ||
    key.includes("workshop") ||
    key.includes("webinar") ||
    key.includes("conference")
  )
    return POSTER_THEMES.events;
  return DEFAULT_THEME;
}

const AUTO_SLIDE_MS = 4000;

export default function FeaturedOpportunitiesCarousel({
  items,
}: {
  items: FeaturedOpportunityItem[];
}) {
  const trackRef = useRef<HTMLDivElement>(null);
  const [active, setActive] = useState(0);
  const [paused, setPaused] = useState(false);
  const resumeTimer = useRef<ReturnType<typeof setTimeout> | null>(null);

  const scrollToIndex = useCallback((index: number) => {
    const track = trackRef.current;
    if (!track) return;
    const card = track.children[index] as HTMLElement | undefined;
    if (!card) return;
    track.scrollTo({ left: card.offsetLeft - track.offsetLeft, behavior: "smooth" });
    setActive(index);
  }, []);

  const step = useCallback(
    (dir: 1 | -1) => {
      if (items.length === 0) return;
      scrollToIndex((active + dir + items.length) % items.length);
    },
    [active, items.length, scrollToIndex]
  );

  // Auto-slide every 4s; pause on hover / touch / focus, respect reduced motion.
  useEffect(() => {
    if (paused || items.length <= 1) return;
    if (typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches)
      return;
    const id = setInterval(() => step(1), AUTO_SLIDE_MS);
    return () => clearInterval(id);
  }, [paused, step, items.length]);

  const pauseBriefly = useCallback(() => {
    setPaused(true);
    if (resumeTimer.current) clearTimeout(resumeTimer.current);
    resumeTimer.current = setTimeout(() => setPaused(false), 6000);
  }, []);

  const onScroll = useCallback(() => {
    const track = trackRef.current;
    if (!track) return;
    let nearest = 0;
    let best = Infinity;
    Array.from(track.children).forEach((child, i) => {
      const el = child as HTMLElement;
      const dist = Math.abs(el.offsetLeft - track.offsetLeft - track.scrollLeft);
      if (dist < best) {
        best = dist;
        nearest = i;
      }
    });
    setActive(nearest);
  }, []);

  if (items.length === 0) return null;

  return (
    <div
      className="relative"
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      onTouchStart={pauseBriefly}
      onFocus={() => setPaused(true)}
      onBlur={() => setPaused(false)}
    >
      <div
        ref={trackRef}
        onScroll={onScroll}
        aria-label="Featured opportunities carousel"
        className="flex gap-5 overflow-x-auto snap-x snap-mandatory pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {items.map((opp) => {
          const theme = themeFor(opp.categoryKey);
          const Icon = theme.icon;
          const monogram = (opp.organization || opp.title || "N").trim().charAt(0).toUpperCase();
          return (
            <Link
              key={opp.id}
              href={`/opportunity/${opp.slug}`}
              className="group w-[78vw] max-w-[340px] shrink-0 snap-start overflow-hidden rounded-[18px] border border-white/[0.08] bg-[#111615] transition-colors hover:border-[#D8B77A]/45 focus-visible:outline focus-visible:outline-2 focus-visible:outline-[#D8B77A] sm:w-[46vw] md:w-[calc((100%-2.5rem)/3)] md:max-w-none"
            >
              {/* Portrait poster area */}
              <div
                className="relative aspect-[4/5] overflow-hidden"
                style={{ background: theme.gradient }}
              >
                {opp.banner ? (
                  <>
                    <img
                      src={opp.banner}
                      alt={opp.title}
                      loading="lazy"
                      className="absolute inset-0 h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                    <div className="absolute inset-x-0 bottom-0 h-24 bg-gradient-to-t from-[#090B0B]/85 to-transparent" />
                  </>
                ) : (
                  <>
                    <div
                      aria-hidden="true"
                      className="absolute inset-0"
                      style={{ backgroundImage: theme.pattern, backgroundSize: "22px 22px" }}
                    />
                    <Icon
                      aria-hidden="true"
                      className={`absolute -right-6 -bottom-6 h-44 w-44 opacity-[0.10] ${theme.accent}`}
                      strokeWidth={1}
                    />
                    <div
                      aria-hidden="true"
                      className="absolute -left-16 top-1/3 h-48 w-48 rounded-full bg-[#D8B77A]/10 blur-3xl"
                    />
                    <div className="absolute inset-0 flex flex-col justify-between p-5 pt-14">
                      <div className="flex items-center gap-3">
                        <span
                          className={`inline-flex h-11 w-11 items-center justify-center rounded-full border ${theme.ring}`}
                        >
                          <Icon className="h-5 w-5" aria-hidden="true" />
                        </span>
                        <span
                          className={`text-[11px] font-mono uppercase tracking-wider ${theme.accent}`}
                        >
                          {opp.categoryLabel}
                        </span>
                      </div>
                      <div>
                        <div className="text-[26px] font-bold leading-[1.12] tracking-tight text-[#F5F1E8] line-clamp-4">
                          {opp.title}
                        </div>
                        <div className="mt-3 flex items-center gap-2 text-sm text-[#A9AAA5]">
                          <span className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/[0.06] text-[11px] font-bold text-[#F5F1E8]">
                            {monogram}
                          </span>
                          <span className="truncate">{opp.organization}</span>
                        </div>
                      </div>
                    </div>
                  </>
                )}
                <div className="absolute inset-x-0 top-0 flex flex-wrap items-center gap-2 p-3">
                  <span
                    className={`inline-flex items-center rounded-full border px-2.5 py-1 text-[11px] font-semibold backdrop-blur ${
                      opp.isFree
                        ? "bg-[#8FA58E]/20 border-[#8FA58E]/40 text-[#D7E8D6]"
                        : "bg-[#090B0B]/70 border-[#D8B77A]/40 text-[#E7D5B2]"
                    }`}
                  >
                    {opp.feeLabel}
                  </span>
                  <span className="inline-flex items-center rounded-full border border-white/[0.16] bg-[#090B0B]/70 px-2.5 py-1 text-[11px] font-semibold text-[#F5F1E8] backdrop-blur">
                    {opp.modeLabel}
                  </span>
                  {opp.daysLeft !== null && opp.daysLeft >= 0 && opp.daysLeft <= 7 && (
                    <span className="inline-flex items-center rounded-full border border-rose-400/40 bg-rose-500/20 px-2.5 py-1 text-[11px] font-semibold text-rose-200 backdrop-blur">
                      {opp.daysLeft === 0
                        ? "Closes today"
                        : opp.daysLeft === 1
                          ? "1 day left"
                          : `${opp.daysLeft} days left`}
                    </span>
                  )}
                </div>
              </div>

              <div className="space-y-2 p-4">
                <h3 className="text-[17px] font-bold leading-snug text-[#F5F1E8] line-clamp-2 group-hover:text-[#D8B77A] transition-colors">
                  {opp.title}
                </h3>
                <div className="text-[13px] text-[#A9AAA5] truncate">{opp.organization}</div>
                <div className="flex flex-wrap items-center gap-x-3 gap-y-1 pt-1 text-[12px] text-[#A9AAA5]">
                  <span className="inline-flex items-center gap-1">
                    <Calendar className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                    {opp.deadlineLabel}
                  </span>
                  {opp.reward && (
                    <span className="inline-flex items-center gap-1 text-[#F5F1E8]">
                      <Trophy className="w-3.5 h-3.5 text-[#D8B77A]" aria-hidden="true" />
                      {opp.reward}
                    </span>
                  )}
                </div>
              </div>
            </Link>
          );
        })}
      </div>

      {items.length > 1 && (
        <div className="mt-4 flex items-center justify-between">
          <div className="flex items-center gap-1.5" role="tablist" aria-label="Featured slides">
            {items.map((opp, i) => (
              <button
                key={opp.id}
                type="button"
                role="tab"
                aria-selected={i === active}
                aria-label={`Go to featured opportunity ${i + 1}`}
                onClick={() => {
                  pauseBriefly();
                  scrollToIndex(i);
                }}
                className={`h-2 rounded-full transition-all ${
                  i === active ? "w-6 bg-[#D8B77A]" : "w-2 bg-white/20 hover:bg-white/40"
                }`}
              />
            ))}
          </div>
          <div className="flex items-center gap-2">
            <button
              type="button"
              aria-label="Previous featured opportunity"
              onClick={() => {
                pauseBriefly();
                step(-1);
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] bg-[#111615] text-[#F5F1E8] transition-colors hover:border-[#D8B77A]/50 hover:text-[#D8B77A]"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              aria-label="Next featured opportunity"
              onClick={() => {
                pauseBriefly();
                step(1);
              }}
              className="inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/[0.12] bg-[#111615] text-[#F5F1E8] transition-colors hover:border-[#D8B77A]/50 hover:text-[#D8B77A]"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
