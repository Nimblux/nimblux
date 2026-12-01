import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { prisma } from "@/lib/prisma";
import { Users, Trophy, GraduationCap, Award, ArrowRight, ExternalLink, Code } from "lucide-react";
import { SOCIAL_LINKS } from "@/lib/constants";

export const revalidate = 300;

export const metadata: Metadata = {
  title: "Community & Campus Connect | NIMBLUX",
  description:
    "Connect with student builders, campus communities, hackathon winners, and verified colleges across NIMBLUX.",
  alternates: { canonical: "https://www.nimblux.xyz/community" },
};

export default async function CommunityPage() {
  const [recentWinners, collegesRaw, totalBuilders, totalCerts] = await Promise.all([
    prisma.hackathonWinner.findMany({
      orderBy: { announcedAt: "desc" },
      take: 6,
      include: {
        hackathon: { select: { title: true, slug: true } },
        team: { select: { name: true } },
        submission: { select: { title: true, tagline: true } },
      },
    }),
    prisma.user.groupBy({
      by: ["college"],
      where: { college: { not: null } },
      _count: { id: true },
      orderBy: { _count: { id: "desc" } },
      take: 8,
    }),
    prisma.user.count({ where: { status: "ACTIVE" } }),
    prisma.issuedCertificate.count({ where: { verificationStatus: "VALID" } }),
  ]);

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-7xl mx-auto space-y-12">
      <div className="rounded-[20px] bg-[#111615] border border-white/[0.08] p-8 sm:p-10 space-y-4">
        <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-[6px] bg-[#D8B77A]/10 border border-[#D8B77A]/25 text-[#D8B77A] text-[11px] font-mono uppercase font-semibold">
          <Users className="w-3.5 h-3.5" />
          <span>NIMBLUX COMMUNITY & CAMPUS CONNECT</span>
        </div>
        <h1 className="text-3xl sm:text-4xl font-bold text-[#F5F1E8] tracking-tight">
          Technology • Innovation • Community
        </h1>
        <p className="text-sm text-[#A9AAA5] max-w-2xl leading-relaxed">
          Connect with student engineers, hackathon builders, and campus ambassadors. Discover verified opportunities and showcase your achievements.
        </p>
        <div className="flex flex-wrap gap-3 pt-2 text-xs">
          <a
            href={SOCIAL_LINKS.whatsappGroup}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-[#D8B77A] text-[#090B0B] font-semibold"
          >
            <span>Join WhatsApp Community</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <a
            href={SOCIAL_LINKS.github}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-[#151A18] border border-white/[0.08] text-[#F5F1E8]"
          >
            <span>NIMBLUX GitHub</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
          <Link
            href="/student-ambassador-programs"
            className="inline-flex items-center space-x-1.5 px-5 py-2.5 rounded-xl bg-[#151A18] border border-white/[0.08] text-[#D8B77A]"
          >
            <span>Campus Ambassador Programs</span>
            <ArrowRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {/* Real Community Stats */}
      <div className="grid grid-cols-2 md:grid-cols-3 gap-5">
        <div className="p-6 rounded-2xl bg-[#111615] border border-white/[0.08]">
          <div className="text-3xl font-bold text-[#F5F1E8]">{totalBuilders.toLocaleString()}</div>
          <div className="text-xs text-[#A9AAA5] font-mono mt-1">Active Student Builders</div>
        </div>
        <div className="p-6 rounded-2xl bg-[#111615] border border-white/[0.08]">
          <div className="text-3xl font-bold text-[#D8B77A]">{collegesRaw.length}+</div>
          <div className="text-xs text-[#A9AAA5] font-mono mt-1">Represented Campuses</div>
        </div>
        <div className="p-6 rounded-2xl bg-[#111615] border border-white/[0.08] col-span-2 md:col-span-1">
          <div className="text-3xl font-bold text-[#8FA58E]">{totalCerts}</div>
          <div className="text-xs text-[#A9AAA5] font-mono mt-1">Verified Credentials Issued</div>
        </div>
      </div>

      {/* Campus Connect */}
      {collegesRaw.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center space-x-2">
            <GraduationCap className="w-5 h-5 text-[#D8B77A]" />
            <h2 className="text-xl font-bold text-[#F5F1E8]">Campus Connect</h2>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-4 gap-4">
            {collegesRaw
              .filter((c) => c.college && c.college.trim().length > 1)
              .map((c) => (
                <div
                  key={c.college}
                  className="p-4 rounded-xl bg-[#111615] border border-white/[0.08] space-y-1"
                >
                  <div className="font-semibold text-xs text-[#F5F1E8] line-clamp-1">
                    {c.college}
                  </div>
                  <div className="text-[11px] font-mono text-[#8FA58E]">
                    {c._count.id} {c._count.id === 1 ? "builder" : "builders"}
                  </div>
                </div>
              ))}
          </div>
        </section>
      )}

      {/* Winners & Achievements */}
      {recentWinners.length > 0 && (
        <section className="space-y-4">
          <div className="flex items-center space-x-2">
            <Trophy className="w-5 h-5 text-[#D8B77A]" />
            <h2 className="text-xl font-bold text-[#F5F1E8]">Community Achievements</h2>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {recentWinners.map((w) => (
              <Link
                key={w.id}
                href={`/hackathon/${w.hackathon.slug}`}
                className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 space-y-2"
              >
                <div className="text-[11px] font-mono text-[#D8B77A] font-bold">
                  Rank #{w.rank} • {w.title}
                </div>
                <div className="font-semibold text-base text-[#F5F1E8]">{w.submission.title}</div>
                <div className="text-xs text-[#A9AAA5]">
                  {w.team?.name ? `Team ${w.team.name}` : "Solo"} • {w.hackathon.title}
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
