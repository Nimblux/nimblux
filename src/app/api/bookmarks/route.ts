import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { getCurrentUser } from "@/lib/auth";

export const dynamic = "force-dynamic";
const validStatuses = ["SAVED", "INTERESTED", "APPLIED", "UNDER_REVIEW", "SHORTLISTED", "INTERVIEW", "SELECTED", "REJECTED", "WITHDRAWN"];
const validId = (id: unknown): id is string => typeof id === "string" && /^[A-Za-z0-9_-]{1,80}$/.test(id);
const validStatus = (status: unknown): status is string => typeof status === "string" && validStatuses.includes(status);
async function publicOpportunityExists(id: string) {
  return !!await prisma.opportunity.findFirst({ where: { id, status: "APPROVED" }, select: { id: true } });
}

export async function GET(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json(
        { error: "Unauthorized" },
        { status: 401, headers: { "Cache-Control": "private, no-store" } }
      );
    }

    const { searchParams } = new URL(req.url);
    if (searchParams.get("idsOnly") === "1") {
      const ids = await prisma.bookmark.findMany({
        where: { userId: user.id },
        select: { opportunityId: true },
      });
      return NextResponse.json(
        { opportunityIds: ids.map((b) => b.opportunityId) },
        { headers: { "Cache-Control": "private, no-store" } }
      );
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

    return NextResponse.json(
      { opportunities },
      { headers: { "Cache-Control": "private, no-store" } }
    );
  } catch (error: any) {
    return NextResponse.json(
      { error: "Unable to complete bookmark request" },
      { status: 500, headers: { "Cache-Control": "private, no-store" } }
    );
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const { opportunityId, status } = await req.json().catch(() => ({}));
    if (!validId(opportunityId) || (status !== undefined && !validStatus(status))) {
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
      if (!await publicOpportunityExists(opportunityId)) return NextResponse.json({ error: "Opportunity unavailable" }, { status: 404 });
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
    return NextResponse.json({ error: "Unable to complete bookmark request" }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { opportunityId, status, notes } = await req.json().catch(() => ({}));
    if (!validId(opportunityId) || !validStatus(status) || (notes !== undefined && notes !== null && (typeof notes !== "string" || notes.length > 4000))) {
      return NextResponse.json({ error: "Invalid application tracking input" }, { status: 400 });
    }
    const existing = await prisma.bookmark.findUnique({ where: { userId_opportunityId: { userId: user.id, opportunityId } }, select: { id: true } });
    if (!existing && !await publicOpportunityExists(opportunityId)) return NextResponse.json({ error: "Opportunity unavailable" }, { status: 404 });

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
    return NextResponse.json({ error: "Unable to complete bookmark request" }, { status: 500 });
  }
}

export async function PUT(req: NextRequest) {
  try {
    const user = await getCurrentUser();
    if (!user) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }

    const { opportunityIds } = await req.json().catch(() => ({}));
    if (!Array.isArray(opportunityIds) || opportunityIds.length === 0) {
      return NextResponse.json({ success: true, synced: 0 });
    }

    if (opportunityIds.length > 50 || !opportunityIds.every(validId)) {
      return NextResponse.json({ error: "Invalid or excessive opportunity IDs" }, { status: 400 });
    }
    const approved = await prisma.opportunity.findMany({
      where: { id: { in: Array.from(new Set<string>(opportunityIds)) }, status: "APPROVED" }, select: { id: true }
    });
    await prisma.bookmark.createMany({
      data: approved.map(({ id }) => ({ userId: user.id, opportunityId: id, status: "SAVED" })),
      skipDuplicates: true,
    });
    const synced = approved.length;

    return NextResponse.json({ success: true, synced });
  } catch (error: any) {
    return NextResponse.json({ error: "Unable to complete bookmark request" }, { status: 500 });
  }
}
