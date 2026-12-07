"use client";

import React, { useEffect, useState } from "react";
import Link from "next/link";
import { Trophy, Award, Code, ArrowRight, ShieldCheck } from "lucide-react";

export default function LeaderboardPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/leaderboard")
      .then((r) => (r.ok ? r.json() : { leaderboard: [] }))
      .then((d) => setRows(Array.isArray(d.leaderboard) ? d.leaderboard : []))
      .finally(() => setLoading(false));
  }, []);

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-6xl mx-auto space-y-8">
      <div className="rounded-[20px] p-6 sm:p-8 bg-[#111615] border border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-2">
          <div className="inline-flex items-center space-x-2 px-3 py-1 rounded bg-[#D8B77A]/15 text-[#D8B77A] text-[11px] font-mono font-semibold uppercase">
            <Trophy className="w-3.5 h-3.5" />
            <span>VERIFIED ACTIVITY LEDGER</span>
          </div>
          <h1 className="text-2xl sm:text-4xl font-bold text-[#F5F1E8]">Student Builder Leaderboard</h1>
          <p className="text-xs sm:text-sm text-[#A9AAA5] max-w-2xl">
            Ranked solely by verifiable NIMBLUX credentials issued, published showcase builds, active hackathon participation, and validated referral ledger points.
          </p>
        </div>
        <Link
          href="/referrals"
          className="inline-flex items-center space-x-2 px-4 py-2.5 rounded-xl bg-[#D8B77A] text-[#090B0B] text-xs font-semibold flex-shrink-0"
        >
          <span>Earn Verified Points</span>
          <ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>

      {loading ? (
        <div className="py-16 flex justify-center">
          <div className="w-8 h-8 rounded-full border-2 border-[#D8B77A] border-t-transparent animate-spin" />
        </div>
      ) : rows.length === 0 ? (
        <div className="p-12 text-center rounded-2xl bg-[#111615] border border-white/[0.08] text-xs text-[#A9AAA5]">
          Verified student impact scores appear as learners earn certificates and publish projects.
        </div>
      ) : (
        <div className="rounded-[18px] bg-[#111615] border border-white/[0.08] overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-[#090B0B] border-b border-white/[0.08] font-mono text-[10.5px] uppercase text-[#7E807B]">
              <tr>
                <th className="p-4">Rank</th>
                <th className="p-4">Builder</th>
                <th className="p-4">College</th>
                <th className="p-4 text-center">Certificates</th>
                <th className="p-4 text-center">Hackathons</th>
                <th className="p-4 text-center">Projects</th>
                <th className="p-4 text-right">Verified Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-white/[0.06]">
              {rows.map((r, idx) => (
                <tr key={r.id} className="hover:bg-white/[0.02]">
                  <td className="p-4 font-mono font-bold text-[#D8B77A]">#{idx + 1}</td>
                  <td className="p-4 font-semibold text-[#F5F1E8]">
                    {r.passportSlug ? (
                      <Link href={`/passport/${r.passportSlug}`} className="inline-flex items-center space-x-1 hover:text-[#D8B77A]">
                        <span>{r.displayName}</span>
                        <ShieldCheck className="w-3.5 h-3.5 text-[#8FA58E]" />
                      </Link>
                    ) : (
                      r.displayName
                    )}
                  </td>
                  <td className="p-4 text-[#A9AAA5]">{r.college}</td>
                  <td className="p-4 text-center font-mono text-[#F5F1E8]">
                    <span className="inline-flex items-center space-x-1"><Award className="w-3 h-3 text-[#D8B77A]" /><span>{r.verifiedCerts}</span></span>
                  </td>
                  <td className="p-4 text-center font-mono text-[#A9AAA5]">{r.hackathons}</td>
                  <td className="p-4 text-center font-mono text-[#A9AAA5]">
                    <span className="inline-flex items-center space-x-1"><Code className="w-3 h-3 text-[#8FA58E]" /><span>{r.projects}</span></span>
                  </td>
                  <td className="p-4 text-right font-mono font-bold text-[#D8B77A]">{r.compositeScore} pts</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
