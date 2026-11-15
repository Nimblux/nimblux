import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET(req: NextRequest) {
  try {
    await requireAdmin();

    const [subscribers, totalCount, confirmedCount, pendingCount, unsubscribedCount] =
      await Promise.all([
        prisma.newsletterSubscriber.findMany({
          orderBy: { createdAt: "desc" },
          take: 100,
        }),
        prisma.newsletterSubscriber.count(),
        prisma.newsletterSubscriber.count({ where: { status: "CONFIRMED" } }),
        prisma.newsletterSubscriber.count({ where: { status: "PENDING" } }),
        prisma.newsletterSubscriber.count({ where: { status: "UNSUBSCRIBED" } }),
      ]);

    return NextResponse.json({
      subscribers,
      stats: {
        total: totalCount,
        confirmed: confirmedCount,
        pending: pendingCount,
        unsubscribed: unsubscribedCount,
      },
    });
  } catch (error: any) {
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED" || error.message === "UNAUTHORIZED") {
      return NextResponse.json({ error: "Unauthorized access" }, { status: 403 });
    }
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
