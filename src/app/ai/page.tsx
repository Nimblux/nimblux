import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { getAiProviderStatus } from "@/lib/ai/provider-adapter";
import { isFeatureEnabled } from "@/lib/feature-flags";
import NimbluxAiWorkspace from "@/components/ai/NimbluxAiWorkspace";

export const metadata: Metadata = {
  title: "NIMBLUX AI — Résumé Analyzer, Résumé Maker & Opportunity Matcher",
  description:
    "Analyze your résumé with transparent criteria, build a single-column ATS-safe PDF résumé from scratch, and match with verified opportunities on NIMBLUX AI.",
  robots: { index: false, follow: false },
};

export const dynamic = "force-dynamic";

export default async function NimbluxAiPage() {
  const session = await getCurrentUser();
  let profileUser = null;
  if (session) {
    profileUser = await prisma.user.findUnique({
      where: { id: session.id },
      select: {
        id: true,
        name: true,
        skills: true,
        educationLevel: true,
        graduationYear: true,
        interests: true,
      },
    });
  }

  const externalFlag = await isFeatureEnabled("AI_EXTERNAL_LLM").catch(() => false);
  const providerStatus = getAiProviderStatus(externalFlag || Boolean(process.env.GEMINI_API_KEY?.trim() || process.env.OPENAI_API_KEY?.trim()));

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090B0B]" />}>
      <NimbluxAiWorkspace initialUser={profileUser} providerStatus={providerStatus} />
    </Suspense>
  );
}
