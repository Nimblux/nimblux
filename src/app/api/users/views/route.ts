import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAuth } from "@/lib/auth";

export async function GET() {
  try {
    const user = await requireAuth();
    const views = await prisma.opportunityView.findMany({
      where: { userId: user.id },
      orderBy: { viewedAt: "desc" },
      take: 12,
      include: {
        opportunity: true,
      },
    });

    return NextResponse.json({
      recentlyViewed: views.map((v) => ({
        ...v.opportunity,
        viewedAt: v.viewedAt,
      })),
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
    return NextResponse.json({ error: "Failed to load recently viewed" }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const user = await requireAuth();
    const body = await req.json().catch(() => ({}));
    const { opportunityId } = body;
    if (!opportunityId) {
      return NextResponse.json({ error: "opportunityId required" }, { status: 400 });
    }

    await prisma.opportunityView.upsert({
      where: {
        userId_opportunityId: {
          userId: user.id,
          opportunityId,
        },
      },
      update: { viewedAt: new Date() },
      create: {
        userId: user.id,
        opportunityId,
      },
    });

    return NextResponse.json({ success: true });
  } catch {
    return NextResponse.json({ ok: false }, { status: 200 });
  }
}
