import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function GET() {
  try {
    await requireAdmin();

    const reports = await prisma.report.findMany({
      orderBy: { createdAt: "desc" },
      include: {
        opportunity: {
          select: { id: true, title: true, slug: true, organization: true, status: true },
        },
        user: {
          select: { id: true, name: true, email: true },
        },
      },
    });

    return NextResponse.json({ reports });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}

import { logAdminAudit } from "@/lib/security";
import { getClientIp } from "@/lib/otp";

export async function PATCH(req: NextRequest) {
  try {
    const admin = await requireAdmin();
    const { reportId, status } = await req.json();

    const ALLOWED_REPORT_STATUSES = ["OPEN", "UNDER_REVIEW", "RESOLVED", "DISMISSED"];

    if (!reportId || !status || !ALLOWED_REPORT_STATUSES.includes(status)) {
      return NextResponse.json({ error: "Invalid reportId or status" }, { status: 400 });
    }

    const updated = await prisma.report.update({
      where: { id: reportId },
      data: { status },
    });

    await logAdminAudit({
      adminId: admin.id,
      action: "REPORT_STATUS_UPDATED",
      targetType: "REPORT",
      targetId: reportId,
      details: { status },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({ success: true, report: updated });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json({ error: error.message }, { status: 500 });
  }
}
