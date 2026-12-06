import React, { Suspense } from "react";
import type { Metadata } from "next";
import { getCurrentUser } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import NimbluxAiWorkspace from "@/components/ai/NimbluxAiWorkspace";

export const metadata: Metadata = {
  title: "NIMBLUX AI — Independent Career & Opportunity Assistant",
  description:
    "Explainable opportunity matching, private resume analysis, skill gap diagnostics, and career roadmaps built independently inside NIMBLUX.",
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

  return (
    <Suspense fallback={<div className="min-h-screen bg-[#090B0B]" />}>
      <NimbluxAiWorkspace initialUser={profileUser} />
    </Suspense>
  );
}
