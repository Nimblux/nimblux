"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Calendar as CalendarIcon, Download, ExternalLink, Clock, ArrowRight } from "lucide-react";
import { buildIcsContent } from "@/lib/ics";

interface CalendarItem {
  id: string;
  title: string;
  organization: string;
  kind: string;
  category: string;
  date: string;
  location: string;
  href: string;
  googleCalendarUrl: string;
}

export default function StudentCalendarPage() {
  const [events, setEvents] = useState<CalendarItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [filterKind, setFilterKind] = useState("ALL");

  useEffect(() => {
    fetch("/api/users/calendar")
      .then((r) => (r.ok ? r.json() : { events: [] }))
      .then((d) => setEvents(Array.isArray(d.events) ? d.events : []))
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const filtered = filterKind === "ALL" ? events : events.filter((e) => e.kind === filterKind);

  const handleExportAllIcs = () => {
    const ics = buildIcsContent(
      filtered.map((ev) => ({
        id: ev.id,
        title: ev.title,
        description: `${ev.organization} • ${ev.category}`,
        location: ev.location,
        startDate: ev.date,
        url: `https://www.nimblux.xyz${ev.href}`,
      }))
    );
    const blob = new Blob([ics], { type: "text/calendar;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "nimblux-deadlines-calendar.ics";
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
  };

  if (loading) {
    return (
      <div className="min-h-[45vh] flex items-center justify-center">
        <div className="w-8 h-8 rounded-full border-2 border-bronze-400 border-t-transparent animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/[0.08]">
        <div>
          <h2 className="text-2xl font-semibold text-[#F5F1E8]">My Deadlines &amp; Event Calendar</h2>
          <p className="text-xs text-[#A9AAA5] mt-1">
            Unified schedule from saved bookmarks, deadline reminders, submitted applications, and event/hackathon passes.
          </p>
        </div>

        <button
          type="button"
          onClick={handleExportAllIcs}
          disabled={filtered.length === 0}
          className="inline-flex items-center space-x-2 px-4 py-2 rounded-[10px] bg-[#D8B77A] hover:bg-[#E7D5B2] text-[#090B0B] text-xs font-semibold disabled:opacity-40"
        >
          <Download className="w-3.5 h-3.5" />
          <span>Download .ICS Calendar ({filtered.length})</span>
        </button>
      </div>

      <div className="flex flex-wrap gap-2">
        {[
          { key: "ALL", label: "All Schedule" },
          { key: "REMINDER", label: "Reminders" },
          { key: "BOOKMARK_DEADLINE", label: "Saved Deadlines" },
          { key: "APPLICATION", label: "Applications" },
          { key: "EVENT_REGISTRATION", label: "Events" },
          { key: "HACKATHON", label: "Hackathons" },
        ].map((tab) => (
          <button
            key={tab.key}
            type="button"
            onClick={() => setFilterKind(tab.key)}
            className={`px-3 py-1.5 rounded-lg text-xs font-mono border transition-colors ${
              filterKind === tab.key
                ? "bg-[#D8B77A]/15 text-[#D8B77A] border-[#D8B77A]/40 font-semibold"
                : "bg-[#111615] text-[#A9AAA5] border-white/[0.08] hover:text-[#F5F1E8]"
            }`}
          >
            {tab.label}
          </button>
        ))}
      </div>

      {filtered.length === 0 ? (
        <div className="p-12 text-center rounded-[18px] bg-[#111615] border border-white/[0.08] space-y-4">
          <CalendarIcon className="w-10 h-10 text-[#D8B77A] mx-auto" />
          <h3 className="text-lg font-semibold text-[#F5F1E8]">Your calendar is clear</h3>
          <p className="text-xs text-[#A9AAA5] max-w-md mx-auto">
            Bookmark opportunities, click &ldquo;Set Deadline Reminder&rdquo; on any listing, or register for hackathons/events to populate your calendar automatically.
          </p>
          <Link
            href="/opportunities"
            className="inline-flex items-center space-x-2 px-5 py-2.5 rounded-lg bg-[#D8B77A] text-[#090B0B] text-xs font-semibold"
          >
            <span>Explore Opportunities</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((ev) => {
            const dt = new Date(ev.date);
            const past = dt.getTime() < Date.now();
            return (
              <div
                key={ev.id}
                className={`p-4 sm:p-5 rounded-[14px] bg-[#111615] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  past ? "opacity-65" : ""
                }`}
              >
                <div className="flex items-start space-x-4">
                  <div className="w-14 h-14 rounded-xl bg-[#090B0B] border border-white/[0.08] flex flex-col items-center justify-center flex-shrink-0">
                    <span className="text-[10px] font-mono uppercase text-[#D8B77A]">
                      {dt.toLocaleDateString("en-IN", { month: "short" })}
                    </span>
                    <span className="text-lg font-bold text-[#F5F1E8] leading-tight">
                      {dt.getDate()}
                    </span>
                  </div>

                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-white/[0.05] text-[#D8B77A]">
                        {ev.kind.replace(/_/g, " ")}
                      </span>
                      <span className="text-[11px] font-mono text-[#7E807B]">{ev.organization}</span>
                    </div>
                    <Link
                      href={ev.href}
                      className="text-sm font-semibold text-[#F5F1E8] hover:text-[#D8B77A] block"
                    >
                      {ev.title}
                    </Link>
                    <div className="flex items-center space-x-2 text-xs text-[#A9AAA5] font-mono">
                      <Clock className="w-3.5 h-3.5" />
                      <span>{dt.toLocaleString("en-IN", { dateStyle: "medium", timeStyle: "short" })}</span>
                      <span>• {ev.location}</span>
                    </div>
                  </div>
                </div>

                <div className="flex items-center space-x-2 self-end sm:self-center">
                  <a
                    href={ev.googleCalendarUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center space-x-1.5 px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] hover:border-[#D8B77A]/40 text-xs text-[#F5F1E8]"
                  >
                    <span>Google Calendar</span>
                    <ExternalLink className="w-3 h-3 text-[#D8B77A]" />
                  </a>
                  <Link
                    href={ev.href}
                    className="px-3 py-1.5 rounded-lg bg-[#D8B77A]/15 text-[#D8B77A] text-xs font-semibold hover:bg-[#D8B77A]/25"
                  >
                    Open →
                  </Link>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
