import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export async function GET() {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const bookmarks = await prisma.bookmark.findMany({
      where: { userId: user.id },
      orderBy: { createdAt: "desc" },
      include: {
        opportunity: true,
      },
    });

    const opportunities = bookmarks.map((b) => ({
      ...b.opportunity,
      isBookmarked: true,
      bookmarkId: b.id,
      applicationStatus: b.status,
      applicationNotes: b.notes,
      savedAt: b.createdAt,
    }));

    return NextResponse.json({ opportunities });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { opportunityId, status } = await req.json();
    if (!opportunityId) {
      return NextResponse.json({ error: "opportunityId required" }, { status: 400 });
    }

    const existing = await prisma.bookmark.findUnique({
      where: {
        userId_opportunityId: {
          userId: user.id,
          opportunityId,
        },
      },
    });

    if (existing) {
      await prisma.bookmark.delete({
        where: { id: existing.id },
      });
      return NextResponse.json({ saved: false, message: "Bookmark removed" });
    } else {
      const created = await prisma.bookmark.create({
        data: {
          userId: user.id,
          opportunityId,
          status: status || "SAVED",
        },
      });
      return NextResponse.json({ saved: true, message: "Opportunity saved", bookmark: created });
    }
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { opportunityId, status, notes } = await req.json();
    if (!opportunityId || !status) {
      return NextResponse.json({ error: "opportunityId and status required" }, { status: 400 });
    }

    const validStatuses = [
      "SAVED",
      "INTERESTED",
      "APPLIED",
      "UNDER_REVIEW",
      "SHORTLISTED",
      "INTERVIEW",
      "SELECTED",
      "REJECTED",
      "WITHDRAWN",
    ];

    if (!validStatuses.includes(status)) {
      return NextResponse.json({ error: "Invalid tracking status" }, { status: 400 });
    }

    const updated = await prisma.bookmark.upsert({
      where: {
        userId_opportunityId: {
          userId: user.id,
          opportunityId,
        },
      },
      update: {
        status,
        notes: notes !== undefined ? notes : undefined,
      },
      create: {
        userId: user.id,
        opportunityId,
        status,
        notes: notes || null,
      },
    });

    return NextResponse.json({ success: true, bookmark: updated });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { opportunityIds } = await req.json();
    if (!Array.isArray(opportunityIds) || opportunityIds.length === 0) {
      return NextResponse.json({ success: true, synced: 0 });
    }

    let synced = 0;
    for (const oppId of opportunityIds) {
      try {
        await prisma.bookmark.upsert({
          where: {
            userId_opportunityId: {
              userId: user.id,
              opportunityId: oppId,
            },
          },
          update: {},
          create: {
            userId: user.id,
            opportunityId: oppId,
            status: "SAVED",
          },
        });
        synced++;
      } catch {}
    }

    return NextResponse.json({ success: true, synced });
  } catch (error: any) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
