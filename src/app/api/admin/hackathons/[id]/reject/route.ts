import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { requireAdmin } from "@/lib/auth";

export async function POST(
  req: NextRequest,
  { params: routeParams }: { params: Promise<{ id: string }> }
) {
  const params = await routeParams;
  try {
    const admin = await requireAdmin();

    const body = await req.json();
    const { reason = "Please refine hackathon information and schedule before resubmission." } = body;

    const hackathon = await prisma.hackathon.findUnique({
      where: { id: params.id },
    });

    if (!hackathon) {
      return NextResponse.json({ error: "Hackathon not found." }, { status: 404 });
    }

    const updated = await prisma.hackathon.update({
      where: { id: params.id },
      data: {
        status: "REJECTED",
        rejectionReason: reason,
      },
    });

    // Notify creator
    await prisma.notification.create({
      data: {
        userId: hackathon.createdById,
        title: "Hackathon Revision Requested ⚠️",
        message: `Your hackathon "${hackathon.title}" requires revisions. Feedback: ${reason}`,
        type: "REJECTION",
        link: `/organizer/hackathons/${hackathon.id}`,
      },
    });

    const { logAdminAudit } = await import("@/lib/security");
    const { getClientIp } = await import("@/lib/otp");
    await logAdminAudit({
      adminId: admin.id,
      action: "HACKATHON_REJECTED",
      targetType: "HACKATHON",
      targetId: hackathon.id,
      details: { reason, title: hackathon.title },
      ipAddress: getClientIp(req.headers),
    });

    return NextResponse.json({
      success: true,
      hackathon: updated,
      message: "Hackathon marked for revision.",
    });
  } catch (error: any) {
    if (error.message === "UNAUTHORIZED") return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    if (error.message === "FORBIDDEN_ADMIN_REQUIRED") return NextResponse.json({ error: "Forbidden" }, { status: 403 });
    return NextResponse.json(
      { error: error.message || "Failed to reject hackathon." },
      { status: 500 }
    );
  }
}
