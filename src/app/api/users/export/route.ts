import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  try {
    const sessionUser = await requireAuth();

    const [
      user,
      bookmarks,
      applications,
      registrations,
      reminders,
      resumes,
      roadmaps,
      points,
    ] = await Promise.all([
      prisma.user.findUnique({
        where: { id: sessionUser.id },
        select: {
          id: true,
          name: true,
          email: true,
          role: true,
          college: true,
          degree: true,
          currentCourse: true,
          skills: true,
          interests: true,
          preferredModes: true,
          preferredCategories: true,
          preferredLocations: true,
          careerGoals: true,
          graduationYear: true,
          location: true,
          bio: true,
          githubUrl: true,
          linkedinUrl: true,
          portfolioUrl: true,
          digestFrequency: true,
          emailNotifications: true,
          deadlineReminders: true,
          aiConsent: true,
          resumeStorageConsent: true,
          referralCode: true,
          pointsBalance: true,
          createdAt: true,
        },
      }),
      prisma.bookmark.findMany({
        where: { userId: sessionUser.id },
        include: { opportunity: { select: { title: true, slug: true, organization: true, deadline: true } } },
      }),
      prisma.opportunityApplication.findMany({
        where: { userId: sessionUser.id },
        include: { opportunity: { select: { title: true, slug: true, organization: true } } },
      }),
      prisma.opportunityRegistration.findMany({
        where: { userId: sessionUser.id },
        include: { opportunity: { select: { title: true, slug: true } } },
      }),
      prisma.deadlineReminder.findMany({
        where: { userId: sessionUser.id },
      }),
      prisma.studentResume.findMany({
        where: { userId: sessionUser.id },
        select: { id: true, title: true, fileName: true, visibility: true, isPrimary: true, createdAt: true },
      }),
      prisma.careerRoadmap.findMany({
        where: { userId: sessionUser.id },
        select: { id: true, targetRole: true, timeframeWeeks: true, progressPct: true, createdAt: true },
      }),
      prisma.pointTransaction.findMany({
        where: { userId: sessionUser.id },
        orderBy: { createdAt: "desc" },
        take: 100,
      }),
    ]);

    return new NextResponse(
      JSON.stringify(
        {
          exportedAt: new Date().toISOString(),
          platform: "NIMBLUX",
          user,
          bookmarks,
          applications,
          registrations,
          reminders,
          resumes,
          roadmaps,
          pointTransactions: points,
        },
        null,
        2
      ),
      {
        status: 200,
        headers: {
          "Content-Type": "application/json; charset=utf-8",
          "Content-Disposition": `attachment; filename="nimblux-account-export-${sessionUser.id.slice(0, 8)}.json"`,
        },
      }
    );
  } catch (error: unknown) {
    const message = error instanceof Error ? error.message : "Failed to export data";
    return NextResponse.json(
      { error: message },
      { status: message === "UNAUTHORIZED" ? 401 : 500 }
    );
  }
}
