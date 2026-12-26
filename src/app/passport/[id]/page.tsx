import React from "react";
import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { isSafeUrl } from "@/lib/url-safety";
import { prisma } from "@/lib/prisma";
import { Award, ShieldCheck, Trophy, ExternalLink, GraduationCap, MapPin } from "lucide-react";
import { formatDate } from "@/lib/utils";

export const revalidate = 120;

export async function generateMetadata({ params: paramsPromise }: { params: Promise<{ id: string }> }): Promise<Metadata> {
  const params = await paramsPromise;
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ id: params.id }, { passportSlug: params.id }],
      passportPublic: true,
    },
    select: { name: true, college: true },
  });

  if (!user) {
    return { title: "Achievement Passport Not Found", robots: { index: false, follow: false } };
  }

  return {
    title: `${user.name} — NIMBLUX Achievement Passport`,
    description: `Verified certificates and builder achievements for ${user.name}${user.college ? ` (${user.college})` : ""} on NIMBLUX.`,
  };
}

export default async function AchievementPassportPage({
  params: paramsPromise,
}: {
  params: Promise<{ id: string }>;
}) {
  const params = await paramsPromise;
  const user = await prisma.user.findFirst({
    where: {
      OR: [{ id: params.id }, { passportSlug: params.id }],
      passportPublic: true,
    },
    select: {
      id: true,
      name: true,
      profileImage: true,
      profileImageUrl: true,
      college: true,
      degree: true,
      graduationYear: true,
      location: true,
      bio: true,
      skills: true,
      githubUrl: true,
      linkedinUrl: true,
      portfolioUrl: true,
    },
  });

  if (!user) {
    notFound();
  }

  const [issuedCerts, legacyCerts, legacyHackCerts, submissions] = await Promise.all([
    prisma.issuedCertificate.findMany({
      where: {
        recipientId: user.id,
        verificationStatus: "VALID",
        publicVisibility: true,
      },
      orderBy: { issueDate: "desc" },
    }),
    prisma.certificate.findMany({
      where: { userId: user.id },
      orderBy: { issueDate: "desc" },
    }),
    prisma.hackathonCertificate.findMany({
      where: { userId: user.id },
      include: { hackathon: { select: { title: true, organizerName: true } } },
      orderBy: { issueDate: "desc" },
    }),
    prisma.hackathonSubmission.findMany({
      where: { userId: user.id, status: { in: ["SUBMITTED", "JUDGED", "WINNER"] } },
      include: { hackathon: { select: { title: true, slug: true } } },
      take: 6,
    }),
  ]);

  const avatar = user.profileImageUrl || user.profileImage;
  const skills = (user.skills || "")
    .split(",")
    .map((s) => s.trim())
    .filter(Boolean);

  return (
    <div className="min-h-screen py-12 px-4 sm:px-6 lg:px-8 max-w-5xl mx-auto space-y-8">
      {/* Header Profile */}
      <div className="rounded-[20px] bg-[#111615] border border-white/[0.08] p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-start space-x-4">
          <div className="w-16 h-16 rounded-2xl bg-[#090B0B] border border-[#D8B77A]/30 flex items-center justify-center overflow-hidden flex-shrink-0 text-xl font-bold text-[#D8B77A]">
            {avatar ? (
              <img src={avatar} alt={user.name} className="w-full h-full object-cover" />
            ) : (
              user.name.charAt(0).toUpperCase()
            )}
          </div>
          <div className="space-y-1.5">
            <div className="inline-flex items-center space-x-1.5 text-[11px] font-mono text-[#8FA58E]">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>NIMBLUX ACHIEVEMENT PASSPORT</span>
            </div>
            <h1 className="text-2xl sm:text-3xl font-bold text-[#F5F1E8]">{user.name}</h1>
            <div className="flex flex-wrap items-center gap-3 text-xs text-[#A9AAA5]">
              {user.college && (
                <span className="inline-flex items-center space-x-1">
                  <GraduationCap className="w-3.5 h-3.5 text-[#D8B77A]" />
                  <span>
                    {user.college}
                    {user.degree ? ` • ${user.degree}` : ""}
                  </span>
                </span>
              )}
              {user.location && (
                <span className="inline-flex items-center space-x-1">
                  <MapPin className="w-3.5 h-3.5 text-[#8FA58E]" />
                  <span>{user.location}</span>
                </span>
              )}
            </div>
            {user.bio && <p className="text-xs text-[#A9AAA5] max-w-xl pt-1">{user.bio}</p>}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 text-xs">
          {user.githubUrl && isSafeUrl(user.githubUrl) && (
            <a
              href={user.githubUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
            >
              GitHub ↗
            </a>
          )}
          {user.linkedinUrl && isSafeUrl(user.linkedinUrl) && (
            <a
              href={user.linkedinUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="px-3 py-1.5 rounded-lg bg-[#090B0B] border border-white/[0.08] text-[#F5F1E8]"
            >
              LinkedIn ↗
            </a>
          )}
        </div>
      </div>

      {skills.length > 0 && (
        <div className="flex flex-wrap gap-2">
          {skills.map((sk) => (
            <span
              key={sk}
              className="px-3 py-1 rounded-lg bg-[#111615] border border-white/[0.08] text-xs text-[#D8B77A] font-mono"
            >
              {sk}
            </span>
          ))}
        </div>
      )}

      {/* Verified Certificates */}
      <section className="space-y-4">
        <h2 className="text-xl font-bold text-[#F5F1E8] flex items-center space-x-2">
          <Award className="w-5 h-5 text-[#D8B77A]" />
          <span>Verified Credentials ({issuedCerts.length + legacyCerts.length + legacyHackCerts.length})</span>
        </h2>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {issuedCerts.map((c) => (
            <Link
              key={c.id}
              href={`/certificates/verify/${c.credentialId}`}
              className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-[#8FA58E]">{c.credentialId}</span>
                <span className="text-[#7E807B]">{formatDate(c.issueDate)}</span>
              </div>
              <div className="font-semibold text-base text-[#F5F1E8]">{c.certificateTitle}</div>
              <div className="text-xs text-[#D8B77A]">
                {c.eventName} • {c.organizationName}
              </div>
            </Link>
          ))}
          {legacyCerts.map((c) => (
            <Link
              key={c.id}
              href={`/certificates/verify/${c.certificateCode}`}
              className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-[#8FA58E]">{c.certificateCode}</span>
                <span className="text-[#7E807B]">{formatDate(c.issueDate)}</span>
              </div>
              <div className="font-semibold text-base text-[#F5F1E8]">{c.opportunityTitle}</div>
              <div className="text-xs text-[#D8B77A]">
                {c.role} • {c.organizationName}
              </div>
            </Link>
          ))}
          {legacyHackCerts.map((c) => (
            <Link
              key={c.id}
              href={`/certificates/verify/${c.certificateCode}`}
              className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 space-y-2"
            >
              <div className="flex items-center justify-between text-[11px] font-mono">
                <span className="text-[#8FA58E]">{c.certificateCode}</span>
                <span className="text-[#7E807B]">{formatDate(c.issueDate)}</span>
              </div>
              <div className="font-semibold text-base text-[#F5F1E8]">{c.hackathon.title}</div>
              <div className="text-xs text-[#D8B77A]">
                {c.role} • {c.hackathon.organizerName}
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Hackathon Projects */}
      {submissions.length > 0 && (
        <section className="space-y-4">
          <h2 className="text-xl font-bold text-[#F5F1E8] flex items-center space-x-2">
            <Trophy className="w-5 h-5 text-[#D8B77A]" />
            <span>Hackathon Builds</span>
          </h2>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {submissions.map((sub) => (
              <Link
                key={sub.id}
                href={`/hackathon/${sub.hackathon.slug}`}
                className="p-5 rounded-2xl bg-[#111615] border border-white/[0.08] hover:border-[#D8B77A]/40 space-y-1.5"
              >
                <div className="flex items-center justify-between text-[11px] font-mono text-[#D8B77A]">
                  <span>{sub.hackathon.title}</span>
                  <span>{sub.status}</span>
                </div>
                <div className="font-semibold text-sm text-[#F5F1E8]">{sub.title}</div>
                <p className="text-xs text-[#A9AAA5] line-clamp-2">{sub.tagline || sub.description}</p>
              </Link>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
