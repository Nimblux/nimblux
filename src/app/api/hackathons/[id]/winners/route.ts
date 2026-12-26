import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const hackathon = await prisma.hackathon.findFirst({
      where: { OR: [{ id: params.id }, { slug: params.id }] },
    });

    if (!hackathon) {
      return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });
    }

    const winners = await prisma.hackathonWinner.findMany({
      where: { hackathonId: hackathon.id },
      include: {
        prize: true,
        submission: {
          include: {
            user: { select: { id: true, name: true, profileImage: true, college: true } },
            track: true,
          },
        },
        team: {
          include: {
            members: {
              include: {
                user: { select: { id: true, name: true, profileImage: true, college: true, skills: true } },
              },
            },
          },
        },
      },
      orderBy: { rank: "asc" },
    });

    return NextResponse.json({ winners, count: winners.length });
  } catch (error: any) {
    return NextResponse.json(
      { error: error.message || "Failed to fetch winners." },
      { status: 500 }
    );
  }
}

export async function POST(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const user = await getCurrentUser();
    if (!user) return NextResponse.json({ error: "Unauthorized." }, { status: 401 });

    const hackathon = await prisma.hackathon.findFirst({
      where: { OR: [{ id: params.id }, { slug: params.id }] },
    });

    if (!hackathon) return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });

    if (hackathon.createdById !== user.id && user.role !== "ADMIN") {
      return NextResponse.json({ error: "Only the hackathon organizer can manage winners." }, { status: 403 });
    }

    const body = await req.json();
    const { winners } = body;
    // winners: Array of { prizeId?: string, submissionId: string, teamId?: string, rank: number, title: string, prizeAmount?: string, currency?: string }

    if (!Array.isArray(winners)) {
      return NextResponse.json({ error: "Winners array is required." }, { status: 400 });
    }

    // Reset previous winners if re-assigning
    await prisma.hackathonWinner.deleteMany({
      where: { hackathonId: hackathon.id },
    });

    // Create winner records
    const validItems = Array.isArray(winners)
      ? winners.filter((w: any) => w && typeof w.submissionId === "string" && typeof w.title === "string" && w.title.trim())
      : [];

    if (validItems.length === 0) {
      return NextResponse.json({ error: "At least one valid winner entry is required" }, { status: 400 });
    }

    const submissionIds = Array.from(new Set(validItems.map((w: any) => w.submissionId)));
    const ownedSubmissions = await prisma.hackathonSubmission.findMany({
      where: {
        id: { in: submissionIds },
        hackathonId: hackathon.id,
      },
      select: { id: true, teamId: true },
    });

    if (ownedSubmissions.length !== submissionIds.length) {
      return NextResponse.json(
        { error: "One or more submissions do not belong to this hackathon" },
        { status: 403 }
      );
    }

    const teamIds = Array.from(
      new Set(validItems.map((w: any) => w.teamId).filter((t: unknown): t is string => typeof t === "string" && t.length > 0))
    );
    if (teamIds.length > 0) {
      const ownedTeams = await prisma.hackathonTeam.findMany({
        where: { id: { in: teamIds }, hackathonId: hackathon.id },
        select: { id: true },
      });
      if (ownedTeams.length !== teamIds.length) {
        return NextResponse.json(
          { error: "One or more teams do not belong to this hackathon" },
          { status: 403 }
        );
      }
    }

    await prisma.$transaction(async (tx) => {
      await tx.hackathonWinner.deleteMany({
        where: { hackathonId: hackathon.id },
      });

      for (const w of validItems) {
        await tx.hackathonWinner.create({
          data: {
            hackathonId: hackathon.id,
            prizeId: w.prizeId || null,
            submissionId: w.submissionId,
            teamId: w.teamId || null,
            rank: parseInt(String(w.rank), 10) || 1,
            title: w.title.trim(),
            prizeAmount: w.prizeAmount ? String(w.prizeAmount) : null,
            currency: w.currency || hackathon.prizeCurrency || "INR",
          },
        });

        await tx.hackathonSubmission.updateMany({
          where: { id: w.submissionId, hackathonId: hackathon.id },
          data: { status: "WINNER" },
        });
      }
    });

    // Mark hackathon as COMPLETED
    await prisma.hackathon.update({
      where: { id: hackathon.id },
      data: {
        status: "COMPLETED",
        isLeaderboardPublished: true,
        winnersAnnouncedDate: new Date(),
      },
    });

    return NextResponse.json({
      success: true,
      message: "Winners announced successfully!",
    });
  } catch (error: any) {
    console.error("Winner selection error:", error);
    return NextResponse.json(
      { error: error.message || "Failed to publish winners." },
      { status: 500 }
    );
  }
}
