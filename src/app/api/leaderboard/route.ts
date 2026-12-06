import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET() {
  try {
    const users = await prisma.user.findMany({
      where: { status: "ACTIVE" },
      select: {
        id: true,
        name: true,
        college: true,
        pointsBalance: true,
        passportPublic: true,
        passportSlug: true,
        _count: {
          select: {
            issuedCertificates: true,
            studentProjects: true,
            applications: true,
            hackathonRegistrations: true,
          },
        },
      },
      take: 250,
    });

    const ranked = users
      .map((u) => {
        const verifiedCerts = u._count.issuedCertificates;
        const projects = u._count.studentProjects;
        const hackathons = u._count.hackathonRegistrations;
        const ledgerPoints = u.pointsBalance;
        const compositeScore = ledgerPoints + verifiedCerts * 25 + projects * 20 + hackathons * 15;
        return {
          id: u.id,
          displayName: u.passportPublic ? u.name : `${u.name.split(" ")[0]} ${(u.name.split(" ")[1]?.[0] || "").toUpperCase()}.`.trim(),
          college: u.college || "Community Builder",
          passportSlug: u.passportPublic ? u.passportSlug || u.id : null,
          ledgerPoints,
          verifiedCerts,
          projects,
          hackathons,
          compositeScore,
        };
      })
      .filter((entry) => entry.compositeScore > 0)
      .sort((a, b) => b.compositeScore - a.compositeScore)
      .slice(0, 50);

    return NextResponse.json({
      leaderboard: ranked,
      totalRanked: ranked.length,
    });
  } catch (error) {
    console.error("Leaderboard API error:", error);
    return NextResponse.json({ error: "Failed to load leaderboard" }, { status: 500 });
  }
}
