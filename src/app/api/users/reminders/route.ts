import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  try {
    const user = await requireAuth();
    const reminders = await prisma.deadlineReminder.findMany({
      where: { userId: user.id },
      include: {
        opportunity: {
          select: {
            id: true,
            title: true,
            slug: true,
            organization: true,
            deadline: true,
            category: true,
          },
        },
      },
      orderBy: { remindAt: "asc" },
    });

    return NextResponse.json({ reminders });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to fetch reminders" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json().catch(() => ({}));
    const { opportunityId, hoursBefore = 48 } = body;

    if (!opportunityId) {
      return NextResponse.json({ error: "opportunityId is required" }, { status: 400 });
    }

    const opp = await prisma.opportunity.findUnique({
      where: { id: opportunityId },
      select: { id: true, deadline: true, title: true, status: true },
    });

    if (!opp || opp.status !== "APPROVED") {
      return NextResponse.json({ error: "Opportunity not found" }, { status: 404 });
    }

    const now = new Date();
    if (opp.deadline <= now) {
      return NextResponse.json({ error: "Opportunity deadline has already passed." }, { status: 400 });
    }

    const parsedHours = Math.min(168, Math.max(1, Number(hoursBefore) || 48));
    let remindAt = new Date(opp.deadline.getTime() - parsedHours * 60 * 60 * 1000);
    if (remindAt <= now) {
      remindAt = new Date(now.getTime() + 60 * 60 * 1000);
    }

    const reminder = await prisma.deadlineReminder.upsert({
      where: {
        userId_opportunityId: {
          userId: user.id,
          opportunityId: opp.id,
        },
      },
      update: { remindAt, sent: false },
      create: {
        userId: user.id,
        opportunityId: opp.id,
        remindAt,
      },
    });

    return NextResponse.json({
      success: true,
      reminder,
      message: `Deadline reminder scheduled for ${remindAt.toLocaleDateString()}.`,
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to create reminder" }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const user = await requireAuth();
    const { searchParams } = new URL(req.url);
    const opportunityId = searchParams.get("opportunityId");
    if (!opportunityId) {
      return NextResponse.json({ error: "opportunityId required" }, { status: 400 });
    }

    await prisma.deadlineReminder.deleteMany({
      where: { userId: user.id, opportunityId },
    });

    return NextResponse.json({ success: true });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to remove reminder" }, { status: 500 });
  }
}
