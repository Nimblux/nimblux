"use client";

import React, { useState } from "react";
import Link from "next/link";
import {
  Calendar,
  Clock,
  Users,
  Trophy,
  ArrowRight,
  Sparkles,
  ShieldCheck,
} from "lucide-react";
import { formatDate, getDaysRemaining } from "@/lib/utils";
import { formatCurrency, getParticipationModeBadge } from "@/lib/hackathon";

export interface HackathonCardData {
  id: string;
  title: string;
  slug: string;
  tagline?: string | null;
  shortDescription: string;
  coverImage?: string | null;
  logo?: string | null;
  organizerName: string;
  organizerLogo?: string | null;
  mode: string;
  location: string;
  startDate: string | Date;
  endDate: string | Date;
  regEndDate: string | Date;
  submissionDeadline: string | Date;
  hasPrizePool: boolean;
  totalPrizePool?: string | null;
  prizeCurrency: string;
  status: string;
  featured?: boolean;
  verified?: boolean;
  registrationCount?: number;
  teamCount?: number;
  submissionCount?: number;
  isUserRegistered?: boolean;
  isExternalRegistration?: boolean;
  externalRegistrationUrl?: string | null;
}

interface HackathonCardProps {
  hackathon: HackathonCardData;
  compact?: boolean;
}

export default function HackathonCard({ hackathon, compact = false }: HackathonCardProps) {
  const daysInfo = getDaysRemaining(hackathon.regEndDate);
  const modeBadge = getParticipationModeBadge(hackathon.mode);
  const [logoError, setLogoError] = useState(false);
  const [coverError, setCoverError] = useState(false);

  return (
    <article data-category="hackathons" className="nmx-native-hackathon-card group relative rounded-xl bg-charcoal-card border border-charcoal-cardBorder transition-colors flex flex-col overflow-hidden">
      {!compact && hackathon.coverImage && !coverError && (
        <div className="nmx-hackathon-cover h-36 w-full overflow-hidden">
          <img src={hackathon.coverImage} alt="" loading="lazy" className="w-full h-full object-cover" onError={() => setCoverError(true)} />
        </div>
      )}
      <div className="p-5 space-y-3 flex-1">
        <div className="nmx-card-identity space-y-3">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-3 min-w-0">
            <div className="w-11 h-11 shrink-0 rounded-lg bg-charcoal-900 border border-charcoal-cardBorder flex items-center justify-center overflow-hidden p-1.5">
              {hackathon.organizerLogo && !logoError ? (
                <img src={hackathon.organizerLogo} alt="" loading="lazy" className="w-full h-full object-contain rounded" onError={() => setLogoError(true)} />
              ) : (
                <span className="font-bold text-sm text-ivory-400">{hackathon.organizerName.slice(0, 2).toUpperCase()}</span>
              )}
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                <span className="text-sm font-semibold text-ivory-100 truncate">{hackathon.organizerName}</span>
                {hackathon.verified && <span title="Source checked by NIMBLUX"><ShieldCheck className="w-4 h-4 shrink-0 text-forest-400" /></span>}
              </div>
              <div className="text-xs text-ivory-500 truncate">{modeBadge.label}{hackathon.location && hackathon.location.toLowerCase()!==modeBadge.label.toLowerCase() ? " · " + hackathon.location : ""}</div>
            </div>
          </div>
          {hackathon.featured && (
            <span className="inline-flex items-center gap-1 shrink-0 text-xs font-medium text-ivory-400">
              <Sparkles className="w-3.5 h-3.5" /> Featured
            </span>
          )}
        </div>
        <Link href={`/hackathon/${hackathon.slug}`} prefetch={false} className="block hover:underline decoration-1 underline-offset-4">
          <h3 className="font-bold text-lg text-ivory-100 line-clamp-2">{hackathon.title}</h3>
        </Link>
        </div>
        {hackathon.status === "COMPLETED" && (
          <span className="inline-block rounded-full border border-charcoal-cardBorder bg-charcoal-900 px-2.5 py-1 text-xs font-medium text-ivory-500">Concluded</span>
        )}
        <p className="text-sm text-ivory-400 line-clamp-2 leading-relaxed">{hackathon.tagline || hackathon.shortDescription}</p>
        {hackathon.hasPrizePool && hackathon.totalPrizePool && (
          <div className="flex items-center gap-2 text-sm text-ivory-400">
            <Trophy className="w-4 h-4 shrink-0 text-ivory-500" />
            <span>Prize pool: <strong className="text-ivory-100">{formatCurrency(hackathon.totalPrizePool, hackathon.prizeCurrency)}</strong></span>
          </div>
        )}
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-xs text-ivory-400">
          <span className="inline-flex items-center gap-1.5"><Calendar className="w-4 h-4 shrink-0" />{formatDate(hackathon.startDate)} – {formatDate(hackathon.endDate)}</span>
          {(hackathon.registrationCount ?? 0) > 0 && <span className="inline-flex items-center gap-1"><Users className="w-4 h-4 shrink-0" />{hackathon.registrationCount} registered</span>}
        </div>
      </div>
      <div className="nmx-card-footer px-5 py-3.5 border-t border-charcoal-cardBorder flex flex-wrap items-center justify-between gap-2">
        <span className={`inline-flex items-center gap-1.5 text-xs ${daysInfo.isUrgent ? "text-rose-400 font-semibold" : "text-ivory-500"}`}>
          <Clock className="w-4 h-4 shrink-0" />Reg: {daysInfo.text}
        </span>
        <Link href={`/hackathon/${hackathon.slug}`} prefetch={false} className={`inline-flex items-center gap-1 px-4 py-2 rounded-lg text-sm font-semibold transition-colors ${hackathon.isUserRegistered ? "text-forest-300 bg-forest-500/15 border border-forest-500/30" : "text-charcoal-950 bg-bronze-500 hover:bg-bronze-400"}`}>
          {hackathon.isUserRegistered ? "Registered" : "Details"}<ArrowRight className="w-3.5 h-3.5" />
        </Link>
      </div>
    </article>
  );
}
